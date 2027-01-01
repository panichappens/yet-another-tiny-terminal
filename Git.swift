import Foundation

// Only the selected pane asks for status. Serialize scans and branch changes
// off the UI queue. No PTY input, shell evaluation, fetch or forced checkout.
let gitQueue = DispatchQueue(label: "local.frappe.tinyterminal.git", qos: .utility)

private struct GitFailure: Error {
  let message: String
  init(_ value: String) { message = value }
}

private func git(_ path: String, _ args: [String], switching: Bool = false, noIndex: Bool = false) throws -> Data {
  let process = Process(), pipe = Pipe()
  process.executableURL = URL(fileURLWithPath: "/usr/bin/git")
  process.currentDirectoryURL = URL(fileURLWithPath: path, isDirectory: true)
  process.arguments = ["--no-pager", "-c", "core.fsmonitor=false", "-c", "core.hooksPath=/dev/null",
                       "-c", "submodule.recurse=false"] + args
  process.environment = [
    "PATH": "/usr/bin:/bin:/usr/sbin:/sbin", "HOME": home.path, "LC_ALL": "C",
    "GIT_TERMINAL_PROMPT": "0", "GIT_OPTIONAL_LOCKS": "0", "GIT_NO_LAZY_FETCH": "1",
    "GIT_ALLOW_PROTOCOL": "", "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null"
  ]
  process.standardInput = FileHandle.nullDevice
  process.standardOutput = pipe
  process.standardError = switching ? pipe : FileHandle.nullDevice
  try process.run()
  if !switching {
    DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now()+12) { [weak process] in
      if let process, process.isRunning { process.terminate() }
    }
  }
  let out = pipe.fileHandleForReading
  defer { try? out.close() }
  var data = Data()
  while let chunk = try out.read(upToCount: 65536), !chunk.isEmpty {
    if data.count > 16 * 1024 * 1024 {
      if process.isRunning { process.terminate() }
      throw GitFailure(tr("Слишком много изменений для просмотра. Открой git status."))
    }
    data.append(chunk)
  }
  process.waitUntilExit()
  guard process.terminationStatus == 0 || (noIndex && process.terminationStatus == 1) else {
    let details = String(decoding: data.prefix(520), as: UTF8.self)
    let error = args.first == "worktree" ? tr("Git не изменил рабочую папку. ") : tr("Git не переключил ветку. ")
    throw GitFailure(switching ? error + details : tr("Не удалось прочитать состояние Git."))
  }
  return data
}

// Porcelain v2 with NUL separators preserves spaces, tabs and newlines in
// filenames. A rename has two path fields but counts as one change.
private func parseStatus(_ data: Data, panel: Bool) -> Obj {
  var result = Obj(), files = [Obj](), count = 0, skipSource = false
  // Walk the NUL-delimited records in place. A status bar count should not
  // allocate an array of every path or decode every filename in a large tree.
  var start = data.startIndex
  while start < data.endIndex {
    let end = data[start...].firstIndex(of: 0) ?? data.endIndex
    let bytes = data[start..<end]
    start = end + 1
    if skipSource { skipSource = false; continue }
    guard let first = bytes.first else { continue }
    let fields: Int
    switch first {
    case UInt8(ascii: "#"):
      let record = String(decoding: bytes, as: UTF8.self)
      if record.hasPrefix("# branch.oid ") { result["oid"] = String(record.dropFirst(13)) }
      if record.hasPrefix("# branch.upstream ") { result["upstream"] = String(record.dropFirst(18)) }
      if record.hasPrefix("# branch.ab ") {
        let parts = record.split(separator: " ")
        if parts.count == 4, let ahead = Int(parts[2]), let behind = Int(parts[3]) {
          result["ahead"] = ahead
          result["behind"] = -behind
        }
      }
      continue
    case UInt8(ascii: "?"): fields = 1
    case UInt8(ascii: "1"): fields = 8
    case UInt8(ascii: "2"): fields = 9; skipSource = true
    case UInt8(ascii: "u"): fields = 10
    default: continue
    }
    count += 1
    if panel && files.count < 500 {
      let record = String(decoding: bytes, as: UTF8.self)
      let cells = record.split(separator: " ", maxSplits: fields, omittingEmptySubsequences: false)
      guard cells.count == fields+1 else { continue }
      let code = fields == 1 ? "??" : String(cells[1])
      files.append(["path": String(cells[fields]), "code": code])
    }
  }
  result["count"] = count
  if panel { result["files"] = files }
  return result
}

