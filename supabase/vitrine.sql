-- OrçaFechou: Vitrine da empresa (página pública com fotos dos trabalhos, serviços e botão de pedir orçamento).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- (Também já está incluído no fim do schema.sql.)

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
