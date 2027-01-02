'use strict';
function el(tag,cls='',text){
 const node=document.createElement(tag);node.className=cls;
 if(text!=null)node.textContent=text;return node;
}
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
