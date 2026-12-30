"use client";
import {useEffect,useState} from "react";
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let deferred:InstallEvent|null=null;
if(typeof window!=="undefined")window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e as InstallEvent;window.dispatchEvent(new Event("redondim-install-ready"))});
export function InstallPwa(){
 const [help,H]=useState(false),[installed,I]=useState(false);
 useEffect(()=>{const check=()=>I(window.matchMedia("(display-mode: standalone)").matches);check();window.addEventListener("appinstalled",check);return()=>window.removeEventListener("appinstalled",check)},[]);
 async function install(){if(deferred){const e=deferred;deferred=null;await e.prompt();await e.userChoice}else H(true)}
 return <div className="installPwa"><button className="btn secondary" type="button" onClick={install}>{installed?"Aplicativo instalado":"Instalar ou baixar o aplicativo"}</button>{help&&<div role="status" className="hint">No Android ou computador, abra o menu do navegador e selecione Instalar aplicativo. No iPhone, use Compartilhar e Adicionar à Tela de Início. A instalação depende do navegador. <button type="button" onClick={()=>H(false)}>Fechar</button></div>}</div>
}
