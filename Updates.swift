import AppKit
import Sparkle

// Keep the updater native. Terminal output and the web view never choose a feed,
// an archive, or whether to install an update.
@MainActor
final class UpdatePanel: NSObject, SPUUserDriver, NSWindowDelegate {
  private weak var owner: NSWindow?
  private var panel: NSPanel?
  private var completion: ((Bool) -> Void)?
  private var progress: NSProgressIndicator?
  private var expected: UInt64 = 0
  private var received: UInt64 = 0
  private var showingReady = false

  init(owner: NSWindow) { self.owner = owner }

  private func present(_ title: String, _ details: String = "", accept: String? = nil,
                       cancel: String? = nil, working: Bool = false,
                       reply: ((Bool) -> Void)? = nil) {
    hide()
    completion = reply
    let window = NSPanel(contentRect: .zero, styleMask: [.titled, .nonactivatingPanel, .fullSizeContentView],
                         backing: .buffered, defer: false)
    window.title = title
    window.titleVisibility = .hidden
    window.titlebarAppearsTransparent = true
    window.isMovableByWindowBackground = true
    window.isReleasedWhenClosed = false
    window.hidesOnDeactivate = true
    window.becomesKeyOnlyIfNeeded = true
    window.appearance = owner?.appearance
    window.delegate = self
    let stack = NSStackView()
    stack.orientation = .vertical
    stack.spacing = 14
    stack.alignment = .leading
    let width: CGFloat = 340
    func add(_ view: NSView) {
      stack.addArrangedSubview(view)
      view.widthAnchor.constraint(equalToConstant: width).isActive = true
    }
    let heading = NSTextField(wrappingLabelWithString: title)
    heading.font = .systemFont(ofSize: 16, weight: .semibold)
    heading.preferredMaxLayoutWidth = width
    add(heading)
    if !details.isEmpty {
      let label = NSTextField(wrappingLabelWithString: details)
      label.preferredMaxLayoutWidth = width
      label.textColor = .secondaryLabelColor
      label.font = .systemFont(ofSize: 13)
      add(label)
    }
    if working {
      let bar = NSProgressIndicator()
      bar.style = .bar
      bar.isIndeterminate = true
      bar.startAnimation(nil)
      progress = bar
      add(bar)
    }
    if accept != nil || cancel != nil {
      let buttons = NSStackView()
      buttons.spacing = 10
      buttons.addArrangedSubview(NSView())
      if let cancel {
        buttons.addArrangedSubview(NSButton(title: cancel, target: self, action: #selector(decline)))
      }
      if let accept {
        let button = NSButton(title: accept, target: self, action: #selector(confirm))
        button.bezelColor = .controlAccentColor
        buttons.addArrangedSubview(button)
      }
      add(buttons)
    }
    let height = stack.fittingSize.height
    window.setContentSize(NSSize(width: width + 44, height: height + 44))
    stack.frame = NSRect(x: 22, y: 22, width: width, height: height)
    window.contentView?.addSubview(stack)
    window.center()
    if let parent = owner, parent.isVisible {
      let f = parent.frame
      window.setFrameTopLeftPoint(NSPoint(x: f.midX - window.frame.width / 2, y: f.midY + window.frame.height / 2))
      parent.addChildWindow(window, ordered: .above)
    }
    panel = window
    // Do not activate yatt or take keyboard focus away from a live shell.
    window.orderFront(nil)
  }

  private func hide() {
    progress?.stopAnimation(nil)
    progress = nil
    if let panel { panel.parent?.removeChildWindow(panel); panel.orderOut(nil) }
    panel = nil
    completion = nil
    showingReady = false
  }
  private func finish(_ accepted: Bool) {
    let reply = completion
    hide()
    reply?(accepted)
  }
  @objc private func confirm() { finish(true) }
  @objc private func decline() { finish(false) }

  func show(_ request: SPUUpdatePermissionRequest, reply: @escaping (SUUpdatePermissionResponse) -> Void) {
    reply(SUUpdatePermissionResponse(automaticUpdateChecks: false, sendSystemProfile: false))
  }
  func showUserInitiatedUpdateCheck(cancellation: @escaping () -> Void) {
    present(tr("Проверяем обновления…"), cancel: tr("Отмена"), working: true) { _ in cancellation() }
  }
  func showUpdateFound(with item: SUAppcastItem, state: SPUUserUpdateState,
                       reply: @escaping (SPUUserUpdateChoice) -> Void) {
    if state.stage == .installing {
      readyToQuit()
      reply(.dismiss)
      return
    }
    guard !item.isInformationOnlyUpdate else { reply(.dismiss); return }
    let sections = (item.itemDescription ?? "").components(separatedBy: "\n\nРусский\n")
    let notes = interfaceLanguage.code == "ru" && sections.count == 2 ? sections[1] : sections[0]
    present(tr("Доступна yatt {0}", item.displayVersionString),
            notes.trimmingCharacters(in: .whitespacesAndNewlines),
            accept: tr("Установить при выходе"), cancel: tr("Позже")) { accepted in
      reply(accepted ? .install : .dismiss)
    }
  }
  // Release notes are embedded as plain text in our signed feed.
  func showUpdateReleaseNotes(with data: SPUDownloadData) {}
  func showUpdateReleaseNotesFailedToDownloadWithError(_ error: Error) {}
  func showUpdateNotFoundWithError(_ error: Error, acknowledgement: @escaping () -> Void) {
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    present(tr("Установлена последняя версия"), "yatt " + version, accept: "OK") { _ in acknowledgement() }
  }
  func showUpdaterError(_ error: Error, acknowledgement: @escaping () -> Void) {
    present(tr("Не удалось обновить yatt"), error.localizedDescription, accept: "OK") { _ in acknowledgement() }
  }
  func showDownloadInitiated(cancellation: @escaping () -> Void) {
    expected = 0
    received = 0
    present(tr("Загружаем обновление…"), cancel: tr("Отмена"), working: true) { _ in cancellation() }
  }
  func showDownloadDidReceiveExpectedContentLength(_ length: UInt64) { expected = length }
  func showDownloadDidReceiveData(ofLength length: UInt64) {
    received += length
    if expected > 0 { setProgress(Double(received) / Double(expected)) }
  }
  func showDownloadDidStartExtractingUpdate() {
    present(tr("Готовим обновление…"), working: true)
  }
  private func setProgress(_ value: Double) {
    progress?.isIndeterminate = false
    progress?.doubleValue = min(1, max(0, value)) * 100
  }
  func showExtractionReceivedProgress(_ value: Double) { setProgress(value) }
  private func readyToQuit() {
    present(tr("Обновление готово"), tr("Продолжай работу. Обновление установится при следующем выходе из yatt."), accept: "OK")
    showingReady = true
  }
  func showReady(toInstallAndRelaunch reply: @escaping (SPUUserUpdateChoice) -> Void) {
    // At this stage .install would ask the app to quit. Dismiss keeps Sparkle's
    // prepared installer waiting for ordinary termination, including cancelled quits.
    readyToQuit()
    reply(.dismiss)
  }
  func showInstallingUpdate(withApplicationTerminated terminated: Bool, retryTerminatingApplication: @escaping () -> Void) {}
  func showUpdateInstalledAndRelaunched(_ relaunched: Bool, acknowledgement: @escaping () -> Void) {
    acknowledgement()
  }
  func dismissUpdateInstallation() { if !showingReady { hide() } }
  func showUpdateInFocus() { panel?.orderFront(nil) }
}
