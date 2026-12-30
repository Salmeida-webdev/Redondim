import type {Context} from "https://edge.netlify.com";
export default async function security(request:Request,context:Context){
 const response=await context.next();
 if(!response.headers.get("content-type")?.includes("text/html"))return response;
 const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
 const html=(await response.text()).replace(/<script(?=\s+type="module"[^>]*\ssrc="\/assets\/)/g,'<script nonce="'+nonce+'"');
 const headers=new Headers(response.headers);headers.delete("content-length");
 headers.set("Content-Security-Policy","default-src 'self'; script-src 'nonce-"+nonce+"' 'strict-dynamic' 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");
 headers.set("Cache-Control","no-cache");
 return new Response(html,{status:response.status,headers});
}
