"""Generate erd-system.puml (here) and docs/<service>/diagrams/erd-<service>.puml for Auth, Inventory and Request
from each service's init.sql, so the ERDs always match the code. (Shipment's ERD is drawn by hand in docs/shipment.)

Each init.sql is loaded into an in-memory SQLite database; tables, columns, primary keys, foreign keys and
unique constraints are read back from SQLite itself. Links between databases are only IDs (no foreign key can
cross two SQLite files), so they are listed by hand in CROSS_SERVICE below.

Run from the repo root:  python docs/system/diagrams/erd_from_schema.py
Then render, in docs/system/diagrams and in docs/{auth,inventory,request}/diagrams:
                         java -jar plantuml.jar -charset UTF-8 -Playout=smetana -Sdpi=110 -tpng -o ../img erd-*.puml
"""
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(__file__).resolve().parent
SERVICES = ["auth", "inventory", "shipment", "request"]
FOOTER = "Trần Hồng Nhật Duy"
# Per-service ERDs: footer (who owns the service) and a note on the rules a schema cannot show
SERVICE_ERDS = {
    "auth": ("Trần Hồng Nhật Duy", "users", [
        "role: MANAGER, STAFF, AUTHORIZED_STAFF (CHECK)",
        "password_hash: bcrypt, không bao giờ trả ra API",
        "Nạp từ seed.json một lần, khi bảng còn trống"]),
    "inventory": ("Nguyễn Đức Hiệu - 524H0087", "stock", [
        "Tồn dự đoán = on_hand + incoming - allocated",
        "Tồn khả dụng = on_hand - allocated - reserved",
        "reservations.assignment_id: id lần gán của Shipment,",
        "khóa idempotent của giữ chỗ / chốt / nhả",
        "stock_movements.ref_type: TRIP (xe) hoặc REQUEST (yêu cầu)"]),
    "request": ("Nguyễn Đức Hiệu - 524H0087", "requests", [
        "item_id: id mặt hàng của Inventory (không có khóa ngoại)",
        "created_by, decided_by: username từ header X-User-Name;",
        "decided_by = SYSTEM khi tự động từ chối (auto_decided = 1)",
        "suspend_deadline = lúc Treo + 4 giờ (REQUEST_SUSPEND_TTL_SEC)",
        "Mỗi lần đổi trạng thái thêm một dòng request_history"]),
}

# (parent table, child table, cardinality, column in the child) — dashed lines: an ID that points into another
# service's database. Checked against the code, not only the plan.
CROSS_SERVICE = [
    ("items", "assignment_lines", "||..o{", "item_id"),
    ("items", "trip_lines", "||..o{", "item_id"),
    ("items", "requests", "||..o{", "item_id"),
    ("assignments", "reservations", "||..o|", "assignment_id (TEXT)"),
    ("requests", "item_flags", "|o..o{", "request_id"),
    # Labels must not start a line with "=": PlantUML would render it as a heading.
    ("users", "assignments", "||..o{", "created_by, decided_by,\\nresponsible_user: users.id"),
    ("users", "vehicle_status_history", "|o..o{", "changed_by: users.id"),
    ("users", "requests", "||..o{", "created_by, decided_by:\\nusers.username"),
    ("users", "request_history", "||..o{", "changed_by: users.username"),
]


