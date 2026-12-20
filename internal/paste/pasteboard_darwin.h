#include <stdbool.h>

long pbChangeCount(void);
char *pbText(void);
long pbSetText(const char *text, bool temporary);
int pbItemCount(void);
char *pbTypes(int item);
void *pbData(int item, const char *type, long max, long *size);
long pbRestore(const unsigned char *buf, long size);
