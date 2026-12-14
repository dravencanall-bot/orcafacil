-- OrçaFechou: banco de dados.
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: ele não apaga dados.

-- Dados do profissional (nome, WhatsApp, Pix, logo...)
create table if not exists public.perfis (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

-- Orçamentos e recibos
create table if not exists public.docs (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null default 'orcamento' check (tipo in ('orcamento', 'recibo')),
  dados jsonb not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index if not exists docs_user_idx on public.docs (user_id, criado_em desc);

-- Plano Pro: só o servidor (webhook do pagamento) altera esta tabela.
create table if not exists public.assinaturas (
  user_id uuid primary key references auth.users (id) on delete cascade,
  pro_ate timestamptz,
  atualizado_em timestamptz not null default now()
);

-- Pagamentos recebidos (evita liberar o Pro duas vezes pelo mesmo Pix)
create table if not exists public.pagamentos (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  plano text not null,
  valor numeric(10, 2) not null,
  status text not null,
  criado_em timestamptz not null default now()
);

-- Segurança: cada pessoa só enxerga e mexe no que é dela.
alter table public.perfis enable row level security;
alter table public.docs enable row level security;
alter table public.assinaturas enable row level security;
alter table public.pagamentos enable row level security;

drop policy if exists "perfil proprio" on public.perfis;
create policy "perfil proprio" on public.perfis for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "docs proprios" on public.docs;
create policy "docs proprios" on public.docs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ver minha assinatura" on public.assinaturas;
create policy "ver minha assinatura" on public.assinaturas for select
  using (auth.uid() = user_id);

drop policy if exists "ver meus pagamentos" on public.pagamentos;
create policy "ver meus pagamentos" on public.pagamentos for select
  using (auth.uid() = user_id);

-- Limite do plano grátis: 5 orçamentos por mês (recibos não contam).
create or replace function public.limite_gratis() returns integer
  language sql immutable as $$ select 5 $$;

create or replace function public.eh_pro(uid uuid) returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.assinaturas a where a.user_id = uid and a.pro_ate > now())
$$;

create or replace function public.orcamentos_no_mes(uid uuid) returns integer
  language sql stable security definer set search_path = public as $$
  select count(*)::int from public.docs d
  where d.user_id = uid and d.tipo = 'orcamento'
    and d.criado_em >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

create or replace function public.checar_limite() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  new.criado_em := now();
  if new.tipo = 'orcamento' and not public.eh_pro(new.user_id)
     and public.orcamentos_no_mes(new.user_id) >= public.limite_gratis() then
    raise exception 'LIMITE_GRATIS' using hint = 'Assine o Pro para fazer orçamentos ilimitados.';
  end if;
  return new;
end $$;

drop trigger if exists docs_limite on public.docs;
create trigger docs_limite before insert on public.docs
  for each row execute function public.checar_limite();

-- Ao editar, não deixa mudar o dono, o tipo nem a data de criação.
create or replace function public.proteger_doc() returns trigger
  language plpgsql as $$
begin
  new.user_id := old.user_id;
  new.tipo := old.tipo;
  new.criado_em := old.criado_em;
  new.atualizado_em := now();
  return new;
end $$;

drop trigger if exists docs_proteger on public.docs;
create trigger docs_proteger before update on public.docs
  for each row execute function public.proteger_doc();

-- Resumo da conta para o app: é Pro? até quando? quantos orçamentos usou no mês?
create or replace function public.minha_conta() returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'pro', public.eh_pro(auth.uid()),
    'pro_ate', (select pro_ate from public.assinaturas where user_id = auth.uid()),
    'usados_mes', public.orcamentos_no_mes(auth.uid()),
    'limite', public.limite_gratis()
  )
$$;

-- Link curto: o cliente abre o orçamento sem login, só com o código do link.
create or replace function public.doc_publico(doc_id text) returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'doc', d.dados,
    'perfil', coalesce(p.dados, '{}'::jsonb),
    'pro', public.eh_pro(d.user_id)
  )
  from public.docs d
  left join public.perfis p on p.user_id = d.user_id
  where d.id = doc_id
$$;

-- Usado pelo servidor quando um Pix é aprovado.
create or replace function public.liberar_pro(p_pagamento text, p_user uuid, p_plano text, p_valor numeric, p_dias integer)
  returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare novo_fim timestamptz;
begin
  insert into public.pagamentos (id, user_id, plano, valor, status)
    values (p_pagamento, p_user, p_plano, p_valor, 'approved')
    on conflict (id) do nothing;
  if not found then
    select pro_ate into novo_fim from public.assinaturas where user_id = p_user;
    return novo_fim; -- já processado antes
  end if;
  insert into public.assinaturas (user_id, pro_ate)
    values (p_user, now() + make_interval(days => p_dias))
    on conflict (user_id) do update
      set pro_ate = greatest(coalesce(public.assinaturas.pro_ate, now()), now()) + make_interval(days => p_dias),
          atualizado_em = now()
    returning pro_ate into novo_fim;
  return novo_fim;
end $$;

revoke all on function public.liberar_pro(text, uuid, text, numeric, integer) from public, anon, authenticated;
revoke all on function public.eh_pro(uuid) from public, anon, authenticated;
revoke all on function public.orcamentos_no_mes(uuid) from public, anon, authenticated;
grant execute on function public.minha_conta() to authenticated;
grant execute on function public.doc_publico(text) to anon, authenticated;

