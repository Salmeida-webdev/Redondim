type OfflineState={scope:string;expires:number;state:any};
export type QueueItem={id:string;scope:string;kind:"inspect"|"photo";order:string;data?:Record<string,unknown>;file?:Blob;filename?:string;at:number};
const open=()=>new Promise<IDBDatabase>((resolve,reject)=>{
 const r=indexedDB.open("redondim-offline-v1",1);
 r.onupgradeneeded=()=>{r.result.createObjectStore("cache");r.result.createObjectStore("queue",{keyPath:"id"})};
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
});
async function run<T>(store:string,mode:IDBTransactionMode,fn:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(store,mode),r=fn(tx.objectStore(store));let result:T;
 r.onsuccess=()=>{result=r.result};tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error)}});
}
export const scopeOf=(s:any)=>[s.workspace,s.tenant,s.accountId||"demo",s.role].join(":");
export const loadOffline=()=>run<OfflineState|undefined>("cache","readonly",s=>s.get("current"));
export async function saveOffline(state:any){if(state.role!=="Mecânico")return;await run("cache","readwrite",s=>s.put({scope:scopeOf(state),expires:Date.now()+8*3600000,state},"current"))}
export const enqueue=(q:QueueItem)=>run("queue","readwrite",s=>s.put(q));
export const queueAll=()=>run<QueueItem[]>("queue","readonly",s=>s.getAll());
export const dequeue=(id:string)=>run("queue","readwrite",s=>s.delete(id));
export async function clearOffline(){await run("cache","readwrite",s=>s.clear());await run("queue","readwrite",s=>s.clear())}
export async function offlineEnabled(scope:string){const c=await loadOffline();return !!c&&c.scope===scope&&c.expires>Date.now()}
