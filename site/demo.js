// All examples are local snapshots. A command only selects a fixture or a timer.
const samples = new Map([
  ['docker ps', [
    ['CONTAINER ID','IMAGE','STATUS','PORTS','NAMES'],
    ['720ffb965e01','nginx:1.27','Up 12 min','8080→80','web'],
    ['61bc5534b21a','node:22','Up 10 min','3000→3000','api'],
    ['a820bdbedce2','postgres:17','Up 12 min','5432/tcp','db'],
    ['adeb0f21b973','redis:7','Up 12 min','6379/tcp','cache'],
    ['fc414ede8124','node:22','Restarting','','worker']
  ].map(([id,image,status,ports,name]) =>
    id.padEnd(16)+image.padEnd(16)+status.padEnd(15)+ports.padEnd(13)+name).join('\n')],
  ['cat app.json', JSON.stringify({
    name:'studio', version:'2.3.0', server:{port:3000, host:'localhost'},
    services:[{name:'api', enabled:true}, {name:'worker', enabled:false}]
  },null,2)],
  ['cat orders.proto', [
    'syntax = "proto3";', 'package shop;', 'service Orders {',
    '  rpc Get (Request) returns (Order);', '}',
    'message Request { string id = 1; }', 'message Order {',
    '  string id = 1;', '  repeated Item items = 2;', '}',
    'message Item { string sku = 1; int32 quantity = 2; }'
  ].join('\n')],
  ['git diff', [
    'diff --git a/app.json b/app.json','--- a/app.json','+++ b/app.json',
    '@@ -1,4 +1,5 @@',' {','   "name": "studio",','-  "port": 8080',
    '+  "port": 3000,','+  "cache": true',' }'
  ].join('\n')],
  ['git log --oneline', '8d2a931 Add a health check\nf295bfd Cache orders by ID\n352add7 Update API docs\n7e20cb1 Create the project'],
  ['cat compose.yaml','services:\n  web:\n    image: nginx:1.27\n    ports:\n      - "8080:80"\n  db:\n    image: postgres:17\n  cache:\n    image: redis:7'],
  ['cat orders.csv','id,city,items,total\n104,London,3,69\n105,Berlin,12,249\n106,Prague,1,18\n107,Tokyo,5,129\n108,Oslo,2,52'],
  ['cat app.jsonl', [
    ['info','api','Listening on port 3000'],['info','db','Connected'],
    ['warn','cache','Retrying connection'],['error','worker','Queue unavailable'],
    ['info','cache','Ready']
  ].map(([level,service,message],i)=>JSON.stringify({time:'10:24:0'+i,level,service,message})).join('\n')],
  ['curl -i localhost','HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nX-Request-ID: ord-104\r\n\r\n{\n  "status": "ok",\n  "orders": 5,\n  "cache": true\n}']
]);
const tasks = new Map([
  ['npm run build',['Resolving dependencies…','Compiling modules…','Bundling assets…','Writing dist/app.js…','Build complete']],
  ['npm test',['Loading test suite…','PASS  app.test.js','PASS  orders.test.js','Running checkout.test.js…','FAIL  checkout.test.js · expected 200, got 503']]
]);