-- O servidor (chave secreta) precisa poder liberar o Pro.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.liberar_pro(text, uuid, text, numeric, integer) to service_role;
  end if;
end $$;

-- ===================================================================
-- Pagamento MANUAL do Pro (enquanto não há Mercado Pago):
-- o cliente paga no Pix do dono do app, avisa no app, e o dono libera no painel.
-- ===================================================================

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security; -- ninguém lê/escreve direto

create or replace function public.eh_admin() returns boolean
  language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- Configuração pública: chave Pix e WhatsApp para receber as assinaturas.
create table if not exists public.config (
  id integer primary key default 1 check (id = 1),
  pix_chave text not null default '',
  pix_escolha text not null default '',
  pix_nome text not null default '',
  pix_cidade text not null default '',
  whatsapp text not null default ''
);
insert into public.config (id) values (1) on conflict do nothing;
alter table public.config enable row level security;
drop policy if exists "config publica" on public.config;
create policy "config publica" on public.config for select using (true);
drop policy if exists "admin edita config" on public.config;
create policy "admin edita config" on public.config for update using (public.eh_admin()) with check (public.eh_admin());

-- Pedidos de Pro ("já paguei"), que o dono aprova no painel.
create table if not exists public.pedidos (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plano text not null check (plano in ('mensal', 'anual')),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  criado_em timestamptz not null default now()
);
create unique index if not exists pedidos_um_pendente on public.pedidos (user_id) where status = 'pendente';
alter table public.pedidos enable row level security;
drop policy if exists "ver meus pedidos" on public.pedidos;
create policy "ver meus pedidos" on public.pedidos for select using (auth.uid() = user_id);
drop policy if exists "criar meu pedido" on public.pedidos;
create policy "criar meu pedido" on public.pedidos for insert
  with check (auth.uid() = user_id and status = 'pendente');

create or replace function public.admin_dar_pro(uid uuid, dias integer) returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare fim timestamptz;
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  if dias not between 1 and 400 then raise exception 'DIAS_INVALIDOS'; end if;
  fim := public.liberar_pro('manual-' || gen_random_uuid()::text, uid, case when dias >= 365 then 'anual' else 'mensal' end,
                            case when dias >= 365 then 119 else 14.90 end, dias);
  update public.pedidos set status = 'aprovado' where user_id = uid and status = 'pendente';
  return fim;
end $$;

create or replace function public.admin_tirar_pro(uid uuid) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  update public.assinaturas set pro_ate = now(), atualizado_em = now() where user_id = uid;
end $$;

create or replace function public.admin_recusar_pedido(pid bigint) returns void
  language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  update public.pedidos set status = 'recusado' where id = pid;
end $$;

grant execute on function public.eh_admin() to authenticated;
grant execute on function public.admin_dar_pro(uuid, integer) to authenticated;
grant execute on function public.admin_tirar_pro(uuid) to authenticated;
grant execute on function public.admin_recusar_pedido(bigint) to authenticated;
revoke all on function public.admin_dar_pro(uuid, integer) from anon;
revoke all on function public.admin_tirar_pro(uuid) from anon;
revoke all on function public.admin_recusar_pedido(bigint) from anon;

-- Permissões de acesso da API (necessário quando o projeto foi criado sem
-- "Grant API access to new tables automatically"). A segurança de verdade são as regras (RLS) acima.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfis, public.docs to authenticated;
grant select on public.assinaturas, public.pagamentos to authenticated;
grant select on public.config to anon, authenticated;
grant update on public.config to authenticated;
grant select, insert on public.pedidos to authenticated;
grant usage, select on all sequences in schema public to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant usage on schema public to service_role;
    grant all on all tables in schema public to service_role;
    grant all on all sequences in schema public to service_role;
  end if;
end $$;

-- ===================================================================
-- Painel do dono (versão 2): mais informações + contador de pedidos.
-- ===================================================================

-- Lista de usuários com telefone, profissão, último acesso, quanto já pagou etc.
drop function if exists public.admin_usuarios(text);
create function public.admin_usuarios(busca text default '')
  returns table (user_id uuid, email text, criado_em timestamptz, pro_ate timestamptz, usados_mes integer,
                 pedido_id bigint, pedido_plano text, pedido_em timestamptz, nome text,
                 telefone text, profissao text, cidade text, ultimo_acesso timestamptz,
                 total_orcamentos integer, total_recibos integer, total_pago numeric, vezes_pagou integer,
                 pedidos_recusados integer, contrato_pro_em timestamptz)
  language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  return query
    select u.id, u.email::text, u.created_at, a.pro_ate, public.orcamentos_no_mes(u.id),
           pe.id, pe.plano, pe.criado_em, (p.dados ->> 'nome'),
           (p.dados ->> 'telefone'), (p.dados ->> 'profissao'), (p.dados ->> 'cidade'), u.last_sign_in_at,
           (select count(*)::int from public.docs d where d.user_id = u.id and d.tipo = 'orcamento'),
           (select count(*)::int from public.docs d where d.user_id = u.id and d.tipo = 'recibo'),
           (select coalesce(sum(g.valor), 0) from public.pagamentos g where g.user_id = u.id and g.status = 'approved'),
           (select count(*)::int from public.pagamentos g where g.user_id = u.id and g.status = 'approved'),
           (select count(*)::int from public.pedidos r where r.user_id = u.id and r.status = 'recusado'),
           (case when (u.raw_user_meta_data ->> 'contrato_pro_aceito_em') ~ '^\d{4}-\d{2}-\d{2}T' then (u.raw_user_meta_data ->> 'contrato_pro_aceito_em')::timestamptz end)
    from auth.users u
    left join public.assinaturas a on a.user_id = u.id
    left join public.perfis p on p.user_id = u.id
    left join public.pedidos pe on pe.user_id = u.id and pe.status = 'pendente'
    where coalesce(busca, '') = '' or u.email ilike '%' || busca || '%' or (p.dados ->> 'nome') ilike '%' || busca || '%'
    order by pe.criado_em desc nulls last, u.created_at desc
    limit 200;
