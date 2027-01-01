'use strict';
let gitView=null,gitDialog=null;
function showGit(v){
 const trigger=$('#branch'),diff=$('#changes'),tracking=$('#tracking');
 const focusChanged=gitView!==v;
 if(focusChanged&&gitView)clearTimeout(gitView.checkGit);
 gitView=v;
 if(focusChanged&&v&&!v.exited)scheduleGit(v);
 trigger.hidden=!v?.branch||v.exited;
 if(trigger.hidden){
   if(gitDialog)hideMenu();
   if(v)v.git=null;
   return
 }
 const key=v.n.cwd+'\n'+v.branch;
 if(key!==v.gitKey){
   v.gitKey=key;v.git=null;
   if(gitDialog?.view===v&&!v.switching)hideMenu()
 }
 const g=v.git;
 trigger.querySelector('span').textContent=v.branch;
 diff.hidden=!g?.count;diff.textContent=g?.count||'';
 tracking.hidden=!(g?.ahead||g?.behind);
 tracking.textContent=[g?.ahead?'↑'+g.ahead:'',g?.behind?'↓'+g.behind:''].filter(Boolean).join(' ');
 trigger.title=[v.branch,g?.count!=null?tr('Изменено файлов — ')+g.count:'',tracking.textContent,g?.upstream||'',g?.last?[g.last.id.slice(0,8),g.last.subject,g.last.author,g.last.date].join(' · '):'',tr('Открыть Git')].filter(Boolean).join(' · ');
 if(!g&&!v.gitPending&&!v.checkGit)queryGit(v)
}
function queryGit(v,panel=false,target=''){
 if(!v||v.exited||!v.branch||v.switching||(!panel&&v.gitPending))return;
 if(!panel&&(document.hidden||model.prefs.hiddenStatus.includes('branch')))return;
 clearTimeout(v.checkGit);v.checkGit=null;
 v.gitPending=uid();v.switching=!!target;
 post('gitQuery',{id:v.n.id,token:v.gitPending,panel,text:target,root:v.git?.root||'',branch:v.branch})
}
function scheduleGit(v){
 clearTimeout(v.checkGit);
 v.checkGit=setTimeout(()=>{
   v.checkGit=null;
   if(v!==activeView()||v.exited||document.hidden)return;
   post('check',{id:v.n.id,refresh:!v.branch});
   if(!gitDialog)queryGit(v)
 },260)
}
// Full file, branch and revision lists are only needed while the menu is open.
function releaseGitLists(g){
 if(g){delete g.files;delete g.branches;delete g.commits;delete g.stashes;delete g.worktrees}
}
function receiveGit(v,d){
 if(v.gitPending!==d.token)return;
 const switching=v.switching;
 v.gitPending=null;v.switching=false;
 const g=d.result,dialog=gitDialog?.view===v?gitDialog:null;
 if(g.switched)notice(tr('Текущая ветка · ')+g.switched);
 if(switching&&g.error&&!dialog)notice(g.error);
 if(d.cwd!==v.n.cwd){if(dialog)hideMenu();if(v===activeView())scheduleGit(v);return}
 if(g.error&&dialog&&v.git?.branches&&!g.switched){
   dialog.error=g.error;dialog.confirm=null;dialog.loading=false;drawGit(dialog);return
 }
 if(!dialog){
   releaseGitLists(g);
   if(g.error)post('check',{id:v.n.id,refresh:true})
 }
 v.git=g;
 if(g.branch){v.branch=g.branch;v.gitKey=v.n.cwd+'\n'+g.branch}
 if(v===activeView())showGit(v);
 if(dialog){
   if(g.switched&&!g.error){hideMenu();refocus();return}
   dialog.loading=false;dialog.error=g.error;drawGit(dialog)
 }
}
function gitPanel(v){
 if(!v.branch||v.exited)return;
 if(gitDialog?.view===v){hideMenu();refocus();return}
 hideMenu();
 const box=$('#menu');
 const panel={view:v,tab:'changes',loading:true,query:'',confirm:null};
 gitDialog=panel;
 box.classList.add('git-pop');box.setAttribute('role','dialog');box.setAttribute('aria-label','Git');
 box.hidden=false;
 menuCleanup=()=>{
   releaseGitLists(v.git);
   gitDialog=null;box.classList.remove('git-pop');box.removeAttribute('role');box.removeAttribute('aria-label')
 };
 drawGit(panel);queryGit(v,true)
}
function drawGit(panel){
 if(gitDialog!==panel)return;
 const box=$('#menu'),v=panel.view,g=v.git||{},tabs=el('div','git-tabs'),list=el('div','git-list');
 box.replaceChildren();
 const header=el('div','git-header'),name=el('strong','',v.branch);
 name.title=v.branch;
 header.append(icon('branch'),name);
 const refresh=button('',()=>{panel.loading=true;panel.error=null;panel.confirm=null;drawGit(panel);queryGit(v,true)},'restore');
 refresh.title=tr('Обновить');refresh.setAttribute('aria-label',refresh.title);refresh.disabled=panel.loading;
 header.append(refresh);box.append(header);
 if(panel.loading)box.append(el('div','git-note',v.switching?tr('Переключение ветки…'):tr('Читаю состояние Git…')));
 else{
   if(panel.error)box.append(el('div','git-note danger',panel.error));
   if(g.files){
     for(const [id,title] of [['changes',tr('Изменения · ')+g.count],['branches',tr('Ветки')],['commits',tr('Коммиты')],['stashes','Stash'],['worktrees','Worktrees']]){
       if(id==='branches'&&!g.branches)continue;
       const item=button(title,()=>{panel.tab=id;panel.confirm=null;panel.error=null;drawGit(panel)});
       item.setAttribute('aria-pressed',String(panel.tab===id));tabs.append(item)
     }
     box.append(tabs);
     if(panel.tab==='changes'){
       const summary=g.ahead==null?(g.upstream?tr('Связь с {0} потеряна',g.upstream):tr('Нет отслеживаемой ветки')):
         g.upstream+'     ↑ '+g.ahead+'   ↓ '+g.behind;
       const hint=el('div','git-ref',summary);hint.title=tr('Исходящие и входящие коммиты по локальным данным Git');
       box.append(hint);
       if(!g.count)list.append(el('div','git-note',tr('Нет изменений')));
       for(const file of g.files){
         const row=button('',()=>showPatch(panel,'file',file.path,file.path),'','git-file'),state=file.code.replaceAll('.','');
         const fileName=el('span','',file.path);fileName.dir='auto';row.title=file.path;
         row.append(el('b',/[DU]/.test(state)?'danger':/A|\?/.test(state)?'added':'',state),fileName);
         list.append(row)
       }
       if(g.files.length<g.count)list.append(el('div','git-note',tr('Показаны первые {0} файлов',g.files.length)))
     }else if(panel.tab==='worktrees'){
       drawWorktrees(list,panel,g)
     }else if(panel.tab==='commits'||panel.tab==='stashes'){
       const stash=panel.tab==='stashes',records=(stash?g.stashes:g.commits)||[];
       if(!records.length)list.append(el('div','git-note',stash?tr('Список stash пуст'):tr('Пока нет коммитов')));
       for(const [i,r] of records.entries()){
         const shortID=stash?'stash@{'+i+'}':r.id.slice(0,8);
         const row=button('',()=>showPatch(panel,stash?'stash':'commit',r.id,r.subject),'','git-record');
         const label=el('span','row-label');
         label.append(el('b','',r.subject),el('small','',shortID+'  ·  '+r.author+'  ·  '+r.date));
         row.append(label,icon('next'));row.title=r.subject;list.append(row)
       }
     }else if(panel.confirm){
       const target=panel.confirm;
       const prompt=el('div','git-note',tr('Переключиться на «{0}»?',target));
       if(g.count)prompt.append(el('p','',tr('Совместимые изменения перейдут в эту ветку. При конфликте Git отменит переключение.')));
       const actions=el('div','git-tabs');
       const cancel=button(tr('Назад'),()=>{panel.confirm=null;drawGit(panel)});
       const accept=button(tr('Переключить'),()=>{
         panel.loading=true;panel.error=null;
         queryGit(v,true,target);drawGit(panel)
       },'','primary');
       actions.append(cancel,accept);list.append(prompt,actions)
     }else{
       const input=textInput(panel.query,tr('Найти локальную ветку'));input.maxLength=256;
       const fill=()=>{
         panel.query=input.value;
         list.replaceChildren();
         for(const branch of g.branches){
           if(!branch.toLowerCase().includes(panel.query.toLowerCase()))continue;
           const item=button(branch,()=>{panel.confirm=branch;panel.error=null;drawGit(panel)},branch===v.branch?'check':'branch');
           item.disabled=branch===v.branch;item.title=branch;list.append(item)
         }
         if(!list.children.length)list.append(el('div','git-note',g.branches.length?tr('Ветка не найдена'):tr('Пока нет локальных веток')))
       };
       input.oninput=fill;fill();box.append(input);
       requestAnimationFrame(()=>{if(input.isConnected)input.focus()})
     }
     box.append(list)
   }
 }
 const rect=$('#branch').getBoundingClientRect();
 box.style.left=clamp(rect.width?rect.left:16,8,innerWidth-box.offsetWidth-8)+'px';
 box.style.top='auto';box.style.bottom=(zen||!rect.width?16:innerHeight-rect.top+8)+'px'
}

