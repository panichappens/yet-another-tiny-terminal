'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
function el(tag,cls='',text){
 const node=document.createElement(tag);node.className=cls;
 if(text!=null)node.textContent=text;return node;
}
const post=(type,obj={})=>window.webkit.messageHandlers.tiny.postMessage({type,...obj});
const uid=()=>crypto.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{
 const n=crypto.getRandomValues(new Uint8Array(1))[0]&15;return (c==='x'?n:n&3|8).toString(16);
});
const symbols={
 appearance:'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18ZM12 3v18m3-16v14m3-13v12',
 dark:'M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z',
 light:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',
 system:'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm8 13v3m-4 0h8',
 lens:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
 path:'M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 4a5 5 0 0 0-7 0l-3 3a5 5 0 1 0 7 7l2-2',
 table:'M3 4h18v16H3zM3 10h18M10 10v10M3 15h18',
 unfold:'M8 7l4-4 4 4M8 17l4 4 4-4M5 12h14',
 pulse:'M2 12h5l3-9 4 18 3-9h5',
 play:'M6 4l13 8-13 8z',
 shrink:'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
 ports:'M8 3v5m8-5v5M5 8h14v4a7 7 0 0 1-14 0ZM12 19v3',
 external:'M14 4h6v6M20 4l-10 10M10 5H5v14h14v-5',
 stop:'M6 4h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V6q0-2 2-2Z',
 expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',file:'M5 3h9l5 5v13H5V3m9 0v5h5M8 12h8m-8 4h6',
 next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',eye:'M2 12Q12 -3 22 12Q12 27 2 12ZM9 12a3 3 0 1 1 6 0 3 3 0 0 1-6 0',
 ram:'M4 5h16q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9v4m4-4v4m4-4v4m4-4v4M5 17v2m4-2v2m6-2v2m4-2v2',
 ssd:'M4 12h16q2 0 2 2v3.5q0 2-2 2H4q-2 0-2-2V14q0-2 2-2Zm-1.8 1.7 3-8A2 2 0 0 1 7 4.5h10a2 2 0 0 1 1.8 1.2l3 8M6 15.8h.1m3.3 0h.1',
 battery:'M4 6.5h13q2.5 0 2.5 2.5v6q0 2.5-2.5 2.5H4q-2.5 0-2.5-2.5V9q0-2.5 2.5-2.5ZM22.2 10.4v3.2M6 10v4m3-4v4m3-4v4',
 pin:'M9 3h6m-5 0-1 8-3 3v1h12v-1l-3-3-1-8m-2 12v6',
 restore:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
 restart:'M21 5v6h-6M21 11a9 9 0 1 0-2.6 7.4',
 clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5v4l3 2',
 alert:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5v5m0 3v.1',
 terminal:'M4 5l7 7-7 7M12 19h8',folder:'M2 18V6a2 2 0 0 1 2-2h5l2.5 3H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM3 10h18',
 plus:'M5 12h14M12 5v14',x:'M6 6l12 12M6 18 18 6',
 sidebar:'M6 4h12q4 0 4 4v8q0 4-4 4H6q-4 0-4-4V8q0-4 4-4ZM9.5 4v16M5.5 8h1m-1 3h1',
 branch:'M6 8a2.7 2.7 0 1 0 0-5.4A2.7 2.7 0 0 0 6 8ZM6 22a2.7 2.7 0 1 0 0-5.4A2.7 2.7 0 0 0 6 22Zm12-12a2.7 2.7 0 1 0 0-5.4A2.7 2.7 0 0 0 18 10ZM6 8v8.6M18 10c0 6-12 1-12 6.6',
 split:'M6 4h12q4 0 4 4v8q0 4-4 4H6q-4 0-4-4V8q0-4 4-4ZM12 4v16',
 vertical:'M6 4h12q4 0 4 4v8q0 4-4 4H6q-4 0-4-4V8q0-4 4-4ZM2 12h20',
 search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0Zm-2 5.5 5.5 5.5',
 more:'M5 12h.2M12 12h.2M19 12h.2',up:'m6 15 6-6 6 6',down:'m6 9 6 6 6-6',
 settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 home:'M3 10l9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
 code:'m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16',
 server:'M4 3h16q2 0 2 2v3q0 2-2 2H4q-2 0-2-2V5q0-2 2-2Zm0 11h16q2 0 2 2v3q0 2-2 2H4q-2 0-2-2v-3q0-2 2-2ZM6 6.5h2M6 17.5h2',
 cloud:'M6 19a5 5 0 0 1-.7-10A7 7 0 0 1 19 10.5a4.3 4.3 0 0 1-1 8.5Z',
 box:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 bolt:'M14 2 4 14h7l-1 8 10-12h-7Z',star:'m12 2 3 6.6 7 .9-5 5 1.3 7L12 18l-6.3 3.5L7 14.5l-5-5 7-.9Z',
 move:'M3 12h18m-6-6 6 6-6 6',rename:'M5 16 17 4l3 3L8 19l-5 2Zm9-9 3 3',zen:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
 copy:'M9 8h11v13H9zM5 16H3V3h12v2',paste:'M8 5H4v16h16V5h-4m-8-2h8v4H8z',
 trash:'M3 6h18M9 6V3h6v3m-9 0 1 15h10l1-15m-8 4v7m4-7v7',
 check:'m4 13 5 5L20 6',bell:'M4 18h16l-2-4V9a6 6 0 0 0-12 0v5Zm6 3h4'
};
function icon(key){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 svg.setAttribute('class','icon');svg.setAttribute('viewBox','0 0 24 24');path.setAttribute('d',symbols[key]||symbols.terminal);
 if(key==='terminal')svg.classList.add('terminal-mark');
 if(key==='more')path.setAttribute('stroke-width',3.3);
 svg.append(path);return svg
}
function button(label,fn,mark='',cls=''){
 const b=el('button',cls);b.type='button';if(mark)b.append(icon(mark));
 if(label)b.append(el('span','',label));b.onclick=fn;return b
}
$$('[data-icon]').forEach(n=>n.prepend(icon(n.dataset.icon)));
const projectColors=['Мята','Небо','Сирень','Персик','Коралл','Лайм','Роза'];
const spaceIcons=['folder','terminal','code','server','cloud','box','bolt','star'];
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const prefsDefault={font:'Menlo',size:14,cursor:'bar',blink:true,opacity:77,mode:'system',blockStyle:'line',autoLens:true,autoPeek:true,peekOnBackground:true,shellTheme:false,fetchMode:'off',shortcut:true,floatShortcut:false,notify:false,autoUpdates:true,scrollback:10000};
const freshTabs=new WeakSet();
const terminals=new Map(),surfaces=new Map(),selected=new Set(),pendingClose=new Map();
const closedTabs=[],cloneSources=new Map(),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let model,home,fonts=[],testing=false,ready=false,zen=false,welcomeView=null,drag=null,anchor=null;
let toastTimer,folderCallback,menuCleanup,modalDone,qaCapture;
const space=()=>model.spaces.find(s=>s.id===model.current)||model.spaces[0];
const activeTab=(s=space())=>s.tabs.find(t=>t.id===s.active)||s.tabs[0];
const leaf=(cwd)=>({id:uid(),cwd});
const newTab=(cwd)=>{const root=leaf(cwd);return{id:uid(),name:'',root,active:root.id}};
const leaves=n=>n.axis?[...leaves(n.a),...leaves(n.b)]:[n];
const activeLeaf=(t=activeTab())=>t&&(leaves(t.root).find(n=>n.id===t.active)||leaves(t.root)[0]);
const activeView=()=>terminals.get(activeLeaf()?.id);
const short=p=>p===home?'~':p.startsWith(home+'/')?'~'+p.slice(home.length):p;
const base=p=>p===home?'~':p.split('/').pop()||'/';
const tabTitle=t=>t.name||base(activeLeaf(t).cwd);
const themePref=matchMedia('(prefers-color-scheme:light)');
function appearanceMode(saved){
 // Older layouts use auto, frost, frost-dark or frost-light.
 if(saved==='light'||saved==='frost-light')return 'light';
 if(saved==='dark'||saved==='frost-dark')return 'dark';
 return 'system'
}
const followsSystem=()=>model.prefs.mode==='system';
const light=()=>followsSystem()?themePref.matches:model.prefs.mode==='light';
// The RGB values under the transparent terminal background set xterm's contrast reference.
const lightPalette={
 ink:'#cdd1d7',accent:'#44474d',projects:['#31685e','#385f88','#695789','#87582e','#92434b','#4a6639','#86456c'],
 ansi:[
   '#282c32','#a13446','#1f6549','#86511e','#315b8b','#75487e','#35606b','#44474d',
   '#686d76','#b53240','#267050','#935217','#245e9e','#864b88','#196971','#30353d'
 ],
 terminal:{
   background:'#eceef100',foreground:'#25292f',cursor:'#363a40',cursorAccent:'#ffffff',
   selectionBackground:'#53698448',selectionInactiveBackground:'#555e6d2e',selectionForeground:'#181f29',
   scrollbarSliderBackground:'#44474d38',scrollbarSliderHoverBackground:'#44474d59',scrollbarSliderActiveBackground:'#44474d80'
 }
};
const darkPalette={
 ink:'#303338',accent:'#dde1e6',projects:['#9ed0c3','#a6c7ed','#c1b4e5','#e7bf9c','#efacae','#b3d19e','#ebb3d6'],
 ansi:[
   '#474c54','#f09ca6','#9dd2ae','#e4c28f','#a1bfe6','#c9afe0','#a4cbd2','#cdd1d7',
   '#969da7','#ffadb3','#b2e1c0','#f4d2a4','#b4d2f3','#dcc2f0','#b3e1e4','#f3f5f7'
 ],
 terminal:{
   background:'#20232800',foreground:'#e4e7ec',cursor:'#e8edf2',cursorAccent:'#202328',
   selectionBackground:'#a2bad255',selectionInactiveBackground:'#a5b0bf38',selectionForeground:'#ffffff',
   scrollbarSliderBackground:'#cdd1d738',scrollbarSliderHoverBackground:'#cdd1d759',scrollbarSliderActiveBackground:'#cdd1d780'
 }
};
const currentPalette=()=>light()?lightPalette:darkPalette;
function projectColor(s){
 const f=currentPalette();return s.id==='general'&&!s.customColor?f.accent:f.projects[s.color]
}
function initial(){
 const t=newTab(home);
 return {version:1,spaces:[{id:'general',name:'Общие',dir:home,color:0,icon:'home',tabs:[t],active:t.id}],current:'general',rail:false,prefs:{...prefsDefault}}
}
function acceptable(m){
 const seen=new Set();
 const unique=id=>typeof id==='string'&&id.length>0&&!seen.has(id)&&seen.add(id);
 function valid(node,depth=0){
  if(!node||depth>32)return false;
  if(node.axis)return ['horizontal','vertical'].includes(node.axis)&&Number.isFinite(node.ratio)&&valid(node.a,depth+1)&&valid(node.b,depth+1);
  return unique(node.id)&&typeof node.cwd==='string'&&node.cwd.startsWith('/')
 }
 return m?.version===1&&m.spaces?.[0]?.id==='general'&&m.spaces.every(s=>unique(s.id)&&typeof s.dir==='string'&&typeof s.name==='string'&&projectColors[s.color]&&s.tabs.every(t=>unique(t.id)&&valid(t.root)))&&m.spaces.some(s=>s.id===m.current)
}
function save(){if(ready)post('save',{value:model})}
function notice(text){const box=$('#toast');box.textContent=text;box.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>box.hidden=true,2800)}
function refocus(){if(!$('#shade').hidden||!$('#menu').hidden)return;if(!$('#searchbar').hidden){$('#query').focus();return}activeView()?.term.focus()}
function uiTheme(){
 const p=model.prefs,dark=!light(),root=document.documentElement;
 const f=currentPalette();
 root.classList.toggle('light',!dark);
 root.dataset.blockStyle=projectSetting('blockStyle');updateBar();
 const vars={
   accent:f.accent,ink:f.ink,glass:p.opacity+'%',branch:f.accent,
   project:projectColor(space()),activity:f.ansi[6],cursor:f.terminal.cursor,'primary-text':dark?'#0c1820':'white'
 };
 for(const k in vars)root.style.setProperty('--'+k,vars[k]);
 f.projects.forEach((value,i)=>root.style.setProperty('--swatch-'+i,value));
 post('style',{language:p.language,theme:dark?'dark':'light',opacity:p.opacity,system:followsSystem(),shortcut:p.shortcut,floatShortcut:p.floatShortcut,notify:p.notify,autoUpdates:p.autoUpdates})
}
function palette(){
 const {ansi,terminal}=currentPalette(),theme={...terminal};
 'black red green yellow blue magenta cyan white brightBlack brightRed brightGreen brightYellow brightBlue brightMagenta brightCyan brightWhite'.split(' ').forEach((key,i)=>theme[key]=ansi[i]);
 return theme
}
function termSettings(){
 const p=model.prefs;
 return {fontFamily:'"'+p.font+'", "MesloLGS NF", Menlo, monospace',fontSize:p.size,fontWeight:400,fontWeightBold:700,cursorStyle:p.cursor,cursorBlink:p.blink,cursorWidth:2,cursorInactiveStyle:'none',lineHeight:1.34,scrollback:p.scrollback,minimumContrastRatio:4.5,theme:palette()}
}
const encoder=new TextEncoder();
function toB64(data){
 if(data.toBase64)return data.toBase64();
 let str='';for(let i=0;i<data.length;i+=8192)str+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(str)
}
function fit(v){
 if(!v||!v.host.isConnected||v.host.closest('.away')||v.host.clientWidth<36||v.host.clientHeight<30)return;
 v.host.style.setProperty('--prompt-space',(v.compactPrompt?Math.round(v.term.options.fontSize*1.25):0)+'px');
 v.fit.fit();
 if(activeView()===v)$('#grid').textContent=v.term.cols+' × '+v.term.rows
}
function fitAll(){const t=activeTab();if(t)leaves(t.root).forEach(n=>fit(terminals.get(n.id)))}
function openLink(event,url){
 if(event.metaKey&&/^https?:\/\//i.test(url))post('link',{text:url});else notice(tr('Чтобы открыть ссылку, нажми ⌘ и щёлкни по ней'))
}
function fetchMeter(width,percent){
 const count=width>=19?24:width,active=Math.round(count*percent/100);
 const meter=el('span','fetch-meter');
 for(let i=0;i<count;i++)meter.append(el('i',i<active?'filled':''));
 return meter
}
function enableFetchMark(term){
 // An OSC may only decorate the blank cells immediately before the cursor.
 // Never accept text, markup or paths from terminal output.
 const marks=new Set(),fold=fetchReflow(term);
 term.parser.registerOscHandler(7713,data=>{
   if(data==='yf:wide'){fold.record();return true}
   const match=/^yf:(logo|mini|ram|ssd|battery|bar:(\d{1,2}):(\d{1,3}))$/.exec(data);
   if(!match)return false;
   const b=term.buffer.active,kind=match[1],bar=!!match[2];
   const width=bar?Number(match[2]):kind==='logo'?6:2,height=kind==='logo'?2:1;
   const x=b.cursorX-width,y=b.baseY+b.cursorY;
   if(b.type!=='normal'||x<0||x+width>term.cols||bar&&(width<12||width>43||Number(match[3])>100))return true;
   const empty=n=>{
     const line=b.getLine(n);
     return line&&!line.isWrapped&&!line.translateToString(false,x,x+width).trim()
   };
   if(!empty(y))return true;
   const marker=term.registerMarker(0);
   if(!marker)return true;
   const mark=term.registerDecoration({marker,x,width,height});
   if(!mark){marker.dispose();return true}
   if(kind!=='logo'&&kind!=='mini')fold.track(mark);
   marks.add(marker);
   marker.onDispose(()=>marks.delete(marker));
   if(marks.size>256)marks.values().next().value.dispose();
   mark.onRender(node=>{
     const valid=x+width<=term.cols&&empty(marker.line)&&(height===1||empty(marker.line+1));
     node.style.visibility=valid?'':'hidden';
     if(node.classList.contains('fetch-cell'))return;
     node.classList.add('fetch-cell');
     if(bar)node.append(fetchMeter(width,Number(match[3])));
     else if(kind==='logo'||kind==='mini')node.classList.add('frost-mark','fetch-'+kind);
     else node.append(icon(kind))
   });
   return true
 })
}
// The shell reports a hint only. Installation always requires a user click.
let offerCLI=false,cliPending=false,cliInstalled=false;
function refreshCLI(){
 const state=cliInstalled?'ready':activeView()?.cliState;
 const canSetup=state==='setup'||state==='path';
 const hint={
   ready:tr('Команда уже доступна в других терминалах.'),
   setup:tr('Создать ссылку ~/.local/bin/yatt и добавить ~/.local/bin в PATH через ~/.zshrc.'),
   path:tr('Создать ссылку ~/.local/bin/yatt. Папка уже есть в PATH.'),
   custom:tr('Используется другой ZDOTDIR. Настрой PATH в своём файле .zshrc.'),
   conflict:tr('В PATH уже есть другая команда yatt.')
 }[state]||tr('Проверяем PATH в zsh…');
 $('#cli-offer').hidden=!offerCLI||!canSetup;
 $('#cli-detail').textContent=hint;
 $('#cli-setup').disabled=$('#cli-skip').disabled=cliPending;
 const button=$('.install-cli');
 if(button){
   button.disabled=!canSetup||cliPending;
   button.querySelector('span').textContent=state==='ready'?tr('Готово'):tr('Настроить');
   $('#hint-cli').textContent=hint
 }
}
function skipCLI(){
 offerCLI=false;$('#cli-offer').hidden=true;refocus()
}
async function configureCLI(){
 const state=activeView()?.cliState;
 if(cliPending||cliInstalled||!['setup','path'].includes(state))return;
 cliPending=true;refreshCLI();
 const result=await nativeQuery('installCLI',{pathReady:state==='path'});
 cliPending=false;
 if(result.ok){cliInstalled=true;skipCLI()}
 refreshCLI();
 notice(result.error||tr('Готово. Попробуй «yatt .» в новой вкладке другого терминала.'))
}
// The welcome screen belongs to the window, never to the shell's output.
function showWelcome(){
 const current=activeView(),buffer=current?.term.buffer.active;
 // Keep existing scrollback, input and any running program in their own tab.
 if(!current||current.exited||current.running||current.t.root.axis||
    buffer.type!=='normal'||buffer.baseY+buffer.cursorY>0||buffer.cursorX>(current.compactPrompt?0:2)){
   addTab(undefined,space(),false)
 }
 endSearch(false);
 welcomeView=activeView();
 const overlay=$('#welcome');
 overlay.inert=false;overlay.classList.add('visible');
 refocus()
}
function hideWelcome(){
 if(!welcomeView)return;
 welcomeView=null;offerCLI=false;$('#cli-offer').hidden=true;
 const overlay=$('#welcome');
 overlay.inert=true;overlay.classList.remove('visible')
}
// Zoom is transient. Leave the split tree, divider ratios and PTYs intact.
const zoomedTabs=new WeakSet(),scriptTickets=new WeakMap();
function labelZoom(t,node){
 const zoom=zoomedTabs.has(t),b=node.querySelector('.pane-zoom');
 const title=(zoom?tr('Вернуть раскладку'):tr('Развернуть панель'))+' · ⌘↩';
 b.title=title;b.setAttribute('aria-label',title);
 b.setAttribute('aria-pressed',String(zoom));
 b.replaceChildren(icon(zoom?'shrink':'expand'))
}
function toggleZoom(t,id){
 if(!t?.root.axis||activeTab()!==t)return;
 choosePane(t,id,false);
 if(zoomedTabs.has(t))zoomedTabs.delete(t);else zoomedTabs.add(t);
 surfaces.get(t.id).classList.toggle('zoomed',zoomedTabs.has(t));
 for(const n of leaves(t.root))labelZoom(t,terminals.get(n.id).node);
 fitAll();refocus()
}
function createView(n,t){
 const node=el('section','pane'),head=el('div','phead'),path=el('span','',short(n.cwd)),host=el('div','term');
 const close=button('',()=>requestClose([t],n.id),'x');close.title=tr('Закрыть панель');
 const zoom=button('',()=>toggleZoom(t,n.id),'','pane-zoom');
 head.ondblclick=e=>{if(!e.target.closest('button'))toggleZoom(t,n.id)};
 head.append(icon('terminal'),path,el('div','spacer'),zoom,close);node.append(head,host);node.dataset.id=n.id;
 labelZoom(t,node);
 const term=new Terminal({...termSettings(),allowTransparency:true,allowProposedApi:true,macOptionIsMeta:false,macOptionClickForcesSelection:true,scrollOnUserInput:true,convertEol:false,linkHandler:{activate:openLink},logLevel:'off',rightClickSelectsWord:true});
 const fitter=new FitAddon.FitAddon(),search=new SearchAddon.SearchAddon();
 term.loadAddon(fitter);term.loadAddon(search);term.loadAddon(new Unicode11Addon.Unicode11Addon());term.unicode.activeVersion='11';
 enableFetchMark(term);
 const v={node,host,path,term,fit:fitter,search,n,t,started:false,exited:false,branch:'',pid:0,notice:false};
 terminals.set(n.id,v);
 v.blocks=commandBlocks(v);installFileLinks(v);
 watchActivity(v);
 const ro=new ResizeObserver(()=>fit(v));v.ro=ro;ro.observe(host);
 term.onKey(()=>{if(welcomeView===v)hideWelcome()});
 term.onWriteParsed(()=>{
   if(welcomeView!==v)return;
   const b=term.buffer.active;
   if(b.type!=='normal'||b.baseY+b.cursorY>=Math.max(2,Math.floor(term.rows/4)))hideWelcome()
 });
 term.onData(str=>{if(v.exited){if(str==='\r')start(v);return}
   // xterm may reply to a device query during shell startup. A typed
   // key is handled above, while paste and IME text arrive through onData.
   if(welcomeView===v&&(!str.startsWith('\x1b')||str.startsWith('\x1b[200~')))hideWelcome();
   post('input',{id:n.id,text:toB64(encoder.encode(str))});
   if(str.includes('\r'))setTimeout(()=>post('check',{id:n.id}),140)
 });
 term.onBinary(str=>post('input',{id:n.id,text:btoa(str)}));
 term.onResize(({cols,rows})=>{if(v.started)post('resize',{id:n.id,cols,rows})});
 term.onBell(()=>{if(activeView()!==v){v.notice=true;paintTabs()}});
 term.attachCustomKeyEventHandler(e=>!e.metaKey);
 node.addEventListener('pointerdown',e=>{if(!e.target.closest('button'))choosePane(t,n.id,false)});
 node.addEventListener('contextmenu',e=>{e.preventDefault();choosePane(t,n.id,false);termMenu(e.clientX,e.clientY)});
 node.addEventListener('focusin',()=>{if(t===activeTab()&&t.active!==n.id)choosePane(t,n.id,false)});
 return v
}
function start(v){
 if(!v.started){
   v.term.open(v.host);v.started=true;
 }
 const area=model.spaces.find(s=>s.tabs.includes(v.t))||space();
 v.compactPrompt=!projectSetting('shellTheme',area);
 v.exited=false;v.lastResult=null;fit(v);
 const fetchMode=freshTabs.delete(v.t)?projectSetting('fetchMode',area):'off';
 const ticket=scriptTickets.get(v.n);scriptTickets.delete(v.n);
 post('start',{id:v.n.id,cwd:v.n.cwd,...(ticket?{ticket}:{}),duplicateOf:cloneSources.get(v.n.id)||'',cols:v.term.cols,rows:v.term.rows,shellTheme:!v.compactPrompt,fetchMode});
 cloneSources.delete(v.n.id)
}
function decodeOutput(data){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data);
 const raw=atob(data),buf=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);
 return buf
}
function incoming(v,d){
 const buf=decodeOutput(d.data),id=d.id,n=buf.length;
 if(!v){post('ack',{id,n});return}
 v.term.write(buf,()=>post('ack',{id,n}))
}
function dispose(n){
 const v=terminals.get(n.id);
 if(v){stopActivity(v);v.blocks.dispose();clearTimeout(v.checkGit);v.ro.disconnect();v.term.dispose();v.node.remove();terminals.delete(n.id)}
 post('end',{id:n.id})
}
function layoutNode(n,t){
 if(!n.axis)return (terminals.get(n.id)||createView(n,t)).node;
 const pair=el('div','pair '+n.axis),a=layoutNode(n.a,t),b=layoutNode(n.b,t),line=el('div','divider');
 function position(){a.style.flex=n.ratio+' 1 0';b.style.flex=(1-n.ratio)+' 1 0'}
 position();
 line.onpointerdown=e=>{
  e.preventDefault();line.setPointerCapture(e.pointerId);line.classList.add('held');
  const box=pair.getBoundingClientRect(),horizontal=n.axis==='horizontal';
  line.onpointermove=event=>{
    const value=horizontal?(event.clientX-box.x)/box.width:(event.clientY-box.y)/box.height;
    n.ratio=clamp(value,.15,.85);position()
  }
  line.onlostpointercapture=()=>{line.onpointermove=null;line.classList.remove('held');save()}
 };
 line.ondblclick=()=>{n.ratio=.5;position();save()};
 pair.append(a,line,b);return pair
}
function showSurface(t,build=false){
 let canvas=surfaces.get(t.id);
 if(!canvas){canvas=el('div','surface');surfaces.set(t.id,canvas);$('#deck').append(canvas);build=true}
 canvas.classList.remove('away');canvas.inert=false;
 if(build){
    zoomedTabs.delete(t);canvas.classList.remove('zoomed');
    const root=layoutNode(t.root,t);root.style.flex='1';canvas.replaceChildren(root)
 }
 for(const n of leaves(t.root)){
    const v=terminals.get(n.id);
    v.node.classList.toggle('active',n.id===t.active);
    if(build)labelZoom(t,v.node);
    if(!v.started)start(v);else{fit(v);v.blocks.request()}
 }
}
function choosePane(t,id,focus=true){
 if(!t||t!==activeTab())return;
 if(t.active===id){if(focus)refocus();return}
 t.active=id;
 for(const n of leaves(t.root)){const v=terminals.get(n.id);if(v)v.node.classList.toggle('active',n.id===id)}
 if(activeView())activeView().notice=false;
 if(zoomedTabs.has(t))fitAll();
 footer();paintTabs();save();if(focus)refocus()
}
function split(axis,cwd,ticket){
 let s=space(),t=activeTab();if(!t){addTab(cwd);return}
 if(leaves(t.root).length>=8){notice(tr('В одной вкладке помещается до восьми панелей'));return}
 const old=activeLeaf(),next=leaf(cwd||old.cwd);
 if(ticket)scriptTickets.set(next,ticket);
 function cut(n){
   if(n===old)return {axis,ratio:.5,a:n,b:next};
   if(n.axis){n.a=cut(n.a);n.b=cut(n.b)}
   return n
 }
 t.root=cut(t.root);t.active=next.id;showSurface(t,true);render();animatePane(activeView()?.node,axis)
}
function footer(){
 const s=space(),t=activeTab(),v=activeView(),cwd=activeLeaf()?.cwd||s.dir;
 $('#cwd span').textContent=short(cwd);$('#cwd').title=cwd+tr(' · Файлы и папки · ⌘-клик для Finder');$('#cwd').disabled=!t;
 showGit(v);showElapsed(v);
 $('#badge').hidden=s.id==='general'&&model.spaces.length===1;
 $('#badge span').textContent=spaceLabel(s);$('#shell').hidden=!v;$('#shell span').textContent=v?.exited?tr('Завершено'):'zsh';
 $('#grid').textContent=v?v.term.cols+' × '+v.term.rows:'';
 post('title',{text:(t?tabTitle(t):spaceLabel(s))+(s.id==='general'?'':' · '+s.name)})
}
function render(){
 hideMenu();endSearch(false);
 const s=space(),t=activeTab();
 if(welcomeView&&(welcomeView!==activeView()||t?.root.axis))hideWelcome();
 $('#rail').hidden=!model.rail;$('#sidebar').classList.toggle('on',model.rail);
 uiTheme();
 for(const [id,p] of surfaces){p.classList.toggle('away',id!==t?.id);p.inert=id!==t?.id}
 $('#empty').hidden=!!t;
 if(t){showSurface(t);activeView().notice=false}
 else{$('#empty b').textContent=spaceLabel(s);$('#empty small').textContent=short(s.dir)}
 paintRail();paintTabs(true);footer();save();refocus();
 requestAnimationFrame(fitAll)
}
function activate(s,t=activeTab(s)){
 rememberSpace(s);model.current=s.id;s.active=t?.id||'';selected.clear();anchor=t?.id;render()
}
function addTab(cwd,s=space(),allowFetch=true,ticket){
 const t=newTab(cwd||s.dir);
 if(ticket)scriptTickets.set(t.root,ticket);
 if(allowFetch)freshTabs.add(t);
 s.tabs.push(t);activate(s,t)
}
function sortPinned(s){s.tabs.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned))}
function togglePin(list){
 const pin=!list.every(t=>t.pinned);
 for(const t of list)t.pinned=pin;
 sortPinned(space());selected.clear();paintTabs(true);save();refocus()
}
function openCopy(s,original,index,duplicate){
 const t={id:uid(),name:original.name,pinned:!duplicate&&!!original.pinned};
 function clone(n){
   if(n.axis)return {axis:n.axis,ratio:n.ratio,a:clone(n.a),b:clone(n.b)};
   const next=leaf(n.cwd);
   if(duplicate)cloneSources.set(next.id,n.id);
   if(n.id===original.active)t.active=next.id;
   return next
 }
 t.root=clone(original.root);s.tabs.splice(index,0,t);
 sortPinned(s);activate(s,t)
}
function duplicateTab(t){openCopy(space(),t,space().tabs.indexOf(t)+1,true)}
function restoreTab(){
 const last=closedTabs.pop();
 if(!last){notice(tr('Нет закрытых вкладок'));return}
 const s=model.spaces.find(s=>s.id===last.space)||model.spaces[0];
 openCopy(s,last.tab,last.index,false)
}
function moveTabs(ids,dest){
 const src=space(),moving=src.tabs.filter(t=>ids.includes(t.id));
 if(!moving.length||src===dest)return;
 const chosen=moving.find(t=>t.id===src.active)||moving[0];
 src.tabs=src.tabs.filter(t=>!ids.includes(t.id));
 if(!src.tabs.some(t=>t.id===src.active))src.active=src.tabs[0]?.id||'';
 dest.tabs.push(...moving);sortPinned(dest);activate(dest,chosen)
}
function destroyTabs(tabs,pane){
 const s=space(),oldIndex=s.tabs.indexOf(activeTab());
 if(pane&&tabs.length===1&&tabs[0].root.axis){
   const t=tabs[0];
   function prune(n){
    if(!n.axis)return n;
    if(n.a.id===pane)return n.b;if(n.b.id===pane)return n.a;
    n.a=prune(n.a);n.b=prune(n.b);return n
   }
   const n=leaves(t.root).find(n=>n.id===pane);
   if(!n)return;
   dispose(n);t.root=prune(t.root);
   if(t.active===pane)t.active=leaves(t.root)[0].id;
   showSurface(t,true)
 }else{
   // Keep only the layout. Disposed PTYs, output and inputs are never replayed.
   for(const t of [...tabs].sort((a,b)=>(a.id===s.active)-(b.id===s.active))){
     closedTabs.push({space:s.id,index:s.tabs.indexOf(t),tab:t});
     if(closedTabs.length>20)closedTabs.shift()
   }
   for(const t of tabs){
      leaves(t.root).forEach(dispose);surfaces.get(t.id)?.remove();surfaces.delete(t.id)
   }
   s.tabs=s.tabs.filter(t=>!tabs.includes(t));
   if(!s.tabs.some(t=>t.id===s.active))s.active=s.tabs[Math.min(oldIndex,s.tabs.length-1)]?.id||''
 }
 selected.clear();render()
}
function requestClose(tabs,pane){
 if(!tabs.length)return;
 const token=uid(),source=space(),ids=pane?[pane]:tabs.flatMap(t=>leaves(t.root).map(n=>n.id));
 pendingClose.set(token,dirs=>{
   if(source!==space()||!tabs.every(t=>source.tabs.includes(t)))return;
   for(const t of tabs)for(const n of leaves(t.root))if(dirs?.[n.id])n.cwd=dirs[n.id];
   destroyTabs(tabs,pane)
 });
 post('closeRequest',{id:token,ids,running:ids.some(id=>!!terminals.get(id)?.running)})
}

