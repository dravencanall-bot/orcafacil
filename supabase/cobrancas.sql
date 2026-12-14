-- OrçaFechou: "Cobranças avulsas" (sem orçamento no app) salvas na conta.
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- Tabela separada do perfil de propósito: o perfil aparece no link do cliente, as cobranças NUNCA.

create table if not exists public.cobrancas (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.cobrancas enable row level security;
drop policy if exists "cobrancas proprias" on public.cobrancas;
create policy "cobrancas proprias" on public.cobrancas for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.cobrancas to authenticated;
revoke all on public.cobrancas from anon;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cobrancas_tamanho') then
    alter table public.cobrancas add constraint cobrancas_tamanho check (pg_column_size(dados) < 300000) not valid;
  end if;
end $$;
