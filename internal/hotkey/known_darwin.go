package hotkey

// knownShortcuts are combinations macOS or most apps already use. Command is
// called Win in shortcuts, and Option Alt.
var knownShortcuts = map[string]string{
	"Win+C": "Copy", "Win+V": "Paste", "Win+X": "Cut", "Win+Z": "Undo", "Win+Shift+Z": "Redo",
	"Win+A": "Select all", "Win+S": "Save", "Win+F": "Find", "Win+P": "Print", "Win+N": "New",
	"Win+O": "Open", "Win+T": "New tab", "Win+W": "Close window", "Win+Q": "Quit", "Win+H": "Hide",
	"Win+M": "Minimize", "Win+Shift+T": "Reopen closed tab", "Win+Tab": "Switch apps",
	"Win+Space": "Spotlight", "Ctrl+Space": "Switch input source", "Ctrl+Alt+Space": "",
	"Win+Alt+Esc": "Force quit", "Ctrl+Win+Q": "Lock screen", "Ctrl+Win+F": "Full screen",
	"Win+Shift+3": "Screenshot", "Win+Shift+4": "Screenshot of an area", "Win+Shift+5": "Screenshot options",
	"Ctrl+Left": "Previous space", "Ctrl+Right": "Next space", "Ctrl+Up": "Mission Control",
}
