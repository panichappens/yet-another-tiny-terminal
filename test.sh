#!/bin/bash
set -eu
# The runner may disable colors or be inside tmux. Test a standalone yatt PTY.
unset NO_COLOR STY TMUX
cd "$(dirname "$0")"
QA=1 BUILD_DIR=check.noindex bash build.sh
cd check.noindex
dir=$(mktemp -d ./test.XXXXXXXX)
cd "$dir"
mkdir -p qa-home/app "qa-home/test folder"
fixture_git() {
  HOME="$PWD/qa-home" GIT_CONFIG_NOSYSTEM=1 git -C qa-home/app -c user.name=QA -c user.email=qa@example.invalid "$@"
}
fixture_git init -q -b test-main
fixture_git commit -q --allow-empty -m base
fixture_git branch preview
echo '.env' >> qa-home/app/.git/info/exclude
printf '%s\n' 'draft change' > qa-home/app/draft.txt
fixture_git add draft.txt
fixture_git stash push -q -m 'Draft UI'
fixture_git switch -q -c upstream
printf '%s\n' 'print("incoming")' > qa-home/app/main.swift
fixture_git add main.swift
fixture_git commit -q -m incoming
fixture_git switch -q test-main
fixture_git commit -q --allow-empty -m outgoing
fixture_git branch --set-upstream-to=upstream test-main >/dev/null
printf '%s\n' '# yatt' > qa-home/app/README.md
fixture_git add README.md
touch qa-home/app/main.swift
echo 'TT_ORDER=env' > qa-home/.zshenv
echo 'TT_ORDER+=:profile' > qa-home/.zprofile
cat > qa-home/.zshrc <<'EOF'
TT_ORDER+=:rc
if [[ -n ${TT_QA_AUTOSUGGESTIONS:-} ]]; then
  source "$TT_QA_AUTOSUGGESTIONS"
fi
serve_demo() {
  /usr/bin/python3 -u -c 'import socket,time; s=socket.socket(); s.bind(("127.0.0.1",0)); s.listen(); print("BOUND",s.getsockname()[1]); time.sleep(60)'
}
port_error() { print "Error: port $1 is already in use"; return 1; }
alias tt_alias='print -r -- "$TT_ORDER autosuggest=$+functions[_zsh_autosuggest_start]"'
PROMPT='TestTheme> '
RPROMPT='THEME_RIGHT'
EOF
echo 'TT_ORDER+=:login' > qa-home/.zlogin
# Exercise the cask link and Skip in separate first-launch profiles.
app="$PWD/../yatt.app/Contents"
mkdir -p cli-skip/qa-home cli-brew/qa-home cli-brew/bin
ln -s "$app/Resources/bin/yatt" cli-brew/bin/yatt
(cd cli-brew && PATH="$PWD/bin:/usr/bin:/bin:/usr/sbin:/sbin" "$app/MacOS/yatt" --check)
(cd cli-skip && PATH=/usr/bin:/bin:/usr/sbin:/sbin "$app/MacOS/yatt" --check)
for fixture in cli-brew cli-skip; do
  test ! -e "$fixture/qa-home/.zshrc"
  test ! -e "$fixture/qa-home/.local"
done
PATH=/usr/bin:/bin:/usr/sbin:/sbin "$app/MacOS/yatt" --check
test -s workspace-light.png
env -i HOME="$PWD/qa-home" PATH=/usr/bin:/bin:/usr/sbin:/sbin HISTFILE=/dev/null /bin/zsh -ic '
  [[ $(command -v yatt) == "$HOME/.local/bin/yatt" ]] && yatt --version
'
PATH=/usr/bin:/bin:/usr/sbin:/sbin "$app/MacOS/yatt" --check
