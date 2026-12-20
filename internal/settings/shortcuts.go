package settings

// Shortcuts holds the shortcuts of each action. An action can have several, or
// none.
type Shortcuts struct {
	PushToTalk []string `json:"pushToTalk"`
	HandsFree  []string `json:"handsFree"`
	PasteLast  []string `json:"pasteLast"`
	CopyLast   []string `json:"copyLast"`
	// EditSelection edits the selected text by voice.
	EditSelection []string `json:"editSelection"`
}

// DefaultShortcuts returns Voocl's own shortcuts (docs/SPEC.md §2).
func DefaultShortcuts() Shortcuts {
	return Shortcuts{
		PushToTalk: []string{"Ctrl+Alt"}, HandsFree: []string{"Ctrl+Alt+Space"},
		PasteLast: []string{"Alt+Shift+Z"}, CopyLast: []string{}, EditSelection: []string{"Alt+Shift+E"},
	}
}

// WisprShortcuts returns the shortcuts of Wispr Flow, for people who are used
// to them.
func WisprShortcuts() Shortcuts {
	s := DefaultShortcuts()
	s.PushToTalk, s.HandsFree = []string{"Ctrl+Win"}, []string{"Ctrl+Win+Space"}
	return s
}

// listShortcuts upgrades settings from version 1, where every action had one
// shortcut, or "" for none.
func listShortcuts(raw map[string]any) error {
	shortcuts, ok := raw["shortcuts"].(map[string]any)
	if !ok {
		return nil // missing, so they're the defaults
	}
	for action, value := range shortcuts {
		if s, ok := value.(string); ok {
			list := []any{}
			if s != "" {
				list = append(list, s)
			}
			shortcuts[action] = list
		}
	}
	return nil
}
