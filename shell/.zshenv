# ZDOTDIR is redirected only while zsh locates yatt's startup files.
# User files run at top level with their own HOME and ZDOTDIR.
typeset -g _tt_boot_dir=$ZDOTDIR
typeset -g _tt_fetch_mode=${YATT_NEW_TAB_FETCH-}
unset YATT_NEW_TAB_FETCH
if (( ${+TINY_ORIG_ZDOTDIR} )); then
  export ZDOTDIR=$TINY_ORIG_ZDOTDIR
else
  unset ZDOTDIR
fi
unset TINY_ORIG_ZDOTDIR
if [[ -r ${ZDOTDIR-$HOME}/.zshenv ]]; then
  builtin source "${ZDOTDIR-$HOME}/.zshenv"
fi
typeset -g _tt_dot_type=${(t)ZDOTDIR}
typeset -g _tt_user_dir=${ZDOTDIR-}
typeset -g +x ZDOTDIR=$_tt_boot_dir
