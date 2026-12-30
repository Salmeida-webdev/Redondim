import {api} from "../lib/api";
export default {
 async fetch(request:Request):Promise<Response>{
  const url=new URL(request.url);
  if(!url.pathname.startsWith("/api/"))return new Response("Not found",{status:404});
  const response=await api(request,url.pathname.slice(5).split("/").filter(Boolean));
  const headers=new Headers(response.headers);
  // Keep API payloads untransformed across the Netlify proxy.
  headers.set("Cache-Control","no-store, no-transform");
  headers.delete("Content-Encoding");
  headers.delete("Content-Length");
  headers.set("X-Content-Type-Options","nosniff");
  headers.set("Referrer-Policy","strict-origin-when-cross-origin");
  return new Response(await response.arrayBuffer(),{status:response.status,headers});
 }
};
