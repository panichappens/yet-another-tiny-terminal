if [[ $_tt_dot_type == *export* ]]; then
  export ZDOTDIR=$_tt_user_dir
elif [[ -n $_tt_dot_type ]]; then
  ZDOTDIR=$_tt_user_dir
else
  unset ZDOTDIR
fi
if [[ -r ${ZDOTDIR-$HOME}/.zprofile ]]; then
  builtin source "${ZDOTDIR-$HOME}/.zprofile"
fi
typeset -g _tt_dot_type=${(t)ZDOTDIR}
typeset -g _tt_user_dir=${ZDOTDIR-}
typeset -g +x ZDOTDIR=$_tt_boot_dir
