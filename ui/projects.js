'use strict';

// Only explicit folder opens enter the local list. Shell output, cd and
// restored panes never populate it. The existing workspace switcher is separate.
function validProject(path){
 return typeof path==='string'&&path.startsWith('/')&&path!=='/'&&path!==home&&!path.includes('\0')
}
function rememberProject(path){
 if(!validProject(path)||model.recentProjects[0]===path)return;
 model.recentProjects=[path,...model.recentProjects.filter(p=>p!==path)].slice(0,12);
 save()
}
function forgetProject(path){
 model.recentProjects=model.recentProjects.filter(p=>p!==path);save()
}
async function openRecent(folder,list){
 const result=await nativeQuery('project',{folder});
 if(list&&!list.isConnected)return;
 if(result.error){notice(result.error);return}
 if(list)dismiss();
 launchRequest({mode:'open',path:result.path})
}
function projectPicker(title,mark,hint){
 hideWelcome();endSearch(false);
 const form=modal(title,mark);
 form.classList.add('project-picker');
 const input=textInput('',hint),list=el('div','project-list');
 const search=el('div','project-search');
 input.setAttribute('aria-label',hint);
 search.append(icon('search'),input);
 form.append(search,list);input.focus();
 return {form,input,list,search}
}
function recentProjects(){
 const {form,input,list}=projectPicker(tr('Недавние проекты'),'clock',tr('Название или путь'));
 const foot=el('div','inline-actions'),clear=button(tr('Очистить список'),()=>{
   model.recentProjects=[];save();draw()
 },'trash','clear-recents');
 const browse=button(tr('Открыть папку…'),()=>{dismiss();action('open')},'folder','primary');
 foot.append(clear,el('div','spacer'),browse);form.append(foot);
 let rows=[],index=0;
 function select(i){
   if(!rows.length)return;
   index=(i+rows.length)%rows.length;
   rows.forEach((row,n)=>row.setAttribute('aria-current',String(n===index)));
   rows[index].scrollIntoView({block:'nearest'})
 }
 function draw(){
   list.replaceChildren();rows=[];clear.hidden=!model.recentProjects.length;
   const query=input.value.trim().toLowerCase();
   for(const path of model.recentProjects){
     if(!path.toLowerCase().includes(query)&&!short(path).toLowerCase().includes(query))continue;
     const row=el('div','recent-row'),labels=el('span','row-label');
     labels.append(el('b','',base(path)),el('small','',short(path)));
     const open=button('',()=>openRecent(path,list),'folder','project-open');
     open.title=path;open.append(labels);
     const remove=iconAction(tr('Убрать из недавних'),'x',()=>{forgetProject(path);draw()},'forget-project');
     remove.setAttribute('aria-label',tr('Убрать из недавних')+' · '+base(path));
     row.append(open,remove);rows.push(row);list.append(row)
   }
   if(!rows.length)list.append(el('div','no-match',model.recentProjects.length?tr('Ничего не найдено'):tr('Здесь появятся проекты, открытые через yatt, Finder или «Открыть папку».')));
   input.focus();select(0)
 }
 input.oninput=draw;
 input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(index+(e.key==='ArrowDown'?1:-1))}
   if(e.key==='Enter'){e.preventDefault();rows[index]?.querySelector('.project-open').click()}
 };
 draw()
}
async function projectScripts(){
 const view=activeView();if(!view)return;
 const {form,input,list,search}=projectPicker(tr('Скрипты проекта'),'play',tr('Найти скрипт или цель'));
 const path=el('div','project-path',short(view.n.cwd));
 form.querySelector('h2').append(path);
 const message=el('div','no-match',tr('Ищем скрипты…'));list.append(message);
 const id=view.n.id,result=await nativeQuery('project',{id});
 if(!list.isConnected)return;
 if(result.error||!result.tasks?.length){
   message.textContent=result.error||(result.files?.length?tr('Не найдено доступных скриптов без параметров.'):tr('В проекте нет package.json, Makefile или justfile.'));
   search.hidden=true;form.append(button(tr('Готово'),dismiss,'','primary'));form.lastChild.focus();return
 }
 const root=result.root;
 path.textContent=short(root);path.title=root;
 const preview=el('div','script-preview'),command=el('code'),detail=el('div');
 const foot=el('div','inline-actions'),side=button(tr('В панели'),()=>run(true),'split','run-side');
 const tab=button(tr('В новой вкладке'),()=>run(false),'play','primary run-tab');
 const warning=el('small','',tr('Запускай скрипты только из доверенных проектов.'));
 const full=leaves(view.t.root).length>=8;
 if(full)side.title=tr('В одной вкладке помещается до восьми панелей');
 preview.append(command,detail);foot.append(warning,el('div','spacer'),side,tab);form.append(preview,foot);
 let index=0,rows=[],tasks=[],pending=false;
 function select(i){
   const has=!!rows.length;
   preview.hidden=!has;tab.disabled=!has||pending;side.disabled=tab.disabled||full;
   if(!has)return;
   index=(i+rows.length)%rows.length;
   rows.forEach((row,n)=>row.setAttribute('aria-pressed',String(n===index)));
   const task=tasks[index];
   command.textContent=task.command;detail.textContent=task.detail;detail.hidden=!task.detail;
   rows[index].scrollIntoView({block:'nearest'})
 }
 function draw(){
   const query=input.value.toLowerCase().trim();
   tasks=result.tasks.filter(t=>(t.command+' '+t.source).toLowerCase().includes(query));
   list.replaceChildren();
   rows=tasks.map((task,i)=>{
     const row=button(task.name,()=>{if(!pending){select(i);input.focus()}},'','script-row');
     row.append(el('small','',task.source));row.title=task.command;
     row.tabIndex=-1;list.append(row);return row
   });
   if(!rows.length)list.append(el('div','no-match',tr('Ничего не найдено')));
   select(0)
 }
 async function run(pane){
   if(pending||!tasks[index]||(pane&&full))return;
   pending=true;input.disabled=true;select(index);
   const answer=await nativeQuery('project',{id,root,selected:tasks[index]});
   if(!list.isConnected)return;
   if(answer.error||!answer.ticket||activeView()!==view){
     pending=false;input.disabled=false;select(index);input.focus();
     notice(answer.error||tr('Не удалось запустить скрипт.'));return
   }
   dismiss();rememberProject(root);
   if(pane)split('horizontal',root,answer.ticket);
   else addTab(root,space(),false,answer.ticket);
   plannedCommands.set(activeLeaf(),tasks[index].command)
 }
 input.oninput=draw;
 input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();select(index+(e.key==='ArrowDown'?1:-1))}
   if(e.key==='Enter'){e.preventDefault();run(e.shiftKey)}
 };
 draw()
}
