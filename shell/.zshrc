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
if [[ -r ${ZDOTDIR-$HOME}/.zshrc ]]; then
  builtin source "${ZDOTDIR-$HOME}/.zshrc"
fi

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
