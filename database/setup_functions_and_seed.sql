-- Sportak: функции и начальные данные. Вставьте целиком в Supabase → SQL Editor и нажмите Run.

-- =========================================================
-- Sportak: бизнес-логика в виде функций PostgreSQL
-- Все функции SECURITY DEFINER: клиент не имеет прямого доступа
-- к таблицам с персональными данными, только к этим функциям.
-- =========================================================

create schema if not exists private;

-- ---------- Уровни программы лояльности ----------
create or replace function public.loyalty_level(p_total numeric)
returns jsonb language sql immutable set search_path = public as $$
  select case
    when p_total >= 50000 then jsonb_build_object('code','gold',  'name','Золотой',    'percent',7, 'next_at',null)
    when p_total >= 15000 then jsonb_build_object('code','silver','name','Серебряный', 'percent',5, 'next_at',50000)
    else                       jsonb_build_object('code','base',  'name','Базовый',    'percent',3, 'next_at',15000)
  end;
$$;

-- ---------- Вспомогательные ----------
create or replace function private.user_by_token(p_token text)
returns public.users language plpgsql stable security definer
set search_path = public, extensions as $$
declare u public.users;
begin
  select usr.* into u
    from public.sessions s join public.users usr on usr.id = s.user_id
   where s.token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex')
     and s.expires_at > now();
  if u.id is null then
    raise exception 'UNAUTHORIZED' using errcode = '28000';
  end if;
  return u;
end $$;

create or replace function private.user_json(u public.users)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', u.id, 'email', u.email, 'full_name', u.full_name, 'phone', u.phone,
    'role', u.role, 'bonus_balance', u.bonus_balance, 'total_spent', u.total_spent,
    'level', public.loyalty_level(u.total_spent), 'created_at', u.created_at);
$$;

create or replace function private.new_session(p_user uuid)
returns text language plpgsql security definer
set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(32), 'hex');
begin
  insert into public.sessions(token_hash, user_id, expires_at)
  values (encode(digest(t, 'sha256'), 'hex'), p_user, now() + interval '30 days');
  delete from public.sessions where expires_at < now();
  return t;
end $$;

-- ---------- Регистрация / вход ----------
create or replace function public.auth_register(p_email text, p_password text, p_full_name text, p_phone text default null)
returns jsonb language plpgsql security definer
set search_path = public, extensions as $$
declare u public.users; v_email text := lower(trim(p_email));
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Некорректный email'; end if;
  if length(coalesce(p_password,'')) < 6 then raise exception 'Пароль должен быть не короче 6 символов'; end if;
  if length(trim(coalesce(p_full_name,''))) < 2 then raise exception 'Укажите имя'; end if;
  if exists (select 1 from public.users where email = v_email) then
    raise exception 'Пользователь с таким email уже зарегистрирован';
  end if;

  insert into public.users(email, password_hash, full_name, phone, bonus_balance)
  values (v_email, crypt(p_password, gen_salt('bf', 10)), trim(p_full_name), nullif(trim(p_phone),''), 500)
  returning * into u;

  insert into public.bonus_transactions(user_id, amount, kind, comment)
  values (u.id, 500, 'welcome', 'Приветственные бонусы за регистрацию');

  return jsonb_build_object('token', private.new_session(u.id), 'user', private.user_json(u));
end $$;

create or replace function public.auth_login(p_email text, p_password text)
returns jsonb language plpgsql security definer
set search_path = public, extensions as $$
declare u public.users;
begin
  select * into u from public.users where email = lower(trim(p_email));
  if u.id is null or u.password_hash <> crypt(p_password, u.password_hash) then
    raise exception 'Неверный email или пароль';
  end if;
  return jsonb_build_object('token', private.new_session(u.id), 'user', private.user_json(u));
end $$;

create or replace function public.auth_logout(p_token text)
returns void language sql security definer set search_path = public, extensions as $$
  delete from public.sessions where token_hash = encode(digest(coalesce(p_token,''), 'sha256'), 'hex');
$$;