end $$;

-- Números do topo do painel (e o pontinho laranja do "Painel").
create or replace function public.admin_resumo() returns json
  language plpgsql stable security definer set search_path = public, auth as $$
declare inicio_mes timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  return json_build_object(
    'usuarios', (select count(*) from auth.users),
    'novos_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'pro_ativos', (select count(*) from public.assinaturas where pro_ate > now()),
    'pendentes', (select count(*) from public.pedidos where status = 'pendente'),
    'receita_mes', (select coalesce(sum(valor), 0) from public.pagamentos where status = 'approved' and criado_em >= inicio_mes),
    'receita_total', (select coalesce(sum(valor), 0) from public.pagamentos where status = 'approved')
  );
end $$;

grant execute on function public.admin_usuarios(text) to authenticated;
grant execute on function public.admin_resumo() to authenticated;
revoke all on function public.admin_usuarios(text) from anon;
revoke all on function public.admin_resumo() from anon;

-- ===================================================================
-- Recursos do Pro: catálogo de serviços e aviso de "cliente abriu".
-- ===================================================================

-- Catálogo de serviços salvos (preços que o profissional usa sempre).
create table if not exists public.catalogos (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  itens jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.catalogos enable row level security;
drop policy if exists "catalogo proprio" on public.catalogos;
create policy "catalogo proprio" on public.catalogos for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.catalogos to authenticated;

-- Cada vez que o cliente abre o link do orçamento.
create table if not exists public.aberturas (
  id bigint generated always as identity primary key,
  doc_id text not null references public.docs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  em timestamptz not null default now()
);
create index if not exists aberturas_user_idx on public.aberturas (user_id, em desc);
create index if not exists aberturas_doc_idx on public.aberturas (doc_id, em desc);
alter table public.aberturas enable row level security; -- ninguém lê direto: só pelas funções abaixo

-- Chamado pela página do cliente. Não conta quando o próprio profissional abre,
-- e conta no máximo uma vez a cada 10 minutos por orçamento.
create or replace function public.marcar_aberto(codigo text) returns void
  language plpgsql security definer set search_path = public as $$
declare dono uuid;
begin
  select d.user_id into dono from public.docs d where d.id = codigo;
  if dono is null or dono = auth.uid() then return; end if;
  if exists (select 1 from public.aberturas a where a.doc_id = codigo and a.em > now() - interval '10 minutes') then return; end if;
  insert into public.aberturas (doc_id, user_id) values (codigo, dono);
end $$;

-- Para o app do profissional: quem é Pro vê qual orçamento foi aberto e quando;
-- quem é grátis só fica sabendo que "alguém abriu".
create or replace function public.minhas_aberturas() returns json
  language sql stable security definer set search_path = public as $$
  select case when public.eh_pro(auth.uid()) then
    json_build_object('lista', coalesce((
      select json_agg(json_build_object('doc', x.doc_id, 'vezes', x.vezes, 'primeira', x.primeira, 'ultima', x.ultima))
      from (select a.doc_id, count(*)::int as vezes, min(a.em) as primeira, max(a.em) as ultima
            from public.aberturas a where a.user_id = auth.uid() and a.em > now() - interval '120 days'
            group by a.doc_id) x), '[]'::json))
  else json_build_object('bloqueado', true,
    'total', (select count(distinct a.doc_id) from public.aberturas a where a.user_id = auth.uid() and a.em > now() - interval '30 days'),
    'ultima', (select max(a.em) from public.aberturas a where a.user_id = auth.uid()))
  end
$$;

grant execute on function public.marcar_aberto(text) to anon, authenticated;
grant execute on function public.minhas_aberturas() to authenticated;
revoke all on function public.minhas_aberturas() from anon;

-- Avisa a API do Supabase que as tabelas e funções mudaram.
notify pgrst, 'reload schema';

-- ===== Botão "Aprovar orçamento" (mesmo conteúdo de supabase/aprovacao.sql) =====
-- Uma linha por orçamento aprovado pelo cliente (vale a primeira aprovação).
create table if not exists public.aprovacoes (
  doc_id text primary key references public.docs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text,
  em timestamptz not null default now()
);
create index if not exists aprovacoes_user_idx on public.aprovacoes (user_id, em desc);
alter table public.aprovacoes enable row level security;
-- O profissional só enxerga as aprovações dos próprios orçamentos.
-- Ninguém grava direto na tabela: só pela função aprovar_orcamento abaixo.
drop policy if exists "aprovacoes proprias" on public.aprovacoes;
create policy "aprovacoes proprias" on public.aprovacoes for select using (auth.uid() = user_id);
grant select on public.aprovacoes to authenticated;
revoke insert, update, delete on public.aprovacoes from anon, authenticated;

-- Chamado pela página do cliente (sem login), só com o código do link.
-- Só funciona para orçamento (não recibo) e só registra a primeira aprovação.
-- Também muda a situação do orçamento para "aprovado" (se ainda não estava aprovado, pago ou recusado).
create or replace function public.aprovar_orcamento(codigo text, nome text default null) returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare d record; quando timestamptz;
begin
  select x.id, x.user_id, x.tipo, x.dados into d from public.docs x where x.id = codigo;
  if d.id is null or d.tipo <> 'orcamento' then raise exception 'ORCAMENTO_INVALIDO'; end if;
  insert into public.aprovacoes (doc_id, user_id, nome)
    values (codigo, d.user_id, nullif(left(btrim(coalesce(nome, '')), 80), ''))
    on conflict (doc_id) do nothing;
  select a.em into quando from public.aprovacoes a where a.doc_id = codigo;
  if coalesce(d.dados ->> 'status', 'rascunho') in ('rascunho', 'enviado') then
    update public.docs set dados = d.dados
      || jsonb_build_object('status', 'aprovado', 'aprovadoEm', quando)
      || jsonb_build_object('aprovadoCliente', jsonb_build_object('em', quando, 'nome', (select a.nome from public.aprovacoes a where a.doc_id = codigo)))
    where id = codigo;
  end if;
  return quando;
end $$;

-- Para a página do cliente saber se o orçamento já foi aprovado (mostra só a data).
create or replace function public.aprovacao_publica(codigo text) returns timestamptz
  language sql stable security definer set search_path = public as $$
  select a.em from public.aprovacoes a where a.doc_id = codigo
$$;

grant execute on function public.aprovar_orcamento(text, text) to anon, authenticated;
grant execute on function public.aprovacao_publica(text) to anon, authenticated;

-- ===== Orçamento por foto com IA (mesmo conteúdo de supabase/foto-ia.sql) =====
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

-- ===== Reforço de segurança (mesmo conteúdo de supabase/seguranca.sql) =====

-- 1) Tipo do documento sempre igual nos dois lugares.
-- Antes dava para gravar um orçamento marcado como "recibo" na coluna (que não conta no limite
-- grátis) e "orçamento" dentro dos dados, furando o limite de 5 por mês.
create or replace function public.checar_limite() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  new.criado_em := now();
  new.dados := coalesce(new.dados, '{}'::jsonb) || jsonb_build_object('tipo', new.tipo);
  if new.tipo = 'orcamento' and not public.eh_pro(new.user_id)
     and public.orcamentos_no_mes(new.user_id) >= public.limite_gratis() then
    raise exception 'LIMITE_GRATIS' using hint = 'Assine o Pro para fazer orçamentos ilimitados.';
  end if;
  return new;
