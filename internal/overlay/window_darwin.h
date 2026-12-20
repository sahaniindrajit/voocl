#include <stdbool.h>
#include <stdint.h>

typedef struct {
	double x, y, width, height; // the visible part of the screen, in points from the bottom left
	double scale;               // pixels per point
} Screen;

// For tests.
typedef struct {
	double x, y, width, height;
	bool visible, key, clickThrough, appActive;
	double screenHeight; // of the main screen, to turn places upside down
} BarState;

void *barCreate(uintptr_t handle, double seconds); // NULL if the main thread didn't answer in time
bool barDestroy(void *panel, double seconds);       // false if the main thread didn't answer in time
Screen barScreen(double seconds);                   // width 0 if there's none
void barShow(void *panel, const void *pixels, int width, int height, double x, double y, double scale);
void barHide(void *panel);
void barClickable(void *panel, bool clickable);
void barPointer(double *x, double *y);

// For tests.
void *barFind(void);
BarState barState(void *panel);
void runAppKit(void);