create or replace function public.auth_me(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  return private.user_json(private.user_by_token(p_token));
end $$;

create or replace function public.profile_update(p_token text, p_full_name text, p_phone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  if length(trim(coalesce(p_full_name,''))) < 2 then raise exception 'Укажите имя'; end if;
  update public.users set full_name = trim(p_full_name), phone = nullif(trim(p_phone),'')
   where id = u.id returning * into u;
  return private.user_json(u);
end $$;

-- ---------- Промокоды ----------
create or replace function public.promo_check(p_code text, p_subtotal numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.promo_codes;
begin
  select * into p from public.promo_codes where code = upper(trim(p_code));
  if p.code is null or not p.is_active or (p.valid_until is not null and p.valid_until < current_date) then
    return jsonb_build_object('valid', false, 'message', 'Промокод не найден или истёк');
  end if;
  if p_subtotal < p.min_order then
    return jsonb_build_object('valid', false, 'message', 'Промокод действует при заказе от ' || p.min_order::int || ' ₽');
  end if;
  return jsonb_build_object('valid', true, 'code', p.code, 'percent', p.discount_percent,
                            'message', p.description);
end $$;

-- ---------- Заказы ----------
create or replace function private.order_json(o public.orders)
returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(o) || jsonb_build_object(
    'delivery_name', (select name from public.delivery_methods d where d.code = o.delivery_code),
    'store', (select to_jsonb(s) from public.stores s where s.id = o.store_id),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
                'product_id', i.product_id, 'name', i.name, 'price', i.price, 'quantity', i.quantity,
                'image', p.image, 'slug', p.slug) order by i.id)
             from public.order_items i join public.products p on p.id = i.product_id
            where i.order_id = o.id), '[]'::jsonb));
$$;

