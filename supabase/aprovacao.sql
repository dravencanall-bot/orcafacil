-- OrçaFechou: botão "Aprovar orçamento" na página do cliente.
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- (Também já está incluído no fim do schema.sql.)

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

-- Avisa a API do Supabase que as tabelas e funções mudaram.
notify pgrst, 'reload schema';
