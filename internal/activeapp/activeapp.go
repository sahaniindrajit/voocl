package activeapp

// App is a program with a window.
type App struct {
	// ID names the program on this system, such as "slack.exe". It's lower
	// case.
	ID string
	// Name is its name for the user, such as "Slack".
	Name string
}