end $$;

create or replace function public.proteger_doc() returns trigger
  language plpgsql as $$
begin
  new.user_id := old.user_id;
  new.tipo := old.tipo;
  new.criado_em := old.criado_em;
  new.atualizado_em := now();
  new.dados := coalesce(new.dados, '{}'::jsonb) || jsonb_build_object('tipo', old.tipo);
  return new;
end $$;

-- 2) Tamanho máximo do que cada pessoa grava (evita alguém encher o banco de lixo).
-- "not valid" = não confere o que já existe, só o que for gravado daqui pra frente.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'docs_tamanho') then
    alter table public.docs add constraint docs_tamanho check (pg_column_size(dados) < 1000000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'perfis_tamanho') then
    alter table public.perfis add constraint perfis_tamanho check (pg_column_size(dados) < 1500000) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'catalogos_tamanho') then
    alter table public.catalogos add constraint catalogos_tamanho check (pg_column_size(itens) < 500000) not valid;
  end if;
end $$;

-- 3) IA: reserva o uso ANTES de chamar a IA, numa fila por pessoa.
-- Antes, quem mandasse muitos pedidos ao mesmo tempo passava do limite de 30 por mês (e do seu custo).
alter table public.uso_ia add column if not exists chave uuid;

create or replace function public.ia_reservar(qtd_fotos integer) returns json
  language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); nova uuid := gen_random_uuid();
begin
  if uid is null then raise exception 'SEM_LOGIN'; end if;
  if not (public.eh_pro(uid) or public.eh_admin()) then raise exception 'SEM_PRO'; end if;
  perform pg_advisory_xact_lock(hashtext('ia:' || uid::text)); -- um pedido por vez para cada pessoa
  if public.ia_usados_mes(uid) >= public.limite_ia() then raise exception 'LIMITE_IA'; end if;
  insert into public.uso_ia (user_id, fotos, custo_usd, chave)
    values (uid, least(greatest(coalesce(qtd_fotos, 0), 0), 20), 0, nova);
  return json_build_object('chave', nova, 'usados', public.ia_usados_mes(uid), 'limite', public.limite_ia());
end $$;

