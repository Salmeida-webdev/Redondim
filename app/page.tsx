"use client";
import {useEffect,useMemo,useState,type FormEvent} from "react";
import {Activity,ArrowDownToLine,ArrowLeft,ArrowRight,BarChart3,CalendarDays,Car,Check,CheckCircle2,ChevronDown,ChevronRight,ClipboardCheck,ClipboardList,Clock3,FileText,Filter,Home,LayoutDashboard,LogOut,Menu,MessageCircle,Package,PanelLeftClose,Plus,Printer,Search,Settings,ShieldCheck,SlidersHorizontal,Users,Wallet,Warehouse, Wrench, X, Zap, Bell, Bike, UserRound, CircleDollarSign, Boxes, Camera, Bot, RefreshCw, Send, ChartNoAxesCombined, CircleHelp, Play, Square, Gauge, Building2, type LucideIcon} from "lucide-react";
import {roles,companies,type Role} from "../lib/seed";
import {Brand,Landing,RolePicker} from "./public-ui";
import {AgentPanel} from "./agent-panel";
import {loadOffline,saveOffline,enqueue,queueAll,dequeue,clearOffline,offlineEnabled,scopeOf} from "../lib/offline";
import {InstallPwa} from "./install-pwa";
import {WorkshopLanding} from "./workshop-landing";
import {AccountForm} from "./account-form";
import {Dictation} from "./dictation";
type Rec={id:string;kind:string;data:Record<string,any>;rev:number};
type State={times?:{order_id:string;mechanic:string;elapsed:number;started:number|null}[];publicSlug?:string|null;accountId?:string|null;subjectId?:string|null;role:Role;tenant:string;workspace:string;companies:(typeof companies[number]&{settings?:{descricao?:string;horario?:string}})[];records:Rec[];events:any[];photos?:{id:string;order_id:string}[]};
const sections:Record<string,{label:string;icon:LucideIcon;group:string;sing:string}>={
 visao:{label:"Visão geral",icon:LayoutDashboard,group:"Workspace",sing:""},
 ordens:{label:"Ordens de serviço",icon:ClipboardList,group:"Operação",sing:"Ordem de serviço"},
 agenda:{label:"Agenda",icon:CalendarDays,group:"Operação",sing:"Agendamento"},
 producao:{label:"Produção",icon:SlidersHorizontal,group:"Operação",sing:""},
 inspecoes:{label:"Inspeções",icon:ClipboardCheck,group:"Operação",sing:"Inspeção"},
 orcamentos:{label:"Orçamentos",icon:FileText,group:"Operação",sing:"Orçamento"},
 clientes:{label:"Clientes",icon:Users,group:"Cadastros",sing:"Cliente"},
 veiculos:{label:"Veículos",icon:Car,group:"Cadastros",sing:"Veículo"},
 equipe:{label:"Equipe",icon:UserRound,group:"Cadastros",sing:"Profissional"},
 servicos:{label:"Serviços",icon:Wrench,group:"Cadastros",sing:"Serviço"},
 boxes:{label:"Boxes",icon:Warehouse,group:"Cadastros",sing:"Box"},
 pecas:{label:"Estoque",icon:Package,group:"Gestão",sing:"Peça"},
 fornecedores:{label:"Fornecedores",icon:Building2,group:"Gestão",sing:"Fornecedor"},
 compras:{label:"Compras",icon:Boxes,group:"Gestão",sing:"Compra"},
 requisicoes:{label:"Requisições",icon:ClipboardList,group:"Gestão",sing:"Requisição"},
 financeiro:{label:"Financeiro",icon:Wallet,group:"Gestão",sing:"Lançamento"},
 comissoes:{label:"Comissões",icon:CircleDollarSign,group:"Gestão",sing:"Comissão"},
 garantias:{label:"Garantias",icon:ShieldCheck,group:"Gestão",sing:"Garantia"},
 relatorios:{label:"Relatórios",icon:BarChart3,group:"Gestão",sing:""},
 mensagens:{label:"Mensagens",icon:MessageCircle,group:"Workspace",sing:"Mensagem"},
 assistente:{label:"Assistente",icon:Bot,group:"Workspace",sing:""},
 notificacoes:{label:"Notificações",icon:Bell,group:"Workspace",sing:"Notificação"},
 configuracoes:{label:"Configurações",icon:Settings,group:"Workspace",sing:""},
 auditoria:{label:"Auditoria",icon:ShieldCheck,group:"Workspace",sing:""},
 portal:{label:"Portal do cliente",icon:UserRound,group:"Workspace",sing:""},
};
const allowed:Record<Role,string[]>={"Proprietário SaaS":["*"],"Proprietário":["*"],"Gerente":["*"],"Consultor":["visao","ordens","agenda","producao","inspecoes","orcamentos","clientes","veiculos","servicos","boxes","mensagens","notificacoes","assistente"],"Mecânico":["visao","ordens","producao","inspecoes","pecas","servicos","mensagens","assistente","configuracoes"],"Estoquista":["visao","pecas","fornecedores","compras","requisicoes","ordens","assistente"],"Financeiro":["visao","financeiro","comissoes","ordens","relatorios","assistente"],"Cliente":["portal","ordens","agenda","orcamentos","veiculos","garantias","mensagens","assistente"]};
const money=(n:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((n||0)/100);
const photo=(n:string)=>"/images/"+n+".webp";
function servicePhoto(name:string):string|null{
 const n=String(name||"").toLowerCase();
 if(/freio|pastilha|disco/.test(n))return "service-wide-0";
 if(/diagnóstico|eletrôn|elétric/.test(n))return "service-wide-1";
 if(/suspens|amortec/.test(n))return "service-wide-2";
 if(/óleo|preventiva|revisão|motor/.test(n))return "service-wide-3";
 if(/alinhamento|pneu/.test(n))return "atelier-wide-0";
 if(/condicionado|climatiza/.test(n))return "atelier-wide-1";
 return null;
}
const moduleInfo:Record<string,{image?:string;description:string}>={
 ordens:{image:"hero-workshop-sm",description:"Serviços e etapas em andamento"},
 agenda:{image:"workshop-wide-3",description:"Horários e entradas de veículos"},
 producao:{image:"atelier-wide-2",description:"Acompanhamento por etapa"},
 inspecoes:{image:"service-wide-1",description:"Checklists e evidências"},
 orcamentos:{description:"Itens e aprovações"},
 clientes:{description:"Cadastros e contatos"},
 veiculos:{description:"Veículos e placas"},
 equipe:{description:"Profissionais da oficina"},
 servicos:{image:"service-wide-3",description:"Catálogo de serviços"},
 boxes:{description:"Disponibilidade dos espaços"},
 pecas:{image:"workshop-wide-2",description:"Peças e saldos"},
 fornecedores:{description:"Contatos comerciais"},
 compras:{description:"Entradas de materiais"},
 requisicoes:{description:"Solicitações de peças"},
 financeiro:{description:"Receitas e despesas"},
 comissoes:{description:"Valores por profissional"},
 garantias:{description:"Cobertura dos serviços"}
};
// Record cards show their own data. Workshop photography is reserved for contextual sections.
function recordPhoto(_r:Rec):string|null{return null}
const dateLabel=(d:string)=>d?new Date(d.slice(0,10)+"T12:00:00").toLocaleDateString("pt-BR"):"—";
const today=()=>new Date().toISOString().slice(0,10);
async function call(path:string,body?:unknown):Promise<any>{const r=await fetch("/api/"+path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});let j:any;try{j=await r.json()}catch{throw new Error("Não foi possível acessar o serviço. Tente novamente.")}if(!r.ok)throw new Error(j.error||"Falha na operação");return j}
function Btn({children,onClick,secondary=false}:{children:React.ReactNode;onClick:()=>void;secondary?:boolean}){return <button className={secondary?"btn secondary":"btn"} onClick={onClick}>{children}</button>}
function Status({value}:{value:string}){return <span className={"status "+(["Entregue","Disponível","Concluída","Ativa","Pago"].includes(value)?"good":["Aguardando peças","Recusado"].includes(value)?"bad":["Aguardando aprovação","Solicitada"].includes(value)?"warn":"")}>{value||"Ativo"}</span>}
export default function Page(){
 const [offlineReady,OfflineReady]=useState(false),[pending,Pending]=useState(0),[online,Online]=useState(true);
 const [limit,Limit]=useState(24);
 const [printType,PrintType]=useState("Ordem de serviço");
 const [calendarDate,CalendarDate]=useState(()=>new Date().toISOString().slice(0,10));
 const [state,S]=useState<State|null>(null),[screen,go]=useState("landing"),[modal,M]=useState(""),[role,R]=useState<Role>("Proprietário"),[tenant,T]=useState("auto"),[pass,P]=useState("redondim2026"),[busy,B]=useState(false),[error,E]=useState(""),[notice,N]=useState(""),[query,Q]=useState(""),[filter,F]=useState("Todos"),[selected,Sel]=useState<Rec|null>(null),[mobile,MenuOpen]=useState(false),[form,Form]=useState<Record<string,any>>({}),[chat,Chat]=useState<string[]>([]),[msg,Msg]=useState(""),[step,Step]=useState(0);
 useEffect(()=>{
  Online(navigator.onLine);
  if(new URLSearchParams(location.search).get("area")==="mecanico"){R("Mecânico");M("login")}
  call("state").then(s=>{S(s);T(s.tenant);R(s.role);go(s.role==="Cliente"?"portal":"visao")}).catch(async()=>{
   if(!navigator.onLine){try{const c=await loadOffline();if(c&&c.expires>Date.now()){S(c.state);T(c.state.tenant);R(c.state.role);go("visao");OfflineReady(true)}}catch{}}
  });
  if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
  const change=()=>Online(navigator.onLine);window.addEventListener("online",change);window.addEventListener("offline",change);
  return()=>{window.removeEventListener("online",change);window.removeEventListener("offline",change)};
 },[]);
 const reload=async()=>{const s=await call("state");S(s);return s};
 const login=async(r:Role=role,t=tenant,reset=false)=>{B(true);E("");try{const session=await call("session",{role:r,tenant:t,password:pass,reset});S(session.state||await call("state"));R(r);T(t);M("");go(r==="Cliente"?"portal":"visao");MenuOpen(false);N("Sessão iniciada")}catch(e:any){E(e.message)}finally{B(false)}};
 const command=async(op:string,kind:string,id:string|undefined,data:Record<string,any>)=>{
  if(!navigator.onLine){
   if(state&&id&&op==="inspect"&&await offlineEnabled(scopeOf(state))){
    await enqueue({id:crypto.randomUUID(),scope:scopeOf(state),kind:"inspect",order:id,data,at:Date.now()});
    Pending(n=>n+1);M("");N("Inspeção guardada neste dispositivo");return state;
   }
   E("Sem conexão. Ative o uso offline do mecânico nas configurações antes de sair da rede.");return null;
  }
  B(true);E("");try{await call("command",{op,kind,id,data});let s=await reload();M("");Sel(null);N("Alteração salva");return s}catch(e:any){E(e.message);return null}finally{B(false)}};
 useEffect(()=>{
  if(!state)return;
  let active=true;
  const scope=scopeOf(state);
  const sync=async()=>{
   try{
    const enabled=await offlineEnabled(scope);if(!active)return;OfflineReady(enabled);
    if(enabled&&navigator.onLine)await saveOffline(state);
    const items=(await queueAll()).filter(q=>q.scope===scope).sort((a,b)=>a.at-b.at);if(!active)return;Pending(items.length);
    if(!navigator.onLine||!items.length)return;
    // Verify the live session before transmitting any locally stored data.
    const live=await call("state");if(scopeOf(live)!==scope)return;
    let changed=false;
    for(const q of items){
     try{
      if(q.kind==="inspect")await call("command",{op:"inspect",kind:"inspecoes",id:q.order,data:{...q.data,clientId:q.id}});
      else{const f=new FormData();f.append("order",q.order);f.append("clientId",q.id);f.append("file",q.file!,q.filename||"foto.jpg");const r=await fetch("/api/photo",{method:"POST",body:f});if(!r.ok)throw Error()}
      await dequeue(q.id);changed=true;
     }catch{if(active)N("Sincronização pendente. Verifique a conexão e tente novamente.");break}
    }
    if(changed&&active){S(await call("state"));N("Dados offline sincronizados")}
   }catch{}
  };
  sync();window.addEventListener("online",sync);
  return()=>{active=false;window.removeEventListener("online",sync)};
 },[state,online]);
 const enableOffline=async()=>{
  if(!state||state.role!=="Mecânico")return;
  if(offlineReady){if(!confirm("Desativar o modo offline e apagar os dados locais pendentes?"))return;await clearOffline();OfflineReady(false);Pending(0)}
  else{if(!confirm("Guardar ordens e inspeções neste dispositivo para uso offline? Use apenas um dispositivo confiável."))return;await saveOffline(state);OfflineReady(true)}
 };
 const open=(m:string,f:Record<string,any>={})=>{E("");Form(f);M(m);Step(0)};
 const nav=(n:string)=>{go(n);Q("");F("Todos");MenuOpen(false);M("");Sel(null)};
 const rows=(kind:string)=>state?.records.filter(r=>r.kind===kind)||[];
 const orderName=(id:string)=>rows("veiculos").find(v=>v.id===id)?.data.nome||"Veículo";
 const orders=rows("ordens"), active=orders.filter(r=>!["Entregue","Recusado"].includes(r.data.status));
 const current=screen==="producao"?"ordens":screen==="portal"||screen==="orcamentos"?"ordens":screen;
 const list=rows(current).filter(r=>(screen!=="orcamentos"||r.data.status==="Aguardando aprovação")&&JSON.stringify(r.data).toLowerCase().includes(query.toLowerCase())&&(filter==="Todos"||r.data.status===filter));
 const company:(typeof companies[number]&{settings?:{descricao?:string;horario?:string}})=(state?.companies||companies).find(c=>c.id===(state?.tenant||tenant))||companies[0];
 const roleList=state?Object.keys(sections).filter(k=>allowed[state.role].includes("*")||allowed[state.role].includes(k)):[];
 const groups=["Workspace","Operação","Cadastros","Gestão"];
 const clickOrder=(r:Rec)=>{Sel(r);open("detail")};
 const startLogin=(r:Role="Proprietário",t?:string)=>{R(r);T(t||state?.tenant||"auto");P("redondim2026");open("login")};
 const submitForm=async(e:FormEvent)=>{e.preventDefault();if(modal==="login"){await login();return}
  if(modal==="request"){if(!state){B(true);try{await call("session",{role:"Cliente",tenant,password:"redondim2026"});await reload()}catch(e:any){E(e.message);B(false);return}B(false)}
   await command("request","agenda",undefined,form);return}
  if(modal==="adjust"&&selected){await command("adjust","pecas",selected.id,{quantidade:Number(form.quantidade),motivo:form.motivo});return}
  if(modal==="settings"){await command("settings","ordens",undefined,form);return}
  if(modal==="record")return;
  if(modal==="quality"&&selected){await command("quality","ordens",selected.id,form);return}
  if(modal==="assign"&&selected){await command("assign","ordens",selected.id,form);return}
  if(modal==="inspect"&&selected){await command("inspect","inspecoes",selected.id,form);return}
  if(modal==="approval"&&selected){const accepted=(selected.data.itens||[]).map((_:any,i:number)=>i).filter((i:number)=>form["accept"+i]!==false);await command("approve","ordens",selected.id,{accepted});return}
  if(modal==="quote"&&selected){const itens=String(form.itens||"").split("\n").filter(Boolean).map((line:string)=>{let [nome,valor]=line.split("|");return {nome:nome.trim(),cents:Math.round(Number((valor||"").replace(",","."))*100)}});await command("quote","ordens",selected.id,{itens});return}
  if(modal==="pay"&&selected){await command("pay","ordens",selected.id,{cents:Math.round(Number(String(form.valor).replace(",","."))*100),method:form.method||"Pix",key:form.key});return}
  if(modal==="consume"&&selected){await command("consume","ordens",selected.id,{part:form.part,quantity:Number(form.quantity||1)});return}
  if(modal==="advance"&&selected){await command("advance","ordens",selected.id,{status:form.status,garantiaDias:Number(form.garantiaDias||90),proximaRevisao:form.proximaRevisao});return}
  if(modal==="new"||modal==="edit"){
   let d={...form};if("valor" in d)d.valor=Math.round(Number(String(d.valor).replace(",","."))*100);if("quantidade" in d)d.quantidade=Number(d.quantidade);
   if(current==="ordens"&&modal==="new"){d.nome=orderName(d.veiculo);d.itens=[];d.mecanico=d.mecanico||(state?.accountId?"":"e1");d.box=d.box||(state?.accountId?"":"b1")}
   await command(modal==="new"?"create":"edit",current,modal==="edit"?selected?.id:undefined,d)
  }
 };
 const field=(key:string,label:string,type="text",options?:{id:string;label:string}[])=> <label className="field" key={key}><span>{label}</span>{options?<select required value={form[key]||""} onChange={e=>Form({...form,[key]:e.target.value})}><option value="">Selecione</option>{options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>:type==="textarea"?<textarea required value={form[key]||""} onChange={e=>Form({...form,[key]:e.target.value})}/>:<input required type={type} step={type==="number"?"any":undefined} value={form[key]??""} onChange={e=>Form({...form,[key]:e.target.value})}/>}</label>;
 const opts=(k:string)=>rows(k).map(r=>({id:r.id,label:r.data.nome||r.id}));
 const statuses=Array.from(new Set(rows("ordens").map(r=>r.data.status))) as string[];
 const next:Record<string,string[]>={"Agendada":["Inspeção"],"Inspeção":["Aguardando aprovação"],"Em execução":["Aguardando peças","Qualidade"],"Aguardando peças":["Em execução"],"Qualidade":["Concluída","Em execução"],"Concluída":["Entregue"]};
 const exportCsv=()=>{let data=orders.map(r=>[r.data.numero,r.data.nome,r.data.status,r.data.total/100]);let blob=new Blob(["\ufeff"+[["OS","Veículo","Status","Valor"],...data].map(row=>row.map(v=>'"'+String(v??"").replaceAll('"','""')+'"').join(";")).join("\n")],{type:"text/csv;charset=utf-8"});let a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="redondim-ordens.csv";a.click();URL.revokeObjectURL(a.href)};
 const CardOrder=({r}:{r:Rec})=>{const stages=["Agendada","Inspeção","Aguardando aprovação","Em execução","Qualidade","Entregue"];const currentStage=r.data.status==="Aguardando peças"?3:stages.indexOf(r.data.status);return <button className="orderCard textRecord orderSummary" onClick={()=>clickOrder(r)}><div className="recordBody"><div className="cardTop"><span className="eyebrow">OS #{r.data.numero}</span><Status value={r.data.status}/></div><h3>{r.data.nome}</h3><p>{r.data.servico||"Serviço de oficina"}</p><div className="stageMeter" aria-label={"Etapa: "+r.data.status}>{stages.map((stage,i)=><span key={stage} className={i<=currentStage?"filled":""}/>)}</div><div className="cardFoot"><span>{dateLabel(r.data.date)}</span><strong>{money(r.data.total)}</strong></div></div></button>};
 if(screen==="landing"&&typeof window!=="undefined"){const slug=new URLSearchParams(location.search).get("oficina");if(slug)return <><WorkshopLanding slug={slug} login={()=>open("accountLogin")}/>{modalUI()}</>}
 if(screen==="landing")return <><Landing login={startLogin} request={name=>open("request",{nome:name,date:today(),hora:"09:00"})}/>{modalUI()}</>;
 function modalUI(){return modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)M("")}}><section className={modal==="login"?"dialog loginDialog":"dialog"} role="dialog" aria-modal="true"><button className="close" onClick={()=>M("")} aria-label="Fechar"><X size={20}/></button>
  <div className="kicker"><span/> REDONDIM</div>
  <h2>{{login:"Acessar plataforma",request:"Solicitar atendimento",detail:"Ordem #"+(selected?.data.numero||""),new:"Novo · "+(sections[current]?.sing||"Registro"),edit:"Editar registro",quote:"Preparar orçamento",pay:"Registrar pagamento",consume:"Baixar peças",advance:"Alterar etapa",photo:"Fotografia da inspeção",inspect:"Checklist de inspeção",approval:"Aprovar orçamento",record:"Detalhes do registro",settings:"Dados da oficina",quality:"Controle de qualidade",assign:"Atribuir profissional e box",accountLogin:"Entrar na conta",register:"Cadastrar oficina",createUser:"Criar acesso",adjust:"Ajustar estoque",part:"Detalhes da peça"}[modal]||"Redondim"}</h2>
  {error&&<div className="error" role="alert">{error}</div>}
  {["accountLogin","register","createUser"].includes(modal)&&<AccountForm key={modal} mode={modal==="accountLogin"?"login":modal==="register"?"register":"create-user"} subjects={{clientes:opts("clientes"),equipe:opts("equipe")}} onMode={m=>open(m==="login"?"accountLogin":"register")} onDone={j=>{if(j.state){S(j.state);R(j.state.role);T(j.state.tenant);go(j.state.role==="Cliente"?"portal":"visao");M("");N("Sessão iniciada")}else if(modal==="register"){open("accountLogin");N("Oficina cadastrada. Entre com sua conta.")}else{M("");N("Acesso criado")}}}/>}
  {["accountLogin","register","createUser"].includes(modal)?null:modal==="part"&&selected?<><div className="detailHero"><div><h3>{selected.data.nome}</h3><p>{selected.data.quantidade} unidades disponíveis</p></div></div><p>Preço · {money(selected.data.valor)}</p>{state&&["Estoquista","Gerente","Proprietário","Proprietário SaaS"].includes(state.role)&&<Btn onClick={()=>open("adjust",{quantidade:selected.data.quantidade})}>Ajustar saldo</Btn>}</>:modal==="record"&&selected?<><div className="detailHero"><div><h3>{selected.data.nome}</h3><Status value={selected.data.status}/></div></div><p>{dateLabel(selected.data.date)} {selected.data.hora}</p>{selected.data.checks&&Object.entries(selected.data.checks).map(([k,v])=><p key={k}>{k} · {String(v)}</p>)}<div className="dialogActions">{screen==="agenda"&&!selected.data.ordem&&state?.role!=="Cliente"&&<Btn onClick={()=>command("book","agenda",selected.id,{})}>Converter em OS</Btn>}{screen==="compras"&&!selected.data.recebido&&<Btn onClick={()=>command("receive","compras",selected.id,{})}>Receber compra</Btn>}<Btn secondary onClick={()=>window.print()}><Printer size={16}/> Imprimir</Btn></div></>:modal==="detail"&&selected?<><div className="detailHero"><div><h3>{selected.data.nome}</h3><Status value={selected.data.status}/></div></div><p>Valor total <strong>{money(selected.data.total)}</strong></p><p>Serviço · {selected.data.servico}</p><p>Data · {dateLabel(selected.data.date)}</p>
   <div className="dialogActions">
   {state&&["Gerente","Proprietário","Proprietário SaaS","Consultor"].includes(state.role)&&!["Entregue","Recusado"].includes(selected.data.status)&&<Btn secondary onClick={()=>open("assign",{mecanico:selected.data.mecanico||"",box:selected.data.box||""})}>Atribuir equipe</Btn>}
   {state&&["Mecânico","Gerente","Proprietário","Proprietário SaaS"].includes(state.role)&&selected.data.status==="Em execução"&&<Btn secondary onClick={()=>command("time","ordens",selected.id,{action:state.times?.some(t=>t.order_id===selected.id&&t.started)?"pause":"start"})}>{state.times?.some(t=>t.order_id===selected.id&&t.started)?"Pausar cronômetro":"Iniciar cronômetro"}</Btn>}
   {state&&["Gerente","Proprietário","Proprietário SaaS"].includes(state.role)&&selected.data.status==="Qualidade"&&<Btn secondary onClick={()=>open("quality")}>Checklist de qualidade</Btn>}
   {state?.role==="Cliente"&&selected.data.status==="Aguardando aprovação"&&<><Btn onClick={()=>open("approval")}>Revisar e aprovar</Btn><Btn secondary onClick={()=>command("reject","ordens",selected.id,{})}>Recusar</Btn></>}
   {state&&["Proprietário SaaS","Proprietário","Gerente","Consultor"].includes(state.role)&&["Agendada","Inspeção","Em execução","Aguardando aprovação"].includes(selected.data.status)&&<Btn secondary onClick={()=>open("quote",{itens:"Mão de obra | 120,00"})}>Orçamento</Btn>}
   {state&&state.role!=="Cliente"&&next[selected.data.status]?.length>0&&allowed[state.role].includes("*")&&<Btn onClick={()=>open("advance",{status:next[selected.data.status][0]})}>Alterar etapa</Btn>}
   {state&&["Mecânico","Consultor"].includes(state.role)&&next[selected.data.status]?.length>0&&<Btn onClick={()=>open("advance",{status:next[selected.data.status][0]})}>Alterar etapa</Btn>}
   {state&&["Proprietário SaaS","Proprietário","Gerente","Financeiro"].includes(state.role)&&<Btn secondary onClick={()=>open("pay",{valor:String((selected.data.total||0)/100),method:"Pix",key:crypto.randomUUID()})}>Pagamento</Btn>}
   {state&&["Proprietário SaaS","Proprietário","Gerente","Estoquista"].includes(state.role)&&<Btn secondary onClick={()=>open("consume")}>Baixa de peça</Btn>}
   {state&&["Proprietário SaaS","Proprietário","Gerente","Mecânico","Consultor"].includes(state.role)&&<><Btn secondary onClick={()=>open("inspect")}>Checklist</Btn><Btn secondary onClick={()=>open("photo")}>Anexar foto</Btn></>}
   <Btn secondary onClick={()=>window.print()}><Printer size={16}/> Imprimir</Btn></div>
   <label className="field printControls">Documento<select value={printType} onChange={e=>PrintType(e.target.value)}>{["Ordem de serviço","Orçamento","Ficha de entrada","Relatório de execução","Termo de garantia","Comprovante de pagamento"].map(t=><option key={t}>{t}</option>)}</select></label>
   {state?.photos?.some(p=>p.order_id===selected.id)&&<div className="photoList">{state.photos.filter(p=>p.order_id===selected.id).map(p=><img key={p.id} src={"/api/photo/"+p.id} alt="Foto da inspeção"/>)}</div>}
   {selected.data.itens?.length>0&&<div className="detailList">{selected.data.itens.map((i:any,k:number)=><p key={k}>{i.nome} · {money(i.cents)}</p>)}</div>}</>:modal==="photo"&&selected?<form onSubmit={async e=>{e.preventDefault();let fd=new FormData(e.currentTarget);fd.append("order",selected.id);B(true);try{
   if(!navigator.onLine&&state){if(!await offlineEnabled(scopeOf(state)))throw Error("Ative o modo offline antes de sair da rede.");const file=fd.get("file");if(!(file instanceof File)||file.size>4*1024*1024)throw Error("Envie uma foto de até 4 MB.");await enqueue({id:crypto.randomUUID(),scope:scopeOf(state),kind:"photo",order:selected.id,file,filename:file.name,at:Date.now()});Pending(n=>n+1);M("");N("Foto guardada para sincronização");return}
let r=await fetch("/api/photo",{method:"POST",body:fd});if(!r.ok)throw Error(((await r.json()) as any).error);M("");await reload();N("Foto anexada")}catch(e:any){E(e.message)}finally{B(false)}}}><label className="field">Foto<input name="file" type="file" accept="image/png,image/jpeg,image/webp" capture="environment" required/></label><button className="btn" disabled={busy}>Enviar</button></form>:
  <form onSubmit={submitForm}>
   {modal==="adjust"&&<>{field("quantidade","Saldo atual","number")}{field("motivo","Motivo do ajuste","textarea")}</>}
   {modal==="settings"&&<>{field("nome","Nome da oficina")}{field("descricao","Apresentação","textarea")}{field("horario","Horário de funcionamento")}</>}
   {modal==="login"&&<><p className="loginIntro">Escolha seu perfil e a oficina para abrir o painel.</p><div className="field"><span>Perfil de acesso</span><RolePicker role={role} choose={r=>{R(r);P("redondim2026");E("")}}/></div><label className="field">Oficina<select value={tenant} onChange={e=>T(e.target.value)}>{companies.map(c=><option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label className="field">Login demonstrativo<input readOnly value={role.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ /g,".")+"@demo.redondim"}/></label><label className="field">Senha<input type="password" autoComplete="current-password" value={pass} onChange={e=>P(e.target.value)} required/></label><button type="button" className="btn secondary" onClick={()=>open("accountLogin")}>Entrar com conta cadastrada</button><button type="button" className="btn secondary" onClick={()=>open("register")}>Cadastrar oficina</button></>}
   {modal==="request"&&<>{field("nome","Serviço solicitado")}{field("date","Data","date")}{field("hora","Horário","time")}</>}
   {(modal==="new"||modal==="edit")&&<>{field("nome","Nome ou descrição")}{["agenda","ordens"].includes(current)&&<>{field("cliente","Cliente","text",opts("clientes"))}{field("veiculo","Veículo","text",opts("veiculos"))}{field("date","Data","date")}{current==="ordens"&&<>{field("mecanico","Profissional","text",opts("equipe"))}{field("box","Box","text",opts("boxes"))}</>}</>}{current==="agenda"&&field("hora","Horário","time")}{current==="compras"&&<>{field("peca","Peça","text",opts("pecas"))}{field("quantidade","Quantidade","number")}{field("fornecedor","Fornecedor","text",opts("fornecedores"))}</>}{current==="veiculos"&&<>{field("placa","Placa")}{field("cliente","Cliente","text",opts("clientes"))}</>}{current==="clientes"&&<>{field("telefone","Telefone","tel")}{field("email","E-mail","email")}</>}{["pecas","servicos","financeiro","compras"].includes(current)&&field("valor","Valor em reais","number")}{current==="pecas"&&field("quantidade","Quantidade","number")}{current==="financeiro"&&<label className="field">Tipo<select value={form.tipo||"Despesa"} onChange={e=>Form({...form,tipo:e.target.value})}><option>Despesa</option><option>Receita</option></select></label>}{current==="financeiro"&&field("date","Data","date")}</>}
   {modal==="assign"&&<>{field("mecanico","Profissional","text",opts("equipe"))}{field("box","Box","text",opts("boxes"))}</>}
   {modal==="quality"&&<>{["Serviços conferidos","Teste realizado","Segurança verificada","Limpeza conferida"].map(k=><label className="field" key={k}><span><input type="checkbox" required checked={!!form[k]} onChange={e=>Form({...form,[k]:e.target.checked})}/> {k}</span></label>)}{field("observacoes","Observações","textarea")}</>}
   {modal==="inspect"&&<>{["Pneus","Freios","Óleo","Luzes","Suspensão","Carroceria"].map(k=><label className="field" key={k}>{k}<select value={form[k]||"Não verificado"} onChange={e=>Form({...form,[k]:e.target.value})}>{["Não verificado","OK","Atenção"].map(v=><option key={v}>{v}</option>)}</select></label>)}{field("observacoes","Observações","textarea")}<Dictation onText={text=>Form(old=>({...old,observacoes:((old.observacoes||"")+" "+text).trim().slice(0,2000)}))}/></>}
   {modal==="approval"&&selected&&<div>{(selected.data.itens||[]).map((i:any,k:number)=><label className="field" key={k}><span><input type="checkbox" style={{width:"auto"}} checked={form["accept"+k]!==false} onChange={e=>Form({...form,["accept"+k]:e.target.checked})}/> {i.nome} · {money(i.cents)}</span></label>)}</div>}
   {modal==="quote"&&<>{field("itens","Um item por linha, no formato Serviço | 120,00","textarea")}</>}
   {modal==="pay"&&<>{field("valor","Valor em reais","number")}<label className="field">Forma<select value={form.method||"Pix"} onChange={e=>Form({...form,method:e.target.value})}>{["Pix","Cartão","Dinheiro"].map(x=><option key={x}>{x}</option>)}</select></label></>}
   {modal==="consume"&&<>{field("part","Peça","text",opts("pecas"))}{field("quantity","Quantidade","number")}</>}
   {modal==="advance"&&<>{field("status","Próxima etapa","text",(next[selected?.data.status||""]||[]).map(s=>({id:s,label:s})))}{form.status==="Entregue"&&<>{field("garantiaDias","Garantia em dias","number")}{field("proximaRevisao","Próxima revisão","date")}</>}</>}
   <button className="btn submit" disabled={busy}>{busy?(modal==="login"?"Abrindo painel…":"Processando…"):modal==="login"?"Acessar painel":"Salvar"} <ArrowRight size={17}/></button>
  </form>}
 </section></div>}
 const isDash=screen==="visao",isOrder=["ordens","portal","orcamentos"].includes(screen);
 const total=orders.reduce((a,r)=>a+(r.data.paid||0),0);
 const stats=[
 {label:"Ordens em andamento",value:active.length,icon:ClipboardList,go:"ordens",tone:"red"},
 {label:"Aguardando aprovação",value:active.filter(r=>r.data.status==="Aguardando aprovação").length,icon:FileText,go:"orcamentos",tone:"mint"},
 {label:"Agendamentos",value:rows("agenda").length,icon:CalendarDays,go:"agenda",tone:"purple"},
 {label:"Recebido no histórico",value:money(total),icon:Wallet,go:"financeiro",tone:"gold"}
 ].filter(x=>roleList.includes(x.go));
 const modules=roleList.filter(k=>!["visao","portal","assistente","auditoria","configuracoes","notificacoes","mensagens","relatorios"].includes(k));
 const monthly=Array.from({length:6},(_,i)=>{let d=new Date();d.setDate(1);d.setMonth(d.getMonth()-5+i);let key=d.toISOString().slice(0,7);return {label:d.toLocaleDateString("pt-BR",{month:"short"}).replace(".",""),v:orders.filter(r=>r.data.date?.startsWith(key)).reduce((a,r)=>a+(r.data.paid||0),0)}});
 const max=Math.max(1,...monthly.map(m=>m.v));

 const genericCard=(r:Rec)=>{const im=recordPhoto(r),d=r.data;const details:[string,string][]=[];
  if(d.placa)details.push(["Placa",d.placa]);
  if(d.km!=null)details.push(["Quilometragem",Number(d.km).toLocaleString("pt-BR")+" km"]);
  if(d.telefone)details.push(["Telefone",d.telefone]);
  if(d.email)details.push(["E-mail",d.email]);
  if(d.cargo)details.push(["Função",d.cargo]);
  if(d.date)details.push(["Data",dateLabel(d.date)+(d.hora?" · "+d.hora:"")]);
  if(d.quantidade!=null)details.push(["Disponível",d.quantidade+" un."]);
  if(d.limite!=null)details.push(["Estoque mínimo",d.limite+" un."]);
  if(d.duracao)details.push(["Duração",d.duracao+" min"]);
  return <button className={im?"recordCard photoRecord":"recordCard textRecord"} key={r.id} onClick={()=>{Sel(r);if(screen==="comissoes")open("record");else if(screen==="pecas")open("part");else if(screen==="agenda"||screen==="compras"||screen==="inspecoes")open("record");else open("edit",{...r.data,valor:r.data.valor!=null?String(r.data.valor/100):undefined})}}>
  {im&&<img loading="lazy" decoding="async" src={photo(im)} alt=""/>}<div className="recordBody"><div className="recordHeading"><h3>{d.nome||r.id}</h3>{d.status&&<Status value={d.status}/>}</div>
  {details.length>0&&<dl className="recordDetails">{details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  {d.valor!=null&&<div className="recordPrice">{money(d.valor)}</div>}</div></button>};
 return <div className="appShell">
  {mobile&&<button className="scrim" onClick={()=>MenuOpen(false)} aria-label="Fechar menu"/>}
  <aside className={"sidebar "+(mobile?"show":"")}>
   <div className="sideBrand"><Brand light/><button className="sideClose" onClick={()=>MenuOpen(false)} aria-label="Fechar menu"><PanelLeftClose size={19}/></button></div>
   <div className="companySwitch"><Building2 size={20}/><div><small>OFICINA ATIVA</small><strong>{company.name}</strong></div><button aria-label="Trocar oficina ou perfil" onClick={()=>startLogin(state?.role)}><ChevronDown size={18}/></button></div>
   <div className="sideNav">{groups.map(g=>{let items=roleList.filter(k=>sections[k].group===g);return items.length>0&&<div className="navGroup" key={g}><small>{g}</small>{items.map(k=>{let Icon=sections[k].icon;return <button key={k} className={screen===k?"active":""} onClick={()=>nav(k)}><Icon size={19}/>{sections[k].label}</button>})}</div>})}</div>
   <div className="sideBottom"><div className="avatar"><UserRound size={19}/></div><div><strong>{state?.role}</strong><small>Sessão de trabalho</small></div><button aria-label="Sair" onClick={async()=>{await call("logout",{});await clearOffline().catch(()=>{});OfflineReady(false);Pending(0);S(null);go("landing");M("")}}><LogOut size={19}/></button></div>
  </aside>
  <main className="main">
   <header className="appHeader"><button className="menuButton" onClick={()=>MenuOpen(true)} aria-label="Abrir menu"><Menu size={23}/></button><div className="crumb">Redondim <ChevronRight size={15}/> <strong>{sections[screen]?.label||"Workspace"}</strong></div>{(!online||pending>0)&&<span role="status" className="status warn">{!online?"Offline":"Online"} · {pending} pendente(s)</span>}<div className="headerTools"><button onClick={()=>{open(state?.accountId?"accountLogin":"login")}} title="Trocar perfil"><UserRound size={19}/></button><button onClick={()=>{go("landing");M("")}} title="Página pública"><Home size={19}/></button></div></header>
   <div className="content">
    {isDash?<><div className="pageTitle"><div><div className="kicker"><span/> {company.name.toUpperCase()}</div><h1>Visão da oficina</h1><p>Acompanhe a operação e acesse seus espaços de trabalho.</p></div><Btn secondary onClick={async()=>{await reload();N("Dados atualizados")}}><RefreshCw size={17}/> Atualizar</Btn></div>
     <section className="dashboardHero"><div><div className="kicker"><span/> OPERAÇÃO</div><h2>O trabalho em andamento</h2><p>Ordens, equipe e agenda em um só lugar.</p><Btn onClick={()=>nav("ordens")}>Ver ordens <ArrowRight size={17}/></Btn></div><img src={photo(company.id==="moto"?"workshop-wide-1":"workshop-wide-0")} alt="Mecânico trabalhando na oficina"/></section>
     <div className="metrics">{stats.map(({label,value,icon:Icon,go,tone})=><button className={"metric metric-"+tone} key={label} onClick={()=>nav(go)}><small>{label}</small><strong>{value}</strong></button>)}</div>
     <div className="dashGrid"><section className="panel"><div className="panelHead"><div><h2>Receita por mês</h2><p>Valores recebidos nas ordens</p></div><BarChart3 size={20}/></div><div className="barChart">{monthly.map(m=><div className="barCol" key={m.label}><div className="barTrack"><div style={{height:Math.max(2,m.v/max*100)+"%"}} title={money(m.v)}/></div><small>{m.label}</small></div>)}</div></section>
     <section className="panel"><div className="panelHead"><div><h2>Etapas da produção</h2><p>Ordens ativas por situação</p></div><Activity size={20}/></div><div className="stageList">{["Agendada","Inspeção","Aguardando aprovação","Em execução","Aguardando peças","Qualidade"].map((st,i)=>{let n=active.filter(r=>r.data.status===st).length;return <button key={st} onClick={()=>{nav("ordens");F(st)}}><span className={"dot d"+i}/><span>{st}</span><strong>{n}</strong></button>})}</div></section></div>
     <div className="sectionHead"><h2>Ordens em destaque</h2><button onClick={()=>nav("ordens")}>Ver todas <ArrowRight size={16}/></button></div><div className="orderGrid">{active.slice(0,3).map(r=><CardOrder key={r.id} r={r}/>)}</div>
     <div className="sectionHead"><h2>Áreas de trabalho</h2></div>
     <div className="moduleGrid visualModules">{modules.filter(k=>moduleInfo[k]?.image).map(k=><button className="module visualModule" key={k} onClick={()=>nav(k)}><img loading="lazy" decoding="async" src={photo(moduleInfo[k].image!)} alt=""/><span><strong>{sections[k].label}</strong><small>{moduleInfo[k].description}</small></span></button>)}</div>
     {modules.some(k=>!moduleInfo[k]?.image)&&<div className="moduleGrid textModules">{modules.filter(k=>!moduleInfo[k]?.image).map(k=><button className="module textModule" key={k} onClick={()=>nav(k)}><span><strong>{sections[k].label}</strong><small>{moduleInfo[k]?.description||sections[k].label}</small></span></button>)}</div>}
    </>:screen==="assistente"?<><div className="pageTitle"><div><div className="kicker"><span/> SUPORTE</div><h1>Assistente da oficina</h1><p>Consulte informações autorizadas e prepare rascunhos.</p></div></div><AgentPanel key={state?.workspace+":"+state?.tenant+":"+state?.role} role={state?.role} orders={orders.map(r=>({id:r.id,label:"OS "+r.data.numero+" · "+r.data.nome}))}/></>
    :screen==="mensagens"?<><div className="pageTitle"><div><div className="kicker"><span/> COMUNICAÇÃO</div><h1>Mensagens</h1><p>Converse com a equipe e acompanhe os atendimentos.</p></div></div><section className="panel chatPanel"><div className="messageFeed">{rows("mensagens").sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date))).map(r=><div className={"message "+(r.data.nome===state?.role?"mine":"")} key={r.id}><strong>{r.data.nome}</strong><p>{r.data.texto}</p><small>{new Date(r.data.date).toLocaleString("pt-BR")}</small></div>)}{!rows("mensagens").length&&<p>Envie a primeira mensagem da conversa.</p>}</div><form onSubmit={async e=>{e.preventDefault();if(!msg.trim())return;const result=await command("message","mensagens",undefined,{texto:msg});if(result)Msg("")}}><input required maxLength={2000} value={msg} onChange={e=>Msg(e.target.value)} placeholder="Escreva uma mensagem"/><button className="btn" disabled={busy} aria-label="Enviar mensagem"><Send size={18}/></button></form></section></>
    :screen==="auditoria"?<><div className="pageTitle"><div><h1>Auditoria</h1><p>Histórico de alterações da oficina.</p></div></div><div className="moduleGrid">{state?.events.map(e=><div className="recordCard textRecord auditCard" key={e.id}><h3>{e.action}</h3><p>{e.entity}</p><small>{new Date(e.at).toLocaleString("pt-BR")}</small></div>)}</div></>
    :screen==="configuracoes"?<section className="panel"><h1>Oficina e acesso</h1><p>{company.name} · {state?.role}</p>{state?.role==="Mecânico"&&<><p>O modo offline guarda ordens, inspeções e fotos neste dispositivo.</p><Btn onClick={enableOffline}>{offlineReady?"Desativar modo offline":"Ativar modo offline"}</Btn></>}<InstallPwa/>{state&&["Proprietário SaaS","Proprietário"].includes(state.role)&&<Btn onClick={()=>open("settings",{nome:company.name,descricao:company.settings?.descricao||"Oficina especializada em manutenção automotiva.",horario:company.settings?.horario||"Seg a sex, 8h às 18h"})}>Editar dados da oficina</Btn>}{state?.publicSlug&&<p><a href={"/?oficina="+state.publicSlug} target="_blank" rel="noreferrer">Abrir página pública da oficina</a></p>}{state?.accountId&&state.role==="Proprietário"&&<Btn onClick={()=>open("createUser")}>Criar acesso da equipe</Btn>}<Btn onClick={()=>state?.accountId?open("accountLogin"):startLogin(state?.role)}>Trocar oficina ou perfil</Btn><Btn secondary onClick={()=>{if(confirm("Criar uma nova sessão com dados originais?"))login(role,tenant,true)}}>Restaurar sessão</Btn></section>
    :screen==="relatorios"?<><div className="pageTitle"><div><h1>Relatórios</h1><p>Resultados consolidados das ordens da oficina.</p></div><div className="actions"><Btn secondary onClick={()=>window.print()}><Printer size={16}/> Imprimir / PDF</Btn><Btn onClick={exportCsv}><ArrowDownToLine size={16}/> CSV</Btn></div></div><div className="metrics"><div className="metric"><small>Ordens</small><strong>{orders.length}</strong></div><div className="metric"><small>Recebido</small><strong>{money(total)}</strong></div><div className="metric"><small>Concluídas</small><strong>{orders.filter(r=>r.data.status==="Entregue").length}</strong></div></div><div className="orderGrid">{orders.slice(0,12).map(r=><CardOrder key={r.id} r={r}/>)}</div></>
    :<>
     <div className="pageTitle"><div><div className="kicker"><span/> {company.name.toUpperCase()}</div><h1>{sections[screen]?.label||"Portal do cliente"}</h1><p>{screen==="producao"?"Acompanhe as etapas de cada serviço.":screen==="portal"?"Acompanhe seus veículos e aprovações.":"Consulte e acompanhe os registros da oficina."}</p></div>
     {sections[current]?.sing&&screen!=="comissoes"&&screen!=="portal"&&screen!=="orcamentos"&&state&&(!["Cliente","Mecânico","Financeiro","Estoquista"].includes(state.role)||state.role==="Estoquista"&&["pecas","compras","fornecedores","requisicoes"].includes(current)||state.role==="Financeiro"&&current==="financeiro")&&<Btn onClick={()=>open("new",{date:today(),hora:"09:00",quantidade:0})}><Plus size={18}/> Adicionar</Btn>}</div>
     <div className="toolbar"><label className="search"><Search size={18}/><input placeholder="Buscar registros" value={query} onChange={e=>{Q(e.target.value);Limit(24)}}/></label>
     {isOrder&&<label className="filter"><Filter size={16}/><select value={filter} onChange={e=>F(e.target.value)}><option>Todos</option>{statuses.map(st=><option key={st}>{st}</option>)}</select></label>}
     <small>{list.length} registros</small></div>
     {screen==="agenda"&&<section className="panel calendarPanel"><div className="panelHead"><div><h2>Agenda diária</h2><p>Selecione uma data para consultar os horários.</p></div><input type="date" aria-label="Data da agenda" value={calendarDate} onChange={e=>CalendarDate(e.target.value)}/></div><div className="calendarSlots">{list.filter(r=>r.data.date===calendarDate).sort((a,b)=>String(a.data.hora).localeCompare(String(b.data.hora))).map(r=><button key={r.id} onClick={()=>{Sel(r);open("record")}}><strong>{r.data.hora}</strong><span>{r.data.nome}</span><Status value={r.data.status}/></button>)}{!rows("agenda").some(r=>r.data.date===calendarDate)&&<p>Sem agendamentos para esta data.</p>}</div></section>}
     {screen==="agenda"?null:screen==="producao"?<div className="kanban">{statuses.map(st=><section key={st}><h3><span className="dot"/>{st}</h3>{list.filter(r=>r.data.status===st).slice(0,12).map(r=><CardOrder key={r.id} r={r}/>)}</section>)}</div>:
      list.length===0?<div className="empty"><h3>Nenhum registro encontrado</h3><p>Altere a busca ou adicione um registro quando disponível.</p></div>:
      <div className={isOrder?"orderGrid":"moduleGrid records"}>{list.slice(0,limit).map(r=>isOrder?<CardOrder key={r.id} r={r}/>:genericCard(r))}</div>}
     {screen!=="agenda"&&list.length>limit&&<div className="loadMore"><Btn secondary onClick={()=>Limit(limit+24)}>Carregar mais</Btn></div>}
    </>}
   </div>
   <footer>Desenvolvido por LMX Soluções Digitais/Segundo Almeida <span>DEMO</span></footer>
  </main>
  {notice&&<div className="toast"><CheckCircle2 size={18}/> {notice}</div>}
  {modalUI()}
  {selected&&modal==="detail"&&<article className="printSheet"><h1>{printType}</h1><h2>{company.name}</h2><p>Redondim · OS #{selected.data.numero}</p><hr/><p>Veículo · {selected.data.nome}</p><p>Data · {dateLabel(selected.data.date)}</p><p>Serviço · {selected.data.servico}</p><p>Situação · {selected.data.status}</p><h3>Itens</h3>{(selected.data.itens||[]).map((it:any,i:number)=><p key={i}>{it.nome} · {money(it.cents)} {it.approved===false?"· Recusado":""}</p>)}<hr/><p>Total · {money(selected.data.total)}</p><p>Recebido · {money(selected.data.paid)}</p><p>Responsável pela oficina ____________________</p><p>Cliente ____________________</p></article>}
 </div>
}