function createDemo({find, all, state, run, display, returnTo}) {
  const local = (en,ru) => state.lang === 'ru' ? ru : en;
  const tr = (key,...args) => local(lensLabels[key],key).replace(/\{(\d+)\}/g,(_,n)=>args[n]);
  const frame = find('.yt-window'), output = find('.yt-output'), tools = find('.yt-block-tools');
  const config = find('.yt-config'), settings = el('div','yt-settings');
  const prefs = {autoLens:true, autoPeek:true, sections:false};
  const toast = el('span','yt-ack');
  toast.hidden = settings.hidden = true;
  toast.setAttribute('role','status');
  settings.id = 'demo-settings';
  config.append(icon('settings'));
  config.onclick = () => preferences(settings.hidden);
  frame.append(settings,toast);

  function label(control,name) {
    control.title = name;
    control.setAttribute('aria-label',name);
  }
  function preferences(show) {
    config.setAttribute('aria-expanded',show);
    settings.hidden = !show;
    if (show) settings.querySelector('input').focus({preventScroll:true});
  }
  function configure() {
    const title = local('Demo settings','Настройки демо');
    label(config,title);
    const close = button('',()=>{preferences(false);config.focus({preventScroll:true})},'x');
    label(close,local('Close','Закрыть'));
    const heading = el('div');
    heading.append(el('strong','',title),close);
    settings.replaceChildren(heading);
    for(const [key,name] of [
      ['autoLens',local('Open new results in Lens','Открывать новый вывод в Lens')],
      ['autoPeek',local('Show new tasks in Peek','Показывать новые задачи в Peek')],
      ['sections',local('Highlight command sections','Выделять блоки команд')]
    ]) {
      const row = el('label'), toggle = el('input');
      toggle.type = 'checkbox';
      toggle.dataset.pref = key;
      toggle.checked = prefs[key];
      toggle.onchange = () => {
        prefs[key] = toggle.checked;
        frame.classList.toggle('yt-sections',prefs.sections);
      };
      row.append(name,toggle);
      settings.append(row);
    }
  }
  document.addEventListener('pointerdown',e=>{
    if(!settings.hidden && !settings.contains(e.target) && !config.contains(e.target)) preferences(false);
  });
  let zoom, reset;
  function modal(title,mark,restore) {
    const panel = el('div','yt-expanded');
    const heading = el('h2','',title);
    heading.hidden = true;
    panel.append(heading);
    frame.append(panel);
    for (const child of frame.children) if (child!==panel && child!==toast) child.inert = true;
    zoom = {panel, restore};
    return panel;
  }
  function dismiss() {
    if (!zoom) return;
    const {panel,restore} = zoom;
    zoom = null;
    panel.remove();
    for (const child of frame.children) child.inert = false;
    restore();
    output.querySelector('.lens-zoom')?.focus({preventScroll:true});
  }
  function closePanels() {
    preferences(false);
    dismiss();
    toast.hidden = true;
  }
  frame.addEventListener('keydown',e=>{
    if (e.key !== 'Escape') return;
    if (!settings.hidden) { preferences(false); config.focus({preventScroll:true}); }
    else if (zoom) dismiss();
    else return;
    e.preventDefault();
  });
  async function copy(value) {
    try {
      await navigator.clipboard.writeText(value);
      toast.textContent = local('Copied','Скопировано');
    } catch {
      toast.textContent = local('Clipboard unavailable','Буфер обмена недоступен');
    }
    toast.hidden = false;
    clearTimeout(reset);
    reset = setTimeout(()=>toast.hidden=true,1800);
  }

  for (const b of all('[data-example]')) {
    b.prepend(icon(samples.has(b.dataset.example)?'lens':'unfold'));
    b.append(icon('play'));
    b.onclick = () => run(b.dataset.example,true);
  }
  function showLens(entry,cmd) {
    entry.data ??= lensData.parse(cmd,samples.get(cmd));
    const data = entry.data;
    if (!data) { output.textContent = samples.get(cmd); return; }
    entry.lens ??= prefs.autoLens || entry.example;
    const choices = el('select','yt-samples');
    label(choices,local('Lens examples','Примеры Lens'));
    choices.append(new Option(local('Examples','Примеры'),''));
    for (const name of samples.keys()) choices.append(new Option(name,name));
    choices.onchange = () => { if (choices.value) run(choices.value,true); };
    tools.append(choices);
    if (!entry.lens) {
      const back = button('Lens',()=>{entry.lens=true;entry.folded=false;display()},'lens','yt-reopen');
      tools.append(back);
      const raw = el('pre','yt-source');
      data.lines.forEach((s,i)=>raw.append(el('span',i===entry.line?'yt-highlight':'',s || ' ')));
      output.append(raw);
      const target = raw.querySelector('.yt-highlight');
      if (target) raw.scrollTop = target.offsetTop-raw.clientHeight/2;
      return;
    }
    const view = outputLens(data,entry.view??={},{
      tr, modal, dismiss, copy, preferences:()=>preferences(true), activate(){},
      text(line) { entry.line=line;entry.lens=false;display(); },
      restore(node) { output.append(node);return true; }
    });
    output.append(view.root);
    if (entry.view.index) view.scrollPicked();
  }

  // Only the current sample runs a clock. Switching tabs or languages keeps
  // its progress and the original command block, including its folded state.
  const peek = el('aside','yt-peek'), bar = el('div','yt-peek-bar');
  const title = button('',()=>returnTo(task.folder,task.entry),'','yt-origin');
  const compact = button('',()=>{ task.compact=!task.compact; paint(); },'','yt-compact');
  const close = button('',()=>{peek.hidden=true},'x','yt-close');
  const stop = button('',()=>{task.stopped=true; clearInterval(timer); paint()},'stop','yt-stop');
  const again = button('',()=>start(task.entry,task.folder,true),'restart','yt-restart');
  const grip = el('i','yt-grip'), percent = el('span','yt-progress'), status = el('div','yt-current');
  const meter = el('div','yt-meter'), footer = el('div','yt-peek-foot');
  const elapsed = el('span');
  meter.setAttribute('role','progressbar');
  let task, timer, drag, inline;
  bar.append(grip,title,percent,compact,close);
  footer.append(elapsed,stop,again);
  peek.append(bar,status,meter,footer);
  peek.hidden = true;
  peek.setAttribute('aria-label','Peek');
  frame.append(peek);
  function position(x,y) {
    peek.style.left = Math.max(0,Math.min(frame.clientWidth-peek.offsetWidth,x))+'px';
    peek.style.top = Math.max(0,Math.min(frame.clientHeight-peek.offsetHeight,y))+'px';
  }
  bar.onpointerdown = e=>{
    if (e.button!==0 || e.target.closest('button')) return;
    drag = {dx:e.clientX-peek.offsetLeft,dy:e.clientY-peek.offsetTop};
    bar.setPointerCapture(e.pointerId);
  };
  bar.onpointermove = e=>{if (drag) position(e.clientX-drag.dx,e.clientY-drag.dy)};
  bar.onlostpointercapture = ()=>{drag=null};
  new ResizeObserver(()=>{
    if (!peek.hidden && peek.style.left) position(peek.offsetLeft,peek.offsetTop);
  }).observe(frame);
  function start(entry,folder,show) {
    clearInterval(timer);
    // Keep an old task in another tab as a finished snapshot.
    if (task && task.progress < 100) task.stopped = true;
    const cmd = entry.cmd.trim().replace(/\s+/g,' ');
    const duration = cmd==='npm test' ? 6000 : 14000;
    task = entry.task = {entry,folder,cmd,started:performance.now(),duration,progress:0,compact:false};
    peek.hidden = !show;
    title.textContent = cmd;
    meter.setAttribute('aria-label',cmd);
    paint();
    timer = setInterval(()=>{
      task.progress = Math.min(100,Math.floor((performance.now()-task.started)*100/duration));
      if (task.progress===100) {
        clearInterval(timer);
        task.compact = task.cmd!=='npm test';
      }
      paint();
    },150);
  }
  function paint() {
    if (!task) return;
    const {progress,cmd,stopped} = task;
    const done = progress===100, failed = done && cmd==='npm test';
    const result = stopped ? local('Stopped','Остановлено') :
      failed ? local('Failed','Ошибка') : done ? local('Done','Готово') : progress+'%';
    const line = tasks.get(cmd)[Math.floor(progress/25)];
    const stage = stopped ? result : line;
    if (inline?.entry===task.entry) {
      inline.node.textContent = done || stopped ? stage : stage+'  '+result;
      inline.node.classList.toggle('yt-red',failed);
      inline.node.classList.toggle('yt-mint',done&&!failed);
    }
    percent.textContent = result;
    status.textContent = stage;
    stop.hidden = done || !!stopped;
    peek.classList.toggle('yt-mini',task.compact);
    peek.classList.toggle('yt-failed',failed);
    peek.classList.toggle('yt-done',done&&!failed);
    meter.style.setProperty('--value',progress+'%');
    meter.setAttribute('aria-valuenow',progress);
    const seconds = task.duration / 1000 * (progress / 100);
    elapsed.textContent = task.folder+'  ·  '+seconds.toFixed(1)+' s';
    const mark = task.compact?'down':'up';
    if (compact.dataset.icon!==mark) {
      compact.replaceChildren(icon(mark));
      compact.dataset.icon = mark;
    }
    label(compact,task.compact?local('Expand','Развернуть'):local('Collapse','Свернуть'));
    label(close,local('Hide Peek','Скрыть Peek'));
    label(title,local('Return to command','Вернуться к команде')+' · '+cmd);
    label(stop,local('Stop','Остановить'));
    label(again,local('Restart','Перезапустить'));
    if (!peek.hidden && peek.style.left) position(peek.offsetLeft,peek.offsetTop);
  }
  function showTask(entry,cmd) {
    const node = el('span','yt-task-output');
    node.setAttribute('aria-live','off');
    output.append(el('span','yt-soft',cmd==='npm test'?'> studio@2.3.0 test\n> vitest run\n\n':'> studio@2.3.0 build\n> tsc && vite build\n\n'),node);
    inline = {entry,node};
    if (!entry.task) start(entry,state.folder,prefs.autoPeek || entry.example);
    if (entry.task === task) {
      tools.append(button('Peek',()=>{peek.hidden=false;task.compact=false;paint()},'unfold','yt-open-peek'));
    } else {
      node.textContent = entry.task.stopped ? local('Stopped','Остановлено') : tasks.get(cmd).at(-1);
      tools.append(button(local('Restart','Перезапустить'),()=>run(cmd,true),'restart'));
    }
  }
  function render(entry,cmd) {
    inline = null;
    tools.replaceChildren();
    configure();
    for (const b of all('[data-example]')) {
      b.setAttribute('aria-pressed', b.dataset.example===cmd);
    }
    if (samples.has(cmd)) showLens(entry,cmd);
    if (tasks.has(cmd)) showTask(entry,cmd);
    paint();
    return samples.has(cmd) || tasks.has(cmd);
  }
  function help() {
    for(const [name,examples] of [['Lens',samples],['Peek',tasks]]) {
      const row = el('div','yt-help');
      row.append(el('strong','',name));
      for (const cmd of examples.keys()) row.append(button(cmd,()=>run(cmd,true)));
      output.append(row);
    }
  }
  return {commands:[...samples.keys(),...tasks.keys()], render, closePanels, help};
}