-- Depois que a IA respondeu: guarda quanto custou.
create or replace function public.ia_concluir(p_chave uuid, custo numeric) returns void
  language sql security definer set search_path = public as $$
  update public.uso_ia set custo_usd = least(greatest(coalesce(custo, 0), 0), 5), chave = null
  where chave = p_chave and user_id = auth.uid()
$$;

-- Se a IA deu erro: devolve o uso (não conta). Só o servidor sabe a "chave" da reserva.
create or replace function public.ia_devolver(p_chave uuid) returns void
  language sql security definer set search_path = public as $$
  delete from public.uso_ia
  where chave = p_chave and user_id = auth.uid() and em > now() - interval '5 minutes'
$$;

revoke all on function public.ia_reservar(integer) from public, anon;
revoke all on function public.ia_concluir(uuid, numeric) from public, anon;
revoke all on function public.ia_devolver(uuid) from public, anon;
grant execute on function public.ia_reservar(integer) to authenticated;
grant execute on function public.ia_concluir(uuid, numeric) to authenticated;
grant execute on function public.ia_devolver(uuid) to authenticated;

-- A função antiga não é mais usada pelo servidor.
revoke all on function public.ia_registrar(integer, numeric) from public, anon, authenticated;

notify pgrst, 'reload schema';

-- ===== Vitrine da empresa (mesmo conteúdo de supabase/vitrine.sql) =====

-- Uma vitrine por profissional. O "endereco" vira orcafechou.vercel.app/endereco
create table if not exists public.vitrines (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  endereco text not null unique
    check (endereco ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$')
    check (endereco not in ('api', 'admin', 'app', 'assets', 'public', 'index', 'exemplo', 'vitrine', 'orcafechou', 'orcafacil',
      'entrar', 'sair', 'plano', 'perfil', 'novo', 'ver', 'login', 'cadastro', 'termos', 'privacidade', 'ajuda', 'suporte', 'contato', 'sobre', 'blog', 'pro')),
  dados jsonb not null default '{}'::jsonb check (pg_column_size(dados) < 120000),
  publicada boolean not null default true,
  visitas integer not null default 0,
  pedidos integer not null default 0,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table public.vitrines enable row level security;
drop policy if exists "vitrine propria" on public.vitrines;
create policy "vitrine propria" on public.vitrines for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.vitrines to authenticated;
revoke all on public.vitrines from anon;

-- Os contadores (visitas e pedidos) só mudam pela função vitrine_contar, nunca pelo app do dono.
create or replace function public.vitrine_proteger() returns trigger
  language plpgsql as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.visitas := 0; new.pedidos := 0; new.criado_em := now();
    else
      new.visitas := old.visitas; new.pedidos := old.pedidos; new.criado_em := old.criado_em;
      new.atualizado_em := now();
    end if;
  end if;
  return new;
end $$;
drop trigger if exists vitrine_proteger on public.vitrines;
create trigger vitrine_proteger before insert or update on public.vitrines
  for each row execute function public.vitrine_proteger();

-- O endereço está livre? (o app pergunta antes de criar)
create or replace function public.vitrine_livre(p_endereco text) returns boolean
  language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.vitrines v where v.endereco = lower(p_endereco) and v.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid))
$$;

-- Página pública (qualquer pessoa, sem login). Só mostra o que é seguro: sem chave Pix e sem CPF.
-- Plano grátis: até 3 trabalhos e sem logo. Pro: tudo.
create or replace function public.vitrine_publica(p_endereco text) returns json
  language plpgsql stable security definer set search_path = public as $$
declare
  v public.vitrines;
  p jsonb;
  pro boolean;
  fotos jsonb;
begin
  select * into v from public.vitrines where endereco = lower(p_endereco) and publicada;
  if not found then return null; end if;
  select coalesce(dados, '{}'::jsonb) into p from public.perfis where user_id = v.user_id;
  p := coalesce(p, '{}'::jsonb);
  pro := public.eh_pro(v.user_id);
  fotos := coalesce(v.dados -> 'fotos', '[]'::jsonb);
  if jsonb_typeof(fotos) <> 'array' then fotos := '[]'::jsonb; end if;
  if not pro then
    select coalesce(jsonb_agg(f.valor order by f.ordem), '[]'::jsonb) into fotos
    from jsonb_array_elements(fotos) with ordinality as f(valor, ordem) where f.ordem <= 3;
  end if;
  return json_build_object(
    'endereco', v.endereco,
    'dados', v.dados || jsonb_build_object('fotos', fotos),
    'perfil', json_build_object(
      'nome', p ->> 'nome', 'profissao', p ->> 'profissao', 'telefone', p ->> 'telefone',
      'cidade', p ->> 'cidade', 'cor', p ->> 'cor', 'logo', case when pro then p ->> 'logo' end),
    'pro', pro,
    'fechados', (select count(*) from public.docs d where d.user_id = v.user_id and d.tipo = 'orcamento' and d.dados ->> 'status' in ('aprovado', 'pago')),
    'desde', extract(year from (select u.created_at from auth.users u where u.id = v.user_id))::int
  );
end $$;

-- Conta uma visita ou um pedido de orçamento (não conta quando o próprio dono abre).
create or replace function public.vitrine_contar(p_endereco text, o_que text) returns void
  language sql security definer set search_path = public as $$
  update public.vitrines
     set visitas = visitas + case when o_que = 'visita' then 1 else 0 end,
         pedidos = pedidos + case when o_que = 'pedido' then 1 else 0 end
   where endereco = lower(p_endereco) and publicada and user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid)
