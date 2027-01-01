'use strict';
const statusItems={cwd:'Папка',branch:'Ветка Git',ports:'Локальные порты',elapsed:'Длительность команды',badge:'Пространство',shell:'Оболочка',grid:'Размер терминала'};
const overrideItems={
 blockStyle:['Блоки команд',[['line','Линия'],['section','Секция']]],
 fetchMode:['yattfetch',[['off','Выкл.'],['mini','Мини'],['normal','Обычный'],['full','Полный']]],
 shellTheme:['Приглашение',[['yatt','Стрелка yatt'],['zsh','Моя тема zsh']]]
};
function initExtras(){
 const list=k=>Array.isArray(model[k])?model[k]:[];
 model.favorites=list('favorites').filter(f=>f&&safeLine(f.cmd)&&typeof f.name==='string');
 model.templates=list('templates').filter(t=>t&&typeof t.name==='string'&&Array.isArray(t.tabs));
 model.recentProjects=[...new Set(list('recentProjects').filter(validProject))].slice(0,12);
 model.recent=list('recent').filter(id=>model.spaces.some(s=>s.id===id));
 rememberSpace(space());
 model.prefs.hiddenStatus=Array.isArray(model.prefs.hiddenStatus)?model.prefs.hiddenStatus.filter(k=>Object.hasOwn(statusItems,k)):[];
 for(const s of model.spaces){
   s.pins=(Array.isArray(s.pins)?s.pins:[]).filter(f=>f&&safeLine(f.cmd)&&safeLine(f.name)).slice(0,200);
   s.plans=(Array.isArray(s.plans)?s.plans:[]).filter(validPlan).slice(0,30);
   for(const [key,[,options]] of Object.entries(overrideItems))
     if(s.overrides&&!options.some(([id])=>s.overrides[key]===id))delete s.overrides[key]
 }
}
function rememberSpace(s){
 model.recent=[s.id,...model.recent.filter(id=>id!==s.id&&model.spaces.some(x=>x.id===id))]
}
function workspaceOptions(current,form){
 const section=el('details','overrides'),selects={};
 const summary=el('summary');
 summary.append(icon('settings'),el('span','',tr('Настройки проекта')),el('div','spacer'),icon('next'));
 section.append(summary);
 for(const [k,[name,options]] of Object.entries(overrideItems)){
   const select=optionList([['',tr('Как в yatt')],...options.map(([id,text])=>[id,tr(text)])],current.overrides?.[k]||'',tr(name));
   select.dataset.override=k;selects[k]=select;
   const line=el('label');line.append(el('span','',tr(name)),select);section.append(line)
 }
 section.append(el('small','',tr('Приглашение и yattfetch применяются в новых сеансах.')));
 form.append(section);
 section.ontoggle=()=>{if(section.open)section.scrollIntoView({block:'nearest'})};
 return ()=>Object.fromEntries(Object.entries(selects).filter(([,n])=>n.value).map(([k,n])=>[k,n.value]))
}
function projectSetting(key,s=space()){
 const val=s.overrides?.[key];
 return val?(key==='shellTheme'?val==='zsh':val):model.prefs[key]
}
function updateBar(){
 for(const key of Object.keys(statusItems))$('#'+key).classList.toggle('status-off',model.prefs.hiddenStatus.includes(key));
 $('footer').classList.toggle('empty-bar',model.prefs.hiddenStatus.length===Object.keys(statusItems).length)
}
function interfaceOptions(section,toggle){
 toggle(section,'floatShortcut',tr('Плавающее окно'),tr('При быстром вызове через ⌥ Пробел открывать терминал поверх других окон.'));
 section.append(el('div','palette-group',tr('Строка состояния')));
 for(const [key,title] of Object.entries(statusItems)){
   const row=el('label','pref-row'),box=el('input','pref-switch');
   box.type='checkbox';box.dataset.status=key;box.setAttribute('role','switch');
   box.checked=!model.prefs.hiddenStatus.includes(key);
   box.onchange=()=>{
     model.prefs.hiddenStatus=model.prefs.hiddenStatus.filter(x=>x!==key);
     if(!box.checked)model.prefs.hiddenStatus.push(key);
     updateBar();showElapsed(activeView());
     if(key==='branch'&&box.checked&&activeView())scheduleGit(activeView());
     save();requestAnimationFrame(fitAll)
   };
   row.append(el('span','pref-name',tr(title)),box);section.append(row)
 }
}
function recentSpaces(){
 const order=model.recent.map(id=>model.spaces.find(s=>s.id===id)).filter(Boolean);
 return [...order,...model.spaces.filter(s=>!order.includes(s))]
}
function recentSwitcher(){
 const form=modal(tr('Пространства'),'folder'),spaces=recentSpaces(),rows=[];
 for(const s of spaces){
   const b=button(spaceLabel(s),()=>{dismiss();activate(s)},s.icon,'choice');
   b.querySelector('svg').style.color=projectColor(s);
   b.append(el('small','',s===space()?tr('Открыто'):short(s.dir)));form.append(b);rows.push(b)
 }
 const create=button(tr('Создать пространство…'),()=>editSpace(),'plus','choice');
 form.append(create);rows.push(create);
 form.onkeydown=e=>{
   if(!['ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();rows[(rows.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+rows.length)%rows.length].focus()
 };
 (spaces.length>1?rows[1]:rows[0]).focus()
}
function templatePanel(){
 const s=space(),form=modal(tr('Шаблоны вкладок'),'split');
 form.classList.add('templates');
 const name=textInput('',tr('Название раскладки')),saveButton=button(tr('Сохранить'),null,'plus','primary');
 saveButton.type='submit';saveButton.disabled=!s.tabs.length;
 const line=el('div','inline-actions'),list=el('div','template-list');
 line.append(name,saveButton);
 form.append(line,el('p','help',tr('Сохраняются папки, имена вкладок и разделение панелей. Шаблон добавит вкладки к текущим. Команды не запускаются.')),list);
 function draw(){
   list.replaceChildren();
   if(!model.templates.length)list.append(el('p','no-match',tr('Сохрани текущую раскладку, чтобы использовать её снова.')));
   for(const tpl of model.templates){
     const row=el('div','template-row'),labels=el('span','row-label'),apply=button('',()=>{dismiss();applyTemplate(s,tpl)},'split','choice');
     labels.append(el('b','',tpl.name),el('small','',tr('Вкладок · ')+tpl.tabs.length+tr('     Панелей · ')+tpl.tabs.reduce((n,t)=>n+leaves(t.root).length,0)));
     apply.append(labels,icon('next'));apply.title=tr('Открыть раскладку');
     row.append(apply,iconAction(tr('Удалить шаблон'),'trash',()=>{
       const remove=button(tr('Удалить'),()=>{model.templates=model.templates.filter(t=>t!==tpl);save();draw()},'','danger');
       row.replaceChildren(el('span','',tpl.name),el('div','spacer'),button(tr('Отмена'),draw),remove)
     }));
     list.append(row)
   }
 }
 form.onsubmit=e=>{
   e.preventDefault();const title=name.value.trim();
   if(!title||!s.tabs.length){name.focus();return}
   if(model.templates.some(x=>x.name===title)){notice(tr('Это название уже занято'));return}
   if(model.templates.length>=50){notice(tr('В списке уже 50 шаблонов'));return}
   const tabs=snapshotTabs(s);
   model.templates.unshift({name:title,dir:s.dir,tabs});save();name.value='';draw()
 };
 draw();name.focus()
}
function snapshotTabs(s){
 const node=(n,t)=>n.axis?{axis:n.axis,ratio:n.ratio,a:node(n.a,t),b:node(n.b,t)}:{cwd:n.cwd,active:n.id===t.active};
 return s.tabs.map(t=>({name:t.name,pinned:!!t.pinned,active:t===activeTab(s),root:node(t.root,t)}))
}
function applyTemplate(s,tpl){
 function build(t){
   const tab={id:uid(),name:t.name,pinned:!!t.pinned};
   function node(n){
     if(n.axis)return {axis:n.axis,ratio:n.ratio,a:node(n.a),b:node(n.b)};
     const relative=n.cwd===tpl.dir||n.cwd.startsWith(tpl.dir+'/');
     const part=leaf(relative?s.dir+n.cwd.slice(tpl.dir.length):n.cwd);
     if(n.active)tab.active=part.id;
     return part
   }
   tab.root=node(t.root);tab.active||=leaves(tab.root)[0].id;return tab
 }
 const tabs=tpl.tabs.map(build);
 if(!tabs.length)return;
 s.tabs.push(...tabs);sortPinned(s);activate(s,tabs[tpl.tabs.findIndex(t=>t.active)]||tabs[0])
}
function animatePane(node,side){
 if(!node||reduceMotion.matches)return;
 node.animate([{opacity:.25,transform:side==='vertical'?'translateY(5px)':'translateX(5px)'},{opacity:1,transform:'none'}],
   {duration:160,easing:'cubic-bezier(.2,.7,.25,1)'})
}
