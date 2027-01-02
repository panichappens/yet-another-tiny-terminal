import AppKit

// Peek mirrors one command. A panel never owns a shell, sends input or stores
// output in the workspace layout. AppKit coordinates are in screen points.
final class PeekWindows {
  private weak var owner: App?
  private var stack = [PeekPanel]()
  private var dragging: PeekPanel?
  private var ticker: Timer?
  private var away = false
  private var dark = false
  private var opacity: CGFloat = 0.8
  private let gap: CGFloat = 12
  private let width: CGFloat = 362

  init(_ owner: App) { self.owner = owner }

  func background(_ value: Bool) {
    guard away != value else { return }
    away = value
    owner?.send("peekBackground", ["away":value])
  }

  func style(dark: Bool, density: Int) {
    self.dark = dark
    opacity = CGFloat(min(100, max(68, density))) / 100
    for p in stack { p.style(dark, opacity) }
  }

  func receive(_ input: Obj, id: String) {
    guard let key = input["key"] as? String, UUID(uuidString: key) != nil,
          let kind = input["kind"] as? String else { return }
    let existing = stack.first { $0.key == key && $0.source == id }
    switch kind {
    case "open":
      guard existing == nil, owner?.active[id] != nil,
            let title = input["text"] as? String else { return }
      let p = PeekPanel(id, key, title, self)
      p.style(dark, opacity)
      p.update(input)
      stack.append(p)
      if input["drag"] as? Bool == true { beginDrag(p) }
      else { arrange() }
      guard stack.contains(p) else { return }
      p.orderFrontRegardless()
      updateTimer()
    case "update":
      guard let p = existing, p.code == nil else { return }
      let height = p.cardHeight
      p.update(input)
      if p.cardHeight != height { arrange() }
      if p.code != nil || p.port != nil { updateTimer() }
    case "drag":
      if let p = existing { beginDrag(p) }
    case "close":
      if let p = existing { close(p, notify: false) }
    default: break
    }
  }

  func close(_ p: PeekPanel, focus: Bool = false, notify: Bool = true) {
    guard let i = stack.firstIndex(of: p) else { return }
    if dragging === p { dragging = nil }
    stack.remove(at: i)
    p.orderOut(nil)
    p.close()
    arrange()
    updateTimer()
    if notify { owner?.send("peekClosed", ["id": p.source, "key": p.key, "focus": focus]) }
    if focus && !qa { owner?.reveal() }
  }

  func perform(_ action: String, on p: PeekPanel) {
    guard stack.contains(p), let owner, owner.active[p.source] != nil else { return }
    if action == "browser", let port = p.port {
      // Only a live listener belonging to this pane can be opened. Neither
      // the hostname nor a path from terminal output is passed to the OS.
      owner.peekListener(p.source, port:port) { [weak self,weak p] found in
        guard let self, let p, self.stack.contains(p), p.port == port else { return }
        if found, let url = p.localURL {
          #if YATT_QA
          if qa { self.lastURL = url.absoluteString; return }
          #endif
          if NSWorkspace.shared.open(url) { return }
        }
        if !qa { self.owner?.reveal() }
        self.owner?.send("notice",["text":tr("Локальный сервер недоступен.")])
      }
      return
    }
    guard action == "restart" || (action == "stop" && p.code == nil) else { return }
    owner.send("peekAction", ["id":p.source,"key":p.key,"action":action,"live":p.code == nil])
    if !qa { owner.reveal() }
  }

  func remove(source: String? = nil) {
    for p in stack where source == nil || p.source == source { close(p, notify: false) }
  }

  private func updateTimer() {
    if !stack.contains(where: { $0.code == nil && $0.port == nil }) {
      ticker?.invalidate()
      ticker = nil
    } else if ticker == nil {
      let timer = Timer(timeInterval: 0.5, repeats: true) { [weak self] _ in
        guard let self else { return }
        for p in self.stack where p.code == nil && p.port == nil {
          p.face.setNeedsDisplay(p.face.timeRect)
        }
      }
      timer.tolerance = 0.1
      RunLoop.main.add(timer, forMode: .common)
      ticker = timer
    }
  }

  private func screen(at point: NSPoint? = nil) -> NSRect {
    let hit = point.flatMap { pt in NSScreen.screens.first { $0.frame.contains(pt) } }
    let visible = (hit ?? owner?.window.screen ?? NSScreen.main)?.visibleFrame
      ?? NSRect(x: 0, y: 0, width: 900, height: 600)
    return visible.insetBy(dx: 14, dy: 14)
  }

