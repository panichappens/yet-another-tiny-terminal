import Darwin
import Foundation

/// Only called after a click. No path or shell source comes from the web view.
struct CLISetup {
  enum Failure: Error { case temporary, link, profile }
  let home: URL
  let target: URL

  static let pathBlock = """
  # yatt CLI in the user bin directory
  if [[ ":$PATH:" != *":$HOME/.local/bin:"* ]]; then
    export PATH="$PATH:$HOME/.local/bin"
  fi
  """

  func install(pathReady: Bool) throws {
    let source = target.path
    guard !source.hasPrefix("/Volumes/"), !source.contains("/AppTranslocation/"),
          access(source, X_OK) == 0 else { throw Failure.temporary }

    // Open each directory relative to the preceding handle. Never follow a
    // redirected .local or bin, or overwrite another tool named yatt.
    let root = open(home.path, O_RDONLY | O_DIRECTORY | O_CLOEXEC)
    guard root >= 0 else { throw Failure.link }
    defer { close(root) }
    let local = try directory(".local", in: root)
    defer { close(local) }
    let bin = try directory("bin", in: local)
    defer { close(bin) }
    guard flock(bin, LOCK_EX | LOCK_NB) == 0 else { throw Failure.link }
    let created = symlinkat(source, bin, "yatt") == 0
    guard created || (errno == EEXIST && matchesLink(in: bin)) else { throw Failure.link }
    if !pathReady {
      do { try configurePath(in: root) }
      catch {
        if created && matchesLink(in: bin) { unlinkat(bin, "yatt", 0) }
        throw Failure.profile
      }
    }
  }

  private func directory(_ name: String, in parent: Int32) throws -> Int32 {
    guard mkdirat(parent, name, 0o755) == 0 || errno == EEXIST else { throw Failure.link }
    let fd = openat(parent, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
    guard fd >= 0 else { throw Failure.link }
    return fd
  }

  private func matchesLink(in bin: Int32) -> Bool {
    var bytes = [UInt8](repeating: 0, count: Int(PATH_MAX))
    let size = readlinkat(bin, "yatt", &bytes, bytes.count)
    return size > 0 && bytes.prefix(size).elementsEqual(target.path.utf8)
  }

  private func configurePath(in root: Int32) throws {
    let flags = O_RDWR | O_APPEND | O_CREAT | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK
    let fd = openat(root, ".zshrc", flags, 0o600)
    guard fd >= 0 else { throw Failure.profile }
    defer { close(fd) }
    var info = stat()
    guard flock(fd, LOCK_EX | LOCK_NB) == 0, fstat(fd, &info) == 0,
          (info.st_mode & S_IFMT) == S_IFREG, info.st_uid == geteuid(), info.st_nlink == 1,
          info.st_size <= 8 * 1024 * 1024 else { throw Failure.profile }
    let file = FileHandle(fileDescriptor: fd, closeOnDealloc: false)
    let old = try file.readToEnd() ?? Data()
    guard old.count == info.st_size else { throw Failure.profile }
    if old.range(of: Data(Self.pathBlock.utf8)) != nil { return }
    // Preserve all existing bytes, even if the last line had no newline.
    let separator = old.isEmpty || old.last == 10 ? "" : "\n"
    let addition = Data((separator + Self.pathBlock + "\n").utf8)
    let written = addition.withUnsafeBytes { write(fd, $0.baseAddress, $0.count) }
    guard written == addition.count else {
      if written > 0 && lseek(fd, 0, SEEK_END) == info.st_size + off_t(written) {
        ftruncate(fd, info.st_size)
      }
      throw Failure.profile
    }
  }
}