$$;

grant execute on function public.vitrine_livre(text) to anon, authenticated;
grant execute on function public.vitrine_publica(text) to anon, authenticated;
grant execute on function public.vitrine_contar(text, text) to anon, authenticated;

-- Link do orçamento: quem é Pro e tem vitrine publicada ganha o botão "Ver meus trabalhos".
create or replace function public.doc_publico(doc_id text) returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'doc', d.dados,
    'perfil', coalesce(p.dados, '{}'::jsonb),
    'pro', public.eh_pro(d.user_id),
    'vitrine', case when public.eh_pro(d.user_id)
      then (select v.endereco from public.vitrines v where v.user_id = d.user_id and v.publicada) end
  )
  from public.docs d
  left join public.perfis p on p.user_id = d.user_id
  where d.id = doc_id
$$;
grant execute on function public.doc_publico(text) to anon, authenticated;

-- Fotos da vitrine: pasta pública "vitrine", cada pessoa só mexe na própria pasta (o nome da pasta é o id dela).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vitrine', 'vitrine', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "vitrine envia fotos" on storage.objects;
create policy "vitrine envia fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'vitrine' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "vitrine ve fotos" on storage.objects;
create policy "vitrine ve fotos" on storage.objects for select to authenticated
  using (bucket_id = 'vitrine' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "vitrine apaga fotos" on storage.objects;
create policy "vitrine apaga fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'vitrine' and (storage.foldername(name))[1] = auth.uid()::text);

notify pgrst, 'reload schema';

-- ===================================================================
-- Indique e ganhe + convite no rodapé dos orçamentos e da vitrine.
--
-- Como funciona:
--  * Cada pessoa tem um código curto (ex.: K7M2QX). O link é orcafechou.vercel.app/?i=K7M2QX
--  * Quem cria a conta por esse link ganha 7 dias de Pro grátis.
--  * Quando essa pessoa PAGA o Pro pela primeira vez, quem indicou ganha 30 dias de Pro.
--  * Os dias de presente ficam em "pagamentos" com status 'bonus' e valor 0,
--    então não entram no faturamento do painel.
-- ===================================================================

create table if not exists public.codigos_indicacao (
  user_id uuid primary key references auth.users (id) on delete cascade,
  codigo text not null unique,
  criado_em timestamptz not null default now()
);

create table if not exists public.indicacoes (
  indicado uuid primary key references auth.users (id) on delete cascade,
  indicador uuid not null references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now(),
  premiado_em timestamptz
);
create index if not exists indicacoes_indicador_idx on public.indicacoes (indicador);

-- Ninguém lê essas tabelas direto: só pelas funções abaixo.
alter table public.codigos_indicacao enable row level security;
alter table public.indicacoes enable row level security;

-- Código de 6 letras/números sem os que confundem (0, O, 1, I, L).
create or replace function public.novo_codigo_indicacao() returns text
  language plpgsql volatile set search_path = public as $$
declare
  letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(letras, 1 + floor(random() * length(letras))::int, 1);
    end loop;
    exit when not exists (select 1 from public.codigos_indicacao where codigo = c);
  end loop;
  return c;
end $$;

create or replace function public.garantir_codigo(uid uuid) returns text
  language plpgsql volatile security definer set search_path = public as $$
declare c text;
begin
  select codigo into c from public.codigos_indicacao where user_id = uid;
  if c is not null then return c; end if;
  insert into public.codigos_indicacao (user_id, codigo) values (uid, public.novo_codigo_indicacao())
    on conflict (user_id) do nothing;
  select codigo into c from public.codigos_indicacao where user_id = uid;
  return c;
end $$;

-- Quem já tem conta ganha o código agora; quem criar conta depois ganha na hora (gatilho abaixo).
insert into public.codigos_indicacao (user_id, codigo)
  select u.id, public.novo_codigo_indicacao() from auth.users u
  where not exists (select 1 from public.codigos_indicacao c where c.user_id = u.id)
  on conflict do nothing;

create or replace function public.codigo_ao_criar_conta() returns trigger
  language plpgsql security definer set search_path = public as $$
begin
  perform public.garantir_codigo(new.id);
  return new;
exception when others then
  return new; -- nunca impede o cadastro
end $$;
drop trigger if exists criar_codigo_indicacao on auth.users;
create trigger criar_codigo_indicacao after insert on auth.users
  for each row execute function public.codigo_ao_criar_conta();

-- Dá dias de Pro de presente (sem cobrar). p_id evita dar duas vezes o mesmo presente.
create or replace function public.dar_dias_bonus(p_user uuid, p_dias integer, p_id text) returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare novo_fim timestamptz;
begin
  insert into public.pagamentos (id, user_id, plano, valor, status)
    values (p_id, p_user, 'bonus', 0, 'bonus')
    on conflict (id) do nothing;
  if not found then
    select pro_ate into novo_fim from public.assinaturas where user_id = p_user;
    return novo_fim;
  end if;
  insert into public.assinaturas (user_id, pro_ate)
    values (p_user, now() + make_interval(days => p_dias))
    on conflict (user_id) do update
      set pro_ate = greatest(coalesce(public.assinaturas.pro_ate, now()), now()) + make_interval(days => p_dias),
          atualizado_em = now()
    returning pro_ate into novo_fim;
  return novo_fim;
end $$;

-- Chamado pelo app logo depois que a pessoa cria a conta por um link de indicação.
create or replace function public.registrar_indicacao(p_codigo text) returns json
  language plpgsql volatile security definer set search_path = public, auth as $$
declare
  uid uuid := auth.uid();
  quem uuid;
  criada timestamptz;
begin
  if uid is null then return json_build_object('status', 'sem_login'); end if;
  if exists (select 1 from public.indicacoes where indicado = uid) then return json_build_object('status', 'ja'); end if;
  select created_at into criada from auth.users where id = uid;
  -- Só vale para conta nova (criada nos últimos 3 dias).
  if criada < now() - interval '3 days' then return json_build_object('status', 'conta_antiga'); end if;
  select user_id into quem from public.codigos_indicacao where codigo = upper(trim(coalesce(p_codigo, '')));
  if quem is null then return json_build_object('status', 'invalido'); end if;
  if quem = uid then return json_build_object('status', 'proprio'); end if;
  insert into public.indicacoes (indicado, indicador) values (uid, quem) on conflict do nothing;
  perform public.dar_dias_bonus(uid, 7, 'bonus-boas-vindas-' || uid::text);
  return json_build_object('status', 'ok', 'dias', 7);
end $$;

-- Quando a pessoa indicada paga o Pro pela 1ª vez (manual no painel ou automático), quem indicou ganha 30 dias.
create or replace function public.premiar_indicador() returns trigger
  language plpgsql security definer set search_path = public as $$
declare quem uuid;
begin
  select indicador into quem from public.indicacoes where indicado = new.user_id and premiado_em is null;
  if quem is not null then
    perform public.dar_dias_bonus(quem, 30, 'bonus-indicacao-' || new.user_id::text);
    update public.indicacoes set premiado_em = now() where indicado = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists premiar_indicador on public.pagamentos;
create trigger premiar_indicador after insert on public.pagamentos
  for each row when (new.status = 'approved' and new.valor > 0)
  execute function public.premiar_indicador();

-- Tela "Indique e ganhe" do app: meu código e quantos vieram por mim.
create or replace function public.minhas_indicacoes() returns json
  language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return null; end if;
  return json_build_object(
    'codigo', public.garantir_codigo(uid),
    'cadastros', (select count(*) from public.indicacoes where indicador = uid),
    'pagaram', (select count(*) from public.indicacoes where indicador = uid and premiado_em is not null),
    'ultimo_premio', (select max(premiado_em) from public.indicacoes where indicador = uid)
  );
end $$;

-- Página de cadastro: "Fulano te convidou". Só mostra o primeiro nome.
create or replace function public.indicacao_info(p_codigo text) returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object('nome', nullif(split_part(coalesce(p.dados ->> 'nome', ''), ' ', 1), ''))
  from public.codigos_indicacao c
  left join public.perfis p on p.user_id = c.user_id
  where c.codigo = upper(trim(coalesce(p_codigo, '')))
$$;

-- Link do orçamento: agora também manda o código de quem fez (para o convite do rodapé).
create or replace function public.doc_publico(doc_id text) returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'doc', d.dados,
    'perfil', coalesce(p.dados, '{}'::jsonb),
    'pro', public.eh_pro(d.user_id),
    'vitrine', case when public.eh_pro(d.user_id)
      then (select v.endereco from public.vitrines v where v.user_id = d.user_id and v.publicada) end,
    'indicacao', (select c.codigo from public.codigos_indicacao c where c.user_id = d.user_id)
  )
  from public.docs d
  left join public.perfis p on p.user_id = d.user_id
  where d.id = doc_id
