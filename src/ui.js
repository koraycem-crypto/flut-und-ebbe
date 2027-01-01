const $=i=>document.getElementById(i),esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const SUITS=[['Rot','#b3261e'],['Grün','#12704a'],['Gelb','#94600a'],['Blau','#1d4fa3']];
const ICON=['M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-3 2-4 2-7 2 1 3 2 3 4 2-2 3-5 2-10zM12 21c-2-1-2-4 0-6 2 2 2 5 0 6',
 'M9 2h6M10 2v6L4 18q-1 4 3 4h10q4 0 3-4L14 8V2M7 14h10M10 18h.1M14 17h.1',
 'M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.400-2.600zM12 9v6M9 12h6',
 'M12 1l6 7-3 14H9L6 8zM6 8h12M12 1 10 8l2 14 2-14z'];
const WAVE='M3 18 1.500 7l6 4.500L12 3l4.500 8.500 6-4.500L21 18zM3 22h18',SAND='M12 3a9 9 0 1 0 .1 0M5.700 18.300 18.300 5.700';
const svg=(d,c='')=>`<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const cname=c=>isFlut(c)?'Joker':isEbbe(c)?'Niete':SUITS[suit(c)][0]+' '+val(c);
function card(c,tag='div',cls='',style=''){
  const sp=c>51,k=isFlut(c)?'#0f5f63':sp?'#3a2547':SUITS[suit(c)][1],ic=isFlut(c)?WAVE:sp?SAND:ICON[suit(c)];
  return`<${tag} class="card ${sp?'sp':''} ${cls}" style="--k:${k};${style}" ${tag==='button'?`data-c="${c}"`:'role="img"'} aria-label="${cname(c)}"><span class="num">${sp?cname(c):val(c)}</span>${svg(ic,'mini')}${svg(ic)}</${tag}>`}
const store={get(k){try{return JSON.parse(localStorage.getItem('fe:'+k))}catch{return null}},set(k,v){try{localStorage.setItem('fe:'+k,JSON.stringify(v))}catch{}}};

let code='',pid='',me=null,S=null,view=null,room=null,solo=false,conn=0,sel=null,queue=[],timer=0,seen={},shown=0,heard=false,late=false;
const online=i=>Date.now()-(seen[S.ids[i]]||0)<40000;
const link=()=>location.href.split('#')[0]+'#'+code;
const save=()=>{if(code)store.set(code,{pid,S});if(code&&(me!==null||S?.join?.[pid]))store.set('last',code)};

/* ---- Stand übernehmen und Züge nacheinander zeigen ---- */
const seat=()=>{const i=S?.ids?S.ids.indexOf(pid):-1;me=i<0?null:i};
function take(s,animate){
  S=s;seat();save();clearTimeout(timer);timer=0;sel=null;
  queue=animate&&s.f?s.f.slice():[];next()}
function next(){
  let q=queue.shift();if(q&&!queue.length&&q.s.win===undefined)q=null; // letztes Bild = Endstand, nicht warten
  if(q){view={...q.s,hist:S.hist};timer=setTimeout(next,q.ms)}
  else{timer=0;view=S}
  render();if(!q&&(S.phase==='round'||S.phase==='over')&&me!==null)scores()}
function onState(s){
  if(!s||!Number.isInteger(s.v)||!(s.join||Array.isArray(s.ids)))return;heard=true;
  // Noch im Warteraum: Beitritte von allen Geräten zusammenführen, damit niemand verloren geht.
  if(s.v===0&&S&&S.v===0){const join={...S.join,...s.join},k=o=>Object.keys(o).length;
    if(k(join)>k(S.join)){S=view={...S,join};save();render()}
    if(k(join)>k(s.join))room?.state(S);return}
  if(!S||s.v>S.v){if($('dlg').open&&$('dlg').dataset.k==='score')$('dlg').close();take(s,!!S)}
  else if(s.v<S.v)room?.state(S)}
function go(a){
  if(timer)return;const s=act(S,me,a);if(!s)return;
  if($('dlg').open)$('dlg').close();
  take(s,true);room?.state(s)}

/* ---- Verbindung ---- */
async function connect(){
  if(!self.crypto?.subtle||!self.mqtt){$('panel').innerHTML='<h1>Flut und Ebbe</h1><p class="note">Die Seite muss über eine https-Adresse geöffnet werden, damit das Online-Spiel funktioniert.</p>';return}
  const ping=ask=>room?.ping({p:pid,ask});let hid=0;
  room=await openRoom(code,{onState,
    onPing(o){if(o.ask&&S)room.state(S);if(typeof o.p==='string'&&o.p!==pid){const was=Date.now()-(seen[o.p]||0)<40000;seen[o.p]=Date.now();if(!was)render()}},
    onConn(n){const more=n>conn;conn=n;render();if(more)setTimeout(()=>{ping(true);if(S)room.state(S)},400)}});
  setInterval(()=>{if(!document.hidden)ping(false);render()},15000);
  setTimeout(()=>{if(!heard&&!S){late=true;render()}},12000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){hid=Date.now();return}if(Date.now()-hid>10000)room.wake();else ping(true)})}

/* ---- Startseite ---- */
function start(){
  const last=store.get('last'),name=store.get('name')||'';
  $('panel').innerHTML=`<h1>Flut und Ebbe</h1><p>Zu viert am Tisch: Sag voraus, wie viele Stiche du machst, und triff genau diese Zahl.</p>
  ${last&&store.get(last)?'<button id="resume" class="ghost">Letztes Spiel fortsetzen</button>':''}
  <label>Dein Name<input type="text" id="name" maxlength="14" autocomplete="nickname" value="${esc(name)}"></label>
  ${seg('len','Spiellänge',[[8,'8 Runden'],[12,'12 Runden'],[15,'15 Runden']],8)}
  <button id="make" class="main">Spiel erstellen und einladen</button>
  <div class="row"><button id="solo" class="ghost">Allein üben</button><button id="rules" class="ghost">Regeln</button></div>`;
  if(last&&store.get(last))$('resume').onclick=()=>{location.hash=last};
  $('rules').onclick=rules;$('make').onclick=()=>create(false);$('solo').onclick=()=>create(true)}
const seg=(n,t,o,d)=>`<fieldset><legend>${t}</legend><div class="seg">${o.map(([v,l])=>`<label><input type="radio" id="${n}${v}" name="${n}" value="${v}" ${v===d?'checked':''}><span>${l}</span></label>`).join('')}</div></fieldset>`;
const myName=d=>{const n=$('name').value.trim().slice(0,14)||d;store.set('name',n);return n};
const rand=()=>[...crypto.getRandomValues(new Uint8Array(20))].map(b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
function create(alone){
  pid=rand();const s=newGame({rounds:+document.querySelector('[name=len]:checked').value,seed:rand(),host:pid,name:myName('Spieler 1')});
  if(alone){solo=true;code='';take(act(s,0,{t:'start'}),true);return}
  code=rand();S=view=s;save();history.replaceState(null,'','#'+code);render();connect()}
function invite(){
  const u=link(),web=/^https?:/.test(location.protocol),txt=`Spiel mit uns Flut und Ebbe: ${u}`;
  $('panel').innerHTML=`<h1>Lade deine Freunde ein</h1>${web?'':'<p class="note">Du hast die Datei direkt vom Gerät geöffnet. Zum Einladen muss die Seite erst online stehen.</p>'}
  <p>Schick allen denselben Link. Ihr könnt bis zu vier Personen sein.</p>
  <div class="row"><a class="btn main" id="wa" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Per WhatsApp senden</a><button id="copy">Link kopieren</button>${navigator.share?'<button id="share">Anders teilen</button>':''}</div>
  <p class="note link" id="url">${esc(u)}</p>
  <div id="list"></div><p id="st"></p><button id="begin"></button><button id="back" class="ghost">Zurück</button>`;
  $('copy').onclick=e=>navigator.clipboard.writeText(u).then(()=>e.target.textContent='Kopiert',()=>{getSelection().selectAllChildren($('url'))});
  if(navigator.share)$('share').onclick=()=>navigator.share({text:txt}).catch(()=>{});
  $('begin').onclick=()=>go({t:'start'});$('back').onclick=home}
function people(){
  const o=order(S),free=SEATS-o.length;
  $('list').innerHTML='<ol class="ppl">'+Array.from({length:SEATS},(_,i)=>o[i]?`<li><b>${esc(o[i][1].n)}</b>${o[i][0]===pid?' (du)':''}</li>`:'<li class="free">Platz frei</li>').join('')+'</ol>';
  if($('st'))$('st').textContent=!conn?'Verbinde …':S.host!==pid?`Du bist dabei. ${S.join[S.host].n} startet das Spiel.`:!free?'Verbunden. Alle sind da.':'Verbunden. Warte auf weitere Personen …';
  const g=$('begin');if(g){g.disabled=o.length<2;g.className=free?'':'main';
    g.textContent=o.length<2?'Starten, sobald jemand da ist':!free?'Spiel starten':`Jetzt starten, Computer ${free===1?'übernimmt einen Platz':`übernehmen ${free} Plätze`}`}}
function home(){location.href=location.href.split('#')[0]+'#';location.reload()}
let mode='';
function lobby(){
  const mm=!S?(late?'late':'load'):S.phase!=='wait'?'pick':S.join[pid]?(S.host===pid?'invite':'in'):order(S).length>=SEATS?'full':'join';
  if(mm!==mode){mode=mm;page(mm)}
  if($('list'))people()}
function page(m){
  const P=$('panel');
  if(m==='invite')return invite();
  if(m==='load')return P.innerHTML='<h1>Flut und Ebbe</h1><p>Spiel wird geladen …</p>';
  if(m==='late'){P.innerHTML='<h1>Spiel nicht gefunden</h1><p>Bitte jemanden aus der Runde, das Spiel kurz zu öffnen. Es erscheint hier dann von selbst.</p><button id="back" class="ghost">Eigenes Spiel starten</button>';$('back').onclick=home;return}
  if(m==='full')return P.innerHTML='<h1>Der Tisch ist voll</h1><p>Es sind schon vier Personen dabei.</p><div id="list"></div>';
  if(m==='in')return P.innerHTML='<h1>Gleich geht es los</h1><div id="list"></div><p id="st"></p>';
  if(m==='join'){P.innerHTML=`<h1>${esc(S.join[S.host].n)} lädt dich ein</h1><p>${S.rounds} Runden zu viert.</p><div id="list"></div>
    <label>Dein Name<input type="text" id="name" maxlength="14" value="${esc(store.get('name')||'')}"></label><button id="join" class="main">Mitspielen</button><button id="rules" class="ghost">Regeln</button>`;
    $('rules').onclick=rules;$('join').onclick=()=>{const n=myName('Spieler '+(order(S).length+1));S=view={...S,join:{...S.join,[pid]:{n,t:Date.now()}}};save();room?.state(S);render()};return}
  P.innerHTML=`<h1>Das Spiel läuft schon</h1><p>Wer bist du?</p><div class="row">${S.names.map((n,i)=>S.bot[i]?'':`<button data-p="${i}">${esc(n)}</button>`).join('')}</div>`;
  P.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{pid=S.ids[+b.dataset.p];take(S,false)})}

/* ---- Spieltisch ---- */
function render(){
  const inGame=view&&me!==null&&view.phase!=='wait';
  $('home').hidden=inGame;$('game').hidden=!inGame;
  if(!inGame){if(code)lobby();return}
  const s=view,busy=!!timer,mine=s.turn===me&&!busy&&['trump','bid','play'].includes(s.phase),nm=i=>i===me?'Du':esc(s.names[i]);
  document.title=mine?'Du bist dran – Flut und Ebbe':'Flut und Ebbe';
  const sum=s.bids.reduce((a,b)=>a+(b??0),0);
  $('info').innerHTML=`Runde ${s.r} von ${s.rounds}<small>${!solo&&!conn?'Verbindung wird gesucht …':s.bids.includes(null)?'Stiche werden angesagt':`${sum} von ${s.r} Stichen angesagt`}</small>`;
  const stat=i=>s.bids[i]===null?'noch keine Ansage':`${s.won[i]} von ${s.bids[i]} Stichen`;
  const others=[];for(let k=1;k<s.n;k++)others.push((me+k)%s.n);
  const act3=!['round','over'].includes(s.phase);
  $('seats').innerHTML=others.map(i=>`<div class="seat ${act3&&s.turn===i?'on':''}"><b>${s.bot[i]?'':`<i class="${online(i)?'up':''}" title="${online(i)?'online':'gerade nicht da'}"></i>`}${esc(s.names[i])}</b>${stat(i)}<br>${s.scores[i]} Punkte</div>`).join('');
  const trumpTxt=s.phase==='trump'?'Trumpf wird gewählt':s.trump<0?(s.up!==null&&isEbbe(s.up)?'Niete: kein Trumpf':'Kein Trumpf'):'Trumpf: '+SUITS[s.trump][0];
  let t=`<div class="up1">${s.up===null?'':card(s.up)}<span>${trumpTxt}</span>${s.last&&!s.trick.length?'<button id="bLast" class="ghost" style="min-height:44px;font-size:14px">Letzter Stich</button>':''}</div>`;
  if(s.phase==='play'){
    const first=s.trick.length?s.trick[0].p:s.turn;
    t+='<div id="trick">'+Array.from({length:s.n},(_,k)=>{const p=(first+k)%s.n,x=s.trick[k];return`<div class="slot ${s.win===p?'win':''}">${x?card(x.c,'div',k===s.trick.length-1&&shown!==x.c?'new':''):'<div class="empty"></div>'}<span>${nm(p)}</span></div>`}).join('')+'</div>'}
  shown=s.trick.length?s.trick[s.trick.length-1].c:-1;
  const who=esc(s.names[s.turn]);
  let say=s.win!==undefined?(s.win===me?'Dein Stich':`Stich für ${esc(s.names[s.win])}`)
    :s.phase==='trump'?(s.turn===me?'Joker aufgedeckt: Du bist Geber, wähle die Trumpffarbe':`${who} wählt den Trumpf`)
    :s.phase==='bid'?(s.turn===me?'Wie viele Stiche machst du?':`${who} sagt an`)
    :s.phase==='play'?(s.turn===me?(busy?'':sel===null?'Du bist dran: Karte antippen':(isFlut(sel)?(s.trick.some(t=>isFlut(t.c))?'Der erste Joker gewinnt schon. ':'Joker gewinnt den Stich. '):isEbbe(sel)?'Niete macht keinen Stich. ':'')+'Nochmal antippen zum Ausspielen'):`${who} ist dran`):'';
  t+=`<div id="say" aria-live="polite">${say}</div>`;
  if(mine&&s.phase==='bid')t+=`<div id="bids">${Array.from({length:s.r+1},(_,i)=>`<button data-b="${i}">${i}</button>`).join('')}</div>`;
  if(mine&&s.phase==='trump')t+=`<div id="bids">${SUITS.map((x,i)=>`<button class="t" style="--k:${x[1]}" data-t="${i}">${x[0]}</button>`).join('')}</div>`;
  if(!act3&&!busy)t+='<button id="bRes" class="main">Ergebnis ansehen</button>';
  $('table').innerHTML=t;
  $('me').innerHTML=`<span><b>${esc(s.names[me])}</b><br>${stat(me)}, ${s.scores[me]} Punkte</span>${mine&&s.phase==='play'&&sel!==null?'<button id="bPlay" class="main">Ausspielen</button>':''}`;
  hand(s,mine);
  if($('bRes'))$('bRes').onclick=scores;
  if($('bPlay'))$('bPlay').onclick=()=>go({t:'play',x:sel});
  if($('bLast'))$('bLast').onclick=()=>dialog('last',`<h2>Letzter Stich</h2><div id="trickL" class="row" style="justify-content:center">${s.last.map(x=>`<div class="slot" style="flex:none">${card(x.c)}<span>${nm(x.p)}</span></div>`).join('')}</div>`);
  $('table').querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>go({t:'bid',x:+b.dataset.b}));
  $('table').querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>go({t:'trump',x:+b.dataset.t}))}
function hand(s,mine){
  const o=c=>isFlut(c)?-1:isEbbe(c)?999:(suit(c)===s.trump?0:100*(suit(c)+1))+20-val(c);
  const h=s.hands[me].slice().sort((a,b)=>o(a)-o(b)),ok=s.phase==='play'&&s.turn===me?legal(h,s.trick):h;
  const W=Math.min(innerWidth,900)-28,big=innerWidth>=700&&innerHeight>=700,cw=big?82:66,per=Math.ceil(W/(cw*.5)),rows=h.length>per?2:1,len=Math.ceil(h.length/rows);
  let html='';for(let r=0;r<rows;r++){const a=h.slice(r*len,(r+1)*len),g=a.length>1?Math.min(6,(W-cw)/(a.length-1)-cw):0;
    html+=`<div class="hr">${a.map((c,i)=>card(c,'button',(ok.includes(c)?'':'no ')+(sel===c?'sel':''),i?`margin-left:${g}px`:'')).join('')}</div>`}
  $('hand').innerHTML=html;
  $('hand').querySelectorAll('button').forEach(b=>b.onclick=()=>{const c=+b.dataset.c;
    if(!mine||s.phase!=='play')return;
    if(!ok.includes(c)){sel=null;render();$('say').textContent=`Du musst ${SUITS[leadSuit(s.trick)][0]} bedienen`;return}
    if(sel===c)return go({t:'play',x:c});sel=c;render();$('hand').querySelector(`[data-c="${c}"]`).focus({preventScroll:true})})}
addEventListener('resize',()=>render());

/* ---- Fenster ---- */
function dialog(k,html){const d=$('dlg');d.dataset.k=k;d.innerHTML=html+'<div class="row"><button id="dx" class="ghost">Schließen</button></div>';$('dx').onclick=()=>d.close();if(!d.open)d.showModal();d.scrollTop=0}
function scores(){
  const s=S,over=s.phase==='over'&&!timer,top=Math.max(...s.scores),w=s.names.filter((_,i)=>s.scores[i]===top);
  const head=over?(w.length>1?'Unentschieden':s.scores[me]===top?'Du hast gewonnen':esc(w[0])+' gewinnt'):s.phase==='round'&&!timer?`Runde ${s.r} ist vorbei`:'Punkte';
  const h=timer?view.hist.slice(0,Math.max(0,view.r-(['round','over'].includes(view.phase)?0:1))):s.hist,tot=h.length?h[h.length-1].s:s.names.map(()=>0);
  dialog('score',`<h2>${head}</h2><table><thead><tr><th>Runde</th>${s.names.map(n=>`<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>
  <tr><td><b>Gesamt</b></td>${tot.map(x=>`<td class="num" style="font-size:22px">${x}</td>`).join('')}</tr>
  ${h.map((r,i)=>`<tr><td>${i+1}</td>${r.p.map((x,j)=>`<td class="${x>0?'hit':'miss'}">${x>0?'+':''}${x}<small>${r.w[j]} von ${r.b[j]}</small></td>`).join('')}</tr>`).reverse().join('')}</tbody></table>`);
  const a=timer?null:s.phase==='round'?['next','Nächste Runde']:over?['again','Noch ein Spiel']:null;
  if(a){const b=document.createElement('button');b.className='main';b.id='go';b.textContent=a[1];b.onclick=()=>go({t:a[0]});$('dx').before(b);
    if(over){const q=document.createElement('button');q.className='ghost';q.textContent='Zur Startseite';q.onclick=home;$('dx').before(q)}}}
