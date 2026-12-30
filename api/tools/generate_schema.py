#!/usr/bin/env python3
"""Genereer de SQLite-DDL uit schema.json (afgeleid van de frontend-types).

Idempotent: alleen CREATE ... IF NOT EXISTS, zodat schema.sql bij elke
boot veilig uitgevoerd mag worden zonder data te verliezen.
"""
import json
from pathlib import Path

NL = chr(10)
HERE = Path(__file__).resolve().parent
API = HERE.parent
SCHEMA = json.load(open(HERE / "schema.json", encoding="utf-8"))


def to_sql(ts: str) -> str:
    t = ts.split("|")[0].strip().lower()
    if "boolean" in t:
        return "INTEGER"
    if "number" in t:
        return "REAL"
    return "TEXT"


UUID_TABLES = {
    "motions", "profiles", "motion_votes", "motion_comments",
    "motion_signatures", "motion_attachments", "notifications",
    "comment_upvotes", "comment_downvotes", "user_activities",
    "motion_takeups",
}

INDEXES = {
    "motions": ["slug", "status", "type", "gemeente", "submission_date", "created_at"],
    "motion_votes": ["motion_id", "user_id"],
    "motion_comments": ["motion_id", "user_id", "parent_comment_id"],
    "motion_signatures": ["motion_id", "user_id"],
    "motion_attachments": ["motion_id"],
    "notifications": ["user_id", "read_status"],
    "profiles": ["username", "gemeente", "is_admin"],
    "comment_upvotes": ["comment_id", "user_id"],
    "comment_downvotes": ["comment_id", "user_id"],
    "user_activities": ["user_id"],
    "motion_takeups": ["motion_id", "user_id"],
    "site_images": ["image_key"],
}

# Kolommen die de frontend-types nog niet kennen maar de data wel nodig heeft.
# Metadata voor de extra kolommen: type en of het een boolean is.
EXTRA_COLUMN_META = {
    'policy_fields': {'sql': 'TEXT', 'bool': False, 'number': False, 'nullable': True, 'json': False},
    'motion_datum': {'sql': 'TEXT', 'bool': False, 'number': False, 'nullable': True, 'json': False},
    'policy_field': {'sql': 'TEXT', 'bool': False, 'number': False, 'nullable': True, 'json': False},
    'status_bron': {'sql': 'TEXT', 'bool': False, 'number': False, 'nullable': False, 'json': False},
    'raadsvergaderingsdatum': {'sql': 'TEXT', 'bool': False, 'number': False, 'nullable': False, 'json': False},
}

EXTRA_COLUMNS = {
    'motions': ['policy_fields TEXT', 'user_id TEXT'],
    'gemeente_moties': [
        'document_text TEXT',
        'document_text_status TEXT',
        'simple_description TEXT',
        'simple_status TEXT',
        'motion_datum TEXT',
        'policy_field TEXT',
        'status_bron TEXT',
        'raadsvergaderingsdatum TEXT',
    ],
}

# Kolommen die wel in de database bestaan, maar bewust niet in de
# API-whitelist (columns.json): de ruwe OCR-tekst uit het
# NotuBiz-tekstvenster. De backfill-tools lezen die kolom rechtstreeks
# uit SQLite, dus hij moet in het schema staan, maar de API hoeft hem
# niet te kunnen filteren of teruggeven.
#
# Het tuple is (kolom, kolom waarna hij moet staan), zodat de
# kolomvolgorde overeenkomt met de live database.
EXTRA_DDL_ONLY_COLUMNS = {
    'gemeente_moties': [('tekst_venster TEXT', 'simple_status')],
}

# Tabellen die niet uit de frontend-types komen: het gemeentelijke
# motie-archief, opgebouwd uit de NotuBiz-API.
EXTRA_TABLES = {
    'gemeente_moties': {
        'notubiz_id': 'text',
        'gemeente_slug': 'text',
        'gemeente': 'text',
        'title': 'text',
        'motion_date': 'text',
        'motion_type': 'text',
        'status': 'text',
        'indiener': 'text',
        'medeondertekenaars': 'text',
        'portefeuillehouder': 'text',
        'beleidsveld': 'text',
        'toelichting': 'text',
        'nummer': 'text',
        'partij': 'text',
        'commissie': 'text',
        'main_document_url': 'text',
        'main_document_name': 'text',
        'answer_document_url': 'text',
        'bron': 'text',
        # Geaggregeerde fractiestemming (AVG: geen persoonsnamen, geen
        # fractietoewijzing; alleen de openbare telling van de raadsstemming).
        'stem_voor': 'number',
        'stem_tegen': 'number',
        'stem_onthouden': 'number',
        'aantal_stemmen': 'number',
    },
    'gemeenten': {
        'slug': 'text',
        'gemeente': 'text',
        'aantal': 'number',
        'org_id': 'number',
        'laatste_crawl': 'text',
    },
}