create or replace function public.order_create(p_token text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  u          public.users := private.user_by_token(p_token);
  d          public.delivery_methods;
  it         jsonb;
  pr         public.products;
  v_qty      int;
  v_subtotal numeric := 0;
  v_promo    jsonb;
  v_promo_code text;
  v_promo_disc numeric := 0;
  v_after    numeric;
  v_bonus    int;
  v_delivery numeric;
  v_total    numeric;
  v_earn     int;
  o          public.orders;
begin
  if jsonb_typeof(p_payload->'items') <> 'array' or jsonb_array_length(p_payload->'items') = 0 then
    raise exception 'Корзина пуста';
  end if;

  select * into d from public.delivery_methods where code = p_payload->>'delivery_code';
  if d.code is null then raise exception 'Выберите способ доставки'; end if;
  if d.code = 'pickup' and (p_payload->>'store_id') is null then raise exception 'Выберите магазин для самовывоза'; end if;
  if d.code <> 'pickup' and length(coalesce(p_payload->>'address','')) < 5 then raise exception 'Укажите адрес доставки'; end if;
  if length(coalesce(p_payload->>'recipient_name','')) < 2 then raise exception 'Укажите имя получателя'; end if;
  if length(coalesce(p_payload->>'recipient_phone','')) < 6 then raise exception 'Укажите телефон получателя'; end if;

  -- 1. Считаем сумму по актуальным ценам из БД и проверяем остатки
  for it in select * from jsonb_array_elements(p_payload->'items') loop
    v_qty := greatest((it->>'quantity')::int, 0);
    select * into pr from public.products where id = (it->>'product_id')::int for update;
    if pr.id is null then raise exception 'Товар не найден'; end if;
    if v_qty = 0 then raise exception 'Некорректное количество'; end if;
    if pr.stock < v_qty then raise exception 'Недостаточно товара «%» на складе (осталось %)', pr.name, pr.stock; end if;
    v_subtotal := v_subtotal + pr.price * v_qty;
  end loop;

  -- 2. Промокод
  if coalesce(trim(p_payload->>'promo_code'),'') <> '' then
    v_promo := public.promo_check(p_payload->>'promo_code', v_subtotal);
    if not (v_promo->>'valid')::boolean then raise exception '%', v_promo->>'message'; end if;
    v_promo_code := v_promo->>'code';
    v_promo_disc := round(v_subtotal * (v_promo->>'percent')::int / 100);
  end if;
  v_after := v_subtotal - v_promo_disc;

  -- 3. Бонусы: не более 30% от суммы и не более баланса
  v_bonus := least(greatest(coalesce((p_payload->>'bonus_to_use')::int, 0), 0),
                   u.bonus_balance, floor(v_after * 0.3)::int);

  -- 4. Доставка
  v_delivery := case when d.free_from is not null and v_after >= d.free_from then 0 else d.price end;
  v_total := v_after - v_bonus + v_delivery;
  v_earn := floor((v_after - v_bonus) * (public.loyalty_level(u.total_spent)->>'percent')::int / 100);

  insert into public.orders(number, user_id, delivery_code, store_id, address, recipient_name, recipient_phone,
                            payment_method, comment, subtotal, promo_code, promo_discount, bonus_used,
                            delivery_cost, total, bonus_earned)
  values ('TMP-' || gen_random_uuid(), u.id, d.code,
          case when d.code = 'pickup' then (p_payload->>'store_id')::int end,
          case when d.code <> 'pickup' then p_payload->>'address' end,
          p_payload->>'recipient_name', p_payload->>'recipient_phone',
          coalesce(p_payload->>'payment_method','card_online'), nullif(p_payload->>'comment',''),
          v_subtotal, v_promo_code, v_promo_disc, v_bonus, v_delivery, v_total, v_earn)
  returning * into o;

  update public.orders set number = 'SP-' || to_char(now(),'YYMMDD') || '-' || lpad(o.id::text, 4, '0')
   where id = o.id returning * into o;

  -- 5. Позиции заказа и списание остатков
  for it in select * from jsonb_array_elements(p_payload->'items') loop
    select * into pr from public.products where id = (it->>'product_id')::int;
    insert into public.order_items(order_id, product_id, name, price, quantity)
    values (o.id, pr.id, pr.name, pr.price, (it->>'quantity')::int);
    update public.products set stock = stock - (it->>'quantity')::int where id = pr.id;
  end loop;

  -- 6. Списание бонусов
  if v_bonus > 0 then
    update public.users set bonus_balance = bonus_balance - v_bonus where id = u.id;
    insert into public.bonus_transactions(user_id, order_id, amount, kind, comment)
    values (u.id, o.id, -v_bonus, 'spend', 'Оплата бонусами заказа ' || o.number);
  end if;

  return private.order_json(o);
end $$;

create or replace function public.orders_list(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  return coalesce((select jsonb_agg(private.order_json(o) order by o.created_at desc)
                     from public.orders o where o.user_id = u.id), '[]'::jsonb);
end $$;

create or replace function public.order_get(p_token text, p_id int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token); o public.orders;
begin
  select * into o from public.orders where id = p_id and (user_id = u.id or u.role = 'admin');
  if o.id is null then raise exception 'Заказ не найден'; end if;
  return private.order_json(o);
end $$;

-- Отмена: возвращаем остатки и бонусы
create or replace function private.order_cancel(o public.orders)
returns public.orders language plpgsql security definer set search_path = public as $$
declare i record;
begin
  for i in select * from public.order_items where order_id = o.id loop
    update public.products set stock = stock + i.quantity where id = i.product_id;
  end loop;
  if o.bonus_used > 0 then
    update public.users set bonus_balance = bonus_balance + o.bonus_used where id = o.user_id;
    insert into public.bonus_transactions(user_id, order_id, amount, kind, comment)
    values (o.user_id, o.id, o.bonus_used, 'refund', 'Возврат бонусов за отменённый заказ ' || o.number);
  end if;
  update public.orders set status = 'cancelled', updated_at = now() where id = o.id returning * into o;
  return o;
end $$;

create or replace function public.order_cancel(p_token text, p_id int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token); o public.orders;
begin
  select * into o from public.orders where id = p_id and user_id = u.id for update;
  if o.id is null then raise exception 'Заказ не найден'; end if;
  if o.status <> 'new' then raise exception 'Отменить можно только новый заказ'; end if;
  return private.order_json(private.order_cancel(o));
end $$;

-- ---------- Бонусы ----------
create or replace function public.bonus_history(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  return jsonb_build_object(
    'balance', u.bonus_balance,
    'level', public.loyalty_level(u.total_spent),
    'total_spent', u.total_spent,
    'history', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at desc)
                           from public.bonus_transactions t where t.user_id = u.id), '[]'::jsonb));
end $$;

-- ---------- Избранное ----------
create or replace function public.favorites_list(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  return coalesce((select jsonb_agg(product_id order by created_at desc)
                     from public.favorites where user_id = u.id), '[]'::jsonb);
end $$;

create or replace function public.favorites_toggle(p_token text, p_product_id int)
returns boolean language plpgsql security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  delete from public.favorites where user_id = u.id and product_id = p_product_id;
  if found then return false; end if;
  insert into public.favorites(user_id, product_id) values (u.id, p_product_id);
  return true;
end $$;

-- ---------- Отзывы ----------
create or replace function public.reviews_list(p_product_id int)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id, 'rating', r.rating, 'text', r.text, 'created_at', r.created_at,
           'author', split_part(u.full_name, ' ', 1)) order by r.created_at desc), '[]'::jsonb)
    from public.reviews r join public.users u on u.id = r.user_id
   where r.product_id = p_product_id;
