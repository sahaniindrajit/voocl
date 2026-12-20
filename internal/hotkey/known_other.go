//go:build !darwin

package hotkey

// knownShortcuts are combinations Windows or most apps already use.
var knownShortcuts = map[string]string{
	"Ctrl+C": "Copy", "Ctrl+V": "Paste", "Ctrl+X": "Cut", "Ctrl+Z": "Undo", "Ctrl+Y": "Redo",
	"Ctrl+A": "Select all", "Ctrl+S": "Save", "Ctrl+F": "Find", "Ctrl+P": "Print", "Ctrl+N": "New",
	"Ctrl+O": "Open", "Ctrl+T": "New tab", "Ctrl+W": "Close tab", "Ctrl+Shift+T": "Reopen closed tab",
	"Ctrl+Shift+Esc": "Task Manager", "Ctrl+Alt+Delete": "Windows security screen",
	"Alt+Tab": "Switch windows", "Alt+F4": "Close window", "Alt+Space": "Window menu",
	"Win+D": "Show desktop", "Win+E": "File Explorer", "Win+L": "Lock screen", "Win+R": "Run",
	"Win+V": "Clipboard history", "Win+H": "Windows voice typing", "Win+Space": "Switch keyboard layout",
	"Win+Tab": "Task view", "Win+Shift+S": "Screenshot", "Win+S": "Search", "Win+I": "Windows Settings",
	"Win+A": "Quick settings", "Win+N": "Notifications", "Win+X": "Quick link menu", "Win+Ctrl+D": "New desktop",
	"Alt+Shift": "Switch keyboard layout", "Ctrl+Shift": "Switch keyboard layout", "Win+Alt": "Game Bar shortcuts",
}
