'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context={URL};
vm.runInNewContext(fs.readFileSync('ui/links.js','utf8'),context);

function link(line,token,target){
 const found=context.outputLinks(line).find(l=>l.token===token);
 assert.ok(found,line);
 assert.equal(line.slice(found.at,found.end),token);
 for(const [key,value] of Object.entries(target))assert.equal(found[key],value,line)
}
link('❯ src/главная.swift:45:9: error: type mismatch','src/главная.swift:45:9',{text:'src/главная.swift',line:45,column:9});
link('  File "lib/my file.py", line 37, in run','"lib/my file.py", line 37',{text:'lib/my file.py',line:37});
link('src/app.ts(16, 5): error TS2345','src/app.ts(16, 5)',{text:'src/app.ts',line:16,column:5});
link('at run (/tmp/index.js:2:10)','/tmp/index.js:2:10',{text:'/tmp/index.js',line:2,column:10});
link('error in "my file.h":11:2','"my file.h":11:2',{text:'my file.h',line:11,column:2});
link('→ local\\ folder/test.go:18','local\\ folder/test.go:18',{text:'local folder/test.go',line:18});
link('Visit (https://example.org/a(b)?v=2).','https://example.org/a(b)?v=2',{url:'https://example.org/a(b)?v=2'});
link('localhost:8080/api?q=x','localhost:8080/api?q=x',{url:'http://localhost:8080/api?q=x'});
link('[::1]:4000/path','[::1]:4000/path',{url:'http://[::1]:4000/path'});
link('www.example.org/docs','www.example.org/docs',{url:'https://www.example.org/docs'});
assert.equal(context.outputLinks('localhost:70000 javascript:alert(1) ftp://evil.test').some(h=>h.url),false);
assert.equal(context.outputLinks('https://user:password@example.org').some(h=>h.url),false);
console.log('Verified URL and compiler diagnostic link ranges.');
