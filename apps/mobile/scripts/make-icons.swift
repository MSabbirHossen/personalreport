// Draws every app icon and launch image, and the web app's icon files, from assets/emblem.svg. macOS only: swift scripts/make-icons.swift
import AppKit

let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
let emblem = NSImage(contentsOf: root.appendingPathComponent("assets/emblem.svg"))!
let bangladesh = NSColor(srgbRed: 0, green: 0x6A / 255, blue: 0x4E / 255, alpha: 1)
let saudi = NSColor(srgbRed: 0, green: 0x6C / 255, blue: 0x35 / 255, alpha: 1)

/// The greens of the two flags side by side for an icon, one of them for a launch image, or nothing.
enum Background { case flags, plain, none }

/// `scale` is the emblem's share of the shorter side.
func draw(_ path: String, _ width: Int, _ height: Int, _ scale: CGFloat, _ background: Background, round: Bool = false) {
    let alpha = background == .none || round
    let context = CGContext(
        data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpace(name: CGColorSpace.sRGB)!,
        bitmapInfo: (alpha ? CGImageAlphaInfo.premultipliedLast : .noneSkipLast).rawValue)!
    let area = CGRect(x: 0, y: 0, width: width, height: height)
    if round { context.addEllipse(in: area); context.clip() }
    if background != .none { context.setFillColor(bangladesh.cgColor); context.fill(area) }
    if background == .flags {
        context.setFillColor(saudi.cgColor)
        context.fill(CGRect(x: width / 2, y: 0, width: width - width / 2, height: height))
    }
    NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)
    let side = CGFloat(min(width, height)) * scale
    emblem.draw(in: CGRect(x: (CGFloat(width) - side) / 2, y: (CGFloat(height) - side) / 2, width: side, height: side))
    let png = NSBitmapImageRep(cgImage: context.makeImage()!).representation(using: .png, properties: [:])!
    try! png.write(to: root.appendingPathComponent(path))
}

let ios = "ios/App/App/Assets.xcassets"
draw("\(ios)/AppIcon.appiconset/AppIcon-512@2x.png", 1024, 1024, 0.65, .flags)
for name in ["", "-1", "-2"] { draw("\(ios)/Splash.imageset/splash-2732x2732\(name).png", 2732, 2732, 0.14, .plain) }

let res = "android/app/src/main/res"
for (density, factor) in [("mdpi", 1.0), ("hdpi", 1.5), ("xhdpi", 2.0), ("xxhdpi", 3.0), ("xxxhdpi", 4.0)] {
    let size = Int(48 * factor), layer = Int(108 * factor)
    draw("\(res)/mipmap-\(density)/ic_launcher.png", size, size, 0.7, .flags)
    draw("\(res)/mipmap-\(density)/ic_launcher_round.png", size, size, 0.6, .flags, round: true)
    // Android may crop an adaptive icon to its middle two thirds
    draw("\(res)/mipmap-\(density)/ic_launcher_foreground.png", layer, layer, 0.42, .none)
    draw("\(res)/drawable-port-\(density)/splash.png", Int(320 * factor), Int(480 * factor), 0.36, .plain)
    draw("\(res)/drawable-land-\(density)/splash.png", Int(480 * factor), Int(320 * factor), 0.36, .plain)
}
draw("\(res)/drawable/splash.png", 320, 480, 0.36, .plain)

for (name, size) in [("apple-touch-icon", 180), ("icon-192", 192), ("icon-512", 512)] {
    draw("../web/public/\(name).png", size, size, 0.65, .flags)
}
