import AppKit

let svg = try String(
  contentsOfFile: CommandLine.arguments.dropFirst().first ?? "Frost.svg", encoding: .utf8)
try FileManager.default.createDirectory(atPath: "AppIcon.iconset", withIntermediateDirectories: true)
let icon = NSImage(data: Data(svg.utf8))!
for n in [16, 32, 128, 256, 512] {
  for factor in [1, 2] {
    let size = n * factor
    let b = NSBitmapImageRep(
      bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
      samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
      bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: b)
    icon.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
    let data = b.representation(using: .png, properties: [:])!
    try data.write(
      to: URL(fileURLWithPath: "AppIcon.iconset/icon_\(n)x\(n)\(factor==2 ? "@2x":"").png"))
  }
}
