import {readdir,readFile,writeFile} from "node:fs/promises";
import {join,relative} from "node:path";
import {createHash} from "node:crypto";
async function files(dir){let out=[];for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);out.push(...(e.isDirectory()?await files(p):[p]))}return out}
const paths=(await files("dist-web")).filter(p=>!p.endsWith("sw.js")&&!p.endsWith(".map"));
const hash=createHash("sha256");for(const p of paths)hash.update(await readFile(p));
const urls=paths.map(p=>"/"+relative("dist-web",p).replaceAll("\\","/"));
const cache="redondim-"+hash.digest("hex").slice(0,12);
const sw=`const CACHE=${JSON.stringify(cache)},FILES=${JSON.stringify(urls)};
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("redondim-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=="GET"||u.origin!==self.location.origin||u.pathname.startsWith("/api/"))return;
 if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.match("/index.html")));return}
 if(FILES.includes(u.pathname))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(u.pathname))||fetch(e.request)));
});`;
await writeFile("dist-web/sw.js",sw);
