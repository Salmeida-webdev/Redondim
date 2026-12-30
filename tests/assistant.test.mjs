import {test} from "node:test";
import assert from "node:assert/strict";
import {answerAssistant} from "../lib/assistant.ts";
const records=[
 {id:"o1",kind:"ordens",data:{numero:2401,nome:"Civic",status:"Aguardando peças",total:40000,veiculo:"v1",previsao:"2026-12-31",itens:[{nome:"Óleo",cents:18000},{nome:"Item recusado",approved:false}]}},
 {id:"o2",kind:"ordens",data:{numero:2402,nome:"Fit",status:"Entregue",veiculo:"v1",total:10000}},
 {id:"p1",kind:"pecas",data:{nome:"Filtro",quantidade:1,limite:3}},
 {id:"s1",kind:"servicos",data:{nome:"Revisão preventiva"}}
];
const ctx={role:"Gerente",records,date:"2026-12-30",slots:["09:30"]};
test("consulta ordem, valor e histórico com dados fornecidos",()=>{
 assert.match(answerAssistant("Quanto ficou o orçamento da OS 2401?",ctx).text,/400,00/);
 assert.match(answerAssistant("Histórico da OS 2401",ctx).text,/2402/);
});
test("dados ausentes ou não autorizados não são inventados",()=>{
 assert.equal(answerAssistant("OS 9999",ctx).intent,"restrito");
 assert.equal(answerAssistant("meus dados de outro cliente",{...ctx,role:"Cliente"}).intent,"restrito");
 assert.equal(answerAssistant("estoque baixo",{role:"Cliente",records:[]}).intent,"restrito");
});
test("consultas operacionais, catálogo e horários",()=>{
 assert.match(answerAssistant("Quais peças em falta?",ctx).text,/Filtro/);
 assert.match(answerAssistant("Quais ordens aguardando peças?",ctx).text,/2401/);
 assert.match(answerAssistant("Resuma a operação diária",ctx).text,/em andamento: 1/);
 assert.match(answerAssistant("Quais serviços oferecidos?",ctx).text,/Revisão preventiva/);
 assert.match(answerAssistant("Horários livres",ctx).text,/09:30/);
});
test("rascunhos exigem revisão e público não acessa dados privados",()=>{
 assert.match(answerAssistant("Prepare uma mensagem da OS 2401",ctx).text,/Revisão|Revise/);
 assert.equal(answerAssistant("Meu carro está pronto?",{role:"Público",records:[],public:true}).intent,"acesso");
});
