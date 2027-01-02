import AppKit
import CoreFoundation

// One local command channel per login. Test builds never talk to the installed app.
private var launcherName: CFString {
  let test = fm.fileExists(atPath: resources.appendingPathComponent("qa.js").path)
  let suffix = qa ? String(getpid()) : ProcessInfo.processInfo.environment["YATT_TEST_HOST"] ?? "none"
  return ("local.frappe.tinyterminal.cli.\(getuid())" + (test ? ".qa.\(suffix)" : "")) as CFString
}

func checkedFolder(_ path: String) -> String? {
  guard path.hasPrefix("/"), !path.utf8.contains(0) else { return nil }
  let dir = URL(fileURLWithPath: path, isDirectory: true).resolvingSymlinksInPath().path
  var isDir: ObjCBool = false
  guard fm.fileExists(atPath: dir, isDirectory: &isDir), isDir.boolValue, fm.isExecutableFile(atPath: dir) else { return nil }
  return dir
}

func runLauncher(_ args: [String]) -> Int32 {
  let usage = """
  Usage: yatt [folder]                  Open a folder or focus its workspace
         yatt --tab [folder]            Add a tab
         yatt --split [folder]          Split the current pane
         yatt --workspace NAME          Switch to a workspace
         yatt --float                   Show the floating window
         yatt --ports                   Show local TCP listeners
         yatt doctor                    Check this installation, zsh and PATH
         yatt --version | --help
  """
  func fail(_ message: String) -> Int32 {
    FileHandle.standardError.write(Data("yatt: \(message)\n".utf8))
    return 1
  }
  var mode = "open", value = ""
  switch args.first {
  case "doctor", "--doctor":
    guard args.count == 1 else { return fail(usage) }
    return runDoctor()
  case "--version", "-v":
    guard args.count == 1 else { return fail(usage) }
    print("yatt", Bundle.main.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "")
    return 0
  case "--help", "-h": print(usage); return 0
  case "--workspace":
    guard args.count == 2, !args[1].isEmpty else { return fail(usage) }
    mode = "workspace"; value = args[1]
  case "--float", "--ports":
    guard args.count == 1 else { return fail(usage) }
    mode = String(args[0].dropFirst(2))
  default:
    var parts = args
    if let flag = parts.first, ["--split","--tab"].contains(flag) {
      mode = String(flag.dropFirst(2)); parts.removeFirst()
    }
    if parts.first == "--" { parts.removeFirst() }
    else if parts.first?.hasPrefix("-") == true { return fail(usage) }
    guard parts.count <= 1 else { return fail(usage) }
    let raw = parts.first ?? "."
    guard !raw.isEmpty, let path = checkedFolder(raw.hasPrefix("/") ? raw : fm.currentDirectoryPath + "/" + raw)
    else { return fail("Cannot open folder: \(raw)") }
    value = path
  }
  let request = try! JSONEncoder().encode(["mode":mode, "value":value])
  var remote = CFMessagePortCreateRemote(nil, launcherName)
  if remote == nil {
    if fm.fileExists(atPath: resources.appendingPathComponent("qa.js").path) {
      return fail("No test host")
    }
    let opener = Process()
    opener.executableURL = URL(fileURLWithPath: "/usr/bin/open")
    opener.arguments = ["-a", Bundle.main.bundleURL.path]
    do { try opener.run(); opener.waitUntilExit() } catch { return fail(error.localizedDescription) }
    guard opener.terminationStatus == 0 else { return fail("Unable to launch yatt") }
    for _ in 0..<150 {
      remote = CFMessagePortCreateRemote(nil, launcherName)
      if remote != nil { break }
      Thread.sleep(forTimeInterval: 0.06)
    }
  }
  guard let remote else { return fail("Cannot reach yatt. Check that the running app supports the CLI.") }
  var reply: Unmanaged<CFData>?
  let status = CFMessagePortSendRequest(remote, 1, request as CFData, 2, 5, CFRunLoopMode.defaultMode.rawValue, &reply)
  guard status == kCFMessagePortSuccess, let bytes = reply?.takeRetainedValue() else {
    return fail("No response from yatt")
  }
  let result = String(decoding: bytes as Data, as: UTF8.self)
  return result == "ok" ? 0 : fail(result)
}

extension App {
  func registerLauncher() {
    if !qa { app.servicesProvider = self }
    launcherPort = CFMessagePortCreateLocal(nil, launcherName, { _, _, data, _ in
      var result = "Invalid request"
      if let data, CFDataGetLength(data) <= 16384,
        let input = try? JSONDecoder().decode([String:String].self, from: data as Data),
        let mode = input["mode"], let value = input["value"] {
        result = controller.launch(mode, value)
      }
      return Unmanaged.passRetained(Data(result.utf8) as CFData)
    }, nil, nil)
    if let launcherPort { CFMessagePortSetDispatchQueue(launcherPort, .main) }
  }

