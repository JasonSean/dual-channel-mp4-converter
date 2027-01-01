#!/usr/bin/env swift
import AppKit

let assets = URL(fileURLWithPath: #filePath).deletingLastPathComponent()
    .deletingLastPathComponent().appendingPathComponent("assets")
let source = assets.appendingPathComponent("AppIcon-source.png")
guard let image = NSImage(contentsOf: source), image.size.width == image.size.height else {
    fatalError("Expected a square PNG at \(source.path)")
}
let iconset = assets.appendingPathComponent("AppIcon.iconset")
try FileManager.default.createDirectory(at: iconset, withIntermediateDirectories: true)

// The system icon uses an 824 pt face on a 1024 pt canvas. The in-app
// artwork fills its own bounds because the UI supplies its spacing.
func render(_ size: Int, systemIcon: Bool) -> Data {
    let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
        colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    let context = NSGraphicsContext(bitmapImageRep: bitmap)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = context
    context.imageInterpolation = .high
    let bounds = CGRect(x: 0, y: 0, width: size, height: size)
    context.cgContext.clear(bounds)
    let inset = systemIcon ? CGFloat(size) * 100 / 1024 : 0
    image.draw(in: bounds.insetBy(dx: inset, dy: inset), from: .zero, operation: .copy, fraction: 1)
    NSGraphicsContext.restoreGraphicsState()
    return bitmap.representation(using: .png, properties: [:])!
}

try render(1024, systemIcon: false).write(to: assets.appendingPathComponent("AppIcon.png"), options: .atomic)
for points in [16, 32, 128, 256, 512] {
    for scale in [1, 2] {
        let size = points * scale
        let suffix = scale == 2 ? "@2x" : ""
        let data = render(size, systemIcon: true)
        try data.write(to: iconset.appendingPathComponent("icon_\(points)x\(points)\(suffix).png"), options: .atomic)
    }
}

let tool = Process()
tool.executableURL = URL(fileURLWithPath: "/usr/bin/iconutil")
tool.arguments = ["-c", "icns", iconset.path, "-o", assets.appendingPathComponent("AppIcon.icns").path]
try tool.run()
tool.waitUntilExit()
exit(tool.terminationStatus)
