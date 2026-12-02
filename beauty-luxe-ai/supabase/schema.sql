-- BEAUTY LUXE AI — Supabase sxemasi
-- Supabase → SQL Editor → New query → shu faylni to'liq joylashtiring → Run

-- ——— Mahsulotlar ———
create table if not exists public.products (
  id text primary key,
  slug text unique not null,
  brand text not null,
  name text not null,
  category text not null,
  price integer not null check (price >= 0),
  old_price integer,
  description text default '',
  ingredients text,
  image text,
  visual text not null default 'lipstick',
  accent text,
  try_on text,
  finish text,
  coverage text,
  shades jsonb not null default '[]'::jsonb,
  sizes jsonb,
  styles text[] not null default '{}',
  tags text[] not null default '{}',
  collection text,
  rating numeric(2,1) default 5,
  reviews integer default 0,
  stock integer not null default 0,
  is_new boolean default false,
  is_bestseller boolean default false,
  featured boolean default false,
  active boolean default true,
  skin_types text[],
  concerns text[],
  routine jsonb,
  volume text,
  sort integer default 0,
  updated_at timestamptz default now()
);
-- eski o'rnatmalar uchun (jadval avval yaratilgan bo'lsa)
alter table public.products add column if not exists concerns text[];
alter table public.products add column if not exists routine jsonb;
alter table public.products enable row level security;
drop policy if exists "products_read" on public.products;
create policy "products_read" on public.products for select using (active = true);

-- ——— Promo-kodlar ———
create table if not exists public.promo_codes (
  code text primary key,
  type text not null check (type in ('percent','fixed')),
  value integer not null,
  min_total integer default 0,
  note text,
  active boolean default true
);
alter table public.promo_codes enable row level security;
drop policy if exists "promo_read" on public.promo_codes;
create policy "promo_read" on public.promo_codes for select using (active = true);

-- ——— Buyurtmalar (faqat server — service role orqali yoziladi) ———
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  number text unique not null,
  user_id uuid references auth.users(id) on delete set null,
  customer jsonb not null,
  note text,
  delivery text not null,
  payment text not null,
  subtotal integer not null,
  discount integer not null default 0,
  delivery_fee integer not null default 0,
  total integer not null,
  promo text,
  status text not null default 'yangi',
  created_at timestamptz default now()
);
create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid references public.orders(id) on delete cascade,
  product_id text not null,
  shade_id text,
  size_id text,
  name text not null,
  qty integer not null,
  price integer not null
);
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
drop policy if exists "orders_own" on public.orders;
create policy "orders_own" on public.orders for select using (auth.uid() = user_id);
drop policy if exists "order_items_own" on public.order_items;
create policy "order_items_own" on public.order_items for select using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- ——— Foydalanuvchi holati: sevimlilar, saqlangan ranglar, obrazlar (rasmsiz), go'zallik profili ———
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
alter table public.user_state enable row level security;
drop policy if exists "state_own_select" on public.user_state;
drop policy if exists "state_own_insert" on public.user_state;
drop policy if exists "state_own_update" on public.user_state;
drop policy if exists "state_own_delete" on public.user_state;
create policy "state_own_select" on public.user_state for select using (auth.uid() = user_id);
create policy "state_own_insert" on public.user_state for insert with check (auth.uid() = user_id);
create policy "state_own_update" on public.user_state for update using (auth.uid() = user_id);
create policy "state_own_delete" on public.user_state for delete using (auth.uid() = user_id);

-- ——— Do'stlar ovozi (faqat server orqali) ———
create table if not exists public.polls (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  options jsonb not null,
  image_url text,
  owner_token text not null,
  created_at timestamptz default now()
);
create table if not exists public.poll_votes (
  id bigint generated always as identity primary key,
  poll_id uuid references public.polls(id) on delete cascade,
  option smallint not null check (option in (0,1)),
  voter text not null,
  comment text,
  created_at timestamptz default now(),
  unique (poll_id, voter)
);
alter table public.polls enable row level security;
alter table public.poll_votes enable row level security;
-- anon uchun hech qanday policy yo'q: o'qish/yozish faqat API (service role) orqali

-- ——— Ovoz berish rasmlari uchun storage (faqat rozilik bilan yuklanadi) ———
insert into storage.buckets (id, name, public) values ('poll-images', 'poll-images', true)
on conflict (id) do nothing;

-- ——— Statistika (anonim hodisalar; yuz tasvirlari yoki shaxsiy ma'lumotlar yozilmaydi) ———
create table if not exists public.events (
  id bigint generated always as identity primary key,
  visitor_id text not null,
  session_id text not null,
  name text not null,
  path text,
  meta jsonb,
  device text,
  created_at timestamptz default now()
);
create index if not exists events_created_idx on public.events (created_at desc);
create index if not exists events_session_idx on public.events (session_id);
alter table public.events enable row level security;
-- anon uchun policy yo'q: yozish /api/track orqali, o'qish faqat admin API orqali

-- ——— Mahsulot ta'siri haqida mijoz fikri (anonim) ———
create table if not exists public.product_feedback (
  id bigint generated always as identity primary key,
  product_id text not null,
  order_number text,
  result text not null check (result in ('liked','neutral','reaction')),
  symptoms text[],
  visitor_id text,
  created_at timestamptz default now()
);
create index if not exists product_feedback_product_idx on public.product_feedback (product_id);
alter table public.product_feedback enable row level security;

-- ——— Do'kon sozlamalari (admin paneldan: do'kon ma'lumotlari, bosh sahifa, kategoriyalar, yetkazish, Telegram...) ———
create table if not exists public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);
alter table public.settings enable row level security;
-- anon uchun policy yo'q: o'qish/yozish faqat server orqali (Telegram tokeni maxfiy qoladi)
