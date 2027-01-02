import AppKit
import Darwin

private let portsQueue = DispatchQueue(label: "local.frappe.tinyterminal.ports", qos: .userInitiated)

private struct Listener {
  let pid: pid_t
  let started: UInt64
  let port: Int
  let process, address, cwd, pane: String

  var json: Obj {
    ["pid":Int(pid),"group":Int(getpgid(pid)),"started":String(started),"port":port,"process":process,
     "address":address,"cwd":cwd,"pane":pane,"since":Double(started)/1e6]
  }

  // Match a live ancestor, never a path or process name shared by other tabs.
  func belongs(to shells: [pid_t:String]) -> Bool {
    var parent: pid_t = 0
    return started != 0 && tt_process_identity(pid,&parent) == started &&
      !pane.isEmpty && shells[pid] == nil && owner(parent,shells) == pane
  }
}

private func owner(_ pid: pid_t, _ shells: [pid_t:String]) -> String {
  var current = pid
  for _ in 0..<64 {
    if let id = shells[current] { return id }
    var next: pid_t = 0
    guard tt_process_identity(current,&next) != 0, next > 1, next != current else { break }
    current = next
  }
  return ""
}

// Snapshot the current user's local TCP listeners. No DNS, probing or argument dumps.
private func listeners(_ shells: [pid_t:String]) throws -> [Listener] {
  let task = Process(), pipe = Pipe()
  task.executableURL = URL(fileURLWithPath:"/usr/sbin/lsof")
  task.arguments = ["-nP","-a","-u",String(getuid()),"-iTCP","-sTCP:LISTEN","-F0pcn"]
  task.environment = ["PATH":"/usr/bin:/bin:/usr/sbin:/sbin","LC_ALL":"C"]
  task.standardInput = FileHandle.nullDevice
  task.standardError = FileHandle.nullDevice
  task.standardOutput = pipe
  try task.run()
  DispatchQueue.global().asyncAfter(deadline:.now()+6) { [weak task] in
    if let task, task.isRunning { task.terminate() }
  }
  let output = pipe.fileHandleForReading.readDataToEndOfFile()
  task.waitUntilExit()
  guard task.terminationStatus == 0 || (task.terminationStatus == 1 && output.isEmpty) else {
    throw CocoaError(.fileReadUnknown)
  }
  var result = [Listener](), seen = Set<String>(), pid: pid_t = 0, name = ""
  for field in output.split(separator:0) {
    let line = String(decoding:field.drop(while:{ $0 == 10 }),as:UTF8.self)
    let value = String(line.dropFirst())
    switch line.first {
    case "p": pid = pid_t(value) ?? 0; name = ""
    case "c": name = value
    case "n":
      guard let colon = value.lastIndex(of:":"),
            let port = UInt16(value[value.index(after:colon)...]), port > 0 else { continue }
      let address = String(value[..<colon])
      guard seen.insert("\(pid)/\(value)").inserted else { continue }
      var parent: pid_t = 0
      let start = tt_process_identity(pid,&parent)
      guard start > 0 else { continue }
      let pane = owner(parent,shells)
      if qa && pane.isEmpty { continue }
      var buffer = [CChar](repeating:0,count:4096)
      let cwd = tt_directory(pid,&buffer,Int32(buffer.count)) == 1 ? String(cString:buffer) : ""
      result.append(Listener(pid:pid,started:start,port:Int(port),process:name,address:address,cwd:cwd,pane:pane))
    default: continue
    }
  }
  return result.sorted { ($0.port,$0.pid) < ($1.port,$1.pid) }
}

extension App {
  private var paneShells: [pid_t:String] {
    Dictionary(active.values.map { ($0.pid,$0.id) }, uniquingKeysWith: { _,last in last })
  }

  func peekListener(_ pane: String, port: Int, completion: @escaping (Bool) -> Void) {
    let shells = paneShells
    portsQueue.async {
      let candidates = (try? listeners(shells))?.filter {
        $0.port == port && $0.pane == pane &&
          ["*", "[::1]", "[::]", "0.0.0.0", "127.0.0.1"].contains($0.address) &&
          $0.process.range(of:"^(postgres|redis|mysqld|mongod|sshd)",options:[.regularExpression,.caseInsensitive]) == nil
      } ?? []
      DispatchQueue.main.async {
        completion(candidates.contains { $0.belongs(to:self.paneShells) })
      }
    }
  }

  func portRequest(_ o: Obj, token: String) {
    let shells = paneShells
    let stopping = o["stop"] as? Bool == true
    let changed = tr("Процесс изменился. Обнови список портов.")
    func reply(_ data: Obj) { self.respond(token,data) }
    func inspect(_ confirmed: Bool) {
      portsQueue.async {
        let list = try? listeners(shells)
        DispatchQueue.main.async {
          guard let list else { reply(["error":tr("Не удалось получить список портов.")]); return }
          guard stopping else { reply(["items":list.map(\.json)]); return }
          guard let row = list.first(where:{
            Int($0.pid) == o["pid"] as? Int && String($0.started) == o["started"] as? String &&
            $0.port == o["port"] as? Int && $0.pane == o["pane"] as? String &&
            $0.process == o["process"] as? String && $0.address == o["address"] as? String
          }), row.belongs(to:self.paneShells) else { reply(["error":changed]); return }
          if !confirmed {
            let title = tr("Остановить процесс на порту {0}?",String(row.port))
            let body = "\(row.process) · PID \(row.pid)\n\(row.cwd)\n\n" + tr("Все соединения этого процесса будут закрыты.")
            guard !qa, self.ask(title,body,tr("Остановить")) else { reply(["cancelled":true]); return }
            // Re-read the socket, start time, UID and pane after the user responds.
            inspect(true)
          } else if kill(row.pid,SIGTERM) == 0 {
            reply(["sent":true])
          } else { reply(["error":tr("Не удалось остановить процесс.")]) }
        }
      }
    }
    inspect(false)
  }
}