$$;

create or replace function public.review_add(p_token text, p_product_id int, p_rating int, p_text text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  if p_rating not between 1 and 5 then raise exception 'Оценка от 1 до 5'; end if;
  if length(trim(coalesce(p_text,''))) < 5 then raise exception 'Отзыв слишком короткий'; end if;
  insert into public.reviews(product_id, user_id, rating, text)
  values (p_product_id, u.id, p_rating, trim(p_text))
  on conflict (product_id, user_id) do update set rating = excluded.rating, text = excluded.text, created_at = now();
  update public.products p set
    rating = (select round(avg(rating)::numeric, 1) from public.reviews where product_id = p.id),
    reviews_count = (select count(*) from public.reviews where product_id = p.id)
   where p.id = p_product_id;
  return public.reviews_list(p_product_id);
end $$;

-- ---------- Администратор ----------
create or replace function private.require_admin(p_token text)
returns public.users language plpgsql stable security definer set search_path = public as $$
declare u public.users := private.user_by_token(p_token);
begin
  if u.role <> 'admin' then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return u;
end $$;

create or replace function public.admin_orders(p_token text, p_status text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform private.require_admin(p_token);
  return coalesce((select jsonb_agg(private.order_json(o) || jsonb_build_object('customer_email', u.email)
                                    order by o.created_at desc)
                     from public.orders o join public.users u on u.id = o.user_id
                    where p_status is null or o.status = p_status), '[]'::jsonb);
end $$;

create or replace function public.admin_set_status(p_token text, p_id int, p_status text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.orders; v_next text;
begin
  perform private.require_admin(p_token);
  select * into o from public.orders where id = p_id for update;
  if o.id is null then raise exception 'Заказ не найден'; end if;
  if o.status in ('delivered','cancelled') then raise exception 'Заказ уже закрыт'; end if;

  if p_status = 'cancelled' then
    return private.order_json(private.order_cancel(o));
  end if;

  v_next := case o.status when 'new' then 'assembling' when 'assembling' then 'shipping'
                          when 'shipping' then 'delivered' end;
  if p_status <> v_next then raise exception 'Недопустимый переход статуса: % → %', o.status, p_status; end if;

  update public.orders set status = p_status, updated_at = now() where id = o.id returning * into o;

  -- При получении заказа начисляем бонусы и увеличиваем сумму покупок (влияет на уровень)
  if p_status = 'delivered' then
    update public.users set bonus_balance = bonus_balance + o.bonus_earned,
                            total_spent = total_spent + o.total
     where id = o.user_id;
    if o.bonus_earned > 0 then
      insert into public.bonus_transactions(user_id, order_id, amount, kind, comment)
      values (o.user_id, o.id, o.bonus_earned, 'earn', 'Начисление за заказ ' || o.number);
    end if;
  end if;
  return private.order_json(o);
end $$;

create or replace function public.admin_stats(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform private.require_admin(p_token);
  return jsonb_build_object(
    'orders_total', (select count(*) from public.orders),
    'orders_active', (select count(*) from public.orders where status in ('new','assembling','shipping')),
    'revenue', (select coalesce(sum(total),0) from public.orders where status = 'delivered'),
    'customers', (select count(*) from public.users where role = 'customer'),
    'low_stock', coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'stock',stock) order by stock)
                            from public.products where stock < 5), '[]'::jsonb));
end $$;

-- ---------- Права ----------
-- Служебные функции лежат в схеме private, которая не публикуется через API Supabase,
-- поэтому вызвать их напрямую с клиента нельзя.

revoke all on schema private from public, anon, authenticated;

