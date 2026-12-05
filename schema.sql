create table if not exists projects (
  id uuid primary key, owner text not null, title text not null,
  current_id uuid, candidate_id uuid, created_at timestamptz default now()
);
create index if not exists projects_owner on projects(owner, created_at);
create table if not exists versions (
  id uuid primary key, project_id uuid not null references projects(id),
  base_id uuid, html text, status text not null, created_at timestamptz default now()
);
create index if not exists versions_created on versions(created_at);
create table if not exists version_data (
  version_id uuid references versions(id), key text, value jsonb not null,
  primary key(version_id,key)
);
create table if not exists messages (
  id bigint generated always as identity primary key,
  project_id uuid not null references projects(id), version_id uuid references versions(id),
  role text not null, content text not null
);
alter table projects enable row level security;
alter table versions enable row level security;
alter table messages enable row level security;
alter table version_data enable row level security;
create table if not exists atoms_publications (
  project_id uuid primary key references projects(id) on delete cascade,
  slug uuid not null unique,
  revision uuid not null,
  html text not null,
  seed jsonb not null
);
alter table atoms_publications enable row level security;
alter table versions add column if not exists project_files jsonb;
alter table versions add column if not exists preview_url text;
alter table versions add column if not exists runtime_started_at timestamptz;
alter table atoms_publications add column if not exists project_files jsonb;
alter table atoms_publications add column if not exists runtime_url text;
alter table atoms_publications add column if not exists runtime_started_at timestamptz;
