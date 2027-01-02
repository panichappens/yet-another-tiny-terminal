import Darwin
import Foundation

// Passed from a user action to one new PTY, never to the saved layout.
final class LaunchTickets {
  private struct Ticket {
    let path, command: String
    let issued = ProcessInfo.processInfo.systemUptime
  }
  private var pending: [String:Ticket] = [:]
  func clear() { pending.removeAll() }
  func issue(_ path: String, _ command: String) -> String {
    let token = UUID().uuidString
    pending[token] = Ticket(path:path, command:command)
    DispatchQueue.main.asyncAfter(deadline:.now()+60) { [weak self] in self?.pending[token] = nil }
    return token
  }
  func consume(_ token: String, in path: String) -> String? {
    guard let task = pending.removeValue(forKey:token), task.path == path,
          ProcessInfo.processInfo.systemUptime - task.issued < 60 else { return nil }
    return task.command
  }
}

private struct ShellJob {
  let pane, name: String
  let pid, group: pid_t
  let birth: UInt64
  let foreground: Bool

  init?(_ session: Session, _ child: pid_t) {
    var parent: pid_t = 0
    let stamp = tt_process_identity(child, &parent)
    guard stamp != 0, parent == session.pid, session.fd >= 0 else { return nil }
    var buf = [CChar](repeating:0, count:128)
    let pg = tt_job(session.pid, child, &buf, Int32(buf.count))
    guard pg > 1, stamp == tt_process_identity(child, &parent) else { return nil }
    pane = session.id
    pid = child
    birth = stamp
    name = String(cString:buf)
    group = pg
    foreground = tt_busy(session.fd, session.pid) == pg
  }
  var json: Obj {
    ["pane":pane, "pid":Int(pid), "group":Int(group), "birth":String(birth),
     "since":Double(birth)/1e6, "name":name, "foreground":foreground]
  }
}

extension App {
  func jobsRequest(_ o: Obj, token: String) {
    func reply(_ data: Obj) { respond(token,data) }
    guard o["stop"] as? Bool == true else {
      let panes = Set(o["panes"] as? [String] ?? [])
      var rows = [Obj]()
      for session in active.values where panes.contains(session.id) {
        var children = [pid_t](repeating:0, count:128)
        let count = tt_children(session.pid, &children, Int32(children.count))
        var groups = Set<pid_t>()
        for child in children.prefix(Int(count)) {
          guard let job = ShellJob(session,child), groups.insert(job.group).inserted else { continue }
          rows.append(job.json)
        }
      }
      reply(["items":rows])
      return
    }

    // Re-check the process group, terminal session, owner and start time after
    // confirmation. Never accept a raw PID, process name or path as authority.
    func live() -> ShellJob? {
      guard let pane = o["pane"] as? String, let s = active[pane],
            let pid = o["pid"] as? Int32, let job = ShellJob(s,pid),
            job.name == o["name"] as? String, job.group == o["group"] as? Int32,
            String(job.birth) == o["birth"] as? String,
            o["requireForeground"] as? Bool != true || job.foreground else { return nil }
      return job
    }
    let changed = tr("Задача уже завершилась или изменилась.")
    guard let job = live() else { reply(["error":changed]); return }
    let title = tr("Остановить задачу «{0}»?",job.name)
    let detail = "PID \(job.pid) · " + tr("Все процессы этой задачи получат сигнал завершения.")
    guard !qa, ask(title,detail,tr("Остановить")) else { reply(["cancelled":true]); return }
    guard let current = live() else { reply(["error":changed]); return }
    guard kill(-current.group,SIGTERM) == 0 else {
      reply(["error":tr("Не удалось остановить процесс.")]); return
    }
    if o["restart"] as? Bool != true { reply(["sent":true]); return }
    // Never launch a replacement while the old group is still alive.
    func waitForExit(_ remaining: Int) {
      if kill(-current.group,0) < 0 && errno == ESRCH { reply(["sent":true]); return }
      guard remaining > 0 else { reply(["error":tr("Процесс ещё работает. Перезапуск отменён.")]); return }
      DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { waitForExit(remaining-1) }
    }
    waitForExit(50)
  }

  func preparePlan(_ o: Obj, token: String) {
    let invalid = tr("Проверь команды и папки сценария.")
    guard let steps = o["steps"] as? [[String:String]], (1...8).contains(steps.count) else {
      respond(token,["error":invalid]); return
    }
    // Resolve the entire batch before issuing any tickets. A missing directory
    // must not silently fall back to the user's home directory.
    DispatchQueue.global(qos:.userInitiated).async {
      let prepared = steps.compactMap { step -> (String,String)? in
        guard let raw = step["cwd"], let path = checkedFolder(raw),
              !qa || path == home.path || path.hasPrefix(home.path+"/"),
              let line = step["cmd"], !line.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty,
              line.utf8.count <= 4096,
              [line,path].allSatisfy({ value in
                value.unicodeScalars.allSatisfy { !CharacterSet.controlCharacters.contains($0)
                  && !(0x2028...0x202e).contains($0.value) && !(0x2066...0x2069).contains($0.value) }
              }) else { return nil }
        return (path,line)
      }
      DispatchQueue.main.async {
        guard prepared.count == steps.count else { self.respond(token,["error":invalid]); return }
        let items = prepared.map { path,line in
          ["cwd":path, "ticket":self.launches.issue(path,"line:"+line)]
        }
        self.respond(token,["items":items])
      }
    }
  }
}