-- =========================================================
-- Sportak: начальные данные
-- =========================================================
insert into public.categories(slug, name, description, sort_order) values
 ('dumbbells',   'Гантели и гири',      'Разборные и литые гантели, гири для дома и зала', 1),
 ('barbells',    'Штанги и диски',      'Грифы, блины, замки и стойки', 2),
 ('jump-ropes',  'Скакалки',            'Скоростные, утяжелённые и детские скакалки', 3),
 ('cardio',      'Кардиотренажёры',     'Беговые дорожки, велотренажёры, эллипсоиды и гребные', 4),
 ('strength',    'Силовые тренажёры',   'Скамьи, турники, силовые рамы', 5),
 ('yoga',        'Йога и фитнес',       'Коврики, мячи, ролики и эспандеры', 6),
 ('combat',      'Единоборства',        'Перчатки, груши, бинты', 7),
 ('accessories', 'Аксессуары',          'Бутылки, сумки, фитнес-браслеты', 8);

insert into public.brands(name, country) values
 ('IronCore','Россия'), ('Fitpulse','Германия'), ('Kinetix','США'), ('Arktos','Финляндия'),
 ('ZenFlow','Япония'), ('StrikePro','Таиланд'), ('Velocity','Италия');

insert into public.delivery_methods(code, name, price, free_from, days_min, days_max) values
 ('courier', 'Курьером до двери',          390, 5000, 1, 3),
 ('express', 'Экспресс-доставка за 3 часа', 790, null, 0, 0),
 ('pickup',  'Самовывоз из магазина',        0, null, 0, 1);

insert into public.stores(city, address, hours) values
 ('Новосибирск','ул. Ленина, 12, ТЦ «Центральный»','10:00–22:00'),
 ('Новосибирск','Красный проспект, 101, ТРЦ «Ройял Парк»','10:00–22:00'),
 ('Москва','Тверская ул., 7','09:00–23:00'),
 ('Санкт-Петербург','Невский проспект, 48','10:00–22:00');

insert into public.promo_codes(code, discount_percent, min_order, valid_until, description) values
 ('SPORT10', 10, 3000,  '2027-12-31', 'Скидка 10% на заказ от 3 000 ₽'),
 ('FIT15',   15, 10000, '2027-12-31', 'Скидка 15% на заказ от 10 000 ₽'),
 ('WINTER20',20, 25000, '2027-03-01', 'Зимняя распродажа: −20% от 25 000 ₽'),
 ('OLD5',     5, 0,     '2024-01-01', 'Устаревший промокод (для проверки)');

-- helper: категории и бренды по имени
with c as (select id, slug from public.categories), b as (select id, name from public.brands)
insert into public.products(sku, slug, name, category_id, brand_id, description, price, old_price, stock, rating, reviews_count, image, specs, is_new, is_hit)
select v.sku, v.slug, v.name, c.id, b.id, v.descr, v.price, v.old_price, v.stock, v.rating, v.rc,
       '/img/p/' || v.slug || '.svg', v.specs::jsonb, v.is_new, v.is_hit
