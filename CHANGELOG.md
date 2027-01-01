# yatt changelog

[Download the latest release](https://github.com/panichappens/yet-another-tiny-terminal/releases/latest) · [English guide](README.md) · [Руководство на русском](readme-ru.md)

Versions follow [Semantic Versioning](https://semver.org/). Each dated entry doubles as the release notes for that version.

## [Unreleased]

## [1.0.0] - 2027-01-01

**First public release of yatt — Yet Another Tiny Terminal.** Start in a single zsh tab and turn a group of live tabs into a workspace when you need one.

### Workspaces and sessions

- Move tabs between workspaces without interrupting running processes. Pin, duplicate or reopen tabs and split a tab into up to eight panes.
- Choose a folder, icon and accent color with a live preview. Override the prompt, command block style and startup summary per project.
- Save tab layouts as templates. Reopening yatt restores folders and pane sizes in fresh shells. Previously entered commands are never replayed.

### Commands and project tools

- Fold long command output, copy just the result and jump between commands with ⌘↑ and ⌘↓.
- Search commands and output across open panes with ⌘⇧F. Filter by failures or duration. Favorites insert a command at an empty prompt for review.
- Inspect Git changes, commits and stashes. Switching a branch asks for confirmation.
- Browse files with ⌘⇧O, preview them with Space and open paths with line numbers in a compatible editor.
- Run `yattfetch --mini` for one line of system information or `yattfetch --full` for a detailed report.

### Interface and performance

- Switch between English and Russian, or choose Dark, Light or System appearance without restarting sessions.
- Toggle a floating window with ⌘⌥Return. Pick which items appear in the status bar.
- Idle tabs skip repeated directory checks. Hidden tabs keep receiving output without continuously repainting it. High-volume output travels to the renderer in batches.

### Installation and limitations

- Download **yatt-1.0.0-universal.dmg** and drag yatt to Applications. The image contains Apple silicon and Intel binaries for macOS 14.2 or newer. A SHA-256 checksum is attached.
- The app is ad hoc signed. It has no Developer ID signature or Apple notarization. macOS may block the first launch. See [Apple’s guidance](https://support.apple.com/en-us/102445).
- Favorites are stored locally in plain text. Keep credentials out of saved commands. Scrollback and running processes are session-only.

[English guide](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.0.0/README.md) · [На русском](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.0.0/readme-ru.md)

[Unreleased]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/panichappens/yet-another-tiny-terminal/releases/tag/v1.0.0