  private func frame(_ p: PeekPanel, top: NSPoint, in area: NSRect) -> NSRect {
    let size = NSSize(width: min(width, area.width), height: p.cardHeight)
    let x = min(max(top.x, area.minX), area.maxX-size.width)
    let y = min(max(top.y-size.height, area.minY), area.maxY-size.height)
    return NSRect(origin: NSPoint(x: x.rounded(), y: y.rounded()), size: size)
  }

  // Pack from the top-right. Freely positioned windows keep their top edge
  // when their contents change, including when a failed task expands.
  func arrange() {
    let area = screen()
    var occupied = [NSRect]()
    for p in stack where p !== dragging && p.manual {
      let current = p.frame
      let f = frame(p, top: NSPoint(x: current.minX, y: current.maxY),
                    in: screen(at: NSPoint(x: current.midX, y: current.midY)))
      p.place(f)
      occupied.append(f)
    }
    for p in stack where p !== dragging && !p.manual {
      var top = NSPoint(x: area.maxX-width, y: area.maxY)
      var dest = frame(p, top: top, in: area)
      while let obstacle = occupied.first(where: { $0.insetBy(dx: -gap+0.5, dy: -gap+0.5).intersects(dest) }) {
        top.y = obstacle.minY-gap
        if top.y-p.cardHeight < area.minY {
          top.x -= width+gap
          top.y = area.maxY
          if top.x < area.minX {
            // Keep every close button reachable on a smaller display.
            let offset = CGFloat(occupied.count % 8) * 24
            top = NSPoint(x: area.maxX-width-offset, y: area.maxY-offset)
            dest = frame(p, top: top, in: area)
            break
          }
        }
        dest = frame(p, top: top, in: area)
      }
      p.place(dest)
      occupied.append(dest)
    }
  }

  func move(_ p: PeekPanel, mouse: NSPoint, offset: NSPoint) {
    p.manual = true
    let area = screen(at: mouse)
    var top = NSPoint(x: mouse.x-offset.x, y: mouse.y+offset.y)
    if abs(top.x-area.minX)<14 { top.x = area.minX }
    if abs(top.x+width-area.maxX)<14 { top.x = area.maxX-width }
    if abs(top.y-area.maxY)<14 { top.y = area.maxY }
    if abs(top.y-p.cardHeight-area.minY)<14 { top.y = area.minY+p.cardHeight }
    p.place(frame(p, top: top, in: area))
  }

  func drop(_ p: PeekPanel) {
    let others = stack.filter { !$0.manual && $0 !== p }
    if others.contains(where: { $0.frame.insetBy(dx: -12, dy: -22).intersects(p.frame) })
        || (abs(p.frame.maxX-screen().maxX)<2 && abs(p.frame.maxY-screen().maxY)<2) {
      p.manual = false
    }
    arrange()
  }

  private func beginDrag(_ p: PeekPanel) {
    dragging = p
    followDrag(ended: NSEvent.pressedMouseButtons & 1 == 0)
  }

  func followDrag(ended: Bool) {
    guard let p = dragging else { return }
    let point = NSEvent.mouseLocation
    move(p, mouse: point, offset: NSPoint(x: width/2, y: 25))
    if ended {
      dragging = nil
      if owner?.window.frame.contains(point) == true { close(p) }
      else { drop(p) }
    }
  }

  #if YATT_QA
  private var lastURL = ""
  func inspect(_ input: Obj) -> Obj {
    if let value = input["away"] as? Bool { background(value) }
    let index = input["index"] as? Int ?? 0
    if stack.indices.contains(index) {
      let p = stack[index]
      switch input["action"] as? String {
      case "fold": p.toggle()
      case "return": close(p, focus:true)
      case "close": close(p)
      case "stop","restart","browser":
        let menu = p.face.actionMenu()
        if let action = input["action"] as? String,
           let i = menu.items.firstIndex(where:{ $0.representedObject as? String == action }) {
          menu.performActionForItem(at:i)
        }
      case "move":
        let rect = screen()
        move(p, mouse:NSPoint(x:rect.minX+4,y:rect.maxY-8),offset:.zero)
        drop(p)
      default: break
      }
      if let name = input["shot"] as? String, name.allSatisfy({ $0.isLetter || $0 == "-" }),
         let view = p.contentView {
        view.layoutSubtreeIfNeeded()
        view.displayIfNeeded()
        if let bitmap = view.bitmapImageRepForCachingDisplay(in:view.bounds) {
          view.cacheDisplay(in:view.bounds,to:bitmap)
          let path = URL(fileURLWithPath:"peek-"+name+".png")
          try? bitmap.representation(using:.png,properties:[:])?.write(to:path)
        }
      }
    }
    let panels: [Obj] = stack.map { p in
      ["source":p.source,"command":p.command,"lines":p.lines,"fold":p.compact,"code":p.code ?? -1,"stopped":p.stopped,
       "percent":p.percent ?? -1,"port":p.port ?? -1,"x":p.frame.minX,"y":p.frame.minY,
       "height":p.frame.height,"manual":p.manual,"floating":p.level == .floating && !p.hidesOnDeactivate,
       "dark":p.face.dark,"label":p.face.toolTip ?? "","actions":p.face.actionMenu().items.compactMap { $0.representedObject as? String }]
    }
    return ["panels":panels,"timer":ticker != nil,"url":lastURL]
  }
  #endif
}