private func localBranches(_ root: String) throws -> [String] {
  let list = try git(root, ["for-each-ref", "--sort=-committerdate", "--format=%(refname:strip=2)", "refs/heads/"])
  return list.split(separator: 10).compactMap { String(bytes: $0, encoding: .utf8) }
}

// Confined to gitQueue. Only cache the tooltip, never the dirty state or a branch list.
private var lastCommit: (root: String, id: String, info: Obj)?
func readGit(_ path: String, panel: Bool, target: String, root: String, branch: String) -> Obj {
  var result = Obj()
  guard var repo = gitRepository(at: path) else { return ["error":tr("Репозиторий больше не доступен.")] }
  do {
    // Don't automatically invoke clean/smudge programs specified by a
    // repository. Global user programs and submodule scans are also disabled.
    try checkConfig(repo.root)
    if !target.isEmpty {
      guard panel, repo.root == root, repo.name == branch, !target.hasPrefix("-"),
        target != repo.name, try localBranches(root).contains(target),
        gitRepository(at: path)?.name == branch
      else { throw GitFailure(tr("Ветки изменились. Открой список ещё раз.")) }
      _ = try git(root, ["switch", "--no-guess", "--no-overwrite-ignore", "--no-recurse-submodules", "--", target], switching:true)
      result["switched"] = target
      repo.name = target
    }
    result["root"] = repo.root
    result["branch"] = repo.name
    let output = try git(repo.root, ["status", "--porcelain=v2", "-z", "--branch", "--ahead-behind",
                                    "--untracked-files=all", "--ignore-submodules=dirty"])
    result.merge(parseStatus(output, panel: panel)) { _, v in v }
    let head = result.removeValue(forKey: "oid") as? String
    if !panel, let lastCommit, lastCommit.root == repo.root, lastCommit.id == head {
      result["last"] = lastCommit.info
    } else {
      let log = revisions(repo.root,limit:panel ? 80 : 1)
      result["last"] = log.first
      if let info = log.first, let id = info["id"] as? String, id == head {
        lastCommit = (repo.root, id, info)
      }
      if panel {
        result["branches"] = try localBranches(repo.root)
        result["worktrees"] = try? worktreeList(repo.root)
        result["commits"] = log
        result["stashes"] = revisions(repo.root,stash:true,limit:80)
      }
    }
  } catch let problem as GitFailure {
    result["error"] = problem.message
  } catch {
    result["error"] = tr("Git недоступен. Проверь установку инструментов командной строки.")
  }
  return result
}

private func checkConfig(_ root:String) throws {
  let config = try git(root, ["config","--name-only","--null","--list"])
  let filters = config.split(separator:0).contains { raw in
    let key=String(decoding:raw,as:UTF8.self).lowercased()
    return key.hasPrefix("filter.") && [".clean",".smudge",".process"].contains(where:key.hasSuffix)
  }
  if filters { throw GitFailure(tr("В проекте настроены внешние фильтры. Проверь изменения через git status.")) }
}

private func revisions(_ root:String, stash:Bool=false, limit:Int) -> [Obj] {
  var args=["log","--no-show-signature","--no-color","--no-notes","-n",String(limit),
            "--format=%H%x00%an%x00%cs%x00%s"]
  if stash { args += ["-g","refs/stash"] }
  args.append("--")
  guard let data=try? git(root,args) else { return [] }
  return data.split(separator:10).compactMap { row -> Obj? in
    let f=row.split(separator:0,omittingEmptySubsequences:false).map{String(decoding:$0,as:UTF8.self)}
    guard f.count==4 else { return nil }
    return ["id":f[0],"author":String(f[1].prefix(200)),"date":f[2],"subject":String(f[3].prefix(500))]
  }
}

