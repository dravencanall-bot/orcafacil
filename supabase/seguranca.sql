-- OrçaFechou: reforço de segurança (dezembro/2026).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.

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