final class PeekPanel: NSPanel {
  let source: String
  let key: String
  let command: String
  weak var manager: PeekWindows?
  let face = PeekFace(frame: .zero)
  private let glass = NSVisualEffectView(frame: .zero)
  private var started = ProcessInfo.processInfo.systemUptime
  private var elapsed: Double = 0
  private var userFolded = false
  var manual = false
  private(set) var compact = false
  private(set) var code: Int?
  private(set) var stopped = false
  private(set) var lines = [String]()
  private(set) var percent: Int?
  private(set) var port: Int?
  private var https = false
  var localURL: URL? {
    guard let port else { return nil }
    return URL(string:(https ? "https" : "http")+"://localhost:"+String(port))
  }
  var cardHeight: CGFloat { compact ? 50 : 139 }

  init(_ id: String, _ key: String, _ text: String, _ manager: PeekWindows) {
    self.source = id
    self.key = key
    self.manager = manager
    self.command = String(text.split(whereSeparator: { $0.isNewline }).joined(separator: " ").prefix(320))
    super.init(contentRect: NSRect(x: 0, y: 0, width: 362, height: 139),
               styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
    isReleasedWhenClosed = false
    level = .floating
    collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
    isFloatingPanel = true
    hidesOnDeactivate = false
    canHide = false
    isOpaque = false
    backgroundColor = .clear
    hasShadow = true
    isMovable = false
    isExcludedFromWindowsMenu = true
    title = "Peek"
    if qa { alphaValue = 0.02; ignoresMouseEvents = true }
    glass.blendingMode = .behindWindow
    glass.state = .active
    glass.wantsLayer = true
    glass.layer?.masksToBounds = true
    glass.layer?.cornerCurve = .continuous
    glass.layer?.borderWidth = 0.8
    contentView = glass
    face.frame = glass.bounds
    face.autoresizingMask = [.width,.height]
    glass.addSubview(face)
    face.connect(self)
  }
  override var canBecomeKey: Bool { false }
  override var canBecomeMain: Bool { false }

  func style(_ dark: Bool, _ opacity: CGFloat) {
    appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
    glass.material = dark ? .hudWindow : .sidebar
    glass.layer?.borderColor = NSColor.white.withAlphaComponent(dark ? 0.22 : 0.74).cgColor
    face.dark = dark
    face.opacity = opacity
    face.refresh()
  }

  func place(_ rect: NSRect) {
    if rect != frame {
      setFrame(rect, display: true)
      invalidateShadow()
    }
  }

  func update(_ input: Obj) {
    let next = (input["lines"] as? [String] ?? []).suffix(3).map { String($0.prefix(400)) }
    if let ms = input["ms"] as? Double {
      elapsed = max(0,ms/1000)
      started = ProcessInfo.processInfo.systemUptime-elapsed
    }
    if let result = input["code"] as? Int {
      code = result
      stopped = result == 130 && input["stopped"] as? Bool == true
      compact = stopped || result == 0
      port = nil
      percent = nil
    } else {
      if let value = input["port"] as? Int, (1...65535).contains(value) {
        if port == nil && !userFolded { compact = true }
        if port != value || input["https"] != nil { https = input["https"] as? Bool == true }
        port = value
      }
      if let value = input["percent"] as? Int, (0...100).contains(value) { percent = value }
    }
    lines = next
    refresh()
  }
  func toggle() {
    userFolded = true
    compact.toggle()
    refresh()
    manager?.arrange()
  }
  private func refresh() {
    glass.layer?.cornerRadius = compact ? 24 : 18
    face.refresh()
  }
  var timing: String {
    if let port { return ":\(port)" }
    let t = code == nil ? ProcessInfo.processInfo.systemUptime-started : elapsed
    let sec = Int(t)
    if sec >= 60 { return String(format: "%d:%02d",sec/60,sec%60) }
    let value = String(format: "%.1f",t)
    return (interfaceLanguage.code == "ru" ? value.replacingOccurrences(of: ".", with: ",") : value) + tr(" с")
  }
}

final class PeekFace: NSView {
  private weak var panel: PeekPanel?
  private let fold = NSButton(), dismiss = NSButton(), more = NSButton()
  var timeRect: NSRect { NSRect(x:bounds.width-157,y:17,width:56,height:18) }
  private var down: NSPoint?
  private var offset = NSPoint.zero
  private var moved = false
  var dark = false
  var opacity: CGFloat = 0.8
  override var isFlipped: Bool { true }
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

