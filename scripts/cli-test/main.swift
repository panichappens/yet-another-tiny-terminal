import Foundation

let fm = FileManager.default
let base = fm.temporaryDirectory.appendingPathComponent("yatt-cli-" + UUID().uuidString)
try fm.createDirectory(at: base, withIntermediateDirectories: false)
defer { try? fm.removeItem(at: base) }
let target = URL(fileURLWithPath: "/bin/zsh")
func fixture(_ name: String) throws -> CLISetup {
  let home = base.appendingPathComponent(name)
  try fm.createDirectory(at: home, withIntermediateDirectories: false)
  return CLISetup(home: home, target: target)
}
func expectFailure(_ setup: CLISetup, _ failure: CLISetup.Failure) throws {
  do {
    try setup.install(pathReady: false)
    fatalError("unexpected setup success")
  } catch let error as CLISetup.Failure {
    precondition(error == failure)
  }
}

let clean = try fixture("new home")
try clean.install(pathReady: false)
let rc = clean.home.appendingPathComponent(".zshrc")
let block = CLISetup.pathBlock + "\n"
let first = try String(contentsOf: rc, encoding: .utf8)
precondition(first == block)
let user = "export EXAMPLE='my project' # no trailing newline"
try user.write(to: rc, atomically: true, encoding: .utf8)
try clean.install(pathReady: false)
try clean.install(pathReady: false)
let text = try String(contentsOf: rc, encoding: .utf8)
precondition(text == user + "\n" + block)
let link = clean.home.appendingPathComponent(".local/bin/yatt")
let installed = try fm.destinationOfSymbolicLink(atPath: link.path)
precondition(installed == target.path)

let onPath = try fixture("path")
try onPath.install(pathReady: true)
precondition(!fm.fileExists(atPath: onPath.home.appendingPathComponent(".zshrc").path))

let occupied = try fixture("conflict")
let existing = occupied.home.appendingPathComponent(".local/bin/yatt")
try fm.createDirectory(at: existing.deletingLastPathComponent(), withIntermediateDirectories: true)
try user.write(to: existing, atomically: false, encoding: .utf8)
try expectFailure(occupied, .link)
let original = try String(contentsOf: existing, encoding: .utf8)
precondition(original == user && !fm.fileExists(atPath: occupied.home.appendingPathComponent(".zshrc").path))

let redirect = try fixture("redirect")
try fm.createSymbolicLink(at: redirect.home.appendingPathComponent(".local"), withDestinationURL: base)
try expectFailure(redirect, .link)
precondition(!fm.fileExists(atPath: base.appendingPathComponent("bin").path))

let blocked = try fixture("dotfiles")
try fm.createSymbolicLink(at: blocked.home.appendingPathComponent(".zshrc"), withDestinationURL: existing)
try expectFailure(blocked, .profile)
precondition(!fm.fileExists(atPath: blocked.home.appendingPathComponent(".local/bin/yatt").path))
let unchanged = try String(contentsOf: existing, encoding: .utf8)
precondition(unchanged == user)
print("Verified CLI setup, existing PATH, retry, conflicts and rollback.")
