CREATE TABLE accounts (id TEXT PRIMARY KEY, workspace TEXT NOT NULL, tenant TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, role TEXT NOT NULL, subject_id TEXT, created INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1, FOREIGN KEY(workspace,tenant) REFERENCES tenants(workspace,id));
--> statement-breakpoint
ALTER TABLE sessions ADD COLUMN account_id TEXT;
--> statement-breakpoint
ALTER TABLE sessions ADD COLUMN subject_id TEXT;
--> statement-breakpoint
CREATE TABLE auth_attempts (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE public_workshops (slug TEXT PRIMARY KEY, workspace TEXT NOT NULL, tenant TEXT NOT NULL, UNIQUE(workspace,tenant), FOREIGN KEY(workspace,tenant) REFERENCES tenants(workspace,id));
