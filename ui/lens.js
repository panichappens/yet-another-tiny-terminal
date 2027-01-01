'use strict';

// This view consumes a snapshot, never a shell or a network client. Only small
// UI choices survive closing it, on the command's in-memory marker object.
function outputLens(data,state,actions){
 const {kind,lines,columns}=data;
 const root=el('section','lens'),head=el('div','lens-head'),list=el('div','lens-list'),foot=el('div','lens-foot');
 const title={docker:data.container?tr('Контейнеры'):tr('Образы'),table:data.title,json:'JSON',yaml:'YAML',
   proto:'Protobuf',logs:tr('События'),diff:tr('Изменения'),commits:tr('Коммиты'),http:data.status}[kind];
 const mark={docker:'server',table:'table',json:'code',yaml:'file',proto:'box',logs:'pulse',diff:'branch',commits:'branch',http:'cloud'}[kind];
 const query=el('input','lens-query'),count=el('span','lens-count');
 const label=el('strong','',title);
 const rows=()=>state.headers?data.headers:data.rows;
 const pageSize=80;
 let visible=[],page=0,expanded=false,source=false;
 const lower=x=>String(x).toLowerCase();
 const set=(b,k,v)=>{b.setAttribute(k,String(v));return b};
 function ctl(name,key,run,cls=''){
   const b=button('',run,key,'lens-btn '+cls);b.title=name;set(b,'aria-label',name);return b
 }
 function copy(text){post('copy',{text});notice(tr('Скопировано'))}
 function cell(text,cls=''){return el('span',cls,text)}
 const full=ctl(tr('Развернуть Lens'),'expand',zoom,'lens-zoom');
 const textButton=button(tr('Текст'),()=>showSource(false),'','lens-text');
 const settings=ctl(tr('Настройки Lens'),'settings',()=>preferences('autoLens'),'lens-settings');
 root.append(head,list,foot);
 set(root,'aria-label','Lens · '+title);set(foot,'aria-live','polite');
 head.append(icon(mark),label,count);
 if(kind==='http')label.className=/^[45]/.test(title)?'lens-red':'lens-green';
 state.closed??=new Set(data.rows.filter(r=>r.group&&r.depth>=2).map(r=>r.id));
 state.index??=0;
 state.headers??=kind==='http'&&!data.rows.length;
 state.col??=0;state.sort??=-1;state.dir??=1;
 function select(index,col=0){
   state.index=index;state.col=col;
   for(const node of list.querySelectorAll('[data-lens-index]')){
     const selected=Number(node.dataset.lensIndex)===index;
     node.classList.toggle('picked',selected);
     for(const c of node.querySelectorAll('[data-lens-col]'))c.classList.toggle('cell-picked',selected&&Number(c.dataset.lensCol)===col)
   }
   details()
 }
 function scrollPicked(){
   const p=list.querySelector('.picked');
   if(p)list.scrollTop=Math.max(0,p.getBoundingClientRect().top-list.getBoundingClientRect().top+list.scrollTop-list.clientHeight/2)
 }
 function pickRow(node,i){
   node.dataset.lensIndex=i;
   node.classList.toggle('picked',i===state.index);
   return node
 }
 function showSource(specific){
   const line=rows()[state.index]?.line??0;
   if(!expanded){actions.text(specific?line:null);return}
   source=!source;
   textButton.textContent=source?'Lens':tr('Текст');
   root.classList.toggle('lens-source',source);
   if(!source){render(true);return}
   list.replaceChildren();foot.hidden=true;
   lines.forEach((s,i)=>list.append(el('div','lens-source-row'+(i===line?' picked':''),s)));
   scrollPicked()
 }
 function zoom(){
   if(expanded){dismiss();return}
   expanded=true;
   const panel=modal('Lens','lens',()=>{
     expanded=false;source=false;foot.hidden=false;
     root.classList.remove('lens-source');
     textButton.textContent=tr('Текст');
     full.replaceChildren(icon('expand'));full.title=tr('Развернуть Lens');set(full,'aria-label',full.title);
     if(!actions.restore(root))return;
     render(true)
   });
   panel.classList.add('lens-modal');
   panel.querySelector('h2').classList.add('sr-only');
   full.replaceChildren(icon('shrink'));full.title=tr('Вернуться в блок');set(full,'aria-label',full.title);
   panel.append(root);query.focus({preventScroll:true});scrollPicked()
 }
 if(kind==='http'&&data.headers.length&&data.rows.length){
   const selectPart=el('select','lens-filter');
   selectPart.append(new Option(tr('Тело'),'body'),new Option(tr('Заголовки'),'headers'));
   selectPart.value=state.headers?'headers':'body';set(selectPart,'aria-label',tr('Раздел ответа'));
   selectPart.onchange=()=>{
     state.headers=!state.headers;
     [state.index,state.otherIndex]=[state.otherIndex??0,state.index];query.value='';render(true)
   };
   head.append(selectPart)
 }
 const statusColumn=columns?.findIndex(c=>c.toUpperCase()==='STATUS');
 const category=r=>kind==='logs'?r.level:r.cells[statusColumn]?.split(/\s+/)[0];
 if(kind==='logs'||statusColumn>=0){
   const options=new Set(data.rows.map(category).filter(Boolean));
   if(options.size&&options.size<=30){
     const filter=el('select','lens-filter');set(filter,'aria-label',tr('Фильтр'));
     filter.append(new Option(tr('Все'),''));
     for(const value of options)filter.append(new Option(value,value));
     filter.value=state.filter||'';filter.onchange=()=>{state.filter=filter.value;render(true)};head.append(filter)
   }
 }
 if(kind==='diff'){
   for(const step of [-1,1])head.append(ctl(step<0?tr('Предыдущее изменение'):tr('Следующее изменение'),step<0?'up':'down',()=>{
     const hunks=visible.filter(i=>data.rows[i].type==='hunk');
     if(!hunks.length)return;
     if(step<0)hunks.reverse();
     state.index=hunks.find(i=>step*(i-state.index)>0)??hunks[0];render(true)
   }))
 }
 if(data.rows.some(r=>r.group)){
   const all=ctl(tr('Свернуть или раскрыть всё'),'unfold',()=>{
     const groups=data.rows.filter(r=>r.group);
     state.closed=state.closed.size?new Set():new Set(groups.map(r=>r.id));
     render(true)
   });
   head.append(all)
 }
 query.type='search';query.placeholder=tr('Поиск');query.value=state.query||'';query.maxLength=128;
 set(query,'aria-label',tr('Поиск в Lens'));query.oninput=()=>render(true);
 head.append(query,textButton,settings,full);
 // An explicit switch to text works even if the command header has scrolled away.
 function details(){
   foot.replaceChildren();foot.hidden=false;
   const r=rows()[state.index];
   if(!r||!visible.length){foot.append(cell(tr('Нет совпадений')));return}
   const value=r.cells?.[state.col]??r.copy??r.value??lines[r.line];
   const hint=r.path||r.file||r.hash||(r.cells?columns[state.col]+' · '+value:r.level||r.key||title);
   const detail=cell(hint,'lens-detail');detail.title=hint;foot.append(detail);
   if(visible.length>pageSize){
     for(const step of [-1,1]){
       const next=ctl(step<0?tr('Назад'):tr('Далее'),step<0?'back':'next',()=>{
         state.index=visible[(page+step)*pageSize];list.scrollTop=0;render()
       });
       next.disabled=visible[(page+step)*pageSize]==null;foot.append(next);
       if(step===-1)foot.append(cell((page+1)+' / '+Math.ceil(visible.length/pageSize),'lens-page'))
     }
   }
   if(r.path)foot.append(ctl(tr('Копировать путь'),'path',()=>copy(r.path)));
   if(r.cells)foot.append(ctl(tr('Копировать строку'),'table',()=>copy(r.copy)));
   foot.append(ctl(tr('Копировать значение'),'copy',()=>copy(value),'lens-copy'));
   const jump=ctl(tr('Показать исходную строку'),'code',()=>showSource(true),'lens-jump');
   jump.append(cell(tr('Стр. {0}',r.line+1)));foot.append(jump)
 }
 function sorted(indices){
   if(!columns||state.sort<0)return indices;
   const col=state.sort;
   const compare=new Intl.Collator(document.documentElement.lang,{numeric:true});
   const number=s=>/^-?\d+(\.\d+)?$/.test(s)?Number(s):NaN;
   return indices.sort((a,b)=>{
     const x=data.rows[a].cells[col],y=data.rows[b].cells[col];
     return state.dir*(number(x)-number(y)||compare.compare(x,y))
   })
 }
 function table(indices){
   const t=el('table','lens-table'),header=t.createTHead().insertRow(),body=t.createTBody();
   const names=kind==='docker'?new Map([
     ['NAMES',tr('Имя')],['IMAGE',tr('Образ')],['STATUS',tr('Статус')],['PORTS',tr('Порты')],
     ['CONTAINER ID','ID'],['COMMAND',tr('Команда')],['CREATED',tr('Создан')],['IMAGE ID','ID'],
     ['REPOSITORY',tr('Репозиторий')],['TAG',tr('Тег')],['SIZE',tr('Размер')]
   ]):new Map();
   columns.forEach((name,j)=>{
     const th=el('th'),active=state.sort===j;
     const b=button(names.get(name)||name,()=>{
       state.dir=state.sort===j?-state.dir:1;state.sort=j;render(true)
     },active?(state.dir>0?'up':'down'):'');
     if(active)set(th,'aria-sort',state.dir>0?'ascending':'descending');
     b.title=name;th.append(b);header.append(th)
   });
   for(const i of indices){
     const r=data.rows[i],row=pickRow(body.insertRow(),i);
     r.cells.forEach((s,j)=>{
       const c=row.insertCell(),b=button(s||'—',()=>select(i,j));
       b.title=s;b.dataset.lensCol=j;
       if(j===state.col&&state.index===i)b.classList.add('cell-picked');
       if(j===statusColumn&&kind==='docker')b.classList.add(/^Up\b/.test(s)?'lens-green':/^Exited/.test(s)?'lens-red':'lens-gold');
       else if(columns[j]==='PORTS')b.classList.add('lens-blue');
       c.append(b)
     })
   }
   list.append(t)
 }
 function treeRow(r,i){
   const closed=state.closed.has(i)&&!query.value;
   const b=button('',()=>{
     if(r.group&&!query.value){
       if(closed)state.closed.delete(i);else state.closed.add(i);
       state.index=i;render()
     }else select(i)
   },r.group?(closed?'next':'down'):'','lens-node');
   if(r.group)set(b,'aria-expanded',!closed);
   else b.append(cell(r.number!==undefined?'#'+r.number:'','lens-tag'));
   if(['service','rpc','message','enum','oneof'].includes(r.type))b.append(cell(r.type,'lens-purple'));
   b.append(cell(r.key,'lens-blue'));
   const node=pickRow(el('div','lens-tree'),i);
   node.style.setProperty('--level',Math.min(r.depth||0,12));
   node.append(b);
   if(r.links?.some(x=>x!=null)){
     for(const [j,key] of r.refs.entries()){
       if(j)node.append(cell('→'));
       else if(r.value.startsWith('repeated ')||r.value.startsWith('optional '))node.append(cell(r.value.split(' ')[0],'lens-purple'));
       const dest=r.links[j];
       if(dest==null)node.append(cell(key));
       else node.append(button(key,()=>{
         query.value='';state.index=dest;
         for(let p=dest;p!=null;p=data.rows[p].parent)state.closed.delete(p);
         render(true)
       },'external','lens-ref'))
     }
   }else if(kind==='proto'&&data.schema&&r.value){
     node.append(cell(r.value,'lens-muted'))
   }else if(r.value!=null){
     const color=r.group?'muted':r.type==='string'?'green':r.type==='number'?'purple':r.type==='boolean'?'gold':'';
     b.append(cell(r.value,color?'lens-'+color:''))
   }
   if(r.type&&!r.group&&kind!=='proto')node.append(cell(r.type,'lens-type'));
   list.append(node)
 }
 function render(center=false){
   const all=rows(),q=lower(query.value.trim()),keep=list.scrollTop;
   state.query=query.value;
   visible=[];const ancestors=new Set();
   for(let i=0;i<all.length;i++){
     const r=all[i];
     if(!q&&r.group&&state.closed.has(i)){visible.push(i);i=r.end;continue}
     if(state.filter&&category(r)!==state.filter)continue;
     if(q&&!lower([r.path,r.key,r.value,r.hash,r.author,r.subject,r.file,r.cells?.join(' '),r.path?null:lines[r.line]].join(' ')).includes(q))continue;
     visible.push(i);
     if(q)for(let p=r.parent;p!=null;p=all[p].parent)ancestors.add(p)
   }
   const matches=visible.length;
   if(!visible.includes(state.index)&&visible.length)state.index=visible[0];
   if(ancestors.size)visible=Array.from(new Set([...ancestors,...visible])).sort((a,b)=>a-b);
   sorted(visible);
   page=Math.max(0,Math.floor(visible.indexOf(state.index)/pageSize));
   const indices=visible.slice(page*pageSize,page*pageSize+pageSize);
   count.textContent=kind==='diff'?'+'+data.added+'  −'+data.removed:matches===all.length?String(matches):matches+' / '+all.length;
   list.replaceChildren();
   if(!indices.length)list.append(el('div','lens-empty',tr('Нет совпадений')));
   else if(columns)table(indices);
   else for(const i of indices){
     const r=all[i],line=lines[r.line];
     if(kind==='diff'){
       const b=button('',()=>select(i),r.type==='file'?'file':'','lens-row diff-'+r.type);
       if(r.type==='file')b.append(cell(r.file));
       else if(r.type==='hunk')b.append(cell(line));
       else b.append(cell(r.a??'','lens-num'),cell(r.b??'','lens-num'),cell(line,'lens-code'));
       list.append(pickRow(b,i))
     }else if(kind==='commits'){
       if(!r.hash){list.append(el('div','lens-graph',r.graph));continue}
       const b=button('',()=>select(i),'','lens-row');
       b.append(cell(r.graph,'lens-graph'),cell(r.hash.slice(0,8),'lens-gold'),cell(r.subject),cell(r.author,'lens-type'));
       list.append(pickRow(b,i))
     }else if(kind==='logs'){
       const open=state.event===i;
       const b=button('',()=>{state.index=i;state.event=open?null:i;render()},open?'down':'next','lens-row');
       set(b,'aria-expanded',open);
       b.append(cell(r.time,'lens-muted'),cell(r.level,/error|fatal/i.test(r.level)?'lens-red':/warn/i.test(r.level)?'lens-gold':'lens-green'),cell(r.service,'lens-blue'),cell(r.message));
       list.append(pickRow(b,i));
       if(open)list.append(el('div','lens-event',line))
     }else treeRow(r,i)
   }
   details();list.scrollTop=keep;
   if(center)scrollPicked()
 }
 root.addEventListener('click',e=>e.stopPropagation());
 root.addEventListener('pointerdown',actions.activate);
 root.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
 root.addEventListener('contextmenu',e=>e.stopPropagation());
 render();
 return {root,zoom,scrollPicked,get line(){return rows()[state.index]?.line},get expanded(){return expanded}}
}
