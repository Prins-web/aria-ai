-- ARIA — Aura Skincare AI Voice Support
-- Migration 001: Core schema, constraints, indexes, RLS

create extension if not exists pgcrypto;

-- 1. Orders (private customer data — service role only)
create table if not exists public.orders (
  order_id text primary key check (order_id ~ '^ORD-[0-9]{3}$'),
  customer_name text not null,
  phone_last_four char(4) not null check (phone_last_four ~ '^[0-9]{4}$'),
  product_name text not null,
  price numeric(10,2) not null check (price >= 0),
  payment_type text not null check (payment_type in ('Prepaid', 'COD')),
  status text not null check (status in ('Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled')),
  courier text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_orders_name on public.orders (customer_name);

-- 2. Calls
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  groq_call_id text unique,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  customer_intent text,
  order_id text references public.orders(order_id) on delete set null,
  verification_status text not null default 'unverified' check (verification_status in ('unverified', 'verified', 'failed')),
  resolution_status text not null default 'open' check (resolution_status in ('open', 'resolved', 'handoff', 'incomplete', 'cancelled')),
  tools_used text[] not null default '{}',
  human_handoff_status text not null default 'none' check (human_handoff_status in ('none', 'pending', 'completed')),
  language text,
  customer_sentiment text,
  voice_settings jsonb,
  summary text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_calls_started_at on public.calls (started_at desc);
create index if not exists idx_calls_resolution on public.calls (resolution_status);
create index if not exists idx_calls_language on public.calls (language);
create index if not exists idx_calls_order_id on public.calls (order_id);

-- 3. Call transcripts
create table if not exists public.call_transcripts (
  id uuid primary key default gen_random_uuid(),
  call_id uuid not null references public.calls(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system', 'tool')),
  text text not null,
  language text,
  timestamp timestamptz not null default now(),
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_transcripts_call_timestamp on public.call_transcripts (call_id, timestamp);

-- 4. Agent settings
create table if not exists public.agent_settings (
  id text primary key default 'default',
  speaking_speed numeric(3,2) not null default 1.0 check (speaking_speed between 0.7 and 1.3),
  tone text not null default 'Friendly' check (tone in ('Friendly', 'Formal', 'Empathetic')),
  voice text not null default 'Hannah' check (voice in ('Hannah', 'Austin', 'Diana')),
  language text not null default 'Auto' check (language in ('Auto', 'English', 'Hindi', 'Hinglish')),
  reply_length text not null default 'Short' check (reply_length in ('Short', 'Detailed')),
  custom_instructions text not null default '',
  updated_at timestamptz not null default now()
);

-- 5. Human handoffs
create table if not exists public.handoffs (
  id uuid primary key default gen_random_uuid(),
  call_id uuid references public.calls(id) on delete set null,
  customer_name text,
  order_id text references public.orders(order_id) on delete set null,
  verified boolean not null default false,
  reason text not null,
  summary text,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_handoffs_status on public.handoffs (status);
create index if not exists idx_handoffs_created_at on public.handoffs (created_at desc);

-- updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders for each row execute function public.touch_updated_at();
drop trigger if exists trg_calls_updated on public.calls;
create trigger trg_calls_updated before update on public.calls for each row execute function public.touch_updated_at();
drop trigger if exists trg_handoffs_updated on public.handoffs;
create trigger trg_handoffs_updated before update on public.handoffs for each row execute function public.touch_updated_at();
drop trigger if exists trg_settings_updated on public.agent_settings;
create trigger trg_settings_updated before update on public.agent_settings for each row execute function public.touch_updated_at();

-- Row Level Security
-- No anon/authenticated policies are granted: customer and admin data are strictly
-- accessible through the Express backend using the service-role key.
alter table public.orders enable row level security;
alter table public.calls enable row level security;
alter table public.call_transcripts enable row level security;
alter table public.agent_settings enable row level security;
alter table public.handoffs enable row level security;

revoke all on public.orders, public.calls, public.call_transcripts, public.agent_settings, public.handoffs from anon, authenticated;
