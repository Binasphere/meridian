-- Minimum withdrawal KSh 500 (was KSh 100).
-- Run once in the Supabase SQL editor. Idempotent. Same function as go-live.sql
-- with only the lower bound changed; the verification check lives in the
-- cash_events trigger (profile-chat-withdraw.sql), so it still applies.

create or replace function public.withdrawal_request(
  p_amount bigint
) returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_phone text;
  v_id    uuid;
begin
  if v_user is null then
    raise exception 'NOT_SIGNED_IN';
  end if;
  -- KSh 500 minimum, KSh 150,000 maximum per request.
  if p_amount is null or p_amount < 50000 then
    raise exception 'BAD_AMOUNT';
  end if;
  if p_amount > 15000000 then
    raise exception 'AMOUNT_TOO_LARGE';
  end if;

  update public.profiles
     set live_balance = live_balance - p_amount
   where id = v_user and live_balance >= p_amount
   returning phone into v_phone;

  if not found then
    raise exception 'INSUFFICIENT_FUNDS';
  end if;

  insert into public.cash_events (user_id, kind, amount_minor, status, phone)
  values (v_user, 'WITHDRAWAL', p_amount, 'PENDING', v_phone)
  returning id into v_id;

  return v_id;
end;
$$;
