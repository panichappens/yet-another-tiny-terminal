import AppKit
import Quartz

// A file request is initiated only by a user gesture. Never pass terminal output
// through the shell or use a file's associated application to launch it.
private let fileQueue = DispatchQueue(label:"local.frappe.yatt.files", qos:.userInitiated)

func localPath(_ raw: String, base: String) -> URL? {
  guard !raw.isEmpty, raw.utf8.count <= 4096, !raw.contains("\0"), base.hasPrefix("/") else { return nil }
  let path = raw.hasPrefix("~/") ? home.path + raw.dropFirst() : raw
  let url = URL(fileURLWithPath:String(path), relativeTo: URL(fileURLWithPath:base,isDirectory:true))
    .absoluteURL.standardizedFileURL
  if qa && url.path != home.path && !url.path.hasPrefix(home.path+"/") { return nil }
  return url
}

private func directoryItems(_ dir: URL, hidden: Bool) throws -> Obj {
  let keys: [URLResourceKey] = [.isDirectoryKey,.isRegularFileKey]
  let urls = try fm.contentsOfDirectory(at:dir, includingPropertiesForKeys:keys,
    options:hidden ? [] : [.skipsHiddenFiles])
  let entries: [(String,Bool)] = urls.compactMap { item in
    guard let info = try? item.resourceValues(forKeys:Set(keys)),
          info.isDirectory == true || info.isRegularFile == true else { return nil }
    return (item.lastPathComponent,info.isDirectory == true)
  }.sorted { a,b in a.1 != b.1 ? a.1 : a.0.localizedStandardCompare(b.0) == .orderedAscending }
  return ["path":dir.path,"parent":dir.deletingLastPathComponent().path,
          "items":entries.map{["name":$0.0,"folder":$0.1] as Obj}]
}

final class PreviewWindow: NSPanel {
  var preview: QLPreviewView?
  override func sendEvent(_ event: NSEvent) {
    if event.type == .keyDown && (event.keyCode == 49 || event.keyCode == 53) {
      close(); return
    }
    super.sendEvent(event)
  }
  override func close() {
    preview?.close()
    preview?.removeFromSuperview()
    preview = nil
    super.close()
  }
  func present(_ url: URL) {
    if isVisible { close() }
    title=url.lastPathComponent
    guard let area=contentView, let view=QLPreviewView(frame:area.bounds,style:.normal) else { return }
    view.autoresizingMask=[.width,.height]
    view.shouldCloseWithWindow=false
    area.addSubview(view)
    preview=view
    view.previewItem=url as NSURL
    center()
    if !qa { makeKeyAndOrderFront(nil) }
  }
}

// When there is no editor with a line URL handler, still show the exact
// location. A bounded read avoids loading a multi-gigabyte build log.
private func excerpt(_ url:URL, line:Int) -> Obj? {
  guard let file=try? FileHandle(forReadingFrom:url) else { return nil }
  defer { try? file.close() }
  guard let data=try? file.read(upToCount:4*1024*1024), !data.contains(0) else { return nil }
  let lines=String(decoding:data,as:UTF8.self).components(separatedBy:"\n")
  guard line <= lines.count else { return nil }
  let start=max(0,line-12), end=min(lines.count,line+11)
  return ["path":url.path,"line":line,"start":start+1,
          "lines":lines[start..<end].map { String($0.prefix(2000)) }]
}

