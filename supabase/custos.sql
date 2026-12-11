-- OrçaFechou: "Meus custos" salvos na conta (pra não perder ao trocar de celular).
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