  @discardableResult
  func launch(_ mode: String, _ value: String) -> String {
    var request: Obj = ["mode":mode]
    switch mode {
    case "tab","split","open","create":
      guard let path = checkedFolder(value) else { return tr("Папка недоступна.") }
      request["path"] = path
    case "workspace":
      guard !value.isEmpty else { return tr("Введи название пространства") }
      request["name"] = value
    case "float": setFloating(true)
    case "ports": break
    default: return "Unknown option"
    }
    if !qa, window != nil { reveal() }
    if ready { send("launch",request) }
    else { launchQueue.append(request) }
    return "ok"
  }

  func application(_ application: NSApplication, open urls: [URL]) {
    for url in urls where url.isFileURL {
      launch("open", url.path)
    }
  }

  @objc func receiveFolder(_ board: NSPasteboard, userData: String?, error: AutoreleasingUnsafeMutablePointer<NSString?>) {
    guard let items = board.readObjects(forClasses:[NSURL.self], options:[.urlReadingFileURLsOnly:true]) as? [URL],
          !items.isEmpty, items.allSatisfy({ checkedFolder($0.path) != nil }),
          userData != "create" || items.count == 1 else {
      error.pointee = tr("Выбери папку в Finder.") as NSString
      return
    }
    for item in items { launch(userData == "create" ? "create" : "open", item.path) }
  }

  func installCLI(_ token: String, pathReady: Bool) {
    let setup = CLISetup(home: home, target: resources.appendingPathComponent("bin/yatt"))
    DispatchQueue.global(qos: .userInitiated).async {
      let result: Obj
      do {
        try setup.install(pathReady: pathReady)
        result = ["ok": true]
      } catch CLISetup.Failure.temporary {
        result = ["error": tr("Перенеси yatt в «Программы» и запусти оттуда.")]
      } catch CLISetup.Failure.profile {
        result = ["error": tr("Не удалось обновить ~/.zshrc. Проверь права доступа и символические ссылки.")]
      } catch {
        result = ["error": tr("Не удалось создать ~/.local/bin/yatt. Проверь путь и права доступа.")]
      }
      DispatchQueue.main.async { self.respond(token, result) }
    }
  }
}

// Local diagnostics only. Don't source shell files or contact a running app.
private func runDoctor() -> Int32 {
  let env = ProcessInfo.processInfo.environment
  let bundle = Bundle.main
  let version = bundle.object(forInfoDictionaryKey:"CFBundleShortVersionString") as? String ?? "?"
  let build = bundle.object(forInfoDictionaryKey:"CFBundleVersion") as? String ?? "?"
  let root = bundle.bundleURL.path
  let cli = resources.appendingPathComponent("bin/yatt")
  let privateBin = cli.deletingLastPathComponent().resolvingSymlinksInPath().path
  let fs = FileManager.default
  var errors = 0
  func check(_ ok: Bool, _ label: String) {
    if !ok { errors += 1 }
    print(ok ? "[OK]" : "[FAIL]", label)
  }
  print("yatt \(version) (build \(build), arm64)")
  check(!root.hasPrefix("/Volumes/") && !root.contains("/AppTranslocation/"),
        "Application  " + root)
  check(fs.isExecutableFile(atPath: cli.path), "CLI          " + cli.path)
  let shell = env["SHELL"] ?? "unset"
  check(fs.isExecutableFile(atPath: "/bin/zsh") &&
        [".zshenv",".zprofile",".zshrc"].allSatisfy { fs.isReadableFile(atPath: resources.appendingPathComponent("shell/" + $0).path) },
        "Shell        /bin/zsh  (SHELL: \(shell))")
  let paths = (env["PATH"] ?? "").components(separatedBy: ":")
  check(paths.contains(where: { !$0.isEmpty }), "PATH         \(paths.filter { !$0.isEmpty }.count) directories")
  var external: String?
  for part in paths {
    let dir = URL(fileURLWithPath: part.isEmpty ? fs.currentDirectoryPath : part, isDirectory: true)
    if dir.resolvingSymlinksInPath().path == privateBin { continue }
    let candidate = dir.appendingPathComponent("yatt")
    var directory: ObjCBool = false
    if fs.fileExists(atPath: candidate.path, isDirectory: &directory), !directory.boolValue, fs.isExecutableFile(atPath: candidate.path) {
      external = candidate.path
      break
    }
  }
  if let path = external {
    if URL(fileURLWithPath: path).resolvingSymlinksInPath().path == cli.resolvingSymlinksInPath().path {
      print("[OK] External CLI " + path)
    } else {
      print("[WARN] Another yatt appears first in PATH: " + path)
    }
  } else {
    print("[WARN] External CLI not found in this PATH.")
    print("       Open Settings → Terminal → yatt command, then start a new zsh tab.")
  }
  return errors == 0 ? 0 : 1
}
