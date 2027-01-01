'use strict';

// CLI and Finder share the same navigation rules. No command text enters a PTY.
function launchRequest(d){
 if(d.mode==='float')return;
 if(!$('#shade').hidden){
   notice(tr('Сначала закрой диалоговое окно.'));return
 }
 hideMenu();hideWelcome();
 if(d.mode==='ports'){action('ports');return}
 if(d.mode==='workspace'){
   const match=model.spaces.find(s=>spaceLabel(s).toLowerCase()===d.name.toLowerCase());
   if(match)activate(match);else notice(tr('Пространство не найдено'));
   return
 }
 const path=d.path;
 if(!path)return;
 if(d.mode==='create'){editSpace(null,[],path);return}
 rememberProject(path);
 if(d.mode==='tab'){addTab(path);return}
 if(d.mode==='split'){split('horizontal',path);return}
 const project=recentSpaces().find(s=>s.id!=='general'&&s.dir===path);
 if(project){
   if(project.tabs.length)activate(project);else addTab(path,project);
   return
 }
 for(const s of recentSpaces()){
   for(const t of s.tabs){
     const n=leaves(t.root).find(n=>n.cwd===path&&!terminals.get(n.id)?.exited);
     if(n){focusById(n.id);return}
   }
 }
 addTab(path)
}

function conflictingPort(output){
 const hit=output.match(/\bport\s+(\d{1,5})\s+(?:is\s+)?(?:already\s+)?in use\b/i)
   ||output.match(/(?:EADDRINUSE|address already in use)[^\n]{0,100}?(?::|port\s+)(\d{1,5})\b/i);
 const n=Number(hit?.[1]);
 return n>0&&n<=65535?n:0
}

function listenerLabel(row){
 const host=row.address==='*'?'localhost':row.address;
 return host+':'+row.port
}
let portCountTimer,portSnapshot=0;
function updatePortBadge(v){
 const port=!v?.running&&!v?.exited&&v?.lastResult?.port;
 const icon=$('#ports'),value=String(port||portSnapshot||'');
 if(icon.lastChild.textContent!==value)icon.lastChild.textContent=value;
 icon.title=port?tr('Открыть порт {0}',port):tr('Локальные порты');
 icon.classList.toggle('danger',!!port)
}
function portPanel(port=0){
 const form=modal(tr('Локальные порты'),'ports');
 form.classList.add('port-panel');
 const head=form.querySelector('h2'),filter=textInput(port?String(port):'',tr('Порт, процесс или папка'));
 const list=el('div','port-list'),message=el('div','port-note');
 const refresh=iconAction(tr('Обновить'),'restore',load);
 head.append(el('div','spacer'),refresh,iconAction(tr('Закрыть'),'x',dismiss));
 filter.setAttribute('aria-label',filter.placeholder);filter.type='text';
 form.append(filter,message,list);
 let items=[],expanded=null;
 function show(){
   list.replaceChildren();
   const query=filter.value.trim().toLowerCase();
   const visible=items.filter(r=>port&&query===String(port)?r.port===port:[r.port,r.process,r.cwd,r.address,r.pid,r.title].join(' ').toLowerCase().includes(query));
   if(!visible.length)list.append(el('div','no-match',items.length?tr('Ничего не найдено'):tr('Нет открытых портов')));
   for(const local of [true,false]){
     const rows=visible.filter(r=>local===r.local);
     if(!rows.length)continue;
     list.append(el('div','palette-group',local?tr('Текущее пространство'):tr('Другие процессы')));
     for(const r of rows){
       const entry=el('div','port-row'),address=listenerLabel(r),open=r===expanded;
       const details=button('',()=>{expanded=open?null:r;show()},'','port-detail');
       details.setAttribute('aria-expanded',String(open));details.title=address+' · PID '+r.pid;
       details.append(el('b','port-number',r.port),el('span','',r.process),el('small','',r.title||base(r.cwd||'/')),icon(open?'up':'down'));
       entry.append(details);
       if(r.pane)entry.append(iconAction(tr('Перейти во вкладку'),'terminal',()=>{
         dismiss();if(!focusById(r.pane))notice(tr('Сеанс завершён'))
       },'port-jump'));
       entry.append(iconAction(tr('Скопировать адрес'),'copy',()=>{
         post('copy',{text:address});notice(tr('Адрес скопирован'))
       }));
       // Avoid opening databases or remote hosts. Only local loopback/wildcard bindings.
       if(['*','[::1]','[::]','0.0.0.0','127.0.0.1'].includes(r.address)&&
           !/^(?:postgres|redis|mysqld|mongod|sshd)/i.test(r.process)){
         const url='http://'+(['[::]','0.0.0.0'].includes(r.address)?'localhost:'+r.port:address);
         entry.append(iconAction(tr('Открыть в браузере'),'external',()=>post('link',{text:url})))
       }
       list.append(entry);
       if(!open)continue;
       const info=el('div','port-info');
       const age=Math.max(0,Date.now()-r.since*1000);
       info.append(el('b','',address+'   ·   PID '+r.pid+'   ·   '+duration(age)));
       if(r.cwd)info.append(el('small','',short(r.cwd)));
       if(r.pane){
         const stop=button(tr('Остановить…'),async()=>{
           stop.disabled=true;
           const result=await nativeQuery('ports',{...r,stop:true});
           if(!info.isConnected)return;
           stop.disabled=false;
           if(result.error)message.textContent=result.error;
           if(result.sent){
             message.textContent=tr('Запрос на остановку отправлен');
             setTimeout(()=>{if(list.isConnected)load()},450)
           }
         },'stop','danger');
         info.append(stop)
       }
       list.append(info)
     }
   }
 }
 async function load(){
   if(refresh.disabled)return;
   refresh.disabled=true;expanded=null;items=[];list.replaceChildren();
   message.textContent=tr('Проверяю локальные порты…');
   const result=await nativeQuery('ports',{});
   if(!list.isConnected)return;
   refresh.disabled=false;message.textContent=result.error||'';
   if(result.error)return;
   items=result.items;
   for(const r of items){
     const view=terminals.get(r.pane),tab=view?.t;
     r.local=!!tab&&space().tabs.includes(tab);
     r.title=tab?tab.name||base(view.n.cwd):''
   }
   portSnapshot=new Set(items.map(r=>r.port)).size;
   updatePortBadge(activeView());
   clearTimeout(portCountTimer);
   portCountTimer=setTimeout(()=>{portSnapshot=0;updatePortBadge(activeView())},60000);
   if(port)expanded=items.find(r=>r.port===port);
   show()
 }
 filter.oninput=show;filter.focus();filter.select();load()
}