function rules(){dialog('rules',`<h2>So wird gespielt</h2>
<div class="known"><p><b>Du kennst Wizard? Dann kannst du sofort loslegen.</b></p>
<div class="duo"><div>${card(52)}<p><b>Joker</b> spielst du wie den Zauberer: gewinnt den Stich.</p></div><div>${card(56)}<p><b>Niete</b> spielst du wie den Narren: macht keinen Stich.</p></div></div>
<p>Trumpf, Bedienen, Ansagen und Punkte laufen so, wie du es gewohnt bist.</p></div>
<ul>
<li><b>Ziel:</b> Sag in jeder Runde an, wie viele Stiche du machst, und triff genau diese Zahl.</li>
<li><b>60 Karten:</b> Rot, Grün, Gelb und Blau von 1 bis 13, dazu vier Joker und vier Nieten.</li>
<li><b>Runden:</b> In Runde 1 bekommt jeder eine Karte, danach jede Runde eine mehr. Zu viert sind es höchstens 15 Runden, ihr könnt auch kürzer spielen.</li>
<li><b>Trumpf:</b> Die nächste Karte vom Stapel wird aufgedeckt, ihre Farbe ist Trumpf. Bei einer Niete gibt es keinen Trumpf, bei einem Joker wählt der Geber. In Runde 15 bleibt keine Karte übrig, also gibt es keinen Trumpf.</li>
<li><b>Ansagen:</b> Der Spieler nach dem Geber sagt zuerst an und spielt auch zuerst aus. Jede Ansage ist erlaubt, auch wenn die Summe genau aufgeht.</li>
<li><b>Bedienen:</b> Hast du die angespielte Farbe, musst du sie spielen. Joker und Nieten darfst du trotzdem immer legen.</li>
<li><b>Wer den Stich bekommt:</b> Zuerst zählt der erste Joker, dann der höchste Trumpf, dann die höchste Karte der angespielten Farbe.</li>
<li><b>Joker eröffnet:</b> Alle dürfen spielen, was sie wollen.</li>
<li><b>Niete eröffnet:</b> Die erste Farbkarte danach bestimmt die Farbe. Liegen nur Nieten, gewinnt die erste.</li>
<li><b>Punkte:</b> Richtig angesagt gibt 20 Punkte plus 10 pro Stich. Falsch angesagt kostet 10 Punkte für jeden Stich zu viel oder zu wenig.</li>
<li><b>Computer:</b> Freie Plätze übernehmen Bots.</li></ul>`)}
$('bRules').onclick=rules;$('bScore').onclick=scores;

function boot(){
  code=location.hash.slice(1);
  if(!/^[a-z0-9]{20}$/.test(code)){code='';start();return}
  const m=store.get(code);pid=m?.pid||rand();if(m?.pid&&m.S){S=view=m.S;seat()}
  render();if(S&&me!==null&&['round','over'].includes(S.phase))scores();connect()}
addEventListener('hashchange',()=>location.reload());
boot();
