-- OrçaFechou: orçamento por ÁUDIO com IA (a IA entende a fala e resume em itens limpos).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- Já inclui o que a IA da foto precisa (tabela de uso), então serve mesmo se o foto-ia.sql nunca foi rodado.

-- Quantas vezes por mês cada pessoa pode usar o áudio com IA (controla o custo).
-- Pra mudar: troque os números e rode de novo.
create or replace function public.limite_ia_voz(eh_pro boolean) returns integer
  language sql immutable as $$ select case when eh_pro then 300 else 10 end $$;

-- Limite da IA da foto (Pro), se ainda não existir.
create or replace function public.limite_ia() returns integer
  language sql immutable as $$ select 30 $$;

-- Registro de cada uso da IA (foto ou áudio), com quanto custou em dólar.
create table if not exists public.uso_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  em timestamptz not null default now(),
  fotos integer not null default 0,
  custo_usd numeric(10, 5) not null default 0
);
create index if not exists uso_ia_user_idx on public.uso_ia (user_id, em desc);
alter table public.uso_ia enable row level security; -- ninguém lê direto: só pelas funções abaixo
alter table public.uso_ia add column if not exists chave uuid;
alter table public.uso_ia add column if not exists tipo text not null default 'foto';

-- Usos da FOTO no mês (o áudio não come o limite da foto).
create or replace function public.ia_usados_mes(uid uuid) returns integer
  language sql stable security definer set search_path = public as $$
  select count(*)::int from public.uso_ia u
  where u.user_id = uid and u.tipo = 'foto'
    and u.em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

-- Usos do ÁUDIO no mês.
create or replace function public.ia_voz_usados_mes(uid uuid) returns integer
  language sql stable security definer set search_path = public as $$
  select count(*)::int from public.uso_ia u
  where u.user_id = uid and u.tipo = 'voz'
    and u.em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

-- Reserva um uso do áudio ANTES de chamar a IA (um pedido por vez pra cada pessoa, sem furar o limite).
create or replace function public.ia_voz_reservar() returns json
  language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); nova uuid := gen_random_uuid(); pro boolean; lim integer;
begin
  if uid is null then raise exception 'SEM_LOGIN'; end if;
  pro := public.eh_pro(uid) or public.eh_admin();
  lim := public.limite_ia_voz(pro);
  perform pg_advisory_xact_lock(hashtext('ia-voz:' || uid::text));
  if public.ia_voz_usados_mes(uid) >= lim then raise exception 'LIMITE_VOZ'; end if;
  insert into public.uso_ia (user_id, fotos, custo_usd, chave, tipo) values (uid, 0, 0, nova, 'voz');
  return json_build_object('chave', nova, 'usados', public.ia_voz_usados_mes(uid), 'limite', lim, 'pro', pro);
end $$;

-- Depois que a IA respondeu: guarda quanto custou.
create or replace function public.ia_concluir(p_chave uuid, custo numeric) returns void
  language sql security definer set search_path = public as $$
  update public.uso_ia set custo_usd = least(greatest(coalesce(custo, 0), 0), 5), chave = null
  where chave = p_chave and user_id = auth.uid()
$$;

-- Se a IA deu erro: devolve o uso (não conta).
create or replace function public.ia_devolver(p_chave uuid) returns void
  language sql security definer set search_path = public as $$
  delete from public.uso_ia
  where chave = p_chave and user_id = auth.uid() and em > now() - interval '5 minutes'
$$;

revoke all on function public.ia_usados_mes(uuid) from public, anon, authenticated;
revoke all on function public.ia_voz_usados_mes(uuid) from public, anon, authenticated;
revoke all on function public.ia_voz_reservar() from public, anon;
revoke all on function public.ia_concluir(uuid, numeric) from public, anon;
revoke all on function public.ia_devolver(uuid) from public, anon;
grant execute on function public.ia_voz_reservar() to authenticated;
grant execute on function public.ia_concluir(uuid, numeric) to authenticated;
grant execute on function public.ia_devolver(uuid) to authenticated;

notify pgrst, 'reload schema';
