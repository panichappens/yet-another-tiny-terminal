(()=>{
 const qa=(text,props={})=>window.webkit.messageHandlers.tiny.postMessage({type:'qa',text,...props});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 async function until(fn,msg){
   for(let i=0;i<100;i++){if(fn())return;await wait(55)}throw Error(msg)
 }
 function currentLine(v){
   const b=v.term.buffer.active;
   return b.getLine(b.baseY+b.cursorY)?.translateToString(true,0,b.cursorX)
 }
 function output(v){
   const b=v.term.buffer.active;
   return Array.from({length:Math.min(b.length,180)},(_,i)=>b.getLine(i)?.translateToString(true)||'').join('\n')
 }
 const input=(v,cmd)=>v.term.input(cmd+'\r',true);
 function selectMode(mode){
   const field=$('.appearance input[value="'+mode+'"]');
   check(!!field,'appearance option '+mode);
   field.click();
   check(model.prefs.mode===mode&&field.checked,'selected '+mode);
 }
 function checkAppearance(isLight=light()){
   check(light()===isLight,'resolved appearance');
   check(document.documentElement.classList.contains('light')===isLight,'CSS mode');
   check(getComputedStyle(document.documentElement).getPropertyValue('--ink').trim()===(isLight?'#cdd1d7':'#303338'),'window colors');
   for(const v of terminals.values()){
     check(v.term.options.theme.foreground===(isLight?'#25292f':'#e4e7ec')&&v.term.options.minimumContrastRatio===4.5,'palette across tabs');
   }
 }
 async function changeSystem(appearance){
   qa('Simulate macOS '+appearance,{appearance});
   await until(()=>document.documentElement.classList.contains('light')===(appearance==='light'),'follow native '+appearance);
   checkAppearance(appearance==='light')
 }
 async function capture(text){
   await wait(350);
   const tab=$('.tab.active').getBoundingClientRect();
   await new Promise(r=>{qaCapture=r;qa(text,{capture:true,tabY:tab.top+tab.height/2})})
 }
 async function verifyCursorFocus(v){
   const cursor=()=>v.host.querySelector('.xterm-cursor');
   const active=()=>cursor()?.classList.contains('xterm-cursor-'+model.prefs.cursor);
   // The QA window never becomes key. Simulate window activation for xterm
   // while exercising actual textarea focus, blur and rendered cursor classes.
   document.hasFocus=()=>true;
   try{
     v.term.blur();
     v.term.focus();
     await until(active,'active cursor shape');
     v.term.blur();
     await until(()=>cursor()&&!active(),'cursor hidden on blur');
     check(!cursor().matches('.xterm-cursor-outline,.xterm-cursor-block,.xterm-cursor-bar,.xterm-cursor-underline,.xterm-cursor-blink'),'no inactive cursor or blinking');
     v.term.focus();
     await until(()=>active()&&cursor().classList.contains('xterm-cursor-blink')===model.prefs.blink,'cursor restored on focus');
   }finally{
     delete document.hasFocus;
     v.term.refresh(0,v.term.rows-1)
   }
 }
 async function verifyWelcome(original,simple){
   const first=activeTab(),pid=original.pid,history=output(original).trimEnd();
   $('#more').click();
   const show=$$('#menu button').find(b=>b.textContent.includes('Показать приветствие'));
   check(show,'welcome menu item');show.click();
   const v=activeView(),t=activeTab();
   check(v!==original&&space().tabs.length===2,'welcome protects existing output');
   await until(()=>v.pid&&simple(v),'preview shell');
   const welcome=$('#welcome'),visible=()=>welcome.classList.contains('visible')&&!welcome.inert;
   check(visible()&&v===welcomeView&&$('#cli-offer').hidden,'manual greeting without another CLI offer');
   qa('Check short welcome',{compactWindow:true});await until(()=>innerWidth<700,'compact welcome window');
   action('sidebar');
   await capture('welcome-compact');
   const area=welcome.getBoundingClientRect();
   const title=$('#welcome h1'),bounds=title.getBoundingClientRect();
   check(bounds.left>=area.left&&bounds.right<=area.right&&bounds.height<=Math.ceil(parseFloat(getComputedStyle(title).lineHeight)),'full title fits one line');
   for(const b of $$('#welcome [data-action]')){
     const r=b.getBoundingClientRect();
     check(r.left>=area.left&&r.right<=area.right&&r.bottom<=area.bottom,'welcome fits compact pane');
     check(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('button')===b,'clickable hint')
   }
   action('sidebar');qa('Restore default size',{compactWindow:false});await until(()=>innerWidth>900,'normal welcome window');
   $('#welcome [data-action=palette]').click();
   check(!visible()&&$('#command-query')===document.activeElement,'command palette hint');
   const q=$('#command-query');q.value='тихий старт';q.dispatchEvent(new Event('input'));
   $('#palette-list .result').click();
   check(visible()&&activeView()===v,'palette can reopen greeting in empty shell');
   $('#welcome [data-action=new]').click();
   const next=activeTab();
   check(next!==t&&!visible(),'new tab hint');
   await until(()=>activeView()?.pid&&simple(activeView()),'hint creates shell');
   action('closeTab');await until(()=>!space().tabs.includes(next),'close hint tab');
   activate(space(),t);check(!visible(),'switching back does not replay greeting');
   action('welcome');$('#welcome [data-action=horizontal]').click();
   check(t.root.axis==='horizontal'&&!visible(),'split hint');
   await until(()=>activeView()?.pid&&simple(activeView()),'hint split shell');
   action('close');await until(()=>!t.root.axis,'close temporary pane');
   action('welcome');check(visible(),'Escape test');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   check(!visible(),'Escape dismisses');
   action('welcome');check(visible(),'paste test');
   paste(v,'print PASTE_$((6*7))');
   await until(()=>!visible()&&output(v).includes('print PASTE_'),'pasting hides greeting');
   v.term.input('\r',true);
   await until(()=>output(v).includes('PASTE_42')&&simple(v),'paste reaches shell once');
   action('closeTab');await until(()=>activeView()===original,'return to original');
   check(activeTab()===first&&original.pid===pid&&history===output(original).trimEnd(),'unmodified original session');
   qa('PASS welcome buttons, compact layout, manual preview, Escape, paste and session preservation')
 }
 async function verifyPreferences(v){
   const initial={...model.prefs},before=output(v).trimEnd(),count=terminals.size,pid=v.pid;
   let sent=0;const watcher=v.term.onData(()=>sent++);
   const field=name=>document.querySelector('[data-setting="'+name+'"]');
   const sample=$('.sample-code'),undo=$('.restore-look'),body=$('#prefs-page-0');
   const slider=(name,value)=>{
     const control=field(name);control.value=value;
     control.dispatchEvent(new Event('input'));control.dispatchEvent(new Event('change'))
   };
   check(undo.disabled&&body.scrollHeight<=body.clientHeight+1,'settings fit default window');
   check(v.term.options.fontFamily===sample.style.fontFamily||sample.style.fontFamily.includes(initial.font),'preview typeface');
   field('font').value=initial.font==='Monaco'?'Menlo':'Monaco';field('font').dispatchEvent(new Event('change'));
   slider('size',18);slider('opacity',48);
   $('.cursor-options input[value=underline]').click();field('blink').click();
   check(!undo.disabled&&sample.dataset.cursor==='underline'&&!sample.classList.contains('blinking'),'cursor preview');
   check(sample.style.fontSize==='18px'&&v.term.options.fontSize===18&&sample.style.fontFamily.includes(field('font').value),'preview resize and font');
   check(v.term.options.cursorStyle==='underline'&&!v.term.options.cursorBlink,'cursor applied');
   check(getComputedStyle(sample).getPropertyValue('--glass').trim()==='48%'&&field('opacity').nextElementSibling.textContent==='48%','opacity applied');
   await capture('settings-edited');
   $('.cursor-options input[value=block]').click();slider('size',24);
   check(sample.dataset.cursor==='block'&&v.term.options.cursorStyle==='block'&&sample.scrollWidth<=sample.clientWidth,'block and large type');
   const tabs=$$('.prefs-tabs button');
   check(tabs.length===5&&$('.prefs-tabs').getAttribute('aria-orientation')==='vertical','settings sidebar');
   tabs[0].dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
   check(!$('.behavior').hidden&&document.activeElement===tabs[1]&&undo.hidden,'keyboard page navigation');
   field('shortcut').click();field('notify').click();
   check(field('autoUpdates').checked&&model.prefs.autoUpdates,'daily update checks default to on');
   field('autoUpdates').click();
   check(model.prefs.autoUpdates===false,'disable update checks');
   check(!model.prefs.shortcut&&model.prefs.notify,'behavior switches');
   tabs[0].click();undo.click();
   check(undo.disabled&&sample.dataset.cursor===initial.cursor&&v.term.options.fontSize===initial.size,'restore preview and terminal');
   check(!model.prefs.shortcut&&model.prefs.notify,'visual undo leaves behavior alone');
   tabs[1].click();field('shortcut').click();field('notify').click();field('autoUpdates').click();
   check(JSON.stringify(initial)===JSON.stringify(model.prefs),'restore all values');
   await wait(180);
   check(terminals.size===count&&v.pid===pid&&sent===0,'preview spawned a session or sent input');
   check(output(v).trimEnd()===before,'preview output changed '+JSON.stringify([before,output(v).trimEnd()]).slice(-560));
   await capture('settings-behavior');
   const shell=$('#dialog').getBoundingClientRect();
   for(const [i,page] of [$('.controls'),$('.shell-prefs'),$('.lens-peek')].entries()){
     document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
     const bounds=$('#dialog').getBoundingClientRect();
     check(!page.hidden&&document.activeElement===tabs[i+2]&&bounds.x===shell.x&&bounds.y===shell.y,'stable sidebar navigation '+i);
     check(page.scrollHeight<=page.clientHeight+1&&page.scrollWidth<=page.clientWidth+1,'settings fit '+page.className+' '+page.scrollHeight+'/'+page.clientHeight);
     await capture(['settings-interface','settings-shell','settings-tools'][i])
   }
   const search=$('#prefs-query'),find=value=>{search.focus();search.value=value;search.dispatchEvent(new Event('input'))};
   const press=key=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
   action('search');check(document.activeElement===search&&$('#searchbar').hidden,'Cmd-F in settings');
   find('zzzzxyz');check($('.prefs-results .no-match'),'no setting found');
   press('Escape');check(!$('.lens-peek').hidden&&!search.value&&!$('#shade').hidden,'Escape leaves search only');
   find('шрифт');check($$('.pref-match').length===2,'font settings');
   await capture('settings-search');
   press('ArrowDown');check(document.activeElement===$('.pref-match'),'search by keyboard');
   press('ArrowUp');press('Enter');
   check(document.activeElement===field('font')&&!body.hidden&&!search.value,'open matching control');
   find('branch');press('Enter');
   check(document.activeElement.dataset.status==='branch'&&!$('.controls').hidden,'status item search');
   find('peek');check($$('.pref-match').length===2,'only Peek controls');$('.pref-match').click();
   check(document.activeElement===field('autoPeek'),'jump to Peek');
   find('lens');press('Enter');check(document.activeElement===field('autoLens'),'jump to Lens');
   watcher.dispose();
   check(sent===0&&v.pid===pid&&JSON.stringify(initial)===JSON.stringify(model.prefs),'search preserves preferences and session');
   tabs[0].click();
   qa('Minimum window',{compactWindow:true});await until(()=>innerWidth<700,'compact window');
   check(body.scrollHeight>body.clientHeight&&$('.prefs-head .primary').getBoundingClientRect().bottom<=innerHeight,'compact settings scroll');
   check($('.prefs-tabs').scrollWidth<=$('.prefs-tabs').clientWidth&&body.scrollWidth<=body.clientWidth,'compact settings width');
   field('blink').scrollIntoView({block:'nearest'});
   await capture('settings-compact');
   check(sample.getBoundingClientRect().top>0&&sample.getBoundingClientRect().bottom<body.getBoundingClientRect().top,'preview remains visible');
   check(field('blink').getBoundingClientRect().bottom<=body.getBoundingClientRect().bottom+1,'last switch reachable');
   qa('Default window',{compactWindow:false});await until(()=>innerWidth>900,'normal window');
   body.scrollTop=0;
   qa('PASS live preview, changes, undo, independent switches, keyboard and compact window')
 }
 async function verifyFeatures(v,backend,first){
   action('pin');check(first.pinned&&space().tabs[0]===first,'pin');
   check(!$('#tabstrip .pinned .x'),'hidden close button');
   action('clear');
   input(v,'print "error: build failed"; sleep 1.5');
   await until(()=>v.node.querySelector('.error-line.diagnostic')&&v.running,'live diagnostic');
   await until(()=>v.indicating&&$('#tabstrip .busy'),'busy indicator');
   action('closeTab');await until(()=>!pendingClose.size,'close check');
   check(activeTab()===first&&terminals.has(v.n.id),'cancel busy tab close');
   await capture('running');
   await until(()=>!v.running&&v.lastResult?.ms>1300,'elapsed');
   check(v.lastResult.code===0&&!$('#elapsed').hidden,'duration');
   action('clear');
   input(v,'git status --short');
   await until(()=>v.lastResult?.ms<1300&&!v.running,'fast command');
   input(v,'git switch missing-branch');
   await until(()=>v.lastResult?.code===128,'exit status');
   await until(()=>v.node.querySelector('.error-line.diagnostic'),'inline errors');
   check($('#elapsed').classList.contains('danger')&&output(v).includes('fatal:'),'error preserved');
   await capture('errors');
   input(v,'print PREVIOUS_$?');
   await until(()=>output(v).includes('PREVIOUS_128'),'preserve exit status');
   action('git');await until(()=>$('#menu .git-file'),'open branch list');
   $$('#menu .git-tabs button')[1].click();await capture('git-branches');hideMenu();refocus();
   action('palette');await capture('palette');
   function searchFor(value){
     const q=$('#command-query');q.value=value;q.dispatchEvent(new Event('input'));
     check($('#palette-list .result'),'palette match '+value);
     return q
   }
   function press(input,key){input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))}
   const q=searchFor('шрифт');press(q,'ArrowDown');press(q,'Enter');
   check(document.activeElement.dataset.setting==='size','setting focus');dismiss();
   action('palette');press(searchFor('уведомления'),'Enter');
   check(document.activeElement.dataset.setting==='notify'&&!$('.behavior').hidden,'jump to behavior setting');
   $('.prefs-head .primary').click();check($('#shade').hidden,'Done closes preferences');
   action('palette');press(searchFor('проект общие'),'Enter');check(space().id==='general','project jump');
   action('palette');press(searchFor('tab app'),'Enter');check(space()===backend&&activeView()===v,'tab jump by path');
   action('palette');press(searchFor('duplicate'),'Enter');
   const duplicate=activeTab(),copy=activeView();
   await until(()=>copy.pid&&copy.n.cwd===home+'/app','duplicated folder');
   input(copy,'sleep 1.2 &');
   await until(()=>copy.lastResult?.code===0,'background command');
   action('closeTab');await until(()=>!pendingClose.size,'background close response');
   check(space().tabs.includes(duplicate),'background job close cancelled');
   await wait(1430);
   action('closeTab');await until(()=>!space().tabs.includes(duplicate),'close after background exit');
   activate(backend,first);
   $('.tab.active').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:240,clientY:45,cancelable:true}));
   await capture('tab-menu');hideMenu();refocus();
   qa('PASS pins, job warnings, error markers, timing, palette search and keyboard navigation');
 }
 async function verifyBlocks(original,simple){
   const style=()=>document.documentElement.dataset.blockStyle;
   check(model.prefs.blockStyle==='line'&&style()==='line','default command block style');
   addTab(home+'/app');
   const v=activeView(),pid=()=>v.pid;
   await until(()=>pid()&&simple(v),'blocks test shell');
   const shellID=pid(),blocks=()=>Array.from(v.node.querySelectorAll('.command-block'));
   const selectStyle=key=>$('.block-options input[value='+key+']').click();
   async function run(cmd){
     const result=v.lastResult;
     input(v,cmd);
     await until(()=>simple(v)&&v.lastResult!==result,'command finished '+cmd);
   }
   await changeSystem('dark');
   await run('git status -sb');
   await run('git diff --cached --stat');
   await run('git switch staging');
   await until(()=>blocks().length===3,'three tracked command markers');
   check(blocks()[2].classList.contains('failed')&&blocks()[2].textContent.includes('128'),'exit status at command');
   const raw=output(v),guide=blocks()[0].querySelector('.cb-guide');
   check(getComputedStyle(guide).display!=='none'&&guide.getBoundingClientRect().height>12,'line visible');
   const mid=blocks()[1];
   function checkGutter(block){
     const r=block.getBoundingClientRect(),h=block.querySelector('.cb-head');
     const arrow=Array.from(v.node.querySelectorAll('.prompt-arrow')).map(n=>n.getBoundingClientRect()).find(x=>Math.abs(x.top-r.top)<1);
     check(arrow&&arrow.right<r.left,'separate prompt gutter '+JSON.stringify([r.top,r.left,...Array.from(v.node.querySelectorAll('.prompt-arrow'),a=>a.getBoundingClientRect().top)]));
     const rule=block.querySelector('.cb-guide').getBoundingClientRect();
     check(Math.abs((rule.left+rule.right)-(arrow.left+arrow.right))<=1,'arrow and guide on one axis');
     check(Math.abs(rule.top-h.getBoundingClientRect().bottom-2)<1,'guide starts below command');
     check(getComputedStyle(h,'::before').boxShadow==='none','no second line on selection');
     const btn=h.querySelector('.cb-disclosure').getBoundingClientRect();
     if(btn.width)check(btn.left>r.left+r.width/2&&btn.right<=r.right,'disclosure lives with right-hand tools')
   }
   const rect=mid.getBoundingClientRect();
   v.node.dispatchEvent(new PointerEvent('pointermove',{clientX:rect.left+6,clientY:rect.top+9}));
   check(mid.classList.contains('over'),'hover output highlights block');
   await capture('blocks-line');
   checkGutter(mid);
   v.node.dispatchEvent(new PointerEvent('pointerleave'));
   preferences('blockStyle');
   check(document.activeElement.dataset.setting==='blockStyle'&&$('.block-options input:checked').value==='line','jump to block setting');
   selectStyle('section');check(style()==='section'&&getComputedStyle(guide).display==='none','instant style');
   await capture('blocks-setting');
   $('.restore-look').click();
   check(style()==='line'&&$('.block-options input:checked').value==='line','restore command block style');
   selectStyle('section');dismiss();
   check(style()==='section'&&v.pid===shellID&&raw===output(v),'no restart or output mutation');
   await capture('blocks-section');
   await changeSystem('light');await capture('blocks-section-light');
   action('blockPrev');await until(()=>blocks()[2].classList.contains('selected'),'jump last command');
   action('blockPrev');await until(()=>mid.classList.contains('selected'),'previous command');
   const text=v.blocks.copy();
   check(text.includes('README.md')&&text.includes('insertion')&&!text.includes('git diff')&&!text.includes('❯')&&!text.includes('fatal:'),'copy only output '+JSON.stringify(text));
   $('#toast').hidden=true;
   mid.querySelector('.cb-disclosure').click();
   await until(()=>v.blocks.reviewing&&mid.classList.contains('folded'),'collapse output');
   check(!v.node.querySelector('.review-sheet').textContent.includes('insertion')&&raw===output(v),'fold preserves terminal');
   await capture('blocks-folded');
   action('blockNext');await until(()=>blocks()[2].classList.contains('selected'),'next command');
   action('blockToggle');await until(()=>v.node.querySelectorAll('.command-block.folded').length===2,'second fold');
   action('blockExpand');await until(()=>!v.blocks.reviewing,'restore unfolded');
   blocks()[0].querySelector('.cb-reuse').click();
   await until(()=>currentLine(v)==='git status -sb','insert command');
   check(v.lastResult.code===128&&!v.running,'reuse does not execute');
   v.term.input('\x15',true);await until(()=>simple(v),'clear reused input');
   action('blockPrev');action('blockToggle');
   check(v.blocks.reviewing,'fold before typing');
   v.term.input('p',true);
   await until(()=>{
     // zsh-autosuggestions can show a completion to the right of the cursor.
     const b=v.term.buffer.active;
     return !v.blocks.reviewing&&b.cursorX===1&&b.getLine(b.baseY+b.cursorY)?.translateToString(true,0,b.cursorX)==='p'
   },'first typed key preserved');
   input(v,'rint test_$((42*2))');await until(()=>simple(v)&&output(v).includes('test_84'),'interactive after folding');
   action('clear');check(!v.blocks.available&&!blocks().length,'clear removes blocks');
   preferences('blockStyle');selectStyle('line');dismiss();await changeSystem('dark');
   await run('pwd');await run('ls -la');
   await until(()=>blocks().length===2,'two commands for gutter check');
   const listing=blocks()[1],pos=listing.getBoundingClientRect();
   const promptClick=()=>v.node.dispatchEvent(new MouseEvent('click',{clientX:pos.left-12,clientY:pos.top+8,detail:1}));
   promptClick();await until(()=>listing.classList.contains('folded'),'prompt folds output');
   promptClick();await until(()=>!v.blocks.reviewing&&listing.classList.contains('selected'),'prompt restores output');
   v.node.dispatchEvent(new PointerEvent('pointermove',{clientX:pos.left-10,clientY:pos.top+8}));
   await capture('blocks-selected');
   checkGutter(listing);
   v.node.dispatchEvent(new PointerEvent('pointerleave'));
   action('clear');
   await run('print -r -- '+('a'.repeat(135)));
   await until(()=>blocks().length===1,'wrapped command');
   await capture('wrapped');checkGutter(blocks()[0]);
   check(v.blocks.copy()==='a'.repeat(135),'soft line wraps joined on copy');
   $('#toast').hidden=true;
   await run('true');
   await until(()=>blocks().length===2,'empty output command');
   check(!blocks()[1].classList.contains('has-result'),'no disclosure on empty command');
   await changeSystem('light');
   action('closeTab');await until(()=>activeView()===original,'return after block QA');
   preferences('blockStyle');selectStyle('line');dismiss();
   qa('PASS Line and Section, live preview, hover, undo, folding, copy, navigation, reuse, wrapped commands and clear')
 }
 async function verifyMoreMenu(){
   const box=$('#menu'),trigger=$('#more');
   const key=key=>document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
   const fits=()=>{
     const r=box.getBoundingClientRect();
     check(r.top>=trigger.getBoundingClientRect().bottom&&r.bottom<=innerHeight&&r.right<=innerWidth&&r.left>=0,'menu inside window');
     check(box.scrollHeight<=box.clientHeight&&$$('#menu button span').every(s=>s.scrollWidth<=s.clientWidth+1),'menu labels and height');
     return r
   };
   trigger.click();
   check($$('#menu button').length===8&&trigger.getAttribute('aria-expanded')==='true','compact menu');
   await capture('peek-menu-dark');
   const root=fits();
   const groups=$$('#menu .menu-group');
   check(groups.length===3,'menu groups');
   for(const [i,entry] of groups.entries()){
     entry.focus();key('ArrowRight');
     const sub=fits();
     check(sub.x===root.x&&sub.y===root.y&&sub.width===root.width&&$('#menu .menu-back'),'fixed menu anchor');
     check($('#menu button:not(.menu-back)')===document.activeElement,'focus first command');
     if(!i)await capture('peek-menu-projects');
     key('ArrowDown');key('ArrowUp');key(i===1?'Escape':'ArrowLeft');
     check(document.activeElement===entry,'return to group')
   }
   key('End');key('ArrowDown');check(document.activeElement===box.firstElementChild,'menu wrap');
   key('Escape');
   check(box.hidden&&trigger.getAttribute('aria-expanded')==='false'&&!box.hasAttribute('role'),'reset shared menu');
   qa('Check compact menu',{compactWindow:true});await until(()=>innerWidth<700,'compact menu size');
   await changeSystem('light');
   for(const lang of ['en','ru']){
     setLanguage(lang);trigger.click();fits();
     if(lang==='ru')await capture('peek-menu-light');
     for(const entry of $$('#menu .menu-group')){entry.click();fits();$('#menu .menu-back').click()}
     trigger.click();check(box.hidden,'menu trigger toggles closed')
   }
   restartPanel({cwd:home+'/project'.repeat(30),cmd:'echo '+'abc'.repeat(250)},true);
   check($('.command-input textarea').scrollHeight>$('.step-line').clientHeight&&$('#dialog').scrollHeight<=$('#dialog').clientHeight,'only long command scrolls');
   check($('.command-card').scrollWidth<=$('.command-card').clientWidth,'long path fits card');
   dismiss();
   qa('Return to regular window',{compactWindow:false});await until(()=>innerWidth>700,'regular window');
   qa('PASS grouped menu, stable anchor, labels, keyboard navigation and compact layout')
 }
 async function verifyPeek(v,simple){
   hideWelcome();
   const inspect=(action='',index=0,shot)=>nativeQuery('qaPeek',{action,index,...(shot?{shot}:{})});
   const away=value=>nativeQuery('qaPeek',{away:value});
   const live=()=>v.node.querySelector('.peek-live:not([hidden])');
   async function state(condition,label){
     let result;
     for(let i=0;i<60;i++){
       result=await inspect();if(condition(result.panels,result.timer))return result.panels;
       await wait(50)
     }
     throw Error('Peek '+label+' '+JSON.stringify(result))
   }
   const pid=v.pid;
   await changeSystem('dark');
   const field=name=>$('[data-setting="'+name+'"]');
   preferences('peekOnBackground');
   check(field('peekOnBackground')===document.activeElement&&field('peekOnBackground').checked
     &&field('autoPeek').checked&&!$('.lens-peek').hidden,'Peek defaults and palette destination');
   await capture('peek-preferences');
   field('peekOnBackground').click();field('autoPeek').click();dismiss();
   input(v,'npm run build');
   await until(()=>live()&&output(v).includes('428 / 630'),'Peek entry point');
   const start=v.running.time;
   v.running.time-=10100;showElapsed(v);
   check(!$('#elapsed').classList.contains('peek-offer'),'disabled offer');
   await away(true);await away(false);
   check(!(await inspect()).panels.length,'disabled background');
   preferences('autoPeek');field('autoPeek').click();field('peekOnBackground').click();dismiss();
   await until(()=>$('#elapsed').classList.contains('peek-offer'),'offer after 10 seconds');
   await capture('peek-offer');
   v.running.time=start;showElapsed(v);
   check(!$('#elapsed').classList.contains('peek-offer'),'no early offer');
   await away(true);
   await state(([p])=>p?.percent===68,'temporary window');
   await away(false);
   await state(list=>!list.length,'temporary dismissed on return');
   live().click();
   await away(true);await away(false);
   await state(([p,...rest],tick)=>tick&&p?.floating&&p.command==='npm run build'&&p.percent===68
     &&!p.fold&&!rest.length&&p.actions.join()==='restart,stop','manual survives round trip');
   await capture('peek-terminal');await inspect('',0,'build');
   await inspect('fold');
   const other=activeTab();addTab(home);
   const server=activeView();await until(()=>server.pid&&simple(server),'server tab');
   input(server,'npm run dev');
   await until(()=>server.indicating&&output(server).includes('5173'),'server output');
   $('#elapsed').click();
   const pair=await state(([,p])=>p?.port===5173&&p.fold,'server capsule');
   check(pair[1].actions.join()==='browser,restart,stop','server menu');
   await inspect('browser',1);
   await until(()=>$('#toast').textContent===tr('Локальный сервер недоступен.'),'printed port alone rejected');
   check(!(await inspect()).url,'no URL without owned socket');
   check(pair[0].y>=pair[1].y+pair[1].height+10,'Peek stack gap');
   await inspect('',1,'server');
   input(v,'next');
   await state(([p])=>p?.percent===91&&p.fold,'hidden tab still streams');
   input(v,'fail');
   await state(([p])=>p?.code===1&&!p.fold&&p.lines.at(-1).includes('Unexpected token'),'failure expands');
   await inspect('',0,'error');
   check(activeView()===server,'failure does not steal focus');
   const moved=await inspect('move',1);
   check(moved.panels[1].manual&&moved.panels[1].x!==moved.panels[0].x,'independent placement');
   await inspect('return');
   await until(()=>activeTab()===other&&activeView()===v&&v.node.querySelector('.command-block.selected'),'Peek returns to pane');
   await inspect('close');
   await state((list,tick)=>list.length===0&&!tick,'close and release');
   check(server.running&&server.pid&&v.pid===pid,'closing Peek keeps shell and process');
   input(server,'done');await until(()=>simple(server),'server survives');
   await changeSystem('light');
   input(v,'npm run build');await until(()=>live()&&v.indicating,'second run');
   const open=paletteEntries().find(x=>x.name===tr('Открыть в Peek'));
   check(!!open,'Peek in command palette');open.run();
   await state(([p])=>p?.percent===68&&!p.dark,'light build');
   await inspect('',0,'light');
   input(v,'next');await state(([p])=>p?.percent===91,'second update');
   input(v,'done');
   await state(([p],tick)=>p?.code===0&&p.fold&&!tick,'success collapses');
   await inspect('',0,'success');
   check((await inspect()).panels[0].actions.join()==='restart','finished menu');
   await inspect('restart');
   await until(()=>$('.step-line')?.value==='npm run build','restart preview');
   const editor=$('.step-line');
   check(document.activeElement===editor&&!$('.plan-preview'),'single editable restart command');
   action('selectAll');window.tiny('paste',{text:'pwd\nls'});
   check($('.restart-job').disabled&&!$('.command-error').hidden,'prevent multiline restart');
   action('selectAll');window.tiny('paste',{text:'print '+'a'.repeat(4096)});
   check($('.restart-job').disabled&&editor.value.length===4102,'reject long commands without truncation');
   action('selectAll');window.tiny('paste',{text:'npm run test'});
   check(!$('.restart-job').disabled&&$('.command-error').hidden&&editor.value==='npm run test','edit in place');
   check(space().tabs.length===2,'preview does not run');
   dismiss();
   await until(()=>simple(v),'back to prompt');
   input(v,'print AFTER_PEEK');await until(()=>simple(v)&&output(v).includes('AFTER_PEEK'),'next command');
   const done=(await inspect('fold')).panels[0];
   check(!done.fold&&done.lines.at(-1)==='built in 18.2s','frozen output');
   await until(()=>v.node.querySelectorAll('.cb-peek').length===3,'historical buttons');
   v.node.querySelector('.cb-peek').click();
   await state(list=>list.length===2&&list[1].code===1&&!list[1].fold,'two blocks from one pane');
   check(!JSON.stringify(model).includes('built in 18.2s'),'no Peek output in layout');
   action('clear');await state(list=>!list.length,'clear releases windows');
   input(v,'peek_flood');await until(()=>live()&&v.indicating,'long build');
   live().click();await state(([p])=>p?.lines.includes('start'),'start flood');
   input(v,'go');
   await state(([p])=>p?.lines.includes('FINAL_STEP'),'live output after scrollback eviction');
   input(v,'stop');
   await state(([p],tick)=>p?.code===0&&p.lines.includes('DONE_STEP')&&!tick,'evicted command finished');
   await inspect('return');await until(()=>simple(v),'back after eviction');
   action('clear');
   input(v,'python3 -u serve.py');
   await until(()=>live()&&output(v).includes('Serving HTTP'),'local listener');
   await away(true);
   const [listener]=await state(([p])=>p?.port&&p.fold,'temporary server');
   await inspect('browser');
   let url;
   for(let i=0;i<60&&!url;i++){await wait(60);url=(await inspect()).url}
   check(url==='http://localhost:'+listener.port,'browser restricted to verified localhost');
   await inspect('restart');
   await until(()=>$('.step-line')?.value==='python3 -u serve.py','live restart preview');
   dismiss();await inspect('stop');
   await until(()=>$('.peek-stop'),'stop confirmation');
   dismiss();
   check(v.running&&v.pid===pid,'QA cancels stop');
   await inspect('close');
   await state(list=>!list.length,'dismiss temporary server');
   await away(false);await away(true);await wait(150);
   check(!(await inspect()).panels.length,'dismissed command stays closed');
   await away(false);
   input(v,'');await until(()=>simple(v),'server finished');
   input(v,'sleep 1');
   await until(()=>live()&&v.indicating,'short command started');
   await away(true);
   await state(([p])=>p?.code===0&&p.fold,'finish while away');
   await away(false);
   await state(list=>!list.length,'remove completed automatic on return');
   qa('PASS Auto Peek, background transitions, manual override, action menus, localhost and restart preview');
   const loop='for p in {0..100..5}; do echo "Building $p%"; sleep 2; done';
   await changeSystem('dark');
   restartPanel({cmd:loop,cwd:home},true);
   check($('.command-folder').title===home&&$('.step-line').scrollWidth<=$('.step-line').clientWidth,'retain folder and wrap long command');
   await capture('peek-restart-dark');dismiss();
   await verifyMoreMenu();
   const foreground=async()=>(await nativeQuery('jobs',{panes:[v.n.id]})).items.find(j=>j.foreground);
   for(const kind of ['stop','restart']){
     action('clear');input(v,loop);
     await until(()=>live()&&output(v).includes('Building 0%'),'loop started');
     const first=await foreground();
     check(first?.name==='sleep','initial sleep');
     if(kind==='stop')live().click();else await away(true);
     await state(([p])=>p?.command===loop,'whole loop in Peek');
     await inspect(kind);
     await until(()=>kind==='stop'?$('.peek-stop'):$('.step-line')?.value===loop,'loop confirmation');
     if(kind==='restart')await away(false);
     await capture('peek-'+kind);
     await until(()=>output(v).includes('Building 5%'),'next loop iteration');
     const next=await foreground();
     check(next?.name==='sleep'&&first.pid!==next.pid,'sleep must change during confirmation');
     $(kind==='stop'?'.peek-stop':'.restart-job').click();
     await until(()=>simple(v)&&!v.running&&$('#shade').hidden,'whole loop interrupted '+kind);
     check(pid===v.pid&&v.lastResult.code===130,'interrupt preserves original zsh '+kind);
     if(kind==='stop'){
       await state(([p])=>p?.stopped&&p.fold&&p.code===130,'neutral stop status');
       check(!$('#elapsed').classList.contains('danger'),'manual stop is not a failure');
       await inspect('',0,'stopped');
       await inspect('close');
     }else{
       await until(()=>activeView()!==v&&activeView().running&&output(activeView()).includes('Building 0%'),'replacement loop');
       const replacement=activeView();
       check(space().tabs.length===3&&replacement.pid!==pid&&replacement.running.cmd===loop,'restart exactly once');
       replacement.blocks.peek();
       await state(([p])=>p?.source===replacement.n.id,'replacement in Peek');
       await inspect('stop');await until(()=>$('.peek-stop'),'stop replacement');
       $('.peek-stop').click();
       await until(()=>simple(replacement)&&!replacement.running&&$('#shade').hidden,'replacement interrupted');
       check(replacement.lastResult.code===130,'replacement reports end after interruption');
       action('closeTab');await until(()=>space().tabs.length===2,'close replacement');
       activate(space(),other)
     }
     await state(list=>!list.length,'loop cleanup')
   }
   action('clear');
   input(v,'sleep 1');await until(()=>live(),'short command for stale dialog');
   live().click();await state(([p])=>p?.command==='sleep 1','stale source');
   await inspect('stop');await until(()=>$('.peek-stop'),'stale confirmation');
   await until(()=>simple(v),'original ended before click');
   input(v,'sleep 10');await until(()=>v.indicating&&v.running.cmd==='sleep 10','new command');
   $('.peek-stop').click();
   await until(()=>$('#toast').textContent===tr('Команда уже не выполняется в этой панели.'),'stale stop rejected');
   check(v.running?.cmd==='sleep 10','next command unaffected');
   v.term.input('\x03',true);await until(()=>simple(v),'clean up new command');
   action('clear');
   input(v,'python3 -u -c \'import signal as s; s.signal(s.SIGINT,s.SIG_IGN); input("Ready")\'');
   await until(()=>live()&&currentLine(v)==='Ready','command with SIGINT ignored');
   live().click();await state(([p])=>p?.lines.includes('Ready'),'uninterruptible command in Peek');
   await inspect('restart');await until(()=>$('.restart-job')&&!$('.restart-job').disabled,'timeout confirmation');
   $('.restart-job').click();
   await wait(4300);
   await until(()=>$('#toast').textContent===tr('Команда не завершилась после ⌃C. Проверь исходную панель.'),'interrupt timeout');
   check(v.running&&space().tabs.length===2,'no duplicate when interrupt is ignored');
   dismiss();input(v,'done');await until(()=>simple(v),'release timeout fixture');
   qa('PASS Peek stop and restart across sleep PID changes, original shell, stale confirmation and ignored SIGINT');
   action('clear');
   input(v,'print DONE');await until(()=>simple(v)&&v.blocks.canPeek,'fresh block');
   v.blocks.peek();await state(list=>list.length===1,'new Peek');
   await inspect('restart');
   await until(()=>$('.step-line')?.value==='print DONE','historical command restart');
   const original=output(v).trimEnd();
   $('.restart-job').click();
   await until(()=>activeView()!==v&&simple(activeView())&&output(activeView()).includes('DONE'),'Peek relaunch in new tab');
   check(v.pid===pid&&output(v).trimEnd()===original,'Peek restart preserves shell and output');
   action('closeTab');await until(()=>space().tabs.length===2,'close restarted command');
   activate(space(),other);
   action('closeTab');await state(list=>!list.length,'pane disposal');
   qa('PASS native Peek streaming, stack, independent move, port, fold, error, success, focus and cleanup',{exit:0})
 }
 async function verifyLens(original,simple){
   addTab(home+'/app');
   const v=activeView(),panel=()=>v.node.querySelector('.lens'),last=()=>v.blocks.entries().at(-1);
   await until(()=>v.pid&&simple(v),'Lens shell');
   const pid=v.pid;
   function checkLensSpacing(){
     const block=v.node.querySelector('.command-block.showing-lens');
     const head=block.querySelector('.cb-head').getBoundingClientRect();
     const guide=block.querySelector('.cb-guide').getBoundingClientRect();
     const card=panel().getBoundingClientRect();
     const gap=card.left-(guide.left+guide.right)/2;
     const near=(a,b)=>Math.abs(a-b)<1;
     check(near(head.left,card.left)&&gap>8,'Lens aligns with command');
     check(near(card.top-head.bottom,gap)&&near(block.getBoundingClientRect().bottom-card.bottom,gap),'equal Lens gutters');
     check(near(guide.top,card.top)&&near(guide.bottom,card.bottom),'guide matches Lens height')
   }
   async function run(cmd,kind){
     const before=v.lastResult;
     input(v,cmd);
     await until(()=>simple(v)&&v.lastResult!==before,'Lens command '+kind);
     if(kind)await until(()=>panel()?.querySelector(kind),'automatic Lens '+kind+' '+last()?.output().slice(0,120));
   }
   check(model.prefs.autoLens,'auto Lens default');
   await run("print -r -- '{\"database\":{\"port\":5432},\"name\":\"<img>\"}'",'.lens-tree');
   const selected=()=>Array.from(panel().querySelectorAll('.lens-node')).find(x=>x.textContent.includes('5432'));
   const originalResult=last().output();
   check(!panel().querySelector('img')&&originalResult.includes('<img>'),'JSON is untrusted text');
   selected().click();check(panel().querySelector('.lens-detail').textContent==='$.database.port','nested path');
   const field=panel().querySelector('input');field.focus();
   window.tiny('paste',{text:'port'});
   check(field.value==='port'&&v.blocks.emptyPrompt(),'paste into Lens search stays out of PTY');
   check(panel().querySelectorAll('.lens-node').length===2,'search preserves ancestors');
   panel().querySelector('.lens-zoom').click();
   check($('#dialog.lens-modal .lens-query').value==='port','expanded search');
   check($('#dialog.lens-modal .lens').offsetHeight===$('#dialog').clientHeight,'expanded Lens fills the dialog');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   check(panel()?.querySelector('.lens-query').value==='port','Escape restores inline reader');
   panel().querySelector('.lens-jump').click();
   check(!panel()&&v.term.getSelection().includes('5432')&&last().output()===originalResult,'selected original line');
   v.term.clearSelection();
   preferences('autoLens');
   const setting=$('[data-setting=autoLens]');check(setting.checked&&!$('.lens-peek').hidden,'Lens preferences');
   setting.click();dismiss();
   await run("print -r -- '{\"open\":false}'");
   await until(()=>v.blocks.hasLens&&v.node.querySelectorAll('.cb-lens:not([hidden])').length>=2,'manual Lens controls');
   check(!panel()&&!model.prefs.autoLens,'manual mode keeps text');
   v.blocks.openLens(last().g);
   await until(()=>panel()?.textContent.includes('false'),'manual Lens');
   panel().querySelector('.lens-text').click();
   preferences('autoLens');$('[data-setting=autoLens]').click();dismiss();
   action('clear');
   await run('cat ~/lens.json','.lens-tree');
   selected().click();
   await capture('lens-json');
   checkLensSpacing();
   await run("print -l 'key,amount,currency' 'second,20,EUR' 'first,3,USD'",'.lens-table');
   panel().querySelector('th button').click();
   check(panel().querySelector('tbody td').textContent==='first','sorted rows');
   panel().querySelector('tbody td button').click();panel().querySelector('.lens-jump').click();
   check(v.term.getSelection().includes('first,3,USD'),'sorted original line');
   await run('git diff --cached','.diff-plus');
   await run("print -l 'HTTP/1.1 200 OK' 'X-Test: demo' '' '{\"id\":42}'",'.lens-filter');
   await run("print -l '{\"level\":\"warn\",\"msg\":\"check\"}' '{\"level\":\"info\",\"msg\":\"ok\"}'",'.lens-filter');
   await run("print -rl -- '---' 'service:' '  port: 3000'",'.lens-tree');
   await run('cat ~/sample.tsv','.lens-table');
   check(panel().querySelector('tbody td').textContent==='coffee','TSV tab stops');
   action('clear');await changeSystem('dark');
   await run('cat ~/orders.proto','.lens-ref');
   await capture('lens-protobuf');
   checkLensSpacing();
   panel().querySelector('.lens-ref').click();
   check(panel().querySelector('.lens-detail').textContent==='shop.Request','proto type link');
   action('clear');
   await run("print -l 'CONTAINER ID   IMAGE       STATUS       NAMES' 'a123456789ab   nginx       Up 1 hour    web'",'.lens-table');
   await capture('lens-docker');
   await changeSystem('light');
   v.term.input('p',true);
   await until(()=>!panel()&&currentLine(v)==='p','typing returns to shell');
   v.term.input('\x15',true);await until(()=>simple(v),'prompt ready');
   await run('pwd');check(!panel()&&v.pid===pid,'plain output and stable shell');
   action('closeTab');await until(()=>activeView()===original,'return after Lens');
   qa('PASS Lens auto/manual, search, source lines, inline, expanded, all eight formats and live shell')
 }
 async function verifySpaceEditor(v){
   const pid=v.pid,groups=model.spaces.length;
   const form=$('#dialog');
   action('space');
   check(form.classList.contains('space-editor')&&document.activeElement===$('#dialog input'),'workspace initial focus');
   await capture('new-space-dark');
   form.requestSubmit();
   check(!$('#space-error').hidden&&$('#dialog input').getAttribute('aria-invalid')==='true','empty name validation');
   $('.selectfolder').click();
   window.tiny('picked',{token:folderCallback.id,path:home+'/Projects/Backend'});
   check($('#dialog input').value==='Backend'&&$('#space-error').hidden,'folder as name');
   $('[title="Сервер"]').click();$('[title="Сирень"]').click();
   check($('.space-preview path').getAttribute('d')===symbols.server&&$('.space-colors [aria-checked=true]').title==='Сирень','live preview');
   await capture('new-space-preview');
   await changeSystem('light');
   await capture('new-space-light');
   check(getComputedStyle($('.space-preview svg')).color===getComputedStyle($('.space-colors [aria-checked=true] .dot')).backgroundColor,'live appearance in editor');
   $('.overrides').open=true;
   qa('Short workspace editor',{compactWindow:true});await until(()=>innerWidth<700,'compact editor');
   await capture('new-space-compact');
   check($('.end').getBoundingClientRect().bottom<=innerHeight&&form.scrollWidth<=form.clientWidth+1,'compact editor actions');
   check($('.overrides small').getBoundingClientRect().bottom<=$('.end').getBoundingClientRect().top,'project settings visible above actions');
   $('#dialog input').value='';form.requestSubmit();
   check(!$('.overrides').open&&document.activeElement===$('#dialog input')&&!$('#space-error').hidden,'return to invalid field from compact project options');
   dismiss();qa('Restore window',{compactWindow:false});await until(()=>innerWidth>900,'normal editor');
   check(model.spaces.length===groups,'cancel workspace');
   preferences('language');$('.languages [value=en]').click();
   check(document.documentElement.lang==='en'&&$('#modalName').textContent==='Settings'&&$('#create').textContent==='Create Workspace','English chrome');
   qa('English menus',{language:'en'});
   await capture('language-en');dismiss();
   check($('#general .label').textContent==='General'&&spaceLabel({id:'mine',name:'Общие'})==='Общие','user names stay intact');
   action('space');$('#dialog input').value='General';form.requestSubmit();
   check($('#space-error').textContent==='This name is already in use','localized duplicate name');
   $('#dialog input').value='Website';$('#dialog input').oninput();$('[title="Code"]').click();$('[title="Mint"]').click();
   $('.overrides').open=true;
   check(!/[а-яё]/i.test(form.textContent),'English workspace labels');
   await capture('new-space-en');dismiss();
   historyPanel();check($('#history-query').placeholder==='Search commands and output','English history');dismiss();
   preferences('mode');
   check($$('.prefs-list:not(.controls)').every(page=>!/[а-яё]/i.test(page.textContent)),'English preferences');
   await capture('settings-en');dismiss();
   check(duration(1250)==='1.2 s'&&$('.cb-copy')?.title==='Copy Output','English duration and live block controls');
   check(!paletteEntries().some(item=>/[а-яё]/i.test(item.name+item.group)),'English command palette');
   action('palette');check($$('.result').some(row=>row.textContent==='Language'),'English palette settings');dismiss();
   await changeSystem('dark');
   preferences('language');$('.languages [value=ru]').click();
   check($('#create').textContent==='Создать пространство'&&$('#modalName').textContent==='Настройки','Russian restored');
   await capture('language-ru');dismiss();
   check(v.pid===pid&&activeView()===v,'language keeps PTY');
   qa('PASS workspace preview, validation, compact layout, live language, menus and unchanged sessions',{language:'ru'})
 }
 async function verifyTwenty(original,simple){
   await changeSystem('dark');
   addTab(home+'/app');
   const left=activeView(),t=activeTab(),s=space(),started=space().tabs.length;
   await until(()=>left.pid&&simple(left),'v2 ready');
   const run=async(v,cmd)=>{
     const last=v.lastResult;
     input(v,cmd);await until(()=>simple(v)&&v.lastResult!==last,'v2 finish '+cmd)
   };
   await run(left,'git status -sb');
   await run(left,'git diff --cached --stat');
   await run(left,'git switch release');
   await run(left,'sleep 1.05; print Build_$((20*21))');
   const pid=left.pid;
   action('vertical');const right=activeView();
   await until(()=>right.pid&&simple(right),'second pane');
   await run(right,'print README.md:1:3');
   const link=linksAt(right,2).find(x=>x.text==='README.md:1:3');
   check(!!link,'file hyperlink in output');
   check(pathInfo('src/main.swift:42:2').line===42,'parse location');
   link.activate({metaKey:true,preventDefault(){},stopPropagation(){}});
   await until(()=>$('.target-line')?.textContent.includes('# yatt'),'native resolution at exact line');dismiss();
   const preview=await fileAction('preview','README.md',{base:home+'/app'});
   check(preview.kind==='preview'&&preview.path===home+'/app/README.md','Quick Look receives and releases a local file');
   const miss=await fileAction('open','not-here.txt',{base:home+'/app'});
   check(!!miss.error,'missing file');
   $('#cwd').click();await until(()=>$('.file-items .result'),'file browser');
   check(!$('.file-items').textContent.includes('.git'),'hidden by default');
   $('.browser-path > button:last-child').click();await until(()=>$('.file-items').textContent.includes('.git'),'show dotfiles');
   await capture('files');dismiss();
   action('new');const temp=activeTab(),extra=activeView();
   await until(()=>extra.pid&&simple(extra),'another tab');
   await run(extra,'git -C app log --oneline -3');
   action('history');await until(()=>$$('.history-item').length>=6,'history across tabs');
   const query=$('#history-query');
   function search(value){query.value=value;query.dispatchEvent(new Event('input'))}
   search('git');await until(()=>$$('.history-item').length>=4,'command search');await capture('history');
   search('Build_420');await until(()=>$('.history-output mark')?.textContent==='Build_420','match in output');
   check($$('.history-item').length===1,'output-only match');
   search('');$('.history-errors').click();
   await until(()=>$('.history-list').textContent.includes('git switch release'),'error filter');
   check(!$('.history-list').textContent.includes('git status -sb'),'successful command excluded');
   $('.history-errors').click();
   const clock=$('#history-time');clock.value='1000';clock.onchange();
   await until(()=>$('.history-list').textContent.includes('sleep 1.05'),'duration filter');
   check(!$('.history-list').textContent.includes('git status -sb'),'duration removes fast commands');
   clock.value='0';clock.onchange();search('git diff --cached');
   await until(()=>$('.save-star'),'save favorite');
   $('.save-star').click();
   $('.history-detail input').value='Проверить индекс';$('.history-detail .primary').click();
   check(model.favorites[0]?.cmd==='git diff --cached --stat','favorite stores explicit command');
   $('.history-detail .primary').click();await until(()=>activeView()===left&&left.node.querySelector('.command-block.selected'),'jump to other tab and pane');
   check(!JSON.stringify(model).includes('Build_420'),'no saved output');
   action('favorites');await capture('favorites');$('.history-detail .primary').click();
   await until(()=>currentLine(left)==='git diff --cached --stat','insert favorite');
   check(left.pid===pid&&!left.running,'favorite never runs');
   left.term.input('\x15',true);await until(()=>simple(left),'empty prompt');
   action('templates');$('#dialog input').value='Разработка';$('#dialog').requestSubmit();
   check(model.templates[0]?.tabs.length===started+1,'template copied layout');await capture('templates');
   $('.template-row .choice').click();await until(()=>activeTab()!==t&&activeView()?.pid&&simple(activeView()),'apply template');
   check(activeTab().root.axis==='vertical'&&activeView().pid!==pid&&!output(activeView()).includes('Build_420'),'restored fresh split');
   const clones=space().tabs.slice(started+1);
   requestClose(clones);await until(()=>space().tabs.length===started+1,'close clones');
   activate(s,temp);action('closeTab');await until(()=>space().tabs.length===started,'close history tab');
   activate(s,t);
   editSpace(s);$('.overrides').open=true;const style=$('[data-override=blockStyle]');style.value='section';
   $('[data-override=fetchMode]').value='mini';
   await capture('project');$('#dialog').requestSubmit();
   check(model.prefs.blockStyle==='line'&&document.documentElement.dataset.blockStyle==='section','project overrides global style');
   action('new');const configured=activeView();
   await until(()=>simple(configured)&&output(configured).includes('GB free'),'per-project startup');
   action('closeTab');await until(()=>activeTab()===t,'return after project startup');
   editSpace(s);$('[data-override=blockStyle]').value='';$('[data-override=fetchMode]').value='';$('#dialog').requestSubmit();
   check(document.documentElement.dataset.blockStyle==='line','inherit global style');
   preferences('status');const toggle=$('[data-status=shell]');toggle.click();
   check(getComputedStyle($('#shell')).display==='none','hide status');await capture('interface');
   toggle.click();dismiss();
   setSidebar(true);
   action('float');await until(()=>!$('#unfloat').hidden&&innerWidth<=820,'native floating window');
   check($('.tab.active').getBoundingClientRect().left>=90,'floating traffic light clearance');
   await capture('floating');$('#unfloat').click();await until(()=>$('#unfloat').hidden&&innerWidth>900,'restore frame');
   check(model.rail&&getComputedStyle($('#rail')).display!=='none','sidebar restored');
   setSidebar(false);
   check(left.pid===pid&&right.pid,'floating keeps both sessions');
   action('closeTab');await until(()=>activeView()===original,'return after 2.0 QA');
   await changeSystem('light');
   qa('PASS History, favorites, paths and preview routing, template clones, project settings, native float, status bar')
 }
 async function verifyGitDetail(v){
   check($('#branch').title.includes('outgoing'),'latest commit on hover');
   const open=async()=>{action('git');await until(()=>$('#menu .git-file'),'open Git menu')};
   await open();
   $$('#menu .git-file').find(x=>x.textContent.includes('README.md')).click();
   await until(()=>$('.patch .addition')?.textContent.includes('# yatt'),'staged diff');
   await capture('diff');dismiss();
   await open();$$('#menu .git-tabs button')[2].click();
   check($$('.git-record').length>=2,'commit list');await capture('commits');
   $('.git-record').click();
   await until(()=>$('.patch')?.textContent.includes('Нет текстовых изменений'),'empty commit inspection');dismiss();
   await open();$$('#menu .git-file').find(x=>x.textContent.includes('main.swift')).click();
   await until(()=>$('.patch')?.textContent.includes('Новый файл'),'untracked diff');dismiss();
   await open();$$('#menu .git-tabs button')[3].click();
   check($('.git-record')?.textContent.includes('Draft UI'),'stash list');$('.git-record').click();
   await until(()=>$('.patch .addition')?.textContent.includes('draft change'),'stash diff');
   await capture('stash');dismiss();
   check(v.git?.count===2,'diff does not mutate status');
   qa('PASS Git diff, log, latest commit and stash');

 }
 async function verifyDeveloperTools(){
   const shell=activeView(),general=space();
   await until(()=>shell.blocks.emptyPrompt(),'CLI source shell');
   input(shell,'yatt --version && yatt --help');
   await until(()=>output(shell).includes('Usage: yatt')&&shell.blocks.emptyPrompt(),'CLI help '+output(shell).slice(-180));
   input(shell,'yatt --tab "../test folder"');
   await until(()=>activeView()!==shell&&activeView()?.pid,'CLI tab');
   const tab=activeTab(),server=activeView();
   check(server.n.cwd===home+'/test folder','literal CLI path '+server.n.cwd);
   await until(()=>server.blocks.emptyPrompt(),'server ready');
   input(server,'yatt --split ../app');
   await until(()=>activeTab()===tab&&leaves(tab.root).length===2&&activeView()?.pid,'CLI split');
   const splitView=activeView();
   check(splitView.n.cwd===home+'/app','split path');
   await until(()=>splitView.blocks.emptyPrompt(),'split ready');
   input(splitView,'yatt "../test folder"');
   await until(()=>activeView()===server,'CLI reuses pane');
   input(server,'yatt --float');
   await until(()=>!$("#unfloat").hidden,'CLI float');action('float');
   await until(()=>$("#unfloat").hidden,'leave float');
   preferences('cli');
   check($('.install-cli').disabled&&$('#hint-cli').textContent.includes('already available'),'CLI detected after relaunch');
   dismiss();
   input(server,'"$HOME/.local/bin/yatt" --version');
   await until(()=>output(server).includes('yatt '+window.qaVersion)&&server.blocks.emptyPrompt(),'CLI installation');
   qa('PASS CLI tab, split, symlink, help, float and existing pane');
   action('clear');input(server,'serve_demo');
   const listening=()=>output(server).match(/BOUND (\d+)\b/)?.[1];
   await until(listening,'local fixture');
   const port=Number(listening());
   choosePane(tab,splitView.n.id);
   input(splitView,'yatt --ports');
   await until(()=>$('.port-detail'),'local listeners');
   const entry=$$('.port-detail').find(b=>b.querySelector('b').textContent===String(port));
   check(entry,'loopback listener');entry.click();
   check($('.port-info').textContent.includes('127.0.0.1:'+port),'address');
   $('#toast').hidden=true;await capture('local-ports');
   const row=(await nativeQuery('ports',{})).items.find(r=>r.port===port);
   check(row.pane===server.n.id,'listener owner');
   check((await nativeQuery('ports',{...row,started:'0',stop:true})).error,'stale PID refused');
   check((await nativeQuery('ports',{...row,stop:true})).cancelled,'QA never sends a signal');
   $('.port-jump').click();check(activeView()===server,'jump to owner');
   choosePane(tab,splitView.n.id);
   input(splitView,'port_error '+port);
   await until(()=>splitView.node.querySelector('.cb-port'),'conflict in failed block');
   check($('#ports span').textContent===String(port),'narrow conflict badge');
   check(!splitView.node.querySelector('.cb-port').hidden,'visible block link');
   splitView.node.querySelector('.cb-port').click();
   await until(()=>$('.port-info'),'conflict points to live process');dismiss();
   server.term.input('\x03',true);
   await until(()=>server.blocks.emptyPrompt(),'fixture stopped');
   check(!(await nativeQuery('ports',{})).items.some(r=>r.port===port),'closed port vanishes');
   choosePane(tab,server.n.id);action('clear');choosePane(tab,splitView.n.id);action('clear');
   qa('PASS local TCP listener, pane attribution, conflict and stop protections');
   qa('Finder workspace service',{service:'create'});
   await until(()=>$('#dialog.space-editor input'),'Finder service');
   check($('#dialog input').value==='app','Finder suggests folder name');dismiss();
   choosePane(tab,server.n.id);
   qa('Finder open service',{service:'open'});
   await until(()=>activeLeaf().cwd===home+'/app','Finder opens app');
   focusById(splitView.n.id);
   await until(()=>splitView.branch==='test-main','Git in CLI split');
   const original=space();
   const showTrees=async()=>{
     action('git');
     try { await until(()=>$('#menu .git-file'),'git before worktree') }
     catch { throw Error('worktree menu '+$('#menu').innerText+' '+activeView().branch+' '+$('#menu').hidden) }
     $$('#menu .git-tabs button')[4].click();
     check($('.wt-add'),'worktree menu '+$('#menu').innerText)
   };
   await showTrees();
   $('.wt-add').click();
   const name=$('.wt-form input[type=text]');
   name.value='feature/auth';name.oninput();$('.wt-inherit input').click();
   await capture('new-worktree');
   $('#dialog').requestSubmit();
   await until(()=>space()!==original||$('.wt-error')?.textContent.includes('Git could'),'new worktree '+$('.wt-error')?.textContent);
   check(space()!==original,'worktree created '+$('.wt-error')?.textContent);
   const child=space(),path=home+'/app-feature-auth';
   check(child.dir===path&&activeTab().root.axis==='horizontal','workspace and copied split');
   await until(()=>activeView()?.branch==='feature/auth'&&activeView().blocks.emptyPrompt(),'new branch and fresh shell');
   check(activeLeaf().cwd===path&&!output(activeView()).includes('yatt --ports'),'remapped layout without commands');
   const cwd=activeView();
   input(cwd,'yatt --workspace General');
   await until(()=>space()===original,'CLI workspace');
   await showTrees();await capture('worktrees');
   hideMenu();setLanguage('ru');model.prefs.mode='light';refreshAppearance();footer();
   await showTrees();await capture('worktrees-ru');hideMenu();
   setLanguage('en');model.prefs.mode='dark';refreshAppearance();footer();await showTrees();
   const linked=$$('.wt-row').find(row=>row.textContent.includes('feature/auth'));
   check(linked,'linked worktree');
   linked.querySelector('.wt-remove').click();$('#dialog').requestSubmit();
   check($('.wt-error')?.textContent.includes('Close the tabs'),'busy worktree refused');dismiss();
   await showTrees();
   $$('.wt-row')[1].querySelector('.git-record').click();
   await until(()=>activeView()===cwd,'return to existing worktree');
   requestClose([...child.tabs]);await until(()=>!child.tabs.length,'close worktree panes');
   activate(original,tab);
   await showTrees();
   $('.wt-remove').click();$('#dialog').requestSubmit();
   await until(()=>!model.spaces.includes(child),'remove clean worktree');
   check(activeView()===splitView,'preserve original shell');
   await showTrees();check($$('.wt-row').length===1,'linked checkout removed');
   $('.wt-add').click();
   const [mode,branch]=$$('.wt-form select');mode.value='existing';mode.onchange();
   branch.value='preview';branch.onchange();$('#dialog').requestSubmit();
   await until(()=>activeView()?.branch==='preview','existing branch');
   const existing=space(),preview=activeView();
   await until(()=>preview.blocks.emptyPrompt(),'existing branch shell');
   input(preview,'print private > .env; print SAVED_$((21*2))');
   await until(()=>output(preview).includes('SAVED_42')&&preview.blocks.emptyPrompt(),'ignored file');
   requestClose([...existing.tabs]);await until(()=>!existing.tabs.length,'close preview');
   activate(original,tab);await showTrees();$('.wt-remove').click();$('#dialog').requestSubmit();
   await until(()=>$('.wt-error')?.textContent.includes('ignored files'),'ignored files preserved');
   dismiss();
   check(splitView.git.count===2,'main edits survived');
   qa('PASS Finder services, worktree create, layout, CLI workspace, jump, clean removal and ignored file guard');
 }
 async function verifyProjectTools(root,simple){
   const owner=space(),before=owner.tabs.length;
   const badPlan=await nativeQuery('launchPlan',{steps:[{cwd:root,cmd:'echo ok'},{cwd:root+'/missing',cmd:'echo no'}]});
   check(badPlan.error&&!badPlan.items,'validate whole plan before issuing tickets');
   check((await nativeQuery('launchPlan',{steps:[{cwd:root,cmd:'echo unsafe\nsecond'}]})).error,'multiline rejected');
   action('plans');
   const set=(node,value)=>{node.value=value;node.dispatchEvent(new Event('input'))};
   set($('.plan-name'),'Studio');
   set($('.step-line'),'npm run dev');
   $('.add-step').click();
   set($$('.step-line')[1],'npm run build');
   await capture('edit-plans');
   $('.save-plan').click();
   check(owner.plans.length===1&&owner.tabs.length===before&&$$('.plan-preview-row').length===2,'plan preview only');
   await capture('plans-en');
   $('.plan-edit').click();check($$('.step-line').length===2,'edit plan');
   $('.save-plan').click();$('.plan-run').click();
   await until(()=>owner.tabs.length===before+1&&leaves(activeTab().root).length===2,'launch in new split');
   const tab=activeTab(),[a,b]=leaves(tab.root).map(n=>terminals.get(n.id));
   await until(()=>a.running&&output(a).includes('LOCAL_DEV')&&simple(b)&&output(b).includes('READY_42'),'both launch steps ran');
   check(!JSON.stringify(model).includes('ticket')&&!JSON.stringify(tab).includes('npm run dev'),'no replay ticket');
   const live=await nativeQuery('jobs',{panes:[a.n.id]});
   const job=live.items?.find(r=>r.pane===a.n.id);
   check(job?.pid&&job.group&&job.birth,'owned job '+JSON.stringify(live));
   check(!(await nativeQuery('jobs',{panes:[b.n.id]})).items.some(r=>r.pane===a.n.id),'workspace filter');
   check((await nativeQuery('jobs',{...job,birth:'0',stop:true})).error,'reject stale job');
   check((await nativeQuery('jobs',{...job,stop:true})).cancelled,'QA skips signals');
   action('jobs');await until(()=>$('.job-stop')&&$('.task-row.finished .job-restart'),'live task and completed command');
   const endpoint=output(a).match(/LOCAL_DEV (\d+)/)[1];
   await until(()=>$('.job-state')?.textContent===':'+endpoint,'owned task shows listening port');
   await capture('jobs-en');
   $$('.task-row.finished').find(row=>row.textContent.includes('npm run build')).querySelector('.job-restart').click();
   check($('.step-line').value==='npm run build','restart review');
   await capture('restart-en');
   $('.restart-job').click();
   await until(()=>activeTab()!==tab&&simple(activeView())&&output(activeView()).includes('READY_42'),'fresh restart with preserved logs');
   check(output(b).includes('READY_42'),'original output remains');
   action('history');await until(()=>$('.history-item')&&$('.save-pin'),'pin history');
   $('.save-pin').click();$('.history-detail input').value='Ready';$('.history-detail .primary').click();
   check(owner.pins.length===1&&!model.favorites.length,'pin separate from global favorites');
   $('.history-pins').click();check($('.history-item').textContent.includes('Ready'),'pins tab');
   dismiss();
   const clone={id:uid(),dir:root,name:'Other',color:1,icon:'code',active:'',tabs:[]};
   model.spaces.push(clone);activate(clone);
   check(!paletteEntries().some(e=>e.name==='Ready'||e.name==='Studio'&&e.mark==='bolt'),'pins and plans isolated');
   activate(owner,tab);setLanguage('ru');render();await changeSystem('dark');
   action('jobs');await until(()=>$('.job-stop'),'jobs in Russian');await capture('jobs-ru');dismiss();
   action('plans');await capture('plans-ru');
   $('.plan-remove').click();$('.plan-delete').click();
   check(!owner.plans.length&&a.running,'delete plan keeps process');
   action('pins');$('.history-detail button.danger').click();check(!owner.pins.length,'unpin');dismiss()
 }
 async function verifyProjects(original,simple){
   const root=home+'/Studio';
   hideWelcome();
   launchRequest({mode:'open',path:root+'/src'});
   const view=activeView(),t=activeTab();
   await until(()=>simple(view)&&view.pid,'project ready');
   check(model.recentProjects[0]===root+'/src','folder recorded');
   action('scripts');await until(()=>$('.script-row'),'discover scripts');
   check($$('.script-row').length===6&&$('.project-path').textContent==='~/Studio','static discovery and parent');
   await changeSystem('dark');await capture('scripts-ru');
   dismiss();setLanguage('en');action('scripts');await until(()=>$('.script-row'),'scripts in English');
   await changeSystem('light');await capture('scripts-en');
   check($('.script-preview code').textContent==='npm run build','preview');
   const choose=async(name,side)=>{
     if(!$('.script-row')){action('scripts');await until(()=>$('.script-row'),'open scripts')}
     const search=$('.project-search input');search.value=name;search.oninput();
     check($$('.script-row').length===1,'query '+name);
     $(side?'.run-side':'.run-tab').click();
     await until(()=>activeView()!==view&&activeView()?.pid,'run '+name+' '+$('#toast').textContent);
     return activeView()
   };
   const npm=await choose('test:unit',false);
   await until(()=>output(npm).includes('ARGS_npm run test:unit')&&simple(npm),'npm run with args');
   check(activeTab()!==t&&npm.n.cwd===root,'separate tab at root');
   action('close');await until(()=>activeView()===view,'close script');
   action('restore');await until(()=>activeView()!==view&&simple(activeView()),'fresh tab');
   check(!output(activeView()).includes('ARGS_'),'no repeated script');
   action('close');await until(()=>activeView()===view,'close restored');
   const make=await choose('lint',true);
   await until(()=>output(make).includes('MADE_42')&&simple(make),'real make');
   check(t===activeTab()&&leaves(t.root).length===2,'split script');
   const before=JSON.stringify(t.root),pids=[view.pid,make.pid];
   action('zoom');
   check(view.host.clientWidth===0&&make.host.clientWidth>700,'zoom active pane');
   action('prevPane');check(view.host.clientWidth>700&&make.host.clientWidth===0,'zoom follows focus');
   view.node.querySelector('.pane-zoom').click();
   check(JSON.stringify(t.root)===before&&make.host.clientWidth>0&&view.pid===pids[0]&&make.pid===pids[1],'restore ratio and PTYs');
   action('vertical');await until(()=>simple(activeView()),'nested pane');
   action('zoom');check(make.host.clientWidth===0&&view.host.clientWidth===0,'nested zoom');
   action('close');await until(()=>leaves(t.root).length===2,'close zoomed pane');
   check(!zoomedTabs.has(t)&&make.host.clientWidth>0,'unzoom after close');
   choosePane(t,view.n.id);
   const just=await choose('preview',false);
   await until(()=>output(just).includes('ARGS_just --justfile justfile preview')&&simple(just),'just args');
   input(just,'yatt doctor');await until(()=>output(just).includes('External CLI')&&simple(just),'local doctor');
   check(!JSON.stringify(model).includes('ticket'),'no script ticket in layout');
   rememberProject(root);rememberProject(root);
   check(model.recentProjects.length===2,'recent unique projects');
   action('recentProjects');await capture('recent-en');
   $('.project-open').click();await until(()=>$('#shade').hidden,'reopen recent');
   check(space().tabs.length===3,'reuse matching pane');
   action('recentProjects');$('.forget-project').click();check(model.recentProjects.length===1,'forget project');
   $('.clear-recents').click();check(!model.recentProjects.length,'clear recent list');dismiss();
   await verifyProjectTools(root,simple);
   qa('PASS scripts, pane zoom, doctor, launch plans, jobs and workspace pins',{exit:0})
 }
 async function run(){
   await until(()=>ready&&activeView()?.pid,'boot');
   const v=activeView();await wait(450);
   const simple=view=>view.blocks.emptyPrompt()&&!output(view).includes('THEME_RIGHT');
   await until(()=>simple(v),'single-line prompt on launch');
   checkAppearance();
   if(home.endsWith('/projects/qa-home')){await verifyProjects(v,simple);return}
   if(home.endsWith('/peek-fixture/qa-home')){await verifyPeek(v,simple);return}
   if(home.endsWith('/cli-brew/qa-home')){
     check(welcomeView===v&&v.cliState==='ready'&&$('#cli-offer').hidden,'Homebrew link detected');
     preferences('cli');
     check($('.install-cli').disabled,'no duplicate install');
     qa('PASS Homebrew launcher without extra setup',{exit:0});return
   }
   if(home.endsWith('/cli-skip/qa-home')){
     check(!$('#cli-offer').hidden,'offer on first launch');
     setLanguage('en');refreshCLI();
     qa('Compact CLI setup',{compactWindow:true});await until(()=>innerWidth<700,'compact CLI window');
     action('sidebar');await capture('cli-compact');
     for(const b of $$('.cli-actions button')){
       const r=b.getBoundingClientRect();
       check(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b,'CLI offer buttons fit')
     }
     $('#cli-skip').click();hideWelcome();showWelcome();
     check($('#cli-offer').hidden&&welcomeView===v,'skip persists on manual welcome');
     preferences('cli');
     check(!$('.install-cli').disabled&&$('#hint-cli').textContent.includes('~/.zshrc'),'retry in settings');
     qa('PASS skip, compact layout and settings fallback',{exit:0});return
   }
   if(model.spaces.length>1){
     check(!welcomeView&&$('#welcome').inert&&!$('#welcome').classList.contains('visible'),'welcome is first launch only');
     check(model.prefs.mode==='dark','persist Dark');
     check(model.prefs.autoUpdates===false,'daily checks stay off after relaunch');
     check(model.prefs.autoLens===false,'manual Lens survives relaunch');
     check(model.prefs.language==='en'&&document.documentElement.lang==='en'&&$('#settings').textContent==='Settings','persist English');
     qa('PASS English on relaunch',{language:'en'});
     check(model.templates[0]?.name==='Разработка'&&model.favorites[0]?.name==='Проверить индекс','persist favorites and templates');
     check(model.prefs.blockStyle==='section'&&document.documentElement.dataset.blockStyle==='section','persist Section');
     check(space().name==='Backend'&&model.rail,'last workspace');
     check(space().tabs.length===2&&space().color===4&&space().icon==='server','saved tabs');
     check(space().tabs[0].pinned&&$('#tabstrip .pinned'),'pinned persisted');
     check(activeTab().root.axis==='horizontal'&&leaves(activeTab().root).length===2,'split restore');
     check(activeLeaf().cwd===home+'/app','cwd restore '+activeLeaf().cwd);
     check(!output(v).includes('SEQUENCE_'),'command replay');
     input(v,'pwd; print resumed_$((6*7))');
     await until(()=>output(v).includes('resumed_42'),'restored PTY');
     removeSpace(space());$('#dialog').requestSubmit();
     check(model.spaces.length===1&&space().tabs.length===2,'remove transfers');
     const prev=activeView().pid;action('vertical');await until(()=>activeView()?.pid,'new child');
     const child=activeView();input(child,'exit');await until(()=>child.exited,'shell exit');
     child.term.input('\r',true);await until(()=>!child.exited&&child.pid,'restart');
     action('close');await until(()=>leaves(activeTab().root).length===2,'pane close');
     check(leaves(activeTab().root).some(n=>terminals.get(n.id).pid===prev),'other pane survives');
     await verifyDeveloperTools();
     qa('PASS restore, no replay, remove, child exit and close',{exit:0});return;
   }
   check(!model.rail&&space().name==='Общие'&&space().tabs.length===1,'first launch');
   check(model.prefs.mode==='system','default to System');
   await changeSystem('light');
   await verifyCursorFocus(v);
   await capture('initial');
   await changeSystem('dark');
   await verifyCursorFocus(v);
   qa('PASS cursor hides on blur and returns on focus in Light and Dark');
   await capture('initial-dark');
   await changeSystem('light');
   check(welcomeView===v&&!$('#welcome').inert&&$$('#welcome [data-action]').length===3,'first-run welcome');
   check(document.title==='yatt'&&$('#welcome h1').textContent==='Yet Another Tiny Terminal','yatt title and full welcome name');
   check(!output(v).includes('Yet Another Tiny Terminal')&&!output(v).includes('Новая вкладка')&&v.term.buffer.active.cursorY===0,'no welcome in scrollback');
   check(!$('#cli-offer').hidden&&$('#cli-detail').textContent.includes('~/.zshrc'),'first-launch CLI disclosure');
   $('#cli-setup').click();
   await until(()=>cliInstalled&&$('#cli-offer').hidden,'one-click CLI setup');
   check(welcomeView===v,'CLI setup leaves terminal ready');
   v.term.input('t',true);
   check(!welcomeView&&$('#welcome').inert,'first character hides greeting');
   await until(()=>currentLine(v)==='t','first character reaches zsh');
   await capture('welcome-typing');
   input(v,'t_alias');
   await until(()=>output(v).includes('env:profile:rc:login')&&simple(v),'zsh startup order, alias and prompt after input');
   const autoSuggest=output(v).includes('autosuggest=1');
   await verifyWelcome(v,simple);
   input(v,'export TT_TEST=123; print SHELL_$$ $TERM_PROGRAM; stty size');
   await until(()=>output(v).includes('SHELL_'+v.pid),'shell PID '+v.pid+' '+output(v).slice(-200));
   check(output(v).includes(v.term.rows+' '+v.term.cols),'TTY geometry');
   check(output(v).includes('SHELL_'+v.pid+' yatt'),'zsh TERM_PROGRAM');
   action('clear');
   const markCount=()=>Array.from(v.node.querySelectorAll('.frost-mark')).filter(el=>el.getBoundingClientRect().height>0).length;
   await until(()=>!markCount(),'welcome cleared');
   input(v,'yattfetch');
   await until(()=>output(v).includes('macOS')&&simple(v),'yattfetch '+output(v).slice(-220));
   await until(()=>markCount()===1,'yattfetch Frost mark');
   check(window.qaVersion&&output(v).includes('yatt '+window.qaVersion)&&!output(v).includes('Tiny Terminal'),'yattfetch name');
   const meters=()=>Array.from(v.node.querySelectorAll('.fetch-meter')).filter(el=>el.getBoundingClientRect().height>0);
   const gauges=output(v).includes('Battery')?3:2;
   await until(()=>meters().length===gauges,'Horizon gauges');
   check(output(v).includes('RAM')&&output(v).includes('SSD free')&&!output(v).includes('██'),'Horizon metrics only');
   check(meters().every(m=>m.children.length===24&&m.getBoundingClientRect().width>100),'24 segments');
   check(!output(v).includes('┌────')&&!output(v).includes('❯_'),'no old computer');
   await capture('fetch-light');
   await changeSystem('dark');
   await capture('fetch-dark');
   const arrow=v.node.querySelector('.prompt-arrow');
   check(arrow,'styled compact arrow');
   const art=getComputedStyle(arrow,'::before');
   check(art.width===art.height&&parseFloat(art.width)>=10&&art.clipPath.includes('polygon'),'square prompt');
   check(v.term.buffer.active.cursorX===0,'prompt leaves the first cell for input');
   const axis=n=>{const box=n.getBoundingClientRect();return (box.left+box.right)/2};
   const guide=v.node.querySelector('.cb-guide'),arrows=Array.from(v.node.querySelectorAll('.prompt-arrow'));
   check(arrows.length>=2&&arrows.every(a=>Math.abs(axis(a)-axis(guide))<=.5),'prompt centers align with guide');
   const column=v.host.querySelector('.xterm-screen').getBoundingClientRect().left;
   check(Math.abs(v.node.querySelector('.frost-mark').getBoundingClientRect().left-column)<1&&
     Math.abs(v.node.querySelector('.cb-head').getBoundingClientRect().left-column)<1&&
     v.term.buffer.active.getLine(0).translateToString(true)==='yattfetch','command and output share the first column');
   qa('PASS shared prompt/guide axis and command/fetch axis');
   check(getComputedStyle(v.node.querySelector('.frost-mark')).filter.includes('invert'),'dark mark');
   action('clear');
   input(v,'pwd');await until(()=>simple(v)&&v.blocks.entries().at(-1)?.output().trim()===home,'pwd before fetch');
   input(v,'yattfetch --full');
   await until(()=>output(v).includes('Darwin')&&simple(v)&&meters().length===gauges,'full output');
   await capture('fetch-full');
   const row=v.node.querySelector('.xterm-rows').firstElementChild.getBoundingClientRect().height;
   const marks=Array.from(v.node.querySelectorAll('.prompt-arrow'));
   check(v.term.options.lineHeight===1.34&&row>=v.term.options.fontSize*1.3,'spacious rows');
   check(marks.length>=3&&marks.every(n=>Math.abs(axis(n)-axis(v.node.querySelector('.cb-guide')))<.6),'shared gutter after spacing');
   check(Math.abs(meters()[0].getBoundingClientRect().height-row*.55)<1,'gauge height');
   qa('PASS pwd and yattfetch --full with '+row+' pt rows and '+v.term.options.fontSize+' pt type');
   await verifySpaceEditor(v);
   action('clear');
   input(v,'yattfetch --mini');
   await until(()=>output(v).includes('GB free')&&simple(v)&&!meters().length&&markCount()===1,'mini output');
   check(!output(v).includes('macOS')&&v.term.buffer.active.cursorY===2,'one line mini');
   await capture('fetch-mini');
   await changeSystem('light');
   input(v,'tinyfetch');
   await until(()=>markCount()===2&&simple(v),'legacy tinyfetch command');
   action('clear');await until(()=>!markCount(),'cleared tinyfetch');
   input(v,'TINY_TERMINAL_MARK=1 tinyfetch');
   await until(()=>output(v).includes('SSD free')&&simple(v),'text fallback');
   check(!markCount()&&!meters().length&&output(v).includes('==='),'text fallback on previous renderer');
   await capture('fetch-text');
   action('clear');
   check(model.prefs.fetchMode==='off','new tab summary disabled by default');
   function autoFetch(mode){
     preferences('fetchMode');
     const select=$('[data-setting=fetchMode]');
     check(select===document.activeElement&&!$('.shell-prefs').hidden,'jump to yattfetch setting');
     select.value=mode;select.dispatchEvent(new Event('change'));dismiss()
   }
   autoFetch('normal');
   action('new');
   const auto=activeView();
   await until(()=>simple(auto)&&output(auto).includes('SSD free'),'automatic yattfetch');
   check(!output(auto).includes('yattfetch')&&!auto.lastResult,'startup outside command history');
   input(auto,'print "start_$((1+2))"');
   await until(()=>output(auto).includes('start_3')&&simple(auto),'input after autostart');
   check(output(auto).split('SSD free').length===2,'summary once');
   action('horizontal');
   const narrow=activeView();
   await until(()=>narrow.pid&&narrow.term.cols<60&&simple(narrow),'narrow shell');
   check(!output(narrow).includes('SSD free'),'no automatic summary on split');
   input(narrow,'yattfetch');
   await until(()=>output(narrow).includes('SSD free')&&simple(narrow),'stacked metrics');
   await capture('fetch-split');
   check(narrow.node.querySelectorAll('.fetch-meter').length===gauges,'stacked meters');
   if(gauges===3){
     const folded=()=>auto.node.querySelector('.fetch-fold:not([hidden])');
     check(folded()?.children.length===3,'existing Horizon table reflows '+JSON.stringify(output(auto).split('start_')[0]));
     auto.term.selectAll();
     check(auto.term.getSelection().includes('SSD free')&&auto.term.getSelection().includes('Battery'),'copy original text');
     auto.term.clearSelection();
     await until(folded,'restore folded view after selection')
   }
   action('close');await until(()=>activeView()===auto&&auto.term.cols>80,'return to normal pane');
   await wait(120);
   check(!auto.node.querySelector('.fetch-fold:not([hidden]),.fetch-folded'),'restore original wide layout');
   action('closeTab');await until(()=>activeView()===v,'close test tab');
   for(const mode of ['mini','full']){
     autoFetch(mode);action('new');
     const extra=activeView();
     await until(()=>simple(extra)&&output(extra).includes(mode==='mini'?'GB free':'Darwin'),'autostart '+mode);
     check(!output(extra).includes('yattfetch')&&!extra.lastResult,'no command injected');
     action('closeTab');await until(()=>activeView()===v,'close '+mode+' tab')
   }
   autoFetch('off');
   await verifyBlocks(v,simple);
   await verifyLens(v,simple);
   await verifyTwenty(v,simple);
   qa('PASS Horizon default, mini, full, split, yattfetch on new tab, tinyfetch, themes, text fallback');
   input(v,'print "Проверка $((21+21))"; print "\\e[32mколір\\e[0m"');
   await until(()=>output(v).includes('Проверка 42'),'unicode');
   await capture('tabs');
   const pid=v.pid,first=activeTab();
   action('prefs');
   check($$('.appearance label').map(label=>label.textContent).join(',')==='Dark,Light,System','three appearance labels');
   check($('.appearance input:checked')?.value==='system','System selected');
   for(const [old,expected] of [['auto','system'],['frost','system'],['frost-dark','dark'],['frost-light','light'],['light','light'],['dark','dark'],['system','system'],[null,'system']]){
     check(appearanceMode(old)===expected,'appearance migration '+old)
   }
   await capture('settings-system');
   await verifyPreferences(v);
   selectMode('light');checkAppearance(true);
   await capture('settings');
   selectMode('dark');checkAppearance(false);
   await capture('settings-dark');
   $$('.prefs-tabs button')[1].click();await capture('settings-behavior-dark');
   $$('.prefs-tabs button')[4].click();await capture('settings-tools-dark');$$('.prefs-tabs button')[0].click();
   selectMode('system');
   await changeSystem('dark');await changeSystem('light');
   qa('PASS Dark, Light, System controls, saved mode migration and macOS appearance changes');
   selectMode('light');checkAppearance(true);
   check(v.pid===pid&&output(v).includes('Проверка 42'),'switch preserves shell and history');
   $$('.prefs-tabs button')[1].click();
   const theme=$('[data-setting=shellTheme]');
   check(!theme.checked,'theme off by default');
   theme.click();dismiss();action('new');
   await until(()=>activeView().pid&&activeView().pid!==pid,'2nd shell');
   const second=activeTab(),pid2=activeView().pid;
   await until(()=>output(activeView()).includes('TestTheme>')&&output(activeView()).includes('THEME_RIGHT'),'user theme enabled');
   check(!activeView().node.querySelector('.prompt-arrow'),'custom theme keeps its own prompt');
   preferences('shellTheme');$('[data-setting=shellTheme]').click();dismiss();
   check(v.pid===pid&&simple(v)&&activeView().pid===pid2,'theme switch preserves sessions');
   qa('PASS theme preference, zsh startup files, alias and existing shells');
   const ctrl=$('#tabstrip .tab button');
   ctrl.dispatchEvent(new MouseEvent('click',{metaKey:true,bubbles:true}));
   check(selected.size===2,'multi-select');
   input(v,'sleep 1; print "SEQUENCE_$TT_TEST/$$"');
   ctrl.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:130,clientY:45,cancelable:true}));
   const create=[...$('#menu').children].find(b=>b.textContent.includes('Создать пространство из'));
   check(create,'context menu');create.click();$('#dialog input').value='Backend';
   $('#dialog [title="Сервер"]').click();$('#dialog [title="Коралл"]').click();$('#dialog').requestSubmit();
   const backend=space();
   check(model.rail&&backend.name==='Backend'&&backend.tabs.length===2&&model.spaces[0].tabs.length===0,'project');
   activate(model.spaces[0]);await until(()=>output(v).includes('SEQUENCE_123/'+pid),'background execution');
   activate(backend,first);check(activeView().pid===pid,'PID changed');
   post('qa',{text:'PASS PID '+pid+' across multi-tab transfer, background process, resize and unicode'});
   action('switch');check(document.activeElement.textContent.includes('Общие'),'focus most recent workspace');dismiss();
   action('previousSpace');check(space().id==='general','previous space');
   action('previousSpace');check(space()===backend&&activeView().pid===pid,'return to workspace without restarting');
   function dragTab(from,to){
     const dt=new DataTransfer();
     const fire=(type,target)=>target.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:dt}));
     fire('dragstart',from);fire('dragover',to);fire('drop',to);fire('dragend',from)
   }
   dragTab($('.tab.active'),$('#general .row'));check(space().id==='general'&&activeView().pid===pid,'drag back');
   dragTab($('.tab.active'),$('#spaces .row'));check(space()===backend&&activeView().pid===pid&&terminals.get(second.root.id).pid===pid2,'drag again');
   dragTab($('.tab.active'),$('.tab'));check(space().tabs[0].id===first.id,'drag order');
   input(v,'cd app; print HERE_$PWD');
   await until(()=>v.n.cwd===home+'/app','cwd '+v.n.cwd+' '+output(v).slice(-150));
   await until(()=>v.branch==='test-main','Git status '+v.branch);
   action('clear');
   input(v,'git status --short --branch');
   await until(()=>output(v).includes('?? main.swift')&&simple(v),'Git fixture');
   await until(()=>v.git?.count===2,'real Git file count');
   check(v.git.ahead===1&&v.git.behind===1&&v.git.upstream==='upstream','local ahead/behind '+JSON.stringify(v.git));
   check($('#tracking').textContent==='↑1 ↓1','branch counters');
   await verifyGitDetail(v);
   $('#branch').click();
   await until(()=>$('#menu .git-file')&&$$('#menu .git-file').length===2,'changes panel');
   await capture('git-changes');
   $$('#menu .git-tabs button')[1].click();
   $$('#menu .git-list button').find(b=>b.textContent==='upstream').click();
   $('#menu .primary').click();
   await until(()=>$('#menu .git-note.danger')&&!v.switching,'conflicting checkout blocked');
   check(v.branch==='test-main'&&v.git.count===2,'conflicting checkout leaves worktree intact');
   const preview=$$('#menu .git-list button').find(b=>b.textContent==='preview');
   check(preview,'local branches');preview.click();
   check(v.branch==='test-main'&&$('#menu .primary'),'switch confirmation');
   $('#menu .primary').click();
   await until(()=>v.branch==='preview'&&!gitDialog,'git switch preview');
   check(v.git.count===2,'preserve working tree');
   action('git');await until(()=>$('#menu .git-file'),'second Git menu');
   $$('#menu .git-tabs button')[1].click();
   $$('#menu .git-list button').find(b=>b.textContent==='test-main').click();
   $('#menu .primary').click();
   await until(()=>v.branch==='test-main'&&v.git?.ahead===1&&!gitDialog,'switch back');
   qa('PASS Git counters, changes, conflict rejection, local switch confirmation, preserved edits');
   $('#toast').hidden=true;
   action('clear');
   const statusCmd='git status --short --branch';
   input(v,statusCmd);
   await until(()=>output(v).includes('?? main.swift')&&simple(v),'Git ANSI');
   if(autoSuggest){
     v.term.input('git st',true);
     await until(()=>output(v).trimEnd().endsWith(statusCmd),'history suggestion');
     const buf=v.term.buffer.active,line=buf.getLine(buf.baseY+buf.cursorY);
     check(line.getCell(buf.cursorX+1).getFgColor()===8,'suggestion uses bright black');
     qa('PASS zsh-autosuggestions, history completion in ANSI 8');
   }
   await capture('light');
   const selectFile=async mode=>{
     const buf=v.term.buffer.active;
     const row=Array.from({length:buf.length},(_,i)=>i).find(i=>buf.getLine(i).translateToString(true).includes('README.md'));
     check(row!=null,'file to select');
     v.term.select(buf.getLine(row).translateToString(true).indexOf('README.md'),row,9);
     check(v.term.getSelection()==='README.md','selection '+mode);
     await capture('selection-'+mode);v.term.clearSelection()
   };
   await selectFile('light');
   action('prefs');selectMode('dark');dismiss();checkAppearance(false);
   await capture('dark');
   await selectFile('dark');
   if(autoSuggest){v.term.input('\x15',true);await until(()=>simple(v),'clear pending suggestion')}
   await verifyFeatures(v,backend,first);
   action('horizontal');await until(()=>activeView().pid&&activeView().pid!==pid,'split');
   const other=activeView();
   await until(()=>simple(other),'new pane respects theme preference');
   input(other,'print RIGHT_$$; stty size');
   await until(()=>output(other).includes('RIGHT_'+other.pid),'split output');
   check(activeLeaf().cwd===home+'/app','split folder');
   await capture('workspace');
   const prompts=Array.from(v.node.querySelectorAll('.prompt-arrow'));
   check(prompts.length>=2&&prompts.every(a=>Math.abs(axis(a)-axis(v.node.querySelector('.cb-guide')))<=.5),'prompt anchors after reflow');
   action('prefs');selectMode('light');checkAppearance(true);
   selectMode('dark');checkAppearance(false);
   selectMode('system');dismiss();
   await changeSystem('dark');await changeSystem('light');
   await capture('workspace-light');
   action('prefs');selectMode('dark');dismiss();checkAppearance(false);
   check(v.pid===pid&&activeView().pid===other.pid,'appearance keeps pane PIDs');
   qa('PASS all appearance modes, real Git, split panes and background tab');
   check(other.node.querySelector('.xterm-rows').textContent.includes('RIGHT_'),'render split');
   action('sidebar');check(!model.rail,'hide rail');action('sidebar');
   action('search');$('#query').value='RIGHT_';search(false);check(other.term.hasSelection(),'find');endSearch();
   paste(other,'first\nsecond');check(!$('#shade').hidden,'paste guard');dismiss();
   action('zen');check(zen,'zen');action('zen');
   input(other,'sleep 30');await wait(250);other.term.input(String.fromCharCode(3),true);await wait(200);
   input(other,'print AFTER_$((7*3))');await until(()=>output(other).includes('AFTER_21'),'Ctrl-C');
   input(other,'printf "\\e[?1049h"; sleep 0.6; printf "\\e[?1049l"');
   await until(()=>other.term.buffer.active.type==='alternate','alternate screen');
   await until(()=>other.term.buffer.active.type==='normal','normal screen');
   const bulk=terminals.get(second.root.id);
   input(bulk,'repeat 6000 print background-output-0123456789-abcdefghijklmno; print DONE_$((9*9))');
   await until(()=>bulk.term.buffer.active.getLine(bulk.term.buffer.active.baseY+bulk.term.buffer.active.cursorY-1)?.translateToString(true).includes('DONE_81'),'flow control');
   const splitTab=activeTab();
   activate(backend,second);
   await until(()=>bulk.node.querySelector('.xterm-rows').textContent.includes('DONE_81'),'redraw on returning to hidden output');
   activate(backend,splitTab);
   qa('PASS drag and reorder, hidden shell > 256K, Ctrl-C and alternate screen');
   action('duplicate');
   const clone=activeTab();await until(()=>leaves(clone.root).every(n=>terminals.get(n.id)?.pid),'split duplicate');
   check(clone.root.axis==='horizontal'&&!clone.pinned&&activeLeaf().cwd===home+'/app','split duplicate cwd');
   action('closeTab');await until(()=>!space().tabs.includes(clone),'close duplicate');
   action('restore');const reopened=activeTab();
   await until(()=>activeView()?.pid&&simple(activeView()),'fresh shell after restore');
   check(reopened!==clone&&reopened.root.axis==='horizontal'&&leaves(reopened.root).length===2,'restore split');
   check(activeLeaf().cwd===home+'/app'&&!output(activeView()).includes('RIGHT_'),'no repeated commands');
   action('closeTab');await until(()=>!space().tabs.includes(reopened),'cleanup duplicate');
   activate(backend,first);
   qa('PASS duplicate and restore split into fresh PTYs');
   action('prefs');const sz=$('[data-setting=size]');sz.value=15;sz.oninput();check(v.term.options.fontSize===15,'font');dismiss();
   preferences('blockStyle');$('.block-options input[value=section]').click();dismiss();
   preferences('language');$('.languages [value=en]').click();dismiss();
   preferences('autoUpdates');
   check(document.activeElement.dataset.setting==='autoUpdates','jump to automatic updates');
   document.activeElement.click();dismiss();
   preferences('autoLens');
   check(document.activeElement.dataset.setting==='autoLens'&&document.activeElement.checked,'jump to Lens default');
   document.activeElement.click();dismiss();
   await wait(300);save();await wait(300);
   qa('PASS split, Git branch, settings, search and paste guard',{exit:0})
 }
 run().catch(e=>qa('ERROR '+e.message+' '+e.stack,{exit:2}))
})();
