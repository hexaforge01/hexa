'use strict';
const $=id=>document.getElementById(id);
const root=document.documentElement, main=document.querySelector('main'), code=$('code');
const mobile=matchMedia('(max-width:720px)');
const shapes={
  code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  down:'m6 9 6 6 6-6',book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z',
  share:'M7.7 10.7 16.3 6M7.7 13.3l8.6 4.7M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M22 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  play:'M6 4.2Q6 3 7.3 3.7l13 7.6q1 .7 0 1.4l-13 7.6Q6 21 6 19.8Z',stop:'M5 5h14v14H5z',
  folder:'M3 18V6q0-2 2-2h5l2 3h7q2 0 2 2v2M3 19l3-8h16l-3 9H4z',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  more:'M4 12h.1M12 12h.1M20 12h.1',
  keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
  terminal:'m4 5 7 7-7 7m9-1h7',copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2M15 5V4q0-1-2-1H5q-2 0-2 2v9q0 2 2 2',
  trash:'M3 6h18M9 6V3h6v3M5 6l1.2 13q0 2 2 2h7.6q2 0 2-2L19 6M10 10v7m4-7v7',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  restore:'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
  check:'m5 12 4 4L19 6',done:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0m-14 0 3 3 5-6',
  close:'m6 6 12 12M6 18 18 6',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',new:'M5 3h9l5 5v13H5zM9 14h6m-3-3v6'
};
function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='more'?3.4:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[name]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function buttonTitle(el,title){el.title=title;el.setAttribute('aria-label',title);}
function read(key){try{return localStorage.getItem('hexa.1.'+key);}catch{return null;}}
function save(key,value){try{localStorage.setItem('hexa.1.'+key,value);return true;}catch{return false;}}
let timer;
function note(msg) {
  clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,2400);
}
function theme(light) {
  root.classList.toggle('light',light);
  $('theme').innerHTML=icon(light?'moon':'sun');
  buttonTitle($('theme'),light?'Dark theme':'Light theme');
  document.querySelector('meta[name=theme-color]').content=light?'#f1f3f6':'#101114';
  drawWave();
}
$('theme').onclick=()=>{const light=!root.classList.contains('light');save('theme',light?'light':'dark');theme(light);};
const keywords=new Set('set keep ask say define return end for in if else while repeat break continue add to remove from and or not show let const'.split(' '));
function highlight(source) {
  const parts=/^ +|#[^\n]*|\/\/[^\n]*|"(?:[^"\\\n]|\\.)*"?|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z_]\w*|[^\s]/gm;
  return source.replace(parts,(s,i)=>{
    let c;
    if (s[0]===' ') c='guide';
    else if (s.startsWith('#')||s.startsWith('//')) c='com';
    else if (s[0]==='"') c='str';
    else if (/^[.\d]/.test(s)||s==='true'||s==='false') c='num';
    else if (keywords.has(s)) c='kw';
    else if (/^\w/.test(s)) {
      if (/^[ \t]*\(/.test(source.slice(i+s.length,i+s.length+60))) c='fn';
      else return esc(s);
    } else c='punct';
    return '<span class="'+c+'">'+esc(s)+'</span>';
  });
}
let current='main', filename='main.hexa',errorLine=0,lines=0,activeLine=0,saveTimer;
let font=Number(read('font'))||16;
function changeFont(delta=0) {
  font=Math.max(14,Math.min(22,font+delta));
  root.style.setProperty('--font',font+'px');$('fontSize').value=font;
  if (delta) save('font',font);
  syncScroll();
}
function syncScroll() {
  const st=code.scrollTop;
  $('highlight').style.transform='translate('+-code.scrollLeft+'px,'+-st+'px)';
  $('gutter').style.transform='translateY('+-st+'px)';
  const style=getComputedStyle(code);
  $('row').style.top=(parseFloat(style.paddingTop)+(activeLine-1)*parseFloat(style.lineHeight)-st)+'px';
}
function cursor(force=false) {
  const position=code.selectionDirection==='backward'?code.selectionStart:code.selectionEnd;
  const before=code.value.slice(0,position), line=before.split('\n').length;
  const col=Array.from(before.slice(before.lastIndexOf('\n')+1)).length+1;
  $('position').textContent='Ln '+line+', Col '+col;
  if (activeLine!==line || force) {
    activeLine=line;
    $('gutter').innerHTML=Array.from({length:lines},(_,i)=>i+1===errorLine?'<b class="bad">'+(i+1)+'</b>':i+1===line?'<b>'+line+'</b>':i+1).join('\n');
  }
  syncScroll();
}
function paint() {
  const source=code.value;
  lines=source.split('\n').length;
  $('highlight').innerHTML=highlight(source)+'\n';
  $('gutter').parentElement.style.setProperty('--gutter',Math.max(mobile.matches?3:4.35,String(lines).length*.62+1.9)+'em');
  cursor(true);
}
function persist() {
  clearTimeout(saveTimer);
  const ok=save('draft.'+current,code.value);
  if (ok) {
    save('last',current);
    save('name.'+current,filename);
  }
  $('saved').innerHTML=ok?icon('check')+'Saved locally':'Unsaved';
}
function edited() {
  errorLine=0;
  paint();
  $('saved').textContent='Saving…';
  clearTimeout(saveTimer);saveTimer=setTimeout(persist,250);
}
code.addEventListener('input',edited);
code.addEventListener('scroll',syncScroll);
code.addEventListener('click',()=>cursor());
code.addEventListener('keyup',()=>cursor());
document.addEventListener('selectionchange',()=>{if(document.activeElement===code) cursor();});
window.addEventListener('pagehide',persist);
function insertText(text,start,end) {
  code.setSelectionRange(start,end);
  if (!document.execCommand('insertText',false,text)) {
    code.setRangeText(text,start,end,'end'); edited();
  }
}
code.onkeydown=e=>{
  if (e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
  const a=code.selectionStart,b=code.selectionEnd,text=code.value;
  const start=a===0?0:text.lastIndexOf('\n',a-1)+1;
  if (e.key==='Tab') {
    e.preventDefault();
    if (a===b && !e.shiftKey) {insertText(' '.repeat(4-(a-start)%4),a,b);return;}
    let finish=text.indexOf('\n',b-(b>a?1:0)); if (finish<0) finish=text.length;
    const old=text.slice(start,finish);
    const replacement=e.shiftKey?old.replace(/^( {1,4}|\t)/gm,''):old.replace(/^/gm,'    ');
    insertText(replacement,start,finish);
    if (a!==b) code.setSelectionRange(start,start+replacement.length);
    else code.setSelectionRange(Math.max(start,a+replacement.length-old.length),Math.max(start,a+replacement.length-old.length));
  } else if (e.key==='Enter') {
    e.preventDefault();
    const line=text.slice(start,a);
    let indent=line.match(/^[ \t]*/)[0];
    if (/^\s*(?:for|while|repeat|define|if|else)\b/.test(line)) indent+='    ';
    insertText('\n'+indent,a,b);
  }
};
function goTo(line) {
  if (main.classList.contains('full')) $('expand').click();
  const rows=code.value.split('\n');
  const a=rows.slice(0,line-1).reduce((n,s)=>n+s.length+1,0);
  code.focus();code.setSelectionRange(a,a+(rows[line-1]||'').length);
  code.scrollTop=Math.max(0,(line-2)*parseFloat(getComputedStyle(code).lineHeight));cursor(true);
}
// The editor never executes a program in the page's own JS context.
let worker=null, watchdog, remaining, started, lastSource, totalInput;
const result=$('result'), output=$('output'), scroller=$('scrollback');
function status(text,kind='') {
  $('status').className=kind;
  $('status').lastElementChild.textContent=text;
}
function fitConsole(scroll=true) {
  const height=output.offsetHeight+result.offsetHeight+($('inputForm').hidden?0:58);
  scroller.classList.toggle('filled',height>scroller.clientHeight*.56);
  if (scroll) scroller.scrollTop=scroller.scrollHeight;
}
function clearConsole() {
  result.className='';result.textContent='';output.textContent='';errorLine=0;
  if (!worker) status('Ready');
  fitConsole();cursor(true);
}
function endRun() {
  clearTimeout(watchdog);
  worker?.terminate();worker=null;
  $('inputForm').hidden=true;
  $('run').classList.remove('stop');
  $('run').querySelector('span').textContent='Run';
  $('run').querySelector('svg').outerHTML=icon('play');
  $('run').title='Run program (Ctrl + Enter)';
}
function fail(message,line) {
  endRun();status('Error','fail');
  result.className='error';result.textContent=message;
  if (line && code.value===lastSource) {
    errorLine=line;cursor(true);
    const link=document.createElement('button');
    link.textContent='Go to line '+line;
    link.onclick=()=>goTo(line);
    result.append(document.createElement('br'),link);
  }
  fitConsole();
}
function stop() {
  endRun();status('Stopped');
  result.textContent='Execution stopped.';fitConsole();
}
function send(payload) {
  started=performance.now();
  status('Running','busy');
  watchdog=setTimeout(()=>fail('Time limit reached. Check your loop conditions.'),Math.max(1,remaining));
  worker.postMessage(payload);
}
function run() {
  if (worker) {stop();return;}
  clearConsole();
  if (!code.value.trim()) {result.className='empty';result.textContent='Write some Hexa code to get started.';return;}
  lastSource=code.value;
  try {worker=new Worker('./worker.js');}
  catch {fail('Could not start the interpreter. Open the playground over HTTP or HTTPS.');return;}
  $('run').classList.add('stop');
  $('run').querySelector('span').textContent='Stop';
  $('run').querySelector('svg').outerHTML=icon('stop');
  $('run').title='Stop (Ctrl + Enter)';
  remaining=6000;totalInput=0;
  const active=worker;
  worker.onerror=e=>{if (worker===active) fail(e.message || 'The interpreter could not start. Try reloading.');};
  worker.onmessage=({data})=>{
    if (worker!==active) return;
    if (data.type==='output') output.append(document.createTextNode(data.text));
    if (data.type==='input') {
      remaining-=performance.now()-started;
      clearTimeout(watchdog);
      $('inputForm').hidden=false;$('input').value='';$('input').focus();
      status('Waiting for input','busy');
    }
    if (data.type==='error') return fail(data.message,data.line);
    if (data.type==='done') {
      endRun();status('Ready');
      result.innerHTML=icon('done')+'<span>Finished in '+(data.elapsed<0.1?'&lt;0.1':data.elapsed.toFixed(1))+' ms</span>';
    }
    fitConsole();
  };
  send({source:lastSource});
}
$('inputForm').onsubmit=e=>{
  e.preventDefault();
  if (!worker || $('inputForm').hidden) return;
  const input=$('input').value;
  if ((totalInput+=input.length+1)>150000) return fail('Input limit reached');
  const echo=document.createElement('span');
  echo.className='echo';echo.textContent=input+'\n';output.append(echo);
  $('inputForm').hidden=true;send({input});fitConsole();
};
$('run').onclick=run;
$('clear').onclick=clearConsole;
$('expand').onclick=()=>{
  const full=main.classList.toggle('full');
  $('expand').innerHTML=icon(full?'restore':'expand');
  buttonTitle($('expand'),full?'Restore split view':'Expand output');
};
function loadFile(key,name,source,auto=false) {
  endRun();
  if (main.classList.contains('full')) $('expand').click();
  current=key;filename=name;$('filename').textContent=name;
  code.value=source;code.setSelectionRange(0,0);code.scrollTop=0;code.scrollLeft=0;
  paint();clearConsole();persist();
  for (const el of $('exampleMenu').children) el.classList.toggle('selected',el.dataset.key===key);
  if (auto) run();
  else {result.className='empty';result.textContent='Press Run to see the output.';}
}
function savedDrafts() {
  const menu=$('exampleMenu');
  menu.querySelectorAll('.draft').forEach(el=>el.remove());
  for (const key of ['scratch','import','shared']) {
    const source=read('draft.'+key);
    if (source===null) continue;
    const el=document.createElement('button');
    const name=read('name.'+key)||'main.hexa';
    el.className='draft';
    el.dataset.key=key;
    el.classList.toggle('selected',current===key);
    el.innerHTML=icon('new')+'<span>'+esc(name)+'</span>';
    el.onclick=()=>{persist();loadFile(key,name,read('draft.'+key)??source);};
    menu.append(el);
  }
}
function openExample(ex) {
  const [key,,source]=ex;
  const draft=read('draft.'+key);
  loadFile(key,key+'.hexa',draft??source, key==='main' && (!draft || draft===source) && draft!=='');
}
const menus=[['examples','exampleMenu'],['options','optionsMenu']];
function closeMenus() {
  for (const [trigger,id] of menus) {$(id).hidden=true;$(trigger).setAttribute('aria-expanded','false');}
}
for (const [trigger,id] of menus) {
  $(trigger).onclick=()=>{
    const open=$(id).hidden;closeMenus();if (id==='exampleMenu') savedDrafts();$(id).hidden=!open;$(trigger).setAttribute('aria-expanded',String(open));
  };
}
document.addEventListener('click',e=>{
  if (!e.target.closest('.anchor') || e.target.closest('.menu button:not(.zoom button)')) closeMenus();
});
document.addEventListener('focusin',e=>{if (!e.target.closest('.anchor')) closeMenus();});
for (const ex of examples) {
  const el=document.createElement('button');
  el.innerHTML=icon('code')+esc(ex[1]);el.dataset.key=ex[0];
  el.onclick=()=>{persist();openExample(ex);};
  $('exampleMenu').append(el);
}
function modal(title,html) {
  $('dialogTitle').textContent=title;
  $('dialogBody').innerHTML=html;
  $('dialog').showModal();$('dialog').scrollTop=0;
}
$('close').onclick=()=>$('dialog').close();
$('dialog').onclick=e=>{
  const box=$('dialog').getBoundingClientRect();
  if (e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) $('dialog').close();
};
function confirmChange(message,label,action) {
  modal(label,'<p>'+esc(message)+'</p><div class="row"><button class="button" id="cancel">Cancel</button><button class="button primary" id="confirm">'+esc(label)+'</button></div>');
  $('cancel').onclick=()=>$('dialog').close();
  $('confirm').onclick=()=>{$('dialog').close();action();};
}
$('play').onclick=()=>{if(main.classList.contains('full')) $('expand').click();code.focus();};
$('docs').onclick=()=>{
  modal('Hexa documentation','<input type="search" id="search" placeholder="Search commands and examples" aria-label="Search documentation">'+
    guide.map(([title,body,sample],i)=>'<details '+(i===0?'open':'')+'><summary>'+esc(title)+'</summary><p>'+esc(body)+'</p>'+(sample?'<pre>'+highlight(sample)+'</pre>':'')+'</details>').join('')+
    '<p id="noDocs" hidden>No matching topics.</p>');
  $('search').oninput=()=>{
    const query=$('search').value.toLowerCase().trim();
    let matches=0;
    document.querySelectorAll('details').forEach((d,i)=>{
      d.hidden=!d.textContent.toLowerCase().includes(query);
      if (!d.hidden) matches++;
      d.open=query?!d.hidden:i===0;
    });
    $('noDocs').hidden=matches>0;
  };
  $('search').focus();
};
function shortcuts() {
  modal('Keyboard shortcuts',[['Run or stop','Ctrl / ⌘ + Enter'],['Download file','Ctrl / ⌘ + S'],['Open file','Ctrl / ⌘ + O'],['Indent','Tab'],['Unindent','Shift + Tab'],['Close or leave editor','Esc']].map(([name,key])=>'<p class="row"><span>'+name+'</span><kbd>'+key+'</kbd></p>').join(''));
}
$('keys').onclick=$('shortcuts').onclick=shortcuts;
$('smaller').onclick=()=>changeFont(-1);$('bigger').onclick=()=>changeFont(1);
$('reset').onclick=()=>{
  const ex=examples.find(e=>e[0]===current)??examples[0];
  confirmChange('Replace the draft for '+ex[1]+' with the original example?', 'Restore example',()=>loadFile(ex[0],ex[0]+'.hexa',ex[2],ex[0]==='main'));
};
$('blank').onclick=()=>{
  const fresh=()=>{persist();loadFile('scratch','untitled.hexa','');code.focus();};
  if (read('draft.scratch') || (current==='scratch' && code.value)) confirmChange('This replaces your unsaved scratch program. Download a copy first if you want to keep it.','New file',fresh);
  else fresh();
};
$('download').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([code.value],{type:'text/plain;charset=utf-8'}));
  a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$('open').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const file=$('file').files[0];$('file').value='';
  if (!file) return;
  if (file.size>600000) {note('This file is too large.');return;}
  try {
    const source=await file.text();
    if (source.length>150000) {note('Maximum length is 150,000 characters.');return;}
    const name=file.name.replace(/\.(txt|hexa)$/i,'')+'.hexa';
    const open=()=>{persist();loadFile('import',name,source);};
    if (read('draft.import') || current==='import') confirmChange('Opening this file replaces the previous imported draft.','Open file',open);
    else open();
  } catch {note('Unable to read this file.');}
};
async function copy(value,label) {
  if (!value) return note('Nothing to copy');
  try {await navigator.clipboard.writeText(value);note(label+' copied');return true;}
  catch {
    const el=document.createElement('textarea');el.value=value;
    $('dialog').open?$('dialogBody').append(el):document.body.append(el);
    el.select();
    if (document.execCommand('copy')) {note(label+' copied');el.remove();return true;}
    else {if (!$('dialog').open) modal('Copy '+label,'<p>Select the text and press Ctrl + C.</p>');$('dialogBody').append(el);el.select();}
  }
}
$('copyOut').onclick=()=>copy(output.textContent || (result.classList.contains('error')?result.textContent:''),'Output');
$('copyCode').onclick=()=>copy(code.value,'Code');
$('share').onclick=()=>{
  if (!code.value.trim()) return note('Write some code to share first.');
  const body=new TextEncoder().encode(code.value);
  if (body.length>24000) return note('For programs over 24 KB, share the downloaded file.');
  const url=location.href.split('#')[0]+'#code='+btoa(String.fromCharCode(...body)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  modal('Share your code','<p>Anyone with this link can read a copy of the current program. Leave out private information. The code only runs when they press Run.</p><input id="shareURL" readonly aria-label="Share link"><button id="copyLink" class="button primary">Copy link</button>');
  $('shareURL').value=url;$('shareURL').onclick=()=>$('shareURL').select();
  $('copyLink').onclick=async()=>{if(await copy(url,'Link')) $('copyLink').textContent='Copied';};
};
function loadShared() {
  if (!location.hash.startsWith('#code=')) return false;
  try {
    const raw=location.hash.slice(6);
    if (!raw || raw.length>32000) throw Error();
    const bytes=Uint8Array.from(atob(raw.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    loadFile('shared','shared.hexa',text);
    history.replaceState(null,'',location.href.split('#')[0]);
    return true;
  } catch {note('Invalid or incomplete share link');return false;}
}
window.addEventListener('hashchange',loadShared);
document.addEventListener('keydown',e=>{
  if ($('dialog').open) return;
  if (e.key==='Escape') {
    closeMenus();
    if (main.classList.contains('full')) $('expand').click();
    else if (document.activeElement===code) $('run').focus();
  }
  if (e.ctrlKey || e.metaKey) {
    const action={'Enter':'run','s':'download','o':'open'}[e.key];
    if (action) {e.preventDefault();if(!e.repeat) $(action).click();}
  }
});
// Procedural contour lines behind the terminal. They fade out as output fills the panel.
function drawWave() {
  const canvas=$('wave'), w=canvas.clientWidth, h=canvas.clientHeight;
  if (!w || !h) return;
  const dpr=Math.min(window.devicePixelRatio||1,2), ctx=canvas.getContext('2d');
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  ctx.scale(dpr,dpr);
  const light=root.classList.contains('light');
  const tone=light?'201,74,21':'255,109,44';
  const H=Math.min(h,w*.56), y0=h-H;
  const ridge=(x,t)=>{
    const dip=(x-math(0.74,0.46,t))/.245;
    const second=(x-math(.04,-.48,t))/.29;
    return y0+H*(.62+t*.66-.38*Math.exp(-dip*dip)-.20*Math.exp(-second*second)+.067*Math.sin(x*8+5*t)-.06*Math.cos(12*x-4*t));
  };
  function math(a,b,t){return a+(b-a)*t;}
  const glow=ctx.createRadialGradient(w*.75,h-.35*H,0,w*.75,h-.35*H,w*.55);
  glow.addColorStop(0,'rgba('+tone+',.075)');glow.addColorStop(1,'rgba('+tone+',0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
  let seed=17391;
  const random=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  for (let i=0;i<w*.46;i++) {
    const x=random(), y=random(), a=Math.max(0,1-2*Math.abs(y-.5));
    ctx.fillStyle='rgba('+tone+','+((random()*.62+.1)*a)+')';
    const r=random()*1.55+.4;ctx.fillRect(x*w,y0+y*H,r,r);
  }
  const rows=64;
  for (let z=0;z<rows;z++) {
    const t=z/rows;
    ctx.beginPath();
    for (let i=0;i<=240;i++) {
      const x=i/240, y=ridge(x,t);
      if (i===0) ctx.moveTo(0,y);else ctx.lineTo(x*w,y);
    }
    const alpha=(.12+.75*Math.exp(-Math.pow((t-.2)/.24,2)))*(light?.72:.9);
    const stroke=ctx.createLinearGradient(0,0,w,0);
    for (const [x,a] of [[0,.55],[.25,.89],[.43,.6],[.69,.98],[.83,1],[1,.66]]) {
      stroke.addColorStop(x,'rgba('+tone+','+(alpha*a)+')');
    }
    ctx.strokeStyle=stroke;ctx.lineWidth=.85;ctx.stroke();
  }
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,y0,0,h);
  fade.addColorStop(0,'#0000');fade.addColorStop(.21,'#000');fade.addColorStop(.65,'#000');fade.addColorStop(1,'#0001');
  ctx.fillStyle=fade;ctx.fillRect(0,0,w,h);
}
function setSize(n) {
  const split=Math.max(30,Math.min(75,n));
  root.style.setProperty('--split',split+'%');
  $('handle').setAttribute('aria-valuenow',Math.round(split));
  $('handle').setAttribute('aria-orientation',mobile.matches?'horizontal':'vertical');
}
function restoreSize(){setSize(Number(read('split.'+mobile.matches))||(mobile.matches?56:55));}
$('handle').onpointerdown=e=>{$('handle').setPointerCapture(e.pointerId);e.preventDefault();};
$('handle').onpointermove=e=>{
  if (!$('handle').hasPointerCapture(e.pointerId)) return;
  const b=main.getBoundingClientRect();
  setSize(100*(mobile.matches?(e.clientY-b.top-10)/(b.height-20):(e.clientX-b.left-20)/(b.width-40)));
};
$('handle').onlostpointercapture=()=>save('split.'+mobile.matches,$('handle').getAttribute('aria-valuenow'));
$('handle').onkeydown=e=>{
  if (!['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  setSize(+$('handle').getAttribute('aria-valuenow')+(['ArrowLeft','ArrowUp'].includes(e.key)?-3:3));
  save('split.'+mobile.matches,$('handle').getAttribute('aria-valuenow'));
};
mobile.addEventListener('change',()=>{restoreSize();paint();});
new ResizeObserver(()=>{drawWave();syncScroll();fitConsole(false);}).observe($('terminal'));
theme(read('theme')==='light');changeFont();restoreSize();
if (!loadShared()) {
  const last=read('last');
  const ex=examples.find(e=>e[0]===last);
  if (ex) openExample(ex);
  else if (last && read('draft.'+last)!==null) loadFile(last,read('name.'+last)||'main.hexa',read('draft.'+last));
  else openExample(examples[0]);
}
