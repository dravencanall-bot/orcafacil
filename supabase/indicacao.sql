-- ===================================================================
-- Indique e ganhe + convite no rodapé dos orçamentos e da vitrine.
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: ele não apaga dados.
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
