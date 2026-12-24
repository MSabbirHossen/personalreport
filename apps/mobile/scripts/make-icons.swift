// Draws every app icon and launch image from assets/emblem.svg. macOS only: swift scripts/make-icons.swift
import AppKit

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let emblem = NSImage(contentsOf: root.appendingPathComponent("assets/emblem.svg"))!
let icon = NSColor(srgbRed: 0x08 / 255, green: 0x1B / 255, blue: 0x17 / 255, alpha: 1)
let cover = NSColor(srgbRed: 0x0B / 255, green: 0x4A / 255, blue: 0x39 / 255, alpha: 1)

/// `scale` is the emblem's share of the shorter side. Without a background the image stays transparent.
func draw(_ path: String, _ width: Int, _ height: Int, _ scale: CGFloat, _ background: NSColor?, round: Bool = false) {
    let alpha = background == nil || round
    let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: (alpha ? CGImageAlphaInfo.premultipliedLast : .noneSkipLast).rawValue)!
    let area = CGRect(x: 0, y: 0, width: width, height: height)
    if round { context.addEllipse(in: area); context.clip() }
    if let background { context.setFillColor(background.cgColor); context.fill(area) }
    NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
    let side = CGFloat(min(width, height)) * scale
    emblem.draw(in: CGRect(x: (CGFloat(width) - side) / 2, y: (CGFloat(height) - side) / 2, width: side, height: side))
    let png = NSBitmapImageRep(cgImage: context.makeImage()!).representation(using: .png, properties: [:])!
    try! png.write(to: root.appendingPathComponent(path))
}

let ios = "ios/App/App/Assets.xcassets"
draw("\(ios)/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024, 1, icon)
for name in ["", "-1", "-2"] { draw("\(ios)/Splash.imageset/splash-2732x2732\(name).png", 2732, 2732, 0.16, cover) }

let res = "android/app/src/main/res"
for (density, factor) in [("mdpi", 1.0), ("hdpi", 1.5), ("xhdpi", 2.0), ("xxhdpi", 3.0), ("xxxhdpi", 4.0)] {
    let size = Int(48 * factor), layer = Int(108 * factor)
    draw("\(res)/mipmap-\(density)/ic_launcher.png", size, size, 1, icon)
    draw("\(res)/mipmap-\(density)/ic_launcher_round.png", size, size, 0.9, icon, round: true)
    // Android may crop an adaptive icon to its middle two thirds
    draw("\(res)/mipmap-\(density)/ic_launcher_foreground.png", layer, layer, 0.62, nil)
    draw("\(res)/drawable-port-\(density)/splash.png", Int(320 * factor), Int(480 * factor), 0.4, cover)
    draw("\(res)/drawable-land-\(density)/splash.png", Int(480 * factor), Int(320 * factor), 0.4, cover)
}
draw("\(res)/drawable/splash.png", 320, 480, 0.4, cover)
