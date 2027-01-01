// yattfetch prints ordinary text. The optional OSCs only decorate blank cells.
import Darwin
import Foundation
import IOKit.ps

func clean(_ s: String) -> String {
  String(s.unicodeScalars.filter { !CharacterSet.controlCharacters.contains($0) }.prefix(128))
}
func systemString(_ key: String) -> String? {
  var count = 0
  guard sysctlbyname(key, nil, &count, nil, 0) == 0, (1...4096).contains(count) else { return nil }
  var bytes = [CChar](repeating: 0, count: count + 1)
  guard sysctlbyname(key, &bytes, &count, nil, 0) == 0 else { return nil }
  return clean(String(cString: bytes))
}
func macModel() -> String {
  let product = IORegistryEntryFromPath(kIOMainPortDefault, "IODeviceTree:/product")
  if product != 0 {
    defer { IOObjectRelease(product) }
    if let data = IORegistryEntryCreateCFProperty(product, "product-name" as CFString, nil, 0)?.takeRetainedValue() as? Data,
       let name = String(data: data, encoding: .utf8) {
      let model = clean(name).components(separatedBy: " (").first ?? ""
      if !model.isEmpty { return model }
    }
  }
  return systemString("hw.model") ?? "Mac"
}
func uptime() -> String {
  let minutes = Int(clock_gettime_nsec_np(CLOCK_MONOTONIC) / 60_000_000_000)
  let hours = minutes / 60
  return (hours >= 24 ? "\(hours / 24)d " : "") + String(format: "%02dh %02dm", hours % 24, minutes % 60)
}
struct Metric {
  let key: String, title: String, percent: Int, detail: String, compact: String
  var amount: String { "\(percent)%" }
}
func memory() -> Metric? {
  var vm = vm_statistics64_data_t()
  let host = mach_host_self()
  defer { mach_port_deallocate(mach_task_self_, host) }
  var count = mach_msg_type_number_t(MemoryLayout.size(ofValue: vm) / MemoryLayout<integer_t>.size)
  let result = withUnsafeMutablePointer(to: &vm) { stats in
    stats.withMemoryRebound(to: integer_t.self, capacity: Int(count)) {
      host_statistics64(host, HOST_VM_INFO64, $0, &count)
    }
  }
  guard result == KERN_SUCCESS else { return nil }
  // Anonymous, wired and physically compressed pages, excluding reclaimable pages.
  let pages = Int64(vm.internal_page_count) + Int64(vm.wire_count)
    + Int64(vm.compressor_page_count) - Int64(vm.purgeable_count)
  let total = Double(ProcessInfo.processInfo.physicalMemory) / 1073741824
  guard total > 0 else { return nil }
  let used = min(total, Double(max(0, pages)) * Double(vm_kernel_page_size) / 1073741824)
  let value = String(format: "%.1f", used)
  return Metric(key: "ram", title: "RAM", percent: Int((100 * used / total).rounded()),
                detail: "\(value) / \(Int(total.rounded())) GB", compact: "\(value) GB")
}
func disk() -> Metric? {
  var fs = statfs()
  guard statfs("/System/Volumes/Data", &fs) == 0 || statfs("/", &fs) == 0,
        fs.f_blocks > 0, fs.f_bsize > 0 else { return nil }
  let gb = Double(fs.f_bsize) / 1e9
  let total = Double(fs.f_blocks) * gb
  let free = Double(min(fs.f_bavail, fs.f_blocks)) * gb
  let available = Int(free.rounded())
  return Metric(key: "ssd", title: "SSD free", percent: Int((free * 100 / total).rounded()),
                detail: "\(available) / \(Int(total.rounded())) GB", compact: "\(available) GB free")
}
func battery() -> Metric? {
  guard let info = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(),
        let sources = IOPSCopyPowerSourcesList(info)?.takeRetainedValue() as? [CFTypeRef] else { return nil }
  for source in sources {
    guard let desc = IOPSGetPowerSourceDescription(info, source)?.takeUnretainedValue() as? [String: Any],
          desc[kIOPSTypeKey] as? String == kIOPSInternalBatteryType,
          let charge = desc[kIOPSCurrentCapacityKey] as? Int,
          let capacity = desc[kIOPSMaxCapacityKey] as? Int, capacity > 0, charge >= 0 else { continue }
    let percent = min(100, Int((100.0 * Double(charge) / Double(capacity)).rounded()))
    let plugged = desc[kIOPSPowerSourceStateKey] as? String == kIOPSACPowerValue
    let charging = desc[kIOPSIsChargingKey] as? Bool == true
    let minutes = desc[charging ? kIOPSTimeToFullChargeKey : kIOPSTimeToEmptyKey] as? Int ?? -1
    let time = "\(minutes / 60)h \(minutes % 60)m"
    let text: String
    if charging { text = minutes > 0 ? "\(time) to full" : "Charging" }
    else if plugged { text = percent == 100 ? "Charged" : "AC power" }
    else { text = minutes > 0 ? "\(time) left" : "On battery" }
    return Metric(key: "battery", title: "Battery", percent: percent, detail: text, compact: "\(percent)%")
  }
  return nil
}

