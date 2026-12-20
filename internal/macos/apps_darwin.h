#include <stdbool.h>

typedef struct {
	int pid;
	char *bundleID; // NULL if the app has none
	char *name;
} App;

App *frontmostApp(void); // NULL if there's none
App *windowApps(int max, int *count);
bool activateApp(int pid);
void freeApps(App *a, int n);
