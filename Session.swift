import Darwin
import Foundation

// The terminal owns the PTY, independent of any workspace, tab or web view element.
// FD access is confined to the main queue. Read ahead is bounded by the renderer.
final class Session {
  let id: String, pid: pid_t
  private(set) var fd: Int32
  private var output: DispatchSourceRead?
  private var pending = Data(), waitingForWrite = false, held = false, inFlight = 0, ended = false
  private var readEnded = false
  private var batch = Data(), flushScheduled = false, lastFlush: UInt64 = 0
  private var directoryCheckPending = false
  private var fg: Int32 = 0, started = Date()
  var dir: String
  var branch = ""
  private var lastBranchCheck = Date.distantPast
  var emit: ((String, Obj) -> Void)?
  var exited: (() -> Void)?
  var complete: ((TimeInterval) -> Void)?
  var busy: Bool { fd >= 0 && (tt_busy(fd, pid) != 0 || tt_has_jobs(pid) != 0) }
  var cwd: String {
    var buf = [CChar](repeating: 0, count: 4096)
    return tt_directory(pid, &buf, Int32(buf.count)) == 1 ? String(cString: buf) : dir
  }
  init?(
    id: String, dir: String, cols: Int32, rows: Int32, tools: String, sandbox: String, compact: Bool,
    projectCommand: String, fetchMode: String
  ) {
    var f: Int32 = -1
    let child = tt_start(dir, tools, sandbox, compact ? 1 : 0, fetchMode, projectCommand, cols, rows, &f)
    guard child > 0 else { return nil }
    self.id = id
    self.pid = child
    self.fd = f
    self.dir = dir
    let source = DispatchSource.makeReadSource(fileDescriptor: f, queue: .main)
    source.setEventHandler { [weak self] in self?.readMore() }
    source.setCancelHandler { Darwin.close(f) }
    output = source
    source.resume()
    let watcher = DispatchSource.makeProcessSource(
      identifier: child, eventMask: .exit, queue: .main)
    watcher.setEventHandler { [weak self] in
      watcher.cancel()
      var status: Int32 = 0
      while waitpid(child, &status, 0) < 0 && errno == EINTR {}
      guard let self, !self.ended else { return }
      self.readEnded = true
      self.readMore()
    }
    watcher.resume()
  }
  func resize(_ cols: Int32, _ rows: Int32) { if fd >= 0 { tt_size(fd, cols, rows) } }
  private func readMore() {
    guard fd >= 0, !held else { return }
    withUnsafeTemporaryAllocation(of: UInt8.self, capacity: 32768) { bytes in
      while batch.count < 65536 {
        let n = Darwin.read(fd, bytes.baseAddress!, min(bytes.count, 65536 - batch.count))
        if n > 0 {
          batch.append(bytes.baseAddress!, count: n)
          continue
        }
        if n < 0 && errno == EINTR { continue }
        if n == 0 || (errno != EAGAIN && errno != EWOULDBLOCK) { readEnded = true }
        break
      }
    }
    let drained = readEnded && batch.count < 65536
    if !batch.isEmpty {
      checkAfterOutput()
      // Send isolated keystrokes immediately. During bursts keep at most 64 KiB
      // for up to 4 ms, and always send the final bytes before the exit event.
      if readEnded || batch.count >= 32768 || DispatchTime.now().uptimeNanoseconds - lastFlush >= 4_000_000 {
        flushOutput()
      } else if !flushScheduled {
        flushScheduled = true
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(4)) { [weak self] in
          self?.flushScheduled = false
          self?.flushOutput()
        }
      }
    }
    if drained {
      stop(hangup: false)
      exited?()
    }
  }
  private func flushOutput() {
    guard fd >= 0, !batch.isEmpty else { return }
    lastFlush = DispatchTime.now().uptimeNanoseconds
    inFlight += batch.count
    if inFlight >= 192 * 1024 {
      held = true
      output?.suspend()
    }
    let encoded = batch.base64EncodedString()
    batch = Data()
    emit?("data", ["id": id, "data": encoded])
  }
  func acknowledged(_ n: Int) {
    inFlight = max(0, inFlight - n)
    if held && inFlight < 65536 {
      held = false
      output?.resume()
      if readEnded { readMore() }
    }
  }
  func interrupt() -> Bool {
    // Do not queue an interrupt behind other input for a later command.
    !ended && !readEnded && pending.isEmpty && tt_interrupt(fd) == 1
  }
  func send(_ bytes: Data) {
    guard fd >= 0, !bytes.isEmpty else { return }
    if pending.count + bytes.count > 8 * 1024 * 1024 {
      emit?("notice", ["text": tr("Слишком много данных для вставки")])
      return
    }
    pending.append(bytes)
    flush()
  }
  private func flush() {
    guard !waitingForWrite else { return }
    while !pending.isEmpty && fd >= 0 {
      let n = pending.withUnsafeBytes { Darwin.write(fd, $0.baseAddress, $0.count) }
      if n > 0 {
        pending.removeFirst(n)
        continue
      }
      if errno == EINTR { continue }
      if errno == EAGAIN || errno == EWOULDBLOCK {
        waitingForWrite = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.01) { [weak self] in
          self?.waitingForWrite = false
          self?.flush()
        }
      } else {
        pending.removeAll()
      }
      return
    }
  }
  func checkJob() {
    guard fd >= 0 else { return }
    let group = tt_busy(fd, pid)
    if group != fg {
      if group == 0 && fg != 0 { complete?(-started.timeIntervalSinceNow) }
      fg = group
      started = Date()
    }
  }
  // Also covers shell startup scripts and background commands without OSCs.
  private func checkAfterOutput() {
    guard !directoryCheckPending else { return }
    directoryCheckPending = true
    DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(450)) { [weak self] in
      self?.directoryCheckPending = false
      self?.check()
    }
  }
  func check(forceBranch: Bool = false) {
    guard fd >= 0 else { return }
    let next = cwd
    let changed = next != dir
    if changed || forceBranch || lastBranchCheck.timeIntervalSinceNow < -4 {
      lastBranchCheck = Date()
      dir = next
      let date = lastBranchCheck
      if changed {
        branch = ""
        emit?("info", ["id": id, "cwd": next, "branch": ""])
      }
      DispatchQueue.global(qos: .utility).async { [weak self] in
        let ref = gitRepository(at: next)?.name ?? ""
        DispatchQueue.main.async { [weak self] in
          guard let self, self.fd >= 0, self.lastBranchCheck == date, self.dir == next else { return }
          if ref != self.branch {
            self.branch = ref
            self.emit?("info", ["id": self.id, "cwd": next, "branch": ref])
          }
        }
      }
    }
  }
  func stop(hangup: Bool = true) {
    guard !ended else { return }
    ended = true
    if hangup && !readEnded { kill(pid, SIGHUP) }
    fd = -1
    if held {
      held = false
      output?.resume()
    }
    output?.cancel()
    output = nil
  }
}