function hideMenu(){
 $('#menu').hidden=true;
 $('#menu').style.bottom='';
 if(menuCleanup){menuCleanup();menuCleanup=null}
 $('#menu').replaceChildren()
}
function menuOption(item){
 if(!item)return el('hr');
 const [label,mark,run,key,cls]=item;
 const option=button(label,()=>{hideMenu();run()},mark,cls);
 if(key)option.append(el('small','',key));
 return option
}
function popup(x,y,items){
 hideMenu();const box=$('#menu');
 box.append(...items.map(menuOption));
 box.hidden=false;box.style.left=clamp(x,6,innerWidth-box.offsetWidth-7)+'px';box.style.top=clamp(y,7,innerHeight-box.offsetHeight-7)+'px'
}
function below(target,items){const r=target.getBoundingClientRect();popup(r.x,r.bottom+4,items)}
function moreMenu(){
 const box=$('#menu'),trigger=$('#more');
 if(box.classList.contains('more-menu')){hideMenu();refocus();return}
 hideMenu();
 // Swap the contents in place so the same menu fits a small, floating window.
 function group(title,mark,items){
   const entry=button(title,()=>{
     const back=button(title,()=>{show(root,tr('Меню'));entry.focus()},'back','menu-back');
     back.setAttribute('aria-label',tr('Назад'));
     show([back,el('hr'),...items.map(menuOption)],title);
     box.querySelector('button:not(.menu-back)').focus()
   },mark,'menu-group');
   entry.setAttribute('aria-haspopup','menu');
   entry.append(icon('next'));
   return entry
 }
 const root=[
   menuOption([tr('Палитра команд…'),'search',commandPalette,'⌘⇧P']),
   menuOption([tr('История команд…'),'clock',()=>historyPanel(),'⌘⇧F']),
   menuOption([tr('Открыть папку…'),'folder',()=>action('open'),'⌘O']),
   el('hr'),
   group(tr('Проекты'),'code',[
     ...(activeView()?[[tr('Скрипты проекта…'),'play',projectScripts,'⌘⌥R']]:[]),
     [tr('Процессы проекта…'),'pulse',jobsPanel,'⌘⌥J'],
     [tr('Сценарии запуска…'),'bolt',()=>plansPanel(),'⌘⌥L'],
     null,[tr('Недавние проекты…'),'clock',recentProjects,'⌘⌥O']
   ]),
   group(tr('Вкладки и окно'),'split',[
     [tr('Разделить сверху вниз'),'vertical',()=>split('vertical'),'⌘⇧D'],
     [tr('Шаблоны вкладок…'),'split',templatePanel],
     ...(closedTabs.length?[[tr('Вернуть закрытую вкладку'),'restore',restoreTab,'⌘⇧T']]:[]),
     null,[$('#unfloat').hidden?tr('Плавающее окно'):tr('Вернуть размер окна'),'expand',()=>action('float'),'⌘⌥↩'],
     [tr('Дзен'),'zen',()=>action('zen'),'⌘⇧↩']
   ]),
   group(tr('Пространства'),'box',[
     [tr('Новое пространство…'),'plus',()=>editSpace(),'⌘⇧N'],
     [tr('Переключить пространство…'),'box',switcher,'⌘⌥P'],
     [tr('Переместить вкладки…'),'move',()=>action('move'),'⌘⇧M'],
     [tr('Настроить пространство…'),'settings',()=>editSpace(space())]
   ]),
   el('hr'),
   menuOption([tr('Показать приветствие'),'terminal',()=>action('welcome')]),
   menuOption([tr('Настройки…'),'settings',()=>preferences(),'⌘,'])
 ];
 function show(rows,title){
   box.replaceChildren(...rows);
   box.setAttribute('aria-label',title);
   for(const option of box.querySelectorAll('button')){
     option.setAttribute('role','menuitem');
     option.tabIndex=-1
   }
   box.scrollTop=0
 }
 box.classList.add('more-menu');
 box.setAttribute('role','menu');
 trigger.setAttribute('aria-expanded','true');
 menuCleanup=()=>{
   box.classList.remove('more-menu');box.removeAttribute('role');box.removeAttribute('aria-label');
   box.onkeydown=null;trigger.setAttribute('aria-expanded','false')
 };
 box.onkeydown=e=>{
   if(e.key==='ArrowRight')e.target.closest('.menu-group')?.click();
   else if(e.key==='ArrowLeft')box.querySelector('.menu-back')?.click();
   else if(e.key==='Home')box.querySelector('button').focus();
   else if(e.key==='End')box.lastElementChild.focus();
   else if(e.key==='Tab'){hideMenu();refocus()}
   else return;
   e.preventDefault()
 };
 show(root,tr('Меню'));
 const r=trigger.getBoundingClientRect();
 box.hidden=false;
 box.style.left=Math.max(6,r.right-box.offsetWidth)+'px';
 box.style.top=clamp(r.bottom+4,7,innerHeight-box.offsetHeight-7)+'px';
 box.querySelector('button').focus()
}
function setSidebar(on){
 model.rail=on;$('#rail').hidden=!on;if(on)animatePane($('#rail'),'horizontal');$('#sidebar').classList.toggle('on',on);save();requestAnimationFrame(fitAll)
}
function changeTab(t,e){
 const s=space();
 if(e.metaKey||e.shiftKey){
    if(!selected.size)selected.add(s.active);
    if(e.shiftKey){
     const a=s.tabs.indexOf(t),b=Math.max(0,s.tabs.findIndex(k=>k.id===(anchor||s.active)));
     s.tabs.slice(Math.min(a,b),Math.max(a,b)+1).forEach(n=>selected.add(n.id))
    }else{
     if(selected.has(t.id))selected.delete(t.id);else selected.add(t.id);anchor=t.id
    }
    paintTabs();return
 }
 activate(s,t)
}
function picked(t){return selected.has(t.id)?space().tabs.filter(o=>selected.has(o.id)):[t]}
function reorder(ids,t,after){
 const s=space(),list=s.tabs.filter(o=>ids.includes(o.id));
 if(!list.length||ids.includes(t.id))return;
 const rest=s.tabs.filter(o=>!ids.includes(o.id));
 rest.splice(rest.indexOf(t)+Number(after),0,...list);s.tabs=rest;sortPinned(s);paintTabs();save()
}
function bindTabDrag(item,t){
 item.draggable=true;
 item.ondragstart=e=>{
   drag=picked(t).map(o=>o.id);
   e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',tabTitle(t))
 };
 item.ondragover=e=>{
    if(!drag)return;e.preventDefault();e.dataTransfer.dropEffect='move';
    const b=item.getBoundingClientRect(),after=e.clientX>b.left+b.width/2;
    item.classList.toggle('before',!after);item.classList.toggle('after',after)
 };
 item.ondragleave=()=>item.classList.remove('before','after');
 item.ondrop=e=>{if(!drag)return;e.preventDefault();const ids=drag,after=item.classList.contains('after');finishDrag();reorder(ids,t,after)}
}
function finishDrag(){drag=null;$$('.before,.after,.target').forEach(e=>e.classList.remove('before','after','target'))}
function target(el,drop){
 el.ondragover=e=>{if(!drag)return;e.preventDefault();e.dataTransfer.dropEffect='move';el.classList.add('target')};
 el.ondragleave=()=>el.classList.remove('target');
 el.ondrop=e=>{if(!drag)return;e.preventDefault();const ids=drag.slice();finishDrag();drop(ids)}
}
function tabMenu(e,t){
 e.preventDefault();e.stopPropagation();
 const list=picked(t),ids=list.map(k=>k.id),single=ids.length===1;
 const items=[
  [tr('Новая вкладка'),'plus',()=>addTab(),'⌘T'],
  [list.every(t=>t.pinned)?tr('Открепить'):tr('Закрепить'),'pin',()=>togglePin(list)],
  ...(single?[[tr('Дублировать вкладку'),'copy',()=>duplicateTab(t)]]:[]),
  ...(closedTabs.length?[[tr('Вернуть закрытую вкладку'),'restore',restoreTab,'⌘⇧T']]:[]),
  single?[tr('Переименовать…'),'rename',()=>rename(t)]:[tr('Выбрано вкладок · ')+ids.length,'check',()=>{selected.clear();paintTabs()}],
  [tr('Переместить в…'),'move',()=>moveDialog(ids)],
  [single?tr('Создать пространство из вкладки…'):tr('Создать пространство из выбранных…'),'folder',()=>editSpace(null,ids)],
  null
 ];
 if(single)items.push([tr('Разделить слева направо'),'split',()=>{activate(space(),t);split('horizontal')},'⌘D'],[tr('Разделить сверху вниз'),'vertical',()=>{activate(space(),t);split('vertical')},'⌘⇧D'],null);
 items.push([single?tr('Закрыть вкладку'):tr('Закрыть выбранные'),'x',()=>requestClose(list),'','danger']);
 popup(e.clientX,e.clientY,items)
}
function paintTabs(scroll=false){
 if(drag)return;
 const strip=$('#tabstrip'),old=strip.scrollLeft;
 const motion=trackTabMotion(strip);
 strip.replaceChildren();
 for(const t of space().tabs){
   const on=t===activeTab(),bell=leaves(t.root).some(n=>terminals.get(n.id)?.notice),node=el('div','tab');
   node.dataset.tab=t.id;node.classList.toggle('active',on);node.classList.toggle('marked',selected.has(t.id));
   node.classList.toggle('notice',bell);
   node.classList.toggle('pinned',!!t.pinned);
   const name=button(tabTitle(t),e=>changeTab(t,e),t.pinned?'pin':t.root.axis?'split':on?'terminal':'folder');
   name.title=(t.pinned?tr('Закреплено · '):'')+activeLeaf(t).cwd;name.setAttribute('aria-pressed',String(on||selected.has(t.id)));
   const x=button('',()=>requestClose([t]),bell?'bell':'x','x');x.title=tr('Закрыть вкладку');
   node.append(name);if(!t.pinned)node.append(x);
   strip.append(node);paintActivity(t,node);
   node.oncontextmenu=e=>tabMenu(e,t);bindTabDrag(node,t)
 }
 strip.scrollLeft=old;
 if(scroll)strip.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'nearest'})
 motion()
}
function paintRail(){
 $('#general').replaceChildren();$('#spaces').replaceChildren();
 for(const [i,s] of model.spaces.entries()){
   const row=el('div','row'+(s===space()?' active':'')),b=button(spaceLabel(s),()=>activate(s),s.icon,'label');
   b.title=spaceLabel(s)+' · '+short(s.dir);b.querySelector('svg').style.color=projectColor(s);row.dataset.space=s.id;
   const menuAt=(x,y)=>{
     const items=[[tr('Новая вкладка'),'plus',()=>addTab(s.dir,s)],[tr('Настроить…'),'settings',()=>editSpace(s)]];
     if(i)items.push(null,[tr('Удалить пространство…'),'trash',()=>removeSpace(s),'','danger']);popup(x,y,items)
   };
   const dots=button('',e=>{const r=e.currentTarget.getBoundingClientRect();menuAt(r.left,r.bottom)},'more','dots');
   dots.title=tr('Действия');row.append(b,el('span','count',String(s.tabs.length)),dots);
   row.oncontextmenu=e=>{e.preventDefault();menuAt(e.clientX,e.clientY)};
   target(row,ids=>moveTabs(ids,s));$(i?'#spaces':'#general').append(row)
 }
}
function modal(title,mark,done){
 hideMenu();const form=$('#dialog');form.className='';form.replaceChildren();
 const h=el('h2');h.id='modalName';h.append(icon(mark),title);form.append(h);
 $('#shade').hidden=false;$('#app').inert=true;modalDone=done;
 form.onkeydown=null;form.onsubmit=e=>e.preventDefault();return form
}
function dismiss(){
 $('#shade').hidden=true;$('#app').inert=false;folderCallback=null;
 const done=modalDone;modalDone=null;$('#dialog').onkeydown=null;$('#dialog').onsubmit=null;$('#dialog').replaceChildren();if(done)done();refocus()
}
function actions(form,name,commit,danger=false,only=false){
 const tail=el('div','end'),ok=button(name,null,'',danger?'danger':'primary');ok.type='submit';
 if(!only)tail.append(button(tr('Отмена'),dismiss));tail.append(ok);form.append(tail);
 form.onsubmit=e=>{e.preventDefault();if(commit()!==false)dismiss()};return ok
}
function field(name,input){
 const wrap=el('div','field');wrap.append(el('span','',name),input);return wrap
}
function textInput(text,hint){
 const input=el('input');input.type='text';input.placeholder=hint;input.maxLength=60;input.value=text;input.spellcheck=false;input.autocomplete='off';return input
}
function choices(label,items,idx,onPick){
 const group=el('div','choices');
 group.setAttribute('role','radiogroup');group.setAttribute('aria-label',label);
 function select(index){
   Array.from(group.children).forEach((b,i)=>{
     b.setAttribute('aria-checked',String(i===index));b.tabIndex=i===index?0:-1
   })
 }
 items.forEach((item,i)=>{
   const [name,svg,col]=item;
   const b=button('',()=>{select(i);onPick(i)},svg);
   b.title=name;b.setAttribute('aria-label',name);b.setAttribute('role','radio');
   if(col){
     const dot=el('span','dot');dot.style.setProperty('--dot',col);dot.append(icon('check'));b.append(dot)
   }
   b.onkeydown=e=>{
     const step={ArrowLeft:-1,ArrowUp:-1,ArrowDown:1,ArrowRight:1}[e.key];
     if(!step)return;
     e.preventDefault();
     const next=group.children[(i+step+items.length)%items.length];next.click();next.focus()
   };
   group.append(b)
 });select(idx);return group
}
function chooseFolder(path,callback){
 const id=uid();folderCallback={id,callback};post('choose',{id,text:path})
}
function editSpace(existing=null,ids=[],folder=''){
 const current=existing||{dir:folder||(ids.length?activeLeaf(space().tabs.find(t=>ids.includes(t.id))).cwd:home),color:model.spaces.length%projectColors.length,icon:'folder',name:folder?base(folder):''};
 const form=modal(existing?tr('Настройки пространства'):tr('Новое пространство'),current.icon);
 form.className='space-editor';
 const general=existing?.id==='general',body=el('div','space-fields'),title=form.querySelector('h2');
 const preview=el('span','space-preview');preview.setAttribute('aria-hidden','true');
 title.firstChild.replaceWith(preview);
 let {dir,color,icon:mark}=current;
 let neutral=general&&!current.customColor;
 function updatePreview(){
   form.style.setProperty('--space-color',neutral?'var(--accent)':'var(--swatch-'+color+')');
   preview.replaceChildren(icon(mark))
 }
 updatePreview();
 const name=textInput(current.name,tr('Например, Backend'));
 name.setAttribute('aria-label',tr('Название'));
 const error=el('p','danger');error.hidden=true;error.setAttribute('role','alert');error.id='space-error';
 name.setAttribute('aria-describedby',error.id);
 name.oninput=()=>{error.hidden=true;name.removeAttribute('aria-invalid')};
 const browse=button(short(dir),()=>chooseFolder(dir,path=>{
    dir=path;showPath();
    if(!name.value.trim()){name.value=base(path);name.oninput()}
 }),'folder','selectfolder');
 browse.append(el('small','',tr('Выбрать…')));
 function showPath(){
   browse.title=dir;browse.querySelector('span').textContent=short(dir);
   browse.setAttribute('aria-label',tr('Папка для новых вкладок')+' · '+short(dir))
 }
 showPath();
 const icons=(general?['home']:current.worktree?['branch']:[]).concat(spaceIcons);
 const iconNames={branch:tr('Ветка Git'),home:tr('Дом'),folder:tr('Папка'),terminal:tr('Терминал'),code:tr('Код'),server:tr('Сервер'),cloud:tr('Облако'),box:tr('Пакет'),bolt:tr('Молния'),star:tr('Звезда')};
 const group=choices(tr('Значок'),icons.map(k=>[iconNames[k],k]),icons.indexOf(mark),i=>{mark=icons[i];updatePreview()});
 const colors=projectColors.map((name,i)=>[tr(name),'','var(--swatch-'+i+')']);
 if(general)colors.push([tr('Нейтральный'),'','var(--accent)']);
 const paletteGroup=choices(tr('Цвет'),colors,neutral?projectColors.length:color,i=>{
   neutral=i===projectColors.length;if(!neutral)color=i;updatePreview()
 });
 group.classList.add('space-icons');paletteGroup.classList.add('space-colors');
 if(!general)body.append(field(tr('Название'),name),error);
 body.append(field(tr('Папка'),browse),field(tr('Значок'),group),field(tr('Цвет'),paletteGroup));
 if(ids.length)body.append(el('p','space-transfer',tr('Вкладок для переноса — {0}. Папки и процессы сохранятся.',ids.length)));
 const readOptions=workspaceOptions(current,body);
 form.append(body);
 actions(form,existing?tr('Сохранить'):tr('Создать'),()=>{
   const value=name.value.trim();
   if(!general&&(!value||model.spaces.some(s=>s!==existing&&spaceLabel(s).toLowerCase()===value.toLowerCase()))){
     error.textContent=value?tr('Это название уже занято'):tr('Введи название пространства');error.hidden=false;
     if(!name.getClientRects().length)body.querySelector('.overrides').open=false;
     name.setAttribute('aria-invalid','true');name.focus();return false
   }
   if(!existing||existing.dir!==dir)rememberProject(dir);
   const settings={name:value,dir,color,icon:mark,overrides:readOptions()};
   if(general)settings.customColor=!neutral;
   if(existing){Object.assign(existing,settings);render()}
   else{
     const s={id:uid(),...settings,tabs:[],active:''};model.spaces.push(s);model.rail=true;setZen(false);
     if(ids.length)moveTabs(ids,s);else addTab(dir,s)
   }
 });
 if(name.isConnected){name.focus();name.select()}else browse.focus()
}
function rename(t){
 const form=modal(tr('Название вкладки'),'rename'),name=textInput(t.name,base(activeLeaf(t).cwd));
 form.append(field(tr('Оставь пустым для названия папки'),name));
 actions(form,tr('Сохранить'),()=>{t.name=name.value.trim();paintTabs();footer();save()});name.focus();name.select()
}
function removeSpace(s){
 if(s.id==='general')return;
 const form=modal(tr('Удалить «{0}»?',s.name),'trash');
 form.append(el('p','',s.tabs.length?tr('Все вкладки перейдут в «Общие». Процессы продолжат работать.'):tr('Папка на диске сохранится.')));
 if(s.pins?.length||s.plans?.length)form.append(el('p','help',tr('Закреплённые команды и сценарии этого пространства будут удалены.')));
 actions(form,tr('Удалить'),()=>{
    const general=model.spaces[0],on=space()===s,chosen=activeTab(s);
    general.tabs.push(...s.tabs);sortPinned(general);model.spaces=model.spaces.filter(o=>o!==s);
    if(!general.active)general.active=general.tabs[0]?.id||'';
    if(model.spaces.length===1)model.rail=false;
    if(on)activate(general,chosen||activeTab(general));else render()
 },true)
}
function moveDialog(ids){
 const form=modal(tr('Переместить в…'),'move');
 for(const s of model.spaces)if(s!==space())form.append(button(spaceLabel(s),()=>{dismiss();moveTabs(ids,s)},s.icon,'choice'));
 form.append(button(tr('Создать пространство…'),()=>editSpace(null,ids),'plus','choice'));
 form.querySelector('button').focus()
}
function switcher(){recentSwitcher()}
function refreshAppearance(){
 uiTheme();paintRail();
 for(const v of terminals.values())v.term.options=termSettings();
 paintSettingsSample();fitAll()
}
function paste(v,text,forceDialog=false){
 if(!v||!text)return;
 const cleaned=text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'');
 if(forceDialog||/[\r\n]/.test(text)||text!==cleaned){
    const form=modal(tr('Вставить текст?'),'paste');
    form.append(el('p','',tr('Многострочный текст может запустить несколько команд. Проверь содержимое перед вставкой.')),el('pre','',cleaned.slice(0,4000)+(cleaned.length>4000?'…':'')));
    actions(form,tr('Вставить'),()=>{if(terminals.has(v.n.id))v.term.paste(cleaned)});
    form.querySelector('button').focus()
 }else v.term.paste(text);
 refocus()
}
function copy(){const view=activeView(),value=view?.blocks.selection()||view?.term.getSelection();if(value)post('copy',{text:value})}
function termMenu(x,y){
 popup(x,y,[[tr('Копировать'),'copy',copy,'⌘C'],[tr('Вставить'),'paste',()=>post('pasteboard'),'⌘V'],[tr('Найти…'),'search',()=>action('search'),'⌘F'],null,[tr('Разделить слева направо'),'split',()=>split('horizontal'),'⌘D'],[tr('Разделить сверху вниз'),'vertical',()=>split('vertical'),'⌘⇧D'],[tr('Очистить экран'),'x',()=>action('clear'),'⌘K']])
}
function search(back){
 const v=activeView(),txt=$('#query').value;
 if(!v)return;
 if(!txt){v.term.clearSelection();$('#found').textContent='';return}
 const found=back?v.search.findPrevious(txt):v.search.findNext(txt);
 $('#found').textContent=found?'':tr('Не найдено')
}
function endSearch(focus=true){
 if($('#searchbar').hidden)return;
 $('#searchbar').hidden=true;$('#found').textContent='';
 activeView()?.term.clearSelection();if(focus)refocus()
}
function setZen(on){
 zen=on;$('#app').classList.toggle('zen',zen);$('#unzen').hidden=!zen;requestAnimationFrame(fitAll)
}
function action(name){
 const v=activeView(),s=space(),t=activeTab();
 if(['selectAll','copy','cut'].includes(name)){
   const field=document.activeElement;
   if(!$('#shade').hidden&&!field.matches('input,select,textarea.step-line')){const value=window.getSelection()?.toString();if(value&&name==='copy')post('copy',{text:value});return}
   if(field.matches('input:not(.xterm-helper-textarea),select,textarea.step-line')){
      if(name==='selectAll')field.select?.();
      else if(field.selectionEnd>field.selectionStart){
        post('copy',{text:field.value.slice(field.selectionStart,field.selectionEnd)});
        if(name==='cut'&&!field.readOnly){field.setRangeText('',field.selectionStart,field.selectionEnd,'end');field.dispatchEvent(new Event('input'))}
      }
   }else if(v){if(name==='selectAll'){v.blocks.expand();v.term.selectAll()}else copy()}
   return
 }
 if(!$('#shade').hidden){
   if(name==='search'&&$('#prefs-query')){$('#prefs-query').focus();$('#prefs-query').select();return}
   if((name==='history'&&$('#history-query'))||(name==='palette'&&$('#command-query'))||(name==='prefs'&&$('#dialog.preferences')))dismiss();
   return
 }
 hideMenu();
 if(/^tab[1-9]$/.test(name)){const target=s.tabs[Number(name.at(-1))-1];if(target)activate(s,target);return}
 switch(name){
 case 'welcome':showWelcome();break;
 case 'new':addTab();break;
 case 'pin':if(t)togglePin([t]);break;
 case 'restore':restoreTab();break;
 case 'duplicate':if(t)duplicateTab(t);break;
 case 'palette':commandPalette();break;
 case 'history':historyPanel();break;
 case 'favorites':historyPanel(true);break;
 case 'pins':historyPanel('pins');break;
 case 'plans':plansPanel();break;
 case 'jobs':jobsPanel();break;
 case 'ports':portPanel();break;
 case 'templates':templatePanel();break;
 case 'previousSpace':{const last=recentSpaces()[1];if(last)activate(last);else switcher();break}
 case 'browse':if(v)browseFiles(v.n.cwd);break;
 case 'float':post('float');break;
 case 'git':if(v?.branch)gitPanel(v);break;
 case 'space':editSpace();break;
 case 'open':chooseFolder(s.dir,p=>{rememberProject(p);addTab(p)});break;
 case 'scripts':if(v)projectScripts();break;
 case 'recentProjects':recentProjects();break;
 case 'zoom':if(t)toggleZoom(t,t.active);break;
 case 'sidebar':if(!$('#unfloat').hidden)post('float');setZen(false);setSidebar(!model.rail);refocus();break;
 case 'switch':switcher();break;
 case 'move':if(t)moveDialog(selected.size?[...selected]:[t.id]);break;
 case 'rename':if(t)rename(t);break;
 case 'horizontal':case 'vertical':split(name);break;
 case 'close':if(!$('#searchbar').hidden)endSearch();else if(v)requestClose([t],t.active);break;
 case 'closeTab':if(t)requestClose([t]);break;
 case 'prefs':preferences();break;
 case 'zen':setZen(!zen);refocus();break;
 case 'search':if(v){hideWelcome();v.blocks.expand();$('#searchbar').hidden=false;$('#query').focus();$('#query').select()}break;
 case 'clear':if(v){hideWelcome();v.blocks.clearScreen();v.term.focus()}break;
 case 'blockPrev':case 'blockNext':if(v&&$('#searchbar').hidden)v.blocks.move(name==='blockPrev'?-1:1);break;
 case 'blockToggle':v?.blocks.toggle();break;
 case 'blockExpand':v?.blocks.expand();break;
 case 'blockCopy':v?.blocks.copy();break;
 case 'up':case 'down':case 'reset':
   model.prefs.size=name==='reset'?14:clamp(model.prefs.size+(name==='up'?1:-1),10,24);
   for(const view of terminals.values())view.term.options.fontSize=model.prefs.size;
   requestAnimationFrame(fitAll);save();break;
 case 'next':case 'prev':if(t)activate(s,s.tabs[(s.tabs.indexOf(t)+(name==='next'?1:-1)+s.tabs.length)%s.tabs.length]);break;
 case 'nextPane':case 'prevPane':if(t){const list=leaves(t.root),i=list.indexOf(v.n);choosePane(t,list[(i+(name==='nextPane'?1:-1)+list.length)%list.length].id)}break
 }
}


