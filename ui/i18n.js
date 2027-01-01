'use strict';

// Russian source strings and one English catalog shared with AppKit.
let english={};
function tr(source,...args){
 const message=document.documentElement.lang==='en' && Object.hasOwn(english,source)?english[source]:source;
 return args.length?message.replace(/\{(\d+)\}/g,(_,n)=>args[n]):message
}
// Capture only the original, static HTML before any terminal or user data is mounted.
const staticLabels=[];
for(const node of document.querySelectorAll('body *:not(script)')){
 for(const key of ['aria-label','placeholder','title']){
   const label=node.getAttribute(key);
   if(label)staticLabels.push(()=>node.setAttribute(key,tr(label)))
 }
 for(const child of node.childNodes){
   if(child.nodeType!==Node.TEXT_NODE||!child.data.trim())continue;
   const label=child.data;
   staticLabels.push(()=>child.data=tr(label))
 }
}
function setLanguage(language){
 model.prefs.language=language==='en'?'en':'ru';
 document.documentElement.lang=model.prefs.language;
 for(const update of staticLabels)update();
 for(const v of terminals.values()){
   labelZoom(v.t,v.node);
   v.node.querySelector('.phead button:last-child').title=tr('Закрыть панель');
   v.blocks.relabel()
 }
}
function spaceLabel(s){
 return s.id==='general'?tr('Общие'):s.name
}
