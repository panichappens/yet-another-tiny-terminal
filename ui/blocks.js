'use strict';

// Markers follow xterm through scrollback eviction and reflow. Only the line
// numbers and timing stay with the view. Text is read on demand from xterm.
function commandBlocks(v){
 const {term,node,host}=v, layer=el('div','command-layer'), blocks=new Set();
 const mounted=new Map(),prompts=new Set(),arrows=new Map();
 let lens=null,automatic=null;
 let latest=null;
 let pending=null,review=null,current=null,hover=null,frame=0,dead=false,grid=null;
 const peeks=commandPeeks(v,layer,request,()=>pending,g=>
   g.compact&&valid(g)?read(g.start.line,g.out.line):'');
 node.append(layer);
 const buffer=()=>term.buffer.active;
 const normal=()=>buffer().type==='normal';
 const valid=g=>g&&!g.start.isDisposed&&!g.out.isDisposed&&!g.end.isDisposed&&
   g.start.line>=0&&g.out.line>g.start.line&&g.end.line>=g.out.line;
 const count=g=>g.end.line-g.out.line;
 const last=()=>Array.from(blocks).reverse().find(valid);
 const peekTarget=()=>v.running?pending:last();
 function drop(g){
   if(!g)return;
   if(automatic===g)automatic=null;
   if(lens?.g===g)expand();
   blocks.delete(g);
   if(current===g)current=null;
   if(hover===g)hover=null;
   for(const m of [g.start,g.out,g.end])if(m&&!m.isDisposed)m.dispose();
   request()
 }
 function cancel(){
   const g=pending;pending=null;
   g?.interruptDone?.({error:tr('Команда уже не выполняется в этой панели.')});
   peeks.forget(g);drop(g)
 }
 // Zero-width zsh prompt marks move with their rows, like command blocks.
 function markPrompt(restored=false){
   const b=buffer();
   if(!v.compactPrompt||!normal()||(!restored&&b.cursorX!==0))return;
   if(latest&&!latest.isDisposed&&latest.line===b.baseY+b.cursorY){request();return}
   const mark=term.registerMarker(0);if(!mark)return;
   latest=mark;trackPrompt(mark)
 }
 function trackPrompt(mark){
   prompts.add(mark);
   mark.onDispose(()=>{prompts.delete(mark);arrows.get(mark)?.remove();arrows.delete(mark);request()});
   if(prompts.size>1200)prompts.values().next().value.dispose();
   request()
 }
 function atPrompt(){
   const b=buffer();
   return !!(v.compactPrompt&&!v.running&&!v.exited&&normal()&&latest&&!latest.isDisposed&&latest.line===b.baseY+b.cursorY)
 }
 function emptyPrompt(){
   const b=buffer();
   return atPrompt()&&b.cursorX===0&&!b.getLine(b.baseY+b.cursorY)?.translateToString(true)
 }
 function paintArrows(viewport,h){
   for(const mark of prompts){
     const y=(review?review.index[mark.line]:mark.line)-viewport;
     let item=arrows.get(mark);
     if(!Number.isFinite(y)||y<=-1||y>=term.rows||(review&&review.lines[review.index[mark.line]]!==mark.line)){
       if(item){item.remove();arrows.delete(mark)}
       continue
     }
     if(!item){
       item=el('span','prompt-arrow');item.setAttribute('aria-hidden','true');
       peeks.bind(item,()=>pending?.start.line===mark.line?pending:Array.from(blocks).find(g=>g.start.line===mark.line));
       layer.append(item);arrows.set(mark,item)
     }
     item.style.top=y*h+'px'
   }
 }
 function clearScreen(){
   const keep=atPrompt();
   clear();term.clear();
   if(v.lastResult)delete v.lastResult.cmd;
   if(v.lastResult?.port){v.lastResult.port=0;if(activeView()===v)updatePortBadge(v)}
   if(keep)markPrompt(true)
 }
 function begin(){
   automatic=null;expand();current=null;
   const b=buffer(),cursor=b.baseY+b.cursorY;
   if(!normal()||cursor<1||b.cursorX!==0)return;
   // ZLE can redraw a long logical input using explicit newlines as well as
   // soft wrapping. Anchor the block at its prompt in either case.
   const anchored=v.compactPrompt&&latest&&!latest.isDisposed&&latest.line>=0&&latest.line<cursor;
   let y=anchored?latest.line:cursor-1;
   if(!anchored)while(y>0&&b.getLine(y)?.isWrapped)y--;
   if(!b.getLine(y)?.translateToString(true).trim())return;
   const start=term.registerMarker(y-cursor),out=term.registerMarker(0);
   if(!start||!out){start?.dispose();out?.dispose();return}
   if(v.compactPrompt&&!anchored)trackPrompt(start);
   pending={start,out,compact:!!anchored,cwd:v.n.cwd};
   if(v.running&&anchored&&cursor-y<=10){
     const cmd=read(y,cursor);
     if(safeLine(cmd))v.running.cmd=cmd
   }
 }
 function finish({code,ms}){
   const g=pending;pending=null;
   if(!g)return;
   g.end=term.registerMarker(0);
   // Keep the real exit status. Only a requested interruption is neutral.
   g.stopped=code===130&&!!g.interruptDone;
   if(g.stopped&&v.lastResult)v.lastResult.stopped=true;
   peeks.finish(g,code,ms);
   if(!g.end||!valid(g)||!normal()){drop(g);return}
   // Ignore repeated or backwards boundary sequences in a rewritten screen.
   const prev=last();
   if(prev&&prev.end.line>g.start.line){drop(g);return}
   if(code)g.port=conflictingPort(read(Math.max(g.out.line,g.end.line-24),g.end.line));
   if(v.lastResult)v.lastResult.port=g.port||0;
   g.code=code;g.ms=ms;g.at=Date.now();g.folded=false;blocks.add(g);
   if(count(g)&&!g.alternate&&model.prefs.autoLens)automatic=g;
   for(const m of [g.start,g.out,g.end])m.onDispose(()=>{if(blocks.has(g))drop(g)});
   if(blocks.size>500)drop(blocks.values().next().value);
   request()
 }
 function read(from,to){
   const b=term.buffer.normal,parts=[];
   for(let y=from;y<to;y++){
     const line=b.getLine(y);if(!line)return '';
     if(y!==from&&!line.isWrapped)parts.push('\n');
     parts.push(line.translateToString(y+1===to||!b.getLine(y+1)?.isWrapped))
   }
   return parts.join('')
 }
 function result(g){
   return normal()&&valid(g)?read(g.out.line,g.end.line).replace(/^\s*\n|\n\s*$/g,''):''
 }
 // Some commands use real horizontal tabs. xterm represents those as
 // untouched cells up to a tab stop. Restore them only for named TSV files.
 function snapshot(g){
   if(!valid(g)||!normal()||g.alternate||!count(g)||count(g)>lensData.maxLines||
      count(g)*term.cols>lensData.maxBytes*4||g.out.line-g.start.line>20)return null;
   const cmd=read(g.start.line,g.out.line),b=buffer(),offsets=[],parts=[];
   const tabs=/\.tsv\b/.test(cmd);
   let size=0;
   for(let y=g.out.line;y<g.end.line;y++){
     const row=b.getLine(y);if(!row)return null;
     if(!row.isWrapped||y===g.out.line){
       if(parts.length)parts.push('\n');
       offsets.push(y-g.out.line)
     }
     const wrap=y+1<g.end.line&&b.getLine(y+1)?.isWrapped;
     let text=row.translateToString(!wrap);
     if(size+text.length>lensData.maxBytes)return null;
     let value='',end=row.length;
     if(!wrap)while(end&&!row.getCell(end-1)?.getChars())end--;
     for(let x=0;x<end;x++){
       const c=row.getCell(x);if(c.isInvisible())return null;
       if(!tabs||!c.getWidth())continue;
       const s=c.getChars();
       if(!s&&x<end-1){
         const next=Math.min(end,x+8-x%8);
         if(next%8)return null;
         for(let j=x+1;j<next;j++)if(row.getCell(j).getChars())return null;
         value+='\t';x=next-1
       }else value+=s||' '
     }
     if(tabs)text=value;
     parts.push(text);size+=text.length
   }
   const data=lensData.parse(cmd,parts.join(''));
   return data&&{data,offsets}
 }
 function showText(line){
   if(!lens)return;
   const {g,offsets}=lens;
   expand();current=g;
   if(line!=null&&valid(g)){
     const at=g.out.line+offsets[line];
     term.scrollToLine(Math.max(0,at-Math.floor(term.rows/3)));
     term.selectLines(at,g.out.line+(offsets[line+1]??count(g))-1)
   }
   request();refocus()
 }
 function openLens(g=current?.recognized?current:Array.from(blocks).reverse().find(x=>x.recognized),shot){
   if(!g||v.running||!normal()||!valid(g))return;
   if(lens?.g===g){showText(null);return}
   const source=shot||snapshot(g);
   if(!source){g.recognized=false;request();return}
   expand();grid=bounds();if(!grid)return;
   const {data,offsets}=source;
   const panel=outputLens(data,g.lensState??={},{
     tr,preferences,modal,dismiss,
     copy(text){post('copy',{text});notice(tr('Скопировано'))},
     activate(){if(v!==activeView())choosePane(v.t,v.n.id,false)},
     text:showText,
     restore(root){
       if(lens?.g!==g||!valid(g))return false;
       layer.append(root);request();return true
     }
   });
   current=g;hover=null;term.clearSelection();
   lens={g,offsets,panel};
   layer.append(panel.root);
   review=blockReview(v,request);host.classList.add('reviewing');
   // Reserve display rows in the transcript only. No padding or escape
   // sequences are ever injected into xterm or sent back to the shell.
   const height=100+Math.min(11,data.rows.length+1)*32+2*grid.axis;
   const rows=Math.min(Math.max(7,term.rows-3),Math.ceil(height/grid.h));
   review.layout(blocks,grid.h,{g,rows});
   if(g.end.line>=buffer().baseY+buffer().cursorY-1)review.viewport.scrollTop=review.viewport.scrollHeight;
   else review.viewport.scrollTop=review.index[g.start.line]*grid.h;
   request();
   if(term.rows<9&&!shot)panel.zoom()
 }
 function escape(){if(lens)showText(lens.panel.line);else expand()}
 function entries(){
   return Array.from(blocks).filter(valid).map(g=>{
     const raw=read(g.start.line,g.out.line),plain=g.compact;
     return {v,g,cmd:raw,plain,output:()=>valid(g)?read(g.out.line,g.end.line):''}
   })
 }
 function jump(g){
   if(!valid(g)||!blocks.has(g)){notice(tr('Команда уже ушла из истории прокрутки'));return}
   if(!normal()){notice(tr('Сначала вернись в оболочку'));return}
   expand();current=g;hover=null;term.scrollToLine(g.start.line);request();refocus()
 }
 function directoryAt(row){
   for(const g of blocks)if(valid(g)&&row>=g.start.line&&row<g.end.line)return g.cwd;
   return v.n.cwd
 }
 function copy(g=current||last()){
   const text=result(g);
   if(!text){notice(tr('У команды нет вывода'));return}
   post('copy',{text});notice(tr('Вывод скопирован'));return text
 }
 function reuse(g){
   if(!valid(g)||!normal()||!g.compact||v.running||v.exited)return;
   if(!emptyPrompt()){notice(tr('Сначала освободи строку ввода'));return}
   const cmd=read(g.start.line,g.out.line);
   if(!safeLine(cmd)){
     notice(tr('Можно подставить только однострочную команду'));return
   }
   expand();term.scrollToBottom();paste(v,cmd)
 }
 function request(){
   if(!dead&&!frame&&v.t===activeTab())frame=requestAnimationFrame(()=>{frame=0;paint()})
 }
 function clear(){
   peeks.reset();
   expand();cancel();
   for(const g of blocks)drop(g);
   for(const marker of prompts)marker.dispose();
   latest=null;arrows.clear();mounted.clear();layer.replaceChildren();current=hover=null
 }
 function bounds(){
   const screen=host.querySelector('.xterm-screen');
   if(!screen||!screen.clientWidth||!screen.clientHeight)return null;
   const w=screen.clientWidth,h=screen.clientHeight/term.rows,left=host.offsetLeft;
   layer.style.left='0px';layer.style.top=host.offsetTop+'px';
   layer.style.width=(w+left)+'px';layer.style.height=screen.clientHeight+'px';
   layer.style.setProperty('--cb-margin',left+'px');layer.style.setProperty('--cb-row',h+'px');
   const size=term.options.fontSize;
   layer.style.setProperty('--prompt-size',size+'px');
   const axis=v.compactPrompt?Math.round(size*.86*2)/2:left/2;
   layer.style.setProperty('--cb-axis',axis+'px');
   return {w,h,left,cw:w/term.cols,axis}
 }
 function control(parent,title,mark,run,cls=''){
   const b=button('',event=>{
     event.preventDefault();event.stopPropagation();
     if(!valid(parent.group)||!normal())return;
     if(v!==activeView())choosePane(v.t,v.n.id,false);
     run(parent.group);refocus()
   },mark,cls);
   b.title=title;b.setAttribute('aria-label',title);
   b.onmousedown=e=>e.preventDefault();
   return b
 }
 function mount(g){
   const box=el('div','command-block'),head=el('div','cb-head'),info=el('div','cb-info'),tools=el('div','cb-tools');
   box.group=g;box.classList.toggle('failed',!!g.code&&!g.stopped);box.classList.toggle('compact-prompt',!!g.compact);
   const disclosure=control(box,tr('Свернуть вывод'),'down',toggle,'cb-disclosure');
   const copyButton=control(box,tr('Копировать вывод'),'copy',copy,'cb-copy');
   const reuseButton=control(box,tr('Подставить команду в строку'),'restore',reuse,'cb-reuse');
   const detach=peeks.control(g);
   tools.append(disclosure,copyButton,reuseButton,detach);
   const status=el('span','cb-status');
   const lensToggle=control(box,tr('Открыть вывод в Lens'),'lens',g=>openLens(g),'cb-lens');
   lensToggle.append(el('span','','Lens'));
   status.append(icon(g.stopped?'stop':g.code?'x':'check'));
   if(g.code&&!g.stopped)status.append(String(g.code));
   status.title=tr('Код завершения ')+g.code;
   if(g.port){
     const link=control(box,tr('Открыть порт {0}',g.port),'ports',()=>portPanel(g.port),'cb-port');
     link.append(String(g.port));info.append(link)
   }
   info.append(tools,status,el('span','cb-time',duration(g.ms)),lensToggle);
   const summary=el('span','cb-summary');
   head.append(summary,info);
   box.append(head,el('div','cb-guide'));layer.append(box);
   const item={box,head,info,disclosure,summary,reuseButton,copyButton,lensToggle,detach};
   mounted.set(g,item);return item
 }
 function accent(){
   for(const [g,{box}] of mounted){
     box.classList.toggle('over',hover===g);
     box.classList.toggle('selected',current===g)
   }
 }
 function paint(){
   if(dead)return;
   if(!normal()||(!blocks.size&&!prompts.size&&!pending)||host.closest('.away')){
     layer.hidden=true;return
   }
   grid=bounds();if(!grid)return;
   const {w,h,cw}=grid,b=buffer(),seen=new Set();
   layer.hidden=false;
   if(automatic&&!v.running){
     const g=automatic;automatic=null;
     if(valid(g)&&!review&&b.viewportY===b.baseY&&g.end.line>=b.baseY+b.cursorY-1){
       const source=snapshot(g);g.recognized=!!source;
       if(source&&term.rows>=9&&w>235)openLens(g,source)
     }
   }
   const viewport=review?review.viewport.scrollTop/h:b.viewportY;
   if(review)review.paint();
   paintArrows(viewport,h);
   peeks.paint(viewport,grid);
   if(lens&&!lens.panel.expanded){
     const {g,panel}=lens;
     const top=review.index[g.out.line],bottom=review.index[g.end.line];
     // Match the space above and below the card to its distance from the guide.
     panel.root.style.top=(top-viewport)*h+grid.axis+'px';
     panel.root.style.setProperty('--lens-height',(bottom-top)*h-2*grid.axis+'px');
     if(!lens.painted){panel.scrollPicked();lens.painted=true}
   }
   for(const g of blocks){
     if(!valid(g))continue;
     const start=review?review.index[g.start.line]:g.start.line;
     const out=review?review.index[g.out.line]:g.out.line;
     const end=review?review.index[g.end.line]:g.end.line;
     if(end<=viewport||start>=viewport+term.rows||end<=start)continue;
     seen.add(g);
     const item=mounted.get(g)||mount(g);
     const {box,head,info,disclosure,copyButton,reuseButton,summary}=item;
     item.y=(start-viewport)*h;item.bottom=(end-viewport)*h;item.header=(out-start)*h;
     box.style.top=item.y+'px';box.style.height=(end-start)*h+'px';
     head.style.height=item.header+'px';
     box.classList.toggle('folded',g.folded);
     box.classList.toggle('has-result',count(g)>0);
     disclosure.hidden=!count(g);
     disclosure.title=g.folded?tr('Развернуть вывод'):tr('Свернуть вывод');
     disclosure.setAttribute('aria-expanded',String(!g.folded));
     disclosure.setAttribute('aria-label',disclosure.title);
     copyButton.hidden=!count(g);
     reuseButton.hidden=!g.compact||v.exited||!!v.running;
     item.detach.hidden=!peeks.available(g);
     peeks.label(item.detach,g);
     // Keep the entire command readable, even when it fills the row.
     if(g.cols!==term.cols){
       const line=b.getLine(g.start.line);
       g.cols=g.used=term.cols;
       while(g.used>0&&!line?.getCell(g.used-1)?.getChars())g.used--;
     }
     const used=g.used;
     if(g.recognized===undefined)g.recognized=!!snapshot(g);
     const active=lens?.g===g;
     box.classList.toggle('showing-lens',active);
     item.lensToggle.hidden=!g.recognized||!!v.running;
     item.lensToggle.setAttribute('aria-pressed',String(active));
     item.lensToggle.title=active?tr('Текст'):tr('Открыть вывод в Lens');
     item.lensToggle.setAttribute('aria-label',item.lensToggle.title);
     const free=w-used*cw-(item.lensToggle.hidden?0:64);
     info.classList.toggle('compact',free<(g.port?268:g.code?201:177));
     info.classList.toggle('tight',free<(g.port?179:109));
     if(g.port)info.firstChild.hidden=free<133;
     info.hidden=free<42;
     if(!item.lensToggle.hidden&&free>=-34&&free<42){
       info.hidden=false;info.classList.add('lens-only')
     }else info.classList.remove('lens-only');
     summary.hidden=!g.folded||free<258;
     if(!summary.hidden){
       summary.textContent='···  '+(count(g)===1?tr('1 стр.'):count(g)+tr(' стр.'));
       summary.style.left=(used*cw+10)+'px'
     }
   }
   for(const [g,item] of mounted)if(!seen.has(g)){item.box.remove();mounted.delete(g)}
   accent()
 }
 function hit(event,header=false){
   if(layer.hidden||!grid||!normal())return;
   const y=event.clientY-layer.getBoundingClientRect().top;
   for(const [g,item] of mounted)
     if(y>=item.y&&y<(header?item.y+item.header:item.bottom))return g
 }
 node.addEventListener('pointermove',e=>{
   const g=hit(e);if(hover!==g){hover=g;accent()}
 });
 node.addEventListener('pointerleave',()=>{hover=null;accent()});
 node.addEventListener('click',event=>{
   if(event.target.closest('button,a')||event.metaKey||event.altKey||event.shiftKey||event.detail>1||
      term.hasSelection()||selection()||v.running)return;
   const g=hit(event,true);
   if(!valid(g)||!count(g))return;
   const x=event.clientX-host.getBoundingClientRect().left;
   // The prompt or blank header area toggles. Leave word selection on the command native.
   if(x<(g.compact?0:grid.cw*2)||x>grid.cw*(buffer().getLine(g.start.line).translateToString(true).length+1))toggle(g)
 });
 function move(direction){
   if(!normal())return;
   const items=Array.from(blocks).filter(valid);
   if(!items.length){notice(tr('В этой панели ещё нет команд'));return}
   let index=items.indexOf(current);
   if(index<0){
     const first=review?review.lines[Math.floor(review.viewport.scrollTop/grid.h)]:buffer().viewportY;
     index=items.findIndex(g=>g.start.line>=first);
     if(direction<0){
       if(!review&&first===buffer().baseY||index<0)index=items.length-1;
       else index=Math.max(0,index-1)
     }else if(index<0)index=items.length-1
   }else index=Math.max(0,index+direction);
   if(index>=items.length){
     current=null;
     if(review)review.viewport.scrollTop=review.viewport.scrollHeight;else term.scrollToBottom();
   }else{
     current=items[index];
     if(review)review.viewport.scrollTop=review.index[current.start.line]*grid.h;
     else term.scrollToLine(current.start.line)
   }
   hover=null;request();refocus()
 }
 function selection(){
   const s=window.getSelection();
   return review&&s?.anchorNode&&review.viewport.contains(s.anchorNode)?s.toString():''
 }
 function expand(){
   if(!review)return;
   if(lens){
     const {panel}=lens;lens=null;
     if(panel.expanded)dismiss();
     panel.root.remove()
   }
   review.viewport.remove();review=null;
   host.classList.remove('reviewing');
   for(const g of blocks)g.folded=false;
   request()
 }
 function toggle(g=current||last()){
   if(!normal()||!valid(g)||!count(g)){notice(tr('У команды нет вывода'));return}
   if(v.running){notice(tr('Дождись завершения команды'));return}
   if(lens)expand();
   const oldTop=mounted.get(g)?.y;
   g.folded=!g.folded;current=g;hover=null;
   if(!Array.from(blocks).some(entry=>entry.folded)){
     expand();
     if(oldTop!==undefined)term.scrollToLine(Math.max(0,g.start.line-Math.round(oldTop/grid.h)));
   }else{
     if(!review){
       term.clearSelection();grid=bounds();
       if(!grid){g.folded=false;return}
       review=blockReview(v,request);host.classList.add('reviewing')
     }
     review.layout(blocks,grid.h);
     review.viewport.scrollTop=review.index[g.start.line]*grid.h-(oldTop||0)
   }
   request();refocus()
 }
 term.onRender(request);
 term.onScroll(request);
 term.onResize(()=>{expand();request()});
 term.onData(()=>{automatic=null;current=null;expand();request()});
 term.onWriteParsed(()=>{
   if(!review)return;
   if(lens&&valid(lens.g)&&buffer().baseY+buffer().cursorY===lens.g.end.line)return;
   expand()
 });
 term.buffer.onBufferChange(()=>{if(pending){pending.alternate=true;peeks.forget(pending)}automatic=null;expand();request()});
 function relabel(){
   if(lens)expand();
   for(const {box} of mounted.values())box.remove();
   mounted.clear();request()
 }
 return {begin,finish,cancel,clearScreen,markPrompt,emptyPrompt,move,copy,toggle,expand,escape,openLens,request,selection,entries,jump,directoryAt,relabel,
   peeks,peek:()=>peeks.open(peekTarget()),
   get canPeek(){return !!peeks.available(peekTarget())},
   get hasPeek(){return peeks.has(peekTarget())},
   get hasLens(){return normal()&&!v.running&&Array.from(blocks).some(g=>g.recognized&&valid(g))},
   get reviewing(){return !!review},get available(){return !!last()&&normal()},
   dispose(){dead=true;cancelAnimationFrame(frame);clear()}
 }
}

