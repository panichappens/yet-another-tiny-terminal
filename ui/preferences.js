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
function preferences(key,originalLook){
 const form=modal(tr('Настройки'),'settings',render),p=model.prefs;
 form.classList.add('preferences');
 const visualKeys=['mode','blockStyle','opacity','font','size','cursor','blink'];
 const original=originalLook||Object.fromEntries(visualKeys.map(k=>[k,p[k]]));
 const head=el('div','prefs-head'),tabs=el('div','prefs-tabs'),body=el('div','prefs-body');
 const look=el('section','prefs-list'),behavior=el('section','prefs-list behavior');
 const controls=el('section','prefs-list controls'),pages=[look,behavior,controls];
 const undo=button(tr('Вернуть оформление'),restore,'restore','restore-look');
 undo.title=tr('Вернуть вид терминала на момент открытия настроек');
 tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label',tr('Разделы настроек'));
 function activatePage(index,focus){
   pages.forEach((section,i)=>{
     section.hidden=index!==i;
     const tab=tabs.children[i];tab.tabIndex=i===index?0:-1;
     tab.setAttribute('aria-selected',String(index===i))
   });
   $('.settings-sample').hidden=index!==0;pages[index].scrollTop=0;undo.hidden=index!==0;
   if(focus)tabs.children[index].focus()
 }
 pages.forEach((section,i)=>{
   const tab=button([tr('Оформление'),tr('Поведение'),tr('Интерфейс')][i],()=>activatePage(i,true));
   section.id='prefs-page-'+i;tab.id='prefs-tab-'+i;
   tab.setAttribute('role','tab');tab.setAttribute('aria-controls',section.id);
   section.setAttribute('role','tabpanel');section.setAttribute('aria-labelledby',tab.id);
   tab.onkeydown=e=>{
     if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){
       e.preventDefault();activatePage(e.key==='Home'?0:e.key==='End'?2:(i+(e.key==='ArrowRight'?1:2))%3,true)
     }
   };
   tabs.append(tab)
 });
 head.append(form.querySelector('h2'),tabs);body.append(settingsSample(),...pages);form.append(head,body);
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
 function segments(k,title,options,page=look){
   const group=el('div','pref-segments '+({language:'languages',mode:'appearance',cursor:'cursor-options',blockStyle:'block-options'}[k]));
   group.setAttribute('role','radiogroup');group.setAttribute('aria-label',title);
   for(const [value,name] of options){
     const label=el('label'),input=el('input'),face=el('span','',name);
     input.type='radio';input.name=k;input.value=value;input.dataset.setting=k;
     if(k==='language')face.lang=value;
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
 function slider(k,min,max){
   const group=el('div','pref-slider'),input=el('input'),title=tr(settingsCatalog[k][0]);
   input.type='range';input.min=min;input.max=max;input.value=p[k];input.dataset.setting=k;
   input.setAttribute('aria-label',title);
   input.oninput=()=>{updateRange(input);change(k,input.valueAsNumber,false)};
   input.onchange=save;
   group.append(input,el('output'));updateRange(input);
   row(look,title,group)
 }
 function toggle(page,k,title,hint){
   const input=el('input','pref-switch');
   input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',title);
   input.dataset.setting=k;input.checked=p[k];input.onchange=()=>change(k,input.checked);
   row(page,title,input,hint)
 }
 segments('mode',tr('Тема'),[['dark','Dark'],['light','Light'],['system','System']]);
 segments('blockStyle',tr('Блоки команд'),[['line',tr('Линия')],['section',tr('Секция')]]);
 slider('opacity',48,100);
 const family=el('select');family.dataset.setting='font';family.setAttribute('aria-label',tr('Шрифт'));
 for(const name of new Set(['Menlo','Monaco',...fonts]))family.append(new Option(name,name));
 family.value=p.font;family.onchange=()=>change('font',family.value);
 row(look,tr('Шрифт'),family);slider('size',10,24);
 segments('cursor',tr('Курсор'),[['bar',tr('Линия')],['block',tr('Блок')],['underline',tr('Черта')]]);
 toggle(look,'blink',tr('Мигание курсора'));
 toggle(behavior,'autoLens',tr('Открывать в Lens'),tr('Автоматически показывать распознанный вывод новых команд. Переключиться на текст можно в самом блоке.'));
 toggle(behavior,'autoPeek',tr('Предлагать Peek'),tr('Через 10 секунд показывать кнопку «Открыть в Peek» в строке состояния.'));
 toggle(behavior,'peekOnBackground',tr('Peek в фоне'),tr('При переходе в другое приложение показывать вывод активной команды поверх окон. При возврате в yatt скрывать его.'));
 toggle(behavior,'shellTheme',tr('Моя тема zsh'),tr('Использовать приглашение из настроек zsh в новых вкладках и панелях.'));
 const fetchMode=el('select');fetchMode.dataset.setting='fetchMode';
 fetchMode.setAttribute('aria-label',tr(settingsCatalog.fetchMode[0]));
 for(const [key,name] of [['off',tr('Выкл.')],['mini',tr('Мини · --mini')],['normal',tr('Обычный')],['full',tr('Полный · --full')]]){
   fetchMode.append(new Option(name,key))
 }
 fetchMode.value=p.fetchMode;fetchMode.onchange=()=>change('fetchMode',fetchMode.value);
 row(behavior,tr(settingsCatalog.fetchMode[0]),fetchMode);
 toggle(behavior,'shortcut',tr('Быстрый вызов'),tr('⌥ Пробел показывает или скрывает окно, пока приложение запущено.'));
 toggle(behavior,'notify',tr('Завершение команд'),tr('Уведомлять, если команда заняла 15 секунд или дольше и ты работаешь в другом приложении.'));
 toggle(behavior,'autoUpdates',tr('Проверять обновления'),tr('Раз в сутки через GitHub. Установка при выходе с твоего согласия.'));
 const cli=button(tr('Настроить'),configureCLI,'terminal','install-cli');
 cli.dataset.setting='cli';
 row(behavior,tr('Команда yatt'),cli,tr('Проверяем PATH в zsh…'));
 refreshCLI();
 segments('language',tr('Язык'),[['en','English'],['ru','Русский']],controls);
 interfaceOptions(controls,toggle);
 const foot=el('div','prefs-foot'),done=button(tr('Готово'),dismiss,'','primary');
 foot.append(undo,el('div','spacer'),done);form.append(foot);
 form.onsubmit=e=>{e.preventDefault();dismiss()};
 const index=['language','floatShortcut','status'].includes(key)?2:['autoLens','autoPeek','peekOnBackground','shellTheme','fetchMode','shortcut','notify','autoUpdates','cli'].includes(key)?1:0;
 activatePage(index,false);paintSettingsSample();syncUndo();
 const inputs=Array.from(pages[index].querySelectorAll('[data-setting]'));
 const requested=inputs.find(n=>n.dataset.setting===key&&(n.type!=='radio'||n.checked));
 (requested||tabs.children[index]).focus({preventScroll:true});
 requested?.scrollIntoView({block:'nearest'})
}
