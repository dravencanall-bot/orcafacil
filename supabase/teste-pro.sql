-- OrçaFechou: botão "+15 dias grátis" no painel do dono (teste do Pro).
-- Cole TUDO isto no Supabase em "SQL Editor" > "New query" e clique em "Run".
-- Pode rodar de novo sem problema: não apaga nenhum dado.
-- Diferente do "+30 dias": NÃO conta como pagamento (não entra na receita
-- nem no "Já pagou") e não aprova pedido de Pix pendente.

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

-- Avisa a API do Supabase que as funções mudaram.
notify pgrst, 'reload schema';
