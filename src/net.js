// Übertragung über öffentliche MQTT-Vermittler. Inhalt ist mit dem Schlüssel aus dem Link verschlüsselt (AES-GCM).
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081/mqtt'];
async function openRoom(code,{onState,onPing,onConn}){
  const te=new TextEncoder,hash=x=>crypto.subtle.digest('SHA-256',te.encode(x));
  const topic='flutebbe/'+[...new Uint8Array(await hash('raum:'+code))].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join('');
  const key=await crypto.subtle.importKey('raw',await hash('key:'+code),'AES-GCM',false,['encrypt','decrypt']);
  const enc=async o=>{const iv=crypto.getRandomValues(new Uint8Array(12)),
      c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,te.encode(JSON.stringify(o)))),r=new Uint8Array(12+c.length);
    r.set(iv);r.set(c,12);return r};
  const dec=async b=>JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))));
  const up=new Set,cs=BROKERS.map(url=>{
    const c=mqtt.connect(url,{clean:true,reconnectPeriod:1500,connectTimeout:9000,keepalive:30,queueQoSZero:false});
    c.on('connect',()=>c.subscribe([topic+'/s',topic+'/p'],{qos:1},()=>{up.add(c);onConn(up.size)}));
    c.on('close',()=>{up.delete(c);onConn(up.size)});
    c.on('error',()=>{});
    c.on('message',async(t,m)=>{if(!m.length)return;try{const o=await dec(new Uint8Array(m));t.endsWith('/s')?onState(o):onPing(o)}catch{}});
    return c});
  const send=async(t,o,opt)=>{const m=await enc(o);for(const c of cs)if(c.connected)c.publish(topic+t,m,opt)};
  return{state:s=>send('/s',s,{qos:1,retain:true}),ping:o=>send('/p',o,{qos:0}),
    wake:()=>cs.forEach(c=>{if(c.connected)c.stream.destroy();else c.reconnect()}),
    close:()=>cs.forEach(c=>c.end(true))}}
