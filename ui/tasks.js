'use strict';

// Only plan definitions are persisted. Commands are reviewed again on each
// launch and issued to new PTYs with one-time tickets outside the model.
function validStep(step){
 return step&&safeLine(step.cwd)&&step.cwd.startsWith('/')&&safeLine(step.cmd)
   && !/[\u202a-\u202e\u2066-\u2069]/.test(step.cmd+step.cwd)
   && new TextEncoder().encode(step.cmd).length<=4096
   && ['tab','horizontal','vertical'].includes(step.place)
}
function validPlan(p){
 return p&&safeLine(p.name)&&Array.isArray(p.steps)&&p.steps.length>0&&p.steps.length<=8
   &&p.steps[0]?.place==='tab'&&p.steps.every(validStep)
}
function taskSheet(title,mark){
 hideWelcome();endSearch(false);
 const form=modal(title,mark);
 form.className='tasks';
 const head=form.querySelector('h2'),tag=el('small','project-path',spaceLabel(space()));
 tag.title=spaceLabel(space());
 head.append(tag,iconAction(tr('Закрыть'),'x',dismiss));
 return form
}
function placementOptions(){
 return [['tab',tr('Новая вкладка')],['horizontal',tr('Справа')],['vertical',tr('Снизу')]]
}
function planPreview(steps){
 const list=el('div','plan-preview');
 for(const step of steps){
   const row=el('div','plan-preview-row'),first=el('div','plan-location');
   first.append(icon(step.place==='tab'?'terminal':step.place==='horizontal'?'split':'vertical'),
     el('b','',placementOptions().find(([key])=>key===step.place)[1]),el('span','',short(step.cwd)));
   first.title=step.cwd;
   const line=el('code','',step.cmd);
   row.append(first,line);list.append(row)
 }
 return list
}
async function runSteps(steps,button,stopRunning){
 if(button.disabled||!button.isConnected)return;
 const owner=space();
 button.disabled=true;
 const failed=msg=>{button.disabled=false;if(msg)notice(msg)};
 const result=await nativeQuery('launchPlan',{steps:steps.map(({cwd,cmd})=>({cwd,cmd}))});
 if(!button.isConnected||owner!==space())return;
 if(result.error||result.items?.length!==steps.length)return failed(result.error||tr('Проверь команды и папки сценария.'));
 if(stopRunning){
   const stop=await stopRunning();
   if(!button.isConnected||owner!==space())return;
   if(!stop.sent)return failed(stop.error)
 }
 dismiss();
 // Build each tab before mounting it. Existing tabs and running shells are untouched.
 let tab;
 function mount(){
   // Equal shares for consecutive splits on one axis. Otherwise the eighth
   // pane would have only 1/128 of the width.
   function balance(n){
     if(!n.axis)return 1;
     const count=balance(n.b);
     const shares=n.axis===n.b.axis?count+1:2;
     n.ratio=1/shares;
     return shares
   }
   balance(tab.root);owner.tabs.push(tab);activate(owner,tab)
 }
 for(const [i,step] of steps.entries()){
   const {cwd,ticket}=result.items[i];
   const node=leaf(cwd);
   scriptTickets.set(node,ticket);
   plannedCommands.set(node,step.cmd);
   if(step.place==='tab'){
     if(tab)mount();
     tab={id:uid(),name:'',root:node,active:node.id}
   }else{
     const cut=n=>n.axis?{...n,a:cut(n.a),b:cut(n.b)}:n.id===tab.active?{axis:step.place,ratio:.5,a:n,b:node}:n;
     tab.root=cut(tab.root);tab.active=node.id
   }
 }
 mount()
}
const plannedCommands=new WeakMap();
function plansPanel(preferred){
 const owner=space(),plans=owner.plans??=[];
 if(!plans.length){planEditor();return}
 const form=taskSheet(tr('Сценарии запуска'),'bolt');
 const select=optionList(plans.map((p,i)=>[String(i),p.name]),String(Math.max(0,plans.indexOf(preferred))),tr('Сценарий'));
 const current=()=>plans[Number(select.value)];
 const tools=el('div','inline-actions'),body=el('div','plan-body'),foot=el('div','inline-actions');
 tools.append(select,iconAction(tr('Создать сценарий'),'plus',()=>planEditor(),'plan-add'),
   iconAction(tr('Изменить сценарий'),'rename',()=>planEditor(current()),'plan-edit'),
   iconAction(tr('Удалить сценарий'),'trash',()=>{
     const chosen=current(),confirm=taskSheet(tr('Удалить сценарий?'),'trash');
     confirm.append(el('p','',chosen.name),el('p','help',tr('Запущенные процессы продолжат работу.')));
     const end=el('div','inline-actions');
     end.append(button(tr('Отмена'),()=>plansPanel(chosen)),button(tr('Удалить'),()=>{
       plans.splice(plans.indexOf(chosen),1);save();if(plans.length)plansPanel();else dismiss()
     },'','danger plan-delete'));confirm.append(end)
   },'plan-remove'));
 function draw(){
   const plan=current();
   body.replaceChildren(planPreview(plan.steps));
   const run=button(tr('Запустить'),()=>runSteps(plan.steps,run),'play','primary plan-run');
   foot.replaceChildren(el('small','',tr('Проверь команды. Они запустятся в новых сеансах zsh.')),el('div','spacer'),run)
 }
 select.onchange=draw;form.append(tools,body,foot);draw();select.focus()
}
function planEditor(original){
 const plans=space().plans??=[];
 if(!original&&plans.length>=30){notice(tr('В списке уже 30 сценариев'));return}
 const form=taskSheet(original?tr('Изменить сценарий'):tr('Создать сценарий'),'bolt');
 const name=textInput(original?.name||'',tr('Например, Разработка'));
 name.className='plan-name';name.setAttribute('aria-label',tr('Название сценария'));
 const list=el('div','plan-steps'),foot=el('div','inline-actions');
 const fresh=()=>({cwd:activeLeaf()?.cwd||space().dir,cmd:'',place:'tab'});
 const steps=original?original.steps.map(step=>({...step})):[fresh()];
 const add=button(tr('Добавить шаг'),()=>{
   steps.push({...fresh(),cwd:steps.at(-1).cwd,place:'horizontal'});draw();list.lastChild.querySelector('input').focus()
 },'plus','add-step');
 const savePlan=button(tr('Сохранить'),()=>{
   const value={name:name.value.trim(),steps};
   if(!validPlan(value)){notice(tr('Проверь команды и папки сценария.'));return}
   if(plans.some(p=>p!==original&&p.name.toLowerCase()===value.name.toLowerCase())){notice(tr('Это название уже занято'));return}
   if(original)plans[plans.indexOf(original)]=value;else plans.push(value);
   save();plansPanel(value)
 },'','primary save-plan');
 const update=()=>{savePlan.disabled=!validPlan({name:name.value.trim(),steps});add.disabled=steps.length>=8};
 name.oninput=update;
 function draw(){
   list.replaceChildren();steps[0].place='tab';
   for(const [i,step] of steps.entries()){
     const row=el('div','step-editor'),bar=el('div','inline-actions');
     const dir=button(short(step.cwd),()=>chooseFolder(step.cwd,path=>{
       if(!row.isConnected)return;
       step.cwd=path;dir.querySelector('span').textContent=short(path);dir.title=path;update()
     }),'folder','step-cwd');dir.title=step.cwd;
     const place=optionList(placementOptions(),step.place,tr('Расположение'));
     place.disabled=i===0;place.onchange=()=>{step.place=place.value};
     const up=iconAction(tr('Выше'),'up',()=>{
       const prev=steps[i-1];
       steps[i-1]={...step,place:prev.place};steps[i]={...prev,place:step.place};draw()
     });
     up.disabled=!i;
     const remove=iconAction(tr('Удалить шаг'),'x',()=>{steps.splice(i,1);draw()});
     remove.disabled=steps.length===1;
     bar.append(el('small','',i+1),dir,place,up,remove);
     const line=textInput(step.cmd,tr('Команда, например npm run dev'));
     line.maxLength=4096;line.className='step-line';line.setAttribute('aria-label',tr('Команда шага {0}',i+1));
     line.oninput=()=>{step.cmd=line.value;update()};
     row.append(bar,line);list.append(row)
   }
   update()
 }
 foot.append(add,el('div','spacer'),button(tr('Отмена'),()=>plans.length?plansPanel(original):dismiss()),savePlan);
 form.append(name,list,el('small','help',tr('Сценарии хранятся на этом Mac открытым текстом. Не добавляй пароли и токены.')),foot);
 draw();name.focus()
}