$$;

-- Vitrine: também manda o código de quem é a vitrine.
create or replace function public.vitrine_publica(p_endereco text) returns json
  language plpgsql stable security definer set search_path = public as $$
declare
  v public.vitrines;
  p jsonb;
  pro boolean;
  fotos jsonb;
begin
  select * into v from public.vitrines where endereco = lower(p_endereco) and publicada;
  if not found then return null; end if;
  select coalesce(dados, '{}'::jsonb) into p from public.perfis where user_id = v.user_id;
  p := coalesce(p, '{}'::jsonb);
  pro := public.eh_pro(v.user_id);
  fotos := coalesce(v.dados -> 'fotos', '[]'::jsonb);
  if jsonb_typeof(fotos) <> 'array' then fotos := '[]'::jsonb; end if;
  if not pro then
    select coalesce(jsonb_agg(f.valor order by f.ordem), '[]'::jsonb) into fotos
    from jsonb_array_elements(fotos) with ordinality as f(valor, ordem) where f.ordem <= 3;
  end if;
  return json_build_object(
    'endereco', v.endereco,
    'dados', v.dados || jsonb_build_object('fotos', fotos),
    'perfil', json_build_object(
      'nome', p ->> 'nome', 'profissao', p ->> 'profissao', 'telefone', p ->> 'telefone',
      'cidade', p ->> 'cidade', 'cor', p ->> 'cor', 'logo', case when pro then p ->> 'logo' end),
    'pro', pro,
    'fechados', (select count(*) from public.docs d where d.user_id = v.user_id and d.tipo = 'orcamento' and d.dados ->> 'status' in ('aprovado', 'pago')),
    'desde', extract(year from (select u.created_at from auth.users u where u.id = v.user_id))::int,
    'indicacao', (select c.codigo from public.codigos_indicacao c where c.user_id = v.user_id)
  );
