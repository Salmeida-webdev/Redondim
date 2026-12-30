CREATE TRIGGER consume_stock AFTER INSERT ON movements BEGIN
 UPDATE records SET data=json_set(data,'$.quantidade',json_extract(data,'$.quantidade')-NEW.quantity),rev=rev+1 WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND kind='pecas' AND id=NEW.part_id AND json_extract(data,'$.quantidade')>=NEW.quantity;
 SELECT CASE WHEN changes()=0 THEN RAISE(ABORT,'Estoque insuficiente') END;
END;
--> statement-breakpoint
CREATE TRIGGER payment_limit BEFORE INSERT ON payments BEGIN
 SELECT CASE WHEN NEW.cents+COALESCE((SELECT SUM(cents) FROM payments WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND order_id=NEW.order_id),0)>COALESCE((SELECT json_extract(data,'$.total') FROM records WHERE workspace=NEW.workspace AND tenant=NEW.tenant AND kind='ordens' AND id=NEW.order_id),0) THEN RAISE(ABORT,'Pagamento excede saldo') END;
END;
