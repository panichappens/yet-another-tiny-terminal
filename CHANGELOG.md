# yatt changelog

[Download the latest release](https://github.com/panichappens/yet-another-tiny-terminal/releases/latest) · [English guide](README.md) · [Руководство на русском](README-RU.md)

Versions follow [Semantic Versioning](https://semver.org/). Each dated entry doubles as the release notes for that version.

## [Unreleased]

### Peek

- Drag a command out of yatt to follow its output above other apps. Peek windows stack, collapse on success and expand on failure. Click a command to return to its pane.
- Перетащи команду за пределы yatt и следи за выводом поверх других приложений. Окна Peek собираются в стопку, сворачиваются после успешного завершения и раскрываются при ошибке. Нажми на команду, чтобы вернуться в её панель.

- Peek offers a shortcut after 10 seconds and follows the active command when you switch apps. Control each option in Settings → Lens & Peek. Use the window menu to stop a process, restart a command or open a local server.
- Через 10 секунд yatt предложит открыть команду в Peek. При смене приложения Peek покажет активную команду. Обе функции можно отключить в разделе «Lens и Peek». В меню окна можно остановить процесс, перезапустить команду или открыть локальный сервер.

- Stop and restart a whole shell loop from Peek, even when it starts a new process on each iteration.
- В Peek можно остановить и перезапустить цикл целиком, даже если на каждой итерации меняется процесс.

### Interface

- Search Settings and jump to a control in one of five sections. The terminal preview stays visible as you scroll through Appearance.
- В настройках теперь пять разделов и поиск с переходом к нужному параметру. При прокрутке настроек оформления пример терминала остаётся на экране.

- The toolbar’s More menu now fits in eight rows. Projects, Tabs & Window, and Workspaces open in the same panel.
- В меню «…» теперь восемь строк. Разделы «Проекты», «Вкладки и окно» и «Пространства» открываются на месте.

- Edit a command directly in the restart dialog. Long commands wrap so you can review them alongside the working folder.
- Перед перезапуском команду можно менять прямо в окне подтверждения. Длинные команды переносятся по ширине, под ними видна рабочая папка.

### Lens

- Inspect recognized command output inline or in an expanded view. Search, sort, copy a value and jump to its source line. Turn off automatic opening in Settings → Lens & Peek.
- Просматривай результаты команд в блоке или на всё окно. Ищи, сортируй, копируй значения и переходи к исходным строкам. Автоматическое открытие можно отключить в разделе «Lens и Peek».

### Website

- Explore sample output in Lens and follow a simulated build or failing test in Peek in the [browser demo](https://panichappens.github.io/yet-another-tiny-terminal/#demo). All examples run locally in the page.
- В [демо на сайте](https://panichappens.github.io/yet-another-tiny-terminal/#demo) можно разобрать вывод в Lens и проследить за сборкой или падением теста в Peek. Демо имитирует команды в браузере без доступа к компьютеру.

- Explore upcoming versions on the [interactive roadmap](https://panichappens.github.io/yet-another-tiny-terminal/#roadmap) or read the [full plan](ROADMAP.md).
- На сайте появились [планы развития](https://panichappens.github.io/yet-another-tiny-terminal/#roadmap) с макетами для каждой версии. В [дорожной карте](ROADMAP-RU.md) описаны функции и сценарии проверки.

## [1.4.0] - 2027-01-01

### English

- Press ⌘⌥J to find workspace processes, see ports, jump to output and stop or restart a task.
- Save a launch plan with ⌘⌥L. Review commands and folders, then start up to eight tasks in tabs or panes.
- Pin commands to a workspace from History and insert them from the command palette.
- Command-click Python, TypeScript and Swift errors to open the source line, or follow a local server URL.
- The cursor now disappears when a pane loses focus.

### Русский

- Нажми ⌘⌥J, чтобы увидеть процессы пространства и их порты. Перейди к выводу, останови или перезапусти задачу.
- Создай сценарий через ⌘⌥L. Проверь команды и папки, затем запусти до восьми задач во вкладках и панелях.
- Закрепляй команды за пространством в истории и вставляй их из палитры команд.
- Нажми ⌘ и щёлкни по ошибке Python, TypeScript или Swift, чтобы перейти к строке в файле. Так же открываются локальные ссылки.
- При потере фокуса курсор скрывается без рамки.

### Launch and privacy

- Launch plans start independent commands in new zsh sessions. Only run plans you trust. Plans and pins are stored as plain text on your Mac. Keep secrets out of both.
- Сценарии запускают независимые команды в новых сеансах zsh. Проверяй их перед запуском. Сценарии и закреплённые команды сохраняются на Mac открытым текстом. Не добавляй пароли и токены.

### Website and design

- Explore yatt features in a fixed preview, try command completion in the browser demo and switch between DMG and Homebrew instructions. Browse four recent versions with shortcuts and links to the full release notes. See the [design guide](DESIGN.md).
- На сайте появились боковое меню возможностей, подсказки команд в демо и отдельные инструкции для DMG и Homebrew. В разделе «Что нового» можно сравнить четыре версии, найти сочетания клавиш и открыть нужный релиз на GitHub. Добавлен [дизайн-код yatt](DESIGN.md).

## [1.3.0] - 2027-01-01

### English

- Preview project scripts from package.json, Makefile or justfile with ⌘⌥R. Run a trusted task in a new tab or split.
- Reopen recent projects with ⌘⌥O. Zoom a pane with ⌘Return and press again to restore the layout.
- Run yatt doctor to check your installation, shell and CLI.
- The new update panel shows download progress. Choose to restart after verification or install on quit. yatt asks before stopping active jobs.

### Русский

- Нажми ⌘⌥R, чтобы выбрать скрипт из package.json, Makefile или justfile. Проверь команду и запусти её в новой вкладке или панели.
- Вернись к недавнему проекту по ⌘⌥O. Нажми ⌘Enter, чтобы развернуть панель и вернуть раскладку повторным нажатием.
- Проверь установку, оболочку и команду yatt через yatt doctor.
- В окне обновления виден ход загрузки. Выбери перезапуск после проверки или установку при выходе. Перед остановкой активных процессов yatt спросит разрешение.

## [1.2.1] - 2027-01-01

### English

- Set up “yatt .” for other terminals in one click on first launch after installing from the DMG. Add ~/.local/bin to your zsh PATH only if needed.
- Skip setup and come back in Settings → Behavior. If your Homebrew launcher is ready, yatt skips the offer automatically.

### Русский

- После установки из DMG настрой «yatt .» для других терминалов одним нажатием при первом запуске. Папка ~/.local/bin добавится в PATH для zsh, только если её там ещё нет.
- Настройку можно пропустить и вернуться к ней в «Настройки → Поведение». Если команда уже доступна через Homebrew, предложение не появится.

## [1.2.0] - 2027-01-01

### English

- Open a project with “yatt .” or from Finder. Choose a tab, split or workspace from the command line.
- Find a busy local port, jump to its pane and ask the process to stop after confirmation.
- Open Git worktrees in separate workspaces. Copy the project layout without replaying commands.

### Русский

- Открывай проекты из Finder или командой «yatt .». Выбирай вкладку, панель или пространство из командной строки.
- Узнай, кто занял локальный порт, перейди в нужную панель или останови процесс после подтверждения.
- Работай с ветками Git в отдельных пространствах через Worktrees. Копируй раскладку проекта без повторного запуска команд.

### Installation and project news

- On yatt 1.1.0, choose **yatt → Check for Updates…**. From 1.0.0, replace the app once using the DMG. Requires Apple silicon and macOS 14.2 or newer. This build is ad hoc signed without Apple notarization.
- Homebrew links the CLI. For a DMG installation, open **Settings → Behavior → yatt command** to link it in `~/.local/bin`. The command works inside yatt without extra setup.
- С версии 1.1.0 обновись через **yatt → Проверить обновления…**. Для версии 1.0.0 установи DMG вручную. Внутри yatt команда доступна сразу. Для других терминалов открой **Настройки → Поведение → Команда yatt** или установи приложение через Homebrew.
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

[Unreleased]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.2.1...v1.3.0
[1.2.1]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/panichappens/yet-another-tiny-terminal/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/panichappens/yet-another-tiny-terminal/releases/tag/v1.0.0