from (values
 ('DB-001','dumbbell-set-20','Гантели разборные 2×10 кг','dumbbells','IronCore','Набор из двух разборных гантелей с хромированными грифами и обрезиненными дисками. Замки-гайки надёжно фиксируют блины.',4990,5990,25,4.8,124,'{"Вес":"2 × 10 кг","Материал":"Чугун, резина","Гриф":"Ø 25 мм, хром"}',false,true),
 ('DB-002','dumbbell-hex-5','Гантель гексагональная 5 кг','dumbbells','Fitpulse','Шестигранная форма не даёт гантели раскатиться. Прорезиненное покрытие бережёт пол.',1690,null,60,4.7,58,'{"Вес":"5 кг","Форма":"Гекс","Покрытие":"Резина"}',false,false),
 ('DB-003','dumbbell-adjust-24','Гантель с быстрой регулировкой 2–24 кг','dumbbells','Kinetix','Одна гантель заменяет 15 пар: вес меняется поворотом рукоятки за 2 секунды.',18990,22990,8,4.9,41,'{"Вес":"2–24 кг","Шаг":"1–2 кг","Позиций":"15"}',true,true),
 ('DB-004','dumbbell-neo-2','Гантели неопреновые 2×2 кг','dumbbells','ZenFlow','Лёгкие гантели для фитнеса и аэробики, не скользят в руке.',990,null,120,4.6,203,'{"Вес":"2 × 2 кг","Покрытие":"Неопрен"}',false,false),
 ('KB-001','kettlebell-16','Гиря чугунная 16 кг','dumbbells','IronCore','Классическая гиря с широкой гладкой рукоятью для махов и рывков.',3290,null,30,4.9,87,'{"Вес":"16 кг","Материал":"Чугун, порошковая краска"}',false,true),
 ('KB-002','kettlebell-competition-24','Гиря соревновательная 24 кг','dumbbells','Arktos','Стальная гиря стандартного размера для гиревого спорта.',7490,8290,12,5.0,19,'{"Вес":"24 кг","Материал":"Сталь","Стандарт":"IKSF"}',true,false),
 ('BB-001','barbell-olympic-20','Гриф олимпийский 220 см','barbells','Arktos','Гриф с игольчатыми подшипниками для жима, тяги и приседаний. Выдерживает до 680 кг.',14990,null,10,4.8,33,'{"Длина":"220 см","Вес":"20 кг","Нагрузка":"до 680 кг"}',false,false),
 ('BB-002','plates-set-50','Набор блинов обрезиненных 50 кг','barbells','IronCore','Комплект дисков Ø 51 мм: 2×15, 2×5, 2×2,5 кг. Резиновое покрытие снижает шум.',12490,14990,15,4.7,64,'{"Общий вес":"50 кг","Посадка":"Ø 51 мм"}',false,true),
 ('BB-003','barbell-ez','EZ-гриф для бицепса 120 см','barbells','Fitpulse','Изогнутая форма снижает нагрузку на запястья при сгибаниях.',3990,null,22,4.6,29,'{"Длина":"120 см","Посадка":"Ø 25 мм"}',false,false),
 ('JR-001','jumprope-speed','Скакалка скоростная Speed Pro','jump-ropes','Velocity','Стальной трос в оплётке и подшипники для двойных прыжков. Длина регулируется.',890,1190,150,4.8,312,'{"Длина":"до 300 см","Трос":"Сталь в ПВХ","Ручки":"Алюминий"}',false,true),
 ('JR-002','jumprope-weighted','Скакалка утяжелённая 1 кг','jump-ropes','Kinetix','Утяжелённый шнур нагружает плечи и руки. Подходит для кроссфита.',1490,null,70,4.7,95,'{"Вес шнура":"1 кг","Длина":"280 см"}',false,false),
 ('JR-003','jumprope-smart','Умная скакалка со счётчиком','jump-ropes','Fitpulse','Считает прыжки и калории, синхронизируется с телефоном по Bluetooth.',2290,2790,45,4.5,77,'{"Экран":"LCD","Связь":"Bluetooth 5.0","Батарея":"до 30 дней"}',true,false),
 ('JR-004','jumprope-kids','Скакалка детская','jump-ropes','ZenFlow','Мягкий шнур и лёгкие ручки для детей от 5 лет.',390,null,200,4.6,48,'{"Длина":"220 см","Возраст":"5+"}',false,false),
 ('CR-001','treadmill-t500','Беговая дорожка T500','cardio','Fitpulse','Мотор 3 л.с., скорость до 18 км/ч, автоматический наклон 15%. Складная конструкция.',64990,74990,5,4.8,56,'{"Мотор":"3 л.с.","Скорость":"1–18 км/ч","Наклон":"0–15%","Макс. вес":"130 кг"}',false,true),
 ('CR-002','treadmill-walk','Дорожка для ходьбы WalkPad','cardio','Kinetix','Компактная дорожка под стол: можно ходить, работая за компьютером.',29990,null,9,4.5,38,'{"Скорость":"1–6 км/ч","Высота":"14 см"}',true,false),
 ('CR-003','bike-b300','Велотренажёр магнитный B300','cardio','Arktos','Тихая магнитная система нагрузки, 16 уровней, датчики пульса в руле.',24990,27990,11,4.7,72,'{"Нагрузка":"Магнитная, 16 уровней","Маховик":"8 кг","Макс. вес":"120 кг"}',false,false),
 ('CR-004','elliptical-e700','Эллиптический тренажёр E700','cardio','Fitpulse','Плавный шаг 45 см без ударной нагрузки на суставы, 24 программы.',49990,null,4,4.9,22,'{"Длина шага":"45 см","Программ":"24","Маховик":"10 кг"}',false,false),
 ('CR-005','rower-r200','Гребной тренажёр R200','cardio','Velocity','Воздушное сопротивление и монитор с мощностью в ваттах. Тренирует 86% мышц.',39990,45990,6,4.8,30,'{"Сопротивление":"Воздушное","Длина":"240 см"}',true,true),
 ('ST-001','bench-adjust','Скамья регулируемая FlexBench','strength','IronCore','Спинка в 7 положениях от −10° до 85°, сиденье в 3. Нагрузка до 300 кг.',11990,13990,14,4.8,61,'{"Положений спинки":"7","Нагрузка":"до 300 кг"}',false,true),
 ('ST-002','power-rack','Силовая рама PowerRack','strength','Arktos','Рама с турником и страховочными упорами для безопасных приседаний и жима.',44990,null,3,4.9,14,'{"Высота":"215 см","Нагрузка":"до 450 кг"}',false,false),
 ('ST-003','pullup-bar','Турник настенный 3 в 1','strength','Kinetix','Турник, брусья и пресс-станция. Крепится к стене анкерами.',3490,3990,40,4.7,143,'{"Хваты":"Прямой, узкий, широкий","Нагрузка":"до 150 кг"}',false,false),
 ('ST-004','dip-station','Стойка для отжиманий на брусьях','strength','IronCore','Устойчивая напольная стойка, не требует монтажа.',5990,null,18,4.6,25,'{"Высота":"регулируемая","Нагрузка":"до 130 кг"}',false,false),
 ('YG-001','yoga-mat-pro','Коврик для йоги Pro 6 мм','yoga','ZenFlow','Нескользящий коврик из TPE с разметкой для выравнивания.',2490,2990,80,4.8,256,'{"Размер":"183 × 61 см","Толщина":"6 мм","Материал":"TPE"}',false,true),
 ('YG-002','fitball-65','Фитбол 65 см с насосом','yoga','Fitpulse','Мяч с системой «антивзрыв» для упражнений на баланс и растяжку.',1290,null,65,4.6,118,'{"Диаметр":"65 см","Нагрузка":"до 300 кг"}',false,false),
 ('YG-003','bands-set','Набор фитнес-резинок 5 шт.','yoga','Velocity','Пять уровней сопротивления от лёгкого до очень сильного. В комплекте чехол.',790,990,180,4.7,402,'{"Уровней":"5","Материал":"Латекс"}',false,true),
 ('YG-004','foam-roller','Массажный ролик 33 см','yoga','ZenFlow','Рельефный ролик для миофасциального релиза после тренировок.',1190,null,55,4.7,89,'{"Длина":"33 см","Жёсткость":"Средняя"}',true,false),
 ('CB-001','boxing-gloves-12','Боксёрские перчатки 12 oz','combat','StrikePro','Перчатки из натуральной кожи с многослойным наполнителем.',4490,5290,35,4.8,77,'{"Вес":"12 oz","Материал":"Кожа","Застёжка":"Липучка"}',false,true),
 ('CB-002','punching-bag-30','Боксёрский мешок 30 кг','combat','StrikePro','Мешок из ПВХ с плотным наполнителем, цепи в комплекте.',6990,null,10,4.7,36,'{"Вес":"30 кг","Высота":"100 см"}',false,false),
 ('CB-003','hand-wraps','Бинты боксёрские 4,5 м','combat','StrikePro','Эластичные бинты защищают запястья и кисти.',490,null,140,4.8,190,'{"Длина":"4,5 м"}',false,false),
 ('AC-001','bottle-steel','Бутылка-термос 750 мл','accessories','Velocity','Держит холод 24 часа и тепло 12 часов.',1490,1790,90,4.9,167,'{"Объём":"750 мл","Материал":"Нерж. сталь"}',false,false),
 ('AC-002','gym-bag','Спортивная сумка 40 л','accessories','Kinetix','Отдельный отсек для обуви, влагостойкая ткань.',3290,null,25,4.6,52,'{"Объём":"40 л","Материал":"Полиэстер"}',true,false),
 ('AC-003','fitness-band','Фитнес-браслет Pulse 3','accessories','Fitpulse','Пульс, сон, шаги и 20 спортивных режимов. Работает до 14 дней.',3990,4990,40,4.5,211,'{"Экран":"AMOLED 1,1\"","Защита":"5 ATM","Батарея":"14 дней"}',true,true)
) as v(sku, slug, name, cat, brand, descr, price, old_price, stock, rating, rc, specs, is_new, is_hit)
join c on c.slug = v.cat
join b on b.name = v.brand;

-- Администратор магазина (пароль: Admin12345)
insert into public.users(email, password_hash, full_name, role)
values ('admin@sportak.ru', extensions.crypt('Admin12345', extensions.gen_salt('bf', 10)), 'Администратор Sportak', 'admin');
