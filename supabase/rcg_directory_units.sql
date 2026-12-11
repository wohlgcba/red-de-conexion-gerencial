-- Dependencia institucional de cada integrante según Dotación.
-- Lee la copia gerencial privada por CUIT y devuelve solo datos institucionales
-- (ministerio, ruta y unidad); nunca el identificador ni contactos.
-- No modifica perfiles: lo cargado a mano en people queda intacto.
begin;

create or replace function red_conexion_gerencial.get_directory_units()
returns table (person_id uuid, ministry text, path text, unit text, synced_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select distinct on (p.id) p.id, r.value->>'ministry', r.value->>'path', r.value->>'unit', g.synced_at
  from red_conexion_gerencial.people p
  join rcg_private.directory_link_keys k on k.person_id = p.id
  join rcg_private.gerencial_snapshot_people s on s.identifier = k.link_key
  cross join lateral jsonb_array_elements(s.assignments) with ordinality as r(value, ord)
  cross join rcg_private.gerencial_snapshot g
  where p.is_active
    and g.singleton
    and red_conexion_gerencial.is_member()
    and coalesce(r.value->>'path', '') <> ''
  -- Con varias asignaciones se prefiere la gerencial y, entre ellas, la primera de la fuente.
  order by p.id, (upper(trim(r.value->>'role')) ~ '^(SUB)?GERENT[EA]([[:space:]]|$)') desc, r.ord;
$$;

revoke all on function red_conexion_gerencial.get_directory_units() from public, anon, authenticated, service_role;
grant execute on function red_conexion_gerencial.get_directory_units() to authenticated;

notify pgrst, 'reload schema';
commit;
