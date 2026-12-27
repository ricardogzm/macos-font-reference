// The same glyph grid drawn straight through CoreText. swift coretext.swift <outdir>
import AppKit
import CoreText
import ImageIO

struct Spec: Decodable {
  let cell: Int, originX: Int, baseline: Int, glyphs: String
  let sizes: [Int], weights: [Int], fonts: [String], themes: [String: [String]]
}
let spec = try JSONDecoder().decode(Spec.self, from: Data(contentsOf: URL(fileURLWithPath: "spec.json")))
let out = CommandLine.arguments[1]
try FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!

func color(_ hex: String) -> CGColor {
  let v = Int(hex.dropFirst(), radix: 16)!
  return CGColor(colorSpace: srgb, components: [CGFloat(v >> 16 & 255) / 255, CGFloat(v >> 8 & 255) / 255, CGFloat(v & 255) / 255, 1])!
}
func font(_ name: String, _ size: Int, _ weight: Int) -> CTFont {
  let d = (CTFontManagerCreateFontDescriptorsFromURL(URL(fileURLWithPath: "fonts/\(name).ttf") as CFURL) as! [CTFontDescriptor])[0]
  let v = CTFontDescriptorCreateCopyWithVariation(d, 0x77676874 as CFNumber, CGFloat(weight))   // 'wght'
  return CTFontCreateWithFontDescriptor(v, CGFloat(size), nil)
}
let glyphs = Array(spec.glyphs), cell = spec.cell
let rows = spec.fonts.flatMap { f in spec.weights.flatMap { w in spec.sizes.map { (f, w, $0) } } }
let W = glyphs.count * cell, H = rows.count * cell
for scale in [1, 2] {
  for (theme, c) in spec.themes {
    for smooth in [true, false] {
      let ctx = CGContext(data: nil, width: W * scale, height: H * scale, bitsPerComponent: 8, bytesPerRow: 0, space: srgb,
                          bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
      ctx.scaleBy(x: CGFloat(scale), y: CGFloat(scale))
      ctx.setFillColor(color(c[1])); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
      ctx.setFillColor(color(c[0]))
      ctx.setAllowsFontSmoothing(true); ctx.setShouldSmoothFonts(smooth)
      ctx.setShouldAntialias(true); ctx.setAllowsFontSubpixelQuantization(false); ctx.setShouldSubpixelQuantizeFonts(false)
      ctx.setAllowsFontSubpixelPositioning(true); ctx.setShouldSubpixelPositionFonts(true)
      for (r, (f, w, s)) in rows.enumerated() {
        let ft = font(f, s, w)
        for (i, g) in glyphs.enumerated() {
          var u = Array(String(g).utf16), gid = [CGGlyph](repeating: 0, count: u.count)
          CTFontGetGlyphsForCharacters(ft, &u, &gid, u.count)
          var p = CGPoint(x: i * cell + spec.originX, y: H - (r * cell + spec.baseline))
          CTFontDrawGlyphs(ft, &gid, &p, 1, ctx)
        }
      }
      let url = URL(fileURLWithPath: "\(out)/grid_\(theme)_\(smooth ? "auto" : "antialiased")_\(scale)x.png")
      let dst = CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil)!
      CGImageDestinationAddImage(dst, ctx.makeImage()!, nil); CGImageDestinationFinalize(dst)
    }
  }
}
print("os:", ProcessInfo.processInfo.operatingSystemVersionString)
print("screens:", NSScreen.screens.map { "\($0.frame.size) @\($0.backingScaleFactor)" })