function drawWorktrees(list,panel,g){
 if(!g.worktrees?.length){
   list.append(el('div','git-note',tr('Не удалось получить список рабочих папок. Проверь версию Git.')));return
 }
 const ctx={id:panel.view.n.id,root:g.root,branch:g.branch,source:space(),branches:g.branches,trees:g.worktrees};
 const create=button(tr('Новая рабочая папка…'),()=>newWorktree(ctx),'plus','wt-add');
 create.disabled=!g.branches?.length;
 list.append(create);
 for(const tree of g.worktrees){
   const current=tree.path===g.root,box=el('div','wt-row');
   const jump=button('',()=>openWorktree(ctx,tree,jump),current?'check':'folder','git-record');
   const label=el('span','row-label'),name=tree.name||tree.head?.slice(0,8)||base(tree.path);
   label.append(el('b','',name),el('small','',short(tree.path)));
   jump.title=tree.path;jump.disabled=current||!!tree.missing;jump.append(label);
   box.append(jump);
   const tag=tree.missing?tr('Недоступна'):tree.locked?tr('Защищена'):current?tr('Открыто'):tree.main?tr('Основная'):'';
   if(tag)box.append(el('small','wt-tag',tag));
   else if(tree.name)box.append(iconAction(tr('Удалить рабочую папку…'),'trash',()=>removeWorktree(ctx,tree),'wt-remove'));
   list.append(box)
 }
}
function treeQuery(ctx,kind,data){
 return nativeQuery('worktree',{id:ctx.id,branch:ctx.branch,root:ctx.root,kind,...data})
}
async function openWorktree(ctx,tree,button){
 button.disabled=true;
 const result=await treeQuery(ctx,'open',tree);
 if(!button.isConnected)return;
 button.disabled=false;
 if(result.error){notice(result.error);return}
 hideMenu();
 if(tree.main)launchRequest({mode:'open',path:tree.path});
 else activateTree(ctx,tree)
}
function activateTree(ctx,tree,inherit=false){
 rememberProject(tree.path);
 const project=model.spaces.find(s=>s.id!=='general'&&s.dir===tree.path);
 if(project){
   if(project.tabs.length)activate(project);else addTab(tree.path,project,false);
   return
 }
 const prefix=base(ctx.trees[0].path)+' · '+(tree.name||tree.head.slice(0,8));
 let name=prefix;
 for(let i=2;model.spaces.some(s=>spaceLabel(s).toLowerCase()===name.toLowerCase());i++)name=prefix+' '+i;
 const source=ctx.source;
 const s={id:uid(),name,dir:tree.path,icon:'branch',color:model.spaces.length%projectColors.length,
   tabs:[],active:'',worktree:true,overrides:{...source.overrides}};
 model.spaces.push(s);model.rail=true;setZen(false);
 if(inherit&&source.tabs.length){
   // Only carry tabs from this repository. No startup commands or other projects.
   const tabs=snapshotTabs(source).filter(t=>leaves(t.root).some(n=>insideTree(n.cwd,ctx.root)));
   for(const tab of tabs)for(const leaf of leaves(tab.root)){
     if(!insideTree(leaf.cwd,ctx.root))leaf.cwd=ctx.root
   }
   if(tabs.length){applyTemplate(s,{dir:ctx.root,tabs});return}
 }
 addTab(s.dir,s,false)
}
function insideTree(path,root){return path===root||path.startsWith(root+'/')}
function worktreeForm(ctx,title,mark){
 const form=modal(title,mark);
 form.classList.add('wt-form');
 const error=el('div','wt-error danger');
 error.setAttribute('role','alert');
 const submit=(label,kind,values,done)=>{
   form.append(error);
   const ok=actions(form,label,()=>{
     if(ok.disabled)return false;
     const data=values();
     if(!data)return false;
     ok.disabled=true;error.textContent=tr('Git выполняет операцию…');
     treeQuery(ctx,kind,data).then(result=>{
       if(!ok.isConnected){notice(result.error||tr('Рабочие папки обновлены'));return}
       ok.disabled=false;
       if(result.error){error.textContent=result.error;return}
       dismiss();done(result)
     });
     return false
   },kind==='remove');
   return ok
 };
 return {form,submit,error}
}
function newWorktree(ctx){
 const {form,submit}=worktreeForm(ctx,tr('Новая рабочая папка'),'branch');
 const unused=ctx.branches.filter(name=>!ctx.trees.some(t=>t.name===name));
 const type=optionList([['new',tr('Новая ветка')],['existing',tr('Существующая ветка')]],'new',tr('Ветка Git'));
 type.options[1].disabled=!unused.length;
 const branches=list=>list.map(name=>[name,name]);
 const existing=optionList(branches(unused),unused[0],tr('Существующая ветка'));
 const from=optionList(branches(ctx.branches),ctx.branches.includes(ctx.branch)?ctx.branch:ctx.branches[0],tr('Базовая ветка'));
 const name=textInput('','feature/auth');name.maxLength=200;name.setAttribute('aria-label',tr('Новая ветка'));
 const main=ctx.trees[0].path;
 let parent=main.slice(0,main.lastIndexOf('/'))||'/';
 const folder=button('',()=>chooseFolder(parent,path=>{parent=path;update()}),'folder','selectfolder');
 const location=el('span');folder.append(location,el('small','',tr('Выбрать…')));
 const copy=el('input','pref-switch');copy.type='checkbox';
 const inherit=el('label','wt-inherit');
 inherit.append(el('span','',tr('Скопировать раскладку проекта')),copy);
 const line=el('div','inline-actions'),baseRow=field(tr('Базовая ветка'),from);
 line.append(type,name,existing);
 const branch=()=>type.value==='new'?name.value.trim():existing.value;
 const target=()=>parent.replace(/\/$/,'')+'/'+base(main)+'-'+branch().replaceAll('/','-');
 function update(){
   name.hidden=baseRow.hidden=type.value!=='new';existing.hidden=!name.hidden;
   folder.title=target();location.textContent=short(folder.title);
   ok.disabled=!branch()
 }
 form.append(field(tr('Ветка Git'),line),baseRow,field(tr('Папка'),folder),inherit,
   el('p','help',tr('Вкладки откроются в новых сеансах. Команды не повторяются.')));
 const ok=submit(tr('Создать'),'add',()=>({path:target(),name:branch(),create:type.value==='new',base:from.value}),
   result=>activateTree(ctx,result,copy.checked));
 name.oninput=existing.onchange=type.onchange=update;update();name.focus()
}
function removeWorktree(ctx,tree){
 const {form,submit,error}=worktreeForm(ctx,tr('Удалить рабочую папку?'),'trash');
 form.append(el('p','',tree.path),el('p','help',tr('Git удалит папку с диска. Ветка «{0}» сохранится. Закрой вкладки этой папки перед удалением.',tree.name)));
 submit(tr('Удалить'),'remove',()=>{
   if(model.spaces.some(s=>s.tabs.some(t=>leaves(t.root).some(n=>insideTree(n.cwd,tree.path))))){
     error.textContent=tr('Сначала закрой вкладки этой рабочей папки.');return
   }
   return tree
 },()=>{
   model.spaces=model.spaces.filter(s=>!(s.worktree&&s.dir===tree.path&&!s.tabs.length));
   forgetProject(tree.path);rememberSpace(space());render();notice(tr('Рабочая папка удалена'))
 })
}
