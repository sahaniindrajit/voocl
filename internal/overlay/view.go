package overlay

import "time"

// Phase is what the bar is showing.
type Phase int

// Phases of the bar.
const (
	// Idle hides the bar, or shows a small dim pill when Options.AlwaysShow
	// is on.
	Idle Phase = iota
	// Listening shows the live microphone level.
	Listening
	// Processing shows that the dictation is being worked on.
	Processing
	// Done shows a check mark briefly.
	Done
	// Notice shows a message for a few seconds.
	Notice
)

// View is a complete description of what the bar should show.
type View struct {
	Phase Phase
	// HandsFree adds the elapsed time and the stop and cancel buttons while
	// listening.
	HandsFree bool
	// Started is when the recording began.
	Started time.Time
	// Message is the text of a Notice.
	Message string
	// Problem marks a Notice as an error.
	Problem bool
	// CanRetry adds a Retry button to a Notice.
	CanRetry bool
}

// Action is a button the user clicked.
type Action string

// Actions of the bar's buttons.
const (
	ActionStop    Action = "stop"
	ActionCancel  Action = "cancel"
	ActionRetry   Action = "retry"
	ActionDismiss Action = "dismiss"
)

// How long phases that end by themselves stay visible.
const (
	doneTime   = 700 * time.Millisecond
	noticeTime = 3500 * time.Millisecond
	// retryTime is longer, so there's time to reach the button.
	retryTime = 8 * time.Second
)

// warnAfter is when the elapsed time turns amber, 30 seconds before the
// hands-free cap.
const warnAfter = 4*time.Minute + 30*time.Second