def read_schema(service: str) -> dict[str, dict]:
    """{table: {"columns": [(name, type, notnull, pk)], "fks": [(column, ref_table)], "unique": {column}}}"""
    db = sqlite3.connect(":memory:")
    db.executescript((ROOT / "backend" / "services" / service / "init.sql").read_text(encoding="utf-8"))
    tables = {}
    names = [r[0] for r in db.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid")]
    for table in names:
        columns = [(c[1], c[2] or "", bool(c[3]), c[5]) for c in db.execute(f"PRAGMA table_info('{table}')")]
        fks = [(f[3], f[2]) for f in db.execute(f"PRAGMA foreign_key_list('{table}')")]
        unique = set()
        for index in db.execute(f"PRAGMA index_list('{table}')"):
            is_unique, origin, partial = index[2], index[3], index[4]
            if is_unique and origin != "pk" and not partial:
                cols = [c[2] for c in db.execute(f"PRAGMA index_info('{index[1]}')")]
                if len(cols) == 1:
                    unique.add(cols[0])
        tables[table] = {"columns": columns, "fks": fks, "unique": unique}
    return tables


def entity(table: str, info: dict) -> list[str]:
    fk_columns = {column for column, _ in info["fks"]}
    keys, others = [], []
    for name, type_, notnull, pk in info["columns"]:
        tags = []
        if pk:
            tags.append("PK")
        if name in fk_columns:
            tags.append("FK")
        if name in info["unique"]:
            tags.append("UQ")
        mark = "* " if notnull or pk else ""
        line = f"    {mark}{name} : {type_}" + (f" <<{', '.join(tags)}>>" if tags else "")
        (keys if pk else others).append(line)
    return [f"  entity {table} {{", *keys, "    --", *others, "  }"]


def internal_links(table: str, info: dict, schema: dict) -> list[str]:
    """Solid crow's foot for each foreign key inside one database."""
    lines = []
    pk_position = {c[0]: c[3] for c in info["columns"] if c[3]}  # column -> 1-based position in the primary key
    for column, parent in info["fks"]:
        if column in info["unique"] or (pk_position.get(column) and len(pk_position) == 1):
            child_end = "o|"   # one-to-one: unique, or the whole primary key (stock.item_id)
        elif pk_position.get(column) == 1:
            child_end = "|{"   # header -> its lines (reservation -> reservation_lines): at least one line
        else:
            child_end = "o{"
        required = column in pk_position or any(c[0] == column and c[2] for c in info["columns"])
        parent_end = "||" if required else "|o"
        lines.append(f"{parent} {parent_end}--{child_end} {table}")
    return lines


def header(name: str, comment: str, footer: str = FOOTER) -> list[str]:
    return [f"@startuml {name}", f"footer {footer}", f"' {comment}", "hide circle", "set separator none",
            "hide methods", "skinparam shadowing false", "skinparam linetype ortho",
            "skinparam class {", "  BackgroundColor White", "  BorderColor Black", "}", ""]


def main() -> None:
    schemas = {service: read_schema(service) for service in SERVICES}

    lines = header("erd-system", "Generated by erd_from_schema.py from each init.sql. Solid: foreign key inside one "
                                  "database. Dashed: ID that points into another service's database.")
    links = []
    for service, schema in schemas.items():
        lines.append(f'package "{service}.db ({service.capitalize()} Service)" {{')
        for table, info in schema.items():
            lines += entity(table, info)
            links += internal_links(table, info, schema)
        lines += ["}", ""]
    known = {t for schema in schemas.values() for t in schema}
    for parent, child, card, label in CROSS_SERVICE:
        assert parent in known and child in known, (parent, child)
        links.append(f"{parent} {card} {child} : {label}")
    lines += links
    lines += ["", "note as N1", "  stock_movements.ref_type + ref_id trỏ tới lượt xe (Shipment),",
              "  lần gán (Shipment) hoặc yêu cầu (Request) tùy ref_type.", "end note", "@enduml", ""]
    (OUT / "erd-system.puml").write_text("\n".join(lines), encoding="utf-8")

    for service, (footer, anchor, note) in SERVICE_ERDS.items():
        name = f"erd-{service}"
        out = header(name, f"Generated by erd_from_schema.py from backend/services/{service}/init.sql.", footer)
        links = []
        for table, info in schemas[service].items():
            out += entity(table, info)
            links += internal_links(table, info, schemas[service])
        out += ["", *links, *([""] if links else []), f"note right of {anchor}", *(f"  {line}" for line in note), "end note", "@enduml", ""]
        (ROOT / "docs" / service / "diagrams" / f"{name}.puml").write_text("\n".join(out), encoding="utf-8")

    count = sum(len(s) for s in schemas.values())
    print(f"{count} tables: " + ", ".join(f"{s} {len(t)}" for s, t in schemas.items()))


if __name__ == "__main__":
    main()
