create table if not exists atoms_publications (
  project_id uuid primary key references projects(id) on delete cascade,
  slug uuid not null unique,
  revision uuid not null,
  html text not null,
  seed jsonb not null
);
alter table atoms_publications enable row level security;