// A folded transcript is a temporary read-only view over the existing buffer.
// Only the visible lines are drawn. No escape sequences are replayed into the PTY.
function blockReview(v,request){
 const {term,host}=v,b=term.buffer.normal;
 const viewport=el('div','block-review'),canvas=el('div','review-sheet');
 viewport.append(canvas);host.append(viewport);
 const index=[],lines=[];
 let height,first=-1;
 viewport.addEventListener('scroll',request,{passive:true});
 viewport.addEventListener('mouseup',()=>{if(!window.getSelection()?.toString())term.focus()});
 function layout(blocks,h,slot){
   height=h;first=-1;index.length=lines.length=0;
   const folds=new Map();
   for(const g of blocks)if(g.folded)folds.set(g.out.line,g.end.line);
   const max=b.baseY+b.cursorY;
   for(let i=0,skip=-1;i<=max;i++){
     if(slot&&i===slot.g.out.line){
       index[i]=lines.length;
       for(let n=0;n<slot.rows;n++)lines.push(-1);
       i=slot.g.end.line-1;continue
     }
     if(folds.has(i))skip=folds.get(i);
     index[i]=lines.length;
     if(i>=skip)lines.push(i)
   }
   canvas.style.height=(lines.length*h)+'px';
   canvas.style.fontFamily=term.options.fontFamily;canvas.style.fontSize=term.options.fontSize+'px';
   canvas.style.lineHeight=h+'px';canvas.style.color=term.options.theme.foreground
 }
 function paint(){
   const top=Math.max(0,Math.floor(viewport.scrollTop/height)-1);
   if(first===top)return;
   first=top;
   const fragment=document.createDocumentFragment(),colors=currentPalette().ansi;
   for(let j=top;j<Math.min(lines.length,top+term.rows+3);j++){
     const n=lines[j];if(n<0)continue;
     const line=b.getLine(n);if(!line)continue;
     const row=el('div','review-row');row.style.top=j*height+'px';
     let current,text='';
     function flush(){
       if(!text)return;
       const span=el('span','',text);text='';
       if(current)span.style.color=current;
       row.append(span)
     }
     let end=line.length;
     while(end&&!line.getCell(end-1)?.getChars())end--;
     for(let i=0;i<end;i++){
       const cell=line.getCell(i);if(!cell?.getWidth())continue;
       const fg=cell.getFgColor(),color=cell.isFgRGB()?'#'+fg.toString(16).padStart(6,'0'):
         cell.isFgPalette()?colors[fg]:'';
       if(current!==color){flush();current=color}
       text+=cell.isInvisible()?' ':cell.getChars()||' '
     }
     flush();
     if(n===b.baseY+b.cursorY){
       const caret=el('i','review-caret');caret.style.left=b.cursorX+'ch';row.append(caret)
     }
     fragment.append(row)
   }
   canvas.replaceChildren(fragment)
 }
 return {viewport,index,lines,layout,paint}
}
