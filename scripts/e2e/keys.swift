// Helps the end-to-end tests on macOS: presses keys and scrolls like a person,
// finds the window, and reads text through Accessibility. The job's processes
// may do all of that.
import AppKit
import ApplicationServices
import CoreGraphics

func post(_ code: CGKeyCode, _ down: Bool, _ flags: CGEventFlags, modifier: Bool = false) {
    let e = CGEvent(keyboardEventSource: nil, virtualKey: code, keyDown: down)!
    if modifier { e.type = .flagsChanged }
    e.flags = flags
    e.post(tap: .cghidEventTap)
    usleep(20_000)
}

// window finds the main window of a process: its number and where it is.
func window(_ pid: Int32) -> (Int, CGRect)? {
    let all = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] ?? []
    for w in all where w[kCGWindowOwnerPID as String] as? Int32 == pid && w[kCGWindowLayer as String] as? Int == 0 {
        guard let number = w[kCGWindowNumber as String] as? Int,
              let bounds = w[kCGWindowBounds as String] as? NSDictionary,
              let frame = CGRect(dictionaryRepresentation: bounds), frame.height > 300 else { continue }
        return (number, frame)
    }
    return nil
}

let control: CGKeyCode = 0x3B, option: CGKeyCode = 0x3A, enter: CGKeyCode = 0x24
let args = CommandLine.arguments
switch args[1] {
case "hold":
    post(control, true, .maskControl, modifier: true)
    post(option, true, [.maskControl, .maskAlternate], modifier: true)
case "release":
    post(option, false, .maskControl, modifier: true)
    post(control, false, [], modifier: true)
case "enter":
    post(enter, true, [])
    post(enter, false, [])
case "window":
    guard let (number, _) = window(Int32(args[2])!) else { exit(1) }
    print(number)
case "activate":
    let ax = AXUIElementCreateApplication(Int32(args[2])!)
    guard AXUIElementSetAttributeValue(ax, kAXFrontmostAttribute as CFString, kCFBooleanTrue) == .success else { exit(1) }
    usleep(300_000)
    exit(NSWorkspace.shared.frontmostApplication?.processIdentifier == Int32(args[2])! ? 0 : 1)
case "click":
    guard let (_, frame) = window(Int32(args[2])!) else { exit(1) }
    let at = CGPoint(x: frame.maxX - Double(args[3])!, y: frame.maxY - Double(args[4])!)
    for type in [CGEventType.mouseMoved, .leftMouseDown, .leftMouseUp] {
        CGEvent(mouseEventSource: nil, mouseType: type, mouseCursorPosition: at, mouseButton: .left)!.post(tap: .cghidEventTap)
        usleep(50_000)
    }
case "scroll":
    guard let (_, frame) = window(Int32(args[2])!) else { exit(1) }
    let middle = CGPoint(x: frame.minX + frame.width * 0.65, y: frame.midY)
    CGEvent(mouseEventSource: nil, mouseType: .mouseMoved, mouseCursorPosition: middle, mouseButton: .left)!.post(tap: .cghidEventTap)
    usleep(100_000)
    for _ in 0..<20 {
        CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 1, wheel1: -200, wheel2: 0, wheel3: 0)!.post(tap: .cghidEventTap)
        usleep(20_000)
    }
case "front":
    print(NSWorkspace.shared.frontmostApplication?.localizedName ?? "none")
case "text":
    guard let app = NSWorkspace.shared.runningApplications.first(where: { $0.localizedName == args[2] }) else {
        print("no \(args[2])"); exit(1)
    }
    let ax = AXUIElementCreateApplication(app.processIdentifier)
    var focused: CFTypeRef?
    AXUIElementCopyAttributeValue(ax, kAXFocusedUIElementAttribute as CFString, &focused)
    var value: CFTypeRef?
    if let f = focused { AXUIElementCopyAttributeValue(f as! AXUIElement, kAXValueAttribute as CFString, &value) }
    print((value as? String) ?? "")
default:
    exit(2)
}