end $$;

revoke all on function public.novo_codigo_indicacao() from public, anon, authenticated;
revoke all on function public.garantir_codigo(uuid) from public, anon, authenticated;
revoke all on function public.dar_dias_bonus(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.registrar_indicacao(text) from public, anon;
revoke all on function public.minhas_indicacoes() from public, anon;
grant execute on function public.registrar_indicacao(text) to authenticated;
grant execute on function public.minhas_indicacoes() to authenticated;
grant execute on function public.indicacao_info(text) to anon, authenticated;
grant execute on function public.doc_publico(text) to anon, authenticated;
grant execute on function public.vitrine_publica(text) to anon, authenticated;

notify pgrst, 'reload schema';


create or replace function public.admin_dar_teste(uid uuid, dias integer) returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare fim timestamptz;
begin
  if not public.eh_admin() then raise exception 'SEM_PERMISSAO'; end if;
  if dias not between 1 and 60 then raise exception 'DIAS_INVALIDOS'; end if;
  insert into public.assinaturas (user_id, pro_ate)
    values (uid, now() + make_interval(days => dias))
    on conflict (user_id) do update
      set pro_ate = greatest(coalesce(public.assinaturas.pro_ate, now()), now()) + make_interval(days => dias),
          atualizado_em = now()
    returning pro_ate into fim;
  return fim;
end $$;

grant execute on function public.admin_dar_teste(uuid, integer) to authenticated;
revoke all on function public.admin_dar_teste(uuid, integer) from anon;



-- Funil: 7 dias de Pro ao mandar o 1º orçamento + contagem no painel.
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

-- ============ Contrato junto com o orçamento (igual ao contrato.sql) ============
alter table public.aprovacoes add column if not exists cpf text;
alter table public.aprovacoes add column if not exists contrato jsonb;
alter table public.aprovacoes add column if not exists origem jsonb;

-- Chamado pela página do cliente (sem login), só com o código do link.
create or replace function public.aceitar_contrato(codigo text, nome text default null, cpf text default null)
  returns timestamptz
  language plpgsql security definer set search_path = public as $$
declare d record; perfil jsonb; cpf_limpo text; cab json; quando timestamptz;
begin
  select x.id, x.user_id, x.tipo, x.dados into d from public.docs x where x.id = codigo;
  if d.id is null or d.tipo <> 'orcamento' then raise exception 'ORCAMENTO_INVALIDO'; end if;
  select coalesce(p.dados, '{}'::jsonb) - 'logo' into perfil from public.perfis p where p.user_id = d.user_id;
  cpf_limpo := nullif(left(regexp_replace(coalesce(cpf, ''), '\D', '', 'g'), 14), '');
  begin cab := current_setting('request.headers', true)::json; exception when others then cab := null; end;

  insert into public.aprovacoes (doc_id, user_id, nome, cpf, contrato, origem)
    values (
      codigo, d.user_id, nullif(left(btrim(coalesce(nome, '')), 80), ''), cpf_limpo,
      jsonb_build_object('versao', 1, 'doc', d.dados - 'status', 'perfil', coalesce(perfil, '{}'::jsonb)),
      jsonb_build_object('ip', left(split_part(coalesce(cab ->> 'x-forwarded-for', ''), ',', 1), 60), 'aparelho', left(coalesce(cab ->> 'user-agent', ''), 300))
    )
    on conflict (doc_id) do update
      set cpf = excluded.cpf, contrato = excluded.contrato, origem = excluded.origem,
          nome = coalesce(excluded.nome, aprovacoes.nome)
      where aprovacoes.contrato is null; -- já aceito antes: vale o primeiro aceite

  -- Muda a situação para "aprovado" e avisa o app (a mesma função do botão Aprovar).
  quando := public.aprovar_orcamento(codigo, nome);
  return quando;
end $$;

-- Para a página do cliente: já aceitou? Mostra nome, data e o CPF com o meio escondido.
create or replace function public.aceite_publico(codigo text) returns json
  language sql stable security definer set search_path = public as $$
  select json_build_object(
    'em', a.em,
    'nome', a.nome,
    'cpf', case when length(a.cpf) = 11 then '***.' || substr(a.cpf, 4, 3) || '.' || substr(a.cpf, 7, 3) || '-**' else a.cpf end
  )
  from public.aprovacoes a where a.doc_id = codigo
$$;

grant execute on function public.aceitar_contrato(text, text, text) to anon, authenticated;
grant execute on function public.aceite_publico(text) to anon, authenticated;

-- Avisa a API do Supabase que as tabelas e funções mudaram.
notify pgrst, 'reload schema';

-- ===================================================================
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- Fica numa tabela separada do perfil de propósito: o perfil aparece no link do cliente, os custos NUNCA.

create table if not exists public.custos (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.custos enable row level security;
drop policy if exists "custos proprios" on public.custos;
create policy "custos proprios" on public.custos for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.custos to authenticated;
revoke all on public.custos from anon;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'custos_tamanho') then
    alter table public.custos add constraint custos_tamanho check (pg_column_size(dados) < 100000) not valid;
  end if;
end $$;
