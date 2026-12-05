-- =========================================================
-- Sportak: схема базы данных (PostgreSQL / Supabase)
-- =========================================================
create extension if not exists pgcrypto with schema extensions;

-- ---------- Справочники ----------
create table public.categories (
  id          serial primary key,
  slug        text not null unique,
  name        text not null,
  description text,
  sort_order  int  not null default 0
);

create table public.brands (
  id      serial primary key,
  name    text not null unique,
  country text
);

create table public.products (
  id            serial primary key,
  sku           text not null unique,
  slug          text not null unique,
  name          text not null,
  category_id   int  not null references public.categories(id),
  brand_id      int  not null references public.brands(id),
  description   text,
  price         numeric(10,2) not null check (price > 0),
  old_price     numeric(10,2) check (old_price is null or old_price > price),
  stock         int  not null default 0 check (stock >= 0),
  rating        numeric(2,1) not null default 0,
  reviews_count int  not null default 0,
  image         text not null,
  specs         jsonb not null default '{}'::jsonb,
  is_new        boolean not null default false,
  is_hit        boolean not null default false,
  created_at    timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_brand_idx    on public.products(brand_id);
create index products_price_idx    on public.products(price);

create table public.delivery_methods (
  code       text primary key,              -- courier | pickup_point | store
  name       text not null,
  price      numeric(10,2) not null,
  free_from  numeric(10,2),                 -- бесплатно от суммы
  days_min   int not null,
  days_max   int not null
);

create table public.stores (
  id       serial primary key,
  city     text not null,
  address  text not null,
  hours    text not null
);

create table public.promo_codes (
  code             text primary key,
  discount_percent int  not null check (discount_percent between 1 and 50),
  min_order        numeric(10,2) not null default 0,
  valid_until      date,
  is_active        boolean not null default true,
  description      text
);

-- ---------- Пользователи и сессии ----------
create table public.users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  password_hash text not null,
  full_name     text not null,
  phone         text,
  role          text not null default 'customer' check (role in ('customer','admin')),
  bonus_balance int  not null default 0 check (bonus_balance >= 0),
  total_spent   numeric(12,2) not null default 0,
  created_at    timestamptz not null default now()
);

create table public.sessions (
  token_hash text primary key,
  user_id    uuid not null references public.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on public.sessions(user_id);

-- ---------- Заказы ----------
create table public.orders (
  id              serial primary key,
  number          text not null unique,
  user_id         uuid not null references public.users(id),
  status          text not null default 'new'
                  check (status in ('new','assembling','shipping','delivered','cancelled')),
  delivery_code   text not null references public.delivery_methods(code),
  store_id        int references public.stores(id),
  address         text,
  recipient_name  text not null,
  recipient_phone text not null,
  payment_method  text not null check (payment_method in ('card_online','card_on_delivery','cash')),
  comment         text,
  subtotal        numeric(12,2) not null,
  promo_code      text references public.promo_codes(code),
  promo_discount  numeric(12,2) not null default 0,
  bonus_used      int not null default 0,
  delivery_cost   numeric(10,2) not null default 0,
  total           numeric(12,2) not null,
  bonus_earned    int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orders_user_idx on public.orders(user_id, created_at desc);

create table public.order_items (
  id         serial primary key,
  order_id   int not null references public.orders(id) on delete cascade,
  product_id int not null references public.products(id),
  name       text not null,
  price      numeric(10,2) not null,
  quantity   int not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items(order_id);

-- ---------- Бонусы, избранное, отзывы ----------
create table public.bonus_transactions (
  id         serial primary key,
  user_id    uuid not null references public.users(id) on delete cascade,
  order_id   int references public.orders(id),
  amount     int not null,                 -- + начисление, - списание
  kind       text not null check (kind in ('welcome','earn','spend','refund')),
  comment    text,
  created_at timestamptz not null default now()
);
create index bonus_tx_user_idx on public.bonus_transactions(user_id, created_at desc);

create table public.favorites (
  user_id    uuid not null references public.users(id) on delete cascade,
  product_id int  not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.reviews (
  id         serial primary key,
  product_id int  not null references public.products(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  rating     int  not null check (rating between 1 and 5),
  text       text not null,
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_idx on public.reviews(product_id);

-- ---------- Безопасность (RLS) ----------
-- Публично читаются только справочники и каталог.
-- Все персональные данные доступны только через функции с проверкой токена.
alter table public.categories         enable row level security;
alter table public.brands             enable row level security;
alter table public.products           enable row level security;
alter table public.delivery_methods   enable row level security;
alter table public.stores             enable row level security;
alter table public.promo_codes        enable row level security;
alter table public.users              enable row level security;
alter table public.sessions           enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.bonus_transactions enable row level security;
alter table public.favorites          enable row level security;
alter table public.reviews            enable row level security;

create policy "catalog read" on public.categories       for select to anon, authenticated using (true);
create policy "catalog read" on public.brands           for select to anon, authenticated using (true);
create policy "catalog read" on public.products         for select to anon, authenticated using (true);
create policy "catalog read" on public.delivery_methods for select to anon, authenticated using (true);
create policy "catalog read" on public.stores           for select to anon, authenticated using (true);

revoke all on public.users, public.sessions, public.orders, public.order_items,
              public.bonus_transactions, public.favorites, public.reviews, public.promo_codes
  from anon, authenticated;
