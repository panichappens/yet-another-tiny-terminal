'use strict';

// Animate only actual insertions and removals. A shell status update must
// never replay an entrance animation or interrupt a tab drag.
function trackTabMotion(strip){
 const same=strip.dataset.space===space().id;
 strip.dataset.space=space().id;
 if(!same||reduceMotion.matches)return ()=>{};
 const old=new Map(Array.from(strip.children,n=>[n.dataset.tab,{node:n,rect:n.getBoundingClientRect()}]));
 const bounds=strip.getBoundingClientRect();
 return ()=>{
   const added=Array.from(strip.children).some(n=>!old.has(n.dataset.tab));
   if(!added&&old.size===strip.children.length)return;
   const opts={duration:170,easing:'cubic-bezier(.2,.7,.25,1)'};
   for(const node of strip.children){
     const key=node.dataset.tab,was=old.get(key);old.delete(key);
     if(!was){
       node.animate([{opacity:0,transform:'translateY(3px) scale(.96)'},{opacity:1,transform:'none'}],opts)
     }else{
       const delta=was.rect.left-node.getBoundingClientRect().left;
       if(Math.abs(delta)>1&&Math.abs(delta)<260)node.animate([{transform:'translateX('+delta+'px)'},{transform:'none'}],opts)
     }
   }
   for(const {node,rect} of old.values()){
     if(rect.left<bounds.left-1||rect.right>bounds.right+1)continue;
     const ghost=node.cloneNode(true);ghost.inert=true;ghost.removeAttribute('data-tab');
     Object.assign(ghost.style,{position:'fixed',left:rect.x+'px',top:rect.y+'px',width:rect.width+'px',pointerEvents:'none',zIndex:4});
     document.body.append(ghost);
     ghost.animate([{opacity:.85},{opacity:0,transform:'translateY(3px) scale(.94)'}],{duration:115,fill:'forwards'}).finished.then(()=>ghost.remove(),()=>ghost.remove())
   }
 }
}
function paintActivity(tab,node){
 node??=Array.from($('#tabstrip').children).find(n=>n.dataset.tab===tab.id);
 if(!node)return;
 const busy=leaves(tab.root).some(n=>terminals.get(n.id)?.indicating);
 node.classList.toggle('busy',busy);
 if(busy)node.setAttribute('aria-busy','true');else node.removeAttribute('aria-busy')
}
function duration(ms){
 if(ms<1000)return ms<1?tr('<1 мс'):Math.round(ms)+tr(' мс');
 if(ms<60000)return (Math.floor(ms/100)/10).toLocaleString(document.documentElement.lang,{minimumFractionDigits:1})+tr(' с');
 const s=Math.floor(ms/1000);return Math.floor(s/60)+tr(' мин ')+s%60+tr(' с')
}
let elapsedTimer=null;
function showElapsed(v){
 updatePortBadge(v);
 const node=$('#elapsed'),live=v?.indicating,result=v?.lastResult;
 const tick=live&&!document.hidden&&!node.classList.contains('status-off');
 if(tick&&!elapsedTimer)elapsedTimer=setInterval(()=>showElapsed(activeView()),250);
 if(!tick&&elapsedTimer){clearInterval(elapsedTimer);elapsedTimer=null}
 node.hidden=!v||v.exited||(!live&&!result);
 if(node.hidden)return;
 const stopped=!live&&result.stopped,bad=!live&&result.code!==0&&!stopped;
 const elapsed=live?performance.now()-v.running.time:result.ms;
 const label=duration(elapsed);
 if(live)v.blocks.peeks.elapsed(label);
 node.classList.toggle('danger',bad);
 // Reuse the status bar clock. Long commands get a quiet, actionable hint.
 const offer=live&&elapsed>=10000&&model.prefs.autoPeek&&v.blocks.peeks.canOffer();
 node.classList.toggle('peek-offer',!!offer);
 const mark=offer?'external':stopped?'stop':bad?'alert':'clock';
 if(node.dataset.mark!==mark){
   node.dataset.mark=mark;node.replaceChildren(icon(mark),el('span'))
 }
 node.lastChild.textContent=offer?tr('Открыть в Peek')+' · '+label:bad?result.code+' · '+label:label;
 node.title=live?tr('Выполняется команда'):(tr('Код завершения ')+result.code+' · '+result.ms+tr(' мс'))
 node.disabled=!v.blocks.canPeek;
 if(!node.disabled)node.title+=' · '+(v.blocks.hasPeek?tr('Закрыть Peek'):tr('Открыть в Peek'))
}
function stopActivity(v){
 clearTimeout(v.activityDelay);
 v.blocks.cancel();v.running=null;v.indicating=false
}
// Decorations follow xterm scrollback, leave ANSI colors and copied text
// intact, and never enter an alternate-screen editor.
function highlight(v,marker,kind){
 if(!marker||marker.isDisposed)return;
 const dec=v.term.registerDecoration({marker,width:1});
 if(!dec){marker.dispose();return}
 dec.onRender(node=>node.classList.add('error-line',kind));
 v.errorLines.add(marker);
 marker.onDispose(()=>v.errorLines.delete(marker));
 if(v.errorLines.size>120)v.errorLines.values().next().value.dispose()
}
const diagnostic=/^\s*(?:(?:\S[^\n]{0,85}?:\s+)?(?:fatal(?: error)?|error(?:\s+[A-Z]\d+)?|ошибка|panic)(?=[\s:[(]|$)|(?:npm|yarn|pnpm)\s+(?:err!|error\b)|(?:zsh|cd|ls|cat|rm|mkdir): |traceback \(most recent call last\)|\w+(?:Error|Exception): )/i;
function markDiagnostic(v){
 const term=v.term,b=term.buffer.active;
 if(!v.running||b.type!=='normal')return;
 // Inspect only the just-completed line, including during long-running builds.
 const line=b.getLine(b.baseY+b.cursorY-1);
 const value=line&&!line.isWrapped&&line.translateToString(true,0,300);
 if(value&&(diagnostic.test(value)||/(?:\(\d+,\s*\d+\)|:\d+(?::\d+)?):\s*(?:fatal )?error\b/i.test(value))){
   highlight(v,term.registerMarker(-1),'diagnostic')
 }
}
function watchActivity(v){
 v.errorLines=new Set();
 v.term.onLineFeed(()=>markDiagnostic(v));
 v.term.parser.registerOscHandler(7714,data=>{
   if(v.exited||v.term.buffer.active.type!=='normal')return true;
   if(data.startsWith('cli;')){
     if(!v.cliState&&/^(setup|ready|path|conflict|custom)$/.test(data.slice(4))){
       v.cliState=data.slice(4);
       if(activeView()===v)refreshCLI()
     }
     return true
   }
   if(data==='prompt'){v.blocks.markPrompt();return true}
   if(data==='start'){
     stopActivity(v);
     v.running={time:performance.now(),cwd:v.n.cwd};
     v.blocks.begin();
     if(plannedCommands.has(v.n)){
       v.running.cmd=plannedCommands.get(v.n);plannedCommands.delete(v.n)
     }
     if(activeView()===v)updatePortBadge(v);
     v.activityDelay=setTimeout(()=>{
       v.indicating=true;paintActivity(v.t);v.blocks.request();v.blocks.peeks.indicate();
       if(activeView()===v)showElapsed(v);
     },230);
     return true
   }
   const end=/^end;(\d{1,3});(\d{1,14})$/.exec(data);
   if(!end||!v.running)return true;
   const wasBusy=v.indicating;
   v.lastResult={code:Number(end[1]),ms:Number(end[2]),at:Date.now(),cmd:v.running.cmd,cwd:v.running.cwd};
   v.blocks.finish(v.lastResult);stopActivity(v);
   if(wasBusy)paintActivity(v.t);
   if(activeView()===v){
     showElapsed(v);
     scheduleGit(v)
   }
   return true
 })
}
