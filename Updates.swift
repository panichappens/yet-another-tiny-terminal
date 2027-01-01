import AppKit
import Sparkle

// Use the same neutral palette and two-tone mark as the terminal. The
// native controls keep Sparkle's callbacks independent from terminal content.
private enum UpdateState {
  case checking, current, available, downloading, preparing, ready, failure
  var symbol: String {
    switch self {
    case .current, .ready: return "checkmark"
    case .failure: return "exclamationmark"
    case .available, .downloading: return "arrow.down"
    case .checking, .preparing: return "arrow.triangle.2.circlepath"
    }
  }
  var working: Bool { self == .checking || self == .downloading || self == .preparing }
}

private final class UpdateCard: NSView {
  var dark: Bool { effectiveAppearance.bestMatch(from: [.darkAqua,.aqua]) == .darkAqua }
  var fill: NSColor {
    dark ? NSColor(srgbRed: 0.188, green: 0.2, blue: 0.22, alpha: 1)
         : NSColor(srgbRed: 0.93, green: 0.94, blue: 0.95, alpha: 1)
  }
  var fraction: Double? { didSet { needsDisplay = true } }
  let state: UpdateState
  init(_ state: UpdateState) { self.state = state; super.init(frame: .zero) }
  required init?(coder: NSCoder) { nil }
  override func viewDidChangeEffectiveAppearance() {
    super.viewDidChangeEffectiveAppearance()
    needsDisplay = true
  }
  override func draw(_ dirty: NSRect) {
    fill.setFill()
    bounds.fill()
    let x: CGFloat = 22, y = bounds.height - 70
    let iconRect = NSRect(x:x, y:y, width:48, height:48)
    let edge = NSBezierPath(roundedRect: iconRect, xRadius: 12, yRadius: 12)
    NSGradient(starting: NSColor(white:0.91,alpha:1),
               ending: NSColor(srgbRed:0.7,green:0.74,blue:0.79,alpha:1))?.draw(in:edge, angle: -90)
    NSColor.white.withAlphaComponent(0.35).setStroke()
    edge.lineWidth = 0.8
    edge.stroke()
    for sign: CGFloat in [-1,1] {
      let arrow = NSBezierPath()
      arrow.move(to:NSPoint(x:x+25, y:y+24))
      arrow.line(to:NSPoint(x:x+13, y:y+24+sign*12))
      arrow.line(to:NSPoint(x:x+25, y:y+24+sign*12))
      arrow.line(to:NSPoint(x:x+37, y:y+24))
      arrow.close()
      NSColor(white:sign > 0 ? 0.425 : 0.275, alpha:1).setFill()
      arrow.fill()
    }
    let badge = NSRect(x:x+32, y:y-4, width:20, height:20)
    fill.setFill()
    NSBezierPath(ovalIn:badge.insetBy(dx:-2,dy:-2)).fill()
    let color: NSColor
    switch state {
    case .failure: color = NSColor(srgbRed:1,green:0.71,blue:0.73,alpha:1)
    case .ready, .current: color = NSColor(srgbRed:0.63,green:0.84,blue:0.76,alpha:1)
    default: color = NSColor(srgbRed:0.7,green:0.81,blue:0.92,alpha:1)
    }
    color.setFill()
    NSBezierPath(ovalIn:badge).fill()
    if let fraction {
      let track = NSRect(x:20, y:80, width:bounds.width-40, height:5)
      NSColor.labelColor.withAlphaComponent(0.10).setFill()
      let mask = NSBezierPath(roundedRect:track,xRadius:2.5,yRadius:2.5)
      mask.fill()
      NSGraphicsContext.saveGraphicsState()
      mask.addClip()
      (dark ? color : NSColor(srgbRed:0.31,green:0.45,blue:0.56,alpha:1)).setFill()
      var completed = track
      completed.size.width *= fraction
      completed.fill()
      NSGraphicsContext.restoreGraphicsState()
    }
    NSColor.separatorColor.setFill()
    NSRect(x:20,y:65,width:bounds.width-40,height:0.5).fill()
  }
}

