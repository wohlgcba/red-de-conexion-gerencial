-- Keep existing Experiencias tags filterable as Intercambio in the editorial queue.
begin;
create or replace function rcg_private.portal_publication_tags(p_content jsonb)
returns text[] language sql immutable set search_path='' as $$
  with labels as (
    select regexp_replace(btrim(raw.label), '^#+[[:space:]]*', '') as label
    from jsonb_array_elements_text(coalesce(p_content->'tags','[]'::jsonb) || jsonb_build_array(p_content->>'topic')) as raw(label)
  ), canonical as (
    select case rcg_private.admin_norm(label)
      when 'innovacion' then 'Innovación'
      when 'innovacion publica' then 'Innovación'
      when 'experiencias' then 'Intercambio'
      when 'intercambio' then 'Intercambio'
      else label
    end as label
    from labels
    where rcg_private.admin_norm(label) not in ('', 'sin tematica')
  )
  select array(select distinct label from canonical order by label)
$$;
revoke all on function rcg_private.portal_publication_tags(jsonb) from public, anon, authenticated, service_role;
commit;
