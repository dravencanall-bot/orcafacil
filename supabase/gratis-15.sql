-- OrçaFechou: plano grátis passa de 5 para 15 orçamentos por mês (recibos não contam).
-- Rodar uma vez no SQL Editor do Supabase. As telas do app leem este número sozinhas.
create or replace function public.limite_gratis() returns integer
  language sql immutable as $$ select 15 $$;

-- Confere: tem que aparecer 15.
select public.limite_gratis() as orcamentos_gratis_por_mes;
