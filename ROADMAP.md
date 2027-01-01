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

Start with suggestions and sticky commands. Both should work in the current pane without adding permanent controls.

1. **History suggestions.** Type `npm run t` to see `est:unit` from the current project's history. Press → at the end of the line to accept or Esc to dismiss. Keep normal Tab completion and let people turn off suggestions when using zsh plugins.
2. **Sticky commands.** As a command scrolls out of view, keep it above its output. Remove the pinned line when the original returns without shifting the text. Keep it out of selections and copied output.
3. **Error navigation.** History can already filter failed commands. Add previous and next actions for individual errors within a block. Start with Python, TypeScript and Swift, which already have source links in 1.4.0.
4. **Command inspector.** Show the command, working directory, duration and exit code together. Copy the output or bring the command back to the prompt for editing.
5. **Snippets.** Turn a pinned command into a template such as `npm run {task}`. Preview the filled-in command before inserting it. Running it takes a separate press of Enter.

**Release check.** Two projects have different commands with the same prefix. The suggestion matches the current project. After running a test suite with long output, you can still see the command, jump to the second error, open the source line and recall the command for editing from the keyboard.

## 1.6.0 · SSH and remote projects

- **Connections.** Find named hosts from `~/.ssh/config` in the command palette. Show the selected host before connecting. Let the system SSH client handle authentication and host key verification.
- **Workspaces.** Associate a host with a workspace and open remote tabs on request. Restoring a layout should never initiate a connection on its own.
- **Host indicator.** Label remote panes with the host name. Add a visible text label in both themes for servers the user marks as production.
- **Port forwarding.** Show the local port, remote destination and tunnel status. Let the user close an individual tunnel from the list.

**Release check.** Open a local pane and two remote panes in one window. The production server remains identifiable with color turned off. Closing one tunnel leaves the other connections running.

## 1.7.0 · Personalization

- Remap shortcuts, flag conflicts and restore defaults.
- Choose status bar items and accent colors for Light and Dark.
- Preview line spacing and padding. Keep the prompt, guide, command and output aligned with the [design guide](DESIGN.md).
- Move appearance and keyboard settings to another Mac. Preview changes before import. Exclude history, output, saved commands, launch plans and SSH data from exports.

**Release check.** Import settings into a fresh installation and check both themes and shortcuts. Resetting appearance preserves open panes and running commands.

## 2.0.0 · Sessions and recovery

Today yatt restores folders and layout in fresh shells. Start with a prototype that handles three cases separately.

| Event | Expected behavior |
| --- | --- |
| You close the window and yatt stays open | In background mode, the process keeps running. Reopen the window to rejoin the same session. |
| The interface crashes and restarts | Reconnect to a surviving session. If the process has exited, show that clearly and offer a fresh shell. |
| You quit yatt completely | Warn about active jobs. On the next launch, restore the layout without replaying commands. |

Saving output to disk is a separate, opt-in feature. It needs a size limit, a retention period and a way to clear stored output. Compare memory use and idle CPU with 1.4.0 at 1, 10 and 50 open panes. Aim to reduce memory use in background tabs while keeping the same amount of scrollback.

**Prototype check.** Start a long-running task, close and reopen the window, then restart the interface. The task keeps the same PID and output appears once. Test process loss and a full app quit separately.

## Every release

- Check English and Russian, both themes and keyboard navigation.
- Keep history and suggestions local, without AI or telemetry.
- Test upgrading from the previous stable version, verify the Apple silicon installer and match versions across GitHub Releases, Sparkle and Homebrew.
- Update both roadmaps after shipping. Keep the detailed release history in the [changelog](CHANGELOG.md).