enum Mode: String { case normal = "", mini = "--mini", full = "--full" }
let args = CommandLine.arguments.dropFirst()
let usage = "Usage: yattfetch [--mini | --full]"
if args.count == 1, ["-h","--help"].contains(args.first!) {
  print(usage + "\n  --mini  Compact summary\n  --full  Include kernel, architecture and shell details")
  exit(0)
}
guard args.count <= 1, let mode = Mode(rawValue: args.first ?? "") else {
  fputs(usage + "\n", stderr)
  exit(2)
}
let env = ProcessInfo.processInfo.environment
let tty = isatty(STDOUT_FILENO) == 1
let color = tty && env["TERM"] != "dumb" && (env["NO_COLOR"] ?? "").isEmpty
// Shells still running in a pre-Horizon window only support the old mark.
let graphic = color && env["TERM_PROGRAM"] == "yatt" && env["TINY_TERMINAL_MARK"] == "2"
  && env["TMUX"] == nil && env["STY"] == nil
var size = winsize()
let columns = tty && ioctl(STDOUT_FILENO, TIOCGWINSZ, &size) == 0 && size.ws_col > 0 ? Int(size.ws_col) : 80
let metrics = [memory(), disk(), battery()].compactMap { $0 }
let chip = systemString("machdep.cpu.brand_string") ?? "Apple Silicon"
let model = macModel()
let os = "macOS " + (systemString("kern.osproductversion") ?? "—")
let shell = "zsh " + clean(env["YATT_ZSH_VERSION"] ?? "")
let version = env["TERM_PROGRAM"] == "yatt" ? env["TERM_PROGRAM_VERSION"] : nil
let app = "yatt " + clean(version ?? Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")
let user = clean(NSUserName())
let host = clean(ProcessInfo.processInfo.hostName.components(separatedBy: ".").first ?? "Mac")
let up = uptime()

func tint(_ code: Int, _ value: String) -> String {
  color ? "\u{1b}[\(code)m\(value)\u{1b}[0m" : value
}
func muted(_ value: String) -> String { tint(90, value) }
func pad(_ count: Int) -> String { String(repeating: " ", count: max(count,0)) }
func symbol(_ key: String, _ width: Int) -> String {
  pad(width) + "\u{1b}]7713;yf:\(key)\u{7}"
}
let dot = muted(" · ")
let identity = tint(36, user) + "@" + muted(host)
func cells(_ str: String) -> Int {
  str.unicodeScalars.reduce(0) { $0 + max(1, Int(wcwidth(wchar_t($1.value)))) }
}
func compact() {
  let width = metrics.reduce(cells(chip) + 4) { $0 + cells($1.compact) + 6 }
  if graphic && columns > width {
    var line = symbol("mini", 2) + " " + tint(36,chip)
    for m in metrics { line += "   " + symbol(m.key,2) + " " + m.compact }
    print(line)
  } else {
    let parts = [chip] + metrics.map { m in
      let label = m.key == "ssd" ? "SSD" : m.title
      return label + " " + m.compact
    }
    var line = ""
    for part in parts {
      if !line.isEmpty && cells(line) + 3 + cells(part) >= columns { print(line); line = "" }
      line += (line.isEmpty ? "" : " · ") + part
    }
    print(line)
  }
}
func header() {
  let short = cells(user+"@"+host) + 9 > columns || cells(model+chip) + 12 > columns
  let prefix = short ? 0 : 8
  if short {
    print(tint(36,user) + "@" + muted(host.prefix(max(1, columns - cells(user) - 3)).description))
  } else {
    let mark = graphic ? symbol("logo",6) + "  " : tint(36,"  ❯     ")
    print(mark + identity)
  }
  let system = mode == .normal && cells(model+chip+os) + prefix + 6 < columns
  let line = cells(model+chip) + prefix + 3 < columns ? model + " · " + chip : chip
  print(pad(prefix) + muted(line) + (system ? dot + muted(os) : ""))
  if mode == .normal && !system { print(pad(prefix) + muted(os)) }
}
func bar(_ m: Metric, _ width: Int) -> String {
  if graphic { return symbol("bar:\(width):\(m.percent)",width) }
  let filled = (m.percent * width + 50) / 100
  return String(repeating:"=",count:filled) + String(repeating:"-",count:width-filled)
}
func gauges() {
  guard !metrics.isEmpty else { return }
  let gap = 5, n = metrics.count
  let width = min(20, (columns - 1 - gap * (n - 1)) / n)
  let wide = width >= 17 && metrics.allSatisfy { cells($0.detail) <= width }
  let sep = pad(gap)
  func label(_ m: Metric) -> String {
    (graphic ? symbol(m.key,2) + " " : "") + tint(34,m.title)
  }
  func value(_ m: Metric) -> String {
    if let split = m.detail.firstIndex(of: "/") {
      return String(m.detail[..<split]) + muted(String(m.detail[split...]))
    }
    return m.detail
  }
  if wide {
    let labels = metrics.map { m in
      label(m) + pad(width - (graphic ? 3 : 0) - m.title.count - m.amount.count) + m.amount
    }
    print(labels.joined(separator:sep))
    print(metrics.map { bar($0,width) }.joined(separator:sep))
    print(metrics.enumerated().map { i,m in
      value(m) + (i == n-1 ? "" : pad(width - cells(m.detail)))
    }.joined(separator:sep))
    if graphic { print("\u{1b}]7713;yf:wide\u{7}", terminator: "") }
  } else {
    let span = min(43, columns - 1)
    for m in metrics {
      let lead = m.title.count + (graphic ? 3 : 0) + m.amount.count + 1
      if lead + cells(m.detail) + 2 <= span {
        print(label(m) + " " + m.amount + pad(span - lead - cells(m.detail)) + value(m))
      } else {
        print(label(m) + " " + m.amount)
        print(value(m))
      }
      if span >= 12 { print(bar(m,span)) }
    }
  }
}
func footer() {
  if mode == .normal {
    if cells(shell+app+up) + 9 < columns {
      print(muted(shell) + dot + muted(app) + dot + muted("up "+up))
    } else {
      print(muted(shell) + dot + muted(app))
      print(muted("up "+up))
    }
    return
  }
  let fields = [("OS",os),("Shell",shell),("Kernel","Darwin " + (systemString("kern.osrelease") ?? "—")),
                ("Terminal",app),("Arch",systemString("hw.machine") ?? "—"),("Uptime",up)]
  let step = columns >= 60 ? 2 : 1
  for i in stride(from:0,to:fields.count,by:step) {
    var line = ""
    for j in i..<(i+step) {
      let (name,value) = fields[j]
      line += tint(34,name) + pad(10-name.count) + value
      if j+1 < i+step { line += pad(26-cells(value)) }
    }
    print(line)
  }
}

setlocale(LC_CTYPE,"")
if mode == .mini { compact() }
else {
  if tty { print() }
  header()
  print()
  gauges()
  print()
  footer()
  if tty { print() }
}
