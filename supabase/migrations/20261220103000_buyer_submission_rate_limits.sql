create table public.buyer_submission_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now()
);

alter table public.buyer_submission_rate_limits enable row level security;
revoke all on public.buyer_submission_rate_limits from anon, authenticated;
grant all on public.buyer_submission_rate_limits to service_role;

create or replace function public.consume_buyer_submission_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started timestamptz;
  v_count integer;
  v_retry integer;
begin
  if p_bucket_key is null or p_bucket_key !~ '^[0-9a-f]{64}$' or p_limit < 1 or p_window_seconds < 1 then
    raise exception 'Invalid rate-limit request';
  end if;

  insert into public.buyer_submission_rate_limits as r(bucket_key, window_started_at, request_count, updated_at)
  values (p_bucket_key, now(), 1, now())
  on conflict (bucket_key) do update
    set window_started_at = case
          when r.window_started_at + make_interval(secs => p_window_seconds) <= now() then now()
          else r.window_started_at
        end,
        request_count = case
          when r.window_started_at + make_interval(secs => p_window_seconds) <= now() then 1
          else r.request_count + 1
        end,
        updated_at = now()
  returning window_started_at, request_count into v_started, v_count;

  v_retry := greatest(1, ceil(extract(epoch from (v_started + make_interval(secs => p_window_seconds) - now())))::integer);
  return query select v_count <= p_limit, greatest(0, p_limit - v_count),
    case when v_count <= p_limit then 0 else v_retry end;
end;
$$;

revoke all on function public.consume_buyer_submission_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_buyer_submission_rate_limit(text, integer, integer) to service_role;