func gitRepository(at path: String) -> (root: String, name: String)? {
  var url = URL(fileURLWithPath: path, isDirectory: true)
  for _ in 0..<45 {
    var git = url.appendingPathComponent(".git")
    var isDir: ObjCBool = false
    if FileManager.default.fileExists(atPath: git.path, isDirectory: &isDir) {
      if !isDir.boolValue, let pointer = smallFile(git), pointer.hasPrefix("gitdir: ") {
        git =
          URL(fileURLWithPath: String(pointer.dropFirst(8)), relativeTo: url).standardizedFileURL
      }
      guard let head = smallFile(git.appendingPathComponent("HEAD")) else { return nil }
      if head.hasPrefix("ref: refs/heads/") { return (url.path,String(head.dropFirst(16))) }
      return head.count >= 7 && head.allSatisfy { $0.isHexDigit } ? (url.path,String(head.prefix(7))) : nil
    }
    if url.path == "/" || (qa && url.path == home.path) { break }
    url.deleteLastPathComponent()
  }
  return nil
}
private func smallFile(_ url: URL) -> String? {
  let f = open(url.path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK)
  guard f >= 0 else { return nil }
  defer { Darwin.close(f) }
  var info = stat()
  guard fstat(f, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG, info.st_size < 4096 else {
    return nil
  }
  var buf = [UInt8](repeating: 0, count: 4096)
  let n = read(f, &buf, buf.count)
  return n > 0
    ? String(decoding: buf.prefix(n), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
    : nil
}
