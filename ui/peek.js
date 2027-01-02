'use strict';

// Read the displayed cells, not the PTY byte stream. Limit work per refresh
// regardless of scrollback size and never reveal xterm's hidden characters.
function peekLine(row){
 let value='';
 if(row)for(let x=0;x<row.length;x++){
   const cell=row.getCell(x);
   if(cell?.getWidth())value+=cell.isInvisible()?' ':cell.getChars()||' '
 }
 return value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,' ')
}
function peekTail(buffer,g,live){
 const end=live?buffer.baseY+buffer.cursorY+1:g.end.line;
 const start=Math.max(end-14,g.out.isDisposed?0:g.out.line);
 const lines=[];
 for(let i=start;i<end;i++){
   const row=buffer.getLine(i),value=peekLine(row);
   if(row?.isWrapped&&lines.length)lines[lines.length-1]+=value;
   else lines.push(value)
 }
 return lines.map(s=>s.trim()).filter(Boolean).slice(-3).map(s=>s.length>400?Array.from(s).slice(-400).join(''):s)
}
function peekHints(lines){
 const hints={};
 for(const text of lines){
   const port=/(?:\b(?:localhost|127\.0\.0\.1|0\.0\.0\.0)|\[::1?\])(?::|\s+port\s+)([1-9]\d{0,4})\b|\blistening (?:on |at )?port\s+([1-9]\d{0,4})\b/i.exec(text);
   if(port&&Number(port[1]||port[2])<=65535){
     hints.port=Number(port[1]||port[2]);
     if(/https:\/\/$/i.test(text.slice(0,port.index)))hints.https=true;
     else delete hints.https
   }
   const pct=/(?:^|[\s([=:|])(\d{1,3}(?:[.,]\d+)?)\s*%/.exec(text);
   const ratio=/\b(?:transforming|compiling|building|testing|progress)\s+(\d{1,8})\s*\/\s*(\d{1,8})\b/i.exec(text);
   const n=pct?Number(pct[1].replace(',','.')):ratio?100*Number(ratio[1])/Number(ratio[2]):NaN;
   if(n>=0&&n<=100)hints.percent=Math.round(n)
 }
 return hints
}

function bindPeekDrag(handle,group,open){
 let down=null,dragged=false;
 handle.addEventListener('pointerdown',e=>{
   down=null;dragged=false;
   if(e.button||!e.isPrimary)return;
   const g=group();if(!g)return;
   handle.setPointerCapture(e.pointerId);
   down={x:e.clientX,y:e.clientY,g,id:e.pointerId}
 });
 handle.addEventListener('pointermove',e=>{
   if(!down||dragged||down.id!==e.pointerId||Math.hypot(e.clientX-down.x,e.clientY-down.y)<5)return;
   dragged=true;open(down.g,true)
 });
 handle.addEventListener('lostpointercapture',()=>{down=null});
 handle.addEventListener('click',e=>{
   if(e.detail&&dragged){e.stopImmediatePropagation();e.preventDefault()}
 },true)
}

// Snapshot only the front pane when the app loses focus. A command in a
// different tab, or one started later by a script, must not surface itself.
function peekBackground(away){
 if(!away){
   for(const v of terminals.values())v.blocks.peeks.foreground()
 }else if(model.prefs.peekOnBackground&&$('#shade').hidden){
   activeView()?.blocks.peeks.background()
 }
}

function commandPeeks(v,layer,request,pending,command){
 const {term}=v,opened=new Map();
 let next=0,timer=null,liveButton=null,guide=null;
 let away=null,temporary=null;
 const available=g=>g&&!g.alternate&&term.buffer.active.type==='normal'&&!v.exited;
 function canOffer(){
   const g=pending();
   return !!available(g)&&!opened.has(g)&&!g.peekDismissed
 }
 function background(){
   if(canOffer()){away=pending();indicate()}
 }
 function indicate(){
   if(away&&away===pending()&&v.indicating&&activeView()===v&&canOffer()){
     temporary=away;
     open(away)
   }
 }
 function foreground(){
   away=null;
   if(temporary)forget(temporary)
 }
 function send(g,kind,props={}){
   post('peek',{id:v.n.id,key:opened.get(g),kind,...props})
 }
 function forget(g,notify=true){
   if(g===away)away=null;
   if(g===temporary)temporary=null;
   if(!opened.has(g))return;
   if(notify)send(g,'close');
   opened.delete(g);delete g.peekCommand;request();
   if(activeView()===v)showElapsed(v)
 }
 function clear(){
   away=temporary=null;
   clearTimeout(timer);timer=null;
   for(const g of opened.keys())forget(g)
 }
 function update(g,kind,props={}){
   if(!opened.has(g))return;
   const live=g===pending();
   const lines=peekTail(term.buffer.normal,g,live);
   send(g,kind,{lines,...peekHints(lines),...props})
 }
 function open(g,drag=false){
   if(!available(g))return;
   if(opened.has(g)){
     if(drag)send(g,'drag');
     else{g.peekDismissed=true;forget(g)}
     return
   }
   const live=g===pending();
   if(!live&&(!g.end||g.end.isDisposed))return;
   let text='';
   if(!g.start.isDisposed&&!g.out.isDisposed){
     for(let i=g.start.line;i<Math.min(g.out.line,g.start.line+4);i++){
       const row=term.buffer.normal.getLine(i);
       if(i!==g.start.line&&!row?.isWrapped)text=text.trimEnd()+' ';
       text+=peekLine(row)
     }
   }else if(live)text=v.running?.cmd||'';
   text=Array.from(text.trim()).slice(0,320).join('')||tr('Команда');
   if(live&&v.running.cmd)g.peekCommand=v.running.cmd;
   opened.set(g,uid());
   update(g,'open',{text,drag,ms:live?Math.max(0,performance.now()-v.running.time):g.ms,...(live?{}:{code:g.code})});
   if(activeView()===v)showElapsed(v);
   request()
 }
 function finish(g,code,ms){
   if(g===away)away=null;
   clearTimeout(timer);timer=null;
   if(opened.has(g)){
     if(!g.end||g.end.isDisposed){forget(g);return}
     update(g,'update',{code,ms})
   }
 }
 function flush(){
   timer=null;
   const g=pending();
   if(!opened.has(g)||!available(g))return;
   next=performance.now()+100;
   update(g,'update')
 }
 term.onWriteParsed(()=>{
   if(!opened.has(pending()))return;
   const delay=next-performance.now();
   if(delay<=0){clearTimeout(timer);flush()}
   else if(!timer)timer=setTimeout(flush,delay)
 });
 function returned(key,focus){
   for(const [g,k] of opened)if(k===key){
     g.peekDismissed=true;
     forget(g,false);
     if(!focus)return;
     if(!$('#shade').hidden)dismiss();
     hideMenu();hideWelcome();
     if(!focusById(v.n.id))return;
     if(g===pending()||g.start.isDisposed||g.end?.isDisposed)term.scrollToBottom();
     else v.blocks.jump(g);
     refocus();return
   }
 }
 async function action(key,kind,live){
   const g=Array.from(opened.keys()).find(g=>opened.get(g)===key);
   if(!g||v.exited||live!==(g===pending())||!['stop','restart'].includes(kind))return;
   if(!$('#shade').hidden){notice(tr('Сначала закрой диалоговое окно.'));return}
   // Never execute the clipped panel title. Preview the original command and
   // folder via the same launch flow as the project process manager.
   const cmd=g.peekCommand||(live?v.running.cmd:command(g));
   let job;
   if(live){
     const result=await nativeQuery('jobs',{panes:[v.n.id]});
     if(v.exited||g!==pending()){notice(tr('Задача уже завершилась или изменилась.'));return}
     const current=result.items?.find(j=>j.pane===v.n.id&&j.foreground);
     if(!current){notice(result.error||tr('Нет отдельного процесса для этой команды. Вернись в терминал и нажми ⌃C.'));return}
     job={...current,requireForeground:true}
   }
   if(kind==='stop'){
     if(!job)return;
     const result=await nativeQuery('jobs',{...job,stop:true});
     if(result.error)notice(result.error);
     if(result.sent)notice(tr('Запрос на остановку отправлен'));
     return
   }
   if(!$('#shade').hidden||!focusById(v.n.id))return;
   restartPanel({job,cwd:g.cwd,cmd:validStep({cmd,cwd:g.cwd,place:'tab'})?cmd:''},true)
 }
 function label(b,g){
   const active=opened.has(g);
   if(b.getAttribute('aria-pressed')===String(active)&&b.lang===document.documentElement.lang)return;
   b.lang=document.documentElement.lang;
   b.setAttribute('aria-pressed',String(active));
   b.title=active?tr('Закрыть Peek'):tr('Открыть в Peek');
   b.setAttribute('aria-label',b.title)
 }
 function bind(handle,group){
   bindPeekDrag(handle,()=>{const g=group();return available(g)?g:null},open)
 }
 function control(g){
   const target=()=>g||pending();
   const b=button(g?'':'Peek',e=>{
     e.stopPropagation();
     if(v!==activeView())choosePane(v.t,v.n.id,false);
     open(target());refocus()
   },'external',g?'cb-peek':'peek-live');
   b.onmousedown=e=>e.preventDefault();
   bind(b,target);return b
 }
 function paint(viewport,{w,h,cw}){
   const g=pending(),running=available(g)&&v.indicating;
   const visible=running&&!g.start.isDisposed;
   if(running&&!guide){guide=el('div','peek-guide');layer.append(guide)}
   if(guide){
     const b=term.buffer.normal,first=running&&!g.out.isDisposed?g.out.line:0;
     const last=b.baseY+b.cursorY+(b.cursorX>0?1:0);
     guide.hidden=!running||first>=last||last<=viewport||document.documentElement.dataset.blockStyle==='section';
     if(!guide.hidden){
       guide.style.top=(first-viewport)*h+2+'px';
       guide.style.height=(last-first)*h-4+'px'
     }
   }
   const row=visible?g.start.line-viewport:-1;
   if(row<0||row>=term.rows){if(liveButton)liveButton.hidden=true;return}
   if(!liveButton){liveButton=control(null);layer.append(liveButton)}
   const line=term.buffer.normal.getLine(g.start.line);
   let used=term.cols;
   while(used>0&&!line?.getCell(used-1)?.getChars())used--;
   liveButton.hidden=w-used*cw<69;
   liveButton.classList.toggle('show-clock',w-used*cw>=160);
   liveButton.dataset.elapsed=duration(performance.now()-v.running.time);
   liveButton.style.top=row*h+'px';
   label(liveButton,g)
 }
 function elapsed(value){if(liveButton&&!liveButton.hidden)liveButton.dataset.elapsed=value}
 function reset(){clear();liveButton=guide=null}
 return {paint,open,control,label,returned,finish,available,forget,reset,clear,elapsed,bind,has:g=>opened.has(g),
   action,canOffer,background,foreground,indicate}
}
if(typeof module!=='undefined')module.exports={peekLine,peekTail,peekHints,bindPeekDrag};
