CREATE TABLE work_times (workspace TEXT NOT NULL, tenant TEXT NOT NULL, order_id TEXT NOT NULL, mechanic TEXT NOT NULL, elapsed INTEGER NOT NULL DEFAULT 0, started INTEGER, PRIMARY KEY(workspace,tenant,order_id,mechanic));
--> statement-breakpoint
CREATE INDEX work_times_order ON work_times(workspace,tenant,order_id);
