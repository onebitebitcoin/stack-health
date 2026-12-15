"""운영 DB 에서 내려받은 CSV 스냅숏을 로컬 SQLite 에 넣는다 (로컬 미리보기 전용).

CSV 는 운영 서버에서 읽기 전용 세션으로 만든다:
    \\copy (select * from <표> where ...) to stdout with (format csv, header, null '\\N')

    python scripts/load_prod_snapshot.py sqlite:////abs/path/dev.db <csv 폴더>

- SQLite 가 아닌 URL 이면 아무것도 하지 않고 끝난다. 운영 DB 에 쓰는 사고를 막기 위해서다.
- 대상 DB 의 표 구조를 읽어 CSV 의 열을 맞춘다. 대상에 없는 열은 건너뛴다.
- JSON 열(문자열 → 객체), 불리언(t/f), 시각(+00 오프셋), 날짜를 SQLAlchemy 가 SQLite 에 쓰는 형식으로 바꾼다.
"""
from __future__ import annotations

import csv
import json
import sys
from datetime import date, datetime
from pathlib import Path

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    Integer,
    MetaData,
    Numeric,
    create_engine,
    delete,
)

# 부모 표가 먼저 들어가야 한다 (FK 순서)
TABLE_ORDER = ("users", "videos", "posts", "follows", "comments", "post_likes", "notifications")
NULL = "\\N"

csv.field_size_limit(sys.maxsize)


def _datetime(raw: str) -> datetime:
    text = raw.replace(" ", "T", 1)
    if text.endswith(("+00", "-00")) or (len(text) > 3 and text[-3] in "+-" and text[-2:].isdigit()):
        text += ":00"
    return datetime.fromisoformat(text)


def _convert(raw: str, col_type: object) -> object:
    if raw == NULL:
        return None
    if isinstance(col_type, JSON):
        return json.loads(raw)
    if isinstance(col_type, Boolean):
        return raw in ("t", "true", "1")
    if isinstance(col_type, DateTime):
        return _datetime(raw)
    if isinstance(col_type, Date):
        return date.fromisoformat(raw)
    if isinstance(col_type, Integer):
        return int(raw)
    if isinstance(col_type, (Float, Numeric)):
        return float(raw)
    return raw


def load(url: str, folder: Path) -> None:
    if not url.startswith("sqlite:"):
        raise SystemExit(f"SQLite 전용 스크립트입니다. 받은 URL 스킴: {url.split(':', 1)[0]}")
    engine = create_engine(url)
    meta = MetaData()
    meta.reflect(bind=engine)
    with engine.begin() as conn:
        for name in reversed(TABLE_ORDER):
            if name in meta.tables:
                conn.execute(delete(meta.tables[name]))
        for name in TABLE_ORDER:
            path = folder / f"{name}.csv"
            if not path.exists():
                print(f"{name}: CSV 없음, 건너뜀")
                continue
            table = meta.tables[name]
            with path.open(newline="", encoding="utf-8") as f:
                reader = csv.DictReader(f)
                skipped = [c for c in (reader.fieldnames or []) if c not in table.c]
                rows = [
                    {k: _convert(v, table.c[k].type) for k, v in row.items() if k in table.c}
                    for row in reader
                ]
            if rows:
                conn.execute(table.insert(), rows)
            note = f" (대상에 없는 열 건너뜀: {', '.join(skipped)})" if skipped else ""
            print(f"{name}: {len(rows)}행{note}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    load(sys.argv[1], Path(sys.argv[2]))
