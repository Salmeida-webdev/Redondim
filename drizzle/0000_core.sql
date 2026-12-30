CREATE TABLE workspaces (id TEXT PRIMARY KEY, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE tenants (workspace TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', PRIMARY KEY(workspace,id), FOREIGN KEY(workspace) REFERENCES workspaces(id) ON DELETE CASCADE);
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, workspace TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE, tenant TEXT NOT NULL, role TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE records (workspace TEXT NOT NULL, tenant TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), rev INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(workspace,tenant,kind,id), FOREIGN KEY(workspace,tenant) REFERENCES tenants(workspace,id) ON DELETE CASCADE);
--> statement-breakpoint
CREATE INDEX records_lookup ON records(workspace,tenant,kind);
--> statement-breakpoint
CREATE TABLE events (id TEXT PRIMARY KEY, workspace TEXT NOT NULL, tenant TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, at INTEGER NOT NULL, detail TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX events_lookup ON events(workspace,tenant,at);
--> statement-breakpoint
CREATE TABLE movements (workspace TEXT NOT NULL, tenant TEXT NOT NULL, order_id TEXT NOT NULL, part_id TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0), PRIMARY KEY(workspace,tenant,order_id,part_id));
--> statement-breakpoint
CREATE TABLE payments (workspace TEXT NOT NULL, tenant TEXT NOT NULL, order_id TEXT NOT NULL, id TEXT NOT NULL, cents INTEGER NOT NULL CHECK(cents>0), method TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(workspace,tenant,order_id,id));
--> statement-breakpoint
CREATE TABLE uploads (id TEXT PRIMARY KEY, workspace TEXT NOT NULL, tenant TEXT NOT NULL, order_id TEXT NOT NULL, object_key TEXT NOT NULL, mime TEXT NOT NULL);
