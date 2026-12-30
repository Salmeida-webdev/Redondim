"use client";
import {useState,type FormEvent} from "react";
import {roles,type Role} from "../lib/seed";
type Props={mode:"login"|"register"|"create-user";subjects:{clientes:{id:string;label:string}[];equipe:{id:string;label:string}[]};onDone:(result:any)=>void;onMode:(m:"login"|"register")=>void};
export function AccountForm({mode,subjects,onDone,onMode}:Props){
 const [email,E]=useState(""),[password,P]=useState(""),[name,N]=useState(""),[role,R]=useState<Role>("Consultor"),[subject,S]=useState(""),[error,F]=useState(""),[busy,B]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();B(true);F("");try{
  const r=await fetch("/api/auth",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode,email,password,name,role,subjectId:subject})});
  const j=await r.json() as any;if(!r.ok)throw Error(j.error||"Falha no acesso");onDone(j);
 }catch(e){F(e instanceof Error?e.message:"Falha no acesso")}finally{B(false)}}
 return <form className="accountForm" onSubmit={submit}>
  {mode==="register"&&<label className="field">Nome da oficina<input required maxLength={100} value={name} onChange={e=>N(e.target.value)}/></label>}
  <label className="field">E-mail<input type="email" autoComplete="username" required value={email} onChange={e=>E(e.target.value)}/></label>
  <label className="field">Senha<input type="password" autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode==="login"?undefined:12} maxLength={128} required value={password} onChange={e=>P(e.target.value)}/></label>
  {mode!=="login"&&<p className="hint">Use uma senha de pelo menos 12 caracteres.</p>}
  {mode==="create-user"&&<><label className="field">Perfil<select value={role} onChange={e=>{R(e.target.value as Role);S("")}}>{roles.filter(r=>!["Proprietário SaaS","Proprietário"].includes(r)).map(r=><option key={r}>{r}</option>)}</select></label>
   {["Cliente","Mecânico"].includes(role)&&<label className="field">Cadastro vinculado<select required value={subject} onChange={e=>S(e.target.value)}><option value="">Selecione</option>{subjects[role==="Cliente"?"clientes":"equipe"].map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>}</>}
  {error&&<p role="alert" className="error">{error}</p>}
  <button className="btn submit" disabled={busy}>{busy?"Aguarde…":mode==="login"?"Entrar na conta":mode==="register"?"Criar oficina":"Criar acesso"}</button>
  {mode!=="create-user"&&<button type="button" className="btn secondary" onClick={()=>onMode(mode==="login"?"register":"login")}>{mode==="login"?"Cadastrar oficina":"Já tenho conta"}</button>}
 </form>;
}
