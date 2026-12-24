package activeapp

// App is a program with a window.
type App struct {
	// ID names the program on this system, such as "slack.exe". It's lower
	// case.
	ID string
	// Name is its name for the user, such as "Slack".
	Name string
	// IconAt is where Icon finds its icon: the program on Windows, the app on
	// macOS, and the icon's name on Linux.
	IconAt string
}
