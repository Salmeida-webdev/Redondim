"use client";
import {ArrowRight,UserRound,Users,Wallet,Car,ClipboardList,Package,Wrench,Building2,Gauge} from "lucide-react";
import {InstallPwa} from "./install-pwa";
import {roles,companies,type Role} from "../lib/seed";
import {AgentPanel} from "./agent-panel";
export function Brand({light=false}:{light?:boolean}){
 return <img className="brandPng" src={light?"/brand-dark.png":"/brand-light.png"} alt="Redondim" width="900" height="405"/>;
}
export const roleInfo:Record<Role,{text:string;icon:typeof UserRound}>={
 "Proprietário SaaS":{text:"Gestão da plataforma",icon:Building2},
 "Proprietário":{text:"Resultados da oficina",icon:Gauge},
 "Gerente":{text:"Operação e equipe",icon:Users},
 "Consultor":{text:"Atendimento e agenda",icon:ClipboardList},
 "Mecânico":{text:"Execução e inspeções",icon:Wrench},
 "Estoquista":{text:"Peças e compras",icon:Package},
 "Financeiro":{text:"Recebimentos e relatórios",icon:Wallet},
 "Cliente":{text:"Aprovações e veículo",icon:Car}
};
export function RolePicker({role,choose}:{role:Role;choose:(r:Role)=>void}){
 return <div className="rolePicker" role="group" aria-label="Selecione seu perfil">{roles.map(r=>{return <button key={r} type="button" aria-pressed={role===r} className={role===r?"roleOption chosen":"roleOption"} onClick={()=>choose(r)}><span><strong>{r}</strong><small>{roleInfo[r].text}</small></span></button>})}</div>;
}
const services=[
 ["service-wide-3","Manutenção preventiva","Óleo, filtros e revisões do motor."],
 ["service-wide-0","Sistema de freios","Discos, pastilhas e fluido de freio."],
 ["service-wide-1","Diagnóstico eletrônico","Leitura de falhas e avaliação eletrônica."],
 ["service-wide-2","Suspensão","Componentes e conforto na condução."],
 ["atelier-wide-0","Alinhamento","Geometria e desgaste dos pneus."],
 ["atelier-wide-1","Ar-condicionado","Manutenção do sistema de climatização."]
];
const features=[
 ["detail-2","Inspeção com fotos","Registre evidências dos pontos verificados."],
 ["workshop-wide-2","Estoque e compras","Controle peças e requisições por serviço."],
 ["detail-5","Aprovação do cliente","Acompanhe a decisão sobre o orçamento."],
 ["detail-1","Produção e agenda","Visualize os serviços e próximos horários."]
];
type Props={login:(r?:Role,tenant?:string)=>void;request:(name:string)=>void;};
export function Landing({login,request}:Props){
 return <div className="landing newLanding">
  <header className="publicHeader"><a href="#" aria-label="Redondim, início"><Brand/></a><nav aria-label="Navegação principal"><a href="#solucoes">Serviços</a><a href="#recursos">Recursos</a><a href="#oficinas">Oficinas</a><a href="#acesso">Acessos</a></nav><button className="btn headerLogin" onClick={()=>login()}>Entrar <ArrowRight size={17}/></button></header>
  <section className="redHero">
   <div className="heroPhoto"><img src="/images/hero-workshop.webp" srcSet="/images/hero-workshop-sm.webp 800w, /images/hero-workshop.webp 1440w" sizes="(max-width: 760px) 100vw, 55vw" alt="Carro em elevador hidráulico durante atendimento na oficina" fetchPriority="high"/></div>
   <div className="heroInner"><div className="kicker"><span/> GESTÃO AUTOMOTIVA</div><h1>Redondim.<br/><em>Oficina em movimento.</em></h1>
   <p>Da entrada do veículo à entrega das chaves. Conecte atendimento, mecânica, peças e financeiro em uma operação que você consegue acompanhar.</p>
   <div className="actions"><button className="btn mintBtn" onClick={()=>login()}>Acessar plataforma <ArrowRight size={19}/></button><button className="btn heroSecondary" onClick={()=>request("Revisão preventiva")}>Solicitar atendimento</button></div></div>
   <div className="heroCaption"><span className="pulse"/> Gestão de ponta a ponta</div>
  </section>
  <section className="publicSection introBand"><div><div className="kicker"><span/> A PLATAFORMA</div><h2>O ritmo da oficina, sob controle.</h2></div><p>Centralize cada etapa em um espaço de trabalho organizado por perfil. A equipe encontra as informações que precisa para seguir com o serviço.</p></section>
  <section id="solucoes" className="publicSection serviceSection"><div className="sectionIntro"><div><div className="kicker"><span/> ESPECIALIDADES</div><h2>Serviços da oficina</h2></div><p>Conheça as especialidades e solicite um atendimento.</p></div>
   <div className="serviceGrid">{services.map(([im,n,desc],i)=><button className="serviceCard photoCard" key={im} onClick={()=>request(n)}><img loading="lazy" decoding="async" src={"/images/"+im+".webp"} alt=""/><div className="photoCardBody"><h3>{n}</h3><p>{desc}</p><span className="cardLink">Solicitar serviço</span></div></button>)}</div>
  </section>
  <section id="recursos" className="publicSection resourceSection"><div className="sectionIntro"><div><div className="kicker"><span/> RECURSOS</div><h2>Uma visão para cada etapa</h2></div><p>Do registro inicial ao acompanhamento da produção.</p></div>
   <div className="resourceGrid">{features.map(([im,n,d])=><article className="resourceCard" key={n}><img loading="lazy" decoding="async" src={"/images/"+im+".webp"} alt=""/><div><h3>{n}</h3><p>{d}</p></div></article>)}</div>
  </section>
  <section className="publicSection journeySection">
   <div className="journeyImage"><img loading="lazy" decoding="async" src="/images/workshop-wide-3.webp" alt="Consultora e cliente revisando o atendimento"/></div>
   <div className="journeyCopy"><div className="kicker"><span/> FLUXO DE ATENDIMENTO</div><h2>Do primeiro contato à entrega</h2>
    <div className="journeySteps">{[["01","Recepção","Registre o veículo, a solicitação e o horário de entrada."],["02","Diagnóstico","Documente a inspeção e apresente os itens do orçamento."],["03","Execução e entrega","Acompanhe as etapas, registre o pagamento e finalize a ordem."]].map(([n,t,d])=><div key={n}><b>{n}</b><div><h3>{t}</h3><p>{d}</p></div></div>)}</div>
    <button className="btn" onClick={()=>login()}>Conhecer o painel <ArrowRight size={17}/></button>
   </div>
  </section>
  <section id="oficinas" className="publicSection"><div className="sectionIntro"><div><div className="kicker"><span/> OFICINAS</div><h2>Espaços de trabalho</h2></div><p>Selecione uma oficina para acessar seu ambiente.</p></div>
   <div className="workshopGrid">{companies.map(c=><button className="workshopCard" key={c.id} onClick={()=>login("Proprietário",c.id)}><img loading="lazy" decoding="async" src={"/images/"+(c.id==="moto"?"atelier-wide-3":"workshop-wide-0")+".webp"} alt=""/><div><small>{c.type}</small><h3>{c.name}</h3><span>Acessar oficina <ArrowRight size={16}/></span></div></button>)}</div>
  </section>
  <section className="publicSection"><div><div className="kicker"><span/> APLICATIVO</div><h2>Redondim no celular</h2><p>Instale o aplicativo para acessar o painel e usar a câmera durante a inspeção.</p></div><InstallPwa/></section>
  <section id="acesso" className="publicSection accessSection"><div><div className="kicker"><span/> ÁREAS DE TRABALHO</div><h2>Entre com seu perfil</h2><p>Escolha sua função para abrir o espaço correspondente.</p></div><div className="accessGrid">{roles.map(r=>{return <button key={r} onClick={()=>login(r)}><span><strong>{r}</strong><small>{roleInfo[r].text}</small></span></button>})}</div></section>
  <section className="publicSection faqSection"><div><div className="kicker"><span/> SUPORTE</div><h2>Perguntas frequentes</h2></div><div>{[["Como aprovo um orçamento?","Entre no portal do cliente e selecione os itens do orçamento para aprovação."],["Como acompanho o reparo?","No portal, abra sua ordem de serviço para consultar a etapa atual."],["Posso solicitar uma revisão?","Use Solicitar atendimento e escolha a data desejada. A solicitação fica disponível na agenda da oficina."]].map(([q,a])=><details className="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
  <section className="publicSection"><details className="publicAgent"><summary>Falar com o assistente da oficina</summary><AgentPanel publicMode/></details></section>
  <footer><div>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</div><span>DEMO</span></footer>
 </div>;
}
