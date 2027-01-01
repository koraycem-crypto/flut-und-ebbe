// Spielregeln, ohne Oberfläche. Karten: 0-51 Farbkarten, 52-55 Flut, 56-59 Ebbe.
const isFlut=c=>c>51&&c<56,isEbbe=c=>c>55,suit=c=>c<52?Math.floor(c/13):-1,val=c=>c%13+1;
const clone=o=>JSON.parse(JSON.stringify(o));
// Gleicher Startwert + gleiche Runde = gleiche Karten, auch wenn beide gleichzeitig tippen.
function rng(str){let h=2166136261;for(const ch of str)h=Math.imul(h^ch.charCodeAt(0),16777619);
  return()=>{h=h+0x6D2B79F5|0;let t=Math.imul(h^h>>>15,1|h);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffled(seed){const r=rng(seed),d=[...Array(60).keys()];
  for(let i=59;i>0;i--){const j=Math.floor(r()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return d}

function leadSuit(trick){for(const t of trick){if(isEbbe(t.c))continue;return isFlut(t.c)?-1:suit(t.c)}return -1}
function legal(hand,trick){const s=leadSuit(trick);
  if(s<0||!hand.some(c=>suit(c)===s))return hand.slice();
  return hand.filter(c=>suit(c)===s||c>51)}
function winner(trick,trump){
  const f=trick.find(t=>isFlut(t.c));if(f)return f.p;
  const s=leadSuit(trick);if(s<0)return trick[0].p;
  const power=c=>isEbbe(c)?-1:suit(c)===trump?100+val(c):suit(c)===s?val(c):0;
  return trick.reduce((a,b)=>power(b.c)>power(a.c)?b:a).p}
const points=(bid,won)=>bid===won?20+10*won:-10*Math.abs(bid-won);

// Vor dem Start sammelt join alle Beigetretenen: {id:{n:Name,t:Zeit}}. Der Gastgeber legt beim Start die Plätze fest.
const SEATS=4,BOTS=['Rabe','Kröte','Luna'];
const newGame=({rounds,seed,host,name})=>({v:0,seed,rounds,r:0,phase:'wait',host,join:{[host]:{n:name,t:0}}});
const order=s=>Object.entries(s.join).sort(([a,x],[b,y])=>(b===s.host)-(a===s.host)||x.t-y.t||(a<b?-1:1)).slice(0,SEATS);
function start4(s){const o=order(s),k=SEATS-o.length;
  s.n=SEATS;s.ids=[...o.map(x=>x[0]),...Array(k).fill(null)];s.names=[...o.map(x=>x[1].n),...BOTS.slice(0,k)];
  s.bot=s.ids.map(x=>x===null);s.scores=s.names.map(()=>0);s.hist=[];delete s.join}
function deal(s){
  s.r++;const d=shuffled(s.seed+'/'+s.r);
  s.dealer=(s.r-1+s.n-1)%s.n;s.hands=[];
  for(let p=0;p<s.n;p++)s.hands.push(d.splice(0,s.r));
  s.up=d.length?d[0]:null;s.bids=s.names.map(()=>null);s.won=s.names.map(()=>0);s.trick=[];s.last=null;
  s.trump=s.up===null?-1:suit(s.up);
  if(s.up!==null&&isFlut(s.up)){s.phase='trump';s.turn=s.dealer}else startBids(s)}
function startBids(s){s.phase='bid';s.turn=(s.dealer+1)%s.n}

function botTrump(h){const q=[0,0,0,0];for(const c of h)if(c<52)q[suit(c)]+=6+val(c);return q.indexOf(Math.max(...q))}
function botBid(h,s){let e=0;for(const c of h){
    if(isFlut(c))e+=.95;else if(isEbbe(c))continue;
    else if(suit(c)===s.trump)e+=.3+val(c)/13*.6;
    else if(val(c)>9)e+=(val(c)-8)/5*(s.n>3?.55:.7)}
  return Math.min(s.r,Math.round(e*(s.r>12?.85:1)))}
function botCard(h,s,p){
  const ok=legal(h,s.trick),w=c=>isFlut(c)?200:isEbbe(c)?-1:(suit(c)===s.trump?50:0)+val(c);
  ok.sort((a,b)=>w(a)-w(b));const need=s.bids[p]-s.won[p];
  const win=ok.filter(c=>winner([...s.trick,{p,c}],s.trump)===p),lose=ok.filter(c=>!win.includes(c));
  if(need>0){if(!win.length)return lose[0];
    if(s.trick.length===s.n-1)return win[0];          // letzter: so günstig wie möglich
    return win[win.length-1]}
  return lose.length?lose[lose.length-1]:win[0]}

// Führt einen Zug aus und danach alle Computerzüge. Liefert neuen Stand mit Zwischenbildern (f) oder null.
function act(old,p,a){
  const s=clone(old);delete s.f;const f=[],snap=ms=>{const x=clone(s);delete x.hist;f.push({ms,s:x})};
  if(!step(s,p,a,snap))return null;
  let guard=0;
  while(['trump','bid','play'].includes(s.phase)&&s.bot[s.turn]&&guard++<500){
    const q=s.turn,h=s.hands[q];
    step(s,q,s.phase==='trump'?{t:'trump',x:botTrump(h)}:s.phase==='bid'?{t:'bid',x:botBid(h,s)}:{t:'play',x:botCard(h,s,q)},snap)}
  s.v=old.v+1;s.f=f;return s}
function step(s,p,a,snap){
  if(a.t==='start'){if(s.phase!=='wait')return 0;start4(s);deal(s);snap(0);return 1}
  if(a.t==='next'){if(s.phase!=='round')return 0;deal(s);snap(600);return 1}
  if(a.t==='again'){if(s.phase!=='over')return 0;s.seed+='+';s.r=0;s.scores=s.scores.map(()=>0);s.hist=[];deal(s);snap(600);return 1}
  if(s.turn!==p||a.t!==s.phase)return 0;
  if(a.t==='trump'){if(![0,1,2,3].includes(a.x))return 0;s.trump=a.x;startBids(s);snap(900);return 1}
  if(a.t==='bid'){if(!Number.isInteger(a.x)||a.x<0||a.x>s.r)return 0;
    s.bids[p]=a.x;
    if(p===s.dealer){s.phase='play';s.turn=(s.dealer+1)%s.n}else s.turn=(p+1)%s.n;
    snap(650);return 1}
  if(!legal(s.hands[p],s.trick).includes(a.x))return 0;
  s.hands[p]=s.hands[p].filter(c=>c!==a.x);s.trick.push({p,c:a.x});
  if(s.trick.length<s.n){s.turn=(p+1)%s.n;snap(700);return 1}
  const w=winner(s.trick,s.trump);s.won[w]++;s.turn=w;s.win=w;snap(1900);delete s.win;
  s.last=s.trick;s.trick=[];
  if(s.hands[0].length){snap(250);return 1}
  const pts=s.names.map((_,i)=>points(s.bids[i],s.won[i]));
  s.scores=s.scores.map((x,i)=>x+pts[i]);s.hist.push({b:s.bids,w:s.won,p:pts,s:s.scores});
  s.phase=s.r>=s.rounds?'over':'round';snap(0);return 1}
if(typeof module!=='undefined')module.exports={order,legal,winner,points,newGame,act,botBid,botCard,botTrump,shuffled,suit,val};
