'use strict';

function iconAction(title,key,action,cls=''){
 const b=button('',action,key,cls);
 b.title=title;b.setAttribute('aria-label',title);return b
}
function optionList(items,value,label){
 const node=el('select');node.setAttribute('aria-label',label);
 for(const [id,title] of items)node.append(new Option(title,id));
 node.value=value;return node
}
function safeLine(s){return typeof s==='string'&&s.trim()&&s.length<=8192&&!/[\x00-\x1f\x7f-\x9f\u2028\u2029]/.test(s)}
function insertSaved(cmd){
 const v=activeView();
 if(!safeLine(cmd)||!v?.blocks.emptyPrompt()){
   notice(tr('Для вставки нужна пустая строка с приглашением yatt'));return
 }
 dismiss();v.blocks.expand();v.term.scrollToBottom();paste(v,cmd)
}
function historyPanel(favorites=false){
 const project=space();
 const pinned=project.pins??=[];
 const savedList=()=>favorites==='pins'?pinned:model.favorites;
 hideWelcome();endSearch(false);
 const form=modal(tr('История команд'),'clock');
 form.classList.add('history');
 const items=space().tabs.flatMap(t=>leaves(t.root).flatMap(n=>terminals.get(n.id)?.blocks.entries()||[]))
   .sort((a,b)=>b.g.at-a.g.at);
 const head=el('div','palette-head'),input=textInput('',tr('Поиск по командам и выводу'));
 input.maxLength=256;input.id='history-query';input.setAttribute('aria-label',input.placeholder);
 head.append(icon('search'),input,button('esc',dismiss,'','esc'));
 const filters=el('div','history-filters'),all=button(tr('История'),()=>switchMode(false),'clock'),
   stars=button(tr('Избранное'),()=>switchMode(true),'star'),bad=button(tr('Ошибки'),()=>{errors=!errors;update();input.focus()},'alert'),
   time=optionList([['0',tr('Любое время')],['1000',tr('От 1 с')],['5000',tr('От 5 с')],['30000',tr('От 30 с')],['60000',tr('От 1 мин')]],'0',tr('Длительность'));
 time.id='history-time';
 const pins=button(tr('В проекте'),()=>switchMode('pins'),'pin','history-pins');
 pins.title=spaceLabel(project);bad.classList.add('history-errors');
 filters.append(all,stars,pins,el('div','spacer'),bad,time);
 const panes=el('div','history-panes'),list=el('div','history-list'),right=el('div','history-detail');
 const foot=el('div','palette-help'),counter=el('span');
 foot.append(counter,el('div','spacer'),el('span','',tr('↑ ↓   Выбрать')),el('span','',tr('↵   Перейти')));
 panes.append(list,right);form.querySelector('h2').className='sr-only';form.append(head,filters,panes,foot);
 let errors=false,rows=[],idx=-1,epoch=0,edit=false,query='';
 function switchMode(saved){
   favorites=saved;input.value='';input.placeholder=saved?tr('Поиск по избранному'):tr('Поиск по командам и выводу');
   foot.lastChild.textContent=saved?tr('↵   Вставить'):tr('↵   Перейти');update();input.focus()
 }
 function toggleStar(item,local=false){
   const collection=local?pinned:model.favorites;
   const old=collection.find(x=>x.cmd===item.cmd);
   if(!old&&collection.length>=200){notice(tr('В избранном уже 200 команд'));return}
   edit=true;
   const name=textInput(old?.name||item.name||'',tr('Например, Проверка сборки')),saveName=button(tr('Сохранить'),commit,'','primary');
   const controls=el('div','inline-actions');
   controls.append(button(tr('Отмена'),()=>{select(idx);input.focus()}),saveName);
   right.replaceChildren(el('b','',old?tr('Изменить название'):local?tr('Закрепить в «{0}»',spaceLabel(project)):tr('В избранное')),field(tr('Название команды'),name),
     el('pre','',item.cmd),el('p','help',tr('Название и команда сохранятся на этом Mac. Проверь, что в команде нет секретов.')),controls);
   name.onkeydown=e=>{
     if(e.key==='Enter'){e.preventDefault();commit()}
   };
   name.focus();name.select();
   function commit(){
     if(!name.value.trim()){name.focus();return}
     if(old)old.name=name.value.trim();else collection.unshift({name:name.value.trim(),cmd:item.cmd});
     save();input.focus();update()
   }
 }
 function open(item){
   if(!item||edit)return;
   if(favorites){insertSaved(item.cmd);return}
   dismiss();
   if(focusById(item.v.n.id))item.v.blocks.jump(item.g)
 }
 function select(i){
   if(i<0||i>=rows.length)return;
   list.children[idx]?.removeAttribute('aria-current');
   idx=i;edit=false;
   const row=list.children[i],item=rows[i];
   row.setAttribute('aria-current','true');row.scrollIntoView({block:'nearest'});
   const info=el('div','summary-row'),actions=el('div','inline-actions');
   info.title=favorites?item.name:item.g.cwd;
   const fav=model.favorites.some(x=>x.cmd===item.cmd);
   info.append(el('span','',favorites?item.name:short(item.g.cwd)),el('div','spacer'));
   if(!favorites&&item.g.code)info.append(el('small','danger',tr('Код ')+item.g.code));
   if((item.plain||favorites)&&safeLine(item.cmd)){
     const pin=pinned.some(x=>x.cmd===item.cmd);
     if(favorites!=='pins')info.append(iconAction(fav?tr('Изменить название'):tr('В избранное'),fav?'rename':'star',()=>toggleStar(item),'save-star'));
     const mark=iconAction(pin?tr('Переименовать в «{0}»',spaceLabel(project)):tr('Закрепить в «{0}»',spaceLabel(project)),
       favorites==='pins'?'rename':'pin',()=>toggleStar(item,true),'save-pin');
     mark.classList.toggle('pinned',pin);info.append(mark)
   }
   right.replaceChildren(info,el('code','history-cmd',item.cmd));
   if(favorites){
     right.append(el('p','help',tr('Команда появится в текущей строке ввода. Для запуска нажми Enter.')),el('div','spacer'));
     actions.append(iconAction(favorites==='pins'?tr('Открепить команду'):tr('Убрать из избранного'),'trash',()=>{
       const saved=savedList(),at=saved.indexOf(item);if(at>=0)saved.splice(at,1);save();update();input.focus()
     },'danger'))
   }else{
     const content=item.output(),pre=el('pre','history-output');
     const at=query?content.toLowerCase().indexOf(query):-1;
     const begin=Math.max(0,at-240),end=begin+6000;
     if(at>=0)pre.append(begin?'…':'',content.slice(begin,at),el('mark','',content.slice(at,at+query.length)),content.slice(at+query.length,end));
     else pre.textContent=content.slice(0,end)||tr('Без вывода');
     if(end<content.length)pre.append('…');
     right.append(pre);
     if(at>=0)pre.querySelector('mark').scrollIntoView({block:'nearest'});
     if(content)actions.append(iconAction(tr('Копировать вывод'),'copy',()=>item.v.blocks.copy(item.g)))
   }
   actions.append(el('div','spacer'),button(favorites?tr('Вставить'):tr('К команде'),()=>open(item),favorites?'terminal':'next','primary'));
   right.append(actions)
 }
 function append(item){
   const i=rows.length,row=button('',()=>{select(i);input.focus()},favorites==='pins'?'pin':favorites?'star':item.g.code?'alert':'terminal','history-item');
   const label=el('span','row-label'),meta=favorites?item.cmd:tabTitle(item.v.t)+'  ·  '+new Date(item.g.at).toLocaleTimeString(document.documentElement.lang,{hour:'2-digit',minute:'2-digit'});
   label.append(el('b','',favorites?item.name:item.cmd),el('small','',meta));
   row.append(label);
   if(!favorites)row.append(el('small',item.g.code?'danger':'',duration(item.g.ms)));
   row.ondblclick=()=>open(item);row.tabIndex=-1;
   rows.push(item);list.append(row);if(!i)select(0)
 }
 // Read the live buffer in small batches. Never add scrollback to the saved layout.
 function update(){
   const token=++epoch,source=favorites?savedList():items,q=input.value.trim().toLowerCase();
   query=q;edit=false;rows=[];idx=-1;list.replaceChildren();right.replaceChildren();
   all.setAttribute('aria-pressed',String(!favorites));stars.setAttribute('aria-pressed',String(favorites===true));
   pins.setAttribute('aria-pressed',String(favorites==='pins'));
   bad.hidden=time.hidden=favorites;bad.setAttribute('aria-pressed',String(errors));
   const ms=Number(time.value);
   let pos=0;
   function scan(){
     if(token!==epoch||!list.isConnected)return;
     const until=performance.now()+7;
     while(pos<source.length){
       const x=source[pos++];
       if(favorites||((!errors||x.g.code)&&x.g.ms>=ms)){
         if(!q||x.cmd.toLowerCase().includes(q)||(favorites?x.name:x.output()).toLowerCase().includes(q))append(x)
       }
       if(performance.now()>=until)break
     }
     counter.textContent=pos<source.length?tr('Поиск…'):spaceLabel(space())+' · '+rows.length;
     if(pos<source.length)setTimeout(scan,0);
     else if(!rows.length)list.append(el('p','no-match',q||errors||ms?tr('Ничего не найдено'):favorites==='pins'?tr('Закрепи команду из истории значком булавки.'):favorites?tr('Добавь команду из истории через звёздочку.'):tr('Здесь появятся выполненные команды.')))
   }
   scan()
 }
 input.oninput=update;time.onchange=()=>{update();input.focus()};
 input.onkeydown=e=>{
   if(e.isComposing)return;
   if(e.key==='Enter'){e.preventDefault();open(rows[idx])}
   if(['ArrowDown','ArrowUp'].includes(e.key)&&rows.length){
     e.preventDefault();select((idx+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length)
   }
 };
 switchMode(favorites)
}
