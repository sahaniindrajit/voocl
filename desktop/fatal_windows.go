package desktop

import "golang.org/x/sys/windows"

// ShowFatal tells the user that Voocl couldn't start (MessageBox). There's no
// window or console to show it in.
func ShowFatal(err error) {
	text, textErr := windows.UTF16PtrFromString("Voocl couldn't start.\n\n" + err.Error())
	title, titleErr := windows.UTF16PtrFromString(appName)
	if textErr != nil || titleErr != nil {
		return
	}
	// There's nothing left to do if this fails as well.
	_, _ = windows.MessageBox(0, text, title, windows.MB_ICONERROR|windows.MB_SETFOREGROUND)
}
