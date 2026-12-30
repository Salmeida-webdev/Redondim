export const roles=["Proprietário SaaS","Proprietário","Gerente","Consultor","Mecânico","Estoquista","Financeiro","Cliente"] as const;
export type Role=typeof roles[number];
export const companies=[{id:"auto",name:"Oficina Horizonte",type:"Automóveis",image:"oficina"},{id:"moto",name:"Moto Oficina Vértice",type:"Motocicletas",image:"moto"}];
export function seed(tenant:string){
 const moto=tenant==="moto", out:{kind:string,id:string,data:Record<string,unknown>}[]=[];
 const add=(kind:string,id:string,data:Record<string,unknown>)=>out.push({kind,id,data});
 const date=(offset:number)=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
 const first=["Mariana","Rafael","Camila","Bruno","Ana","Diego","Juliana","Lucas","Beatriz","Pedro","Carla","Felipe","Larissa","Thiago","Renata","André","Patrícia","Caio","Fernanda","Gabriel","Eduardo"];
 const last=["Almeida","Costa","Silva","Pereira","Mendes","Oliveira","Ribeiro","Lima","Souza","Martins"];
 const models=moto?["Honda CG 160","Yamaha Fazer 250","Honda Biz 125","Royal Enfield Meteor","Yamaha NMax"]:["Honda Civic","Toyota Corolla","Volkswagen Polo","Chevrolet Onix","Hyundai HB20","Fiat Argo","Renault Duster","Honda Fit"];
 for(let i=1;i<=(moto?80:200);i++) add("clientes","c"+i,{nome:first[(i-1)%20]+" "+last[Math.floor((i-1)/20)%10],telefone:"(83) 9"+String(80000000+i*217).slice(0,8),email:"cliente"+i+"@exemplo.test"});
 for(let i=1;i<=(moto?100:280);i++) add("veiculos","v"+i,{nome:models[(i-1)%models.length],placa:"RDX"+(i%10)+"A"+String(100+i).slice(-2),cliente:"c"+((i-1)%(moto?80:200)+1),km:12000+i*357,imagem:moto?"moto":"motor"});
 const services=["Revisão preventiva","Troca de óleo","Sistema de freios","Diagnóstico eletrônico","Suspensão","Alinhamento","Ar-condicionado","Sistema elétrico","Embreagem","Transmissão"];
 for(let i=1;i<=(moto?25:40);i++) add("servicos","s"+i,{nome:services[(i-1)%10]+(i>10?" · "+(Math.ceil(i/10)):""),valor:12000+i*350,duracao:30+i*5,imagem:["motor","motor","freios","diagnostico","freios"][i%5]});
 for(let i=1;i<=(moto?120:250);i++) add("pecas","p"+i,{nome:i===1?"Óleo lubrificante":i===2?"Filtro de óleo":i===3?"Filtro de ar":["Pastilha de freio","Filtro","Correia","Vela de ignição","Fluido"][i%5]+" · "+i,quantidade:10+i%31,limite:8,valor:i===1?18000:i===2?4000:i===3?6000:2500+i*40,custo:1500+i*25});
 for(let i=1;i<=(moto?8:15);i++) add("fornecedores","f"+i,{nome:["Auto Peças","Distribuidora Motor","Central de Componentes"][i%3]+" "+i,telefone:"(83) 3333-0000"});
 for(let i=1;i<=(moto?3:6);i++) add("boxes","b"+i,{nome:"Box "+i,status:i%3===0?"Disponível":"Ocupado"});
 for(let i=1;i<=(moto?3:6);i++) add("equipe","e"+i,{nome:first[i+2]+" "+last[i],cargo:"Mecânico",comissao:10});
 for(let i=1;i<=(moto?40:168);i++){
 const active=i<=18,status=active?["Em execução","Aguardando aprovação","Aguardando peças","Inspeção","Qualidade","Agendada"][i%6]:"Entregue";
 add("ordens","o"+i,{numero:2400+i,nome:models[(i-1)%models.length],veiculo:"v"+i,cliente:"c"+((i-1)%(moto?80:200)+1),mecanico:"e"+((i-1)%(moto?3:6)+1),box:"b"+((i-1)%(moto?3:6)+1),status,servico:services[i%10],previsao:date(active?i%5-1:-Math.ceil(i/25)*25+2),relato:"Cliente solicita avaliação de "+services[i%10].toLowerCase()+".",total:40000+(i%7)*8500,paid:active?0:40000+(i%7)*8500,date:date(active?i%5-2:-Math.ceil(i/25)*25),itens:[{nome:"Peças e materiais",cents:20000+(i%7)*8500},{nome:"Mão de obra",cents:20000}],approvedTotal:["Em execução","Qualidade","Aguardando peças","Entregue"].includes(status)?40000+(i%7)*8500:0,imagem:moto?"moto":["motor","freios","diagnostico"][i%3]});
 }
 for(let i=1;i<=12;i++) add("agenda","a"+i,{nome:models[i%models.length],cliente:"c"+i,veiculo:"v"+i,date:date(i%7),hora:String(8+i%9).padStart(2,"0")+":00",status:"Agendada"});
 for(let i=1;i<=3;i++) add("notificacoes","n"+i,{nome:["Orçamento aguardando aprovação","Peças disponíveis para retirada","Revisão agendada"][i-1],date:date(0),status:"Nova"});
 for(let i=1;i<=6;i++) add("garantias","g"+i,{nome:"Garantia OS "+(2420+i),ordem:"o"+(20+i),date:date(30*i),status:"Ativa"});
 for(let i=1;i<=6;i++) add("financeiro","fin"+i,{nome:"Despesas operacionais",valor:25000+i*1700,date:date(-i*20),tipo:"Despesa",status:"Pago"});
 return out;
}
