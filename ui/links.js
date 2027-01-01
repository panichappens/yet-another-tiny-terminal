'use strict';

// Pure recognition. Never resolve a URL or query the file system on hover.
// Offsets are UTF-16 indices, mapped back to xterm cells by linksAt().
function outputLinks(source){
 const hits=[];
 function add(at,token,target){
   if(!token.length||hits.some(h=>at<h.end&&at+token.length>h.at))return;
   hits.push({at,end:at+token.length,token,...target})
 }
 const urls=/(?:^|[\s([{=<'"])((?:https?:\/\/|www\.|(?:localhost|127\.0\.0\.1|\[::1\]):[1-9]\d{0,4}\b)[^\s<>"'\\]*)/giu;
 for(const m of source.matchAll(urls)){
   let token=m[1].replace(/[.,;:!?]+$/,'');
   for(const [open,close] of [['(',')'],['[',']'],['{','}']]){
     let excess=token.split(close).length-token.split(open).length;
     while(excess-- > 0 && token.endsWith(close))token=token.slice(0,-1)
   }
   const url=/^https?:/i.test(token)?token:(/^www\./i.test(token)?'https://':'http://')+token;
   try{
     const dest=new URL(url);
     if(dest.username||dest.password||!dest.hostname||url.length>4096)continue;
     add(m.index+m[0].indexOf(m[1]),token,{url})
   }catch{}
 }
 for(const m of source.matchAll(/\bFile\s+("([^"\n]+)"|'([^'\n]+)'),\s+line\s+([1-9]\d{0,7})\b/g)){
   const text=m[2]||m[3];
   if(text.startsWith('<')||text.includes('://'))continue;
   const start=m[0].indexOf(m[1]);
   add(m.index+start,m[0].slice(start),{text,line:Number(m[4]),column:1})
 }
 const paths=/(?:^|[\s([{=])((?:"([^"\n]+)"|'([^'\n]+)'|((?:\\ |[^\s"'<>()[\]{};,:])+))(?:(?::([1-9]\d{0,7})(?::([1-9]\d{0,5}))?)|(?:\(([1-9]\d{0,7})(?:,\s*([1-9]\d{0,5}))?\)))?)/gu;
 for(const m of source.matchAll(paths)){
   const token=m[1].replace(/[.,]+$/,'');
   const text=m[2]||m[3]||m[4].replace(/[.,]+$/,'').replaceAll('\\ ',' ');
   const line=Number(m[5]||m[7]||0),column=Number(m[6]||m[8]||1);
   if(!text||text.includes('://')||/^\/\//.test(text))continue;
   if(!/(?:\/|\.[\p{L}\d_+-]+$)/u.test(text)&&!line&&!/^(?:Makefile|Dockerfile|README|LICENSE)$/.test(text))continue;
   if(/^(?:localhost|127\.0\.0\.1)$/i.test(text)&&line)continue;
   add(m.index+m[0].indexOf(m[1]),token,{text,line,column})
 }
 return hits.sort((a,b)=>a.at-b.at)
}
