alter table atoms_publications add column if not exists project_files jsonb;
alter table atoms_publications add column if not exists runtime_url text;
alter table atoms_publications add column if not exists runtime_started_at timestamptz;
