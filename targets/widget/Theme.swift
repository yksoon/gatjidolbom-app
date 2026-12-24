import SwiftUI
import UIKit

/// 위젯 색. src/theme/palettes.ts 값 그대로(modules/gatjidolbom-widget/widget-colors.json, widgetColors.test.ts 로 일치 검증). 기기 라이트/다크를 따른다. 빨강·경고색 금지.
enum Theme {
    private static func hex(_ v: UInt32) -> UIColor {
        UIColor(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255, blue: CGFloat(v & 0xFF) / 255, alpha: 1)
    }
    private static func dyn(_ light: UInt32, _ dark: UInt32) -> Color {
        Color(UIColor { $0.userInterfaceStyle == .dark ? hex(dark) : hex(light) })
    }
    static let card = dyn(0xFFFFFF, 0x2A231D)
    static let border = dyn(0xEADFCE, 0x4B3F33)
    static let text = dyn(0x3A3630, 0xF5ECE0)
    static let textSoft = dyn(0x746D61, 0xCDBFAE)
    static let primary = dyn(0x3D6B58, 0x93C9A8)
    static let onPrimary = dyn(0xFFFFFF, 0x14231A)
    static let accentSoft = dyn(0xFFF0D0, 0x3A2D1A)
    static let accentText = dyn(0x855608, 0xF0C987)
    static let sand = dyn(0xF1E8D8, 0x3A3128)
}
