// A disposable host for the production Sparkle driver. Never launch the user's app.
import AppKit
import Sparkle

let interfaceLanguage = (code: "ru", app: "fixture")
func tr(_ string: String, _ argument: String? = nil) -> String {
  string.replacingOccurrences(of: "{0}", with: argument ?? "")
}
func fail(_ message: String) -> Never { print(message); exit(1) }

final class Probe: NSObject, NSApplicationDelegate {
  var window: NSWindow!
  var updater: SPUUpdater!
  var offered = false
  var mayQuit = false

  func applicationDidFinishLaunching(_ note: Notification) {
    guard Bundle.main.bundleIdentifier?.hasPrefix("local.yatt.fixture.") == true,
          Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String == "1"
    else { fail("Unexpected launch") }
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 720, height: 480),
                      styleMask: [.titled], backing: .buffered, defer: false)
    window.alphaValue = 0.01
    window.ignoresMouseEvents = true
    window.orderFrontRegardless()
    updater = SPUUpdater(hostBundle: .main, applicationBundle: .main,
                         userDriver: UpdatePanel(owner: window), delegate: nil)
    do { try updater.start() } catch { fail(error.localizedDescription) }
    updater.automaticallyChecksForUpdates = false
    updater.checkForUpdates()
    DispatchQueue.main.asyncAfter(deadline: .now()+45) { fail("No update result") }
    inspect()
  }
  func inspect() {
    if let panel = window.childWindows?.first as? NSPanel, let view = panel.contentView {
      let controls = view.subviews.flatMap { $0.subviews + $0.subviews.flatMap { $0.subviews } }
      let labels = controls.compactMap { ($0 as? NSTextField)?.stringValue }
      if panel.title == "Не удалось обновить yatt" { fail(labels.joined(separator: " ")) }
      if let install = controls.compactMap({ $0 as? NSButton }).first(where: { $0.title == "Установить при выходе" }) {
        guard !offered, labels.contains("• Тест обновления"),
              panel.frame.height > 120, panel.frame.height < 500 else { fail("Invalid localized offer: \(labels)") }
        print("PASS signed update offered in Russian, panel height", panel.frame.height)
        offered = true
        install.performClick(nil)
      } else if panel.title == "Обновление готово" && offered {
        DispatchQueue.main.asyncAfter(deadline: .now()+1) {
          print("PASS still running after download, quitting normally")
          self.mayQuit = true
          NSApp.terminate(nil)
        }
        return
      }
    }
    DispatchQueue.main.asyncAfter(deadline: .now()+0.1) { self.inspect() }
  }
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    guard mayQuit else { fail("Unexpected automatic termination") }
    return .terminateNow
  }
}
setbuf(stdout, nil)
let app = NSApplication.shared
let probe = Probe()
app.delegate = probe
app.setActivationPolicy(.accessory)
app.run()
