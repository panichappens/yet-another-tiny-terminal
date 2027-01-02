#include "PTY.h"
#include <Carbon/Carbon.h>
#include <fcntl.h>
#include <util.h>
#include <libproc.h>
#include <crt_externs.h>
#include <signal.h>
#include <termios.h>
#include <errno.h>
#include <stdlib.h>
#include <unistd.h>
#include <string.h>
#include <stdio.h>
#include <sys/ioctl.h>
#include <sys/proc.h>
#include <sys/wait.h>

static int overridden(const char *v, int test) {
  const char *keys[] = {"TERM=", "TERM_PROGRAM=", "TERM_PROGRAM_VERSION=", "COLORTERM=", "TINY_TERMINAL_MARK=",
    "YATT_NEW_TAB_FETCH=", "YATT_PROJECT_COMMAND=", "PATH=", "PWD=", "OLDPWD=", "SHLVL=", "LC_TERMINAL=", "LC_TERMINAL_VERSION=", "TERM_SESSION_ID=",
    "XPC_SERVICE_NAME=", "XPC_FLAGS=", "__CFBundleIdentifier=", "CFFIXED_USER_HOME=", NULL};
  for (size_t i=0;keys[i];i++) if (!strncmp(v,keys[i],strlen(keys[i]))) return 1;
  if(!strncmp(v,"ZDOTDIR=",8)||!strncmp(v,"TINY_USER_PROMPT=",17))return 1;
  if(!strncmp(v,"TINY_ORIG_ZDOTDIR=",18))return 1;
  if(test && (!strncmp(v,"HOME=",5)||!strncmp(v,"HISTFILE=",9)))return 1;
  return 0;
}
int tt_start(const char *dir, const char *tools, const char *testhome, int compact, const char *fetch, const char *task, int cols, int rows, int *fd) {
  const int test=testhome[0]!=0;
  char *args[]={"-zsh","-i",NULL};
  char **orig=*_NSGetEnviron();
  size_t len=0,n=0;
  while(orig[len])len++;
  char **env=calloc(len+20,sizeof(char*));
  if(!env)return -1;
  for(size_t i=0;i<len;i++)if(!overridden(orig[i],test))env[n++]=orig[i];
  env[n++]="TERM=xterm-256color";env[n++]="TERM_PROGRAM=yatt";
  env[n++]="TERM_PROGRAM_VERSION=" YATT_VERSION;env[n++]="COLORTERM=truecolor";
  if(!strcmp(fetch,"normal"))env[n++]="YATT_NEW_TAB_FETCH=normal";
  else if(!strcmp(fetch,"mini"))env[n++]="YATT_NEW_TAB_FETCH=mini";
  else if(!strcmp(fetch,"full"))env[n++]="YATT_NEW_TAB_FETCH=full";
  env[n++]=compact?"TINY_USER_PROMPT=0":"TINY_USER_PROMPT=1";
  env[n++]="TINY_TERMINAL_MARK=2"; // Horizon icons and meters
  if(!getenv("LANG"))env[n++]="LANG=en_US.UTF-8";
  char *qaHost=NULL,*path=NULL,*home=NULL,*zdot=NULL,*original=NULL,*pwd=NULL;
  asprintf(&path,"PATH=%s:%s",tools,getenv("PATH")?getenv("PATH"):"/usr/bin:/bin:/usr/sbin:/sbin");
  asprintf(&pwd,"PWD=%s",dir);
  env[n++]=path;env[n++]=pwd;
  char *project=NULL;
  if(task[0]){
    if(asprintf(&project,"YATT_PROJECT_COMMAND=%s",task)<0){
      free(path);free(pwd);free(env);return -1;
    }
    env[n++]=project;
  }
  if(test){
    asprintf(&qaHost,"YATT_TEST_HOST=%d",getpid());env[n++]=qaHost;
    asprintf(&home,"HOME=%s",testhome);
    env[n++]=home;env[n++]="HISTFILE=/dev/null";
  }
  {
    asprintf(&zdot,"ZDOTDIR=%s/../shell",tools);
    env[n++]=zdot;
    if(!test && getenv("ZDOTDIR")){
      asprintf(&original,"TINY_ORIG_ZDOTDIR=%s",getenv("ZDOTDIR"));
      env[n++]=original;
    }
  }
  struct winsize sz={.ws_col=cols,.ws_row=rows};
  pid_t pid=forkpty(fd,NULL,NULL,&sz);
  if(pid==0){
    // After fork use only async-signal-safe primitives until exec.
    sigset_t clear;sigemptyset(&clear);sigprocmask(SIG_SETMASK,&clear,NULL);
    signal(SIGPIPE,SIG_DFL);signal(SIGCHLD,SIG_DFL);signal(SIGINT,SIG_DFL);
    signal(SIGQUIT,SIG_DFL);signal(SIGHUP,SIG_DFL);signal(SIGTSTP,SIG_DFL);
    if(chdir(dir)==0)execve("/bin/zsh",args,env);
    const char msg[]="yatt: cannot start zsh in this directory\r\n";
    write(2,msg,sizeof(msg)-1);_exit(127);
  }
  int err=errno;
  free(project);free(qaHost);free(path);free(home);free(zdot);free(original);free(pwd);free(env);
  if(pid>0){
    fcntl(*fd,F_SETFD,FD_CLOEXEC);
    fcntl(*fd,F_SETFL,fcntl(*fd,F_GETFL)|O_NONBLOCK);
  }
  errno=err;return pid;
}
void tt_size(int fd,int cols,int rows){
  struct winsize sz={.ws_col=cols,.ws_row=rows};
  ioctl(fd,TIOCSWINSZ,&sz);
}
int tt_busy(int fd,pid_t pid){
  int fg=tcgetpgrp(fd);return fg>0&&fg!=pid?fg:0;
}
// Use the terminal's interrupt character so zsh also breaks out of a loop
// when the foreground child changes. Never inject text into a raw-mode app.
int tt_interrupt(int fd){
  struct termios mode;
  if(fd<0||tcgetattr(fd,&mode)!=0||!(mode.c_lflag&ISIG)||
     mode.c_cc[VINTR]==_POSIX_VDISABLE||tcgetpgrp(fd)<=0)return 0;
  return write(fd,&mode.c_cc[VINTR],1)==1;
}
// Checked only when closing. A shell can own a background or suspended job
// even while it has control of the foreground process group.
int tt_has_jobs(pid_t pid){
  pid_t children[128]={0};
  int count=proc_listchildpids(pid,children,sizeof(children));
  for(int i=0;i<count&&i<128;i++){
    struct proc_bsdinfo info={0};
    if(proc_pidinfo(children[i],PROC_PIDTBSDINFO,0,&info,sizeof(info))==sizeof(info)
        &&info.pbi_ppid==(uint32_t)pid&&info.pbi_status!=SZOMB)return 1;
  }
  return 0;
}
int tt_directory(pid_t pid,char *out,int length){
  struct proc_vnodepathinfo p={0};
  if(proc_pidinfo(pid,PROC_PIDVNODEPATHINFO,0,&p,sizeof(p))!=sizeof(p))return 0;
  strlcpy(out,p.pvi_cdir.vip_path,length);return out[0]=='/';
}
static EventHotKeyRef key=NULL;
static EventHandlerRef handler=NULL;
static void (*callback)(void);
static OSStatus hot(EventHandlerCallRef handler,EventRef e,void *data){
  (void)handler;(void)data;
  EventHotKeyID k;
  if(GetEventParameter(e,kEventParamDirectObject,typeEventHotKeyID,NULL,sizeof(k),NULL,&k)!=noErr||k.signature!='TnTT')return eventNotHandledErr;
  if(callback)callback();return noErr;
}
void tt_unbind(void){
  if(key){UnregisterEventHotKey(key);key=NULL;}
  if(handler){RemoveEventHandler(handler);handler=NULL;}
  callback=NULL;
}
int tt_shortcut(void (*action)(void)){
  tt_unbind();callback=action;
  EventTypeSpec spec={kEventClassKeyboard,kEventHotKeyPressed};
  EventHotKeyID id={'TnTT',1};
  if(InstallEventHandler(GetApplicationEventTarget(),hot,1,&spec,NULL,&handler)!=noErr)return 0;
  if(RegisterEventHotKey(kVK_Space,optionKey,id,GetApplicationEventTarget(),0,&key)!=noErr){tt_unbind();return 0;}
  return 1;
}

