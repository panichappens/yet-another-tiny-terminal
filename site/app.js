function yattLanding(root, options = {}) {
  const find = sel => root.querySelector(sel);
  const all = sel => root.querySelectorAll(sel);
  const copy = {
    features: ['Features', 'Возможности'], changes: ['Changelog', 'Что нового'],
    intro: ['A macOS terminal with zsh tabs, searchable output and a workspace for every project.',
            'Вкладки zsh, поиск по выводу и своё пространство для каждого проекта.'],
    download: ['Download for macOS', 'Скачать для macOS'], try: ['Try', 'Попробуй'],
    changesTab: ['Git changes', 'Изменения в Git'],
    history: ['Command blocks', 'Блоки команд'],
    historyText: ['Find a line of output across tabs with ⌘⇧F. Jump to the command that printed it, copy the result or fold it away.',
                  'Найди строку вывода во всех вкладках по ⌘⇧F. Перейди к команде, скопируй результат или сверни его.'],
    workspace: ['Workspaces', 'Пространства'],
    workspaceText: ['Group live tabs by project. Each tab keeps its folder, shell and running processes.',
                    'Собери открытые вкладки проекта вместе. У каждой сохранятся папка, оболочка и запущенные процессы.'],
    panes: ['Split panes', 'Панели'],
    panesText: ['Press ⌘D to keep server logs on one side and run tests on the other. Drag the divider to make room.',
                'Нажми ⌘D и запускай тесты рядом с логами сервера. Потяни за разделитель, чтобы изменить ширину панелей.'],
    gitText: ['Click the branch to review changes, switch branches and browse commits or stashes.',
              'Нажми на ветку, чтобы посмотреть изменения, переключить ветку, найти коммит или открыть stash.'],
    notes: ['Release notes ↗','Описание релиза ↗'], all: ['All releases ↗','Все версии ↗'],
    copy: ['Copy', 'Копировать'], copied: ['Copied', 'Готово'], manual: ['Press ⌘C', 'Нажми ⌘C'],
    steps: ['Prefer a DMG? Download the disk image and checksum. Follow the guide to verify the file, then drag yatt to Applications.',
            'Для установки без Homebrew скачай DMG и контрольную сумму. Сверь её по инструкции, открой образ и перенеси yatt в «Программы».'],
    warning: ['This build has no Apple notarization or Developer ID signature. macOS may block the first launch.',
              'У этой сборки нет нотариализации Apple и подписи Developer ID. macOS может заблокировать первый запуск.'],
    install: ['Install on macOS', 'Установка на macOS'], disk: ['Download DMG', 'Скачать DMG'],
    guide: ['Install guide ↗','Инструкция ↗'], run: ['Run demo command','Выполнить демокоманду'],
    input: ['Demo command, try help', 'Демокоманда, попробуй help'], menu: ['Menu','Меню'],
    toggle: ['Toggle output','Свернуть или развернуть вывод'], zoom: ['Enlarge screenshot','Увеличить скриншот'],
    close: ['Close','Закрыть'], light: ['Light theme','Светлая тема'], dark: ['Dark theme','Тёмная тема'],
    unknown: ['Demo only. Type help to see the commands.', 'Это демо. Введи help для списка команд.'],
    local: ['Demo only. No shell is connected.', 'Демо без подключения к оболочке.']
  };
  const form = find('.yt-prompt'), input = find('input'), logo = find('.yt-run'), output = find('.yt-output');
  const version = find('.yt-compat button').textContent.slice(1);
  const state = {
    lang: options.lang === 'ru' ? 'ru' : 'en',
    mode: options.mode || 'light',
    feature: 'history', folder: 'app'
  };
  const active = {app: {cmd: 'git status'}, docs:{cmd:'ls'}};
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
  function display() {
    const {cmd, folded} = active[state.folder];
    const app = state.folder === 'app';
    const command = cmd.replace(/\s+/g,' ');
    const [head] = command.split(' ');
    find('.yt-block').hidden = !cmd;
    find('.yt-last').replaceChildren(unit('b','',head),command.slice(head.length));
    output.replaceChildren();
    output.hidden = !!folded;
    logo.setAttribute('aria-expanded',!folded);
    all('[data-folder]').forEach(btn=>btn.setAttribute('aria-pressed', btn.dataset.folder === state.folder));
    all('.yt-picks button').forEach(btn=>btn.setAttribute('aria-pressed', btn.textContent===command));
    const line = (...content) => {
      const row=unit('div');
      row.append(...content);
      output.append(row);
    };
    switch(command) {
      case 'yattfetch': showSystem(); break;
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
        line(unit('span','aqua','yattfetch   git status   ls'));
        line('pwd   echo   yatt --version   clear');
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
  function run(value) {
    value = value.trim();
    if(!value) return;
    active[state.folder]={cmd:value==='clear'?'':value};
    input.value='';
    display();
  }
  form.addEventListener('submit',e=>{ e.preventDefault();run(input.value);input.focus({preventScroll:true}); });
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowUp') { e.preventDefault();input.value=active[state.folder].cmd; }
    if(e.key==='Escape'||e.key==='ArrowDown') input.value='';
  });
  logo.addEventListener('click',()=>{
    const current=active[state.folder];
    current.folded=!current.folded;
    output.hidden=current.folded;
    logo.setAttribute('aria-expanded',!current.folded);
  });
  all('.yt-picks button').forEach(btn=>btn.onclick=()=>run(btn.textContent));
  all('[data-folder]').forEach(btn=>btn.onclick=()=>{
    active[state.folder].draft=input.value;
    state.folder=btn.dataset.folder;
    input.value=active[state.folder].draft||'';
    display();
  });

  function selectFeature() {
    const current = state.feature;
    all('[data-show]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.show===current));
    const shot = find('.yt-shot img');
    const file = current==='git' ? 'git' : current+'-'+state.lang;
    shot.src = 'images/'+file+'.png';
    shot.alt = current==='git' ? text('changesTab') : text(current);
    find('.yt-shot').setAttribute('aria-label', text('zoom')+' · '+shot.alt);
  }
  all('[data-show]').forEach(btn=>btn.onclick=()=>{state.feature=btn.dataset.show;selectFeature();});
  find('.yt-shot').onclick=()=>{
    const modal=unit('dialog','zoom'), close=unit('button','','×');
    close.setAttribute('aria-label',text('close'));
    modal.append(find('.yt-shot img').cloneNode(),close);
    document.body.append(modal);
    modal.onclick=()=>modal.close();
    modal.onclose=()=>modal.remove();
    modal.showModal();
  };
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
    const other=ru?'English':'Русский';
    all('[data-i]').forEach(el=>el.textContent=text(el.dataset.i));
    find('[data-lang]').textContent=ru?'EN':'RU';
    find('[data-lang]').setAttribute('aria-label', other);
    find('[data-theme]').setAttribute('aria-label',text(state.mode==='light'?'dark':'light'));
    menu.setAttribute('aria-label',text('menu'));
    logo.setAttribute('aria-label',text('toggle'));
    input.placeholder=text('input');
    input.setAttribute('aria-label',text('input'));
    form.querySelector('button').setAttribute('aria-label',text('run'));
    const guide=find('.yt-guide');
    guide.href=guide.href.replace(/README(-RU)?\.md$/,ru?'README-RU.md':'README.md');
    display();
    selectFeature();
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
