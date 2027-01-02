'use strict';

// The example uses the renderer's palette and font without opening another
// shell, executing a command, or reading from the current pane.
function settingsSample(){
 const sample=el('div','settings-sample'),code=el('div','sample-code');
 sample.setAttribute('role','img');
 sample.setAttribute('aria-label',tr('Предпросмотр терминала'));
 const prompt=()=>el('span','sample-prompt');
 const command=el('div'),result=el('div'),entry=el('div');
 command.append(prompt(),el('span','sample-green','git'),' status -sb');
 result.append('## ',el('span','sample-green','main'),'...',el('span','sample-blue','origin/main'));
 entry.append(prompt(),el('span','sample-cursor'));
 code.append(command,result,entry);sample.append(code);
 return sample
}
function paintSettingsSample(){
 const sample=$('.settings-sample');
 if(!sample)return;
 const t=termSettings();
 const code=sample.querySelector('.sample-code');
 code.style.fontFamily=t.fontFamily;code.style.fontSize=t.fontSize+'px';code.style.color=t.theme.foreground;
 // Match the rendered grid, including the selected font's native leading.
 requestAnimationFrame(()=>{
   const row=activeView()?.host.querySelector('.xterm-rows')?.firstElementChild;
   const height=row?.getBoundingClientRect().height;
   if(height&&code.isConnected)code.style.lineHeight=height+'px'
 });
 code.style.setProperty('--sample-green',t.theme.green);
 code.style.setProperty('--sample-blue',t.theme.blue);
 code.dataset.cursor=t.cursorStyle;code.classList.toggle('blinking',t.cursorBlink)
}
function toolsSample(){
 const scene=el('div','tools-sample'),lens=el('div','sample-lens'),peek=el('div','sample-peek');
 scene.setAttribute('aria-hidden','true');
 const data=el('strong'),build=el('strong'),progress=el('div','sample-progress');
 data.append(icon('code'),'JSON');
 lens.append(data,el('code','','name   "studio"'),el('code','','port   3000'));
 build.append(el('span','sample-prompt'),'npm run build');
 progress.append(el('i'),el('span','','68%'));
 peek.append(build,progress);scene.append(lens,peek);
 return scene
}
// Search links to the original controls, including individual status items.
// The preview and the undo snapshot survive a jump between pages.
function settingsSearch(field,results,entries,showResults,jump){
 const normalize=value=>value.toLowerCase().replaceAll('ё','е');
 const query=textInput('',tr('Поиск'));
 results.id='prefs-results';results.setAttribute('aria-label',tr('Результаты поиска'));
 query.id='prefs-query';query.setAttribute('role','searchbox');query.setAttribute('aria-label',tr('Поиск настроек'));
 query.setAttribute('aria-controls',results.id);
 const clear=iconAction(tr('Очистить поиск'),'x',()=>{showResults(false);query.focus()});
 clear.id='prefs-clear';clear.hidden=true;
 field.append(icon('search'),query,clear);
 function reset(){
   query.value='';clear.hidden=true;results.replaceChildren();results.hidden=true
 }
 query.oninput=()=>{
   clear.hidden=!query.value;
   const words=normalize(query.value.trim()).split(/\s+/);
   results.replaceChildren();results.hidden=!words[0];
   showResults(!results.hidden);
   if(results.hidden)return;
   for(const {title,mark,page,control,tags} of entries){
     const text=normalize(title+' '+tags);
     if(!words.every(word=>text.includes(word)))continue;
     const option=button(title,()=>jump(control),mark,'pref-match');
     option.append(el('small','',page),icon('next'));
     results.append(option)
   }
   if(!results.childElementCount)results.append(el('div','no-match',tr('Ничего не найдено')));
   results.scrollTop=0
 };
 function navigate(e){
   if(e.isComposing||results.hidden)return;
   if(e.key==='Enter'&&e.target===query){e.preventDefault();results.querySelector('button')?.click()}
   if(!['ArrowDown','ArrowUp'].includes(e.key))return;
   e.preventDefault();
   const items=[query,...results.querySelectorAll('button')];
   items[(items.indexOf(e.target)+(e.key==='ArrowDown'?1:items.length-1))%items.length].focus()
 }
 query.onkeydown=results.onkeydown=navigate;
 return reset
}
function preferences(key,originalLook){
 const form=modal(tr('Настройки'),'settings',render),p=model.prefs;
 form.classList.add('preferences');
 const visualKeys=['mode','blockStyle','opacity','font','size','cursor','blink'];
 const original=originalLook||Object.fromEntries(visualKeys.map(k=>[k,p[k]]));
 const rail=el('div','prefs-rail'),tabs=el('div','prefs-tabs'),body=el('div','prefs-body');
 const head=el('div','prefs-head'),title=el('h3'),search=el('div','prefs-search'),results=el('div','prefs-list prefs-results');
 const sections=[
   [tr('Оформление'),'appearance','look'],[tr('Поведение'),'bolt','behavior'],
   [tr('Интерфейс'),'sidebar','controls'],[tr('Терминал'),'terminal','shell-prefs'],
   [tr('Lens и Peek'),'lens','lens-peek']
 ];
 const pages=sections.map(([,,name])=>el('section','prefs-list '+name));
 const [look,behavior,controls,shell,tools]=pages;
 const sample=settingsSample();
 const undo=button(tr('Вернуть оформление'),restore,'restore','restore-look');
 undo.title=tr('Вернуть вид терминала на момент открытия настроек');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',tr('Разделы настроек'));
 tabs.setAttribute('aria-orientation','vertical');
 let current=0;
 function activatePage(index,focus){
   if(index>=0){current=index;resetSearch()}
   pages.forEach((section,i)=>{
     section.hidden=index!==i;
     const tab=tabs.children[i];tab.tabIndex=i===current?0:-1;
     tab.setAttribute('aria-selected',String(index===i))
   });
   title.textContent=index<0?tr('Результаты поиска'):sections[index][0];
   sample.hidden=undo.hidden=index!==0;
   if(index<0)return;
   pages[index].scrollTop=0;
   if(focus)tabs.children[index].focus()
 }
 pages.forEach((section,i)=>{
   const [label,mark]=sections[i];
   const tab=button(label,()=>activatePage(i,true),mark);
   section.id='prefs-page-'+i;tab.id='prefs-tab-'+i;
   tab.setAttribute('role','tab');tab.setAttribute('aria-controls',section.id);
   section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby',tab.id);
   tab.onkeydown=e=>{
     const n=pages.length;
     const dest={Home:0,End:n-1,ArrowDown:(i+1)%n,ArrowRight:(i+1)%n,ArrowUp:(i+n-1)%n,ArrowLeft:(i+n-1)%n};
     if(Object.hasOwn(dest,e.key)){e.preventDefault();activatePage(dest[e.key],true)}
   };
   tabs.append(tab)
 });
 const name=form.querySelector('h2');
 name.firstChild.replaceWith(el('span','frost-mark'));
 rail.append(name,search,tabs);
 head.append(title,undo,button(tr('Готово'),dismiss,'','primary'));
 body.append(head,sample,...pages,results);form.append(rail,body);
 function group(page,label,mark){
   if(label){
     const heading=el('h4','',label);
     if(mark)heading.prepend(icon(mark));
     page.append(heading)
   }
   const box=el('div','pref-group');page.append(box);return box
 }
 function syncUndo(){undo.disabled=visualKeys.every(k=>p[k]===original[k])}
 function change(k,value,commit=true){
   if(k==='language'){
     setLanguage(value);render();preferences('language',original);return
   }
   p[k]=value;
   if(k==='mode')refreshAppearance();
   else if(k==='autoPeek')showElapsed(activeView());
   else if(k==='peekOnBackground'&&!value)peekBackground(false);
   else if(k==='blockStyle')document.documentElement.dataset.blockStyle=projectSetting(k);
   else if(k==='opacity')document.documentElement.style.setProperty('--glass',value+'%');
   else if(['notify','shortcut','floatShortcut','autoUpdates'].includes(k))uiTheme();
   else if(visualKeys.includes(k)){
     const option={font:'fontFamily',size:'fontSize',cursor:'cursorStyle',blink:'cursorBlink'}[k];
     const t=termSettings();
     for(const v of terminals.values())v.term.options[option]=t[option];
     if(k==='font'||k==='size')fitAll();
     paintSettingsSample()
   }
   syncUndo();if(commit)save()
 }
 function restore(){
   Object.assign(p,original);
   for(const input of look.querySelectorAll('[data-setting]')){
     const value=p[input.dataset.setting];
     if(input.type==='radio')input.checked=input.value===value;
     else if(input.type==='checkbox')input.checked=value;
     else input.value=value;
     if(input.type==='range')updateRange(input)
   }
   refreshAppearance();syncUndo();save();tabs.children[0].focus()
 }
 function row(page,title,control,hint){
   const item=el('div','pref-row'),label=el('div','pref-name',title);
   if(hint){
     const note=el('small','',hint);note.id='hint-'+control.dataset.setting;
     control.setAttribute('aria-describedby',note.id);label.append(note)
   }
   item.append(label,control);page.append(item);
   if(control.type==='checkbox')item.onclick=e=>{if(e.target!==control)control.click()}
 }
 function segments(k,title,options,page){
   const group=el('div','pref-segments '+({language:'languages',mode:'appearance',cursor:'cursor-options',blockStyle:'block-options'}[k]));
   group.setAttribute('role','radiogroup');group.setAttribute('aria-label',title);
   for(const [value,name] of options){
     const label=el('label'),input=el('input'),face=el('span','',name);
     input.type='radio';input.name=k;input.value=value;input.dataset.setting=k;
     if(k==='language')face.lang=value;
     if(k==='mode')face.prepend(icon(value));
     input.checked=p[k]===value;input.onchange=()=>{if(input.checked)change(k,value)};
     if(k==='cursor'){
       const shape=el('i','shape '+value);shape.setAttribute('aria-hidden','true');face.prepend(shape)
     }
     if(k==='blockStyle'){
       const mark=el('i','block-swatch '+value);mark.setAttribute('aria-hidden','true');face.prepend(mark)
     }
     label.append(input,face);group.append(label)
   }
   row(page,title,group)
 }
 function updateRange(input){
   const caption=input.nextElementSibling;
   caption.textContent=input.value+(input.dataset.setting==='size'?tr(' пт'):'%');
   input.setAttribute('aria-valuetext',caption.textContent);
   input.style.setProperty('--fill',100*(input.valueAsNumber-input.min)/(input.max-input.min)+'%')
 }
 function slider(k,min,max,page){
   const group=el('div','pref-slider'),input=el('input'),title=tr(settingsCatalog[k][0]);
   input.type='range';input.min=min;input.max=max;input.value=p[k];input.dataset.setting=k;
   input.setAttribute('aria-label',title);
   input.oninput=()=>{updateRange(input);change(k,input.valueAsNumber,false)};
   input.onchange=save;
   group.append(input,el('output'));updateRange(input);
   row(page,title,group)
 }
 function toggle(page,k,title,hint){
   const input=el('input','pref-switch');
   input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',title);
   input.dataset.setting=k;input.checked=p[k];input.onchange=()=>change(k,input.checked);
   row(page,title,input,hint)
 }
 const windowStyle=group(look),textStyle=group(look);
 segments('mode',tr('Тема'),[['dark','Dark'],['light','Light'],['system','System']],windowStyle);
 slider('opacity',48,100,windowStyle);
 segments('blockStyle',tr('Блоки команд'),[['line',tr('Линия')],['section',tr('Секция')]],windowStyle);
 const family=el('select');family.dataset.setting='font';family.setAttribute('aria-label',tr('Шрифт'));
 for(const name of new Set(['Menlo','Monaco',...fonts]))family.append(new Option(name,name));
 family.value=p.font;family.onchange=()=>change('font',family.value);
 row(textStyle,tr('Шрифт'),family);slider('size',10,24,textStyle);
 segments('cursor',tr('Курсор'),[['bar',tr('Линия')],['block',tr('Блок')],['underline',tr('Черта')]],textStyle);
 toggle(textStyle,'blink',tr('Мигание курсора'));

 const windowOptions=group(behavior,tr('Окно'),'expand');
 toggle(windowOptions,'shortcut',tr('Быстрый вызов'),tr('⌥ Пробел показывает или скрывает окно, пока приложение запущено.'));
 toggle(windowOptions,'floatShortcut',tr('Плавающее окно'),tr('При быстром вызове через ⌥ Пробел открывать терминал поверх других окон.'));
 const background=group(behavior,tr('Уведомления и обновления'),'bell');
 toggle(background,'notify',tr('Завершение команд'),tr('Уведомлять, если команда заняла 15 секунд или дольше и ты работаешь в другом приложении.'));
 toggle(background,'autoUpdates',tr('Проверять обновления'),tr('Раз в сутки через GitHub. Установка при выходе с твоего согласия.'));

 segments('language',tr('Язык'),[['en','English'],['ru','Русский']],group(controls));
 statusOptions(group(controls,tr('Строка состояния'),'vertical'));

 const session=group(shell,tr('Новые сеансы'),'terminal');
 toggle(session,'shellTheme',tr('Моя тема zsh'),tr('Использовать приглашение из настроек zsh в новых вкладках и панелях.'));
 const fetchMode=el('select');fetchMode.dataset.setting='fetchMode';
 fetchMode.setAttribute('aria-label',tr(settingsCatalog.fetchMode[0]));
 for(const [key,name] of [['off',tr('Выкл.')],['mini',tr('Мини · --mini')],['normal',tr('Обычный')],['full',tr('Полный · --full')]]){
   fetchMode.append(new Option(name,key))
 }
 fetchMode.value=p.fetchMode;fetchMode.onchange=()=>change('fetchMode',fetchMode.value);
 row(session,tr(settingsCatalog.fetchMode[0]),fetchMode);
 const integration=group(shell,tr('Команда yatt в других терминалах'),'external');
 const cli=button(tr('Настроить'),configureCLI,'terminal','install-cli');
 cli.dataset.setting='cli';
 row(integration,tr('Команда yatt'),cli,tr('Проверяем PATH в zsh…'));
 const example=el('div','cli-example'),command=el('code');
 command.append(el('span','sample-prompt'),'yatt .');
 example.append(command,el('span','',tr('Открывает текущую папку в yatt.')));
 integration.append(example);
 refreshCLI();

 tools.append(toolsSample());
 toggle(group(tools,'Lens','lens'),'autoLens',tr('Открывать в Lens'),tr('Автоматически показывать распознанный вывод новых команд. Переключиться на текст можно в самом блоке.'));
 const peek=group(tools,'Peek','unfold');
 toggle(peek,'autoPeek',tr('Предлагать Peek'),tr('Через 10 секунд показывать кнопку «Открыть в Peek» в строке состояния.'));
 toggle(peek,'peekOnBackground',tr('Peek в фоне'),tr('При переходе в другое приложение показывать вывод активной команды поверх окон. При возврате в yatt скрывать его.'));

 const entries=pages.flatMap((page,i)=>Array.from(page.querySelectorAll('.pref-row'),item=>{
   const control=item.querySelector('[data-setting],[data-status]');
   const [label,tags]=settingsCatalog[control.dataset.setting||'status'];
   const status=statusItems[control.dataset.status];
   const [pageName,mark]=sections[i];
   const choices=Array.from(item.querySelectorAll('.pref-segments span'),n=>n.textContent);
   const terms=[label,english[label],status||tags,english[status],...choices];
   // A search for "Peek" must not also match every Lens setting.
   if(page!==tools)terms.push(pageName);
   return {page:pageName,mark,control,title:item.querySelector('.pref-name').firstChild.textContent,tags:terms.join(' ')}
 }));
 function jump(control){
   const page=control.closest('.prefs-list');
   activatePage(pages.indexOf(page),false);
   const row=control.closest('.pref-row');
   if(control.type==='radio')control=row.querySelector('input:checked');
   if(control.disabled){row.tabIndex=-1;control=row}
   control.focus({preventScroll:true});
   row.scrollIntoView({block:'nearest'})
 }
 const resetSearch=settingsSearch(search,results,entries,show=>activatePage(show?-1:current,false),jump);
 form.onsubmit=e=>{e.preventDefault();dismiss()};
 const target=key&&entries.find(({control})=>key==='status'?control.dataset.status:control.dataset.setting===key);
 if(target)jump(target.control);else activatePage(0,true);
 paintSettingsSample();syncUndo()
}