private final class UpdateButton: NSButton {
  var primary = false
  override func draw(_ dirty: NSRect) {
    let dark = effectiveAppearance.bestMatch(from:[.darkAqua,.aqua]) == .darkAqua
    let color = primary ? NSColor(white:dark ? 0.89 : 0.20,alpha:1) :
      NSColor.labelColor.withAlphaComponent(0.075)
    color.withAlphaComponent(isHighlighted ? (primary ? 0.76 : 0.16) : color.alphaComponent).setFill()
    NSBezierPath(roundedRect:bounds,xRadius:9,yRadius:9).fill()
    let text = NSAttributedString(string:title,attributes:[
      .font:NSFont.systemFont(ofSize:13,weight:.medium),
      .foregroundColor:primary ? NSColor(white:dark ? 0.12 : 1,alpha:1) : NSColor.labelColor
    ])
    let size = text.size()
    text.draw(at:NSPoint(x:round((bounds.width-size.width)/2),y:round((bounds.height-size.height)/2)))
  }
}

// Keep the updater native. Terminal output and the web view never choose a feed,
// an archive, or whether to install an update.
@MainActor
final class UpdatePanel: NSObject, SPUUserDriver, NSWindowDelegate {
  private weak var owner: NSWindow?
  private var panel: NSPanel?
  private var completion: ((Bool) -> Void)?
  private var progress: NSProgressIndicator?
  private var percent: NSTextField?
  private var offeredVersion: String?
  private var expected: UInt64 = 0
  private var received: UInt64 = 0
  private var showingReady = false

  private var restartWhenReady = false
  private var deferredAction: (() -> Void)?
  private let authorizeRelaunch: () -> Bool

  init(owner: NSWindow, authorizeRelaunch: @escaping () -> Bool = { true }) {
    self.owner = owner
    self.authorizeRelaunch = authorizeRelaunch
  }

