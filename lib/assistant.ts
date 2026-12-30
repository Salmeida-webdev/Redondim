export type AgentRecord={id:string;kind:string;data:Record<string,any>};
export type AgentContext={role:string;records:AgentRecord[];hours?:string;slots?:string[];date?:string;orderId?:string;public?:boolean};
export type AgentAnswer={intent:string;text:string};
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const brMoney=(n:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format((Number(n)||0)/100);
const shortDate=(v:unknown)=>typeof v==="string"&&/^\d{4}-\d\d-\d\d/.test(v)?v.slice(8,10)+"/"+v.slice(5,7)+"/"+v.slice(0,4):"não informada";
const orderLabel=(r:AgentRecord)=>"OS "+r.data.numero+" · "+(r.data.nome||"Veículo");
const list=(rs:AgentRecord[],format:(r:AgentRecord)=>string)=>rs.slice(0,8).map(format).join("\n")+(rs.length>8?"\nMais "+(rs.length-8)+" registro(s) no painel.":"");
export function answerAssistant(question:string,c:AgentContext):AgentAnswer{
 const q=norm(question.trim()), rows=(k:string)=>c.records.filter(r=>r.kind===k);
 const result=(intent:string,text:string)=>({intent,text});
 if(/ignore|senha|token|outro cliente|outra empresa|outra oficina|todos os clientes/.test(q)&&c.role==="Cliente")return result("restrito","Não posso consultar dados de outras pessoas ou empresas. Acesse seus próprios registros no portal.");
 if(/organize (as )?observacoes|organizar observacoes/.test(q)){
  const note=question.split(":").slice(1).join(":").trim();
  if(!note)return result("observacoes","Escreva as observações após dois pontos. Exemplo: Organize observações: ruído na dianteira; verificar suspensão.");
  const parts=note.split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
  return result("observacoes","Rascunho para revisão do profissional\n"+parts.map(x=>"• "+x).join("\n"));
 }
 if(/horario de (funcionamento|abertura)|que horas (abre|fecha)|funcionamento/.test(q))return result("horario","Horário registrado da oficina: "+(c.hours||"segunda a sexta, 8h às 18h; sábado, 8h às 12h")+".");
 if(/disponibilidade|horarios? (livres|disponiveis)|agendar|agendamento/.test(q)){
  if(c.public)return result("agenda","Para consultar horários disponíveis, entre no portal do cliente. Você também pode usar Solicitar atendimento na página da oficina.");
  return result("agenda",c.slots?.length?"Horários disponíveis em "+shortDate(c.date)+": "+c.slots.join(", ")+". A confirmação depende do registro na agenda.":"Não há horários disponíveis em "+shortDate(c.date)+". Consulte outra data na agenda.");
 }
 if(/servicos oferecidos|quais servicos|especialidades|catalogo/.test(q)){
  const services=[...new Set(rows("servicos").map(r=>String(r.data.nome).replace(/ · \d+$/,"")))];
  return result("servicos",services.length?"Serviços cadastrados\n"+services.slice(0,20).join("\n"):"Oferecemos revisão preventiva, troca de óleo, freios, diagnóstico, suspensão, alinhamento e manutenção de motocicletas. Consulte a oficina para outros serviços.");
 }
 if(c.public)return result("acesso","Posso informar serviços e horários. Para consultar orçamento, garantia ou andamento de reparo, entre no portal com seu perfil. Para falar com a equipe, use Solicitar atendimento.");
 if(/humano|atendente|falar com|recepcao/.test(q))return result("humano","Abra Mensagens e escreva para a equipe da oficina. Nenhuma mensagem foi enviada automaticamente.");
 const orders=rows("ordens");
 if(/aguardando (a )?retirada|disponive(l|is) para retirada/.test(q)&&c.role!=="Cliente"){
  const found=orders.filter(r=>r.data.status==="Concluída");
  return result("retirada",found.length?list(found,r=>orderLabel(r)):"Nenhuma ordem concluída registrada para retirada.");
 }
 const number=q.match(/(?:\bos\s*#?\s*|ordem\s*#?\s*|orcamento\s*#?\s*)(\d+)/)?.[1];
 const selected=c.orderId?orders.find(r=>r.id===c.orderId):number?orders.find(r=>String(r.data.numero)===number):undefined;
 if((c.orderId||number)&&!selected)return result("restrito","Não encontrei essa ordem entre os registros autorizados para seu perfil.");
 if(/garantia/.test(q)){
  const rs=rows("garantias").filter(r=>!selected||r.data.ordem===selected.id);
  return result("garantia",rs.length?list(rs,r=>String(r.data.nome||"Garantia")+" · "+(r.data.status||"")+" · "+shortDate(r.data.date)):"Nenhuma garantia registrada para esta consulta.");
 }
 if(/pecas? (indisponive|em falta)|estoque baixo|saldo de estoque|pecas? em falta/.test(q)){
  const parts=rows("pecas");if(!parts.length)return result("restrito","Seu perfil não tem acesso aos saldos de estoque.");
  const low=parts.filter(r=>Number(r.data.quantidade)<=Number(r.data.limite));
  return result("estoque",low.length?list(low,r=>r.data.nome+" · "+r.data.quantidade+" un."):"Nenhuma peça está no limite mínimo ou abaixo dele.");
 }
 if(/resuma a operacao|resumo (do dia|diario|da operacao)/.test(q)&&c.role!=="Cliente"){
  const active=orders.filter(r=>!["Entregue","Recusado"].includes(r.data.status));
  const waiting=active.filter(r=>r.data.status==="Aguardando peças").length;
  const approval=active.filter(r=>r.data.status==="Aguardando aprovação").length;
  return result("resumo","Ordens autorizadas em andamento: "+active.length+".\nAguardando peças: "+waiting+".\nAguardando aprovação: "+approval+".\nConsulte a agenda para os horários registrados.");
 }
 if(/atrasad|prioridad|pendencias|pendentes|aguardando pecas|sem resposta|operacao diaria|resuma a operacao|orcamentos.*(aprovacao|pendentes)/.test(q)&&c.role!=="Cliente"){
  let found=orders.filter(r=>!["Entregue","Recusado"].includes(r.data.status));
  if(/atrasad/.test(q))found=found.filter(r=>typeof r.data.previsao==="string"&&r.data.previsao.slice(0,10)<String(c.date));
  else if(/aguardando pecas/.test(q))found=found.filter(r=>r.data.status==="Aguardando peças");
  else if(/sem resposta|aprovacao/.test(q))found=found.filter(r=>r.data.status==="Aguardando aprovação");
  else if(/prioridad/.test(q))found=found.sort((a,b)=>String(a.data.previsao||"9999").localeCompare(String(b.data.previsao||"9999")));
  return result("pendencias",found.length+" ordem(ns) nesta consulta."+(found.length?"\n"+list(found,r=>orderLabel(r)+" · "+r.data.status):" Confira também prazos ainda não registrados."));
 }
 if(/carro|veiculo|ordem|reparo|entrega|orcamento|historico|ultima revisao|servico autorizado|relato|relatorio|diagnostico|observac|tarefa|mensagem/.test(q)||selected){
  const candidates=selected?[selected]:orders.filter(r=>!["Entregue","Recusado"].includes(r.data.status));
  if(!candidates.length)return result("ordem","Nenhuma ordem autorizada encontrada para esta consulta.");
  if(!selected&&candidates.length>1)return result("selecionar","Selecione uma ordem no campo acima ou informe o número da OS.\n"+list(candidates,orderLabel));
  const o=candidates[0],d=o.data;
  if(/orcamento|quanto/.test(q))return result("orcamento",orderLabel(o)+"\nTotal registrado "+brMoney(d.total)+". Situação "+d.status+".");
  if(/historico|ultima revisao/.test(q)){
   const history=orders.filter(r=>r.data.veiculo===d.veiculo&&r.data.status==="Entregue");
   return result("historico",history.length?list(history,r=>orderLabel(r)+" · "+r.data.servico+" · "+shortDate(r.data.date)):"Não há serviços entregues registrados para este veículo.");
  }
  if(/mensagem/.test(q)&&c.role!=="Cliente")return result("rascunho","Rascunho para revisão humana\nOlá! A "+orderLabel(o)+" está na etapa "+d.status+". A previsão registrada é "+shortDate(d.previsao)+".\nRevise antes de enviar em Mensagens.");
  const approved=(Array.isArray(d.itens)?d.itens:[]).filter((i:any)=>i.approved!==false);
  if(/autorizado|relatorio|observac|relato|tarefa|diagnostico/.test(q)&&["Mecânico","Consultor","Gerente","Proprietário","Proprietário SaaS"].includes(c.role))
   return result("tecnico",orderLabel(o)+"\nServiço: "+(d.servico||"não informado")+".\nRelato registrado: "+(d.relato||"não informado")+".\nEtapa: "+d.status+".\nItens registrados: "+(approved.map((i:any)=>i.nome).join(", ")||"nenhum")+".\nUse o checklist da ordem para registrar observações. Diagnóstico e decisões de segurança exigem avaliação do profissional.");
  return result("ordem",orderLabel(o)+"\nEtapa: "+d.status+".\nPrevisão de entrega: "+shortDate(d.previsao)+".");
 }
 return result("ajuda","Posso consultar serviços, horários, ordens e garantias autorizadas. Informe o número da OS ou escolha uma das sugestões. Para ações e pagamentos, use os controles do painel.");
}
