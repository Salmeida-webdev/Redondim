import {env} from "cloudflare:workers";
import {roles,companies,seed, type Role} from "./seed";
import {digest,passwordHash,randomHex,equalHash,validEmail,validPassword} from "./identity";
import {answerAssistant,type AgentRecord} from "./assistant";
type Row={id:string;kind:string;data:string;rev:number};
type Session={workspace:string;tenant:string;role:Role;account_id?:string|null;subject_id?:string|null};
const db=()=>env.DB;
const json=(o:unknown,status=200,headers:Record<string,string>={})=>Response.json(o,{status,headers:{"Cache-Control":"no-store",...headers}});
const stmt=(sql:string,...args:unknown[])=>db().prepare(sql).bind(...args);
const hash=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,"0")).join("");
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,"0")).join("");
async function session(req:Request):Promise<Session|null>{
 const t=req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-redondim=([a-f0-9]{64})/)?.[1]; if(!t)return null;
 return await stmt("SELECT workspace,tenant,role,account_id,subject_id FROM sessions WHERE token=? AND expires>?",await hash(t),Date.now()).first<Session>();
}
const rights:Record<Role,string[]>={
 "Proprietário SaaS":["*"],"Proprietário":["*"],"Gerente":["clientes","veiculos","servicos","agenda","boxes","equipe","ordens","pecas","fornecedores","compras","garantias","financeiro","inspecoes","orcamentos","notificacoes","mensagens"],
 "Consultor":["clientes","veiculos","agenda","ordens","inspecoes","orcamentos","mensagens"],
 "Mecânico":["ordens","inspecoes","mensagens"],"Estoquista":["pecas","compras","fornecedores","requisicoes"],"Financeiro":["financeiro","pagamentos","comissoes"],"Cliente":["aprovacoes","agenda","mensagens"]
};
const readable:Record<Role,string[]>={
 "Proprietário SaaS":["*"],"Proprietário":["*"],"Gerente":["*"],"Consultor":["clientes","veiculos","agenda","ordens","servicos","boxes","inspecoes","orcamentos","mensagens","notificacoes"],
 "Mecânico":["ordens","veiculos","inspecoes","pecas","servicos","mensagens"],"Estoquista":["pecas","compras","fornecedores","requisicoes","ordens"],"Financeiro":["financeiro","pagamentos","comissoes","ordens"],"Cliente":["ordens","veiculos","agenda","orcamentos","garantias","mensagens"]
};
const allowed=(r:Role,k:string)=>rights[r].includes("*")||rights[r].includes(k);
const visible=(s:Session,r:Row)=>readable[s.role].includes("*")||readable[s.role].includes(r.kind);
async function createWorkspace(){
 const w=crypto.randomUUID();
 // A single D1 batch keeps initialization atomic and avoids serial network round trips.
 const writes=[stmt("INSERT INTO workspaces VALUES (?,?)",w,Date.now())];
 for(const c of companies){
  writes.push(stmt("INSERT INTO tenants(workspace,id,name,settings) VALUES (?,?,?,?)",w,c.id,c.name,JSON.stringify({tipo:c.type,cor:"#D20A35"})));
  const rows=seed(c.id);
  for(let i=0;i<rows.length;i+=200) writes.push(stmt("INSERT INTO records(workspace,tenant,kind,id,data) SELECT ?,?,json_extract(value,'$.kind'),json_extract(value,'$.id'),json_extract(value,'$.data') FROM json_each(?)",w,c.id,JSON.stringify(rows.slice(i,i+200))));
 }
 await db().batch(writes);
 return w;
}
async function snapshot(s:Session){
 const kinds=readable[s.role];
 const restricted=!kinds.includes("*");
 const sql="SELECT id,kind,data,rev FROM records WHERE workspace=? AND tenant=? AND kind <> 'assistente'"+(restricted?" AND kind IN ("+kinds.map(()=>"?").join(",")+")":"")+" ORDER BY kind,id";
 const rows=(await stmt(sql,s.workspace,s.tenant,...(restricted?kinds:[])).all<Row>()).results;
 const commissionRows:Row[]=rows.filter(r=>r.kind==="ordens").map(r=>({...r,data:JSON.parse(r.data)})).filter(r=>r.data.paid>0).map(r=>{
  const o=r.data, labor=(o.itens||[]).filter((i:any)=>i.approved!==false&&/mão de obra/i.test(i.nome)).reduce((a:number,i:any)=>a+i.cents,0);
  const amount=Math.round(labor*0.1*Math.min(1,Number(o.paid)/Math.max(1,Number(o.total))));
  return {id:"commission-"+r.id,kind:"comissoes",rev:0,data:JSON.stringify({nome:"Comissão OS "+o.numero,ordem:r.id,mecanico:o.mecanico,valor:amount,date:o.date,status:"Calculada",percentual:10})};
 });
 const filtered=[...rows,...commissionRows].filter(r=>visible(s,r)).map(r=>({...r,data:JSON.parse(r.data)})).filter(r=>{
  if(s.role==="Cliente"){
   if(r.kind==="ordens"||r.kind==="agenda"||r.kind==="veiculos")return r.data.cliente===(s.subject_id||"c1");
   if(r.kind==="garantias")return r.data.cliente===(s.subject_id||"c1")||rows.some(o=>o.kind==="ordens"&&o.id===r.data.ordem&&JSON.parse(o.data).cliente===(s.subject_id||"c1"));
   if(r.kind==="orcamentos"||r.kind==="mensagens")return r.data.cliente===(s.subject_id||"c1");
  }
  if(s.role==="Mecânico"&&r.kind==="ordens")return r.data.mecanico===(s.subject_id||"e1");
  if(s.role==="Mecânico"&&r.kind==="inspecoes")return rows.some(o=>o.kind==="ordens"&&o.id===r.data.ordem&&JSON.parse(o.data).mecanico===(s.subject_id||"e1"));
  if(s.role==="Mecânico"&&r.kind==="veiculos")return rows.some(o=>o.kind==="ordens"&&JSON.parse(o.data).mecanico===(s.subject_id||"e1")&&JSON.parse(o.data).veiculo===r.id);
  return true;
 });
 const events=s.role==="Proprietário SaaS"||s.role==="Proprietário"||s.role==="Gerente"?(await stmt("SELECT * FROM events WHERE workspace=? AND tenant=? ORDER BY at DESC LIMIT 50",s.workspace,s.tenant).all()).results:[];
 const tenants=(await stmt("SELECT id,name,settings FROM tenants WHERE workspace=?",s.workspace).all<{id:string;name:string;settings:string}>()).results;
 const branded=tenants.map(t=>({...companies.find(c=>c.id===t.id)||{id:t.id,type:"Oficina",image:"oficina"},name:t.name,settings:JSON.parse(t.settings||"{}")}));
 const photos=(await stmt("SELECT id,order_id FROM uploads WHERE workspace=? AND tenant=?",s.workspace,s.tenant).all<{id:string;order_id:string}>()).results;
 const publicSite=await stmt("SELECT slug FROM public_workshops WHERE workspace=? AND tenant=?",s.workspace,s.tenant).first<{slug:string}>();
 const times=["Mecânico","Gerente","Proprietário","Proprietário SaaS"].includes(s.role)?(await stmt("SELECT order_id,mechanic,elapsed,started FROM work_times WHERE workspace=? AND tenant=?"+(s.role==="Mecânico"?" AND mechanic=?":""),s.workspace,s.tenant,...(s.role==="Mecânico"?[s.subject_id||"e1"]:[])).all()).results:[];
 return {times,publicSlug:publicSite?.slug||null,role:s.role,tenant:s.tenant,workspace:s.workspace,accountId:s.account_id||null,subjectId:s.subject_id||null,companies:branded,records:filtered,events,photos:photos.filter(p=>filtered.some(r=>r.kind==="ordens"&&r.id===p.order_id))};
}
const event=(s:Session,action:string,entity:string,detail:unknown)=>stmt("INSERT INTO events VALUES (?,?,?,?,?,?,?,?)",crypto.randomUUID(),s.workspace,s.tenant,s.role,action,entity,Date.now(),JSON.stringify(detail));
async function getRecord(s:Session,kind:string,id:string){const r=await stmt("SELECT * FROM records WHERE workspace=? AND tenant=? AND kind=? AND id=?",s.workspace,s.tenant,kind,id).first<Row>();return r?{...r,data:JSON.parse(r.data)}:null}
const update=(s:Session,kind:string,id:string,data:unknown,rev:number)=>stmt("UPDATE records SET data=?,rev=rev+1 WHERE workspace=? AND tenant=? AND kind=? AND id=? AND rev=?",JSON.stringify(data),s.workspace,s.tenant,kind,id,rev);
export async function api(req:Request,path:string[]){
 try{
 const url=new URL(req.url),action=path[0]||"";
 if(req.method==="POST"){
  const origin=req.headers.get("origin");const appOrigin=(env as unknown as {APP_ORIGIN?:string}).APP_ORIGIN;if(origin&&origin!==url.origin&&origin!==appOrigin)return json({error:"Origem inválida"},403);
 }
 if(action==="workshop"&&req.method==="GET"){
  const slug=url.searchParams.get("slug")||"";
  if(!/^[a-z0-9-]{1,70}$/.test(slug))return json({error:"Oficina indisponível"},404);
  const w=await stmt("SELECT p.workspace,p.tenant,t.name,t.settings FROM public_workshops p JOIN tenants t ON t.workspace=p.workspace AND t.id=p.tenant WHERE p.slug=?",slug).first<{workspace:string;tenant:string;name:string;settings:string}>();
  if(!w)return json({error:"Oficina indisponível"},404);
  const items=(await stmt("SELECT id,data FROM records WHERE workspace=? AND tenant=? AND kind='servicos' LIMIT 100",w.workspace,w.tenant).all<{id:string;data:string}>()).results;
  return json({name:w.name,settings:JSON.parse(w.settings),services:items.map(i=>({id:i.id,...JSON.parse(i.data)})).filter(i=>i.publico!==false).map(({id,nome,valor,duracao,descricao})=>({id,nome,valor,duracao,descricao}))});
 }
 if(action==="booking"&&req.method==="POST"){
  const b=await req.json() as {slug?:string;nome?:string;telefone?:string;veiculo?:string;placa?:string;servico?:string;date?:string;hora?:string;relato?:string};
  if(typeof b.slug!=="string"||typeof b.nome!=="string"||!b.nome.trim()||b.nome.length>100||typeof b.telefone!=="string"||b.telefone.replace(/\D/g,"").length<10||b.telefone.length>25||typeof b.veiculo!=="string"||!b.veiculo.trim()||b.veiculo.length>100||typeof b.placa!=="string"||!/^[A-Za-z0-9-]{7,8}$/.test(b.placa)||typeof b.servico!=="string"||!b.servico.trim()||b.servico.length>150||!/^\d{4}-\d{2}-\d{2}$/.test(b.date||"")||!/^\d{2}:\d{2}$/.test(b.hora||""))return json({error:"Confira os dados da solicitação"},400);
  const w=await stmt("SELECT workspace,tenant FROM public_workshops WHERE slug=?",b.slug).first<{workspace:string;tenant:string}>();
  if(!w)return json({error:"Oficina indisponível"},404);
  const now=Date.now(),key=await digest("booking:"+(req.headers.get("cf-connecting-ip")||"local")+":"+b.slug);
  const count=await stmt("INSERT INTO auth_attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING count",key,now+900000,now,now).first<{count:number}>();
  if((count?.count||0)>15)return json({error:"Muitas solicitações. Tente mais tarde."},429);
  const id=crypto.randomUUID(),data={nome:b.servico,contato:b.nome.trim(),telefone:b.telefone,modelo:b.veiculo.trim(),placa:b.placa.toUpperCase(),date:b.date,hora:b.hora,relato:String(b.relato||"").slice(0,2000),status:"Solicitada"};
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",w.workspace,w.tenant,"agenda",id,JSON.stringify(data)),event({...w,role:"Cliente"},"solicitação pública",id,{})]);return json({ok:true,protocol:id.slice(0,8)});
 }
 if(action==="auth"&&req.method==="POST"){
  const b=await req.json() as {mode?:string;email?:string;password?:string;name?:string;role?:Role;subjectId?:string};
  const email=String(b.email||"").trim().toLowerCase();
  const ip=req.headers.get("cf-connecting-ip")||"local";
  const attemptKey=await digest("auth:"+ip);
  const now=Date.now();
  const attempt=await stmt("INSERT INTO auth_attempts(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING count",attemptKey,now+900000,now,now).first<{count:number}>();
  if((attempt?.count||0)>30)return json({error:"Muitas tentativas. Aguarde 15 minutos."},429);
  if(!validEmail(email)||typeof b.password!=="string"||b.password.length>128)return json({error:"Credenciais inválidas"},400);
  if(b.mode==="register"){
   if(!validPassword(b.password)||typeof b.name!=="string"||!b.name.trim()||b.name.length>100)return json({error:"Informe o nome e uma senha de 12 a 128 caracteres"},400);
   if(await stmt("SELECT id FROM accounts WHERE email=?",email).first())return json({error:"Não foi possível cadastrar este e-mail"},409);
   const w=crypto.randomUUID(),id=crypto.randomUUID(),salt=randomHex(),ph=await passwordHash(b.password,salt);
   const slug=b.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,50)+"-"+randomHex(4);
   await db().batch([
    stmt("INSERT INTO workspaces VALUES (?,?)",w,now),
    stmt("INSERT INTO tenants VALUES (?,?,?,?)",w,"auto",b.name.trim(),JSON.stringify({tipo:"Oficina",descricao:"",horario:"Seg a sex, 8h às 18h",cor:"#D20A35"})),
    stmt("INSERT INTO accounts(id,workspace,tenant,email,password_hash,salt,role,created) VALUES (?,?,?,?,?,?,?,?)",id,w,"auto",email,ph,salt,"Proprietário",now),
    stmt("INSERT INTO public_workshops VALUES (?,?,?)",slug,w,"auto")
   ]);
   return json({ok:true,slug});
  }
  if(b.mode==="login"){
   const a=await stmt("SELECT * FROM accounts WHERE email=? AND active=1",email).first<{id:string;workspace:string;tenant:string;role:Role;subject_id:string|null;password_hash:string;salt:string}>();
   const ph=await passwordHash(b.password,a?.salt||"invalid-account");
   if(!a||!equalHash(ph,a.password_hash))return json({error:"E-mail ou senha inválidos"},401);
   const t=token();await stmt("INSERT INTO sessions(token,workspace,tenant,role,expires,account_id,subject_id) VALUES (?,?,?,?,?,?,?)",await hash(t),a.workspace,a.tenant,a.role,now+8*3600000,a.id,a.subject_id).run();
   return json({ok:true,state:await snapshot({workspace:a.workspace,tenant:a.tenant,role:a.role,account_id:a.id,subject_id:a.subject_id})},200,{"Set-Cookie":"__Host-redondim="+t+"; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"});
  }
  if(b.mode==="create-user"){
   const s=await session(req);
   if(!s?.account_id||s.role!=="Proprietário")return json({error:"Sem permissão"},403);
   if(!validPassword(b.password)||!b.role||!roles.includes(b.role)||b.role==="Proprietário SaaS"||b.role==="Proprietário")return json({error:"Perfil ou senha inválidos"},400);
   if(b.role==="Cliente"||b.role==="Mecânico"){
    const subject=await getRecord(s,b.role==="Cliente"?"clientes":"equipe",String(b.subjectId||""));
    if(!subject)return json({error:"Vincule um cadastro válido ao perfil"},400);
   }
   if(await stmt("SELECT id FROM accounts WHERE email=?",email).first())return json({error:"Não foi possível cadastrar este e-mail"},409);
   const salt=randomHex(),ph=await passwordHash(b.password,salt),id=crypto.randomUUID();
   await db().batch([stmt("INSERT INTO accounts(id,workspace,tenant,email,password_hash,salt,role,subject_id,created) VALUES (?,?,?,?,?,?,?,?,?)",id,s.workspace,s.tenant,email,ph,salt,b.role,b.subjectId||null,now),event(s,"criar usuário",id,{role:b.role})]);
   return json({ok:true,id});
  }
  return json({error:"Operação inválida"},400);
 }
 if(action==="session"&&req.method==="POST"){
  const rateKey=await digest("demo:"+(req.headers.get("cf-connecting-ip")||"local"));
  const now=Date.now();
  const rate=await stmt("INSERT INTO auth_attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING count",rateKey,now+900000,now,now).first<{count:number}>();
  if((rate?.count||0)>30)return json({error:"Muitos acessos. Aguarde 15 minutos."},429);
  const b=await req.json() as {role:Role;tenant:string;password:string;reset?:boolean};
  if(!roles.includes(b.role)||!companies.some(c=>c.id===b.tenant)||b.password!=="redondim2026")return json({error:"Credenciais inválidas"},401);
  const old=await session(req);const w=old&&!old.account_id&&!b.reset?old.workspace:await createWorkspace();
  const t=token();if(old){const prev=req.headers.get("cookie")?.match(/__Host-redondim=([a-f0-9]{64})/)?.[1];if(prev)await stmt("DELETE FROM sessions WHERE token=?",await hash(prev)).run()}
  await stmt("INSERT INTO sessions(token,workspace,tenant,role,expires) VALUES (?,?,?,?,?)",await hash(t),w,b.tenant,b.role,Date.now()+8*3600000).run();
  const state=await snapshot({workspace:w,tenant:b.tenant,role:b.role});
  return json({ok:true,state},200,{"Set-Cookie":"__Host-redondim="+t+"; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800"});
 }
 if(action==="assistant-public"&&req.method==="POST"){
  const b=await req.json() as {question?:string};
  if(typeof b.question!=="string"||!b.question.trim()||b.question.length>1000)return json({error:"Pergunta inválida"},400);
  const slug=url.searchParams.get("slug");
  if(slug&&/^[a-z0-9-]{1,70}$/.test(slug)){
   const w=await stmt("SELECT p.workspace,p.tenant,t.settings FROM public_workshops p JOIN tenants t ON t.workspace=p.workspace AND t.id=p.tenant WHERE p.slug=?",slug).first<{workspace:string;tenant:string;settings:string}>();
   if(!w)return json({error:"Oficina indisponível"},404);
   const list=(await stmt("SELECT id,kind,data FROM records WHERE workspace=? AND tenant=? AND kind='servicos' LIMIT 100",w.workspace,w.tenant).all<{id:string;kind:string;data:string}>()).results;
   return json(answerAssistant(b.question,{role:"Público",records:list.map(r=>({...r,data:JSON.parse(r.data)})).filter(r=>r.data.publico!==false),hours:JSON.parse(w.settings).horario,public:true}));
  }
  return json(answerAssistant(b.question,{role:"Público",records:[],public:true}));
 }
 const s=await session(req);if(!s)return json({error:"Acesse sua conta"},401);
 if(action==="assistant"&&req.method==="GET"){
  const history=(await stmt("SELECT id,data FROM records WHERE workspace=? AND tenant=? AND kind='assistente' AND json_extract(data,'$.role')=? AND COALESCE(json_extract(data,'$.accountId'),'')=? ORDER BY json_extract(data,'$.at') DESC LIMIT 30",s.workspace,s.tenant,s.role,s.account_id||"").all<{id:string;data:string}>()).results;
  return json({history:history.reverse().map(r=>({id:r.id,...JSON.parse(r.data)}))});
 }
 if(action==="assistant"&&req.method==="POST"){
  const b=await req.json() as {question?:string;orderId?:string;date?:string};
  if(typeof b.question!=="string"||!b.question.trim()||b.question.length>1000)return json({error:"Pergunta inválida"},400);
  if(b.orderId!=null&&(typeof b.orderId!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(b.orderId)))return json({error:"Ordem inválida"},400);
  const local=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const date=b.date||local;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))return json({error:"Data inválida"},400);
  const state=await snapshot(s);
  const catalog=(await stmt("SELECT id,kind,data FROM records WHERE workspace=? AND tenant=? AND kind='servicos' LIMIT 200",s.workspace,s.tenant).all<{id:string;kind:string;data:string}>()).results;
  const appointments=(await stmt("SELECT data FROM records WHERE workspace=? AND tenant=? AND kind='agenda' AND json_extract(data,'$.date')=?",s.workspace,s.tenant,date).all<{data:string}>()).results;
  const taken=new Set(appointments.map(r=>JSON.parse(r.data).hora));
  const day=new Date(date+"T12:00:00Z").getUTCDay();
  const end=day===0?8:day===6?12:18;
  const nowParts=new Intl.DateTimeFormat("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date());
  const slots:string[]=[];
  for(let h=8;h<end;h++)for(const m of ["00","30"]){const time=String(h).padStart(2,"0")+":"+m;if(date>=local&&(date!==local||time>nowParts)&&!taken.has(time))slots.push(time)}
  const records:AgentRecord[]=[...state.records.filter(r=>r.kind!=="servicos"),...catalog.map(r=>({...r,data:JSON.parse(r.data)}))];
  const answer=answerAssistant(b.question,{role:s.role,records,hours:state.companies.find(c=>c.id===s.tenant)?.settings?.horario,slots,date,orderId:b.orderId});
  const id=crypto.randomUUID(),at=Date.now();
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"assistente",id,JSON.stringify({role:s.role,accountId:s.account_id||"",question:b.question.trim(),answer,at})),event(s,"consulta assistente",id,{intent:answer.intent})]);
  return json({id,at,question:b.question.trim(),answer});
 }
 if(action==="state"&&req.method==="GET")return json(await snapshot(s));
 if(action==="logout"&&req.method==="POST"){let t=req.headers.get("cookie")?.match(/__Host-redondim=([a-f0-9]{64})/)?.[1];if(t)await stmt("DELETE FROM sessions WHERE token=?",await hash(t)).run();return json({ok:true},200,{"Set-Cookie":"__Host-redondim=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0"})}
 if(action==="photo"&&req.method==="POST"){
  if(!allowed(s.role,"inspecoes")&&s.role!=="Mecânico")return json({error:"Sem permissão"},403);
  const form=await req.formData(),file=form.get("file"),id=String(form.get("order")||"");
  const order=await getRecord(s,"ordens",id);if(!order||(s.role==="Mecânico"&&order.data.mecanico!==(s.subject_id||"e1")))return json({error:"Ordem indisponível"},404);
  if(!(file instanceof File)||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>4*1024*1024)return json({error:"Envie JPG, PNG ou WebP até 4 MB"},400);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const valid=(file.type==="image/jpeg"&&bytes[0]===255&&bytes[1]===216)||(file.type==="image/png"&&bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71)||(file.type==="image/webp"&&String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP");
  if(!valid)return json({error:"Arquivo inválido"},400);
  const supplied=String(form.get("clientId")||"");
  if(supplied&&!/^[a-f0-9-]{36}$/.test(supplied))return json({error:"Identificador inválido"},400);
  const photo=supplied||crypto.randomUUID(),key=s.workspace+"/"+s.tenant+"/"+photo;
  const existing=await stmt("SELECT workspace,tenant,order_id FROM uploads WHERE id=?",photo).first<{workspace:string;tenant:string;order_id:string}>();
  if(existing)return existing.workspace===s.workspace&&existing.tenant===s.tenant&&existing.order_id===id?json({id:photo}):json({error:"Identificador indisponível"},409);
  await env.BUCKET.put(key,bytes,{httpMetadata:{contentType:file.type}});
  await stmt("INSERT INTO uploads VALUES (?,?,?,?,?,?)",photo,s.workspace,s.tenant,id,key,file.type).run();
  await event(s,"foto",id,{photo}).run();return json({id:photo});
 }
 if(action==="photo"&&req.method==="GET"){
  const p=await stmt("SELECT * FROM uploads WHERE id=? AND workspace=? AND tenant=?",path[1]||"",s.workspace,s.tenant).first<{object_key:string;mime:string;order_id:string}>();
  if(!p)return json({error:"Arquivo indisponível"},404);
  if(s.role==="Cliente"){const o=await getRecord(s,"ordens",p.order_id);if(o?.data.cliente!==(s.subject_id||"c1"))return json({error:"Arquivo indisponível"},404)}
  if(s.role==="Mecânico"){const o=await getRecord(s,"ordens",p.order_id);if(o?.data.mecanico!==(s.subject_id||"e1"))return json({error:"Sem permissão"},403)}
  const obj=await env.BUCKET.get(p.object_key);return obj?new Response(obj.body,{headers:{"Content-Type":p.mime,"Cache-Control":"private, no-store"}}):json({error:"Arquivo ausente"},404);
 }
 if(action!=="command"||req.method!=="POST")return json({error:"Rota não encontrada"},404);
 const b=await req.json() as {op:string;kind:string;id?:string;data:Record<string,any>;rev?:number};
 const k=b.kind,d=b.data||{},id=b.id||crypto.randomUUID();
 if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id))return json({error:"Identificador inválido"},400);
 const kinds=["clientes","veiculos","servicos","agenda","boxes","equipe","ordens","pecas","fornecedores","compras","garantias","financeiro","inspecoes","orcamentos","notificacoes","mensagens","requisicoes","comissoes"];
 if(!kinds.includes(k))return json({error:"Área inválida"},400);
 if(b.op==="approve"||b.op==="reject"){
  if(s.role!=="Cliente"&&s.role!=="Consultor"&&s.role!=="Gerente"&&s.role!=="Proprietário")return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);if(!o||s.role==="Cliente"&&o.data.cliente!==(s.subject_id||"c1"))return json({error:"Ordem indisponível"},404);
  if(o.data.status!=="Aguardando aprovação")return json({error:"Orçamento fora de análise"},409);
  let total=o.data.total,items=o.data.itens||[];const previous=o.data.approvedTotal||0;
  if(Array.isArray(items)&&items.length&&Array.isArray(d.accepted)){
   items=items.map((it:any,i:number)=>({...it,approved:d.accepted.includes(i)}));total=items.filter((i:any)=>i.approved).reduce((a:number,i:any)=>a+i.cents,0)+previous;
  } else if(b.op==="reject")total=previous;
  const out=await db().batch([update(s,"ordens",id,{...o.data,itens:items,total,approvedTotal:total,status:total?"Em execução":"Recusado"},o.rev),event(s,b.op,id,{total,items})]);
  if(!out[0].meta.changes)return json({error:"Ordem alterada. Atualize."},409);return json({ok:true});
 }
 if(b.op==="adjust"){
  if(!["Estoquista","Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const p=await getRecord(s,"pecas",id);
  if(!p||!Number.isSafeInteger(d.quantidade)||d.quantidade<0||typeof d.motivo!=="string"||!d.motivo.trim())return json({error:"Ajuste inválido"},400);
  const r=await db().batch([update(s,"pecas",id,{...p.data,quantidade:d.quantidade},p.rev),event(s,"ajuste de estoque",id,{antes:p.data.quantidade,depois:d.quantidade,motivo:d.motivo})]);return r[0].meta.changes?json({ok:true}):json({error:"Conflito"},409);
 }
 if(b.op==="message"){
  if(typeof d.texto!=="string"||!d.texto.trim()||d.texto.length>2000)return json({error:"Mensagem inválida"},400);
  const rid=crypto.randomUUID(),data={nome:s.role,texto:d.texto.trim(),date:new Date().toISOString(),cliente:s.role==="Cliente"?(s.subject_id||"c1"):String(d.cliente||"c1")};
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"mensagens",rid,JSON.stringify(data)),event(s,"mensagem",rid,{})]);return json({ok:true});
 }
 if(b.op==="settings"){
  if(!["Proprietário SaaS","Proprietário"].includes(s.role))return json({error:"Sem permissão"},403);
  if(typeof d.nome!=="string"||!d.nome.trim()||d.nome.length>100)return json({error:"Nome inválido"},400);
  await db().batch([stmt("UPDATE tenants SET name=?,settings=? WHERE workspace=? AND id=?",d.nome.trim(),JSON.stringify({descricao:String(d.descricao||"").slice(0,1000),horario:String(d.horario||"").slice(0,120),cor:String(d.cor||"#D20A35")}),s.workspace,s.tenant),event(s,"configuração",s.tenant,{nome:d.nome})]);return json({ok:true});
 }
 if(b.op==="inspect"){
  if(!allowed(s.role,"inspecoes"))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);if(!o||s.role==="Mecânico"&&o.data.mecanico!==(s.subject_id||"e1"))return json({error:"Ordem indisponível"},404);
  const checklist=["Pneus","Freios","Óleo","Luzes","Suspensão","Carroceria"];
  const checks=Object.fromEntries(checklist.map(k=>[k,["OK","Atenção","Não verificado"].includes(d[k])?d[k]:"Não verificado"]));
  const supplied=String(d.clientId||"");
  if(supplied&&!/^[a-f0-9-]{36}$/.test(supplied))return json({error:"Identificador inválido"},400);
  const rid=supplied||crypto.randomUUID();
  const existing=await getRecord(s,"inspecoes",rid);
  if(existing)return existing.data.ordem===id?json({ok:true}):json({error:"Identificador indisponível"},409);
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"inspecoes",rid,JSON.stringify({nome:"Inspeção OS "+o.data.numero,ordem:id,checks,observacoes:String(d.observacoes||"").slice(0,2000),date:new Date().toISOString()})),event(s,"inspeção",id,checks)]);return json({ok:true});
 }
 if(b.op==="book"){
  if(!allowed(s.role,"agenda")||!allowed(s.role,"ordens"))return json({error:"Sem permissão"},403);
  const a=await getRecord(s,"agenda",id);if(!a||a.data.ordem)return json({error:"Agendamento indisponível"},409);
  let clientId=String(a.data.cliente||""),vehicleId=String(a.data.veiculo||"");
  let v=vehicleId?await getRecord(s,"veiculos",vehicleId):null;
  const writes:D1PreparedStatement[]=[];
  if(!v&&a.data.contato&&a.data.modelo&&a.data.placa){
   clientId=crypto.randomUUID();vehicleId=crypto.randomUUID();
   const vd={nome:a.data.modelo,placa:a.data.placa,cliente:clientId};
   writes.push(stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"clientes",clientId,JSON.stringify({nome:a.data.contato,telefone:a.data.telefone})),stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"veiculos",vehicleId,JSON.stringify(vd)));
   v={id:vehicleId,kind:"veiculos",rev:0,data:vd};
  }
  if(!v||v.data.cliente!==clientId)return json({error:"Veículo inválido"},400);
  const oid=crypto.randomUUID(),number=Number(String(Date.now()).slice(-7));
  const data={...a.data,cliente:clientId,veiculo:vehicleId,nome:v.data.nome,numero:number,status:"Agendada",total:0,paid:0,itens:[],servico:a.data.nome};
  await db().batch([...writes,stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"ordens",oid,JSON.stringify(data)),update(s,"agenda",id,{...a.data,cliente:clientId,veiculo:vehicleId,ordem:oid,status:"Concluída"},a.rev),event(s,"entrada",oid,{agenda:id})]);return json({ok:true});
 }
 if(b.op==="receive"){
  if(!["Estoquista","Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const p=await getRecord(s,"compras",id);if(!p||p.data.recebido)return json({error:"Compra indisponível"},409);
  const part=await getRecord(s,"pecas",String(p.data.peca));const qty=Number(p.data.quantidade);
  if(!part||!Number.isSafeInteger(qty)||qty<=0)return json({error:"Compra sem peças válidas"},400);
  await db().batch([update(s,"pecas",part.id,{...part.data,quantidade:part.data.quantidade+qty},part.rev),update(s,"compras",id,{...p.data,recebido:true,status:"Concluída"},p.rev),event(s,"recebimento",id,{qty})]);return json({ok:true});
 }
 if(b.op==="quote"){
  if(!["Consultor","Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);
  if(!o||!["Inspeção","Em execução","Aguardando aprovação","Agendada"].includes(o.data.status)||!Array.isArray(d.itens)||!d.itens.length||d.itens.some((i:any)=>typeof i.nome!=="string"||!Number.isSafeInteger(i.cents)||i.cents<=0))return json({error:"Orçamento inválido"},400);
  const previous=o.data.approvedTotal||0;
  const total=d.itens.reduce((a:number,i:any)=>a+i.cents,0);
  const history=[...(o.data.versions||[]),{itens:d.itens,total,date:new Date().toISOString(),previous}];
  const r=await db().batch([update(s,"ordens",id,{...o.data,itens:d.itens,total:previous+total,approvedTotal:previous,status:"Aguardando aprovação",versions:history},o.rev),event(s,"orçamento",id,{total})]);
  return r[0].meta.changes?json({ok:true}):json({error:"Conflito"},409);
 }
 if(b.op==="assign"){
  if(!["Gerente","Proprietário","Proprietário SaaS","Consultor"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id),m=await getRecord(s,"equipe",String(d.mecanico||"")),box=await getRecord(s,"boxes",String(d.box||""));
  if(!o||!m||!box||["Entregue","Recusado"].includes(o.data.status))return json({error:"Ordem, profissional ou box inválido"},400);
  await db().batch([update(s,"ordens",id,{...o.data,mecanico:m.id,box:box.id},o.rev),event(s,"atribuição",id,{mecanico:m.id,box:box.id})]);return json({ok:true});
 }
 if(b.op==="time"){
  if(!["Mecânico","Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);
  if(!o||o.data.status!=="Em execução"||s.role==="Mecânico"&&o.data.mecanico!==(s.subject_id||"e1"))return json({error:"Ordem indisponível"},404);
  const mechanic=String(o.data.mecanico||"");if(!mechanic||!["start","pause"].includes(d.action))return json({error:"Aponte um mecânico e uma ação válida"},400);
  const now=Date.now();
  if(d.action==="start")await db().batch([stmt("INSERT INTO work_times(workspace,tenant,order_id,mechanic,elapsed,started) VALUES (?,?,?,?,0,?) ON CONFLICT(workspace,tenant,order_id,mechanic) DO UPDATE SET started=COALESCE(work_times.started,excluded.started)",s.workspace,s.tenant,id,mechanic,now),event(s,"início de trabalho",id,{mechanic})]);
  else await db().batch([stmt("UPDATE work_times SET elapsed=elapsed+MAX(0,?-started),started=NULL WHERE workspace=? AND tenant=? AND order_id=? AND mechanic=? AND started IS NOT NULL",now,s.workspace,s.tenant,id,mechanic),event(s,"pausa de trabalho",id,{mechanic})]);
  return json({ok:true});
 }
 if(b.op==="quality"){
  if(!["Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);if(!o||o.data.status!=="Qualidade")return json({error:"Ordem fora do controle de qualidade"},409);
  const checks=["Serviços conferidos","Teste realizado","Segurança verificada","Limpeza conferida"];
  if(!checks.every(k=>d[k]===true))return json({error:"Conclua todas as verificações"},400);
  const quality={checks,at:new Date().toISOString(),role:s.role,observacoes:String(d.observacoes||"").slice(0,2000)};
  await db().batch([update(s,"ordens",id,{...o.data,quality},o.rev),event(s,"controle de qualidade",id,quality)]);return json({ok:true});
 }
 if(b.op==="advance"){
  if(!allowed(s.role,"ordens")||s.role==="Mecânico"&&d.status==="Entregue")return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);if(!o||s.role==="Mecânico"&&o.data.mecanico!==(s.subject_id||"e1"))return json({error:"Ordem indisponível"},404);
  const next:Record<string,string[]>={"Agendada":["Inspeção"],"Inspeção":["Aguardando aprovação"],"Aguardando aprovação":[],"Em execução":["Aguardando peças","Qualidade"],"Aguardando peças":["Em execução"],"Qualidade":["Concluída","Em execução"],"Concluída":["Entregue"]};
  if(["Concluída","Entregue"].includes(d.status)&&!["Gerente","Proprietário","Proprietário SaaS"].includes(s.role))return json({error:"Validação do responsável necessária"},403);
  if(d.status==="Concluída"&&!o.data.quality)return json({error:"Conclua o controle de qualidade"},409);
  if(!next[o.data.status]?.includes(d.status)||d.status==="Aguardando aprovação"&&!o.data.itens?.length)return json({error:"Transição inválida"},409);
  const extra:D1PreparedStatement[]=[];
  if(d.status!=="Em execução")extra.push(stmt("UPDATE work_times SET elapsed=elapsed+MAX(0,?-started),started=NULL WHERE workspace=? AND tenant=? AND order_id=? AND started IS NOT NULL",Date.now(),s.workspace,s.tenant,id));
  if(d.status==="Entregue"){
   const days=Number(d.garantiaDias||90);
   if(!Number.isSafeInteger(days)||days<1||days>3650)return json({error:"Prazo de garantia inválido"},400);
   const due=new Date(Date.now()+days*86400000).toISOString().slice(0,10);
   extra.push(stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"garantias",crypto.randomUUID(),JSON.stringify({nome:"Garantia OS "+o.data.numero,ordem:id,cliente:o.data.cliente,date:due,status:"Ativa"})));
   if(typeof d.proximaRevisao==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d.proximaRevisao))extra.push(stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"agenda",crypto.randomUUID(),JSON.stringify({nome:"Próxima revisão OS "+o.data.numero,cliente:o.data.cliente,veiculo:o.data.veiculo,date:d.proximaRevisao,status:"Planejada"})));
  }
  const r=await db().batch([update(s,"ordens",id,{...o.data,status:d.status},o.rev),event(s,"status",id,d),...extra]);
  return r[0].meta.changes?json({ok:true}):json({error:"Conflito de atualização"},409);
 }
 if(b.op==="pay"){
  if(!["Financeiro","Proprietário","Gerente","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id);if(!o||!Number.isSafeInteger(d.cents)||d.cents<=0||!["Pix","Cartão","Dinheiro"].includes(d.method))return json({error:"Pagamento inválido"},400);
  const payId=String(d.key||"");if(!/^[a-zA-Z0-9-]{8,80}$/.test(payId))return json({error:"Chave inválida"},400);
  const existing=await stmt("SELECT id FROM payments WHERE workspace=? AND tenant=? AND order_id=? AND id=?",s.workspace,s.tenant,id,payId).first();if(existing)return json({ok:true});
  await db().batch([stmt("INSERT INTO payments VALUES (?,?,?,?,?,?,?)",s.workspace,s.tenant,id,payId,d.cents,d.method,Date.now()),event(s,"pagamento",id,d)]);return json({ok:true});
 }
 if(b.op==="consume"){
  if(!["Estoquista","Proprietário","Gerente","Proprietário SaaS"].includes(s.role))return json({error:"Sem permissão"},403);
  const o=await getRecord(s,"ordens",id),p=await getRecord(s,"pecas",String(d.part));
  if(!o||!p||o.data.status!=="Em execução"||!Number.isSafeInteger(d.quantity)||d.quantity<=0)return json({error:"Baixa inválida"},400);
  const prev=await stmt("SELECT quantity FROM movements WHERE workspace=? AND tenant=? AND order_id=? AND part_id=?",s.workspace,s.tenant,id,d.part).first();
  if(prev)return json({ok:true});
  await db().batch([stmt("INSERT INTO movements VALUES (?,?,?,?,?)",s.workspace,s.tenant,id,d.part,d.quantity),event(s,"consumo",id,d)]);return json({ok:true});
 }
 if(b.op==="request"){
  if(s.account_id)return json({error:"Use a página pública da oficina"},403);
  if(typeof d.nome!=="string"||d.nome.length>150||!d.nome.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||""))return json({error:"Solicitação inválida"},400);
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,"agenda",id,JSON.stringify({nome:d.nome,date:d.date,hora:d.hora||"09:00",cliente:"c1",veiculo:"v1",status:"Solicitada"})),event(s,"solicitação",id,d)]);return json({ok:true});
 }
 if(["Cliente","Mecânico"].includes(s.role))return json({error:"Sem permissão"},403);
 if(!allowed(s.role,k))return json({error:"Sem permissão"},403);
 if(b.op==="create"){
  if(typeof d.nome!=="string"||!d.nome.trim()||d.nome.length>150)return json({error:"Informe um nome válido"},400);
  let data:Record<string,any>={...d,nome:d.nome.trim()};
  if(k==="ordens"){
   const client=await getRecord(s,"clientes",String(d.cliente)),vehicle=await getRecord(s,"veiculos",String(d.veiculo));
   if(!client||!vehicle||vehicle.data.cliente!==d.cliente)return json({error:"Cliente e veículo incompatíveis"},400);
   const items=Array.isArray(d.itens)?d.itens:[];
   if(items.some((i:any)=>!Number.isSafeInteger(i.cents)||i.cents<0))return json({error:"Valores inválidos"},400);
   data={...data,paid:0,approvedTotal:0,numero:Date.now()%1000000,status:"Agendada",total:items.reduce((a:number,i:any)=>a+i.cents,0),itens:items};
  }
  if(k==="pecas"&&(!Number.isSafeInteger(d.quantidade)||d.quantidade<0))return json({error:"Quantidade inválida"},400);
  await db().batch([stmt("INSERT INTO records(workspace,tenant,kind,id,data) VALUES (?,?,?,?,?)",s.workspace,s.tenant,k,id,JSON.stringify(data)),event(s,"criar",k+"/"+id,data)]);return json({ok:true,id});
 }
 if(b.op==="edit"&&!["ordens","pecas"].includes(k)){
  const old=await getRecord(s,k,id);if(!old)return json({error:"Registro ausente"},404);
  const r=await db().batch([update(s,k,id,{...old.data,...d},old.rev),event(s,"editar",k+"/"+id,d)]);return r[0].meta.changes?json({ok:true}):json({error:"Conflito"},409);
 }
 return json({error:"Operação inválida"},400);
 }catch(e){console.error(e);return json({error:e instanceof Error&&/Estoque insuficiente|Pagamento excede saldo|UNIQUE constraint/.test(e.message)?e.message:"Não foi possível concluir a operação"},409)}
}