// A listener can disappear and its PID can be reused while a panel is open.
uint64_t tt_process_identity(pid_t pid,pid_t *parent){
  struct proc_bsdinfo info={0};
  if(pid<=1||proc_pidinfo(pid,PROC_PIDTBSDINFO,0,&info,sizeof(info))!=sizeof(info)
     ||info.pbi_uid!=getuid()||info.pbi_ruid!=getuid()||info.pbi_status==SZOMB)return 0;
  *parent=(pid_t)info.pbi_ppid;
  return info.pbi_start_tvsec*1000000ULL+info.pbi_start_tvusec;
}

// Only return immediate children. A shell pipeline can have several children
// in the same process group. Never target a shell's own process group.
int tt_children(pid_t shell, pid_t *children, int capacity){
  int count=proc_listchildpids(shell,children,capacity*(int)sizeof(pid_t));
  return count<0?0:(count>capacity?capacity:count);
}
int tt_job(pid_t shell, pid_t child, char *name, int size){
  if(child<=1||shell<=1||child==shell)return 0;
  struct proc_bsdinfo info={0};
  if(proc_pidinfo(child,PROC_PIDTBSDINFO,0,&info,sizeof(info))!=sizeof(info)
     ||info.pbi_uid!=getuid()||info.pbi_ruid!=getuid()
     ||info.pbi_ppid!=(uint32_t)shell||info.pbi_status==SZOMB
     ||info.pbi_pgid<=1||info.pbi_pgid==(uint32_t)shell
     ||getsid(child)!=shell)return 0;
  strlcpy(name,info.pbi_name[0]?info.pbi_name:info.pbi_comm,size);
  return (int)info.pbi_pgid;
}