async function showPatch(panel,kind,key,name){
 const v=panel.view,root=v.git.root;
 const form=modal(tr('Изменения'),'branch');form.classList.add('reader');
 const back=iconAction(tr('Вернуться к списку'),'back',()=>{
   dismiss();
   if(activeView()===v&&v.git?.root===root){
     gitPanel(v);if(gitDialog)gitDialog.tab=panel.tab
   }
 });
 const head=el('div','inline-actions'),heading=el('b','',name);
 heading.title=name;
 head.append(back,heading,el('div','spacer'),iconAction(tr('Закрыть'),'x',dismiss));
 const pre=el('pre','patch',tr('Читаю изменения…'));
 form.querySelector('h2').className='sr-only';form.append(head,pre);back.focus();
 const message=await nativeQuery('gitDetail',{id:v.n.id,kind,text:key,root});
 if(!pre.isConnected)return;
 if(message.error){pre.textContent=message.error;return}
 pre.replaceChildren();
 if(!message.sections.length)pre.textContent=tr('Нет текстовых изменений');
 const fragment=document.createDocumentFragment();
 for(const part of message.sections){
   fragment.append(el('b','diff-header',part.name));
   const lines=part.patch.split('\n');
   for(const text of lines.slice(0,3500)){
     const type=/^(?:diff --|index |--- |\+\+\+ )/.test(text)?'meta':text.startsWith('+')?'addition':
       text.startsWith('-')?'deletion':text.startsWith('@@')?'range':'';
     fragment.append(el('div',type,text||' '))
   }
   if(part.limited||lines.length>3500)fragment.append(el('b','diff-header',tr('Большой diff показан частично')))
 }
 pre.append(fragment)
}
