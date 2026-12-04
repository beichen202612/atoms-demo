alter table versions add column if not exists project_files jsonb;
alter table versions add column if not exists preview_url text;
alter table versions add column if not exists runtime_started_at timestamptz;
