#!/bin/bash
set -eu
# The runner may disable colors or be inside tmux. Test a standalone yatt PTY.
unset NO_COLOR STY TMUX
cd "$(dirname "$0")"
QA=1 BUILD_DIR=check.noindex bash build.sh
clang -Wall '-DYATT_VERSION="test"' -c PTY.c -o check.noindex/job-test.o
swiftc -module-cache-path check.noindex/cache -import-objc-header PTY.h -framework Carbon \
  ProjectJobs.swift scripts/job-test/main.swift check.noindex/job-test.o -o check.noindex/job-test
tools="$PWD/bin"
cd check.noindex
dir=$(mktemp -d ./test.XXXXXXXX)
cd "$dir"
mkdir -p job-home
(cd job-home && ../../job-test "$tools")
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
cat > qa-home/lens.json <<'EOF'
{
  "service": "studio-api",
  "version": "2.8.1",
  "database": {
    "host": "postgres",
    "port": 5432,
    "ssl": true
  },
  "workers": 4,
  "debug": false
}
EOF
printf 'item\tqty\ncoffee\t3\ntea\t2\n' > qa-home/sample.tsv
cat > qa-home/orders.proto <<'EOF'
syntax = "proto3";
package shop;
service Orders {
  rpc GetOrder (Request) returns (Order);
}
message Order {
  int64 id = 1;
  string customer = 2;
  repeated Item items = 3;
}
message Item { string sku = 1; int32 quantity = 2; }
message Request { int64 id = 1; }
EOF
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
app="$PWD/../yatt.app/Contents"
mkdir -p peek-fixture/qa-home
cat > peek-fixture/qa-home/serve.py <<'EOF'
import socket
with socket.socket() as server:
    server.bind(("127.0.0.1", 0))
    server.listen()
    print("Serving HTTP on 127.0.0.1 port", server.getsockname()[1])
    input()
EOF
cat > peek-fixture/qa-home/.zshrc <<'EOF'
peek_flood() {
  local choice
  print start
  read -rs choice
  for i in {1..11000}; do print "build step $i"; done
  print FINAL_STEP
  read -rs choice
  print DONE_STEP
}
npm() {
  local choice
  if [[ "$2" = dev ]]; then
    print 'Local http://localhost:5173/'
    read -rs choice
    return 0
  fi
  print 'vite v6.1.0 · production'
  print 'transforming 428 / 630'
  read -rs choice
  print 'rendering chunks 91%'
  read -rs choice
  if [[ "$choice" = fail ]]; then
    print 'src/api/client.ts:42:9'
    print 'Unexpected token "}"'
    return 1
  fi
  print 'built in 18.2s'
}
EOF
(cd peek-fixture && PATH=/usr/bin:/bin:/usr/sbin:/sbin "$app/MacOS/yatt" --check)
test -s peek-fixture/peek-build.png
# Use a real Makefile and recording shims for optional package managers.
mkdir -p projects/qa-home/Studio/src projects/bin
cat > projects/qa-home/Studio/package.json <<'EOF'
{"scripts":{"build":"tsc --build","dev":"vite --host localhost","test:unit":"vitest run","bad;pwd":"skip"}}
EOF
printf 'lint:\n\t@echo MADE_42\n\t@echo make >> ran\nverify: lint\n' > projects/qa-home/Studio/Makefile
printf 'preview:\n    echo Preview\n' > projects/qa-home/Studio/justfile
for tool in npm just; do
  cat > "projects/bin/$tool" <<'EOF'
#!/bin/sh
if [ "$*" = "run dev" ]; then
  exec /usr/bin/python3 -u -c 'import socket,time; s=socket.socket(); s.bind(("127.0.0.1",0)); s.listen(); print("LOCAL_DEV",s.getsockname()[1]); time.sleep(45)'
fi
if [ "$*" = "run build" ]; then echo READY_42; exit 0; fi
echo "ARGS_$(basename "$0") $*"
echo "$(basename "$0")" >> ran
EOF
  chmod +x "projects/bin/$tool"
done
(cd projects && PATH="$PWD/bin:/usr/bin:/bin:/usr/sbin:/sbin" "$app/MacOS/yatt" --check)
test "$(cat projects/qa-home/Studio/ran)" = "$(printf 'npm\nmake\njust')"
# Exercise the cask link and Skip in separate first-launch profiles.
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
  [[ $(command -v yatt) == "$HOME/.local/bin/yatt" ]] && yatt --version &&
  yatt doctor | grep -F "[OK] External CLI $HOME/.local/bin/yatt"
'
PATH=/usr/bin:/bin:/usr/sbin:/sbin "$app/MacOS/yatt" --check
