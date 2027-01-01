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
  let restart = CommandLine.arguments.contains("--restart")
  let cancelRestart = CommandLine.arguments.contains("--busy")

  private func controls(_ view: NSView) -> [NSView] {
    [view] + view.subviews.flatMap { controls($0) }
  }
  private func capture(_ name: String) {
    guard let view = window.childWindows?.first?.contentView,
          let bitmap = view.bitmapImageRepForCachingDisplay(in: view.bounds)
    else { fail("Missing update panel") }
    view.layoutSubtreeIfNeeded()
    view.displayIfNeeded()
    view.cacheDisplay(in: view.bounds, to: bitmap)
    guard let png = bitmap.representation(using: .png, properties: [:]) else { fail("Missing PNG") }
    try! png.write(to: URL(fileURLWithPath: "check.noindex/update-" + name + ".png"))
  }
  @MainActor private func preview() {
    let driver = UpdatePanel(owner: window)
    var acknowledged = 0
    for theme in ["dark","light"] {
      window.appearance = NSAppearance(named: theme == "dark" ? .darkAqua : .aqua)
      driver.showUpdateNotFoundWithError(NSError(domain:"fixture",code:0)) { acknowledged += 1 }
      capture(theme)
      guard let view = window.childWindows?.first?.contentView,
            let done = controls(view).compactMap({ $0 as? NSButton }).first,
            done.title == "Готово", !view.window!.isKeyWindow else { fail("Invalid status panel") }
      done.performClick(nil)
      guard window.childWindows?.isEmpty != false else { fail("Panel still visible") }
    }
    guard acknowledged == 2 else { fail("Missing acknowledgement") }
    driver.showDownloadInitiated { acknowledged += 1 }
    driver.showDownloadDidReceiveExpectedContentLength(100)
    driver.showDownloadDidReceiveData(ofLength: 48)
    capture("progress")
    guard let view = window.childWindows?.first?.contentView, controls(view).contains(where: {
      ($0 as? NSTextField)?.stringValue == "48%"
    }) else { fail("Missing download progress") }
    controls(view).compactMap { $0 as? NSButton }.first?.performClick(nil)
    guard acknowledged == 3 else { fail("Missing cancellation") }
    print("PASS dark and light status, acknowledgement, progress and cancellation")
    exit(0)
  }
  func applicationDidFinishLaunching(_ note: Notification) {
    guard Bundle.main.bundleIdentifier?.hasPrefix("local.yatt.fixture.") == true else { fail("Unexpected host") }
    window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 720, height: 480),
                      styleMask: [.titled], backing: .buffered, defer: false)
    window.alphaValue = 0.01
    window.ignoresMouseEvents = true
    window.orderFrontRegardless()
    if CommandLine.arguments.contains("--preview") { preview(); return }
    guard let build = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String else { fail("Missing build") }
    if build != "1" {
      let marker = Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("reopened")
      try! build.write(to: marker, atomically: true, encoding: .utf8)
      exit(0)
    }
    updater = SPUUpdater(hostBundle: .main, applicationBundle: .main,
                         userDriver: UpdatePanel(owner: window) { [unowned self] in
                           guard offered, restart || cancelRestart else { fail("Unexpected restart request") }
                           mayQuit = restart
                           return restart
                         }, delegate: nil)
    do { try updater.start() } catch { fail(error.localizedDescription) }
    updater.automaticallyChecksForUpdates = false
    updater.checkForUpdates()
    DispatchQueue.main.asyncAfter(deadline: .now()+45) { fail("No update result") }
    inspect()
  }
  func inspect() {
    if let panel = window.childWindows?.first as? NSPanel, let view = panel.contentView {
      let controls = self.controls(view)
      let labels = controls.compactMap { ($0 as? NSTextField)?.stringValue }
      if panel.title == "Не удалось обновить yatt" { fail(labels.joined(separator: " ")) }
      let buttons = controls.compactMap { $0 as? NSButton }
      let choice = restart || cancelRestart ? "Обновить и перезапустить" : "При выходе"
      if let install = buttons.first(where: { $0.title == choice }) {
        guard Set(buttons.map(\.title)).isSuperset(of: ["Обновить и перезапустить","При выходе","Позже"]),
              buttons.allSatisfy({ $0.frame.minX >= 12 && $0.frame.maxX <= view.bounds.width - 12 }),
              !offered, labels.contains("• Тест обновления"),
              panel.frame.height > 120, panel.frame.height < 500 else { fail("Invalid localized offer: \(labels)") }
        print("PASS signed update offered in Russian, panel height", panel.frame.height)
        capture("offer")
        offered = true
        install.performClick(nil)
      } else if panel.title == "Обновление готово" && offered {
        if restart { fail("Restart unexpectedly deferred") }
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
