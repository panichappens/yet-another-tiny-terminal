// Isolated native test. The app double can see only the disposable shell it owns.
import Darwin
import Foundation

typealias Obj = [String:Any]
let qa = false
let home = URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
func checkedFolder(_ path: String) -> String? { path == home.path ? path : nil }
func tr(_ source: String, _ argument: String? = nil) -> String { source }

final class Session {
  let id = UUID().uuidString
  let pid: pid_t
  var fd: Int32 = -1
  init() {
    var tty: Int32 = -1
    pid = tt_start(home.path,CommandLine.arguments[1],home.path,1,"off","line:sleep 25",90,24,&tty)
    precondition(pid > 1)
    fd = tty
  }
  func closeShell(){
    Darwin.close(fd)
    kill(pid,SIGHUP)
    waitpid(pid,nil,0)
  }
}
final class App {
  let launches = LaunchTickets()
  var active = [String:Session]()
  var approve = false
  var result = Obj()
  func ask(_ title:String, _ detail:String, _ button:String) -> Bool { approve }
  func respond(_ token:String,_ value:Obj) { result = value }
  func request(_ body:Obj) -> Obj {
    result = [:]
    jobsRequest(body, token:"probe")
    let deadline = Date().addingTimeInterval(6)
    while result.isEmpty && Date() < deadline {
      RunLoop.current.run(until:Date().addingTimeInterval(0.03))
    }
    precondition(!result.isEmpty)
    return result
  }
}
func verify() throws {
  let app = App(), shell = Session()
  defer { shell.closeShell() }
  let ticket = app.launches.issue(home.path,"line:true")
  precondition(app.launches.consume(ticket,in:home.path) == "line:true")
  precondition(app.launches.consume(ticket,in:home.path) == nil)
  let other = app.launches.issue(home.path,"line:true")
  precondition(app.launches.consume(other,in:"/") == nil)
  app.active[shell.id] = shell
  var row: Obj?
  for _ in 0..<120 {
    let reply = app.request(["panes":[shell.id]])
    row = (reply["items"] as? [Obj])?.first { $0["name"] as? String == "sleep" }
    if row != nil { break }
    usleep(50_000)
  }
  guard let row else { throw CocoaError(.executableRuntimeMismatch) }
  // Serialize as the WebKit bridge would.
  var request = try JSONSerialization.jsonObject(with:JSONSerialization.data(withJSONObject:row)) as! Obj
  request["stop"] = true
  request["restart"] = true
  request["requireForeground"] = true
  precondition(app.request(request)["cancelled"] as? Bool == true)
  app.approve = true
  var stale = request
  stale["birth"] = "0"
  precondition(app.request(stale)["error"] != nil)
  stale = request
  stale["group"] = shell.pid
  precondition(app.request(stale)["error"] != nil)
  precondition(app.request(request)["sent"] as? Bool == true)
  precondition(app.request(request)["error"] != nil)
  precondition(kill(shell.pid,0) == 0)
  print("Verified launch tickets, cancellation, stale identities, task termination and shell survival.")
}
try verify()