# De gemeentelijke moties hebben geen UUID; de sleutel is
# (notubiz_id, gemeente_slug).
COMPOSITE_KEYS = {
    'gemeente_moties': ('notubiz_id', 'gemeente_slug'),
    'gemeenten': ('slug',),
}

# De DAO-module (community-owned besluitvorming). Eigen DDL, want deze
# tabellen hebben UNIQUE-beperkingen, defaults en foreign keys.
# De metadata is nodig voor columns.json (de whitelist van query.js).
def _t(nullable=False):
    return {"sql": "TEXT", "bool": False, "number": False, "nullable": nullable, "json": False}


def _i(nullable=False):
    return {"sql": "INTEGER", "bool": False, "number": True, "nullable": nullable, "json": False}


DAO_TABLES = {
    'dao_comment_votes': {
        'ddl': "comment_id TEXT NOT NULL REFERENCES dao_comments (id) ON DELETE CASCADE,  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  richting TEXT NOT NULL,  user_id TEXT NOT NULL,  UNIQUE (comment_id, user_id)",
        'columns': {
            "comment_id": _t(False),
            "created_at": _t(False),
            "id": _t(False),
            "richting": _t(False),
            "user_id": _t(False),
        },
    },
    'dao_comments': {
        'ddl': "body TEXT NOT NULL,  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT NOT NULL REFERENCES dao_ideeen (id) ON DELETE CASCADE,  parent_comment_id TEXT REFERENCES dao_comments (id) ON DELETE CASCADE,  role TEXT NOT NULL DEFAULT 'gebruiker',  user_id TEXT",
        'columns': {
            "body": _t(False),
            "created_at": _t(False),
            "id": _t(False),
            "idee_id": _t(False),
            "parent_comment_id": _t(True),
            "role": _t(False),
            "user_id": _t(True),
        },
    },
    'dao_events': {
        'ddl': "actor_id TEXT,  created_at TEXT NOT NULL,  data TEXT,  id TEXT PRIMARY KEY,  idee_id TEXT REFERENCES dao_ideeen (id) ON DELETE CASCADE,  type TEXT NOT NULL",
        'columns': {
            "actor_id": _t(True),
            "created_at": _t(False),
            "data": _t(True),
            "id": _t(False),
            "idee_id": _t(True),
            "type": _t(False),
        },
    },
    'dao_idee_votes': {
        'ddl': "created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT NOT NULL REFERENCES dao_ideeen (id) ON DELETE CASCADE,  keuze TEXT NOT NULL,  user_id TEXT NOT NULL,  UNIQUE (idee_id, user_id)",
        'columns': {
            "created_at": _t(False),
            "id": _t(False),
            "idee_id": _t(False),
            "keuze": _t(False),
            "user_id": _t(False),
        },
    },
    'dao_ideeen': {
        'ddl': "aantal_onthouden INTEGER NOT NULL DEFAULT 0,  aantal_tegen INTEGER NOT NULL DEFAULT 0,  aantal_voor INTEGER NOT NULL DEFAULT 0,  agent_taak_id TEXT,  body TEXT,  created_at TEXT NOT NULL,  deadline TEXT,  drempel_pct INTEGER NOT NULL DEFAULT 50,  gesloten_op TEXT,  id TEXT PRIMARY KEY,  implementatie_url TEXT,  quorum INTEGER NOT NULL DEFAULT 10,  status TEXT NOT NULL DEFAULT 'open',  titel TEXT NOT NULL,  user_id TEXT NOT NULL",
        'columns': {
            "aantal_onthouden": _i(False),
            "aantal_tegen": _i(False),
            "aantal_voor": _i(False),
            "agent_taak_id": _t(True),
            "body": _t(True),
            "created_at": _t(False),
            "deadline": _t(True),
            "drempel_pct": _i(False),
            "gesloten_op": _t(True),
            "id": _t(False),
            "implementatie_url": _t(True),
            "quorum": _i(False),
            "status": _t(False),
            "titel": _t(False),
            "user_id": _t(False),
        },
    },
    'dao_taken': {
        'ddl': "afgerond_op TEXT,  assignee TEXT NOT NULL DEFAULT 'agent',  created_at TEXT NOT NULL,  id TEXT PRIMARY KEY,  idee_id TEXT REFERENCES dao_ideeen (id) ON DELETE CASCADE,  live_url TEXT,  omschrijving TEXT,  status TEXT NOT NULL DEFAULT 'open',  titel TEXT NOT NULL",
        'columns': {
            "afgerond_op": _t(True),
            "assignee": _t(False),
            "created_at": _t(False),
            "id": _t(False),
            "idee_id": _t(True),
            "live_url": _t(True),
            "omschrijving": _t(True),
            "status": _t(False),
            "titel": _t(False),
        },
    },
}