  private func present(_ state: UpdateState, _ title: String, _ details: String = "", accept: String? = nil,
                       cancel: String? = nil, target: String? = nil, onQuit: (() -> Void)? = nil,
                       reply: ((Bool) -> Void)? = nil) {
    hide()
    completion = reply
    deferredAction = onQuit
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
    let width: CGFloat = onQuit == nil ? 406 : 472, inset: CGFloat = 20, header: CGFloat = 92
    let contentWidth = width - 2*inset
    let card = UpdateCard(state)
    func label(_ value: String, _ size: CGFloat, _ weight: NSFont.Weight = .regular) -> NSTextField {
      let field = NSTextField(labelWithString: value)
      field.font = .systemFont(ofSize: size, weight: weight)
      field.textColor = .secondaryLabelColor
      field.lineBreakMode = .byTruncatingTail
      card.addSubview(field)
      return field
    }
    var y: CGFloat = 66
    if state.working {
      let bar = NSProgressIndicator(frame: NSRect(x:inset, y:y+14, width:contentWidth, height:6))
      bar.style = .bar
      bar.controlSize = .small
      bar.isIndeterminate = true
      bar.startAnimation(nil)
      progress = bar
      card.addSubview(bar)
      y += 24
    }
    if !details.isEmpty {
      let label = NSTextField(wrappingLabelWithString: details)
      label.font = .systemFont(ofSize: 13)
      label.textColor = .labelColor.withAlphaComponent(0.86)
      label.isSelectable = true
      label.preferredMaxLayoutWidth = contentWidth-14
      let lines = ceil(label.cell?.cellSize(forBounds: NSRect(x:0,y:0,width:contentWidth-14,height:10000)).height ?? 20)
      let visible = min(lines, max(90, min(228, (owner?.frame.height ?? 480) - 216)))
      label.frame = NSRect(x:0, y:0, width:contentWidth-14, height:lines)
      let scroll = NSScrollView(frame:NSRect(x:inset-2, y:y+17, width:contentWidth+2, height:visible))
      scroll.drawsBackground = false
      scroll.hasVerticalScroller = lines > visible
      scroll.documentView = label
      card.addSubview(scroll)
      y += 17+visible
    }
    let height = y+header
    card.frame = NSRect(x:0, y:0, width:width, height:height)
    let heading = label(title, 16, .semibold)
    heading.textColor = .labelColor
    heading.frame = NSRect(x:86,y:height-44,width:width-98,height:22)
    let version = Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? ""
    let build = Bundle.main.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? ""
    let line = target.map { "yatt \(version)  →  \($0)" } ?? "yatt \(version)   ·   " + tr("Сборка {0}",build)
    label(line,13).frame = NSRect(x:86,y:height-68,width:width-98,height:19)
    let badge = NSImageView(frame:NSRect(x:58,y:height-70,width:12,height:12))
    badge.image = NSImage(systemSymbolName:state.symbol,accessibilityDescription:nil)
    badge.symbolConfiguration = .init(pointSize:11,weight:.bold)
    badge.contentTintColor = NSColor(white:0.16,alpha:1)
    card.addSubview(badge)
    var right = width-inset
    func action(_ text: String, primary: Bool, selector: Selector) {
      let button = UpdateButton(title:text,target:self,action:selector)
      button.primary = primary
      button.isBordered = false
      button.font = .systemFont(ofSize:13,weight:.medium)
      let size = max(84,ceil((text as NSString).size(withAttributes:[.font:button.font!]).width)+30)
      right -= size
      button.frame = NSRect(x:right,y:17,width:size,height:32)
      card.addSubview(button)
      right -= 9
    }
    if let accept { action(accept,primary:true,selector:#selector(confirm)) }
    if onQuit != nil { action(tr("При выходе"),primary:false,selector:#selector(installOnQuit)) }
    if let cancel { action(cancel,primary:false,selector:#selector(decline)) }
    if state == .current {
      let clock = NSImageView(frame:NSRect(x:21,y:26,width:14,height:14))
      clock.image = NSImage(systemSymbolName:"clock",accessibilityDescription:nil)
      clock.contentTintColor = .secondaryLabelColor
      card.addSubview(clock)
      let time = DateFormatter.localizedString(from: Date(),dateStyle:.none,timeStyle:.short)
      label(tr("Проверено в {0}",time),12).frame = NSRect(x:40,y:24,width:right-40,height:17)
    } else if state.working {
      percent = label("",12,.medium)
      percent?.font = .monospacedDigitSystemFont(ofSize:12,weight:.medium)
      percent?.frame = NSRect(x:inset,y:24,width:96,height:17)
    }
    window.setContentSize(card.frame.size)
    window.contentView = card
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
    percent = nil
    if let panel { panel.parent?.removeChildWindow(panel); panel.orderOut(nil) }
    panel = nil
    completion = nil
    deferredAction = nil
    showingReady = false
  }
  private func finish(_ accepted: Bool) {
    let reply = completion
    hide()
    reply?(accepted)
  }
  @objc private func installOnQuit() {
    let action = deferredAction
    hide()
    action?()
  }
  @objc private func confirm() { finish(true) }
  @objc private func decline() { finish(false) }

  func show(_ request: SPUUpdatePermissionRequest, reply: @escaping (SUUpdatePermissionResponse) -> Void) {
    reply(SUUpdatePermissionResponse(automaticUpdateChecks: false, sendSystemProfile: false))
  }
  func showUserInitiatedUpdateCheck(cancellation: @escaping () -> Void) {
    present(.checking, tr("Проверяем обновления…"), cancel: tr("Отмена"), reply: { _ in cancellation() })
  }
  func showUpdateFound(with item: SUAppcastItem, state: SPUUserUpdateState,
                       reply: @escaping (SPUUserUpdateChoice) -> Void) {
    offeredVersion = item.displayVersionString
    restartWhenReady = false
    if state.stage == .installing {
      present(.ready, tr("Обновление готово"), accept: tr("Перезапустить"),
              cancel: tr("При выходе"), target: offeredVersion, reply: { [weak self] accepted in
        self?.restartWhenReady = accepted
        self?.showReady(toInstallAndRelaunch: reply)
      })
      return
    }
    guard !item.isInformationOnlyUpdate else { reply(.dismiss); return }
    let sections = (item.itemDescription ?? "").components(separatedBy: "\n\nРусский\n")
    let notes = interfaceLanguage.code == "ru" && sections.count == 2 ? sections[1] : sections[0]
    present(.available, tr("Доступно обновление"),
            notes.trimmingCharacters(in: .whitespacesAndNewlines),
            accept: tr("Обновить и перезапустить"), cancel: tr("Позже"), target: item.displayVersionString,
            onQuit: { reply(.install) }) { [weak self] accepted in
      self?.restartWhenReady = accepted
      reply(accepted ? .install : .dismiss)
    }
  }
  // Release notes are embedded as plain text in our signed feed.
  func showUpdateReleaseNotes(with data: SPUDownloadData) {}
  func showUpdateReleaseNotesFailedToDownloadWithError(_ error: Error) {}
  func showUpdateNotFoundWithError(_ error: Error, acknowledgement: @escaping () -> Void) {
    present(.current, tr("Установлена последняя версия"), accept: tr("Готово"), reply: { _ in acknowledgement() })
  }
  func showUpdaterError(_ error: Error, acknowledgement: @escaping () -> Void) {
    restartWhenReady = false
    present(.failure, tr("Не удалось обновить yatt"), error.localizedDescription, accept: tr("Готово"), reply: { _ in acknowledgement() })
  }
  func showDownloadInitiated(cancellation: @escaping () -> Void) {
    expected = 0
    received = 0
    present(.downloading, tr("Загружаем обновление…"), cancel: tr("Отмена"), target: offeredVersion, reply: { _ in cancellation() })
  }
  func showDownloadDidReceiveExpectedContentLength(_ length: UInt64) { expected = length }
  func showDownloadDidReceiveData(ofLength length: UInt64) {
    received += length
    if expected > 0 { setProgress(Double(received) / Double(expected)) }
  }
  func showDownloadDidStartExtractingUpdate() {
    present(.preparing, tr("Готовим обновление…"), target: offeredVersion)
  }
  private func setProgress(_ value: Double) {
    guard let card = panel?.contentView as? UpdateCard, card.state.working, value.isFinite else { return }
    progress?.stopAnimation(nil)
    progress?.isHidden = true
    let fraction = min(1, max(0, value))
    card.fraction = fraction
    percent?.stringValue = "\(Int(fraction*100))%"
  }
  func showExtractionReceivedProgress(_ value: Double) { setProgress(value) }
  private func readyToQuit() {
    present(.ready, tr("Обновление готово"), tr("Продолжай работу. Обновление установится при следующем выходе из yatt."), accept: tr("Готово"), target: offeredVersion)
    showingReady = true
  }
  func showReady(toInstallAndRelaunch reply: @escaping (SPUUserUpdateChoice) -> Void) {
    let restart = restartWhenReady
    restartWhenReady = false
    hide()
    // Only the explicit restart choice may ask Sparkle to close the terminal.
    if restart && authorizeRelaunch() {
      reply(.install)
    } else {
      readyToQuit()
      reply(.dismiss)
    }
  }
  func showInstallingUpdate(withApplicationTerminated terminated: Bool, retryTerminatingApplication: @escaping () -> Void) {}
  func showUpdateInstalledAndRelaunched(_ relaunched: Bool, acknowledgement: @escaping () -> Void) {
    acknowledgement()
  }
  func dismissUpdateInstallation() { if !showingReady { hide() } }
  func showUpdateInFocus() { panel?.orderFront(nil) }
}
