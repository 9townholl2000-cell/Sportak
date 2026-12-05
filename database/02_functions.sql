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
