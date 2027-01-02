# yatt roadmap

**English** · [Русский](ROADMAP-RU.md) · [Guide](README.md) · [Changelog](CHANGELOG.md)

Our next goal is to make it quicker to go from typing a command to fixing a failure. Versions after 1.4.0 show the proposed order of work. Scope and timing may change.

| Version | Status | What you'll be able to do |
| --- | --- | --- |
| 1.4.0 | Released | Manage project processes, run launch plans, pin commands and open files from terminal output |
| 1.5.0 | Next | Complete a command from project history and find a failure in long output |
| 1.6.0 | Planned | Open an SSH connection in a workspace and see which server you're working on |
| 1.7.0 | Planned | Customize shortcuts and appearance, then take your settings to another Mac |
| 2.0.0 | Research | Return to a running session after closing the window |

## 1.5.0 · Commands and output

Follow a command while working in another app and inspect its output in the original pane.

1. **Suggestions from project history.** Type `npm run t` to see `est:unit` from the current project's history. Press → at the end of the line to accept or Esc to dismiss. Keep normal Tab completion and let people turn off suggestions when using zsh plugins.
2. **Sticky commands while scrolling.** As a command scrolls out of view, keep it above its output. Remove the pinned line when the original returns without shifting the text. Keep it out of selections and copied output.
3. **Navigation between errors in output.** History can already filter failed commands. Add previous and next actions for individual errors within a block. Start with Python, TypeScript and Swift, which already have source links in 1.4.0.
4. **Command inspector with folder and exit code.** Show the command, working directory, duration and exit code together. Copy the output or bring the command back to the prompt for editing.
5. **Snippets with parameters.** Turn a pinned command into a template such as `npm run {task}`. Preview the filled-in command before inserting it. Running it takes a separate press of Enter.
6. **Lens for structured output.** Inspect recognized output inline or expand it to the whole window and jump to a source line. Allow automatic opening to be turned off.
7. **Detachable Peek windows.** Follow live output above other apps, manually or when switching apps. Use the window menu to stop a process, restart a command or open a local server.
8. **Searchable settings.** Jump directly to a control from search. Configure Lens and Peek in their own section and preview font and cursor changes as you make them.

**Release check.** Two projects have different commands with the same prefix. The suggestion matches the current project. After running a test suite with long output, you can still see the command, jump to the second error, open the source line and recall the command for editing from the keyboard.

## 1.6.0 · SSH and remote projects

- **Host picker for SSH config entries.** Find named hosts from `~/.ssh/config` in the command palette. Show the selected host before connecting. Let the system SSH client handle authentication and host key verification.
- **Remote hosts for workspaces.** Associate a host with a workspace and open remote tabs on request. Restoring a layout should never initiate a connection on its own.
- **Labels for production servers.** Label remote panes with the host name. Add a visible text label in both themes for servers the user marks as production.
- **Port forwarding.** Show the local port, remote destination and tunnel status. Let the user close an individual tunnel from the list.

**Release check.** Open a local pane and two remote panes in one window. The production server remains identifiable with color turned off. Closing one tunnel leaves the other connections running.

## 1.7.0 · Personalization

- **Custom keyboard shortcuts.** Remap shortcuts, flag conflicts and restore defaults.
- **Status bar and accent colors.** Choose visible items and adjust colors for Light and Dark.
- **Line spacing and padding.** Preview changes as you make them. Keep the prompt, guide, command and output aligned with the [design guide](DESIGN.md).
- **Settings transfer between Macs.** Export appearance and keyboard settings. Preview changes before import. Exclude history, output, saved commands, launch plans and SSH data from exports.

**Release check.** Import settings into a fresh installation and check both themes and shortcuts. Resetting appearance preserves open panes and running commands.

## 2.0.0 · Sessions and recovery

Today yatt restores folders and layout in fresh shells. The 2.0 prototype will explore how to keep sessions alive and limit resource use.

- **Background jobs with the window closed.** While yatt stays open, the process keeps running. Reopen the window to rejoin the same session.
- **Reconnection after an interface crash.** Reconnect to a surviving session. If the process has exited, show that clearly and offer a fresh shell.
- **Layout restore without command replay.** Warn about active jobs on a full quit. Restore the layout on the next launch.
- **Opt-in output history.** Saving output to disk is off by default. It needs a size limit, a retention period and a way to clear stored output.
- **Lower memory use in background tabs.** Compare memory use and idle CPU with 1.4.0 at 1, 10 and 50 open panes while keeping the same amount of scrollback.

**Prototype check.** Start a long-running task, close and reopen the window, then restart the interface. The task keeps the same PID and output appears once. Test process loss and a full app quit separately.

## Every release

- Check English and Russian, both themes and keyboard navigation.
- Keep history and suggestions local, without AI or telemetry.
- Test upgrading from the previous stable version, verify the Apple silicon installer and match versions across GitHub Releases, Sparkle and Homebrew.
- Update both roadmaps after shipping. Keep the detailed release history in the [changelog](CHANGELOG.md).
