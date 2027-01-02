'use strict';
const assert=require('node:assert/strict');
const {peekLine,peekHints,peekTail,bindPeekDrag}=require('../ui/peek');

function row(value,isWrapped=false){
 const chars=Array.from(value);
 return {length:chars.length,isWrapped,getCell(i){
   return {getChars:()=>chars[i],getWidth:()=>1,isInvisible:()=>chars[i]==='X'}
 }}
}
assert.equal(peekLine(row('ABC XX 🔋')),'ABC    🔋');
assert.equal(peekLine(row('log\u202e\u0000abc')),'log  abc');
const rows=['previous','npm run build','phase','next','writing ','42%','secret'];
const buf={baseY:0,cursorY:5,getLine:n=>row(rows[n],n===5)};
const g={out:{line:2},end:{line:6}};
assert.deepEqual(peekTail(buf,g,true),['phase','next','writing 42%']);
buf.cursorY++;
assert.deepEqual(peekTail(buf,g,false),['phase','next','writing 42%']);
assert.deepEqual(peekTail(buf,{...g,out:{line:6}},false),[]);
let reads=0;
const long={baseY:100000,cursorY:3,getLine:n=>{reads++;return row(String(n))}};
assert.deepEqual(peekTail(long,{out:{line:-1,isDisposed:true}},true),['100001','100002','100003']);
assert(reads<=14);
assert.deepEqual(peekHints(['VITE ready','Local: http://localhost:5173/']),{port:5173});
assert.deepEqual(peekHints(['http://[::1]:8080/']),{port:8080});
assert.deepEqual(peekHints(['Listening on port 5000']),{port:5000});
assert.deepEqual(peekHints(['Serving HTTP on 127.0.0.1 port 8080']),{port:8080});
assert.deepEqual(peekHints(['https://localhost:8443/path?q=foo']),{port:8443,https:true});
assert.deepEqual(peekHints(['https://example.com:8443','http://localhost:0/']),{});
assert.deepEqual(peekHints(['0.0.0.0:70000','127.0.0.1:0','line 7 / 21','125%','-15%']),{});
assert.deepEqual(peekHints(['transforming 428 / 630']),{percent:68});
assert.deepEqual(peekHints(['progress [32%]','building 90,6%']),{percent:91});
assert.deepEqual(peekHints(['building 1 / 0','GET /index.html 200']),{});

const handlers={};
let fired=0,suppressed=false;
const handle={addEventListener:(type,fn)=>handlers[type]=fn,setPointerCapture:id=>assert.equal(id,12)};
bindPeekDrag(handle,()=>g,(target,drag)=>{assert.equal(target,g);assert(drag);fired++});
const down={pointerId:12,button:0,isPrimary:true,clientX:50,clientY:100};
const click={detail:1,preventDefault:()=>{suppressed=true},stopImmediatePropagation(){}};
handlers.pointerdown(down);
handlers.pointermove({...down,clientX:53});
handlers.lostpointercapture();handlers.click(click);
assert.equal(fired,0);assert(!suppressed);
handlers.pointerdown(down);
handlers.pointermove({...down,clientY:125,pointerId:9});
assert.equal(fired,0);
handlers.pointermove({...down,clientY:125});
handlers.pointermove({...down,clientY:200});
handlers.lostpointercapture();handlers.click(click);
assert.equal(fired,1);assert(suppressed);
console.log('PASS Peek visible cells, bounded transcript, live and completed output, progress, ports and drag gestures');
