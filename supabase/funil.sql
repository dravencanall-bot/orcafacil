-- ===================================================================
-- Funil: 7 dias de Pro ao mandar o 1º orçamento + contagem no painel.
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
--
--  * Quem manda o 1º orçamento pro cliente ganha 7 dias de Pro, UMA vez por conta.
--    Não ganha de novo quem já pagou, quem já ganhou os 7 dias de indicação
--    ou quem já está com o Pro ativo.
--  * Os dias ficam em "pagamentos" com status 'bonus' e valor 0
--    (não entram no faturamento do painel).
--  * O painel do dono ganha a contagem das etapas (cadastro -> pagou).
-- ===================================================================

-- Chamado pelo app logo depois que a pessoa manda um orçamento.
create or replace function public.ganhar_teste_envio() returns json
  language plpgsql volatile security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  fim timestamptz;
begin
  if uid is null then return json_build_object('status', 'sem_login'); end if;
  if exists (
    select 1 from public.pagamentos g
    where g.user_id = uid
      and ((g.status = 'approved' and g.valor > 0)
           or g.id in ('bonus-1o-envio-' || uid::text, 'bonus-boas-vindas-' || uid::text))
  ) then return json_build_object('status', 'ja'); end if;
  if public.eh_pro(uid) then return json_build_object('status', 'ja_pro'); end if;
  if not exists (
    select 1 from public.docs d
    where d.user_id = uid and d.tipo = 'orcamento' and coalesce(d.dados ->> 'status', 'rascunho') <> 'rascunho'
  ) then return json_build_object('status', 'sem_envio'); end if;
  fim := public.dar_dias_bonus(uid, 7, 'bonus-1o-envio-' || uid::text);
  return json_build_object('status', 'ok', 'dias', 7, 'ate', fim);
end $$;

-- Resumo da conta para o app: agora também diz se já pagou e se já ganhou o teste.
create or replace function public.minha_conta() returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'pro', public.eh_pro(auth.uid()),
    'pro_ate', (select pro_ate from public.assinaturas where user_id = auth.uid()),
    'usados_mes', public.orcamentos_no_mes(auth.uid()),
    'limite', public.limite_gratis(),
    'ja_pagou', exists (select 1 from public.pagamentos g where g.user_id = auth.uid() and g.status = 'approved' and g.valor > 0),
    'ganhou_teste', exists (select 1 from public.pagamentos g where g.user_id = auth.uid()
                            and g.id in ('bonus-1o-envio-' || auth.uid()::text, 'bonus-boas-vindas-' || auth.uid()::text))
  )
$$;

-- Painel do dono: quantas pessoas chegaram em cada etapa.
-- dias = só quem criou a conta nos últimos X dias (0 = todo mundo).
create or replace function public.admin_funil(dias integer default 30) returns json
  language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  return (
    with gente as (
      select u.id from auth.users u
      where (coalesce(dias, 0) <= 0 or u.created_at > now() - make_interval(days => dias))
        and not exists (select 1 from public.admins a where a.user_id = u.id)
    )
    select json_build_object(
      'cadastros', (select count(*) from gente),
      'dados', (select count(*) from gente g join public.perfis p on p.user_id = g.id
                where coalesce(p.dados ->> 'nome', '') <> ''),
      'orcamento', (select count(*) from gente g where exists (
                     select 1 from public.docs d where d.user_id = g.id and d.tipo = 'orcamento')),
      'enviou', (select count(*) from gente g where exists (
                     select 1 from public.docs d where d.user_id = g.id and d.tipo = 'orcamento'
                     and coalesce(d.dados ->> 'status', 'rascunho') <> 'rascunho')),
      'abriu', (select count(*) from gente g where exists (
                     select 1 from public.aberturas a where a.user_id = g.id)),
      'teste', (select count(*) from gente g where exists (
                     select 1 from public.pagamentos p where p.user_id = g.id
                     and p.id in ('bonus-1o-envio-' || g.id::text, 'bonus-boas-vindas-' || g.id::text))),
      'pediu', (select count(*) from gente g where exists (
                     select 1 from public.pedidos p where p.user_id = g.id)),
      'pagou', (select count(*) from gente g where exists (
                     select 1 from public.pagamentos p where p.user_id = g.id and p.status = 'approved' and p.valor > 0))
    )
  );
end $$;

revoke all on function public.ganhar_teste_envio() from public, anon;
grant execute on function public.ganhar_teste_envio() to authenticated;
grant execute on function public.minha_conta() to authenticated;
revoke all on function public.admin_funil(integer) from public, anon;
grant execute on function public.admin_funil(integer) to authenticated;

-- Avisa a API do Supabase que as funções mudaram.
notify pgrst, 'reload schema';
