#include <stdbool.h>

typedef struct {
	int pid;
	char *bundleID; // NULL if the app has none
	char *name;
	char *path; // NULL if the app has none
} App;

App *frontmostApp(void); // NULL if there's none
App *windowApps(int max, int *count);
void *appIcon(const char *path, int size, int *length); // a PNG file, or NULL
bool activateApp(int pid);
void freeApps(App *a, int n);
