'use strict';

// Parse only a bounded, complete, plain-text command result. Row offsets always
// refer to logical source lines, never to the sorted or filtered view.
const lensData=(()=>{
 const maxBytes=128*1024,maxLines=1000,maxItems=2000;
 function check(ok){if(!ok)throw new Error('Unsupported Lens input')}
 function tree(){
   const rows=[],parents=[];
   function add(depth,key,value,type,line,path,group=false){
     check(depth<=32&&depth<=parents.length&&rows.length<maxItems);
     parents.length=depth;
     const parent=parents.at(-1),id=rows.length;
     const row={key,value,type,line,path,depth,id,group,parent:parent?.id,end:id};
     for(const p of parents)p.end=id;
     rows.push(row);if(group)parents.push(row);
     return row
   }
   return {rows,add}
 }
 function child(path,key){
   return /^[a-zA-Z_$][\w$]*$/.test(key)?(path?path+'.':'')+key:path+'['+JSON.stringify(key)+']'
 }
 // JSON.parse validates syntax. Keep each original token so 64-bit IDs, decimal
 // precision and the order of numeric object keys survive viewing and copying.
 function json(text,line=0){
   check(/^\s*[\[{]/.test(text));
   JSON.parse(text);
   const t=tree(),tokens=/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g;
   let last=0;
   function take(){
     const m=tokens.exec(text);check(m);
     for(;last<m.index;last++)if(text[last]==='\n')line++;
     last=tokens.lastIndex;
     return {s:m[0],line,pos:m.index}
   }
   function walk(open,depth,path,parent){
     check(depth<=32);
     const array=open.s==='[',end=array?']':'}',keys=new Set();
     let token=take(),i=0;
     while(token.s!==end){
       const key=array?'['+i+']':JSON.parse(token.s);
       check(!keys.has(key));keys.add(key);
       const sub=array?path+key:child(path,key),start=token.line;
       if(!array){take();token=take()}
       const s=token.s,group=s==='{'||s==='[';
       const type=group?(s==='{'?'object':'array'):s[0]==='"'?'string':s==='null'?'null':/^(true|false)$/.test(s)?'boolean':'number';
       const row=t.add(depth,key,s,type,start,sub,group);
       if(group)walk(token,depth+1,sub,row);
       else row.copy=type==='string'?JSON.parse(s):s;
       token=take();if(token.s===',')token=take();
       i++
     }
     if(parent){
       parent.value=array?'[ '+i+' ]':'{ '+i+' }';
       parent.copy=text.slice(open.pos,token.pos+1)
     }
   }
   const root=take();
   walk(root,0,'$',null);
   if(!t.rows.length){
     const value=root.s==='['?'[]':'{}';
     const row=t.add(0,'$',value,root.s==='['?'array':'object',root.line,'$');
     row.copy=value
   }
   return t.rows
 }
 // Indentation-based YAML mappings and sequences. Do not resolve tags,
 // aliases, includes, multi-document streams or block scalar expressions.
 function yaml(lines){
   const t=tree(),stack=[{indent:-1,path:'',count:0,depth:0,keys:new Set()}];
   for(let line=0;line<lines.length;line++){
     const raw=lines[line];if(!raw.trim()||/^\s*#/.test(raw))continue;
     if(!t.rows.length&&raw.trim()==='---')continue;
     check(!raw.includes('\t'));
     const indent=raw.length-raw.trimStart().length;
     let value=raw.trim();
     while(stack.at(-1).indent>=indent)stack.pop();
     let frame=stack.at(-1);
     function add(key,content,offset,seq){
       const path=seq?frame.path+key:child(frame.path,key);
       check(frame.level===undefined||frame.level===offset);
       check(frame.sequence===undefined||frame.sequence===seq);
       frame.sequence=seq;frame.level=offset;
       check(!frame.keys.has(key));frame.keys.add(key);
       frame.count++;
       let quote='',comment=content.length;
       for(let i=0;i<content.length;i++){
         const c=content[i];
         if(quote){if(quote==='"'&&c==='\\')i++;else if(c===quote)quote=''}
         else if((c==='"'||c==="'")&&i===0)quote=c;
         else if(c==='#'&&(!i||/\s/.test(content[i-1]))){comment=i;break}
       }
       content=content.slice(0,comment).trim();
       check(!quote&&!/^[|>!&*%]|^<<$/.test(content));
       const group=!content;
       const type=group?'object':/^(true|false)$/.test(content)?'boolean':/^-?\d+(\.\d+)?$/.test(content)?'number':'string';
       const r=t.add(frame.depth,key,content,type,line,path,group);
       if(seq&&frame.row)frame.row.type='array';
       if(group){
         frame={indent:offset,path,count:0,depth:frame.depth+1,row:r,keys:new Set()};
         stack.push(frame)
       }else{
         if(content[0]==='['||content[0]==='{')check(content.endsWith(content[0]==='['?']':'}'));
         r.copy=content
       }
     }
     const seq=/^-(?:\s+|$)/.exec(value);
     if(seq)value=value.slice(seq[0].length);
     const field=/^([\w.-]+):(?:\s+(.*)|$)/.exec(value);
     if(seq)add('['+frame.count+']',field?'':value,indent,true);
     if(field)add(field[1],field[2]||'',indent+(seq?.[0].length||0),false);
     else check(seq)
   }
   for(const r of t.rows)if(r.group){
     const n=t.rows[r.end].line;
     check(r.end!==r.id);
     r.value=r.type==='array'?'[…]':'{…}';r.copy=lines.slice(r.line,n+1).join('\n')
   }
   check(t.rows.length);return t.rows
 }
 function delimited(lines,sep){
   const rows=[];let cells=[],field='',quoted=false,closed=false,start=0,size=0;
   for(let n=0;n<lines.length;n++){
     const s=lines[n];
     for(let j=0;j<s.length;j++){
       const c=s[j];
       if(quoted){
         if(c==='"'&&s[j+1]==='"'){field+='"';j++}
         else if(c==='"'){quoted=false;closed=true}
         else field+=c
       }else if(c===sep){cells.push(field);field='';closed=false}
       else if(c==='"'){check(!field&&!closed);quoted=true}
       else{check(!closed);field+=c}
     }
     if(quoted){field+='\n';continue}
     cells.push(field);size+=cells.length;
     check(cells.length>=2&&cells.length<=40&&size<=6000);
     if(rows.length)check(cells.length===rows[0].cells.length);
     rows.push({cells,line:start,copy:lines.slice(start,n+1).join('\n')});
     start=n+1;cells=[];field='';closed=false
   }
   check(!quoted&&rows.length>=2);
   const header=rows[0].cells;
   const named=header.every(x=>/^[\p{L}_][\p{L}\d_. -]*$/u.test(x))&&new Set(header).size===header.length;
   return {columns:named?rows.shift().cells:header.map((_,i)=>String(i+1)),rows}
 }
 function docker(lines){
   const keys=[...lines[0].matchAll(/\S+(?: \S+)*/g)];
   const titles=keys.map(x=>x[0]),container=titles.includes('CONTAINER ID');
   const compact=titles[0]==='IMAGE'&&titles.includes('ID')&&titles.includes('DISK USAGE');
   check(titles.length>=3&&titles.length<=12&&new Set(titles).size===titles.length&&
     (container?['NAMES','IMAGE','STATUS']:compact?['IMAGE','ID']:['REPOSITORY','TAG','IMAGE ID']).every(k=>titles.includes(k)));
   const order=(container?['NAMES','IMAGE','PORTS','STATUS','CONTAINER ID','COMMAND','CREATED']:compact?titles:['REPOSITORY','TAG','IMAGE ID','CREATED','SIZE'])
     .filter(k=>titles.includes(k));
   for(const title of titles)if(!order.includes(title))order.push(title);
   const rows=lines.slice(1).map((text,index)=>{
     const values=keys.map((k,i)=>{
       check(!k.index||text.length<=k.index||/\s/.test(text[k.index-1]));
       return text.slice(k.index,keys[i+1]?.index).trim()
     });
     const cells=order.map(k=>values[titles.indexOf(k)]);
     check(cells[0]&&cells[1]);
     return {cells,line:index+1,copy:text}
   });
   check(rows.length);
   return {kind:'docker',container,columns:order,rows}
 }
 function diff(lines){
   const rows=[];let file='',added=0,removed=0;
   for(let i=0;i<lines.length;){
     const s=lines[i];
     if(s.startsWith('diff --git ')){file='';i++;continue}
     if(s.startsWith('--- ')&&lines[i+1]?.startsWith('+++ ')){
       file=(lines[i+1]==='+++ /dev/null'?s:lines[i+1]).slice(4).replace(/^[ab]\//,'');
       rows.push({line:i,type:'file',file});i+=2;continue
     }
     if(/^(?:index |new file mode |deleted file mode |old mode |new mode |\\ No newline)/.test(s)){i++;continue}
     const m=/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(s);
     check(file&&m);
     let a=+m[1],b=+m[3],left=+(m[2]??1),right=+(m[4]??1);
     rows.push({line:i++,type:'hunk',file});
     while(left||right){
       const text=lines[i];check(text!==undefined);
       if(text.startsWith('\\ No newline')){i++;continue}
       const sign=text[0]||' ';check(' +-'.includes(sign));
       const row={line:i++,file,type:sign==='+'?'plus':sign==='-'?'minus':'context'};
       if(sign!=='+'){left--;row.a=a++}else added++;
       if(sign!=='-'){right--;row.b=b++}else removed++;
       check(left>=0&&right>=0);rows.push(row)
     }
   }
   check(added+removed);return {kind:'diff',added,removed,rows}
 }
 function commits(lines){
   const rows=[];let current;
   lines.forEach((s,line)=>{
     const match=/^([|\\/* ._-]*?)(?:commit )?([0-9a-f]{7,64})(?: (.*))?$/.exec(s);
     if(match){
       current={line,graph:match[1],hash:match[2],subject:match[3]||'',author:'',copy:s};
       rows.push(current)
     }else if(/^[|\\/* ._-]+$/.test(s)&&s.trim()){
       rows.push({line,graph:s,copy:s})
     }else{
       check(current);current.copy+='\n'+s;
       const clean=s.replace(/^[| ]*/,'');
       if(clean.startsWith('Author:'))current.author=clean.slice(7).trim();
       else if(!current.subject&&clean&&!/^(Date:|Merge:)/.test(clean))current.subject=clean
     }
   });
   check(rows.some(r=>r.hash));return {kind:'commits',rows}
 }
 function http(lines){
   const m=/^HTTP\/[\d.]+ +(\d{3})(?: +(.*))?$/.exec(lines[0]);
   check(m);const i=lines.indexOf('');
   const headers=lines.slice(1,i<0?undefined:i).map((s,n)=>{
     const at=s.indexOf(':');check(at>0);
     return {key:s.slice(0,at),value:s.slice(at+1).trim(),line:n+1}
   });
   const body=i<0?'':lines.slice(i+1).join('\n');
   let rows;
   if(/^\s*[\[{]/.test(body))rows=json(body,i+1);
   else rows=body?lines.slice(i+1).map((value,n)=>({line:n+i+1,key:'',value})): [];
   check(headers.length||rows.length);
   return {kind:'http',status:lines[0].slice(lines[0].indexOf(' ')+1),rows,headers}
 }
 function logs(lines){
   const rows=lines.map((s,line)=>{
     const obj=JSON.parse(s);check(obj&&typeof obj==='object'&&!Array.isArray(obj));
     const value=(...keys)=>String(keys.map(k=>Object.hasOwn(obj,k)?obj[k]:null).find(x=>['number','string'].includes(typeof x))??'');
     return {line,time:value('time','ts','timestamp','@timestamp'),level:value('level','severity','lvl').toUpperCase(),
       service:value('service','logger','name'),message:value('message','msg','event')||s}
   });
   return {kind:'logs',rows}
 }

 function protobuf(lines,schema){
   const text=lines.join('\n'),t=tree(),defs=new Map(),tokens=[];
   const scan=/\s+|\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[.\w+-]+|[^\s]/g;
   let line=0,index=0,pkg='';
   for(const m of text.matchAll(scan)){
     const s=m[0];check(tokens.length<12000);
     if(!/^(?:\s|\/\/|#|\/\*)/.test(s))tokens.push({s,line,pos:m.index});
     line+=s.split('\n').length-1
   }
   const at=()=>tokens[index]?.s;
   function take(expected){
     const x=tokens[index++];check(x&&(!expected||x.s===expected));return x.s
   }
   function eat(s){if(at()!==s)return false;take();return true}
   function name(){const s=take();check(/^\.?[A-Za-z_][\w.]*$/.test(s));return s}
   function skip(open,close){
     take(open);let depth=1;
     while(depth){const s=take();if(s===open)depth++;if(s===close)depth--}
   }
   function finish(row,start){
     const end=tokens[index-1];
     row.copy=text.slice(start.pos,end.pos+end.s.length)
   }
   function declarations(depth,path,ctx){
     check(depth<=32);
     while(at()&&at()!=='}'){
       if(eat(';'))continue;
       const start=tokens[index],first=take();
       if(['syntax','option','edition','import','reserved','extensions'].includes(first)){
         while(!eat(';'))take();continue
       }
       if(first==='package'){pkg=path=name();take(';');continue}
       if(['message','enum','service','oneof'].includes(first)){
         const key=name(),sub=path?path+'.'+key:key;
         const r=t.add(depth,key,'',first,start.line,sub,true);
         if(first!=='oneof'){defs.set(sub,r.id);if(!defs.has(key))defs.set(key,r.id)}
         take('{');declarations(depth+1,sub,first);take('}');finish(r,start);continue
       }
       check(depth>0);
       if(first==='rpc'){
         const key=name(),types=[];
         for(let i=0;i<2;i++){
           if(i)take('returns');
           take('(');const stream=eat('stream');types.push({type:name(),stream});take(')')
         }
         if(at()==='{')skip('{','}');else take(';');
         const r=t.add(depth,key,types.map(x=>(x.stream?'stream ':'')+x.type).join(' → '),'rpc',start.line,path+'.'+key);
         r.refs=types.map(x=>x.type);finish(r,start);continue
       }
       const mod=['optional','required','repeated'].includes(first)?first:'';
       let type=mod?name():first;
       if(type==='map'){take('<');const k=name();take(',');type='map<'+k+', '+name()+'>';take('>')}
       const key=ctx==='enum'?first:name();
       take('=');const number=take();check(/^-?\d+$/.test(number));
       if(at()==='[')skip('[',']');take(';');
       const r=t.add(depth,key,ctx==='enum'?'':(mod?mod+' ':'')+type,'field',start.line,path+'.'+key);
       r.number=number;r.refs=ctx==='enum'?[]:[type];finish(r,start)
     }
   }
   function message(depth,path,end){
     check(depth<=32);
     const seen=new Map();
     while(at()&&at()!==end){
       const start=tokens[index],key=name(),base=child(path,key);
       const n=seen.get(key)||0;seen.set(key,n+1);
       const sub=base+(n?'['+n+']':''),colon=eat(':');
       const group=at()==='{'||at()==='<';
       check(group||colon);
       const r=t.add(depth,key,'','field',start.line,sub,group);
       if(group){
         const close=take()==='{'?'}':'>';
         message(depth+1,sub,close);take(close);r.value='{…}'
       }else{
         if(at()==='[')skip('[',']');else{check(!['}', '>',',',';'].includes(at()));take()}
         const last=tokens[index-1];
         r.value=text.slice(start.pos,last.pos+last.s.length).slice(key.length).replace(/^\s*:\s*/,'')
       }
       finish(r,start);if(!group)r.copy=r.value;
       eat(',');eat(';')
     }
   }
   if(schema){
     if(/^.+ is a (service|message|method|enum):$/.test(lines[0]))while(tokens[index]?.line===0)index++;
     declarations(0,'','');
     for(const r of t.rows)if(r.refs)r.links=r.refs.map(type=>defs.get(type.replace(/^\./,'')))
   }else message(0,'','');
   check(t.rows.length&&index===tokens.length);return {kind:'proto',schema,rows:t.rows,pkg}
 }
 function parse(command,source){
   try{
     if(!source||source.length>maxBytes||source.includes('\0'))return null;
     const text=source.replace(/\r\n/g,'\n').replace(/\n+$/,'');
     if(!text.trim())return null;
     const lines=text.split('\n'),cmd=command.slice(-4096).trim();
     if(lines.length>maxLines||lines.some(s=>s.length>32768))return null;
     let data;
     if(/^HTTP\/\d/.test(text))data=http(lines);
     else if(/^(CONTAINER ID|REPOSITORY|IMAGE)\s{2,}/.test(text))data=docker(lines);
     else if(/^(diff --git |--- [^\n]+\n\+\+\+ )/.test(text))data=diff(lines);
     else if(/(?:^|\s)git\s+(?:[\w./=-]+\s+)*log(?:\s|$)/.test(cmd))data=commits(lines);
     else if(/\.(pbtxt|textproto|prototxt)\b|\bprotoc\b.*--decode=|\bgrpcurl\b.*-format[ =]text\b/.test(cmd))data=protobuf(lines,false);
     else if(/\.proto\b|\bgrpcurl\b.*\bdescribe\b/.test(cmd)||/^\s*(?:syntax\s*=\s*["']proto[23]|(?:message|service|enum)\s+\w+\s*\{)/.test(text))data=protobuf(lines,true);
     else if(/\.(jsonl|ndjson)\b/.test(cmd)||lines.length>1&&lines.every(s=>/^\s*\{.*\}\s*$/.test(s)))data=logs(lines);
     else if(/^\s*[\[{]/.test(text))data={kind:'json',rows:json(text)};
     else if(/\.ya?ml\b|\s-o\s+yaml\b/.test(cmd)||/^---\s*\n/.test(text))data={kind:'yaml',rows:yaml(lines)};
     else if(lines.length>1&&(/\.(csv|tsv)\b|\s--csv\b/.test(cmd)||lines[0].includes('\t')||/^[\w.-]+(?:,[\w.-]+){2,}$/.test(lines[0]))){
       const sep=lines[0].includes('\t')?'\t':',';
       data={kind:'table',title:sep==='\t'?'TSV':'CSV',...delimited(lines,sep)}
     }
     return data?{...data,lines}:null
   }catch{return null}
 }
 return {parse,maxBytes,maxLines}
})();
if(typeof module!=='undefined')module.exports=lensData;