# Indexen op de DAO-tabellen.
DAO_INDEXES = [
    ("idx_dao_ideeen_status", "dao_ideeen", "status"),
    ("idx_dao_ideeen_user_id", "dao_ideeen", "user_id"),
    ("idx_dao_ideeen_created_at", "dao_ideeen", "created_at"),
    ("idx_dao_idee_votes_idee_id", "dao_idee_votes", "idee_id"),
    ("idx_dao_idee_votes_user_id", "dao_idee_votes", "user_id"),
    ("idx_dao_comments_idee_id", "dao_comments", "idee_id"),
    ("idx_dao_comments_parent_comment_id", "dao_comments", "parent_comment_id"),
    ("idx_dao_comment_votes_comment_id", "dao_comment_votes", "comment_id"),
    ("idx_dao_comment_votes_user_id", "dao_comment_votes", "user_id"),
    ("idx_dao_taken_idee_id", "dao_taken", "idee_id"),
    ("idx_dao_taken_status", "dao_taken", "status"),
    ("idx_dao_events_idee_id", "dao_events", "idee_id"),
    ("idx_dao_events_created_at", "dao_events", "created_at"),
]

ddl = [
    "-- Gegenereerd door tools/generate_schema.py -- niet met de hand wijzigen.",
    "-- Idempotent: veilig uitvoeren bij elke start.",
    "--",
    "-- De dao_*-tabellen zijn de community-owned DAO-module. Ze hebben",
    "-- UNIQUE-beperkingen en foreign keys, en staan daarom apart in de",
    "-- generator (DAO_TABLES).",
    "",
]

columns_meta = {}

all_tables = dict(SCHEMA)
all_tables.update(EXTRA_TABLES)

for table, cols in all_tables.items():
    ddl.append("CREATE TABLE IF NOT EXISTS " + table + " (")
    parts = []
    meta = {}
    for col, ts in cols.items():
        sql_t = to_sql(ts)
        parts.append("  " + col + " " + sql_t)
        meta[col] = {
            "sql": sql_t,
            "bool": "boolean" in ts.lower(),
            "number": "number" in ts.lower(),
            "nullable": "null" in ts.lower(),
            "json": "json" in ts.lower(),
        }
    extra_sql = ["  " + extra for extra in EXTRA_COLUMNS.get(table, [])]
    for extra, after_col in EXTRA_DDL_ONLY_COLUMNS.get(table, []):
        # Op de juiste plek zetten, zodat de kolomvolgorde gelijk blijft
        # aan de live database.
        known = [p.strip().split()[0] for p in parts]
        pos = len(extra_sql)
        for i, name in enumerate(known + [e.strip().split()[0] for e in extra_sql]):
            if name == after_col:
                pos = i + 1 - len(known)
                break
        extra_sql.insert(max(pos, 0), "  " + extra)
    parts.extend(extra_sql)
    for extra in EXTRA_COLUMNS.get(table, []):
        col_name = extra.split()[0]
        default_meta = {"sql": extra.split()[-1], "bool": False,
                         "number": False, "nullable": True, "json": False}
        meta[col_name] = dict(EXTRA_COLUMN_META.get(col_name, default_meta))
    if table in UUID_TABLES and "id" in cols:
        parts.append("  PRIMARY KEY (id)")
    elif table in COMPOSITE_KEYS:
        key = ", ".join(COMPOSITE_KEYS[table])
        parts.append("  PRIMARY KEY (" + key + ")")
    ddl.append(",".join(parts))
    ddl.append(");")
    ddl.append("")
    columns_meta[table] = meta

# De DAO-tabellen hebben eigen DDL (UNIQUE, defaults, foreign keys).
for table, spec in DAO_TABLES.items():
    ddl.append("CREATE TABLE IF NOT EXISTS " + table + " (")
    ddl.append("  " + spec["ddl"])
    ddl.append(");")
    ddl.append("")
    columns_meta[table] = spec["columns"]

for table, idx_cols in INDEXES.items():
    if table not in all_tables:
        continue
    for col in idx_cols:
        if col not in all_tables[table]:
            continue
        ddl.append("CREATE INDEX IF NOT EXISTS idx_" + table + "_" + col + " ON " + table + " (" + col + ");")
ddl.append("")

# Indexen voor het gemeentelijke motie-archief.
for col in ("gemeente_slug", "motion_date", "status", "motion_type",
            "motion_datum", "policy_field"):
    ddl.append("CREATE INDEX IF NOT EXISTS idx_gemeente_moties_" + col
               + " ON gemeente_moties (" + col + ");")
ddl.append("")

for name, table, col in DAO_INDEXES:
    ddl.append("CREATE INDEX IF NOT EXISTS " + name + " ON " + table + " (" + col + ");")
ddl.append("")

out = API / "src" / "schema.sql"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(NL.join(ddl), encoding="utf-8")
print("schema.sql geschreven: " + str(out) + " (" + str(len(SCHEMA)) + " tabellen)")

cols_out = API / "src" / "columns.json"
cols_out.write_text(json.dumps(columns_meta, indent=2) + NL, encoding="utf-8")
print("columns.json geschreven: " + str(cols_out))