function commandSheet(title,mark,help,cwd,content,newTab=false){
 hideWelcome();endSearch(false);
 const form=modal(title,mark);
 form.className='tasks command-sheet';
 const detail=el('small','command-detail',help);
 const card=el('div','command-card'),line=el('div','command-input');
 line.append(el('span','sample-prompt'),content);
 const meta=el('div','command-meta');
 const path=el('span','command-folder',cwd===home?tr('Домашняя папка'):short(cwd));
 path.title=cwd;
 meta.append(icon('folder'),path);
 if(newTab)meta.append(icon('plus'),el('span','',tr('Новая вкладка')));
 card.append(line,meta);
 form.append(detail,card);
 return form
}
function restartPanel(row,fromPeek=false){
 const step={cmd:row.cmd||'',cwd:row.cwd,place:'tab'};
 const input=el('textarea','step-line');
 input.rows=1;input.spellcheck=false;input.autocapitalize='off';input.setAttribute('autocorrect','off');
 input.placeholder=tr('Введи команду запуска');
 input.value=step.cmd;
 input.setAttribute('aria-label',tr('Команда запуска'));
 const help=row.interrupt?tr('yatt отправит ⌃C и дождётся завершения команды.'):
   row.job?tr('Перед запуском yatt запросит подтверждение остановки процесса.'):
   tr('Вывод предыдущего запуска останется в исходной вкладке.');
 const form=commandSheet(tr('Перезапустить команду?'),'restart',help,step.cwd,input,true);
 if(!fromPeek)form.querySelector('h2').append(iconAction(tr('Закрыть'),'x',dismiss));
 const stopRunning=row.interrupt||(row.job&&(()=>nativeQuery('jobs',{...row.job,stop:true,restart:true})));
 const run=button(tr('Перезапустить'),async()=>{
   input.readOnly=true;
   try{await runSteps([{...step}],run,stopRunning)}finally{input.readOnly=false}
 },'','primary restart-job');
 const error=el('small','command-error danger');
 error.setAttribute('role','alert');
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)e.preventDefault()};
 input.oninput=()=>{
   step.cmd=input.value;
   run.disabled=!validStep(step);
   error.hidden=!run.disabled||!step.cmd.trim();
   error.textContent=error.hidden?'':tr('Проверь папку и введи одну строку до 4096 байт без управляющих символов.');
   input.setAttribute('aria-invalid',String(!error.hidden));
   input.style.height='auto';
   input.style.height=input.scrollHeight+'px'
 };
 const foot=el('div','inline-actions');
 foot.append(fromPeek?button(tr('Отмена'),dismiss):button(tr('Назад'),jobsPanel,'back'),run);
 form.append(error,foot);
 input.oninput();
 input.focus();input.setSelectionRange(0,0)
}
function jobsPanel(){
 const owner=space(),form=taskSheet(tr('Процессы проекта'),'pulse');
 const head=el('div','inline-actions'),filter=textInput('',tr('Команда, папка, PID или порт'));
 filter.setAttribute('aria-label',filter.placeholder);
 const list=el('div','jobs-list'),refresh=iconAction(tr('Обновить'),'restore',()=>load(true));
 const foot=el('div','inline-actions'),message=el('small','jobs-note');
 head.append(filter,refresh);form.append(head,list,foot);
 foot.append(message,el('div','spacer'),button(tr('Сценарии запуска'),()=>plansPanel(),'bolt','show-plans'));
 let rows=[],ports=[],loading=false,stamp='',timer,portsPending=false;
 function show(){
   const q=filter.value.trim().toLowerCase();
   const visible=rows.filter(r=>[r.cmd,r.job?.name,r.job?.pid,r.cwd,r.title,...r.ports].join(' ').toLowerCase().includes(q));
   const key=JSON.stringify(visible.map(r=>[r.pane,r.job?.birth,r.cmd,r.cwd,r.title,r.done?.code,r.done?.ms,r.ports]));
   // Update elapsed time in place. Never replace a focused control on a timer tick.
   if(stamp!==key){
     stamp=key;
     const scroll=list.scrollTop,focus=document.activeElement,focusKey=focus.dataset.control;
     list.replaceChildren();
     if(!visible.length)list.append(el('div','no-match',q?tr('Ничего не найдено'):tr('Запусти команду в этом пространстве.')));
     let finished=false;
     for(const r of visible){
       if(!finished&&r.done){
         list.append(el('div','palette-group',tr('Последние команды панелей')));finished=true
       }
       const row=el('div','task-row'),label=el('span','row-label');
       row.classList.toggle('finished',!!r.done);row.classList.toggle('failed',!!r.done?.code);
       const line=r.cmd||r.job?.name||tr('Выполняется команда');
       label.append(el('b','',line),el('small','',[r.title,short(r.cwd),r.job?'PID '+r.job.pid:''].filter(Boolean).join('  ·  ')));
       const jump=button('',()=>{
         dismiss();
         if(focusById(r.pane)){
           const view=activeView();view.blocks.expand();view.term.scrollToBottom()
         }else notice(tr('Сеанс завершён'))
       },'','job-open');
       jump.title=tr('Перейти к выводу')+'\n'+line;
       jump.append(icon(r.done?r.done.code?'alert':'check':'pulse'),label);
       const result=r.done?(r.done.code?tr('Код ')+r.done.code:tr('Готово')):r.ports.map(n=>':'+n).join(' ')||tr('В работе');
       const state=el('span','job-state',result);state.title=result;
       const tools=el('div','job-tools');
       if(r.job||r.done&&r.cmd)tools.append(iconAction(tr('Перезапустить'), 'restore',()=>restartPanel(r),'job-restart'));
       if(r.job)tools.append(iconAction(tr('Остановить…'),'stop',async e=>{
         const btn=e.currentTarget;btn.disabled=true;
         const answer=await nativeQuery('jobs',{...r.job,stop:true});
         if(!list.isConnected)return;
         btn.disabled=false;
         if(answer.error)notice(answer.error);
         if(answer.sent)notice(tr('Запрос на остановку отправлен'));
         load(true)
       },'job-stop'));
       row.append(jump,state,el('span','job-time'),tools);list.append(row);
       for(const control of row.querySelectorAll('button')){
         control.dataset.control=r.pane+':'+(r.job?.birth||0)+':'+control.className;
         if(control.dataset.control===focusKey)control.focus({preventScroll:true})
       }
     }
     list.scrollTop=scroll
   }
   list.querySelectorAll('.job-time').forEach((clock,i)=>{
     const r=visible[i];
     clock.textContent=duration(r.done?r.done.ms:Math.max(0,Date.now()-r.since))
   });
   message.textContent=tr('Активных задач — {0}',rows.filter(r=>!r.done).length)
 }
 function updatePorts(){
   if(portsPending)return;
   portsPending=true;
   nativeQuery('ports',{}).then(result=>{
     portsPending=false;
     if(!list.isConnected)return;
     ports=result.items||[];load()
   })
 }
 async function load(withPorts=false){
   if(!list.isConnected||space()!==owner)return;
   if(withPorts)updatePorts();
   if(loading)return;
   loading=true;clearTimeout(timer);
   const views=owner.tabs.flatMap(t=>leaves(t.root).map(n=>terminals.get(n.id))).filter(Boolean);
   const result=await nativeQuery('jobs',{panes:views.map(v=>v.n.id)});
   loading=false;
   if(!list.isConnected)return;
   if(result.error){message.textContent=result.error;return}
   const active=[],recent=[];
   for(const v of views){
     const pane=v.n.id,title=v.t.name||'',jobs=result.items.filter(j=>j.pane===pane);
     for(const job of jobs){
       const live=job.foreground?v.running:null;
       const bound=ports.filter(p=>p.pane===pane&&(p.group===job.group||p.pid===job.pid));
       active.push({pane,title,job,cmd:live?.cmd,cwd:live?.cwd||v.n.cwd,since:job.since*1000,
         ports:[...new Set(bound.map(p=>p.port))]})
     }
     if(v.running&&!jobs.some(j=>j.foreground)){
       active.push({pane,title,cwd:v.running.cwd,cmd:v.running.cmd,ports:[],since:Date.now()-performance.now()+v.running.time})
     }else if(!v.running&&v.lastResult?.cmd&&!jobs.length){
       recent.push({pane,title,cmd:v.lastResult.cmd,cwd:v.lastResult.cwd,done:v.lastResult,ports:[]})
     }
   }
   recent.sort((a,b)=>b.done.at-a.done.at);
   const next=active.concat(recent);
   const changed=rows.map(r=>r.job?.birth).join()!==next.map(r=>r.job?.birth).join();
   rows=next;show();
   if(changed&&!withPorts)updatePorts();
   timer=setTimeout(()=>load(),1500)
 }
 filter.oninput=show;filter.focus();load(true)
}
