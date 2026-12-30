const encoder=new TextEncoder();
export const hex=(b:ArrayBuffer|Uint8Array)=>Array.from(new Uint8Array(b instanceof ArrayBuffer?b:b.buffer as ArrayBuffer),x=>x.toString(16).padStart(2,"0")).join("");
export const randomHex=(n=16)=>hex(crypto.getRandomValues(new Uint8Array(n)));
export const digest=async(s:string)=>hex(await crypto.subtle.digest("SHA-256",encoder.encode(s)));
export async function passwordHash(password:string,salt:string){
 const key=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);
 return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:encoder.encode(salt),iterations:100000},key,256));
}
export function equalHash(a:string,b:string){let d=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)d|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return d===0}
export const validEmail=(v:unknown):v is string=>typeof v==="string"&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export const validPassword=(v:unknown):v is string=>typeof v==="string"&&v.length>=12&&v.length<=128;