extension App {
  func respond(_ token:String,_ value:Obj) {
    send("response",["token":token,"value":value])
  }
  func fileRequest(_ o: Obj, base:String) {
    guard let token=o["token"] as? String else { return }
    let kind=o["kind"] as? String ?? "", raw=o["text"] as? String ?? ""
    let directory=(o["base"] as? String) ?? base
    let hidden=o["hidden"] as? Bool == true
    let line=max(0,min(10000000,o["line"] as? Int ?? 0))
    let column=max(1,min(100000,o["column"] as? Int ?? 1))
    fileQueue.async {
      guard let url=localPath(raw,base:directory),
        let info=try? url.resourceValues(forKeys:[.isDirectoryKey,.isRegularFileKey]),
        info.isRegularFile == true || info.isDirectory == true else {
        DispatchQueue.main.async { self.respond(token,["error":tr("Файл или папка недоступны.")]) }
        return
      }
      if kind=="list" || (kind=="open" && info.isDirectory == true) {
        let reply=(try? directoryItems(url,hidden:hidden)) ?? ["error":tr("Не удалось открыть папку.")]
        DispatchQueue.main.async { self.respond(token,reply) }
        return
      }
      let snippet=kind=="open" && line>0 ? excerpt(url,line:line) : nil
      DispatchQueue.main.async {
        let answer:Obj=["kind":kind,"path":url.path,"line":line,"column":column]
        if qa {
          if kind=="preview" {
            let p=self.previewWindow
            p.present(url)
            let path=(p.preview?.previewItem as? NSURL)?.path
            p.close()
            guard path==url.path, p.preview==nil else {
              self.respond(token,["error":tr("Ошибка Quick Look")]);return
            }
          }
          self.respond(token,snippet ?? answer); return
        }
        switch kind {
        case "preview": self.previewWindow.present(url)
        case "finder": NSWorkspace.shared.selectFile(nil,inFileViewerRootedAtPath:url.path)
        case "open":
          let workspace=NSWorkspace.shared
          let known=[("com.microsoft.VSCode","vscode"),("com.todesktop.230313mzl4w4u92","cursor"),
                     ("com.vscodium","vscodium")]
          let preferred=workspace.urlForApplication(toOpen:url).flatMap{Bundle(url:$0)?.bundleIdentifier}
          let editors=known.filter{$0.0==preferred}+known.filter{$0.0 != preferred}
          if let (id,scheme)=editors.first(where:{workspace.urlForApplication(withBundleIdentifier:$0.0) != nil}),
             let editor=workspace.urlForApplication(withBundleIdentifier:id) {
            var parts=URLComponents()
            parts.scheme=scheme;parts.host="file"
            parts.path=url.path+(line>0 ? ":\(line):\(column)" : "")
            if let link=parts.url {
              workspace.open([link],withApplicationAt:editor,configuration:.init()){_,err in
                if err != nil { self.send("notice",["text":tr("Не удалось открыть редактор.")]) }
              }
              self.respond(token,answer);return
            }
          }
          if let snippet { self.respond(token,snippet);return }
          let textEdit=URL(fileURLWithPath:"/System/Applications/TextEdit.app",isDirectory:true)
          workspace.open([url],withApplicationAt:textEdit,configuration:.init()){_,err in
            if err != nil { self.send("notice",["text":tr("Не удалось открыть файл в TextEdit.")]) }
          }
        default: self.respond(token,["error":tr("Неизвестное действие")]);return
        }
        self.respond(token,answer)
      }
    }
  }
  func setFloating(_ on:Bool) {
    guard on != (normalFrame != nil) else { return }
    guard !window.styleMask.contains(.fullScreen) else {
      send("notice",["text":tr("Сначала выйди из полноэкранного режима.")]);return
    }
    if on {
      let visible=(NSScreen.screens.first{$0.frame.contains(NSEvent.mouseLocation)} ?? window.screen ?? NSScreen.main)?.visibleFrame ?? window.frame
      let w=min(820,visible.width-32),h=min(428,visible.height-32)
      normalFrame=window.frame
      if !qa { window.setFrameAutosaveName("") }
      window.level = .floating
      window.collectionBehavior = [.moveToActiveSpace,.fullScreenAuxiliary]
      window.setFrame(NSRect(x:round(visible.midX-w/2),y:round(visible.minY+(visible.height-h)*0.68),
        width:w,height:h),display:true)
    } else if let frame=normalFrame {
      normalFrame=nil
      window.level = .normal
      window.collectionBehavior = [.moveToActiveSpace,.fullScreenPrimary]
      window.setFrame(window.constrainFrameRect(frame,to:window.screen),display:true)
      if !qa { window.setFrameAutosaveName("TinyTerminal") }
    }
    send("floating",["on":on])
  }
}
