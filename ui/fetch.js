'use strict';

// xterm wraps each printed line separately when a pane shrinks. For a known
// Horizon table, lay out the same readings in rows while the text is wrapped.
// Leave the PTY, scrollback, cursor, selection and copy operations untouched.
function fetchReflow(term){
 const groups=new Set(),recent=[];
 const labels=['RAM','SSD free','Battery'],keys=['ram','ssd','battery'];
 let previous=new Set();
 function track(decoration){
   recent.push(decoration);
   if(recent.length>6)recent.shift()
 }
 function record(){
   const b=term.buffer.active,y=b.baseY+b.cursorY-3;
   if(b.type!=='normal'||y<0||b.cursorX||b.getLine(y+1)?.translateToString(true).trim())return;
   const top=b.getLine(y)?.translateToString(true),bottom=b.getLine(y+2)?.translateToString(true);
   const fields=/^ +RAM +(\d{1,3})% +SSD free +(\d{1,3})%(?: +Battery +(\d{1,3})%)?$/.exec(top);
   const details=bottom?.split(/ {2,}/);
   if(!fields||details?.length!==(fields[3]?3:2)||top.length>70||bottom.length>70)return;
   if(!/^\d+\.\d \/ \d+ GB$/.test(details[0])||!/^\d+ \/ \d+ GB$/.test(details[1]))return;
   if(details[2]&&!/^(?:\d+h \d+m (?:left|to full)|Charging|Charged|AC power|On battery)$/.test(details[2]))return;
   const marks=recent.slice(-2*details.length);
   if(marks.length!==2*details.length||marks.some((d,i)=>d.marker.line!==y+Number(i>=details.length)))return;
   recent.length=0;
   const first=marks[0].marker,group={first,marks,top,bottom,details,fields};
   groups.add(group);
   first.onDispose(()=>{groups.delete(group);group.panel?.remove()})
 }
 function makePanel(g){
   const panel=el('div','fetch-fold');
   panel.setAttribute('aria-hidden','true');
   g.details.forEach((value,i)=>{
     const row=el('div','fetch-fold-row');
     row.append(icon(keys[i]),el('span','fetch-key',labels[i]),el('span','fetch-reading',g.fields[i+1]+'%'),
       fetchMeter(16,Number(g.fields[i+1])),el('span','fetch-detail',value));
     panel.append(row)
   });
   return panel
 }
 function paint(){
   if(!groups.size&&!previous.size)return;
   const b=term.buffer.active,rows=term.element?.querySelector('.xterm-rows');
   if(!rows)return;
   const next=new Set(),visible=b.type==='normal'&&!term.hasSelection()&&term.cols>=22;
   for(const g of groups){
     if(g.panel)g.panel.hidden=true;
     let line=g.first.line;
     const start=line-b.viewportY;
     if(!visible||term.cols>=g.top.length||start>=term.rows||start< -12)continue;
     // A redraw or another program may have replaced the old lines. Never
     // conceal anything unless both readings and the empty row match exactly.
     const read=()=>{
       let s=b.getLine(line++)?.translateToString(false)??'';
       while(b.getLine(line)?.isWrapped&&s.length<150)s+=b.getLine(line++).translateToString(false);
       return s.trimEnd()
     };
     if(read()!==g.top||read()!==''||read()!==g.bottom)continue;
     const end=line-b.viewportY;
     if(end<=0)continue;
     const height=rows.firstElementChild?.getBoundingClientRect().height;
     if(!height)continue;
     if(!g.panel){g.panel=makePanel(g);rows.parentNode.append(g.panel)}
     const p=g.panel;
     p.hidden=false;
     p.classList.toggle('small',term.cols<40);
     p.style.top=(start*height)+'px';p.style.height=((end-start)*height)+'px';
     p.style.fontFamily=term.options.fontFamily;
     p.style.fontSize=term.options.fontSize*Math.min(1,term.cols/32)+'px';
     p.style.color=term.options.theme.foreground;
     for(let i=Math.max(start,0);i<Math.min(end,term.rows);i++)if(rows.children[i])next.add(rows.children[i]);
     for(const mark of g.marks)if(mark.element)next.add(mark.element)
   }
   for(const node of previous)if(!next.has(node))node.classList.remove('fetch-folded');
   for(const node of next)node.classList.add('fetch-folded');
   previous=next
 }
 term.onRender(paint);
 term.onSelectionChange(paint);
 return {track,record}
}
