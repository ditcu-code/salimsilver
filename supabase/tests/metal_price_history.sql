begin;
insert into public.gold_prices (updated_at, price_idr, source) values
  ('2000-01-01 00:00:00+00', 100, 'goldprice'),
  ('2000-01-01 01:00:00+00', 200, 'goldprice'),
  ('2000-01-01 06:00:00+00', 300, 'goldprice');
insert into public.silver_prices (updated_at, price_idr, source) values
  ('2000-01-01 00:00:00+00', 400, 'goldprice');
set local role anon;
do $$
declare
  actual integer[];
begin
  select array_agg(price_idr order by updated_at) into actual
  from public.metal_price_history('gold', '2000-01-01 00:00+00', '2000-01-02 00:00+00', true);
  if actual is distinct from array[100, 300] then raise exception 'incorrect buckets: %', actual; end if;
  select array_agg(price_idr order by updated_at) into actual
  from public.metal_price_history('gold', '2000-01-01 01:00+00', '2000-01-01 06:00+00', false);
  if actual is distinct from array[200] then raise exception 'incorrect bounds: %', actual; end if;
  select array_agg(price_idr) into actual
  from public.metal_price_history('silver', '2000-01-01 00:00+00', '2000-01-02 00:00+00', false);
  if actual is distinct from array[400] then raise exception 'incorrect metal: %', actual; end if;
  select array_agg(price_idr) into actual
  from public.metal_price_history('gold', '1999-01-01 00:00+00', '1999-01-02 00:00+00', false);
  if actual is not null then raise exception 'expected empty history: %', actual; end if;
end $$;
rollback;
