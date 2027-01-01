// npm install && node build.mjs  ->  ../index.html
import fs from 'fs';const r=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
const font=fs.readFileSync(new URL('node_modules/@fontsource/metamorphous/files/metamorphous-latin-400-normal.woff2',import.meta.url)).toString('base64');
const js=s=>s.replace(/<\/script/gi,'<\\/script');
let h=r('index.src.html');
const put=(k,v)=>{if(!h.includes(k))throw k;h=h.replace(k,()=>v)};
put('/*FONT*/',`@font-face{font-family:Metamorphous;src:url(data:font/woff2;base64,${font}) format("woff2")}`);
put('/*CSS*/',r('style.css'));put('/*MQTT*/',js(r('node_modules/mqtt/dist/mqtt.min.js')));
put('/*ENGINE*/',js(r('engine.js').replace(/^if\(typeof module.*$/m,'')));put('/*NET*/',js(r('net.js')));put('/*UI*/',js(r('ui.js')));
fs.writeFileSync(new URL('../index.html',import.meta.url),h);console.log(h.length);
