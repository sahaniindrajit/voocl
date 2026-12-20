// Helps the end-to-end test on macOS: presses keys like a person and reads
// text through Accessibility. The job's processes may do both.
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

let control: CGKeyCode = 0x3B, option: CGKeyCode = 0x3A
let args = CommandLine.arguments
switch args[1] {
case "hold":
    post(control, true, .maskControl, modifier: true)
    post(option, true, [.maskControl, .maskAlternate], modifier: true)
case "release":
    post(option, false, .maskControl, modifier: true)
    post(control, false, [], modifier: true)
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