function setup(){
 $('#elapsed').onclick=()=>activeView()?.blocks.peek();
 for(const b of $$('#welcome [data-action]'))b.onclick=()=>action(b.dataset.action);
 $('#cli-skip').onclick=skipCLI;
 $('#cli-setup').onclick=configureCLI;
 $('#sidebar').onclick=()=>action('sidebar');
 $('#badge').onclick=switcher;
 $('#newSpace').onclick=$('#create').onclick=()=>editSpace();
 $('#plus').onclick=$('#empty button').onclick=()=>addTab();
 $('#find').onclick=e=>action(e.shiftKey?'history':'search');
 $('#unfloat').onclick=()=>action('float');
 $('#settings').onclick=()=>preferences();
 $('#ports').onclick=()=>{
   const v=activeView();
   portPanel(!v?.exited&&!v?.running?v?.lastResult?.port||0:0)
 };
 $('#branch').onclick=()=>action('git');
 $('#unzen').onclick=()=>action('zen');
 $('#split').onclick=()=>split('horizontal');
 $('#split').oncontextmenu=e=>{e.preventDefault();below($('#split'),[[tr('Слева направо'),'split',()=>split('horizontal'),'⌘D'],[tr('Сверху вниз'),'vertical',()=>split('vertical'),'⌘⇧D']])};
 $('#more').onclick=moreMenu;
 $('#tabstrip').onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX))$('#tabstrip').scrollLeft+=e.deltaY};
 $('#query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search(e.shiftKey)}};
 $('#query').oninput=()=>search(false);$('#previous').onclick=()=>search(true);$('#next').onclick=()=>search(false);$('#unfind').onclick=()=>endSearch();
 $('#cwd').onclick=e=>{const v=activeView();if(v)e.metaKey?post('reveal',{id:v.n.id}):browseFiles(v.n.cwd)};
 $('footer').oncontextmenu=e=>{e.preventDefault();popup(e.clientX,e.clientY,[[tr('Настроить строку состояния…'),'settings',()=>preferences('status')]])};
 $('#shade').onpointerdown=e=>{if(e.target===$('#shade'))dismiss()};
 document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if($('#prefs-query')?.value)$('#prefs-clear').click();
      else if($('#menu .menu-back'))$('#menu .menu-back').click();
      else if(!$('#menu').hidden){hideMenu();refocus()}
      else if(!$('#shade').hidden)dismiss();
      else if(!$('#searchbar').hidden)endSearch();
      else if(selected.size){selected.clear();paintTabs()}
      else if(welcomeView){hideWelcome();refocus()}
      else if(activeView()?.blocks.reviewing){activeView().blocks.escape();refocus()}
      else return;
      e.stopPropagation();e.preventDefault()
    }
    if(!$('#menu').hidden&&['ArrowUp','ArrowDown'].includes(e.key)){
      const options=$$('#menu button:not(:disabled)'),idx=options.indexOf(document.activeElement);
      if(options.length)options[idx<0?(e.key==='ArrowDown'?0:options.length-1):(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
      e.preventDefault()
    }
 },true);
 document.addEventListener('pointerdown',e=>{
   if(!e.target.closest('#menu')&&!$('#menu').hidden){
     const toggling=gitDialog&&e.target.closest('#branch')||e.target.closest('#more[aria-expanded=true]');
     if(!toggling)hideMenu()
   }
   if(e.target.closest('[data-drag]')&&!e.target.closest('button,.tab')&&e.button===0)post('windowDrag')
 },true);
 document.addEventListener('paste',e=>{
   if(e.target.matches('input:not(.xterm-helper-textarea),textarea.step-line'))return;
   e.stopImmediatePropagation();e.preventDefault();if($('#shade').hidden)paste(activeView(),e.clipboardData?.getData('text/plain')||'')
 },true);
 document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea.step-line'))e.preventDefault()});
 document.addEventListener('dragend',finishDrag);
 document.addEventListener('drop',e=>{if(!e.defaultPrevented)e.preventDefault();finishDrag()});
 document.addEventListener('dragover',e=>{if(drag&&!model.rail&&e.target.closest('#sidebar'))setSidebar(true)});
 target($('#create'),ids=>editSpace(null,ids));
 target($('#sidebar'),ids=>moveDialog(ids));
 themePref.addEventListener('change',()=>{if(followsSystem())refreshAppearance()});
 window.addEventListener('resize',()=>{hideMenu();fitAll()});
 document.addEventListener('visibilitychange',()=>{
   const v=activeView();showElapsed(v);
   if(!document.hidden&&v&&!gitDialog)scheduleGit(v)
 });
 setInterval(()=>{
   const v=activeView();
   if(document.hidden||gitDialog||!v||v.exited||v.running)return;
   if(v.branch)queryGit(v);
   else post('check',{id:v.n.id,refresh:true})
 },12000)
}
function focusById(id){
 for(const s of model.spaces)for(const t of s.tabs)if(leaves(t.root).some(n=>n.id===id)){t.active=id;activate(s,t);return true}
 return false
}
function boot(d){
 home=d.home;testing=d.qa;fonts=d.fonts||[];
 if(testing)window.qaVersion=d.version;
 const favorite=fonts.find(f=>/jetbrains.*nerd.*mono/i.test(f))||fonts.find(f=>/meslo.*nf/i.test(f));
 if(favorite)prefsDefault.font=favorite;
 model=acceptable(d.layout)?d.layout:initial();
 model.prefs={...prefsDefault,...model.prefs};
 english=d.english||{};setLanguage(d.language);
 model.prefs.mode=appearanceMode(model.prefs.mode);
 model.prefs.blockStyle=model.prefs.blockStyle==='section'?'section':'line';
 if(!['mini','normal','full'].includes(model.prefs.fetchMode))model.prefs.fetchMode='off';
 model.spaces.forEach(sortPinned);
 if(![...fonts,'Menlo','Monaco'].includes(model.prefs.font))model.prefs.font=prefsDefault.font;
 initExtras();setup();ready=true;render();if(d.floating)window.tiny('floating',{on:true});
 if(!d.layout.version&&!d.recover){offerCLI=true;showWelcome();refreshCLI()}
 if(d.recover){
   for(const s of model.spaces)for(const t of s.tabs)if(t!==activeTab()){
     const canvas=el('div','surface away');canvas.inert=true;canvas.append(layoutNode(t.root,t));surfaces.set(t.id,canvas);$('#deck').append(canvas);
     for(const n of leaves(t.root))start(terminals.get(n.id))
   }
   notice(tr('Интерфейс восстановлен'))
 }
}
window.tiny=(op,d={})=>{
 const v=terminals.get(d.id);
 switch(op){
 case 'init':boot(d);break;
 case 'action':action(d.name);break;
 case 'focus':refocus();if(!gitDialog&&activeView())scheduleGit(activeView());break;
 case 'peekClosed':v?.blocks.peeks.returned(d.key,d.focus);break;
 case 'peekBackground':peekBackground(d.away);break;
 case 'peekAction':v?.blocks.peeks.action(d.key,d.action,d.live);break;
 case 'data':incoming(v,d);break;
 case 'info':if(v){
    const changed=v.n.cwd!==d.cwd;
    v.n.cwd=d.cwd;v.branch=d.branch;v.path.textContent=short(d.cwd);v.path.title=d.cwd;
    if(d.pid)v.pid=d.pid;
    if(changed){paintTabs();save()}
    if(activeView()===v)footer()
 }break;
 case 'exit':if(v){
   v.blocks.peeks.clear();
   if(welcomeView===v)hideWelcome();
   v.exited=true;v.pid=0;stopActivity(v);paintActivity(v.t);v.term.write('\r\n\x1b[90m'+(d.error||tr('Сеанс завершён'))+tr(' · Enter — открыть zsh')+'\x1b[0m\r\n');
   footer()
 }break;
 case 'closeOK':pendingClose.get(d.token)?.(d.dirs);pendingClose.delete(d.token);break;
 case 'gitStatus':if(v)receiveGit(v,d);break;
 case 'cancelClose':pendingClose.delete(d.token);break;
 case 'notice':notice(d.text);break;
 case 'response':deliverResponse(d);break;
 case 'floating':if(d.on&&zen)setZen(false);$('#unfloat').hidden=!d.on;$('#app').classList.toggle('floating',d.on);requestAnimationFrame(fitAll);refocus();break;
 case 'launch':launchRequest(d);break;
 case 'jump':focusById(d.id);break;
 case 'picked':if(folderCallback?.id===d.token){const cb=folderCallback.callback;folderCallback=null;if(d.path)cb(d.path);else refocus()}break;
 case 'files':{
    const id=document.elementFromPoint(d.x,d.y)?.closest('.pane')?.dataset.id;
    if(id)focusById(id);if($('#shade').hidden)paste(activeView(),d.text);break
 }
 case 'paste':{
   const input=document.activeElement;
   if(input.matches('input[type=text],input[type=search],input:not([type]),textarea.step-line')&&!input.readOnly){
     input.setRangeText(d.text,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new Event('input',{bubbles:true}))
   }else if($('#shade').hidden)paste(activeView(),d.text);break
 }
 case 'notificationsFailed':case 'hotkeyFailed':{
   const hot=op==='hotkeyFailed',key=hot?'shortcut':'notify';model.prefs[key]=false;
   const box=$('[data-setting="'+key+'"]');if(box)box.checked=false;save();
   notice(hot?tr('Сочетание ⌥ Пробел уже занято'):tr('Включи уведомления в настройках macOS'));break
 }
 case 'captured':qaCapture?.();break;
 }
};
post('boot');
