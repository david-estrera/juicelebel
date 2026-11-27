"""Run a SQL file against the linked Supabase project via Management API."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request


def main() -> int:
    token = os.environ.get("SUPABASE_ACCESS_TOKEN")
    ref = os.environ.get("SUPABASE_PROJECT_REF", "clvgxfpxnvtgihirvihx")
    if not token:
        print("SUPABASE_ACCESS_TOKEN is not set", file=sys.stderr)
        return 1
    if len(sys.argv) < 2:
        print("usage: supabase_query.py <sql-file|->", file=sys.stderr)
        return 1
    source = sys.argv[1]
    sql = sys.stdin.read() if source == "-" else open(source, encoding="utf-8").read()
    body = json.dumps({"query": sql}).encode()
    req = urllib.request.Request(
        f"https://api.supabase.com/v1/projects/{ref}/database/query",
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as response:
            payload = response.read().decode()
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors="replace")
        print(f"HTTP {error.code}", file=sys.stderr)
        print(detail[:8000], file=sys.stderr)
        return 1
    print(payload[:8000] if payload else "OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
