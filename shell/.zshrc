if [[ $_tt_dot_type == *export* ]]; then
  export ZDOTDIR=$_tt_user_dir
elif [[ -n $_tt_dot_type ]]; then
  ZDOTDIR=$_tt_user_dir
else
  unset ZDOTDIR
fi
# macOS sets HISTFILE in /etc/zshrc before this file runs.
if [[ ${HISTFILE-} == "$_tt_boot_dir/.zsh_history" ]]; then
  HISTFILE="${ZDOTDIR:-$HOME}/.zsh_history"
fi
typeset -g _tt_fetch_tool="$_tt_boot_dir/../bin/yattfetch"
unset _tt_boot_dir _tt_dot_type _tt_user_dir
typeset -g _tt_rc_dir=${ZDOTDIR-$HOME}
if [[ -r ${ZDOTDIR-$HOME}/.zshrc ]]; then
  builtin source "${ZDOTDIR-$HOME}/.zshrc"
fi

# Report only the setup state. Ignore our private bin when looking for the
# external launcher, including the symlink installed by a Homebrew cask.
if [[ -o interactive && -t 1 ]]; then
  function {
    emulate -L zsh
    local dir tool=$_tt_fetch_tool:h/yatt result=setup
    [[ $_tt_rc_dir == "$HOME" ]] || result=custom
    for dir in "$path[@]"; do
      [[ $dir -ef ${tool:h} ]] && continue
      [[ ${dir%/} == "$HOME/.local/bin" ]] && result=path
      if [[ -x $dir/yatt && -f $dir/yatt ]]; then
        if [[ $dir/yatt -ef $tool ]]; then
          result=ready
        else
          result=conflict
        fi
        break
      fi
    done
    builtin printf '\033]7714;cli;%s\007' "$result"
  }
fi
unset _tt_rc_dir

if [[ $TINY_USER_PROMPT != 1 ]]; then
  # Stop Powerlevel10k from rebuilding the old prompt on each redraw.
  if (( $+functions[powerlevel10k_plugin_unload] )); then
    powerlevel10k_plugin_unload
  elif (( $+functions[prompt_powerlevel9k_teardown] )); then
    prompt_powerlevel9k_teardown
  fi
  setopt prompt_percent
  # A zero-width prompt keeps zle and the PTY at column zero. The web view
  # draws the arrow in the same gutter as the command's output guide.
  PROMPT=$'%{\e]7714;prompt\a%}'
  RPROMPT=''
fi
unset TINY_USER_PROMPT

# Report only boundaries, elapsed milliseconds and exit status to this PTY.
# Command text is never included in the OSC notifications.
if [[ -o interactive && -t 1 ]] && zmodload zsh/datetime; then
  autoload -Uz add-zsh-hook
  function _tiny_preexec() {
    typeset -gF 6 _tiny_start=$EPOCHREALTIME
    builtin printf '\033]7714;start\007'
  }
  function _tiny_precmd() {
    local rc=$?
    if (( ${+_tiny_start} )); then
      local -i ms=$(( (EPOCHREALTIME - _tiny_start) * 1000 + 0.5 ))
      unset _tiny_start
      builtin printf '\033]7714;end;%d;%d\007' "$rc" "$ms"
    fi
    return 0
  }
  add-zsh-hook preexec _tiny_preexec
  add-zsh-hook precmd _tiny_precmd
fi

# Only the bundled tool runs, once, before the first prompt. No input or history entry.
if [[ -o interactive && -t 1 && -x $_tt_fetch_tool ]]; then
  case ${_tt_fetch_mode-} in
    normal) "$_tt_fetch_tool" ;;
    mini) "$_tt_fetch_tool" --mini ;;
    full) "$_tt_fetch_tool" --full ;;
  esac
fi
unset _tt_fetch_tool _tt_fetch_mode

# Only a newly requested pane receives a task. Wait for login startup files
# and pass the validated words directly as arguments, without eval or PTY input.
if [[ -n $_tt_task && -o interactive && -t 1 ]]; then
  autoload -Uz add-zsh-hook
  function _tt_run_once() {
    emulate -L zsh
    add-zsh-hook -d precmd _tt_run_once
    local invocation=$_tt_task directory=$_tt_task_dir
    unset _tt_task _tt_task_dir
    builtin cd -q -- "$directory" || return 1
    local line=0
    if [[ $invocation == 'line:'* ]]; then
      line=1
      invocation=${invocation#line:}
    fi
    builtin printf '\033]7714;prompt\007%s\n' "$invocation"
    (( $+functions[_tiny_preexec] )) && _tiny_preexec
    {
      if (( line )); then
        # An explicitly reviewed scenario runs in a separate, non-interactive shell.
        command /bin/zsh -c "$invocation"
      else
        command "${(@s: :)invocation}"
      fi
    } always {
      # This hook runs inside precmd. Ctrl+C would otherwise skip the
      # command-end marker and leave the restarted block running in Peek.
      _tiny_precmd
    }
  }
  add-zsh-hook precmd _tt_run_once
else
  unset _tt_task _tt_task_dir
fi
