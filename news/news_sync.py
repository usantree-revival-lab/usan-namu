#!/usr/bin/env python3
"""되살림 소식 — 대기 중인 폼 응답을 구글 시트 `되살림_소식` 탭에 옮겨 적는다.

`check.sh`(3분마다)가 새 응답을 `state/pending.json` 에 쌓아 두면,
이 스크립트가 그 내용을 시트에 붙이고 pending 을 지운다.
/news/ 페이지는 그 탭을 gviz CSV 로 읽어 카드를 그린다.

사용:  python3 news_sync.py --pending <state/pending.json> [--dry-run]
출력(마지막 줄): {"added": N, "rows": [...], "skipped": [...]}
"""

import argparse
import csv
import io
import json
import os
import subprocess
import sys
import urllib.parse
import urllib.request

ACCOUNT = "justicejeonju@gmail.com"
SHEET_ID = "1DNQN3r1WgSHAlXG_jMWtM2So3SmTXPeaW5__95K-HoU"
TAB = "되살림_소식"
FIELDS = ["수리·수선", "업사이클링", "친환경", "기타"]
LEGACY = {  # 예전 분야 이름 → 지금 네 가지
    "다회용기": "친환경",
    "다회용": "친환경",
    "공유": "친환경",
    "제로웨이스트": "친환경",
    "기후": "친환경",
    "새활용": "업사이클링",
    "수리": "수리·수선",
    "수선": "수리·수선",
}
HERE = os.path.dirname(os.path.abspath(__file__))


def gog_json(args, timeout=120):
    proc = subprocess.run(
        ["gog", "--account", ACCOUNT] + args + ["--json"],
        capture_output=True, text=True, timeout=timeout,
    )
    raw = (proc.stdout or "").strip()
    lines = [ln for ln in raw.splitlines()
             if not ln.startswith("<<<") and not ln.startswith("Source:") and ln.strip() != "---"]
    text = "\n".join(lines).strip()
    if not text:
        raise RuntimeError((proc.stderr or "gog: empty output")[:500])
    data = json.loads(text)
    if not data.get("ok"):
        raise RuntimeError("gog 실패: %s" % (data.get("message") or data)[:400])
    return data.get("data") or {}


def norm_url(u):
    u = (u or "").strip()
    if u and not u.lower().startswith(("http://", "https://")):
        u = "https://" + u
    try:
        p = urllib.parse.urlsplit(u)
    except ValueError:
        return ""
    if not p.netloc or "." not in p.netloc:
        return ""
    return urllib.parse.urlunsplit((p.scheme.lower(), p.netloc.lower(), p.path.rstrip("/"), p.query, ""))


def existing_links():
    """이미 시트에 있는 링크(중복 확인용). 실패하면 빈 집합."""
    url = ("https://docs.google.com/spreadsheets/d/%s/gviz/tq?tqx=out:csv&headers=1&sheet=%s"
           % (SHEET_ID, urllib.parse.quote(TAB)))
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=25) as r:
            text = r.read().decode("utf-8", "replace")
        rows = list(csv.reader(io.StringIO(text)))
        idx = rows[0].index("링크") if rows and "링크" in rows[0] else 6
        return {norm_url(r[idx]) for r in rows[1:] if len(r) > idx and r[idx].strip()}
    except Exception as e:  # noqa: BLE001
        print("시트 읽기 실패(중복 확인 생략): %s" % e, file=sys.stderr)
        return set()


def norm_date(s, fallback):
    """게시일은 YYYY-MM-DD 만 받아들인다."""
    import re
    m = re.search(r"(\d{4})[-./]?(\d{2})[-./]?(\d{2})", (s or "").strip())
    if m:
        return "%s-%s-%s" % m.groups()
    return fallback


def norm_field(value):
    """폼·시트에서 온 분야를 네 가지 중 하나로 맞춘다."""
    v = (value or "").strip()
    if v in FIELDS:
        return v
    squashed = "".join(v.split())
    for name in FIELDS:
        if "".join(name.split()) == squashed:
            return name
    if v in LEGACY:
        return LEGACY[v]
    if squashed in LEGACY:
        return LEGACY[squashed]
    return "기타"


def row_from(item):
    """check.sh 가 모아 둔 항목 → 시트 한 줄. 쓸 수 없으면 (None, 이유)."""
    link = norm_url(item.get("url"))
    if not link:
        return None, "링크 주소가 올바르지 않음"
    field = norm_field(item.get("field"))
    title = (item.get("title") or "").strip()[:200]
    if not title:
        title = (item.get("source") or "").strip()[:120] or urllib.parse.urlsplit(link).netloc
    return [
        (item.get("when") or "")[:16],                      # 접수일시
        norm_date(item.get("date"), (item.get("when") or "")[:10]),  # 게시일
        field,
        title,
        (item.get("summary") or "").strip()[:600],
        (item.get("source") or "").strip()[:60],
        link,
        (item.get("thumb") or "").strip()[:500],
        (item.get("poster") or "").strip()[:40],
    ], None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pending", required=True)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    if not os.path.exists(args.pending):
        print(json.dumps({"added": 0, "rows": [], "skipped": [], "note": "대기 중인 소식 없음"},
                         ensure_ascii=False))
        return 0

    with open(args.pending, encoding="utf-8") as f:
        pending = json.load(f)
    if isinstance(pending, dict):
        pending = pending.get("items") or []

    known = existing_links()
    rows, skipped = [], []
    for item in pending:
        row, why = row_from(item)
        if row is None:
            skipped.append({"responseId": item.get("responseId"), "why": why})
            continue
        if row[6] in known:
            skipped.append({"responseId": item.get("responseId"), "why": "이미 올라온 링크: " + row[6]})
            continue
        known.add(row[6])
        rows.append(row)

    if rows and not args.dry_run:
        payload_path = os.path.join(HERE, ".tmp_append.json")
        with open(payload_path, "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False)
        try:
            gog_json(["sheets", "append", SHEET_ID, TAB + "!A1",
                      "--values-json", "@" + payload_path, "--input", "RAW"])
        finally:
            try:
                os.remove(payload_path)
            except OSError:
                pass

    if not args.dry_run:
        try:
            os.remove(args.pending)
        except OSError:
            pass

    print(json.dumps({"added": len(rows), "rows": rows, "skipped": skipped}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