func gitDetail(_ dir:String,root:String,kind:String,key:String) -> Obj {
  guard let repo=gitRepository(at:dir),repo.root==root else { return ["error":tr("Папка изменилась. Открой Git снова.")] }
  do {
    try checkConfig(root)
    let options=["--no-ext-diff","--no-textconv","--no-color","--ignore-submodules=all","--unified=3"]
    var sections=[Obj]()
    func add(_ name:String,_ data:Data) {
      if data.isEmpty { return }
      let patch=String(decoding:data.prefix(380000),as:UTF8.self)
      sections.append(["name":name,"patch":patch,"limited":data.count>380000])
    }
    if kind=="file" {
      let status=try git(root,["status","--porcelain=v2","-z","--untracked-files=all","--ignore-submodules=dirty"])
      guard let files=parseStatus(status,panel:true)["files"] as? [Obj],
            let file=files.first(where:{$0["path"] as? String == key}) else {
        return ["error":tr("Изменения уже недоступны. Обнови список файлов.")]
      }
      if file["code"] as? String == "??" {
        let url=URL(fileURLWithPath:root).appendingPathComponent(key)
        let a=try fm.attributesOfItem(atPath:url.path)
        guard a[.type] as? FileAttributeType == .typeRegular,
              (a[.size] as? NSNumber)?.intValue ?? Int.max < 8*1024*1024 else {
          return ["error":tr("Для просмотра нужен обычный файл меньше 8 МБ.")]
        }
        add(tr("Новый файл"),try git(root,["diff","--no-index"]+options+["--","/dev/null",key],noIndex:true))
      } else {
        let diff=["--literal-pathspecs","diff"]+options
        add(tr("В индексе"),try git(root,diff+["--cached","--",key]))
        add(tr("Рабочая копия"),try git(root,diff+["--",key]))
      }
    } else if kind=="stash" || kind=="commit" {
      let stash=kind=="stash"
      guard let index=revisions(root,stash:stash,limit:80).firstIndex(where:{$0["id"] as? String == key}) else {
        return ["error":tr("Запись изменилась. Открой список снова.")]
      }
      if stash {
        add("stash@{\(index)}",try git(root,["stash","show","--include-untracked","--patch"]+options+["stash@{\(index)}"]))
      } else {
        add(String(key.prefix(8)),try git(root,["show","--format=","--no-show-signature","--first-parent"]+options+[key,"--"]))
      }
    } else { return ["error":tr("Выбери файл или запись истории.")] }
    return ["sections":sections]
  } catch let err as GitFailure { return ["error":err.message] }
  catch { return ["error":tr("Не удалось получить изменения.")] }
}

// NUL framing keeps unusual paths intact. Git lists the main checkout first.
private func worktreeList(_ root: String) throws -> [Obj] {
  let bytes = try git(root, ["worktree","list","--porcelain","-z"])
  var rows = [Obj](), row = Obj()
  for raw in bytes.split(separator:0,omittingEmptySubsequences:false) {
    if raw.isEmpty {
      if row["path"] != nil { rows.append(row) }
      row = [:]
      continue
    }
    guard let field = String(bytes:raw,encoding:.utf8) else {
      throw GitFailure(tr("Git не смог прочитать путь рабочей папки."))
    }
    if field.hasPrefix("worktree ") {
      row["path"] = String(field.dropFirst(9))
      row["main"] = rows.isEmpty
    } else if field.hasPrefix("branch refs/heads/") {
      row["name"] = String(field.dropFirst(18))
    } else if field.hasPrefix("HEAD ") { row["head"] = String(field.dropFirst(5)) }
    else if field == "locked" || field.hasPrefix("locked ") { row["locked"] = true }
    else if field == "prunable" || field.hasPrefix("prunable ") || field == "bare" { row["missing"] = true }
  }
  return rows
}

