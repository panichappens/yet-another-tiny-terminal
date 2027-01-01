import Darwin
import Foundation

// Only literal, no-argument task names are runnable. Discovery never invokes
// a build tool, expands variables or follows includes in an untrusted project.
struct ProjectScript: Equatable {
  let runner: String
  let name: String
  let source: String
  let detail: String

  var command: String {
    switch runner {
    case "make": return "make -f \(source) \(name)"
    case "just": return "just --justfile \(source) \(name)"
    default: return "\(runner) run \(name)"
    }
  }

  private static func valid(_ name: String, package: Bool = false) -> Bool {
    let extra = package ? "_./@+:-" : "_./+-"
    return !name.isEmpty && name.utf8.count <= 160 && !name.hasPrefix("-")
      && name.utf8.allSatisfy { byte in
        (48...57).contains(byte) || (65...90).contains(byte) || (97...122).contains(byte)
          || extra.utf8.contains(byte)
      }
  }

  private static func read(_ url: URL) -> String? {
    let fd = open(url.path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW | O_NONBLOCK)
    guard fd >= 0 else { return nil }
    defer { close(fd) }
    var info = stat()
    let limit = 1024 * 1024
    guard fstat(fd, &info) == 0, (info.st_mode & S_IFMT) == S_IFREG, info.st_size <= limit,
          let data = try? FileHandle(fileDescriptor: fd, closeOnDealloc: false).read(upToCount: limit+1),
          data.count <= limit else { return nil }
    return String(data: data, encoding: .utf8)
  }

  private static func package(_ text: String, in dir: URL) -> [ProjectScript] {
    guard let json = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String:Any],
          let scripts = json["scripts"] as? [String:Any] else { return [] }
    let declared = (json["packageManager"] as? String)?.components(separatedBy: "@").first ?? ""
    let locks = [("pnpm-lock.yaml","pnpm"),("yarn.lock","yarn"),("bun.lock","bun"),("bun.lockb","bun")]
    let runner = ["npm","pnpm","yarn","bun"].contains(declared) ? declared
      : locks.first { FileManager.default.fileExists(atPath: dir.appendingPathComponent($0.0).path) }?.1 ?? "npm"
    return scripts.keys.filter { valid($0, package: true) }.sorted().prefix(256).compactMap { name in
      guard let body = scripts[name] as? String, !body.isEmpty else { return nil }
      return ProjectScript(runner: runner, name: name, source: "package.json", detail: String(body.prefix(500)))
    }
  }

  private static func recipes(_ text: String, file: String, just: Bool) -> [ProjectScript] {
    let lines = text.components(separatedBy: "\n")
    var seen = Set<String>(), found = [ProjectScript]()
    var definition = false, continued = false, isPrivate = false
    for (index, line) in lines.enumerated() {
      if found.count >= 256 { break }
      let skip = continued
      continued = line.hasSuffix("\\")
      if skip || line.hasPrefix("\t") || (just && line.first?.isWhitespace == true) { continue }
      let raw = line.trimmingCharacters(in: .whitespacesAndNewlines)
      if raw.isEmpty || raw.hasPrefix("#") { continue }
      if !just && raw.hasPrefix("define ") { definition = true }
      if raw == "endef" { definition = false; continue }
      if definition { continue }
      if just && raw.hasPrefix("[") { isPrivate = isPrivate || raw.contains("private"); continue }
      if isPrivate { isPrivate = false; continue }
      guard let colon = raw.firstIndex(of: ":") else { continue }
      let head = raw[..<colon], rest = raw[raw.index(after: colon)...]
      if rest.hasPrefix("=") || rest.hasPrefix(":=") || head.contains("$") || head.contains("=") { continue }
      let names = head.split(whereSeparator: \.isWhitespace).map(String.init)
      if just && names.count != 1 { continue }
      let next = index+1 < lines.count ? lines[index+1] : ""
      let preview = next.first?.isWhitespace == true ? next : String(rest)
      for name in names where valid(name) && !name.hasPrefix(".") && !(just && name.hasPrefix("_")) {
        guard seen.insert(name).inserted else { continue }
        found.append(ProjectScript(runner: just ? "just" : "make", name: name, source: file,
          detail: String(preview.prefix(500)).trimmingCharacters(in: .whitespacesAndNewlines)))
        if found.count >= 256 { break }
      }
    }
    return found
  }

  struct Catalog {
    let root: String
    let tasks: [ProjectScript]
    let files: [String]
  }

  static func discover(from cwd: String, home: String) -> Catalog {
    var dir = URL(fileURLWithPath: cwd, isDirectory: true).standardizedFileURL
    let fs = FileManager.default
    for _ in 0..<12 {
      var tasks = [ProjectScript](), files = [String]()
      for group in [["package.json"], ["Makefile","makefile"], ["justfile","Justfile",".justfile"]] {
        guard let file = group.first(where: { fs.fileExists(atPath: dir.appendingPathComponent($0).path) }) else { continue }
        files.append(file)
        guard let content = read(dir.appendingPathComponent(file)) else { continue }
        if file == "package.json" { tasks += package(content, in: dir) }
        else { tasks += recipes(content, file: file, just: file.lowercased().contains("just")) }
      }
      if !files.isEmpty { return Catalog(root: dir.path, tasks: tasks, files: files) }
      if dir.path == home || dir.path == "/" || fs.fileExists(atPath: dir.appendingPathComponent(".git").path) { break }
      dir.deleteLastPathComponent()
      if dir.path == home || dir.path == "/" { break }
    }
    return Catalog(root: cwd, tasks: [], files: [])
  }
}
