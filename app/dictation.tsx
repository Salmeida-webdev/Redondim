"use client";
import {useEffect,useRef,useState} from "react";
type Speech={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null};
type SpeechWindow=Window&{SpeechRecognition?:new()=>Speech;webkitSpeechRecognition?:new()=>Speech};
export function Dictation({onText}:{onText:(text:string)=>void}){
 const [available,A]=useState(false),[active,S]=useState(false),[error,E]=useState("");
 const ref=useRef<Speech|null>(null);
 useEffect(()=>{const w=window as SpeechWindow;A(!!(w.SpeechRecognition||w.webkitSpeechRecognition));return ()=>ref.current?.abort()},[]);
 function toggle(){
  if(active){ref.current?.stop();return}
  const w=window as SpeechWindow,Ctor=w.SpeechRecognition||w.webkitSpeechRecognition;if(!Ctor)return;
  const r=new Ctor();ref.current=r;r.lang="pt-BR";r.continuous=false;r.interimResults=false;E("");
  r.onresult=e=>onText(Array.from(e.results).map(x=>x[0].transcript).join(" "));
  r.onerror=e=>{E(e.error==="not-allowed"?"Microfone não autorizado.":"Falha no ditado. Digite a observação.");S(false)};
  r.onend=()=>S(false);
  try{r.start();S(true)}catch{E("Não foi possível iniciar o microfone.")}
 }
 return available?<div className="dictation"><button type="button" className="btn secondary" onClick={toggle}>{active?"Parar ditado":"Ditar em português"}</button><p className="hint">O navegador pode processar o áudio em seu serviço. Revise o texto antes de salvar.</p>{error&&<p role="alert" className="error">{error}</p>}</div>:null;
}
