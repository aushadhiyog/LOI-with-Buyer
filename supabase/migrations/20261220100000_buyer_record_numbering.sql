create table if not exists public.buyer_record_counters (
  financial_year text primary key,
  last_number integer not null default 0 check (last_number >= 0)
);

create table if not exists public.buyer_intakes (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  record_number text not null unique,
  financial_year text not null,
  sequence_number integer not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.buyer_record_counters enable row level security;
alter table public.buyer_intakes enable row level security;
revoke all on public.buyer_record_counters from anon, authenticated;
revoke all on public.buyer_intakes from anon, authenticated;
grant all on public.buyer_record_counters to service_role;
grant all on public.buyer_intakes to service_role;

create or replace function public.register_buyer_intake(p_request_key uuid, p_payload jsonb)
returns table (id uuid, record_number text, financial_year text, sequence_number integer, created_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamp := timezone('Asia/Kolkata', now());
  v_fy text;
  v_seq integer;
  v_id uuid;
  v_record text;
  v_created timestamptz;
begin
  if p_request_key is null or p_payload is null or jsonb_typeof(p_payload) <> 'object' then
    raise exception 'Invalid registration payload';
  end if;

  v_fy := case when extract(month from v_now) >= 4
    then to_char(v_now, 'YY') || '-' || to_char(v_now + interval '1 year', 'YY')
    else to_char(v_now - interval '1 year', 'YY') || '-' || to_char(v_now, 'YY')
  end;

  -- Serialize repeat attempts for the same client request; previews never call this function.
  perform pg_advisory_xact_lock(hashtextextended(p_request_key::text, 0));
  return query select b.id, b.record_number, b.financial_year, b.sequence_number, b.created_at
    from public.buyer_intakes b where b.request_key = p_request_key;
  if found then return; end if;

  insert into public.buyer_record_counters as c(financial_year, last_number)
  values (v_fy, 1)
  on conflict (financial_year) do update set last_number = c.last_number + 1
  returning last_number into v_seq;

  v_record := 'VA/BC/' || v_fy || '/' || lpad(v_seq::text, 4, '0');
  insert into public.buyer_intakes(request_key, record_number, financial_year, sequence_number, payload)
  values (p_request_key, v_record, v_fy, v_seq, p_payload)
  returning buyer_intakes.id, buyer_intakes.created_at into v_id, v_created;

  return query select v_id, v_record, v_fy, v_seq, v_created;
end;
$$;

revoke all on function public.register_buyer_intake(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.register_buyer_intake(uuid, jsonb) to service_role;
