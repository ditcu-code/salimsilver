-- Keep aggregation under the caller's existing row-level security policies.
create or replace function public.metal_price_history(
  metal text,
  from_time timestamptz,
  to_time timestamptz,
  aggregate_six_hours boolean
)
returns table(updated_at timestamptz, price_idr integer)
language sql stable security invoker
set search_path = ''
as $$
  with prices as (
    select g.updated_at, g.price_idr from public.gold_prices g
      where metal = 'gold' and g.updated_at >= from_time and g.updated_at < to_time
    union all
    select s.updated_at, s.price_idr from public.silver_prices s
      where metal = 'silver' and s.updated_at >= from_time and s.updated_at < to_time
  ), ranked as (
    select prices.*, row_number() over (
      partition by floor(extract(epoch from prices.updated_at) / 21600)
      order by prices.updated_at
    ) as bucket_position
    from prices
  )
  select ranked.updated_at, ranked.price_idr from ranked
  where not aggregate_six_hours or bucket_position = 1
  order by ranked.updated_at;
$$;
revoke all on function public.metal_price_history(text, timestamptz, timestamptz, boolean) from public;
grant execute on function public.metal_price_history(text, timestamptz, timestamptz, boolean) to anon, authenticated, service_role;
