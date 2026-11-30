-- OrçaFechou: orçamento por foto com IA (recurso do Pro).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- (Também já está incluído no fim do schema.sql.)

-- Limite de usos da IA por mês para cada assinante Pro (controla o custo).
create or replace function public.limite_ia() returns integer
  language sql immutable as $$ select 30 $$;

-- Cada vez que alguém usa a IA: quando, quantas fotos e quanto custou (em dólar).
create table if not exists public.uso_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  em timestamptz not null default now(),
  fotos integer not null default 0,
  custo_usd numeric(10, 5) not null default 0
);
create index if not exists uso_ia_user_idx on public.uso_ia (user_id, em desc);
alter table public.uso_ia enable row level security; -- ninguém lê direto: só pelas funções abaixo

create or replace function public.ia_usados_mes(uid uuid) returns integer
  language sql stable security definer set search_path = public as $$
  select count(*)::int from public.uso_ia u
  where u.user_id = uid
    and u.em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

-- Quanto a pessoa já usou da IA neste mês.
create or replace function public.ia_uso() returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'pro', public.eh_pro(auth.uid()) or public.eh_admin(),
    'usados', public.ia_usados_mes(auth.uid()),
    'limite', public.limite_ia()
  )
$$;

-- Chamado pelo servidor depois que a IA respondeu: guarda o uso e quanto custou.
-- (O servidor confere o limite com ia_uso() antes de chamar a IA. Só conta quando deu certo.)
create or replace function public.ia_registrar(qtd_fotos integer, custo numeric) returns json
  language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'SEM_LOGIN'; end if;
  if not (public.eh_pro(auth.uid()) or public.eh_admin()) then raise exception 'SEM_PRO'; end if;
  insert into public.uso_ia (user_id, fotos, custo_usd)
    values (auth.uid(), least(greatest(coalesce(qtd_fotos, 0), 0), 20), least(greatest(coalesce(custo, 0), 0), 5));
  return json_build_object('usados', public.ia_usados_mes(auth.uid()), 'limite', public.limite_ia());
end $$;

-- Painel do dono: quanto a IA gastou no mês e no total.
create or replace function public.admin_ia() returns json
  language plpgsql stable security definer set search_path = public as $$
declare inicio_mes timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  return json_build_object(
    'usos_mes', (select count(*) from public.uso_ia where em >= inicio_mes),
    'custo_mes', (select coalesce(sum(custo_usd), 0) from public.uso_ia where em >= inicio_mes),
    'custo_total', (select coalesce(sum(custo_usd), 0) from public.uso_ia)
  );
end $$;

revoke all on function public.ia_usados_mes(uuid) from public, anon, authenticated;
grant execute on function public.ia_uso() to authenticated;
grant execute on function public.ia_registrar(integer, numeric) to authenticated;
grant execute on function public.admin_ia() to authenticated;
revoke all on function public.ia_uso() from anon;
revoke all on function public.ia_registrar(integer, numeric) from anon;
revoke all on function public.admin_ia() from anon;

-- Avisa a API do Supabase que as tabelas e funções mudaram.
notify pgrst, 'reload schema';
