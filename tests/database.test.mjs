import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
function database(){
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON');
 for(const f of ['0000_core','0001_guards','0002_payments'])db.exec(readFileSync(new URL('../drizzle/'+f+'.sql',import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
 db.exec(`INSERT INTO workspaces VALUES ('w1',1),('w2',1);
 INSERT INTO tenants VALUES ('w1','auto','Auto','{}'),('w2','auto','Auto','{}');
 INSERT INTO records(workspace,tenant,kind,id,data) VALUES
 ('w1','auto','pecas','p1','{"quantidade":5}'),
 ('w2','auto','pecas','p1','{"quantidade":10}'),
 ('w1','auto','ordens','o1','{"total":40000,"paid":0}');`);
 return db;
}
test('estoque isolado e baixa única',()=>{
 const db=database();
 db.exec("INSERT INTO movements VALUES ('w1','auto','o1','p1',2)");
 assert.equal(db.prepare("SELECT json_extract(data,'$.quantidade') q FROM records WHERE workspace='w1' AND kind='pecas'").get().q,3);
 assert.equal(db.prepare("SELECT json_extract(data,'$.quantidade') q FROM records WHERE workspace='w2' AND kind='pecas'").get().q,10);
 assert.throws(()=>db.exec("INSERT INTO movements VALUES ('w1','auto','o1','p1',2)"));
 assert.throws(()=>db.exec("INSERT INTO movements VALUES ('w1','auto','o2','p1',9)"));
 db.close();
});
test('pagamentos parciais respeitam saldo',()=>{
 const db=database();
 db.exec("INSERT INTO payments VALUES ('w1','auto','o1','p1',30000,'Pix',1),('w1','auto','o1','p2',10000,'Cartão',2)");
 assert.equal(db.prepare("SELECT json_extract(data,'$.paid') p FROM records WHERE kind='ordens'").get().p,40000);
 assert.throws(()=>db.exec("INSERT INTO payments VALUES ('w1','auto','o1','p3',1,'Pix',3)"));
 db.close();
});
