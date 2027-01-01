'use strict';
const replies=new Map();
function nativeQuery(type,args){
 const token=uid();
 return new Promise(resolve=>{
   const timer=setTimeout(()=>{replies.delete(token);resolve({error:tr('Не удалось дождаться ответа.')})},30000);
   replies.set(token,value=>{clearTimeout(timer);resolve(value)});
   post(type,{...args,token})
 })
}
function deliverResponse(d){const fn=replies.get(d.token);replies.delete(d.token);fn?.(d.value)}
function fileAction(kind,text,options={}){
 return nativeQuery('file',{id:activeView()?.n.id,kind,text,...options})
}
function showExcerpt(reply){
 const form=modal(base(reply.path)+' · '+reply.line,'code');
 form.classList.add('reader');
 const pre=el('pre','source-lines');
 reply.lines.forEach((text,i)=>{
   const num=reply.start+i,row=el('div',num===reply.line?'target-line':'');
   row.append(el('span','line-number',num),text||' ');pre.append(row)
 });
 const end=el('div','inline-actions');
 end.append(el('small','',short(reply.path)),el('div','spacer'),button(tr('Открыть файл'),()=>openLocal(reply.path),'file'),button(tr('Готово'),dismiss,'','primary'));
 form.append(pre,end);pre.querySelector('.target-line')?.scrollIntoView({block:'center'})
}
async function openLocal(text,params={}){
 const reply=await fileAction('open',text,params);
 if(reply.error)notice(reply.error);
 else if(reply.items)browseFiles(reply.path,reply);
 else if(reply.lines)showExcerpt(reply)
}
function pathInfo(text){
 const m=/^(.*?)(?::([1-9]\d{0,7})(?::([1-9]\d{0,5}))?)?$/.exec(text);
 return m?{text:m[1],line:Number(m[2]||0),column:Number(m[3]||1)}:null
}
// Derive ranges from terminal cells rather than JS string offsets. The path
// is resolved by AppKit only on explicit click, never on hover or output.
function linksAt(v,y){
 const b=v.term.buffer.active;
 if(b.type!=='normal')return [];
 let start=y-1,end=start;
 while(start>0&&b.getLine(start)?.isWrapped&&y-start<12)start--;
 while(b.getLine(end+1)?.isWrapped&&end-start<16)end++;
 const cells=[];let source='';
 for(let i=start;i<=end;i++){
   const line=b.getLine(i);if(!line)return [];
   for(let x=0;x<line.length;x++){
     const cell=line.getCell(x);if(!cell?.getWidth())continue;
     const c=cell.getChars()||' ';
     for(let k=0;k<c.length;k++)cells.push({x:x+1,y:i+1});
     source+=c
   }
 }
 const links=[];
 for(const m of source.matchAll(/(?:^|[\s([{=])(?:"([^"\n]+)"|'([^'\n]+)'|((?:\\ |[^\s"'<>()[\]{};,])+))/gu)){
   const raw=m[1]||m[2]||m[3],token=raw.replace(/[:.,]+$/,'');
   const path=pathInfo(token.replaceAll('\\ ',' '));
   if(!path||!path.text||path.text.includes('://')||/^[a-z]+:\/\//i.test(raw))continue;
   if(!/(?:\/|\.[\p{L}\d_+-]+$)/u.test(path.text)&&!path.line&&!/^(?:Makefile|Dockerfile|README|LICENSE)$/.test(path.text))continue;
   const offset=m.index+m[0].indexOf(raw),from=cells[offset],to=cells[offset+token.length-1];
   if(!from||!to||from.y>y||to.y<y)continue;
   const base=v.blocks.directoryAt(start);
   const link={range:{start:from,end:to},text:token,decorations:{underline:false,pointerCursor:false},
     hover(event){v.fileHover=link;highlightPath(v,event.metaKey)},
     leave(){if(v.fileHover===link)v.fileHover=null},
     activate(event){
       if(!event.metaKey)return;
       event.preventDefault();event.stopPropagation();
       if(/^(?:localhost|127\.0\.0\.1):[1-9]\d{0,4}$/i.test(token)&&path.line<=65535){
         openLink(event,'http://'+token);return
       }
       openLocal(path.text,{base,line:path.line,column:path.column})
     }};
   links.push(link)
 }
 return links
}
function highlightPath(v,on){
 const d=v?.fileHover?.decorations;
 if(d){d.underline=on;d.pointerCursor=on}
}
function installFileLinks(v){
 v.host.addEventListener('pointermove',ev=>highlightPath(v,ev.metaKey));
 v.host.addEventListener('pointerleave',()=>{highlightPath(v,false);v.fileHover=null});
 v.term.registerLinkProvider({provideLinks:(y,cb)=>cb(linksAt(v,y))});
 v.node.addEventListener('keydown',e=>{
   if(e.key==='Meta')highlightPath(v,true);
   if(v.running||v.term.buffer.active.type!=='normal'||e.code!=='Space'||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||!v.term.hasSelection())return;
   const path=pathInfo(v.term.getSelection().trim().replace(/^['"]|['"]$/g,''));
   if(!path||!path.text||/[\r\n]/.test(path.text)||!/[./]/.test(path.text))return;
   e.preventDefault();e.stopImmediatePropagation();
   const y=v.term.getSelectionPosition()?.start.y;
   previewLocal(path.text,v.blocks.directoryAt(y))
 },true);
 v.node.addEventListener('keyup',e=>{if(e.key==='Meta')highlightPath(v,false)},true)
}
async function previewLocal(text,base){
 const r=await fileAction('preview',text,{base});if(r.error)notice(r.error)
}
function browseFiles(dir,initial){
 const form=modal(tr('Файлы и папки'),'folder');form.classList.add('browser');
 const header=el('div','browser-path'),list=el('div','file-items'),end=el('div','inline-actions');
 const input=textInput('',tr('Фильтр по имени')),info=el('small','', tr('Пробел · Просмотр'));
 const up=iconAction(tr('На уровень выше'),'up',()=>load(folder.parent)),crumbs=el('div','crumbs');
 const hidden=iconAction(tr('Показать скрытые файлы'),'eye',()=>{dots=!dots;load(folder.path)});
 const finder=button('Finder',()=>fileAction('finder',folder.path),'folder');
 const open=button(tr('Новая вкладка'),()=>{dismiss();rememberProject(folder.path);addTab(folder.path)},'plus','primary');
 let folder,dots=false,selected=0,files=[],seq=0;
 header.append(up,crumbs,hidden);end.append(info,el('div','spacer'),finder,open);
 form.append(header,input,list,end);
 function choose(i){
   if(!files.length)return;
   list.children[selected]?.removeAttribute('aria-selected');selected=clamp(i,0,files.length-1);
   const row=list.children[selected];row.setAttribute('aria-selected','true');row.scrollIntoView({block:'nearest'})
 }
 function enter(i){
   const f=files[i];if(!f)return;
   if(f.folder)load(f.path);else openLocal(f.path)
 }
 function fill(){
   files=folder.items.filter(f=>f.name.toLowerCase().includes(input.value.toLowerCase())).map(f=>({...f,path:(folder.path==='/'?'':folder.path)+'/'+f.name}));
   list.replaceChildren();selected=0;
   for(const [i,f] of files.entries()){
     const row=button(f.name,()=>{choose(i);input.focus()},f.folder?'folder':'file','result');
     row.title=f.path;row.tabIndex=-1;row.dir='auto';row.ondblclick=()=>enter(i);
     if(f.folder){row.append(el('div','spacer'),icon('next'));row.onclick=()=>enter(i)}
     list.append(row)
   }
   if(!files.length)list.append(el('p','no-match',tr('Нет файлов')));
   choose(0)
 }
 async function load(path,data){
   const ticket=++seq;up.disabled=hidden.disabled=finder.disabled=open.disabled=true;
   const r=data||await fileAction('list',path,{hidden:dots});
   if(!list.isConnected||ticket!==seq)return;
   if(r.error){notice(r.error);if(!folder){dismiss();return}}
   else folder=r;
   up.disabled=folder.path==='/';hidden.disabled=finder.disabled=open.disabled=false;
   hidden.setAttribute('aria-pressed',String(dots));
   const relative=short(folder.path),local=relative.startsWith('~');
   let part=local?home:'';
   crumbs.replaceChildren(button(local?'~':'/',()=>load(local?home:'/')));
   for(const name of (local?relative.slice(1):relative).split('/').filter(Boolean)){
     part+='/'+name;const to=part;
     crumbs.append(icon('next'),button(name,()=>load(to)))
   }
   crumbs.scrollLeft=crumbs.scrollWidth;
   input.value='';fill();input.focus()
 }
 input.oninput=()=>{if(folder)fill()};
 input.onkeydown=e=>{
   if(!folder||e.isComposing)return;
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();choose(selected+(e.key==='ArrowDown'?1:-1))}
   else if(e.key==='Enter'||(e.key==='ArrowRight'&&files[selected]?.folder&&input.selectionStart===input.value.length)){e.preventDefault();enter(selected)}
   else if(e.key==='ArrowLeft'&&!input.value){e.preventDefault();load(folder.parent)}
   else if(e.code==='Space'&&!e.shiftKey&&files[selected]){e.preventDefault();previewLocal(files[selected].path,folder.path)}
 };
 load(dir,initial)
}
