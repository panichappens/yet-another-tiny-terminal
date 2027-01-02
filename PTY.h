#include <stdint.h>
#include <sys/types.h>
int tt_start(const char *dir, const char *tools, const char *testhome, int compact, const char *fetch, const char *task, int cols, int rows, int *fd);
void tt_size(int fd,int cols,int rows);
int tt_busy(int fd,pid_t pid);
int tt_interrupt(int fd);
int tt_has_jobs(pid_t pid);
int tt_directory(pid_t pid, char *out, int length);
int tt_shortcut(void (*action)(void));
void tt_unbind(void);
uint64_t tt_process_identity(pid_t pid, pid_t *parent);
int tt_children(pid_t shell, pid_t *children, int capacity);
int tt_job(pid_t shell, pid_t child, char *name, int size);
