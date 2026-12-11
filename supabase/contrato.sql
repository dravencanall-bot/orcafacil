-- OrçaFechou: contrato junto com o orçamento (o cliente aceita pelo link).
-- Precisa do aprovacao.sql já rodado (ele já está no schema.sql).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.

-- Guarda, junto com a aprovação: CPF do cliente, uma cópia do orçamento e dos seus dados
-- do jeito que estavam na hora do aceite (se você editar depois, a cópia aceita não muda),
-- e de onde veio o aceite (endereço de internet e aparelho), que ajudam a provar quem aceitou.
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
