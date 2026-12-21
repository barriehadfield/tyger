
(function(){
 var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
 // column toggle
 var seg=document.querySelectorAll('.seg button');
 function setView(v){document.body.classList.remove('only-iw','only-kai');if(v!=='both')document.body.classList.add('only-'+v);
  seg.forEach(function(b){b.classList.toggle('on',b.dataset.v===v)});store.set('aikido-view',v)}
 seg.forEach(function(b){b.onclick=function(){setView(b.dataset.v)}});
 setView(store.get('aikido-view')||'both');
 // checkboxes. Plain items keep their own tick. Items about techniques (data-techs) share one tick per technique,
 // 'happy with it': ticking sets all their techniques, and they show ticked when all are. A tick mark (.tk.done)
 // then shows on that technique everywhere: nav, chips, headings, grade rows, attack rows.
 var TK='aikido-chk-tech-',T=function(el){return el.dataset.techs.split(' ')},on=function(k){return store.get(TK+k)==='1'};
 function paint(){document.querySelectorAll('input[data-techs]').forEach(function(c){c.checked=T(c).every(on)});
  document.querySelectorAll('input[data-key]').forEach(function(c){c.checked=store.get('aikido-chk-'+c.dataset.key)==='1'});
  document.querySelectorAll('.tk[data-techs]').forEach(function(e){e.classList.toggle('done',T(e).every(on))});
  var d=document.querySelectorAll('h3.tk.done').length,t=document.querySelectorAll('h3.tk').length;
  document.querySelectorAll('.tally').forEach(function(e){e.textContent=d+' of '+t})}
 // every tick change goes through tick(): saved here, timestamped, and sent to the sync service when signed in
 var TS='aikido-sync-ts',SES='aikido-sync-session';
 function jget(k){try{return JSON.parse(store.get(k)||'null')}catch(e){return null}}
 function tick(k,v){store.set(k,v);var ts=jget(TS)||{};ts[k]=Date.now();store.set(TS,JSON.stringify(ts));if(sync)sync.later()}
 document.querySelectorAll('input[data-techs]').forEach(function(c){
  // carry over a tick saved before the item was linked to its techniques
  if(c.dataset.old&&store.get('aikido-chk-'+c.dataset.old)==='1'){T(c).forEach(function(k){if(store.get(TK+k)===null)tick(TK+k,'1')});tick('aikido-chk-'+c.dataset.old,'0')}
  c.onchange=function(){var v=c.checked?'1':'0';T(c).forEach(function(k){tick(TK+k,v)});paint()}});
 document.querySelectorAll('input[data-key]').forEach(function(c){c.onchange=function(){tick('aikido-chk-'+c.dataset.key,c.checked?'1':'0')}});
 // sync: optional sign-in (name + password) so ticks follow a person across devices. See tools/aikido/sync-worker.
 // Merge rule: for each tick the most recent change wins. Signed out, ticks stay on this device as before.
 var sync=(function(){
  var API=document.body.dataset.sync||'',timer=null,busy=false,again=false;
  // a test copy of the service only with ?localsync (see CLAUDE.md); the local preview otherwise uses the live service
  if(/[?&]localsync\b/.test(location.search)&&document.body.dataset.syncLocal)API=document.body.dataset.syncLocal;
  var btn=document.getElementById('acct'),box=document.getElementById('acctbox'),msg=document.getElementById('acctmsg');
  function ses(){return jget(SES)}
  function show(){var s=ses();btn.innerHTML='';var sp=document.createElement('span');sp.textContent=s?s.name:'Sign in';btn.appendChild(sp);btn.title=s?'Signed in as '+s.name:'Sign in to sync ticks';btn.classList.toggle('in',!!s);
   box.querySelector('.out').hidden=!!s;box.querySelector('.in').hidden=!s;if(s)box.querySelector('.who').textContent=s.name}
  function say(t,bad){msg.textContent=t||'';msg.classList.toggle('bad',!!bad)}
  function call(method,path,body){var s=ses(),h={'Content-Type':'application/json'};if(s)h.Authorization='Bearer '+s.token;
   return fetch(API+path,{method:method,headers:h,body:body?JSON.stringify(body):undefined}).then(function(r){
    return r.json().catch(function(){return{}}).then(function(j){if(!r.ok){var e=new Error(j.error||('Error '+r.status));e.status=r.status;throw e}return j})})}
  function local(){var ts=jget(TS)||{},out={};
   try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^aikido-chk-/.test(k)){var v=store.get(k);if(v==='0'||v==='1')out[k]=[v,ts[k]||1]}}}catch(e){}return out}
  function now(quiet){if(!API||!ses())return Promise.resolve();if(busy){again=true;return Promise.resolve()}busy=true;
   return call('PUT','/ticks',{ticks:local()}).then(function(j){var ts=jget(TS)||{},mine=local(),changed=false;
     Object.keys(j.ticks||{}).forEach(function(k){var v=j.ticks[k];if(!mine[k]||v[1]>mine[k][1]){store.set(k,v[0]);ts[k]=v[1];changed=true}});
     store.set(TS,JSON.stringify(ts));if(changed)paint();if(!quiet||/^(Saved|Synced)/.test(msg.textContent)||!msg.textContent)say('Saved '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}))})
    .catch(function(e){if(e.status===401){store.set(SES,'');show();say('Signed out on this device. Sign in again to sync.',true)}else say('Could not sync just now; ticks are kept here and will sync later.',true)})
    .then(function(){busy=false;if(again){again=false;now()}})}
  function later(){if(!API||!ses())return;clearTimeout(timer);timer=setTimeout(function(){now(true)},300)}
  if(!btn)return{later:function(){}};
  if(!API){btn.hidden=true;return{later:function(){}}}
  btn.onclick=function(){box.style.top=(Math.max(btn.getBoundingClientRect().bottom,document.querySelector('.top').getBoundingClientRect().bottom)+6)+'px';box.hidden=!box.hidden;if(!box.hidden){say('');var n=box.querySelector('input[name=n]');if(!ses())n.focus()}};
  document.addEventListener('click',function(e){if(!box.hidden&&!box.contains(e.target)&&!btn.contains(e.target))box.hidden=true});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')box.hidden=true});
  box.querySelector('form').onsubmit=function(e){e.preventDefault();var f=e.target;say('Signing in…');
   call('POST','/login',{name:f.n.value,password:f.p.value}).then(function(j){store.set(SES,JSON.stringify({name:j.name,token:j.token}));f.p.value='';show();
     say(j.created?'New account made for '+j.name+'. Your ticks on this device are now saved to it.':'Signed in. Ticks merged with your other devices.');return now(true)})
    .catch(function(err){say(err.status?err.message:'Could not reach the sync service.',true)})};
  box.querySelector('.signout').onclick=function(){call('POST','/logout').catch(function(){});store.set(SES,'');show();say('Signed out. Ticks stay on this device.')};
  show();now(true);
  // pick up changes from other devices when the page opens and when you come back to the tab. No polling.
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')now(true)});
  return{later:later}})();
 paint();
 // mobile menu
 var nav=document.querySelector('nav.side');document.getElementById('menu').onclick=function(){nav.classList.toggle('open')};
 nav.addEventListener('click',function(e){if(e.target.closest('a'))nav.classList.remove('open')});  // also when the tap lands on a name or icon inside the link
 // typeahead over names
 var q=document.getElementById('q'),dd=document.getElementById('dd'),sel=-1,cur=[];
 NAMES.forEach(function(x){x.l=norm(x.n);x.le=norm(x.e||'')});
 function score(x,v){var i=x.l.indexOf(v);if(i===0)return 0;if(i>0&&/[\s\-\/(]/.test(x.l[i-1]))return 1;if(i>0)return 3;var j=x.le.indexOf(v);if(j===0||j>0&&/[\s\-\/(]/.test(x.le[j-1]))return 4;return -1}
 var kindRank={'Definition':0,'By attack':1,'Section':3};
 function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
 // full-text index, built from the page itself so it never drifts from the content
 function norm(t){return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[\u2019']/g,'').replace(/[-_\/\u2010-\u2014]/g,' ').replace(/\s+/g,' ').trim()}
 var UNITS=[],VIDS=[],fid=0;
 (function(){var sec='',sub='';
  document.querySelectorAll('main h2, main h3, main tbody tr, main li, main p, main .vid').forEach(function(el){
   var tg=el.tagName;
   function ht(){return el.textContent.replace(/^\s*#/,'').trim()}
   if(tg==='H2'){sec=ht();sub='';return}
   if(tg==='H3'){sub=ht();return}
   var where=sub?sec+' \u203a '+sub:sec;
   if(el.classList.contains('vid')){
    var a=el.querySelector('a'),lb=el.querySelector('.lbl'),sr=el.querySelector('.src');if(!a)return;
    var lab=sr?sr.textContent.replace(/[()]/g,'').trim():'',title=a.textContent.trim();
    var who=LAB_PEOPLE[lab]||'';Object.keys(TITLE_PEOPLE).forEach(function(k){var n=TITLE_PEOPLE[k];if(norm(title).indexOf(k)>=0&&who.indexOf(n)<0)who=n+(who?', '+who:'')});
    var row=el.closest('tr'),rn=row?(row.querySelector('td,th')||row).textContent.trim().split(/[.:\u25b8]/)[0].slice(0,60):'';
    if(!el.id)el.id='v'+(++fid);
    VIDS.push({el:el,title:title,tag:lb?lb.textContent.trim():'',lab:lab,who:who,where:rn||where,
     t:norm(title+' '+lab+' '+who+' '+(lb?lb.textContent:'')),kai:el.classList.contains('vid-kai'),iw:el.classList.contains('vid-iw')});return}
   if(el.closest('#dd,nav'))return;
   if(tg!=='TR'&&el.parentElement.closest('main tbody tr, main li'))return;
   if(tg==='P'&&el.closest('li'))return;
   var raw=el.textContent.replace(/\s+/g,' ').trim();if(raw.length<3)return;
   if(!el.id)el.id='f'+(++fid);
   var name=tg==='TR'?(el.querySelector('td,th')||el).textContent.trim().split(/[.:\u25b8]/)[0].slice(0,60):'';
   UNITS.push({el:el,raw:raw,t:norm(raw),where:where,name:name});
  });
  try{var h=location.hash.slice(1);if(/^[fv]\d+$/.test(h)){var el=document.getElementById(h);if(el)el.scrollIntoView({block:'start'})}}catch(_){}
 })();
 var CKEYS=Object.keys(CONCEPTS).map(function(k){return[norm(k),CONCEPTS[k].map(norm)]});
 // each query word becomes a set of alternatives: the word itself (weight 0) plus any idea it names (weight 1)
 function terms(v){var whole=null;CKEYS.forEach(function(c){if(c[0]===v||(v.length>3&&c[0].indexOf(v)===0&&c[0].indexOf(' ')<0))whole=c});
  if(whole)return[[[v,0]].concat(whole[1].map(function(x){return[x,1]}))];
  return v.split(' ').filter(Boolean).map(function(w){var alts=[[w,0]];
   CKEYS.forEach(function(c){if(c[0]===w||(w.length>3&&c[0].indexOf(w)===0))c[1].forEach(function(x){alts.push([x,1])})});return alts})}
 function hit(t,w){var i=t.indexOf(w);while(i>=0){if(i===0||!/[a-z0-9]/.test(t[i-1]))return 1;i=t.indexOf(w,i+1)}return 0}
 function match(t,ts){var sc=0;for(var k=0;k<ts.length;k++){var best=-1;
   for(var m=0;m<ts[k].length;m++){if(hit(t,ts[k][m][0])){var w=ts[k][m][1];if(best<0||w<best)best=w}}
   if(best<0)return -1;sc+=best}return sc}
 function snip(raw,ts){var n=norm(raw),pos=-1,len=0;
  ts.forEach(function(a){a.forEach(function(x){if(pos<0){var i=n.indexOf(x[0]);if(i>=0){pos=i;len=x[0].length}}})});
  // norm() keeps length except for removed quotes/accents; close enough for a snippet window
  var st=Math.max(0,pos-50),out=raw.slice(st,st+170);
  var e=esc(out);ts.forEach(function(a){a.forEach(function(x){if(x[0].length<3)return;
   var re=new RegExp('(^|[^a-z0-9])('+x[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'[\\s\\-]')+')','gi');e=e.replace(re,'$1<mark>$2</mark>')})});
  return(st>0?'\u2026':'')+e+(st+170<raw.length?'\u2026':'')}
 var VIEWHIDE=function(v){return document.body.classList.contains('only-iw')&&v.kai||document.body.classList.contains('only-kai')&&v.iw};
 function show(){var raw=q.value.trim(),v=norm(raw);if(!v){close();return}
  var names=NAMES.map(function(x){return[score(x,v),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]||(kindRank[a[1].k]||2)-(kindRank[b[1].k]||2)||a[1].n.length-b[1].n.length}).slice(0,8).map(function(p){return{type:'name',x:p[1]}});
  var ts=terms(v);
  var vids=VIDS.filter(function(x){return!VIEWHIDE(x)}).map(function(x){return[match(x.t,ts),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]}).map(function(p){return{type:'vid',x:p[1]}});
  var txt=UNITS.map(function(x){return[match(x.t,ts),x]}).filter(function(p){return p[0]>=0})
   .sort(function(a,b){return a[0]-b[0]||a[1].raw.length-b[1].raw.length}).map(function(p){return{type:'txt',x:p[1]}});
  // a person or channel search puts their videos first
  var personish=VIDS.some(function(x){return hit(norm(x.who+' '+x.lab),v)});
  var groups=[['Names',names,8],['On the page',txt,12],['Videos',vids,15]];
  if(personish)groups=[groups[2],groups[0],groups[1]];
  cur=[];var h=[];
  groups.forEach(function(g){if(!g[1].length)return;
   h.push('<li class="grp" aria-hidden="true">'+g[0]+(g[1].length>g[2]?' \u00b7 top '+g[2]+' of '+g[1].length:' \u00b7 '+g[1].length)+'</li>');
   g[1].slice(0,g[2]).forEach(function(r){var i=cur.length;cur.push(r);var x=r.x,li;
    if(r.type==='name')li='<span class="nm">'+esc(x.n)+'</span><span class="kd">'+esc(x.k)+'</span>'+(x.e?'<span class="ds">'+esc(x.e)+'</span>':'');
    else if(r.type==='vid')li='<span class="nm">'+esc(x.title)+'</span><span class="kd">'+esc(x.tag)+(x.lab?' \u00b7 '+esc(x.lab):'')+'</span><span class="ds">'+esc(x.where)+(x.who?' \u2014 '+esc(x.who.split(', ')[0]):'')+'</span>';
    else li='<span class="nm">'+esc(x.name||x.where.split(' \u203a ').pop())+'</span><span class="kd">'+esc(x.where.split(' \u203a ')[0].slice(0,28))+'</span><span class="ds wrap">'+snip(x.raw,ts)+'</span>';
    h.push('<li role="option" data-i="'+i+'">'+li+'</li>')})});
  sel=cur.length?0:-1;
  dd.innerHTML=cur.length?h.join(''):'<li class="none">Nothing matches \u201c'+esc(raw)+'\u201d</li>';
  mark();dd.hidden=false;q.setAttribute('aria-expanded','true')}
 function close(){dd.hidden=true;q.setAttribute('aria-expanded','false')}
 // in-page jumps go into browser history so Back returns to where you were.
 // pushState throws in the Claude artifact sandbox, so fall back to a plain scroll there.
 var canHist=true;try{history.scrollRestoration='manual';history.replaceState({y:window.scrollY},'')}catch(_){canHist=false}
 function flash(el){for(var d=el.closest&&el.closest('details');d;d=d.parentElement&&d.parentElement.closest('details'))d.open=true;el.scrollIntoView({block:'start'});el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}
 function jump(id){var el=document.getElementById(id);if(!el)return;
  if(canHist){try{history.replaceState({y:window.scrollY},'');history.pushState({id:id},'','#'+id)}catch(_){canHist=false}}
  flash(el)}
 window.addEventListener('popstate',function(e){var st=e.state||{};
  if(typeof st.y==='number'){window.scrollTo(0,st.y);return}
  var id=st.id||location.hash.slice(1),el=id&&document.getElementById(id);
  if(el)flash(el);else window.scrollTo(0,0)});
 function go(r){if(!r)return;close();q.value='';q.blur();
  var id=r.type==='name'?r.x.h.slice(1):r.x.el.id;jump(id)}
 function mark(){var on=null;dd.querySelectorAll('li[data-i]').forEach(function(li){var y=+li.dataset.i===sel;li.classList.toggle('on',y);if(y)on=li});
  // scroll only the dropdown, never the page
  if(on){var t=on.offsetTop,b=t+on.offsetHeight;if(t<dd.scrollTop)dd.scrollTop=t-6;else if(b>dd.scrollTop+dd.clientHeight)dd.scrollTop=b-dd.clientHeight+6}}
 q.addEventListener('input',show);q.addEventListener('focus',show);
 q.addEventListener('keydown',function(e){if(dd.hidden)return;
  if(e.key==='ArrowDown'){sel=Math.min(sel+1,cur.length-1);mark();e.preventDefault()}
  else if(e.key==='ArrowUp'){sel=Math.max(sel-1,0);mark();e.preventDefault()}
  else if(e.key==='Enter'){go(cur[sel]);e.preventDefault()}
  else if(e.key==='Escape'){close();q.blur()}});
 dd.addEventListener('mousedown',function(e){var li=e.target.closest('li[data-i]');if(li){e.preventDefault();go(cur[+li.dataset.i])}});
 document.addEventListener('click',function(e){if(!e.target.closest('.qw'))close()});
 document.addEventListener('keydown',function(e){if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}});
 // instant in-page jumps
 document.addEventListener('click',function(e){var a=e.target.closest('a[href^="#"]');if(!a||e.metaKey||e.ctrlKey)return;var id=a.getAttribute('href').slice(1);if(!document.getElementById(id))return;e.preventDefault();jump(id)});
 // external links always open in a new tab
 document.addEventListener('click',function(e){var a=e.target.closest('a[href]');if(!a||a.target==='_blank')return;var h=a.getAttribute('href');if(!/^https?:/i.test(h)||a.host===location.host)return;a.target='_blank';a.rel='noopener noreferrer'});
 // glossary popups: hover on desktop, tap on touch screens. The first tap shows the popup; a second tap follows the link.
 var tip=document.createElement('div');tip.id='tip';tip.setAttribute('role','tooltip');tip.hidden=true;document.body.appendChild(tip);
 var tipFor=null,tipT=0,touch=!!(window.matchMedia&&matchMedia('(hover: none)').matches);
 function showTip(el){clearTimeout(tipT);if(tipFor===el&&!tip.hidden)return;tipFor=el;tip.textContent='';
  var b=document.createElement('b');b.textContent=el.textContent;tip.appendChild(b);
  var p=document.createElement('span');p.textContent=el.dataset.d||'';tip.appendChild(p);
  var h=el.getAttribute('href');if(h){var a=document.createElement('a');a.href=h;a.className='x';a.textContent=(el.dataset.to||'Full definition').replace(/^in /,'In ')+' →';tip.appendChild(document.createElement('br'));tip.appendChild(a)}
  tip.hidden=false;var r=el.getBoundingClientRect(),w=tip.offsetWidth,ht=tip.offsetHeight;
  var x=Math.min(Math.max(8,r.left),innerWidth-w-8),y=r.bottom+6;if(y+ht>innerHeight-8)y=Math.max(8,r.top-ht-6);
  tip.style.left=x+'px';tip.style.top=y+'px'}
 function hideTip(){clearTimeout(tipT);tip.hidden=true;tipFor=null}
 function laterHide(){clearTimeout(tipT);tipT=setTimeout(hideTip,300)}
 if(!touch){
  document.addEventListener('mouseover',function(e){var t=e.target.closest('.term');if(t)showTip(t);else if(e.target.closest('#tip'))clearTimeout(tipT)});
  document.addEventListener('mouseout',function(e){if(e.target.closest('.term,#tip'))laterHide()})}
 document.addEventListener('click',function(e){var t=e.target.closest('.term');
  if(t&&(touch||!t.getAttribute('href'))&&tipFor!==t){e.preventDefault();e.stopPropagation();showTip(t);return}
  if(t&&!t.getAttribute('href')){hideTip();return}
  if(!e.target.closest('#tip')||e.target.closest('#tip a'))hideTip()},true);
 document.addEventListener('focusin',function(e){var t=e.target.closest&&e.target.closest('.term');if(t&&t.matches(':focus-visible'))showTip(t)});
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!tip.hidden)hideTip()});
 window.addEventListener('scroll',function(){if(!tip.hidden)hideTip()},{passive:true});
 // active nav item
 var links={};document.querySelectorAll('nav.side a').forEach(function(a){links[a.getAttribute('href').slice(1)]=a});
 var heads=[].slice.call(document.querySelectorAll('main h2[id], main section[id]'));
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var a=links[e.target.id];if(a){document.querySelectorAll('nav.side a.act').forEach(function(x){x.classList.remove('act')});a.classList.add('act')}}})},{rootMargin:'-60px 0px -70% 0px'});
 heads.forEach(function(h){io.observe(h)});
 document.getElementById('totop').onclick=function(){window.scrollTo(0,0)};
 // video dialog. A video link plays here instead of on YouTube, with every other video for the same technique
 // (from the Techniques section) or the same table row / section beside it, by style, so you can compare without closing.
 // Cmd/Ctrl/Shift-click still opens YouTube; videos whose owners block embedding (data-noembed) always do.
 (function(){
  var dlg=document.getElementById('vd');if(!dlg||!dlg.showModal)return;
  var NOEMBED=(document.body.dataset.noembed||'').split(' ');
  var q=function(s){return dlg.querySelector(s)},player=q('.vd-player'),ttl=q('.vd-title'),yt=q('.vd-yt'),tabs=q('.vd-tabs'),info=q('.vd-info'),list=q('.vd-list');
  var cur=null,ctxs=[];
  function vid(u){var m=/[?&]v=([\w-]{11})/.exec(u||'');return m&&m[1]}
  function start(u){var m=/[?&](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)s?(?:&|$)/.exec(u||'');return m?(+(m[1]||0))*3600+(+(m[2]||0))*60+(+m[3]):0}
  function item(s){var a=s.querySelector('a.yt'),l=s.querySelector('.lbl');
   return{u:s.dataset.u||a.href,t:a.textContent,lc:l?l.className:'lbl oth',lt:l?l.textContent:'',src:(s.querySelector('.src')||{}).textContent||'',dur:(s.querySelector('.dur')||{}).textContent||'',
    c:/vid-iw/.test(s.className)?'iw':/vid-kai/.test(s.className)?'kai':'oth'}}
  function techHead(el){var e=el.closest('.tw');while(e&&!(e.matches&&e.matches('h3.tk')))e=e.previousElementSibling;return e}
  // contexts: each technique the video is filed under, then its table row or section
  function contexts(s){var out=[],seen={},u=item(s).u,id=vid(u);
   function addTech(h){if(!h||seen[h.id])return;seen[h.id]=1;var tw=h.nextElementSibling;while(tw&&!tw.classList.contains('tw'))tw=tw.nextElementSibling;
    var names=h.cloneNode(true);names.querySelectorAll('.anchor').forEach(function(x){x.remove()});
    out.push({kind:'tech',key:h.dataset.techs,head:h,label:names.innerHTML,title:'All videos for '+names.textContent.trim(),vids:tw?[].slice.call(tw.querySelectorAll('.vid')):[]})}
   if(s.closest('#techniques'))addTech(techHead(s));
   document.querySelectorAll('#techniques .vid').forEach(function(v){if(vid(v.dataset.u)===id)addTech(techHead(v))});
   if(!s.closest('#techniques')){var tr=s.closest('tr'),vs=tr?[].slice.call(tr.querySelectorAll('.vid')):[],name;
    if(tr&&vs.length>1){var f=tr.querySelector('td strong,td b');name=(f?f.textContent:tr.cells[0].textContent).replace(/[:\u2713]/g,'').trim();
     var sec=sectionHead(tr);out.push({kind:'row',label:'This row',title:name+(sec?' \u00b7 '+sec.textContent.replace(/^#/,''):''),vids:vs})}
    else{var h=sectionHead(s);if(h){var all=[].slice.call(document.querySelectorAll('main .vid')),nx=nextHead(h);
     vs=all.filter(function(v){return (h.compareDocumentPosition(v)&4)&&(!nx||(nx.compareDocumentPosition(v)&2))&&!v.closest('#techniques')});
     out.push({kind:'sec',label:'This section',title:h.textContent.replace(/^#/,''),vids:vs})}}}
   return out}
  var HEADS=[].slice.call(document.querySelectorAll('main h2[id],main h3[id]'));
  function sectionHead(el){var h=null;HEADS.forEach(function(x){if(x.compareDocumentPosition(el)&4)h=x});return h}
  function nextHead(h){var i=HEADS.indexOf(h);return HEADS[i+1]||null}
  // our own controls under the player (seek bar, back 5s, play/pause, speed), through YouTube's iframe API.
  // Needed because embedded Shorts have no usable seek bar or speed setting; they work the same for every video.
  var ctl=q('.vd-ctl'),seek=q('.vd-seek'),tnow=q('.vd-now'),tdur=q('.vd-dur'),bplay=q('.vd-play'),yp=null,tick2=null,dragging=false;
  var api=new Promise(function(res){if(window.YT&&YT.Player)return res();var prev=window.onYouTubeIframeAPIReady;
   window.onYouTubeIframeAPIReady=function(){if(prev)prev();res()};var s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.appendChild(s)});
  function fmt(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+('0'+t%60).slice(-2)}
  function upd(){if(!yp||!yp.getDuration)return;var d=yp.getDuration()||0,c=yp.getCurrentTime()||0;tdur.textContent=fmt(d);tnow.textContent=fmt(c);
   if(!dragging&&d)seek.value=Math.round(c/d*1000);var st=yp.getPlayerState&&yp.getPlayerState();bplay.textContent=st===1||st===3?'\u275a\u275a':'\u25b6';
   var r=yp.getPlaybackRate&&yp.getPlaybackRate();ctl.querySelectorAll('[data-r]').forEach(function(b){b.classList.toggle('on',+b.dataset.r===r)});if(yp.isMuted)bmute.textContent=yp.isMuted()?'\ud83d\udd07':'\ud83d\udd0a'}
  seek.oninput=function(){dragging=true;var d=yp&&yp.getDuration&&yp.getDuration();if(d){tnow.textContent=fmt(seek.value/1000*d);yp.seekTo(seek.value/1000*d,false)}};
  seek.onchange=function(){var d=yp&&yp.getDuration&&yp.getDuration();if(d)yp.seekTo(seek.value/1000*d,true);dragging=false};
  q('.vd-back').onclick=function(){if(yp&&yp.seekTo)yp.seekTo(Math.max(0,yp.getCurrentTime()-5),true)};
  bplay.onclick=function(){if(!yp||!yp.getPlayerState)return;var st=yp.getPlayerState();if(st===1||st===3)yp.pauseVideo();else yp.playVideo()};
  // YouTube's own controls are hidden (controls=0), so fullscreen is ours too: the player box goes fullscreen
  var bfs=q('.vd-fs'),fsOK=!!(player.requestFullscreen||player.webkitRequestFullscreen);bfs.hidden=!fsOK;
  bfs.onclick=function(){if(document.fullscreenElement||document.webkitFullscreenElement){(document.exitFullscreen||document.webkitExitFullscreen).call(document)}else (player.requestFullscreen||player.webkitRequestFullscreen).call(player)};
  var bmute=q('.vd-mute');bmute.onclick=function(){if(!yp||!yp.isMuted)return;if(yp.isMuted())yp.unMute();else yp.mute();setTimeout(upd,100)};
  // keyboard, while the dialog is open: space play/pause, arrows 5s
  dlg.addEventListener('keydown',function(e){if(!yp||!yp.getPlayerState||/INPUT|BUTTON|TEXTAREA/.test(e.target.tagName)&&e.target!==seek)return;
   if(e.key===' '){e.preventDefault();bplay.click()}else if(e.target!==seek&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();yp.seekTo(Math.max(0,yp.getCurrentTime()+(e.key==='ArrowLeft'?-5:5)),true)}});
  ctl.querySelectorAll('[data-r]').forEach(function(b){b.onclick=function(){if(yp&&yp.setPlaybackRate){yp.setPlaybackRate(+b.dataset.r);setTimeout(upd,150)}}});
  function play(it){cur=it.u;player.textContent='';yp=null;seek.value=0;tnow.textContent='0:00';tdur.textContent='';var id=vid(it.u),st=start(it.u),f=document.createElement('iframe');
   var org=location.origin&&location.origin!=='null'?'&origin='+encodeURIComponent(location.origin):'';
   f.src='https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0&playsinline=1&enablejsapi=1&controls=0&iv_load_policy=3&disablekb=1'+org+(st?'&start='+st:'');
   f.title=it.t;f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
   player.appendChild(f);api.then(function(){if(f.parentNode)yp=new YT.Player(f,{events:{onReady:upd,onStateChange:upd,onPlaybackRateChange:upd}})});
   clearInterval(tick2);tick2=setInterval(upd,250);ttl.textContent='';var b=document.createElement('b');b.textContent=it.t;ttl.appendChild(b);
   var l=document.createElement('span');l.className=it.lc;l.textContent=it.lt;ttl.appendChild(document.createTextNode(' '));ttl.appendChild(l);
   if(it.src){var sr=document.createElement('span');sr.className='src';sr.textContent=' '+it.src;ttl.appendChild(sr)}
   yt.href=it.u;list.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x.dataset.u===it.u)})}
  function show(i){var c=ctxs[i];tabs.querySelectorAll('button').forEach(function(b,j){b.classList.toggle('on',j===i)});
   // the list: every video in this context, by style
   list.textContent='';var h=document.createElement('p');h.className='vd-lh';h.textContent=c.title;list.appendChild(h);
   var groups={iw:[],kai:[],oth:[]},seenU={};c.vids.forEach(function(v){var it=item(v);if(seenU[it.u])return;seenU[it.u]=1;groups[it.c].push(it)});
   var jump=document.createElement('div');jump.className='vd-jump';list.appendChild(jump);
   [['iw','Iwama'],['kai','Kai'],['oth','Other styles']].forEach(function(g){var d=document.createElement('div');d.className='vd-g vd-'+g[0];
    var jb=document.createElement('button');jb.type='button';jb.className='vd-'+g[0];jb.textContent=g[1]+' '+groups[g[0]].length;jb.onclick=function(){d.scrollIntoView({block:'start'})};jump.appendChild(jb);
    var gh=document.createElement('p');gh.className='vd-gh';gh.textContent=g[1]+' ('+groups[g[0]].length+')';d.appendChild(gh);
    if(!groups[g[0]].length){var n=document.createElement('p');n.className='vd-none';n.textContent='No '+(g[0]==='oth'?'other-style':g[1])+' video';d.appendChild(n)}
    groups[g[0]].forEach(function(it){var bt=document.createElement('button');bt.type='button';bt.dataset.u=it.u;
     var t=document.createElement('span');t.className='vd-t';t.textContent=it.t;bt.appendChild(t);
     var m=document.createElement('span');m.className='vd-m';m.textContent=[it.src,it.dur].filter(Boolean).join(' ');bt.appendChild(m);
     var noemb=NOEMBED.indexOf(vid(it.u))>=0;if(noemb){m.textContent+=' \u00b7 opens on YouTube'}
     bt.onclick=function(){if(noemb){window.open(it.u,'_blank','noopener');return}play(it)};bt.classList.toggle('on',it.u===cur);d.appendChild(bt)});
    list.appendChild(d)});
   // the notes: for a technique, its meaning, the 'happy with it' tick and the researched notes
   info.textContent='';if(c.kind==='tech'){var hd=c.head,sub=hd.nextElementSibling;
    var nm=document.createElement('h3');nm.innerHTML=c.label;info.appendChild(nm);
    if(sub&&sub.classList.contains('sub'))info.appendChild(sub.cloneNode(true));
    var lab=document.createElement('label');lab.className='happy';var cb=document.createElement('input');cb.type='checkbox';cb.dataset.techs=c.key;
    lab.appendChild(cb);lab.appendChild(document.createTextNode(' happy with it'));info.appendChild(lab);
    cb.checked=T(cb).every(on);cb.onchange=function(){var v=cb.checked?'1':'0';T(cb).forEach(function(k){tick(TK+k,v)});paint()};
    var e=sub;while(e&&!e.classList.contains('tnote')&&!e.classList.contains('tw'))e=e.nextElementSibling;
    if(e&&e.classList.contains('tnote')){var n=e.cloneNode(true);n.open=!matchMedia('(max-width:900px)').matches;info.appendChild(n)}
    var go=document.createElement('a');go.className='x';go.href='#'+hd.id;go.textContent='Open this technique on the page';info.appendChild(go)}
   else{var p=document.createElement('p');p.className='sub';p.textContent=c.title;info.appendChild(p)}}
  function open(s){var it=item(s);ctxs=contexts(s);tabs.textContent='';
   ctxs.forEach(function(c,i){var b=document.createElement('button');b.type='button';b.innerHTML=c.label;b.onclick=function(){show(i)};tabs.appendChild(b)});
   tabs.hidden=ctxs.length<2;dlg.appendChild(tip);dlg.showModal();document.documentElement.classList.add('vd-open');play(it);if(ctxs.length)show(0);else{list.textContent='';info.textContent=''}
   dlg.querySelector('.vd-x').focus()}
  document.addEventListener('click',function(e){var a=e.target.closest('a.yt');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||dlg.contains(a))return;
   var s=a.closest('.vid'),id=vid(a.href);if(!s||!id||NOEMBED.indexOf(id)>=0)return;e.preventDefault();open(s)});
  dlg.addEventListener('close',function(){clearInterval(tick2);yp=null;player.textContent='';document.body.appendChild(tip);hideTip();document.documentElement.classList.remove('vd-open')});
  dlg.addEventListener('click',function(e){if(e.target===dlg){dlg.close();return}
   var a=e.target.closest('a[href^="#"]');if(a&&!(a.classList.contains('term')&&touch&&tipFor!==a))dlg.close()});
  q('.vd-x').onclick=function(){dlg.close()};
 })();
})();
