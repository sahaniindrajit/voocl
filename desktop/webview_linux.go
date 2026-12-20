package desktop

/*
#cgo pkg-config: webkitgtk-6.0
#include <malloc.h>
#include <webkit/webkit.h>

static void configure(const char *icon) {
	gtk_window_set_default_icon_name(icon);
	// Otherwise WebKit keeps the process of a closed page for half an hour, in
	// case it's needed again.
	webkit_web_context_set_cache_model(webkit_web_context_get_default(), WEBKIT_CACHE_MODEL_DOCUMENT_VIEWER);
}

// The page belongs to a box in the window, and to the window's focus.
static void remove_page(void *window) {
	gtk_window_set_focus(GTK_WINDOW(window), NULL);
	GtkWidget *box = gtk_window_get_child(GTK_WINDOW(window));
	GtkWidget *page = box ? gtk_widget_get_last_child(box) : NULL;
	if (page) {
		gtk_box_remove(GTK_BOX(box), page);
	}
}
*/
import "C"

import (
	"runtime/debug"
	"unsafe"

	"github.com/wailsapp/wails/v3/pkg/application"
)

// configureWebView prepares WebKit for the next window.
func configureWebView() {
	icon := C.CString(appID)
	defer C.free(unsafe.Pointer(icon))
	application.InvokeSync(func() { C.configure(icon) })
}

// releaseWindow ends the page of a closed window. Wails keeps the window in
// memory, and the page would stay with it.
func releaseWindow(window unsafe.Pointer) {
	if window != nil {
		application.InvokeSync(func() { C.remove_page(window) })
	}
}

// freeMemory gives unused memory back to the system.
func freeMemory() error {
	debug.FreeOSMemory()
	C.malloc_trim(0)
	return endNetworkHelper()
}
