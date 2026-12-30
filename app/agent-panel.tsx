"use client";
import {useEffect,useRef,useState,type FormEvent} from "react";
import type {AgentAnswer} from "../lib/assistant";
type Entry={id:string;question:string;answer:AgentAnswer};
type Recognition={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
type Props={publicMode?:boolean;slug?:string;role?:string;orders?:{id:string;label:string}[]};
const promptsPublic=["Quais serviços são oferecidos?","Qual o horário de funcionamento?","Há horários disponíveis?"];
const promptsPrivate=["Quais ordens estão aguardando peças?","Quais orçamentos estão pendentes?","Resuma a operação diária","Consulte o histórico da ordem"];
export function AgentPanel({publicMode=false,slug,role,orders=[]}:Props){
 const suggestions=publicMode?promptsPublic:role==="Cliente"?["Meu carro está pronto?","Qual o valor do orçamento?","Quais garantias estão registradas?"]:role==="Mecânico"?["Resuma o relato da OS","Quais tarefas estão pendentes?","Quais serviços estão autorizados?"]:promptsPrivate;
 const [entries,SetEntries]=useState<Entry[]>([]),[question,Q]=useState(""),[orderId,O]=useState(""),[date,D]=useState(""),[busy,B]=useState(false),[error,E]=useState(""),[mic,M]=useState(false),[voice,V]=useState(false),[listening,L]=useState(false),[speaking,Speak]=useState(false);
 const recognition=useRef<Recognition|null>(null);
 useEffect(()=>{
  const w=window as SpeechWindow;M(!!(w.SpeechRecognition||w.webkitSpeechRecognition));
  const synth=window.speechSynthesis;
  const update=()=>V(!!synth?.getVoices().some(v=>/^pt[-_]BR$/i.test(v.lang)));
  update();synth?.addEventListener("voiceschanged",update);
  let alive=true;
  if(!publicMode)fetch("/api/assistant",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json() as Promise<{history:Entry[]}>}).then((j:{history:Entry[]})=>{if(alive)SetEntries(j.history||[])}).catch(()=>{if(alive)E("Não foi possível carregar o histórico do assistente.")});
  return ()=>{alive=false;recognition.current?.abort();synth?.cancel();synth?.removeEventListener("voiceschanged",update)};
 },[publicMode]);
 async function submit(e:FormEvent){e.preventDefault();const q=question.trim();if(!q||busy)return;B(true);E("");
  try{
   const r=await fetch("/api/"+(publicMode?"assistant-public":"assistant")+(publicMode&&slug?"?slug="+encodeURIComponent(slug):""),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:q,...(!publicMode&&orderId?{orderId}:{}),...(date?{date}:{})})});
   const j=await r.json() as Entry&AgentAnswer&{error?:string};if(!r.ok)throw Error(j.error||"Falha na consulta");
   const entry:Entry=publicMode?{id:crypto.randomUUID(),question:q,answer:j}:j;
   SetEntries(old=>[...old,entry]);Q("");
  }catch(e){E(e instanceof Error?e.message:"Não foi possível consultar o assistente.")}finally{B(false)}
 }
 function listen(){
  if(listening){recognition.current?.stop();return}
  const w=window as SpeechWindow,Ctor=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!Ctor){E("Ditado indisponível neste navegador. Digite sua pergunta.");return}
  E("");const rec=new Ctor();recognition.current=rec;rec.lang="pt-BR";rec.continuous=false;rec.interimResults=false;
  rec.onresult=e=>{const text=Array.from(e.results).map(x=>x[0].transcript).join(" ");Q(old=>(old+" "+text).trim().slice(0,1000))};
  rec.onerror=e=>{E(e.error==="not-allowed"?"Permissão do microfone negada.":"Não foi possível reconhecer a fala. Tente digitar.");L(false)};
  rec.onend=()=>L(false);
  try{rec.start();L(true)}catch{E("Não foi possível iniciar o microfone.");L(false)}
 }
 function read(text:string){
  if(!voice||!window.speechSynthesis){E("Instale uma voz Português (Brasil) no dispositivo para ouvir.");return}
  const synth=window.speechSynthesis,v=synth.getVoices().find(x=>/^pt[-_]BR$/i.test(x.lang));
  if(!v){E("Voz Português (Brasil) indisponível.");return}
  synth.cancel();const u=new SpeechSynthesisUtterance(text);u.lang="pt-BR";u.voice=v;
  u.onend=()=>Speak(false);u.onerror=()=>{Speak(false);E("Não foi possível reproduzir a voz.")};Speak(true);synth.speak(u);
 }
 return <section className="panel agentPanel" aria-label="Assistente da oficina">
  <div className="agentIntro"><h2>Assistente em português</h2><p>Consultas aos registros autorizados e orientações da oficina. As respostas são baseadas em regras e dados cadastrados.</p></div>
  {entries.length===0&&<div className="agentSuggestions">{suggestions.map(t=><button type="button" key={t} onClick={()=>Q(t)}>{t}</button>)}</div>}
  <div className="agentFeed" aria-live="polite">{entries.map(x=><article key={x.id} className="agentExchange"><p className="agentQuestion">{x.question}</p><div className="agentAnswer"><p>{x.answer.text}</p>{voice&&<button type="button" onClick={()=>read(x.answer.text)}>Ouvir resposta</button>}</div></article>)}</div>
  <form onSubmit={submit}>
   {!publicMode&&orders.length>0&&<label className="field">Ordem de referência (opcional)<select value={orderId} onChange={e=>O(e.target.value)}><option value="">Selecionar pela pergunta</option>{orders.map(o=><option value={o.id} key={o.id}>{o.label}</option>)}</select></label>}
   <label className="field">Data para consultar horários (opcional)<input type="date" value={date} onChange={e=>D(e.target.value)}/></label>
   <label className="field">Sua pergunta<textarea value={question} onChange={e=>Q(e.target.value)} maxLength={1000} placeholder="Escreva em português ou use o ditado" required/></label>
   <div className="actions"><button className="btn" disabled={busy}>{busy?"Consultando…":"Enviar pergunta"}</button>{mic&&<button type="button" className="btn secondary" onClick={listen}>{listening?"Parar ditado":"Ditar em português"}</button>}{speaking&&<button type="button" className="btn secondary" onClick={()=>{window.speechSynthesis.cancel();Speak(false)}}>Parar voz</button>}</div>
   <p className="hint">O ditado usa o microfone e pode ser processado pelo serviço do navegador. Revise o texto antes de enviar. A leitura usa uma voz Português (Brasil) quando disponível.</p>
  </form>
  {error&&<p className="error" role="alert">{error}</p>}
 </section>;
}
