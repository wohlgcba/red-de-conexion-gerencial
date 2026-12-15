"""Add the people missing from the Directory, reading the previous Red's workbook.

Usage (PowerShell, paths in quotes):
  python scripts/import_people.py            # rehearsal, rolled back
  python scripts/import_people.py --apply    # commits

Someone already in the Directory, by email or by CUIT/CUIL, is never modified or duplicated; the
transaction aborts if any existing row changes. People listed as removed in the workbook are skipped.
It does not create accounts: see provision_cuit_users.py. The workbook must never be committed.
"""
from __future__ import annotations

import argparse
import json
import re
from datetime import datetime
from pathlib import Path

from openpyxl import load_workbook

from import_metrics_history import run
from supabase_project import ROOT

SHEET = 'Respuestas de formulario 1'
BASIS = 'CUIT validado en XLSX Directorio; alta de faltantes desde el directorio anterior'
QUOTE = '$rcg_people$'


def text(value: object) -> str:
    # Excel guarda teléfonos y CUIT como números: 1145678901 puede llegar como 1145678901.0.
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    return re.sub(r'\s+', ' ', str(value)).strip() if value is not None else ''


def digits(value: object) -> str:
    return re.sub(r'\D', '', text(value))


def read_people(path: Path) -> tuple[list[dict], int]:
    workbook = load_workbook(path, read_only=True, data_only=True)
    rows = list(workbook[SHEET].iter_rows(values_only=True))
    removed = list(workbook['Eliminados'].iter_rows(min_row=2, values_only=True))
    workbook.close()
    headers = [text(value) for value in rows[0]]
    if headers[1] != 'Apellido' or headers[3] != 'Nombre' or not headers[9].startswith('Email') or headers[11] != 'Cuit':
        raise SystemExit('La estructura del XLSX cambió; se canceló la importación.')
    kept = {digits(row[11]) for row in rows[1:]}
    gone = {digits(row[11]) for row in removed if row[13] == 'ELIMINADO_MANUAL'} - kept - {''}
    people, emails = [], set()
    for number, row in enumerate(rows[1:], 2):
        if not any(text(value) for value in row):
            continue
        email = text(row[9]).lower()
        if email.count('@') != 1 or email in emails or not all(text(row[i]) for i in (1, 3, 4, 5)):
            raise SystemExit(f'Faltan datos obligatorios o el correo está repetido en la fila {number}.')
        emails.add(email)
        if digits(row[11]) in gone:
            continue
        people.append({'row': number, 'at': row[0].isoformat() if isinstance(row[0], datetime) else None, 'given': text(row[3]), 'family': text(row[1]),
                       'role': text(row[4]), 'ministry': text(row[5]), 'secretariat': text(row[6]), 'directorate': text(row[7]), 'phone': text(row[8]),
                       'email': email, 'topics': text(row[10]), 'key': digits(row[11])})
    return people, len(rows) - 1


def build_sql(people: list[dict], apply: bool) -> str:
    payload = json.dumps(people, ensure_ascii=False)
    if QUOTE in payload:
        raise SystemExit('El libro contiene el delimitador reservado; no se generó SQL.')
    return f"""begin;
select set_config('rcg.admin_reason', 'Alta de faltantes desde el directorio anterior', true);
create temporary table people_before on commit drop as select id, to_jsonb(p) as value from red_conexion_gerencial.people p;
create temporary table source on commit drop as
  select * from jsonb_to_recordset({QUOTE}{payload}{QUOTE}::jsonb) x("row" integer, at timestamp, given text, family text, role text, ministry text,
    secretariat text, directorate text, phone text, email text, topics text, key text);
create temporary table missing on commit drop as
  select gen_random_uuid() as id, s.* from source s
  where not exists(select 1 from red_conexion_gerencial.people p where lower(trim(p.email)) = s.email)
    and not exists(select 1 from rcg_private.directory_link_keys k where k.link_key = s.key);
insert into red_conexion_gerencial.people(id, source_sheet, source_row, source_registered_at, given_name, family_name, position_title, ministry,
    secretariat, directorate, directorate_id, phone, email, advisory_topics)
  select m.id, '{SHEET}', m."row", m.at, m.given, m.family, m.role, m.ministry, nullif(m.secretariat, ''), nullif(m.directorate, ''),
    (select d.id from red_conexion_gerencial.directorates d where lower(trim(d.name)) = lower(m.directorate) and lower(trim(d.ministry)) = lower(m.ministry)
      and lower(trim(coalesce(d.secretariat, ''))) = lower(m.secretariat) and d.is_active limit 1),
    m.phone, m.email, nullif(m.topics, '')
  from missing m;
insert into rcg_private.directory_link_keys(person_id, link_key, verified_at, verification_basis)
  select id, key, now(), '{BASIS}' from missing where rcg_private.valid_link_key(key);
do $$ begin
  if exists(select 1 from people_before b left join red_conexion_gerencial.people p on p.id = b.id where to_jsonb(p) is distinct from b.value)
    then raise exception 'Existing people changed'; end if;
end $$;
select (select count(*) from people_before) as before, (select count(*) from red_conexion_gerencial.people) as after,
  (select count(*) from missing) as added, (select count(*) from missing m join rcg_private.directory_link_keys k on k.person_id = m.id) as with_key,
  (select jsonb_agg("row" order by "row") from missing) as rows, {'true' if apply else 'false'} as committed;
{'commit' if apply else 'rollback'};
"""


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--xlsx', type=Path, default=ROOT / 'Directorio Red Gerencial .xlsx')
    parser.add_argument('--apply', action='store_true', help='confirmar los cambios; sin esta opción se revierten')
    args = parser.parse_args()
    found, total = read_people(args.xlsx)
    print(json.dumps({'workbook': total, 'eligible': len(found)}))
    print(json.dumps(run(build_sql(found, args.apply), args.apply), ensure_ascii=False, indent=1))
