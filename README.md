<p align="center"><img src="Frost.svg" width="92" height="92" alt="yatt"></p>
<h1 align="center">yatt</h1>
<p align="center"><strong>Yet Another Tiny Terminal</strong> · macOS 14.2+ · Apple silicon (arm64)</p>
<p align="center">
  <a href="https://github.com/panichappens/yet-another-tiny-terminal/actions/workflows/ci.yml"><img alt="Build and release" src="https://github.com/panichappens/yet-another-tiny-terminal/actions/workflows/ci.yml/badge.svg?branch=main"></a>
</p>

**English** · [Русский](README-RU.md) · [Try the demo](https://panichappens.github.io/yet-another-tiny-terminal/#demo) · [Download for macOS](https://github.com/panichappens/yet-another-tiny-terminal/releases/latest) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

yatt is a macOS terminal for people who start with a single zsh tab and end up running three projects. Group live tabs into workspaces, search the output of a command you ran earlier, and keep a small floating terminal nearby.

![yatt in Dark mode showing the full yattfetch system summary](docs/images/overview.png)

## Install

Choose Homebrew or the DMG. If yatt is already installed, use its built-in updater to avoid a second copy.

### Homebrew

```sh
brew install --cask panichappens/tap/yatt
```

The [yatt tap](https://github.com/panichappens/homebrew-tap) installs the same arm64 DMG as GitHub Releases. The first-launch warning below applies to both installation methods.

### DMG

1. Download the **arm64** `.dmg` and its matching `.sha256` file from [Releases](https://github.com/panichappens/yet-another-tiny-terminal/releases/latest).
2. Verify the download in the folder containing both files. For version 1.5.0, run `shasum -a 256 -c yatt-1.5.0-arm64.dmg.sha256`. Continue only if it reports `OK`.
3. Open the image, drag **yatt** into **Applications**, eject the image and launch yatt.

> [!IMPORTANT]
> The app is ad hoc signed. It has no Developer ID signature or Apple notarization. macOS may block the first launch. A checksum checks the download against the published file. For more information, see [Apple’s guide to opening apps safely](https://support.apple.com/en-us/102445). You can also [build locally](#build-locally).

### Updates

**Coming from 1.0.0?** Finish your commands, quit yatt and replace it once using the DMG. Starting with 1.1.0, yatt checks GitHub Releases daily while running. Open **yatt → Check for Updates…** to check manually. You can turn off daily checks in **Settings → Behavior**.

When updating from 1.1 or 1.2, choose **Install on Quit** and reopen the app after quitting. Starting with 1.3, **Update and Restart** reopens yatt automatically after verification. If commands are running, yatt asks before stopping them. Cancel the restart or choose **On Quit** to install at normal exit. **Later** skips this download.

[Sparkle](https://sparkle-project.org/) verifies both the update feed and the downloaded image. Checks contact GitHub with the app version and standard network metadata. Shell history, commands and workspace contents stay on your Mac.

## Try it in a minute

Start typing to dismiss the welcome screen. Run these commands one at a time.

```sh
yattfetch --mini
printf 'build-%d\n' 42
sleep 2
false
```

Open another tab with **⌘T**, press **⌘⇧F**, and search for `build-42`. The match comes from the output. Press Return to jump to the original tab and command. The **Errors** filter finds `false`, which deliberately exits with status 1. A minimum duration of one second finds `sleep 2`.

![Command history showing matches in multiple panes and a preview of the selected output](docs/images/history-en.png)

### Command blocks

- Click the arrow beside a command to fold its output. Esc or typing brings the full transcript back.
- Hover over a block to copy just its output. Choose **Line** or **Section** in **Settings → Appearance → Command blocks**.
- Star a single-line command in History to name it and use it across workspaces. With the yatt prompt, Return inserts it into an empty command line. Review it and press Return again to run it.

### Lens

When a command finishes, Lens opens recognized output inside its command block. Try it with a local example.

```sh
printf '%s\n' '{"database":{"host":"localhost","port":5432}}'
```

Select **port** to copy its path or value. Use the line button to select the original text. Expand Lens for a larger view, then press Esc to return to the block. The original command never runs again.

Lens supports JSON, simple YAML mappings and sequences, CSV and TSV tables, Docker container and image listings, Git diffs and logs, HTTP responses with headers, JSONL logs and text Protobuf schemas and messages. Lens reads the terminal buffer locally. It does not resolve imports or contact services. Ambiguous or oversized output stays in text.

Turn off **Settings → Lens & Peek → Open in Lens by default** to open future results as text. Use **Lens** on an individual command to inspect it manually.

### Peek

Drag the prompt arrow or **Peek** outside the terminal to keep the last few lines of a command above other apps. Click **Peek** to put it in a stack at the top right. If the command has scrolled out of view, click its elapsed time in the status bar or choose **Open in Peek** in the command palette.

- Use the chevron to collapse or expand a window. A successful command collapses to one line. An error expands the window and shows the exit code.
- Peek uses progress and local server addresses printed by the command. A recognized server can stay in a compact window with its port.
- Click the command in Peek to return to its pane. Closing Peek leaves the process running. Clearing the terminal or closing the source pane removes its windows.

Two independent options under **Settings → Lens & Peek** are on by default.

- **Auto Peek** offers to open the command from the elapsed time button in the status bar after 10 seconds.
- **Peek on Background** shows the active pane’s running command when you switch apps or minimize yatt. The temporary window disappears when you return. Windows opened by hand stay visible. Closing a window with the × button dismisses automatic offers for that command.

Use **…** to stop a command or restart it in a new tab. After confirmation, Peek sends ⌃C to the original pane. This also works for zsh loops such as a `for` loop that calls `sleep` on each iteration. Peek waits up to five seconds for the original command to finish before restarting. If it keeps running, Peek cancels the restart.

For local servers, **Open in browser** checks that the port belongs to a process in the same pane.

Peek mirrors the existing terminal buffer. Output in these windows is visible over other apps, including during screen sharing. Full-screen terminal programs are excluded.

### Workspaces and panes

Select tabs with ⌘ or ⇧, right-click and choose **Create Workspace from Selection**. The tabs keep their shells, working folders and running processes. Press **⌘⇧N** to start a new workspace from scratch.

![Workspace editor with a live server icon preview and color choices](docs/images/workspace-en.png)

Open a project folder with **⌘O** and split the tab with **⌘D**. Run a server in one pane and keep the other free for Git or tests. Drag the divider to resize both panes. Double-click it to make them equal.

![Light mode with a Studio workspace and two live zsh panes](docs/images/panes-en.png)

Save a layout in **… → Tab Templates**. Applying it adds fresh tabs alongside your current ones. Each workspace can override the prompt, command block style and startup summary.

### Project scripts and recent projects

Press **⌘⌥R** to search the nearest project folder for scripts from `package.json`, simple Makefile targets and justfile recipes without parameters. The picker reads files without running them. It shows up to 256 entries per file and skips files larger than 1 MiB. The package manager comes from `packageManager`, a lockfile or the npm fallback.

![Project scripts with a command preview and two launch options](docs/images/scripts-en.png)

Check the command and its source. The preview can be partial. Run tasks only in projects you trust. **Return** starts the task in a new tab and **⇧Return** opens a split. **⌘Return** zooms the focused pane and restores the previous layout on a second press.

Use **⌘⌥O** to reopen a project or return to an existing pane. The last 12 folders you opened are kept locally. Remove individual entries or clear the list at any time.

### Project processes and launch plans

Press **⌘⌥J** to see tasks in the current workspace. Search by command, folder, PID or port. Click a row to return to its output. The list includes running jobs and the last recognized command from each idle pane. Refresh to check for new ports.

Stop asks for confirmation and sends SIGTERM to the task’s process group after checking the shell, owner and start time again. Restart shows the command and folder for review, waits for the old task to stop and opens a new tab to preserve earlier output. If the original command is unavailable, enter it manually. Shell built-ins without their own process group can be interrupted from the pane.

![Project processes with a local port and links to output](docs/images/jobs-en.png)

Press **⌘⌥L** to save a launch plan for the current workspace. For example, start `npm run dev` in a new tab, put `npm run test:unit` on its right and open `docker compose up` in another tab. Assign each step a folder. Review all commands before choosing **Run**.

![Review two launch steps and their folders](docs/images/plans-en.png)

A plan starts up to eight independent commands in new sessions. Each runs with `/bin/zsh -c` and inherits the shell environment. Steps launch without waiting for earlier tasks to become ready. Use only trusted commands and projects. Restoring a layout never runs a plan.

In **History** (⌘⇧F), use the pin icon to name a command for just this workspace. Find it under **Workspace** or by name in **⌘⇧P**. With the yatt prompt, selecting a pin inserts the command into an empty prompt for review. Stars still work across workspaces.

### Files, Git and system information

- **Smart links.** ⌘-click a location such as `src/app.ts(18,4)`, `main.swift:9:3` or `File "app.py", line 7`. Links such as `localhost:3000/api`, `www.example.org` and HTTP(S) URLs open in the browser after confirmation.
- **Files.** Click the folder in the status bar or press ⌘⇧O. Space previews a file with Quick Look. ⌘-click a printed path such as `README.md:4` to open that line in a supported editor or the built-in preview.
- **Git.** Click the branch to inspect staged and unstaged changes, local branches, commits and stashes. Switching branches requires confirmation. Ahead and behind counts use local tracking data. Run `git fetch` in your shell to refresh them. Projects with external Git filters may need the command line.
- **yattfetch.** Use `yattfetch` for a summary, `--mini` for one line or `--full` for system and terminal versions. Redirecting output produces plain text. Automatic display in new tabs is optional.

### CLI and Finder

Inside yatt, try these commands in a project folder. Finder also offers **Open in yatt** and **Create yatt Workspace** under **Services** for a selected folder. The latter opens a form before saving anything.

```sh
yatt .                     # Reuse a matching workspace or pane
yatt --tab ~/Downloads     # Always create a tab
yatt --split .             # Add a pane on the right
yatt --workspace Backend   # Switch by name
yatt --float               # Show the floating window
yatt --ports               # List local TCP listeners
yatt doctor                # Check the app, zsh and the CLI without opening a window
yatt ./doctor              # Open a folder named doctor
yatt --version
yatt --help
```

**In other terminals** the Homebrew cask links `yatt` automatically. With the DMG, click **Set Up** on [first launch](docs/images/cli-en.png), or choose **Settings → Terminal → yatt command → Set Up** later. **Skip** and typing in the terminal both leave your files untouched.

Setup links `~/.local/bin/yatt` to the app. If zsh needs that directory in `PATH`, yatt appends a guarded entry to `~/.zshrc`. It keeps existing commands in their original order and never replaces an existing file. Open a new zsh tab in another terminal and try `yatt .`. For names starting with a dash, use `yatt -- ./-project`.

If you manage dotfiles through symlinks or a custom `ZDOTDIR`, add the app’s `Contents/Resources/bin` directory to your shell’s PATH manually.

### Local Ports

Click the plug in the status bar or search for **Local Ports** in ⌘⇧P. Opening the panel or clicking refresh lists your listening TCP ports on this Mac. The count in the status bar is a recent snapshot. Filter by port, folder, process or PID. Expand a row to see the address, PID, uptime and available working directory. Copy an address, open a local web server or jump to its pane. ⌘-click a printed `localhost:3000` to open it.

When a failed command reports a recognized port conflict, click the port number in the command block to filter the list. Only processes traced to a live yatt shell can be stopped. After you confirm, yatt checks the listener again and requests a graceful stop. Other processes are read-only.

### Git Worktrees

Click the branch in the status bar and choose **Worktrees → New worktree…**. Select an unused local branch, or name a new branch and choose its base. Review the proposed folder outside the repository. You can copy the layout of project tabs into fresh shells without replaying commands.

Select a worktree to return to its workspace. To remove a linked checkout, close its tabs, switch to another checkout and confirm the exact path in **Worktrees**. The branch stays in Git. yatt blocks removal for a locked, detached or primary checkout and when changes, untracked or ignored files are present.

![Git Worktrees and a separate workspace for a feature branch](docs/images/worktrees.png)

## Shortcuts

| Shortcut | Action |
| --- | --- |
| ⌘⇧P | Search commands, tabs, workspaces and settings |
| ⌘T / ⌘⇧T | Open a tab / reopen a closed tab |
| ⌘D / ⌘⇧D | Split side by side / top and bottom |
| ⌘⌥R / ⌘⌥O | Project scripts / recent projects |
| ⌘⌥J / ⌘⌥L | Project processes / launch plans |
| ⌘Return | Zoom or restore a pane |
| ⌘[ / ⌘] | Focus the previous / next pane |
| ⌘B / ⌘⇧M | Toggle the sidebar / move selected tabs |
| ⌘⌥P / ⌘⌥← | Show recent workspaces / return to the previous one |
| ⌘F / ⌘⇧F | Search the current pane / search workspace history |
| ⌘↑ / ⌘↓ | Jump between command blocks |
| ⌘⌥Return / ⌘⇧Return | Toggle floating mode / Zen mode |
| ⌥Space | Show or hide yatt while it is running, if enabled |
| ⌘, | Open Settings |

Press **⌘,** and use the sidebar search to find a setting. Press **Enter** to jump to the first match or **Esc** to clear the search. Choose **English** or **Русский** in **Settings → Interface → Language**. Dark, Light and System appearance apply immediately. To use your own zsh prompt, enable **My zsh theme** under **Terminal** and open a new tab.

## Sessions and privacy

yatt uses the system zsh, a native PTY and a local WebKit view. Only the optional CLI setup can edit your zsh startup file. The app has no telemetry.

Settings, layouts, templates, favorites, pins and launch plans live in `~/Library/Application Support/Tiny Terminal/layout.json`. **Favorites, pins and launch plans are stored in plain text.** Keep passwords and tokens out of them. History searches up to 500 completed blocks per open pane within the available scrollback. zsh manages its own history separately.

Quitting ends terminal processes. Reopening restores the layout and directories with fresh shells. Scrollback is session-only and previous commands are never replayed.

## Build locally

Use a Mac with Apple silicon, Xcode Command Line Tools and Git 2.30 or later for this [SHA-256 repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories#about-sha-256-repositories). The repository includes [xterm.js and its add-ons](vendor/) with their license files. The first build fetches a pinned Sparkle release and verifies its SHA-256. Building requires no npm install.

```sh
git clone https://github.com/panichappens/yet-another-tiny-terminal.git
cd yet-another-tiny-terminal
bash build.sh
open release.noindex/yatt.app
```

Run `bash scripts/check.sh` for static checks, `bash test.sh` for two isolated launches in a logged-in macOS desktop session, and `bash scripts/package.sh` for an arm64 disk image and checksum under `dist/`. See [Contributing](CONTRIBUTING.md) for tooling, branch names and release steps.

## License

yatt is available under the [MIT License](LICENSE). You can use, modify and distribute it, including in commercial products. Keep the copyright and permission notices in copies or substantial portions of the software.

xterm.js, its add-ons and Sparkle retain their own licenses. The app includes their notices in `yatt.app/Contents/Resources/vendor/`.
