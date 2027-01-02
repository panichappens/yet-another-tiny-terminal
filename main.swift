import AppKit
import Sparkle
import Darwin
import UserNotifications
import WebKit

typealias Obj = [String: Any]
let fm = FileManager.default
let resources = Bundle.main.resourceURL!
let appName = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "yatt"
let qa =
  CommandLine.arguments.contains("--check")
  && fm.fileExists(atPath: resources.appendingPathComponent("qa.js").path)
let qaRoot = URL(fileURLWithPath: fm.currentDirectoryPath).appendingPathComponent(
  "qa-home", isDirectory: true)
let home = qa ? qaRoot : fm.homeDirectoryForCurrentUser
// Keep the original data directory and frame autosave key across the rename.
let library =
  qa
  ? qaRoot
  : fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent(
    "Tiny Terminal")
let statePath = library.appendingPathComponent("layout.json")
let uiPath = resources.appendingPathComponent("ui/index.html")
let tools = resources.appendingPathComponent("bin").path
if CommandLine.arguments.dropFirst().first == "--cli" {
  exit(runLauncher(Array(CommandLine.arguments.dropFirst(2))))
}
let app = NSApplication.shared

// Git and file operations also produce messages on background queues.
final class InterfaceLanguage {
  let english: [String: String]
  private let lock = NSLock()
  private var useEnglish = false
  init() {
    let data = try? Data(contentsOf: resources.appendingPathComponent("ui/en.json"))
    english = data.flatMap { try? JSONDecoder().decode([String: String].self, from: $0) } ?? [:]
  }
  var code: String {
    get { lock.withLock { useEnglish ? "en" : "ru" } }
    set { lock.withLock { useEnglish = newValue == "en" && !english.isEmpty } }
  }
}
let interfaceLanguage = InterfaceLanguage()
func tr(_ source: String, _ argument: String? = nil) -> String {
  let message = interfaceLanguage.code == "en" ? interfaceLanguage.english[source] ?? source : source
  guard let argument else { return message }
  return message.replacingOccurrences(of: "{0}", with: argument)
}

func quoted(_ s: String) -> String { "'" + s.replacingOccurrences(of: "'", with: "'\\''") + "'" }
func shortcuts() { controller.reveal(toggle: true) }

