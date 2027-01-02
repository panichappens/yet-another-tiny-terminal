function yattLanding(root, options = {}) {
  const find = sel => root.querySelector(sel);
  const all = sel => root.querySelectorAll(sel);
  const copy = {
    completionHint: ["Accept the suggestion with Tab or Right Arrow. Press Escape to dismiss.", "Tab или стрелка вправо дополняют команду. Esc скрывает подсказку."],
    gitTitle: ["Review your changes", "Проверь изменения"],
    panesTitle: ["Watch two tasks at once", "Следи за двумя задачами"],
    workspaceTitle: ["Keep projects separate", "Собери вкладки проекта"],
    historyTitle: ["Find that one line", "Найди нужную строку"],
    scriptsTitle: ["Run a project script", "Запусти скрипт проекта"],
    git: ["Git", "Git"],
    roadmap: ['Roadmap','Планы'], roadmapTitle: ['Roadmap','Планы развития'],
    fullPlan: ['Full roadmap on GitHub ↗','Подробности на GitHub ↗'],
    planNote: ['These are early previews. Plans may change.', 'Здесь показаны макеты. Состав версий может измениться.'],
    appearance: ['Appearance','Оформление'], accent: ['Accent','Акцент'],
    lineSpacing: ['Line spacing','Интервал'], sessionRestored: ['Reconnected','Сессия восстановлена'],
    features: ['Features', 'Возможности'], changes: ['Changelog', 'Что нового'],
    scripts: ["Scripts", "Скрипты"], demo: ['Demo','Демо'],
    scriptsText: ["Choose a task from package.json, Makefile or justfile. Run it in a fresh tab or split.", "Выбери задачу из package.json, Makefile или justfile и запусти её в новой вкладке или панели."],
    new: ['New in', 'Что нового в'], setup: ['Install','Установка'], image: ['Disk image','Образ DMG'],
    tryHere: ['Try it here', 'Попробуй здесь'],
    preview: ['1.5.0 preview', 'Превью 1.5.0'],
    demoBody: ['Pick an example or type a command. Tab completes it, Return runs it.',
               'Выбери пример или введи команду. Tab дополнит её, Enter запустит.'],
    inspect: ['Explore container data', 'Разбери вывод Docker'],
    follow: ['Watch a build', 'Следи за сборкой'],
    intro: ['A terminal for macOS with project workspaces, scripts and Git at your fingertips.',
            'Терминал для macOS с рабочими пространствами, скриптами проектов и Git под рукой.'],
    download: ['Download for macOS', 'Скачать для macOS'], try: ['Try', 'Попробуй'],
    history: ["Commands", "Команды"],
    historyText: ["Search output across tabs. Jump to the command behind a match and copy its output.", "Найди строку во всех вкладках, перейди к нужной команде и скопируй её вывод."],
    workspace: ["Workspaces", "Пространства"],
    workspaceText: ["Group tabs by project. Each tab keeps its folder and running processes.", "Собери вкладки проекта в одном пространстве. У каждой останется своя папка и запущенные процессы."],
    panes: ["Panes", "Панели"],
    panesText: ["Keep the server log next to your tests. Press ⌘Enter to zoom a pane, then press again to restore it.", "Смотри логи сервера рядом с тестами. По ⌘Enter можно развернуть панель и вернуть её обратно."],
    gitText: ["Click the branch in the status bar to review changes, switch branches and browse commits.", "Нажми на ветку в строке состояния, чтобы посмотреть изменения, перейти к коммиту или сменить ветку."],
    latest: ['Latest','Последняя'], notes: ['Release on GitHub ↗','Релиз на GitHub ↗'], all: ['All releases ↗','Все версии ↗'],
    copy: ['Copy', 'Копировать'], copied: ['Copied', 'Готово'], manual: ['Press ⌘C', 'Нажми ⌘C'],
    steps: ['Download the disk image and checksum. Follow the guide to verify the file, then drag yatt to Applications.',
            'Скачай образ и проверь контрольную сумму по инструкции. Открой DMG и перетащи yatt в «Программы».'],
    warning: ['This build has no Apple notarization or Developer ID signature. macOS may block the first launch.',
              'У этой сборки нет нотариализации Apple и подписи Developer ID. macOS может заблокировать первый запуск.'],
    install: ['Install on macOS', 'Установка на macOS'], disk: ['Download DMG', 'Скачать DMG'],
    guide: ['Install guide ↗','Инструкция ↗'], run: ['Run demo command','Выполнить демокоманду'],
    input: ['Demo command, try help', 'Демокоманда, попробуй help'], menu: ['Menu','Меню'],
    toggle: ['Toggle output','Свернуть или развернуть вывод'],
    light: ['Light theme','Светлая тема'], dark: ['Dark theme','Тёмная тема'],
    unknown: ['Demo only. Type help to see the commands.', 'Это демо. Введи help для списка команд.'],
    local: ['This browser demo has no access to your shell.', 'Демо работает в браузере без доступа к твоему Mac.']
  };
  const form = find('.yt-prompt'), input = find('.yt-prompt input'), logo = find('.yt-run'), output = find('.yt-output');
  const version = root.dataset.version;
  const [major,minor] = version.split('.').map(Number);
  find('.yt-demo-preview').hidden = !(major === 1 && minor < 5);
  const state = {
    lang: options.lang === 'ru' ? 'ru' : 'en',
    mode: options.mode || 'light',
    feature: 'scripts', folder: 'app'
  };
  const active = {app: {cmd: 'yattfetch'}, docs:{cmd:'ls'}};
  const text = key => copy[key][state.lang === 'ru' ? 1 : 0];
  const unit = (tag, cls, value) => {
    const node = document.createElement(tag);
    if(cls) node.className = 'yt-'+cls;
    if(value != null) node.textContent = value;
    return node;
  };
  function showSystem() {
    const banner = unit('div','system'), user = unit('div');
    user.append(unit('span','aqua','dev'), '@studio',unit('div','soft','MacBook Pro · Apple M4'));
    banner.append(unit('i','mark'),user);
    const stats=unit('div','stats');
    for(const [name,value,description] of [['RAM',56,'13.5 / 24 GB'],['SSD free',91,'909 / 995 GB'],['Battery',100,'16h 21m']]) {
      const row = unit('div','stat'), meter = unit('span','meter');
      meter.style.setProperty('--value',value+'%');
      row.append(unit('span','blue',name),unit('span','percent',value+'%'),meter,unit('span','soft',description));
      stats.append(row);
    }
    output.append(banner, stats);
  }
  const demo = yattDemo({find, all, state, run, display, returnTo(folder, entry) {
    entry.draft = active[folder].draft;
    active[folder] = entry;
    entry.folded = false;
    selectFolder(folder);
    input.focus({preventScroll:true});
  }});
  function display() {
    const {cmd, folded} = active[state.folder];
    const app = state.folder === 'app';
    const command = cmd.replace(/\s+/g,' ');
    const [head] = command.split(' ');
    find('.yt-block').hidden = !cmd;
    find('.yt-last').replaceChildren(unit('b','',head),command.slice(head.length));
    demo.closePanels();
    output.replaceChildren();
    output.hidden = !!folded;
    logo.setAttribute('aria-expanded',!folded);
    all('[data-folder]').forEach(btn=>btn.setAttribute('aria-pressed', btn.dataset.folder === state.folder));
    all('.yt-picks button').forEach(btn=>btn.setAttribute('aria-pressed', btn.textContent===command));
    if (demo.render(active[state.folder], command)) return;
    const line = (...content) => {
      const row=unit('div');
      row.append(...content);
      output.append(row);
    };
    switch(command) {
      case 'yattfetch': showSystem(); break;
      case 'yatt doctor':
        line('yatt '+version+'  ·  arm64');
        line(unit('span','mint','[OK] '),'Application  /Applications/yatt.app');
        line(unit('span','mint','[OK] '),'Shell        /bin/zsh');
        line(unit('span','mint','[OK] '),'External CLI /opt/homebrew/bin/yatt');
        break;
      case 'git status':
        line('On branch ',unit('span','aqua',app?'main':'docs'));
        if(!app) {line('nothing to commit, working tree clean'); break;}
        line(unit('span','soft','Changes to be committed'));
        line(unit('span','mint','  modified    README.md'));
        line(unit('span','mint','  new file    Updates.swift'));
        line(unit('span','red','  unstaged    main.swift'));
        break;
      case 'ls':
        if(app) {
          line(unit('span','blue','docs/     scripts/   ui/'));
          line('main.swift    Updates.swift');
          line(unit('span','mint','build.sh'), '      README.md');
        } else {
          line(unit('span','blue','images/'));
          line('README.md   README-RU.md');
        }
        break;
      case 'help':
        demo.help();
        line('yattfetch   git status   ls   pwd   echo');
        line('yatt doctor   yatt --version   clear');
        line(unit('span','soft',text('local')));
        break;
      case 'pwd': line('/Users/dev/'+state.folder);break;
      case 'yatt --version': line('yatt '+version);break;
      case '': break;
      default:
        if(head==='echo') line(cmd.slice(4).trim());
        else line(unit('span','soft',text('unknown')));
    }
  }
  // Complete only commands simulated by this page. Never send input anywhere.
  const demos = ['yattfetch','yatt doctor','yatt --version','git status','ls','pwd','echo','help','clear', ...demo.commands];
  const ghost = find('.yt-suggestion');
  let dismissed = '', composing = false;
  function suggestion() {
    const value = input.value;
    if (!value || composing || dismissed === value ||
        input.selectionStart !== value.length || input.selectionEnd !== value.length) return '';
    return demos.find(c => c.length > value.length && c.startsWith(value)) || '';
  }
  function updateSuggestion() {
    const candidate = suggestion();
    ghost.firstElementChild.textContent = candidate ? input.value : '';
    ghost.lastElementChild.textContent = candidate.slice(input.value.length);
    ghost.hidden = !candidate;
  }
  function completeSuggestion(event) {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return false;
    const candidate = suggestion();
    if (!candidate) return false;
    if (event.key === 'Escape') dismissed = input.value;
    else if (event.key === 'Tab' || event.key === 'ArrowRight') input.value = candidate;
    else return false;
    event.preventDefault();
    updateSuggestion();
    return true;
  }
  input.addEventListener('input', () => { dismissed=''; updateSuggestion(); });
  input.addEventListener('compositionstart', () => { composing=true; updateSuggestion(); });
  input.addEventListener('compositionend', () => { composing=false; updateSuggestion(); });
  input.addEventListener('focus', updateSuggestion);
  input.addEventListener('keyup', updateSuggestion);
  input.addEventListener('click', updateSuggestion);
  input.addEventListener('select', updateSuggestion);

  function run(value, example = false) {
    dismissed='';
    value = value.trim();
    if(!value) return;
    active[state.folder]={cmd:value==='clear'?'':value, example};
    input.value='';
    updateSuggestion();
    display();
  }
  form.addEventListener('submit',e=>{ e.preventDefault();run(input.value);input.focus({preventScroll:true}); });
  input.addEventListener('keydown',e=>{
    if(e.isComposing || completeSuggestion(e)) return;
    if(e.key==='ArrowUp') { e.preventDefault();input.value=active[state.folder].cmd; }
    if(e.key==='Escape'||e.key==='ArrowDown') input.value='';
    if(['ArrowUp','ArrowDown','Escape'].includes(e.key)) updateSuggestion();
  });
  logo.addEventListener('click',()=>{
    const current=active[state.folder];
    current.folded=!current.folded;
    output.hidden=current.folded;
    logo.setAttribute('aria-expanded',!current.folded);
  });
  all('.yt-picks button').forEach(btn=>btn.onclick=()=>run(btn.textContent));
  function selectFolder(folder) {
    active[state.folder].draft=input.value;
    state.folder=folder;
    dismissed='';
    input.value=active[state.folder].draft||'';
    updateSuggestion();
    display();
  }
  all('[data-folder]').forEach(btn=>btn.onclick=()=>selectFolder(btn.dataset.folder));

  function chooseMethod(name) {
    all('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===name)));
    all('[data-panel]').forEach(el=>el.hidden=el.dataset.panel!==name);
  }
  all('[data-choice],[data-method]').forEach(b=>b.onclick=()=>chooseMethod(b.dataset.choice||b.dataset.method));
  const choices = Array.from(all('[data-show]'));
  const frame = find('.yt-shot');
  const imageURL = name => 'images/'+name+'-'+state.lang+'-'+state.mode+'.png';
  let revision = 0;
  async function selectFeature() {
    const current = state.feature;
    const turn = ++revision;
    const index = choices.findIndex(b => b.dataset.show === current);
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    all('[data-detail]').forEach(p => p.setAttribute('aria-hidden', String(p.dataset.detail !== current)));
    const src = imageURL(current);
    const alt = text(current+'Title');
    const before = frame.lastElementChild;
    if (before.getAttribute('src') === src || !frame.dataset.loaded) {
      before.alt = alt;
      before.src = src;
      frame.dataset.loaded = 'true';
      return;
    }
    const next = new Image(1876,1156);
    next.src = src;
    next.alt = alt;
    try { await next.decode(); } catch { if (!next.naturalWidth) return; }
    if (turn !== revision) return;
    // Never stack two translucent screenshots, even for one frame.
    frame.replaceChildren(next);
  }
  function bindChoices(buttons, select) {
    buttons.forEach((button, index) => {
      button.onclick = () => select(button);
      button.onkeydown = e => {
        const to = {ArrowLeft:index-1, ArrowUp:index-1, ArrowRight:index+1, ArrowDown:index+1, Home:0, End:buttons.length-1};
        if (!Object.hasOwn(to, e.key)) return;
        e.preventDefault();
        const next = buttons[(to[e.key] + buttons.length) % buttons.length];
        next.focus({preventScroll:true});
        select(next);
      };
    });
  }
  bindChoices(choices, button => {
    if (state.feature === button.dataset.show) return;
    state.feature = button.dataset.show;
    selectFeature();
  });
  const releases = all('[data-release]');
  function selectRelease(button) {
    releases.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    all('[data-notes]').forEach(p => p.setAttribute('aria-hidden', String(p.dataset.notes !== button.dataset.release)));
  }
  bindChoices(releases, selectRelease);

  const milestones = all('[data-milestone]');
  function selectMilestone(button) {
    const tag = button.dataset.milestone;
    milestones.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    all('[data-plan]').forEach(p => p.setAttribute('aria-hidden', String(p.dataset.plan !== tag)));
    all('[data-sketch]').forEach(s => s.hidden = s.dataset.sketch !== tag);
  }
  bindChoices(milestones, selectMilestone);
  if (milestones.length) selectMilestone(milestones[0]);

  const command = find('.yt-brew code');
  const copyButton = find('.yt-brew button');
  let resetCopy;
  copyButton.onclick = async () => {
    clearTimeout(resetCopy);
    try {
      await navigator.clipboard.writeText(command.textContent);
      copyButton.textContent = text('copied');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(command);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copyButton.textContent = text('manual');
    }
    resetCopy = setTimeout(() => { copyButton.textContent = text('copy'); }, 2500);
  };
  const menu = find('[data-menu]');
  function dropdown(open) {
    menu.setAttribute('aria-expanded',open);
    find('.yt-nav').classList.toggle('yt-visible',open);
  }
  menu.onclick=()=>dropdown(menu.getAttribute('aria-expanded')!=='true');
  root.addEventListener('click',e=>{if(!menu.contains(e.target)) dropdown(false);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape') dropdown(false);});
  all('[data-view]').forEach(btn=>btn.onclick=()=>{
    const view = btn.dataset.view;
    if (view === 'release') {
      selectRelease(releases[0]);
      releases[0].focus({preventScroll:true});
    }
    const destination=view==='home'?root:find('[data-section='+view+']');
    destination.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    dropdown(false);
  });
  function render() {
    root.lang=state.lang;
    document.documentElement.lang=state.lang;
    document.documentElement.dataset.mode=state.mode;
    root.dataset.mode=state.mode;
    const ru=state.lang==='ru';
    const dateFormat = new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en-US', {dateStyle:'long', timeZone:'UTC'});
    all('.yt-release time').forEach(t => t.textContent = dateFormat.format(new Date(t.dateTime)));
    const other=ru?'English':'Русский';
    all('[data-i]').forEach(el=>el.textContent=text(el.dataset.i));
    find('[data-lang]').textContent=ru?'EN':'RU';
    find('[data-lang]').setAttribute('aria-label', other);
    find('[data-theme]').setAttribute('aria-label',text(state.mode==='light'?'dark':'light'));
    menu.setAttribute('aria-label',text('menu'));
    logo.setAttribute('aria-label',text('toggle'));
    input.setAttribute("aria-description", text("completionHint"));
    input.setAttribute('aria-label',text('input'));
    form.querySelector('button').setAttribute('aria-label',text('run'));
    const plan=find('.yt-roadmap-link');
    plan.href=plan.href.replace(/ROADMAP(-RU)?\.md$/,ru?'ROADMAP-RU.md':'ROADMAP.md');
    const guide=find('.yt-guide');
    guide.href=guide.href.replace(/README(-RU)?\.md$/,ru?'README-RU.md':'README.md');
    display();
    selectFeature();
    const image=find('.yt-main-shot img');
    image.src=imageURL('panes');
    image.alt=text('panes');

  }
  function change(key,value) {
    state[key]=value;
    render();
    options.onChange?.({lang:state.lang,mode:state.mode});
  }
  find('[data-lang]').onclick=()=>change('lang',state.lang==='ru'?'en':'ru');
  find('[data-theme]').onclick=()=>change('mode',state.mode==='light'?'dark':'light');
  render();
}
