DROP TRIGGER payment_limit;
--> statement-breakpoint
CREATE TRIGGER payment_limit BEFORE INSERT ON payments BEGIN
 SELECT CASE WHEN NEW.cents+COALESCE((SELECT json_extract(data,'$.paid') FROM records WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND kind='ordens' AND id=NEW.order_id),0)>COALESCE((SELECT json_extract(data,'$.total') FROM records WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND kind='ordens' AND id=NEW.order_id),0) THEN RAISE(ABORT,'Pagamento excede saldo') END;
END;
--> statement-breakpoint
CREATE TRIGGER payment_apply AFTER INSERT ON payments BEGIN
 UPDATE records SET data=json_set(data,'$.paid',COALESCE(json_extract(data,'$.paid'),0)+NEW.cents),rev=rev+1 WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND kind='ordens' AND id=NEW.order_id;
END;
