"use client";
import {useEffect,useState,type FormEvent} from "react";
import {Brand} from "./public-ui";
import {InstallPwa} from "./install-pwa";
import {AgentPanel} from "./agent-panel";
type Workshop={name:string;settings:{descricao?:string;horario?:string;cor?:string};services:{id:string;nome:string;valor?:number;duracao?:number;descricao?:string}[]};
const images=["service-wide-3","service-wide-0","service-wide-1","service-wide-2","atelier-wide-0","atelier-wide-1"];
export function WorkshopLanding({slug,login}:{slug:string;login:()=>void}){
 const [w,W]=useState<Workshop|null>(null),[error,E]=useState(""),[booking,B]=useState(""),[done,D]=useState(""),[busy,U]=useState(false);
 useEffect(()=>{fetch("/api/workshop?slug="+encodeURIComponent(slug)).then(async r=>{const j=await r.json() as Workshop;if(!r.ok)throw Error("Oficina indisponível");W(j)}).catch(()=>E("Não foi possível carregar esta oficina."))},[slug]);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();U(true);E("");const data=Object.fromEntries(new FormData(e.currentTarget));try{const r=await fetch("/api/booking",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...data,slug,servico:booking})});const j=await r.json() as any;if(!r.ok)throw Error(j.error);D(j.protocol);B("")}catch(e){E(e instanceof Error?e.message:"Falha na solicitação")}finally{U(false)}}
 return <div className="landing newLanding" style={w?.settings.cor&&/^#[0-9a-f]{6}$/i.test(w.settings.cor)?{"--red":w.settings.cor} as React.CSSProperties:undefined}>
  <header className="publicHeader"><a href="/"><Brand/></a><button className="btn" onClick={login}>Acessar portal</button></header>
  {error&&<p role="alert" className="error">{error}</p>}
  {w&&<><section className="redHero"><div className="heroPhoto"><img src="/images/hero-workshop.webp" alt="Oficina mecânica"/></div><div className="heroInner"><div className="kicker"><span/> OFICINA</div><h1>{w.name}</h1><p>{w.settings.descricao||"Atendimento e manutenção automotiva."}</p><button className="btn mintBtn" onClick={()=>{D("");B("Atendimento")}}>Solicitar atendimento</button></div></section>
  <section className="publicSection"><h2>Serviços disponíveis</h2><div className="serviceGrid">{w.services.map((s,i)=><button className="serviceCard photoCard" key={s.id} onClick={()=>{D("");B(s.nome)}}><img loading="lazy" src={"/images/"+images[i%images.length]+".webp"} alt=""/><div className="photoCardBody"><h3>{s.nome}</h3><p>{s.descricao||"Solicite uma avaliação para este serviço."}</p><span className="cardLink">Solicitar serviço</span></div></button>)}</div>{!w.services.length&&<p>Consulte a equipe para conhecer os serviços.</p>}</section>
  <section className="publicSection"><h2>Funcionamento</h2><p>{w.settings.horario||"Consulte a oficina."}</p><InstallPwa/></section></>}
  {booking&&<div className="overlay"><section className="dialog" role="dialog" aria-modal="true" aria-label="Solicitar atendimento"><button className="close" onClick={()=>B("")} aria-label="Fechar">×</button><h2>Solicitar atendimento</h2><form onSubmit={submit}>
   <label className="field">Serviço<input value={booking} onChange={e=>B(e.target.value)} required maxLength={150}/></label>
   {([["nome","Seu nome","text"],["telefone","Telefone","tel"],["veiculo","Modelo do veículo","text"],["placa","Placa","text"],["date","Data desejada","date"],["hora","Horário desejado","time"]] as const).map(([n,l,t])=><label className="field" key={n}>{l}<input name={n} type={t} required maxLength={100}/></label>)}
   <label className="field">Relato<textarea name="relato" maxLength={2000}/></label><button className="btn" disabled={busy}>Enviar solicitação</button>
  </form></section></div>}
  {done&&<p className="publicSection" role="status">Solicitação registrada. Protocolo {done}. A oficina confirmará o horário.</p>}
  <section className="publicSection"><details className="publicAgent"><summary>Assistente</summary><AgentPanel publicMode slug={slug}/></details></section>
  <footer><div>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</div><span>DEMO</span></footer>
 </div>;
}