func worktreeAction(_ dir: String, request o: Obj, live: [String]) -> Obj {
  let stale = tr("Список рабочих папок изменился. Открой Git снова.")
  guard let repo = gitRepository(at:dir), let root = o["root"] as? String,
        root == repo.root, repo.name == o["branch"] as? String,
        let path = o["path"] as? String, path.hasPrefix("/"), !path.utf8.contains(0),
        let kind = o["kind"] as? String else { return ["error":stale] }
  do {
    try checkConfig(root)
    let rows = try worktreeList(root)
    let url = URL(fileURLWithPath:path,isDirectory:true).standardizedFileURL
    if qa && !url.resolvingSymlinksInPath().path.hasPrefix(home.path+"/") {
      throw GitFailure(stale)
    }
    if kind == "add" {
      let parent = url.deletingLastPathComponent().resolvingSymlinksInPath()
      let target = parent.appendingPathComponent(url.lastPathComponent).path
      var info = stat()
      guard target == path, path != "/", !url.lastPathComponent.hasPrefix("."),
            fm.isWritableFile(atPath:parent.path), lstat(path,&info) != 0, errno == ENOENT,
            gitRepository(at:parent.path) == nil,
            !rows.contains(where:{ $0["path"] as? String == path }) else {
        throw GitFailure(tr("Выбери новую папку за пределами репозитория."))
      }
      let branches = try localBranches(root)
      let create = o["create"] as? Bool == true
      guard let name = o["name"] as? String, !name.isEmpty, !name.hasPrefix("-"),
            !name.utf8.contains(0), name != "HEAD", name.utf8.count <= 512,
            !rows.contains(where:{ $0["name"] as? String == name }),
            (try? git(root, ["check-ref-format","refs/heads/"+name])) != nil else {
        throw GitFailure(tr("Проверь название ветки. Возможно, она уже открыта."))
      }
      var args = ["worktree","add","--quiet"]
      if create {
        guard !branches.contains(name), let base = o["base"] as? String, branches.contains(base) else {
          throw GitFailure(tr("Выбери существующую базовую ветку и новое имя."))
        }
        args += ["-b",name,"--",path,"refs/heads/"+base]
      } else {
        guard branches.contains(name) else { throw GitFailure(stale) }
        args += ["--",path,name]
      }
      _ = try git(root,args,switching:true)
      return ["path":path,"name":name]
    }
    guard let row = rows.first(where:{ $0["path"] as? String == path }),
          row["missing"] == nil, url.resolvingSymlinksInPath().path == path,
          gitRepository(at:path)?.root == path,
          row["head"] as? String == o["head"] as? String,
          row["name"] as? String == o["name"] as? String else { throw GitFailure(stale) }
    if kind == "open" { return row }
    guard kind == "remove", row["main"] as? Bool == false, row["locked"] == nil,
          row["name"] != nil, root != path, path != "/", path != home.path,
          try git(root,["rev-parse","--path-format=absolute","--git-common-dir"]) ==
            git(path,["rev-parse","--path-format=absolute","--git-common-dir"]) else {
      throw GitFailure(stale)
    }
    if live.contains(where:{ $0 == path || $0.hasPrefix(path+"/") }) {
      throw GitFailure(tr("Сначала закрой вкладки этой рабочей папки."))
    }
    try checkConfig(path)
    // Git's default clean check can exclude ignored files such as .env.
    let dirty = try git(path,["status","--porcelain=v1","-z","--untracked-files=all","--ignored=matching","--ignore-submodules=none"])
    guard dirty.isEmpty else { throw GitFailure(tr("В папке есть изменения, новые или игнорируемые файлы. Удаление отменено.")) }
    _ = try git(root,["worktree","remove","--",path],switching:true)
    return ["removed":path]
  } catch let failure as GitFailure { return ["error":failure.message] }
  catch { return ["error":stale] }
}
