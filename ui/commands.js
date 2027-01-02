'use strict';
const settingsCatalog={
 autoLens:['Открывать в Lens','lens auto output automatic поведение вывод'],
 autoPeek:['Предлагать Peek','auto peek suggest 10 seconds подсказка длинные команды'],
 peekOnBackground:['Peek в фоне','peek on background switch apps фон переключение'],
 cli:['Команда yatt','cli install setup path finder установить настроить'],
 language:['Язык','language English русский английский интерфейс interface'],
 floatShortcut:['Плавающее окно по ⌥ Пробел','float окно spotlight'],
 status:['Строка состояния','status bar папка размер git shell панель'],
 mode:['Оформление','dark light system светлое тёмное системное тема appearance theme'],
 blockStyle:['Блоки команд','command blocks линия секция line section оформление'],
 shellTheme:['Моя тема zsh','prompt shell приглашение поведение'],
 fetchMode:['yattfetch в новых вкладках','tinyfetch горизонт при запуске автопоказ mini full поведение'],
 opacity:['Плотность стекла','glass прозрачность'],
 font:['Шрифт','font гарнитура'],
 size:['Размер шрифта','font size'],
 cursor:['Курсор','cursor линия блок черта подчёркивание'],
 blink:['Мигание курсора','cursor blink'],
 shortcut:['Быстрый вызов · ⌥ Пробел','shortcut hotkey сочетание клавиш поведение'],
 notify:['Уведомления о завершении команд от 15 с','notifications поведение'],
 autoUpdates:['Проверять обновления','обновления updates sparkle поведение']
};
function paletteEntries(){
 const rows=[],s=space(),t=activeTab(),v=activeView();
 function add(group,name,mark,hint,run,tags=''){rows.push({group,name,mark,hint,run,tags})}
 for(const area of model.spaces){
   add(tr('Пространства'),spaceLabel(area),area.icon,short(area.dir),()=>activate(area),'проект workspace project '+area.dir)
 }
 for(const area of [s,...model.spaces.filter(x=>x!==s)])for(const tab of area.tabs){
   const path=activeLeaf(tab).cwd;
   add(tr('Вкладки'),tabTitle(tab),tab.pinned?'pin':tab.root.axis?'split':'terminal',
     spaceLabel(area)+'  ·  '+short(path),()=>activate(area,tab),'tab '+leaves(tab.root).map(n=>n.cwd).join(' '))
 }
 const command=(name,mark,key,fn,tags='')=>add(tr('Команды'),name,mark,key,typeof fn==='string'?()=>action(fn):fn,tags);
 command(tr('Новая вкладка'),'plus','⌘T','new','new tab');
 if(closedTabs.length)command(tr('Вернуть закрытую вкладку'),'restore','⌘⇧T','restore','restore reopen восстановить');
 command(tr('История команд'),'clock','⌘⇧F','history','поиск по выводу history');
 command(tr('Избранные команды'),'star','','favorites','избранное favorites');
 command(tr('Процессы проекта'),'pulse','⌘⌥J','jobs','jobs processes running процессы задачи');
 command(tr('Сценарии запуска'),'bolt','⌘⌥L','plans','launch plans workflows сценарии');
 command(tr('Команды пространства'),'pin',spaceLabel(s),'pins','pinned project favorites закреплённые');
 for(const item of s.pins||[])add(tr('Команды пространства'),item.name,'pin',spaceLabel(s),()=>insertSaved(item.cmd),'pin '+item.cmd);
 for(const plan of s.plans||[])add(tr('Сценарии запуска'),plan.name,'bolt',spaceLabel(s),()=>plansPanel(plan),'launch plan');
 command(tr('Локальные порты'),'ports','','ports','local ports localhost tcp сервер');
 if(v)command(tr('Скрипты проекта'),'play','⌘⌥R','scripts','project scripts tasks run npm pnpm yarn bun make just запустить задачи');
 command(tr('Недавние проекты'),'clock','⌘⌥O','recentProjects','recent projects folders папки');
 command(tr('Шаблоны вкладок'),'split','','templates','template layout раскладка');
 command(tr('Недавние пространства'),'box','⌘⌥P','switch','проекты recent');
 command($('#unfloat').hidden?tr('Плавающее окно'):tr('Вернуть размер окна'),'expand','⌘⌥↩','float','float spotlight окно');
 if(v)command(tr('Файлы и папки'),'folder','⌘⇧O','browse','files путь quick look');
 command(tr('Новое пространство'),'folder','⌘⇧N','space','проект project workspace');
 command(tr('Открыть папку во вкладке'),'folder','⌘O','open','open');
 if(v?.branch)command('Git Worktrees','branch',v.branch,()=>{gitPanel(v);if(gitDialog)gitDialog.tab='worktrees'},'рабочие папки git workspace ветки');
 if(v?.branch)command(tr('Изменения и ветки Git'),'branch',v.branch,'git','branches switch status переключить ветку');
 if(t){
   command(t.pinned?tr('Открепить вкладку'):tr('Закрепить вкладку'),'pin','','pin','pin unpin');
   command(tr('Дублировать вкладку'),'copy','','duplicate','duplicate');
   command(tr('Переместить вкладку'),'move','⌘⇧M','move','move');
   command(tr('Переименовать вкладку'),'rename','⌘⇧R','rename','rename');
   command(tr('Разделить слева направо'),'split','⌘D','horizontal','split');
   command(tr('Разделить сверху вниз'),'vertical','⌘⇧D','vertical','split');
   command(tr('Найти в выводе'),'search','⌘F','search','find search поиск');
   command(tr('Открыть папку в Finder'),'folder','',()=>post('reveal',{id:v.n.id}));
   command(tr('Очистить экран'),'x','⌘K','clear','clear');
   command(tr('Закрыть панель или вкладку'),'x','⌘W','close','close');
   if(t.root.axis)command(zoomedTabs.has(t)?tr('Вернуть раскладку'):tr('Развернуть панель'),zoomedTabs.has(t)?'shrink':'expand','⌘↩','zoom','pane zoom restore maximize');
   if(t.root.axis)command(tr('Закрыть вкладку'),'x','⌘⇧W','closeTab','close tab')
 }
 command(tr('Настроить пространство'),'settings',spaceLabel(s),()=>editSpace(s),'workspace проект');
 command(model.rail?tr('Скрыть боковую панель'):tr('Показать боковую панель'),'sidebar','⌘B','sidebar','sidebar');
 command(zen?tr('Выйти из режима дзен'):tr('Включить режим дзен'),'zen','⌘⇧↩','zen','zen');
 command(tr('Показать приветствие'),'terminal','','welcome','тихий старт первый запуск welcome');
 if(v?.blocks.canPeek)command(v.blocks.hasPeek?tr('Закрыть Peek'):tr('Открыть в Peek'),'external','',()=>v.blocks.peek(),'peek detach floating блок окно');
 if(v?.blocks.available){
   if(v.blocks.hasLens)command(tr('Открыть вывод в Lens'),'lens','',()=>v.blocks.openLens(),'lens json docker output');
   command(tr('Предыдущая команда'),'up','⌘↑','blockPrev','previous command');
   command(tr('Следующая команда'),'down','⌘↓','blockNext','next command');
   command(tr('Свернуть или раскрыть вывод'),'terminal','','blockToggle','блоки команд fold');
   command(tr('Копировать вывод команды'),'copy','','blockCopy','copy output');
   if(v.blocks.reviewing)command(tr('Развернуть все результаты'),'restore','Esc','blockExpand','expand')
 }
 command(tr('Настройки'),'settings','⌘,','prefs','preferences settings');
 for(const [key,[label,tags]] of Object.entries(settingsCatalog)){
   add(tr('Настройки'),tr(label),'settings','',()=>preferences(key),tags+' '+label)
 }
 for(const path of model.recentProjects) add(tr('Недавние проекты'),base(path),'folder',short(path),()=>openRecent(path),'recent project '+path);
 return rows
}
function commandPalette(){
 hideWelcome();endSearch(false);
 const form=modal(tr('Палитра команд'),'search'),head=el('div','palette-head'),list=el('div','results');
 form.classList.add('commands');form.querySelector('h2').hidden=true;
 const entries=paletteEntries(),input=textInput('',tr('Вкладки, пространства и команды'));
 input.id='command-query';input.setAttribute('role','combobox');input.setAttribute('aria-label',tr('Поиск команд'));
 input.setAttribute('aria-controls','palette-list');input.setAttribute('aria-expanded','true');
 list.id='palette-list';list.setAttribute('role','listbox');
 head.append(icon('search'),input,button('esc',dismiss,'','esc'));
 form.append(head,list);
 const help=el('div','palette-help');help.append(el('span','',tr('↑ ↓   Выбрать')),el('span','',tr('↵   Открыть')));
 form.append(help);
 let index=0,options=[],visible=[];
 function select(i,scroll=true){
   if(!options.length)return;
   options[index]?.setAttribute('aria-selected','false');
   index=(i+options.length)%options.length;
   const node=options[index];node.setAttribute('aria-selected','true');
   input.setAttribute('aria-activedescendant',node.id);
   if(scroll)node.scrollIntoView({block:'nearest'})
 }
 function run(i){
   const entry=visible[i];if(!entry)return;
   dismiss();entry.run()
 }
 const normal=s=>s.toLowerCase().replaceAll('ё','е');
 function update(){
   list.replaceChildren();input.removeAttribute('aria-activedescendant');index=0;options=[];
   const words=normal(input.value.trim()).split(/\s+/);
   visible=entries.filter(item=>{
     const lookup=normal([item.name,item.tags,item.hint,item.group].join(' '));
     return words.every(w=>lookup.includes(w))
   });
   if(!visible.length){list.append(el('p','no-match',tr('Ничего не найдено')));return}
   let group;
   visible.forEach((item,i)=>{
     if(group!==item.group){group=item.group;list.append(el('div','palette-group',group))}
     const opt=button(item.name,()=>run(i),item.mark,'result');
     opt.id='result-'+i;opt.setAttribute('role','option');opt.tabIndex=-1;
     if(item.hint){opt.append(el('small','',item.hint));opt.title=item.hint}
     opt.onpointermove=()=>select(i,false);opt.onmousedown=e=>e.preventDefault();
     options.push(opt);list.append(opt)
   });
   list.scrollTop=0;select(0,false)
 }
 form.onsubmit=e=>{e.preventDefault();run(index)};
 input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(index+(e.key==='ArrowDown'?1:-1))}
   if(e.key==='Enter'){e.preventDefault();run(index)}
 };
 input.oninput=update;update();input.focus()
}
