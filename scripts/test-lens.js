'use strict';
const assert=require('node:assert/strict');
const {parse,maxBytes}=require('../ui/lens-data');
function read(kind,cmd,output){
 const result=parse(cmd,output);
 assert.equal(result?.kind,kind,cmd+' · '+output.slice(0,40));
 for(const row of result.rows)assert(row.line>=0&&row.line<result.lines.length);
 return result
}
const doc=read('json','cat config.json','{\n "a.b": [null, {}, "💡"],\n "database":{"port":5432}, "id":9223372036854775807, "0":false, "__proto__":"<IMG>"\n}');
assert.equal(doc.rows.find(r=>r.path==='$.database.port').line,2);
assert.equal(doc.rows.find(r=>r.key==='id').copy,'9223372036854775807');
assert.equal(doc.rows.find(r=>r.path==='$["a.b"][2]').copy,'💡');
assert.equal(doc.rows.at(-1).copy,'<IMG>');
assert.equal(read('json','echo','[]').rows[0].copy,'[]');
assert.equal(read('json','echo','{}').rows[0].copy,'{}');
read('docker','docker images','IMAGE          ID          DISK USAGE   CONTENT SIZE   EXTRA\nredis:7        123456abc   137MB        44MB           U');
read('proto','grpcurl -format text localhost shop.Orders/Get','id: 42');
const csv=read('table','cat orders.csv','id,city,note\n12,"London, UK","he said ""hi"""\n14,Berlin,"a\nb"\n15,Paris,');
assert.deepEqual(csv.rows[0].cells,['12','London, UK','he said "hi"']);
assert.equal(csv.rows[1].cells[2],'a\nb');assert.equal(csv.rows[2].line,4);
assert.equal(read('table','cat x.tsv','name\tcount\ncache\t2').title,'TSV');
assert.equal(read('table','cat x.csv','1,2\n3,4').rows.length,2);
const compose=read('yaml','cat compose.yaml','services:\n  web:\n    image: nginx:1.27\n    ports:\n      - "8080:80"\n    debug: false\n  jobs:\n    - name: runner\n      id: 2');
assert.equal(compose.rows[4].path,'services.web.ports[0]');
assert.equal(compose.rows.at(-1).path,'services.jobs[0].id');
const http=read('http','curl -i localhost','HTTP/2 200 OK\r\nx-id: a:b\r\ncontent-type: application/json\r\n\r\n{"name":"Иван"}');
assert.equal(http.headers[0].value,'a:b');assert.equal(http.rows[0].line,4);
assert.equal(read('http','curl -i','HTTP/1.1 404 Not Found\nDate: today\n\nMissing').rows[0].value,'Missing');
const events=read('logs','tail out','{"level":"warn","message":"one"}\n{"lvl":"info","msg":"two"}');
assert.equal(events.rows[1].level,'INFO');assert.equal(events.rows[0].message,'one');
const docker=read('docker','docker ps -a','CONTAINER ID   IMAGE       COMMAND      STATUS                 PORTS                 NAMES\nab1234567890   nginx:1.2   "nginx"      Up 3 hours             0.0.0.0:80->80/tcp    web\ncd1234567890   node:22     "node app"   Exited (1) 3 min ago                         worker');
assert.equal(docker.rows[1].cells[0],'worker');assert.equal(docker.rows[0].cells[2],'0.0.0.0:80->80/tcp');
assert.equal(read('docker','docker images','REPOSITORY   TAG     IMAGE ID       CREATED        SIZE\nredis        7       123abcd        2 days ago     129MB').rows[0].cells[1],'7');
const diff=read('diff','git diff','diff --git a/a b/a\nindex abc..def 100644\n--- a/a\n+++ b/a\n@@ -8,2 +8,3 @@\n ok\n-before\n+after\n+new');
assert.equal(diff.added,2);assert.equal(diff.removed,1);assert.equal(diff.rows.at(-1).b,10);
assert.equal(read('commits','git log --graph --oneline','* f123abc fix\n* e123abc init').rows[0].hash,'f123abc');
assert.equal(read('commits','git log','commit 1234567890abcdef\nAuthor: Someone\nDate: today\n\n    add tests').rows[0].subject,'add tests');
const proto=read('proto','cat orders.proto','syntax = "proto3";\npackage shop;\nservice Orders {rpc Get (Request) returns (Order);}\nmessage Order {repeated Item items = 1; oneof data {string email=2; int64 id=3;}}\nmessage Item {string sku=1;}\nenum Status {UNKNOWN = 0;}');
const rpc=proto.rows.find(r=>r.type==='rpc');
assert.equal(proto.rows[rpc.links[1]].key,'Order');assert.equal(rpc.links[0],undefined);
assert.equal(proto.rows.find(r=>r.key==='items').value,'repeated Item');
assert.equal(proto.rows.find(r=>r.key==='id').number,'3');
const pb=read('proto','cat msg.textproto','id: 42\nitems {sku: "item1"}\nitems {sku: "item2"}');
assert.equal(pb.rows.at(-1).path,'items[1].sku');
read('proto','grpcurl localhost describe shop.Orders','shop.Orders is a service:\nservice Orders { rpc Get ( .shop.Request ) returns ( .shop.Order ); }');
for(const [cmd,s] of [['ls','abc'],['pwd','/Users/me'],['echo','{not json}'],['echo','{"a":1,"a":2}'],['cat a.jsonl','{"x":1}\n...'],['cat a.csv','a,b\n1,2,3'],['cat a.csv','a,b\n1,"oops'],['cat a.yaml','a: !include foo'],['cat a.yaml','a:\n  b:'],['cat a.proto','message A {'],['git diff','--- a/x\n+++ b/x\n@@ -2 +2 @@\n-no'],['echo','x'.repeat(maxBytes+1)],['echo','['.repeat(50)+']'.repeat(50)]]){
 assert.equal(parse(cmd,s),null,cmd)
}
console.log('PASS Lens formats, source lines, precision, limits and fallback');
