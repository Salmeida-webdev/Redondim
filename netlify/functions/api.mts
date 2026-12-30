const upstream="https://redondim-api.treinador-jhonysmariani-941.workers.dev";
export default async function handler(req:Request){
 const u=new URL(req.url);
 const marker=u.pathname.indexOf("/api/");
 if(marker<0)return new Response("Not found",{status:404});
 const path=u.pathname.slice(marker);
 const headers=new Headers(req.headers);
 for(const name of ["host","connection","content-length","accept-encoding","x-nf-client-connection-ip"])headers.delete(name);
 const body=["GET","HEAD"].includes(req.method)?undefined:await req.arrayBuffer();
 if(body&&body.byteLength>5*1024*1024)return Response.json({error:"Arquivo muito grande"},{status:413});
 try{
  const res=await fetch(upstream+path+u.search,{method:req.method,headers,body,redirect:"error"});
  const out=new Headers(res.headers);out.set("Cache-Control","no-store");
  return new Response(res.body,{status:res.status,headers:out});
 }catch{return Response.json({error:"Serviço temporariamente indisponível"},{status:503})}
}
export const config={path:"/api/*"};