final class WebTerminal: WKWebView {
  var dropFiles: (([URL], NSPoint) -> Void)?
  override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
    sender.draggingPasteboard.availableType(from: [.fileURL]) != nil
      ? .copy : super.draggingEntered(sender)
  }
  override func draggingUpdated(_ sender: NSDraggingInfo) -> NSDragOperation {
    sender.draggingPasteboard.availableType(from: [.fileURL]) != nil
      ? .copy : super.draggingUpdated(sender)
  }
  override func prepareForDragOperation(_ sender: NSDraggingInfo) -> Bool {
    sender.draggingPasteboard.availableType(from: [.fileURL]) != nil
      || super.prepareForDragOperation(sender)
  }
  override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
    let urls =
      sender.draggingPasteboard.readObjects(
        forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL]
    if let urls, !urls.isEmpty {
      let point = convert(sender.draggingLocation, from: nil)
      dropFiles?(urls, NSPoint(x: point.x, y: isFlipped ? point.y : bounds.height - point.y))
      return true
    }
    return super.performDragOperation(sender)
  }
}
final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler,
  WKNavigationDelegate, UNUserNotificationCenterDelegate
{
  var window: NSWindow!, web: WebTerminal!, effect: NSVisualEffectView!
  lazy var peeks = PeekWindows(self)
  private var updater: SPUUpdater?
  private var updateError: Error?
  var normalFrame: NSRect?, floatShortcut = false
  lazy var previewWindow: PreviewWindow = {
    let p=PreviewWindow(contentRect:NSRect(x:0,y:0,width:740,height:500),
      styleMask:[.titled,.closable,.resizable,.utilityWindow],backing:.buffered,defer:false)
    p.isReleasedWhenClosed=false
    p.level = .floating
    return p
  }()
  var launcherPort: CFMessagePort?
  // A launch ticket is consumed exactly once, never serialized into a layout.
  let launches = LaunchTickets()
  var launchQueue = [Obj]()
  var active = [String: Session](), layout = Obj()
  private var updateApproval: (until: TimeInterval, jobs: Set<pid_t>)?
  private var jobTimer: Timer?, saveTimer: Timer?, pendingLayout: Obj?
  var ready = false, reloading = false, hotkey = false, shouldQuit = false
  var notifications = false {
    didSet {
      guard notifications != oldValue else { return }
      jobTimer?.invalidate()
      jobTimer = nil
      guard notifications else { return }
      // Only completion notifications need foreground process group polling.
      jobTimer = Timer.scheduledTimer(withTimeInterval: 0.65, repeats: true) { [weak self] _ in
        guard let self else { return }
        for session in self.active.values { session.checkJob() }
      }
      jobTimer?.tolerance = 0.1
    }
  }
  var lastEvent: NSEvent?, monitor: Any?
  var fileURL: URL { uiPath.standardizedFileURL }
  func applicationDidFinishLaunching(_ note: Notification) {
    signal(SIGPIPE, SIG_IGN)
    try? fm.createDirectory(
      at: library, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
    if let data = try? Data(contentsOf: statePath),
      let dict = try? JSONSerialization.jsonObject(with: data) as? Obj
    {
      layout = dict
    }
    // Keep existing installations in Russian until the user chooses English.
    let preferred = Bundle.main.preferredLocalizations.first ?? "ru"
    interfaceLanguage.code = (layout["prefs"] as? Obj)?["language"] as? String
      ?? (layout.isEmpty && !qa ? preferred : "ru")
    setupMenus()
    let w = NSWindow(
      contentRect: NSRect(x: 0, y: 0, width: 938, height: 578),
      styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
      backing: .buffered, defer: false)
    window = w
    w.delegate = self
    w.isReleasedWhenClosed = false
    w.title = appName
    w.titleVisibility = .hidden
    w.titlebarAppearsTransparent = true
    // Let AppKit center the traffic lights on the 52 pt row of tabs.
    w.toolbarStyle = .unified
    w.toolbar = NSToolbar(identifier: "TinyTerminalTabs")
    w.titlebarSeparatorStyle = .none
    w.isOpaque = false
    w.backgroundColor = .clear
    w.hasShadow = true
    w.minSize = NSSize(width: 605, height: 355)
    w.center()
    w.tabbingMode = .disallowed
    w.collectionBehavior = [.fullScreenPrimary, .moveToActiveSpace]
    if !qa { w.setFrameAutosaveName("TinyTerminal") }
    let backdrop = NSVisualEffectView(frame: w.contentView!.bounds)
    backdrop.blendingMode = .behindWindow
    backdrop.material = .hudWindow
    backdrop.state = .active
    effect = backdrop
    w.contentView = backdrop
    let c = WKWebViewConfiguration()
    c.websiteDataStore = .nonPersistent()
    c.userContentController.add(self, name: "tiny")
    let v = WebTerminal(frame: backdrop.bounds, configuration: c)
    web = v
    v.navigationDelegate = self
    v.setValue(false, forKey: "drawsBackground")
    v.underPageBackgroundColor = .clear
    v.autoresizingMask = [.width, .height]
    v.allowsBackForwardNavigationGestures = false
    v.registerForDraggedTypes([.fileURL])
    v.dropFiles = { [weak self] urls, p in
      self?.send(
        "files", ["text": urls.map { quoted($0.path) }.joined(separator: " "), "x": p.x, "y": p.y])
    }
    backdrop.addSubview(v)
    if !qa {
      let updates = SPUUpdater(hostBundle: .main, applicationBundle: .main,
                               userDriver: UpdatePanel(owner: w) { [weak self] in
                                 self?.prepareUpdateRestart() ?? false
                               }, delegate: nil)
      do {
        try updates.start()
        let enabled = (layout["prefs"] as? Obj)?["autoUpdates"] as? Bool ?? true
        if updates.automaticallyChecksForUpdates != enabled {
          updates.automaticallyChecksForUpdates = enabled
        }
        updater = updates
      } catch { updateError = error }
      UNUserNotificationCenter.current().delegate = self
      monitor = NSEvent.addLocalMonitorForEvents(matching: [.leftMouseDown, .leftMouseDragged, .leftMouseUp]) {
        [weak self] e in
        if e.type != .leftMouseDragged {
          self?.lastEvent = e.type == .leftMouseDown && e.window === self?.window ? e : nil
        }
        if e.type != .leftMouseDown { self?.peeks.followDrag(ended: e.type == .leftMouseUp) }
        return e
      }
      reveal()
    } else {
      setbuf(stdout, nil)
      w.ignoresMouseEvents = true
      w.alphaValue = 0.02
      w.orderFrontRegardless()
      DispatchQueue.main.asyncAfter(deadline: .now() + 180) {
        print("QA timeout", self.ready, self.active.count)
        exit(6)
      }
    }
    registerLauncher()
    v.loadFileURL(uiPath, allowingReadAccessTo: resources)
  }
  func webView(
    _ view: WKWebView, decidePolicyFor action: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let ok =
      action.request.url?.standardizedFileURL == fileURL && action.targetFrame?.isMainFrame == true
      && !ready
    decisionHandler(ok ? .allow : .cancel)
  }
  func webView(
    _ view: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
    withError error: Error
  ) {
    if qa {
      print(error)
      exit(4)
    }
  }
  func webViewWebContentProcessDidTerminate(_ view: WKWebView) {
    if qa {
      print("renderer stopped")
      exit(7)
    }
    ready = false
    peeks.remove()
    launches.clear()
    reloading = true
    for session in active.values { session.acknowledged(1024 * 1024) }
    view.loadFileURL(uiPath, allowingReadAccessTo: resources)
  }
  func reveal(toggle: Bool = false) {
    if toggle && window.isKeyWindow && app.isActive && window.isVisible && !window.isMiniaturized {
      app.hide(nil)
      return
    }
    if window.isMiniaturized { window.deminiaturize(nil) }
    if toggle && floatShortcut { setFloating(true) }
    app.activate(ignoringOtherApps: true)
    window.makeKeyAndOrderFront(nil)
    if ready { send("focus") }
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    reveal()
    return true
  }
  func windowDidBecomeKey(_ n: Notification) { if ready { send("focus") } }
  // App activation, not key-window changes: settings, menus and floating
  // panels must not look like a switch to another application.
  func applicationDidResignActive(_ n: Notification) { updatePeekVisibility() }
  func applicationDidBecomeActive(_ n: Notification) { updatePeekVisibility() }
  func windowDidMiniaturize(_ n: Notification) { updatePeekVisibility() }
  func windowDidDeminiaturize(_ n: Notification) { updatePeekVisibility() }
  private func updatePeekVisibility() {
    if ready && !qa { peeks.background(!app.isActive || window.isMiniaturized) }
  }
  func applicationDidChangeScreenParameters(_ notification: Notification) { peeks.arrange() }
  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
  func windowShouldClose(_ sender: NSWindow) -> Bool {
    guard !qa else { return true }
    app.terminate(nil)
    return false
  }
  private var busyShells: Set<pid_t> { Set(active.values.filter(\.busy).map(\.pid)) }
  private func prepareUpdateRestart() -> Bool {
    let jobs = busyShells
    if !jobs.isEmpty && !ask(tr("Перезапустить yatt?"),
      tr("Активные процессы будут остановлены. Пространства, вкладки и папки сохранятся."),
      tr("Перезапустить")) { return false }
    // Consume this once, and re-check for jobs started while Sparkle prepared to quit.
    updateApproval = (ProcessInfo.processInfo.systemUptime + 10, jobs)
    return true
  }
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    let approval = updateApproval
    updateApproval = nil
    let jobs = busyShells
    let restarting = approval.map {
      ProcessInfo.processInfo.systemUptime <= $0.until && jobs.isSubset(of: $0.jobs)
    } ?? false
    if !qa && !shouldQuit && !restarting && (active.count > 1 || !jobs.isEmpty) {
      guard
        ask(
          tr("Завершить {0}?", appName),
          tr("Активные процессы будут остановлены. Пространства, вкладки и папки сохранятся."),
          tr("Завершить"))
      else { return .terminateCancel }
    }
    shouldQuit = true
    return .terminateNow
  }
  func applicationWillTerminate(_ note: Notification) {
    peeks.remove()
    flushLayout()
    tt_unbind()
    if let monitor { NSEvent.removeMonitor(monitor) }
    for s in active.values { s.stop() }
  }
  func ask(_ title: String, _ body: String, _ confirm: String) -> Bool {
    if qa { return true }
    let alert = NSAlert()
    alert.messageText = title
    alert.informativeText = body
    alert.addButton(withTitle: tr("Отмена"))
    alert.addButton(withTitle: confirm)
    return alert.runModal() == .alertSecondButtonReturn
  }
  func setupMenus() {
    let bar = NSMenu()
    func group(_ title: String) -> NSMenu {
      let item = bar.addItem(withTitle: title, action: nil, keyEquivalent: "")
      let m = NSMenu(title: title)
      item.submenu = m
      return m
    }
    func add(
      _ menu: NSMenu, _ title: String, _ key: String, _ op: String,
      _ mods: NSEvent.ModifierFlags = .command
    ) {
      let item = menu.addItem(withTitle: title, action: #selector(command(_:)), keyEquivalent: key)
      item.representedObject = op
      item.target = self
      item.keyEquivalentModifierMask = mods
    }
    let a = group(appName)
    a.addItem(
      withTitle: tr("О приложении {0}", appName),
      action: #selector(showAbout(_:)), keyEquivalent: "").target = self
    a.addItem(withTitle: tr("Проверить обновления…"),
              action: #selector(checkUpdates), keyEquivalent: "").target = self
    add(a, tr("Настройки…"), ",", "prefs")
    let services = NSMenu(title: tr("Службы"))
    a.addItem(withTitle: services.title, action: nil, keyEquivalent: "").submenu = services
    app.servicesMenu = services
    a.addItem(.separator())
    a.addItem(
      withTitle: tr("Скрыть {0}", appName), action: #selector(NSApplication.hide(_:)),
      keyEquivalent: "h")
    a.addItem(
      withTitle: tr("Завершить {0}", appName), action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q")
    let shell = group(tr("Оболочка"))
    add(shell, tr("Новая вкладка"), "t", "new")
    add(shell, tr("Вернуть закрытую вкладку"), "t", "restore", [.command, .shift])
    add(shell, tr("Дублировать вкладку"), "", "duplicate")
    add(shell, tr("Закрепить или открепить вкладку"), "", "pin")
    add(shell, tr("Новое пространство…"), "n", "space", [.command, .shift])
    add(shell, tr("Открыть папку во вкладке…"), "o", "open")
    add(shell, tr("Недавние проекты…"), "o", "recentProjects", [.command, .option])
    add(shell, tr("Скрипты проекта…"), "r", "scripts", [.command, .option])
    add(shell, tr("Процессы проекта…"), "j", "jobs", [.command, .option])
    add(shell, tr("Сценарии запуска…"), "l", "plans", [.command, .option])
    add(shell, tr("Команды пространства…"), "", "pins")
    add(shell, tr("Локальные порты"), "", "ports")
    add(shell, tr("Файлы и папки…"), "o", "browse", [.command, .shift])
    add(shell, tr("Шаблоны вкладок…"), "", "templates")
    shell.addItem(.separator())
    add(shell, tr("Разделить слева направо"), "d", "horizontal")
    add(shell, tr("Разделить сверху вниз"), "d", "vertical", [.command, .shift])
    add(shell, tr("Следующая панель"), "]", "nextPane")
    add(shell, tr("Предыдущая панель"), "[", "prevPane")
    shell.addItem(.separator())
    add(shell, tr("Переименовать вкладку…"), "r", "rename", [.command, .shift])
    add(shell, tr("Переместить вкладку…"), "m", "move", [.command, .shift])
    add(shell, tr("Закрыть панель или вкладку"), "w", "close")
    add(shell, tr("Закрыть вкладку"), "w", "closeTab", [.command, .shift])
    let edit = group(tr("Правка"))
    add(edit, tr("Копировать"), "c", "copy")
    add(edit, tr("Вставить"), "v", "paste")
    add(edit, tr("Вырезать"), "x", "cut")
    add(edit, tr("Выбрать всё"), "a", "selectAll")
    add(edit, tr("Найти…"), "f", "search")
    add(edit, tr("История команд…"), "f", "history", [.command, .shift])
    add(edit, tr("Избранные команды…"), "", "favorites")
    add(edit, tr("Очистить экран"), "k", "clear")
    let view = group(tr("Вид"))
    add(view, tr("Показать приветствие"), "", "welcome")
    add(view, tr("Предыдущая команда"), "\u{F700}", "blockPrev")
    add(view, tr("Следующая команда"), "\u{F701}", "blockNext")
    add(view, tr("Копировать вывод команды"), "", "blockCopy")
    add(view, tr("Свернуть или раскрыть вывод"), "", "blockToggle")
    add(view, tr("Развернуть все результаты"), "", "blockExpand")
    view.addItem(.separator())
    add(view, tr("Боковая панель"), "b", "sidebar")
    add(view, tr("Развернуть или вернуть панель"), "\r", "zoom")
    add(view, tr("Дзен"), "\r", "zen", [.command, .shift])
    add(view, tr("Увеличить шрифт"), "=", "up")
    add(view, tr("Уменьшить шрифт"), "-", "down")
    add(view, tr("Исходный размер"), "0", "reset")
    view.addItem(
      withTitle: tr("Во весь экран"), action: #selector(NSWindow.toggleFullScreen(_:)),
      keyEquivalent: "f"
    ).keyEquivalentModifierMask = [.command, .control]
    let win = group(tr("Окно"))
    win.addItem(
      withTitle: tr("Свернуть"), action: #selector(NSWindow.miniaturize(_:)), keyEquivalent: "m")
    add(win, tr("Следующая вкладка"), "]", "next", [.command, .shift])
    add(win, tr("Предыдущая вкладка"), "[", "prev", [.command, .shift])
    add(win, tr("Палитра команд…"), "p", "palette", [.command, .shift])
    add(win, tr("Недавние пространства…"), "p", "switch", [.command, .option])
    add(win, tr("Предыдущее пространство"), "\u{F702}", "previousSpace", [.command, .option])
    add(win, tr("Плавающее окно"), "\r", "float", [.command, .option])
    for n in 1...9 { add(win, tr("Вкладка {0}", String(n)), String(n), "tab\(n)") }
    app.mainMenu = bar
  }
  @objc private func checkUpdates() {
    if let updateError { app.presentError(updateError); return }
    updater?.checkForUpdates()
  }
  @objc func showAbout(_ sender: NSMenuItem) {
    let style = NSMutableParagraphStyle()
    style.alignment = .center
    let credits = NSAttributedString(
      string: "Yet Another Tiny Terminal",
      attributes: [.paragraphStyle: style, .font: NSFont.systemFont(ofSize: 12),
                   .foregroundColor: NSColor.secondaryLabelColor])
    app.orderFrontStandardAboutPanel(options: [.applicationName: appName, .credits: credits])
  }
  @objc func command(_ item: NSMenuItem) {
    guard let name = item.representedObject as? String else { return }
    if name == "paste" {
      if let txt = NSPasteboard.general.string(forType: .string) { send("paste", ["text": txt]) }
      return
    }
    send("action", ["name": name])
  }
  func send(_ op: String, _ obj: Obj = [:]) {
    guard ready else { return }
    web.callAsyncJavaScript(
      "return window.tiny(op, args)", arguments: ["op": op, "args": obj], in: nil, in: .page
    ) { r in
      if case .failure(let e) = r, qa {
        print("Bridge", op, e)
        exit(5)
      }
    }
  }
  // Keep the latest layout during a burst of tab switches. A normal quit
  // writes it synchronously even if the debounce timer has not fired yet.
  private func scheduleSave(_ value: Obj) {
    pendingLayout = value
    saveTimer?.invalidate()
    saveTimer = Timer.scheduledTimer(withTimeInterval: 0.16, repeats: false) { [weak self] _ in
      self?.flushLayout()
    }
  }
  private func flushLayout() {
    saveTimer?.invalidate()
    saveTimer = nil
    guard let value = pendingLayout else { return }
    pendingLayout = nil
    store(value)
  }
  func store(_ layout: Obj) {
    do {
      let data = try JSONSerialization.data(withJSONObject: layout)
      guard data.count <= 8 * 1024 * 1024 else { send("notice",["text":tr("Раскладка слишком велика для сохранения.")]);return }
      try data.write(to: statePath, options: .atomic)
      try fm.setAttributes([.posixPermissions:0o600],ofItemAtPath:statePath.path)
      self.layout = layout
    } catch { send("notice", ["text": tr("Не удалось сохранить раскладку")]) }
  }
  func directory(_ path: String) -> String {
    var isDir: ObjCBool = false
    guard path.hasPrefix("/"), fm.fileExists(atPath: path, isDirectory: &isDir), isDir.boolValue,
      fm.isExecutableFile(atPath: path)
    else { return home.path }
    return path
  }
  func chooseDirectory(_ token: String, _ path: String) {
    let picker = NSOpenPanel()
    picker.canChooseFiles = false
    picker.canChooseDirectories = true
    picker.canCreateDirectories = true
    picker.prompt = tr("Выбрать")
    picker.directoryURL = URL(fileURLWithPath: directory(path))
    picker.beginSheetModal(for: window) { r in
      self.send("picked", ["token": token, "path": r == .OK ? picker.url?.path ?? "" : ""])
    }
  }
  func notify(_ id: String, _ seconds: TimeInterval) {
    guard notifications, !qa, seconds >= 15, !app.isActive else { return }
    let body = UNMutableNotificationContent()
    body.title = tr("Команда завершилась")
    body.body = tr("Время выполнения — {0} с", String(Int(seconds)))
    body.userInfo = ["pane": id]
    UNUserNotificationCenter.current().add(
      UNNotificationRequest(identifier: id, content: body, trigger: nil))
  }
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
    withCompletionHandler finish: @escaping () -> Void
  ) {
    let id = response.notification.request.identifier
    DispatchQueue.main.async {
      self.reveal()
      self.send("jump", ["id": id])
    }
    finish()
  }
  private func projectRequest(_ request: Obj, session: Session?) {
    guard let token = request["token"] as? String else { return }
    if let folder = request["folder"] as? String {
      if let path = checkedFolder(folder) { respond(token, ["path": path]) }
      else { respond(token, ["error": tr("Папка недоступна.")]) }
      return
    }
    guard let session else { respond(token, ["error": tr("Сеанс завершён")]); return }
    let dir = session.cwd
    let selected = request["selected"] as? [String:String]
    DispatchQueue.global(qos: .userInitiated).async {
      let catalog = ProjectScript.discover(from: dir, home: home.path)
      let rows = catalog.tasks.map { ["name": $0.name, "source": $0.source,
                                      "detail": $0.detail, "command": $0.command] }
      DispatchQueue.main.async {
        guard self.active[session.id] === session, session.cwd == dir else {
          self.respond(token, ["error": tr("Папка изменилась. Открой список заново.")]); return
        }
        if let selected {
          guard catalog.root == request["root"] as? String,
                let index = rows.firstIndex(of: selected) else {
            self.respond(token, ["error": tr("Скрипт изменился. Открой список заново.")]); return
          }
          let ticket = self.launches.issue(catalog.root, catalog.tasks[index].command)
          self.respond(token, ["ticket": ticket, "root": catalog.root])
        } else {
          self.respond(token, ["root": catalog.root, "tasks": rows, "files": catalog.files])
        }
      }
    }
  }

  func start(id: String, obj: Obj, cols: Int32, rows: Int32) {
    guard UUID(uuidString: id) != nil else { return }
    if let old = active[id] {
      old.resize(cols, rows)
      send("info", ["id": id, "cwd": old.dir, "branch": old.branch])
      return
    }
    let source = active[obj["duplicateOf"] as? String ?? ""]
    let cwd = directory(source?.cwd ?? obj["cwd"] as? String ?? "")
    var projectCommand = ""
    if let ticket = obj["ticket"] as? String {
      guard let task = launches.consume(ticket, in: cwd) else {
        send("exit", ["id": id, "error": tr("Не удалось запустить скрипт.")]); return
      }
      projectCommand = task
    }
    guard
      let s = Session(
        id: id, dir: cwd, cols: cols, rows: rows, tools: tools, sandbox: qa ? home.path : "",
        compact: obj["shellTheme"] as? Bool != true, projectCommand: projectCommand, fetchMode: obj["fetchMode"] as? String ?? "")
    else {
      send("exit", ["id": id, "error": tr("Не удалось запустить zsh")])
      return
    }
    active[id] = s
    s.emit = { [weak self, weak s] kind, object in
      guard let self else { return }
      if !self.ready && kind == "data" {
        s?.acknowledged(1024 * 1024)
        return
      }
      self.send(kind, object)
    }
    s.exited = { [weak self, weak s] in
      if let self, let s, self.active[id] === s {
        self.peeks.remove(source: id)
        self.active.removeValue(forKey: id)
        self.send("exit", ["id": id])
      }
    }
    s.complete = { [weak self] duration in self?.notify(id, duration) }
    send("info", ["id": id, "cwd": cwd, "branch": "", "pid": Int(s.pid)])
  }
  func userContentController(_ content: WKUserContentController, didReceive m: WKScriptMessage) {
    guard m.frameInfo.isMainFrame, m.webView === web, let o = m.body as? Obj,
      let type = o["type"] as? String
    else { return }
    let id = o["id"] as? String ?? ""
    let s = active[id]
    let text = o["text"] as? String ?? ""
    let cols = Int32(clamping: min(max(o["cols"] as? Int ?? 80, 2), 1000))
    let rows = Int32(clamping: min(max(o["rows"] as? Int ?? 24, 1), 500))
    switch type {
    case "boot":
      ready = true
      let fontNames = NSFontManager.shared.availableFontFamilies.filter {
        $0.localizedCaseInsensitiveContains("mono") || $0.localizedCaseInsensitiveContains("meslo")
          || $0 == "Menlo" || $0 == "Monaco"
      }
      send(
        "init",
        ["home": home.path, "layout": pendingLayout ?? layout, "qa": qa, "fonts": fontNames, "recover": reloading,
         "floating": normalFrame != nil, "language": interfaceLanguage.code, "english": interfaceLanguage.english,
         "version": Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? ""])
      reloading = false
      for request in launchQueue { send("launch",request) }
      launchQueue.removeAll()
      if qa && fm.fileExists(atPath: resources.appendingPathComponent("qa.js").path) {
        let testText = try! String(
          contentsOf: resources.appendingPathComponent("qa.js"), encoding: .utf8)
        web.evaluateJavaScript(testText) { _, error in
          if let error {
            print(error)
            exit(9)
          }
        }
      }
    case "start": start(id: id, obj: o, cols: cols, rows: rows)
    case "resize": s?.resize(cols, rows)
    case "ack": s?.acknowledged(max(0, min(o["n"] as? Int ?? 0, 65536)))
    case "input": if let data = Data(base64Encoded: text) { s?.send(data) }
    case "end":
      peeks.remove(source: id)
      active.removeValue(forKey: id)?.stop()
    case "peek": peeks.receive(o, id: id)
    case "peekInterrupt":
      guard let token = o["token"] as? String else { return }
      guard let s, s.pid == o["pid"] as? Int32, s.interrupt() else {
        respond(token, ["error": tr("Не удалось прервать команду. Проверь исходную панель.")])
        return
      }
      respond(token, ["sent":true])
    case "closeRequest":
      let ids = o["ids"] as? [String] ?? []
      let running = ids.contains(where: { active[$0]?.busy == true }) || o["running"] as? Bool == true
      if !running || (!qa && ask(
        tr("Остановить процессы и закрыть?"),
        tr("В выбранных панелях есть активные задачи. При закрытии их работа может прерваться."),
        tr("Закрыть"))) {
        var dirs = [String:String]()
        for key in ids { dirs[key] = active[key]?.cwd }
        send("closeOK", ["token": id, "dirs": dirs])
      } else {
        send("cancelClose", ["token": id, "busy": running])
      }
    case "save": if let dict = o["value"] as? Obj { scheduleSave(dict) }
    case "check": s?.check(forceBranch: o["refresh"] as? Bool == true)
    case "float": setFloating(normalFrame == nil)
    case "jobs":
      if let token = o["token"] as? String { jobsRequest(o, token:token) }
    case "launchPlan":
      if let token = o["token"] as? String { preparePlan(o, token:token) }
    case "project": projectRequest(o, session: s)
    case "file": fileRequest(o,base:s?.cwd ?? home.path)
    case "worktree":
      guard let token = o["token"] as? String else { return }
      guard let s else { respond(token,["error":tr("Сеанс завершён")]); return }
      let dir = s.cwd
      let live = o["kind"] as? String == "remove" ? active.values.map { $0.cwd } : []
      gitQueue.async {
        let reply = worktreeAction(dir, request:o, live:live)
        DispatchQueue.main.async { self.respond(token,reply) }
      }
    case "gitDetail":
      guard let s, let token=o["token"] as? String else { return }
      let dir=s.cwd, root=o["root"] as? String ?? "", kind=o["kind"] as? String ?? ""
      gitQueue.async {
        let reply=gitDetail(dir,root:root,kind:kind,key:text)
        DispatchQueue.main.async { self.respond(token,reply) }
      }
    case "gitQuery":
      guard let s, let token = o["token"] as? String else { return }
      let dir = s.cwd, panel = o["panel"] as? Bool == true
      let root = o["root"] as? String ?? "", branch = o["branch"] as? String ?? ""
      gitQueue.async { [weak self, weak s] in
        let result = readGit(dir, panel: panel, target: text, root: root, branch: branch)
        DispatchQueue.main.async {
          guard let self, let s, self.active[id] === s else { return }
          self.send("gitStatus", ["id": id, "token": token, "cwd": dir, "result": result])
          if !text.isEmpty {
            for session in self.active.values {
              session.check(forceBranch: true)
            }
          }
        }
      }
    case "ports":
      if let token = o["token"] as? String { portRequest(o, token:token) }
    case "installCLI":
      if let token = o["token"] as? String, let pathReady = o["pathReady"] as? Bool {
        installCLI(token, pathReady: pathReady)
      }
    case "choose": if !qa { chooseDirectory(id, text) }
    case "pasteboard":
      if !qa, let text = NSPasteboard.general.string(forType: .string) {
        send("paste", ["text": text])
      }
    case "copy":
      guard !qa, !text.isEmpty else { return }
      NSPasteboard.general.clearContents()
      NSPasteboard.general.setString(text, forType: .string)
    case "link":
      if !qa, let url = URL(string: text), let scheme = url.scheme?.lowercased(),
        ["https", "http"].contains(scheme), url.host != nil,
        ask(tr("Открыть ссылку в браузере?"), String(text.prefix(650)), tr("Открыть"))
      {
        NSWorkspace.shared.open(url)
      }
    case "reveal":
      if !qa, let s { NSWorkspace.shared.open(URL(fileURLWithPath: s.cwd, isDirectory: true)) }
    case "windowDrag":
      if !qa, let event = lastEvent {
        if event.clickCount > 1 { window.zoom(nil) } else { window.performDrag(with: event) }
      }
    case "title": window.title = text + " — " + appName
    case "style":
      if let language = o["language"] as? String, language != interfaceLanguage.code {
        interfaceLanguage.code = language
        setupMenus()
      }
      floatShortcut = o["floatShortcut"] as? Bool == true
      let style = o["theme"] as? String
      // Automatic modes must inherit macOS appearance for WebKit media queries to update.
      window.appearance =
        o["system"] as? Bool == true
        ? nil : NSAppearance(named: style == "light" ? .aqua : .darkAqua)
      effect.material = style == "light" ? .sidebar : .hudWindow
      peeks.style(dark: style != "light", density: o["opacity"] as? Int ?? 77)
      if !qa {
        if let enabled = o["autoUpdates"] as? Bool, let updater,
          updater.automaticallyChecksForUpdates != enabled {
          updater.automaticallyChecksForUpdates = enabled
        }
        let shortcut = o["shortcut"] as? Bool == true
        if shortcut != hotkey {
          if shortcut {
            hotkey = tt_shortcut(shortcuts) == 1
            if !hotkey { send("hotkeyFailed") }
          } else {
            tt_unbind()
            hotkey = false
          }
        }
        let alerts = o["notify"] as? Bool == true
        if alerts && !notifications {
          UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) {
            ok, _ in
            DispatchQueue.main.async {
              if !ok {
                self.notifications = false
                self.send("notificationsFailed")
              }
            }
          }
        }
        notifications = alerts
      }
    #if YATT_QA
    case "qaPeek" where qa:
      if let token = o["token"] as? String { respond(token, peeks.inspect(o)) }
    #endif
    case "qa" where qa:
      print(text)
      if let mode = o["service"] as? String {
        let board = NSPasteboard.withUniqueName()
        defer { board.releaseGlobally() }
        board.writeObjects([home.appendingPathComponent("app",isDirectory:true) as NSURL])
        var error: NSString?
        receiveFolder(board, userData:mode, error:&error)
        if let error { print(error); exit(12) }
      }
      if let expected = o["language"] as? String {
        let commands = app.mainMenu?.items.flatMap { $0.submenu?.items ?? [] } ?? []
        guard commands.contains(where: {
          $0.action == #selector(checkUpdates) && $0.title == (expected == "en" ? "Check for Updates…" : "Проверить обновления…")
        }), updater == nil else { print("QA update menu or isolation failed"); exit(11) }
        guard interfaceLanguage.code == expected,
          commands.first(where: { $0.representedObject as? String == "space" })?.title
            == (expected == "en" ? "New Workspace…" : "Новое пространство…")
        else { print("Menu language mismatch"); exit(10) }
      }
      if let compact = o["compactWindow"] as? Bool {
        window.setContentSize(compact ? NSSize(width: 605, height: 355) : NSSize(width: 938, height: 578))
      }
      if let appearance = o["appearance"] as? String {
        app.appearance = NSAppearance(named: appearance == "light" ? .aqua : .darkAqua)
      }
      if o["capture"] as? Bool == true {
        if text == "initial", let button = window.standardWindowButton(.closeButton),
          let root = effect.superview
        {
          let centerY = web.convert(button.bounds, from: button).midY
          let tabY = o["tabY"] as? Double ?? 0
          guard abs(centerY - tabY) <= 2 else {
            print("Title bar misaligned", centerY, tabY)
            exit(8)
          }
          for x in [108.0, 170.0, 267.0] {
            let point = root.convert(NSPoint(x: x, y: tabY), from: web)
            let hit = root.hitTest(point)
            guard hit === web || hit?.isDescendant(of: web) == true else {
              print("Title bar intercepted click", point)
              exit(9)
            }
          }
          print("PASS title bar alignment and hit testing", centerY, tabY)
        }
        let name = String(text.filter { $0.isLetter || $0.isNumber || $0 == "-" })
        web.takeSnapshot(with: nil) { pic, _ in
          if let raw = pic?.tiffRepresentation, let rep = NSBitmapImageRep(data: raw),
            let png = rep.representation(using: .png, properties: [:])
          {
            try? png.write(to: URL(fileURLWithPath: name + ".png"))
          }
          self.send("captured")
        }
      }
      if let code = o["exit"] as? Int {
        for s in active.values { s.stop() }
        exit(Int32(code))
      }
    default: break
    }
  }
}
let controller = App()
app.delegate = controller
app.setActivationPolicy(qa ? .accessory : .regular)
app.run()
