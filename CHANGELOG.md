# yatt changelog

[Download the latest release](https://github.com/panichappens/yet-another-tiny-terminal/releases/latest) · [English guide](README.md) · [Руководство на русском](README-RU.md)

Versions follow [Semantic Versioning](https://semver.org/). Each dated entry doubles as the release notes for that version.

## [Unreleased]

- Open a folder from Finder or with `yatt .`. Target tabs, splits and workspaces with the CLI.
- Inspect local TCP ports, follow conflicts to a pane and stop a verified yatt child after confirmation.
- Create and reopen Git worktrees as workspaces, with optional layout reuse and guarded removal.

- Install yatt on Apple silicon with `brew install --cask panichappens/tap/yatt` from the [Homebrew tap](https://github.com/panichappens/homebrew-tap).
- yatt is now available under the [MIT License](LICENSE). New builds include a copy in `yatt.app/Contents/Resources/LICENSE.txt`.
- Try the [yatt demo](https://panichappens.github.io/yet-another-tiny-terminal/) in English or Russian before downloading the app. Commands run in a simulated terminal in your browser.

## [1.1.0] - 2027-01-01

### English

- Check for updates from the yatt menu and read what changed in your preferred language.
- Choose Install on Quit to keep working until you close yatt yourself.
- Turn off daily GitHub checks in Settings → Behavior. Manual checks stay available.

### Русский

- Проверяй обновления в меню yatt и читай список изменений на выбранном языке.
- Нажми «Установить при выходе» и продолжай работу. Обновление дождётся, пока ты закроешь yatt.
- Ежедневную проверку GitHub можно отключить в «Настройки → Поведение». Ручная проверка останется доступной.

### Upgrading from 1.0.0

Download **yatt-1.1.0-arm64.dmg** and replace the old app once. Finish your running commands before quitting. Future updates use a signed Sparkle feed and a signed disk image. Requires Apple silicon and macOS 14.2 or newer. The app is ad hoc signed and has no Apple notarization.

Для перехода с 1.0.0 скачай **yatt-1.1.0-arm64.dmg** и один раз замени приложение вручную. Перед выходом заверши нужные команды. Следующие версии можно будет устанавливать из yatt. Подпись Sparkle не заменяет Developer ID и нотариализацию Apple.

[English guide](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.1.0/README.md) · [На русском](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.1.0/README-RU.md)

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

- Download **yatt-1.0.0-arm64.dmg** and drag yatt to Applications. Requires a Mac with Apple silicon (arm64) running macOS 14.2 or newer. A SHA-256 checksum is attached.
- The app is ad hoc signed. It has no Developer ID signature or Apple notarization. macOS may block the first launch. See [Apple’s guidance](https://support.apple.com/en-us/102445).
- Favorites are stored locally in plain text. Keep credentials out of saved commands. Scrollback and running processes are session-only.

[English guide](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.0.0/README.md) · [На русском](https://github.com/panichappens/yet-another-tiny-terminal/blob/v1.0.0/README-RU.md)

[Unreleased]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/panichappens/yet-another-tiny-terminal/releases/tag/v1.0.0