  func connect(_ panel: PeekPanel) {
    self.panel = panel
    let actions = [#selector(closePeek),#selector(foldPeek),#selector(showActions)]
    for (index,b) in [dismiss,fold,more].enumerated() {
      b.frame = NSRect(x: bounds.width-38-CGFloat(index)*29, y: 10, width: 29, height: 29)
      b.autoresizingMask = [.minXMargin,.maxYMargin]
      b.isBordered = false
      b.imagePosition = .imageOnly
      b.target = self
      b.action = actions[index]
      addSubview(b)
    }
    setAccessibilityElement(true)
    setAccessibilityRole(.group)
    toolTip = tr("Вернуться к команде")
  }
  @objc private func foldPeek() { panel?.toggle() }
  @objc private func closePeek() {
    if let p = panel { p.manager?.close(p) }
  }
  func actionMenu() -> NSMenu {
    let menu = NSMenu()
    guard let p = panel else { return menu }
    func item(_ key: String, _ label: String, _ symbol: String) {
      let action = menu.addItem(withTitle:label,action:#selector(chosen(_:)),keyEquivalent:"")
      action.target = self
      action.image = NSImage(systemSymbolName:symbol,accessibilityDescription:nil)
      action.representedObject = key
      action.tag = p.code == nil ? 1 : 0
    }
    if let url = p.localURL {
      item("browser",tr("Открыть в браузере")+" · "+url.absoluteString,"safari")
      menu.addItem(.separator())
    }
    item("restart",tr("Перезапустить")+"…","arrow.clockwise")
    if p.code == nil { item("stop",tr("Остановить…"),"stop") }
    return menu
  }
  @objc private func showActions() {
    actionMenu().popUp(positioning:nil,at:NSPoint(x:0,y:more.bounds.height+2),in:more)
  }
  @objc private func chosen(_ item: NSMenuItem) {
    guard let p = panel, let action = item.representedObject as? String,
          (item.tag == 1) == (p.code == nil) else { return }
    if action == "browser", let url = p.localURL, !item.title.hasSuffix(url.absoluteString) { return }
    p.manager?.perform(action,on:p)
  }
  override func mouseDown(with event: NSEvent) {
    guard let p = panel else { return }
    down = NSEvent.mouseLocation
    offset = NSPoint(x: event.locationInWindow.x, y: p.frame.height-event.locationInWindow.y)
    moved = false
  }
  override func mouseDragged(with event: NSEvent) {
    guard let p = panel, let down else { return }
    let at = NSEvent.mouseLocation
    if !moved && hypot(at.x-down.x,at.y-down.y)<4 { return }
    moved = true
    p.manager?.move(p, mouse: at, offset: offset)
  }
  override func mouseUp(with event: NSEvent) {
    guard let p = panel, down != nil else { return }
    down = nil
    if moved { p.manager?.drop(p) } else { p.manager?.close(p, focus:true) }
  }
  func refresh() {
    guard let p = panel else { return }
    let label = p.compact ? tr("Развернуть Peek") : tr("Свернуть Peek")
    if fold.toolTip != label {
      fold.toolTip = label
      fold.setAccessibilityLabel(label)
      fold.image = NSImage(systemSymbolName:p.compact ? "chevron.down" : "chevron.up",accessibilityDescription:label)
      dismiss.toolTip = tr("Закрыть Peek")
      dismiss.setAccessibilityLabel(dismiss.toolTip)
      dismiss.image = NSImage(systemSymbolName:"xmark",accessibilityDescription:dismiss.toolTip)
      more.toolTip = tr("Действия")
      more.setAccessibilityLabel(more.toolTip)
      more.image = NSImage(systemSymbolName:"ellipsis",accessibilityDescription:more.toolTip)
      toolTip = tr("Вернуться к команде")
    }
    fold.contentTintColor = .labelColor
    dismiss.contentTintColor = .labelColor
    more.contentTintColor = .labelColor
    setAccessibilityLabel("Peek · "+p.command+(p.stopped ? " · "+tr("Остановлено") : ""))
    setAccessibilityValue(p.lines.joined(separator:"\n"))
    needsDisplay = true
  }
  private func color(_ rgb: Int) -> NSColor {
    NSColor(srgbRed:CGFloat(rgb>>16)/255,green:CGFloat((rgb>>8)&255)/255,blue:CGFloat(rgb&255)/255,alpha:1)
  }
  private func write(_ value:String, _ rect:NSRect, font:NSFont, ink:NSColor,
                     right:Bool = false, middle:Bool = false) {
    let style = NSMutableParagraphStyle()
    style.alignment = right ? .right : .left
    style.lineBreakMode = middle ? .byTruncatingMiddle : .byTruncatingTail
    (value as NSString).draw(in: rect, withAttributes:[.font:font,.foregroundColor:ink,.paragraphStyle:style])
  }

  override func draw(_ dirtyRect: NSRect) {
    guard let p = panel else { return }
    let fg = color(dark ? 0xeff1f4 : 0x25292f), muted = color(dark ? 0xcdd1d7 : 0x41464e)
    let activity = color(dark ? 0xa4cbd2 : 0x35606b)
    let error = color(dark ? 0xffacb5 : 0xa42d43)
    let done = color(dark ? 0x9ed4b4 : 0x23664b)
    let signal = p.stopped ? muted : p.code.map { $0==0 ? done : error } ?? activity
    let solid = NSWorkspace.shared.accessibilityDisplayShouldReduceTransparency
    color(dark ? 0x25292f : 0xf3f5f8).withAlphaComponent(solid ? 1 : opacity).setFill()
    bounds.fill()
    let w = bounds.width
    let small = NSFont.monospacedDigitSystemFont(ofSize:12, weight:.medium)
    if p.code != nil || p.port != nil {
      let symbol = p.stopped ? "stop.circle" : p.code.map { $0==0 ? "checkmark" : "exclamationmark.circle" } ?? "waveform.path.ecg"
      let config = NSImage.SymbolConfiguration(paletteColors:[signal])
      NSImage(systemSymbolName:symbol,accessibilityDescription:nil)?.withSymbolConfiguration(config)?
        .draw(in:NSRect(x:15,y:17,width:16,height:16))
    } else {
      for (i,ys) in [[19.0,25.0],[31.0,25.0]].enumerated() {
        let path = NSBezierPath()
        path.move(to:NSPoint(x:17,y:ys[0]));path.line(to:NSPoint(x:23,y:ys[0]))
        path.line(to:NSPoint(x:29,y:ys[1]));path.line(to:NSPoint(x:23,y:ys[1]));path.close()
        signal.withAlphaComponent(i==0 ? 1 : 0.78).setFill()
        path.fill()
      }
    }
    write(p.command,NSRect(x:41,y:16,width:timeRect.minX-46,height:19),
          font:.monospacedSystemFont(ofSize:13.5,weight:.semibold),ink:fg,middle:true)
    write(p.timing,timeRect,font:small,ink:muted,right:true)
    if p.compact {
      if let percent = p.percent {
        signal.setFill()
        NSRect(x:0,y:bounds.height-2,width:w*CGFloat(percent)/100,height:2).fill()
      }
      return
    }
    let progress = p.percent != nil
    let bottom: CGFloat = progress ? 91 : 118
    signal.withAlphaComponent(0.65).setFill()
    NSRect(x:22.5,y:51,width:1,height:bottom-51).fill()
    var rows = p.lines
    if p.stopped { rows = [tr("Остановлено")] + rows.suffix(2) }
    else if let code = p.code, code != 0 { rows = [tr("Код завершения ")+String(code)] + rows.suffix(2) }
    if rows.isEmpty { rows = [tr("Ожидание вывода…")] }
    let visible = rows.suffix(progress ? 2 : 3)
    for (i,line) in visible.enumerated() {
      write(line,NSRect(x:41,y:51+CGFloat(i)*23,width:w-56,height:19),
            font:.monospacedSystemFont(ofSize:12.5,weight:.regular),
            ink:i==0 && (p.code ?? 0) != 0 && !p.stopped ? error : i==visible.count-1 ? fg : muted)
    }
    if let percent = p.percent {
      let step = (w-99)/26
      for i in 0..<26 {
        (i*100+50<percent*26 ? activity : fg.withAlphaComponent(0.14)).setFill()
        NSBezierPath(roundedRect:NSRect(x:41+CGFloat(i)*step,y:107,width:step-3,height:10),
                     xRadius:2,yRadius:2).fill()
      }
      write("\(percent)%",NSRect(x:w-59,y:104,width:40,height:17),font:small,ink:fg,right:true)
    }
  }
}
