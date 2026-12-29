-- db/schema.sql
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  profile jsonb,
  profile_updated_at timestamptz,
  facts jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null default 'New conversation',
  summary text,
  summarized_through bigint not null default 0,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_user_idx on conversations (user_id, updated_at desc);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  conversation_id uuid not null references conversations(id) on delete cascade,
  reply_to uuid references messages(id) on delete cascade,
  client_id text,
  role text not null check (role in ('user','assistant')),
  kind text not null default 'text' check (kind in ('text','resume','jobs','error')),
  content text not null,
  category text check (category in ('programs','cohorts','jobs','career','about','other')),
  answer_status text check (answer_status in ('answered','partial','not_in_kb','fallback')),
  sources jsonb not null default '[]'::jsonb,
  payload jsonb,
  created_at timestamptz not null default now(),
  unique (conversation_id, client_id)
);
create index if not exists messages_conversation_idx on messages (conversation_id, seq);

create table if not exists usage_events (
  id bigint generated always as identity primary key,
  conversation_id uuid references conversations(id) on delete set null,
  turn_id uuid references messages(id) on delete set null,
  stage text not null check (stage in
    ('route','answer','answer_retry','resume_extract','job_review','sentiment','memory',
     'resume_layout','ats_review','outreach')),
  provider text not null,
  model text not null,
  input_tokens integer not null default 0,
  cached_tokens integer not null default 0,
  output_tokens integer not null default 0,
  thinking_tokens integer not null default 0,
  cost_usd numeric(14,9) not null default 0,
  latency_ms integer not null default 0,
  ok boolean not null default true,
  error_code text,
  created_at timestamptz not null default now()
);
create index if not exists usage_conversation_idx on usage_events (conversation_id, created_at);
create index if not exists usage_created_idx on usage_events (created_at);

create table if not exists human_feedback (
  message_id uuid primary key references messages(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  label text not null check (label in ('happy','neutral','not_happy')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists ai_sentiment (
  conversation_id uuid primary key references conversations(id) on delete cascade,
  label text not null check (label in ('happy','neutral','not_happy')),
  confidence real not null check (confidence between 0 and 1),
  reason text not null,
  evaluated_through bigint not null,
  updated_at timestamptz not null default now()
);

create table if not exists rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

create table if not exists job_cache (
  key text primary key,
  jobs jsonb not null,
  expires_at timestamptz not null
);

-- Human feedback always wins. The AI label is kept beside it, never merged into it.
create or replace view conversation_sentiment as
select
  c.id as conversation_id,
  coalesce(h.label, a.label) as label,
  case when h.label is not null then 'human'
       when a.label is not null then 'ai'
       else 'pending' end as source,
  h.label as human_label,
  a.label as ai_label,
  a.confidence as ai_confidence,
  a.reason as ai_reason
from conversations c
left join lateral (
  select label from human_feedback f
  where f.conversation_id = c.id
  order by f.updated_at desc limit 1
) h on true
left join ai_sentiment a on a.conversation_id = c.id;
