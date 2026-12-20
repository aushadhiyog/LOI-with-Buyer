alter table public.buyer_intakes
  add column telegram_status text not null default 'pending'
    check (telegram_status in ('pending', 'sending', 'sent', 'failed', 'unknown')),
  add column telegram_pdf_sha256 text,
  add column telegram_message_id bigint,
  add column telegram_updated_at timestamptz;

create or replace function public.claim_buyer_telegram_delivery(
  p_request_key uuid,
  p_pdf_sha256 text
)
returns table (claimed boolean, delivery_status text, telegram_message_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_message_id bigint;
begin
  if p_request_key is null or p_pdf_sha256 is null or p_pdf_sha256 !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid Telegram delivery request';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_request_key::text, 1));
  select b.telegram_status, b.telegram_message_id
    into v_status, v_message_id
    from public.buyer_intakes b
    where b.request_key = p_request_key
    for update;
  if not found then
    raise exception 'Buyer registration not found';
  end if;

  if v_status in ('sent', 'sending', 'unknown') then
    return query select false, v_status, v_message_id;
    return;
  end if;

  update public.buyer_intakes
    set telegram_status = 'sending',
        telegram_pdf_sha256 = p_pdf_sha256,
        telegram_updated_at = now()
    where request_key = p_request_key;
  return query select true, 'sending'::text, null::bigint;
end;
$$;

create or replace function public.finish_buyer_telegram_delivery(
  p_request_key uuid,
  p_pdf_sha256 text,
  p_status text,
  p_telegram_message_id bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_request_key is null or p_pdf_sha256 is null or p_pdf_sha256 !~ '^[0-9a-f]{64}$' or
     p_status not in ('sent', 'failed', 'unknown') then
    raise exception 'Invalid Telegram delivery status';
  end if;

  update public.buyer_intakes
    set telegram_status = p_status,
        telegram_message_id = case when p_status = 'sent' then p_telegram_message_id else null end,
        telegram_updated_at = now()
    where request_key = p_request_key
      and telegram_status = 'sending'
      and telegram_pdf_sha256 = p_pdf_sha256;

  if not found then
    raise exception 'Telegram delivery claim was lost';
  end if;
end;
$$;

revoke all on function public.claim_buyer_telegram_delivery(uuid, text) from public, anon, authenticated;
revoke all on function public.finish_buyer_telegram_delivery(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.claim_buyer_telegram_delivery(uuid, text) to service_role;
grant execute on function public.finish_buyer_telegram_delivery(uuid, text, text, bigint) to service_role;
