# -*- coding: utf-8 -*-
"""전북_순환지도.csv + 전국_업사이클링.csv -> data.json"""
import csv, json, re, sys, os

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'map-db')

def load(path):
    with open(path, encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))

def homepage(raw):
    raw = (raw or '').strip()
    if not raw:
        return ''
    # "juccb.or.kr / instagram @juccb21" 처럼 여러 개면 첫 URL만
    m = re.search(r'(https?://\S+)', raw)
    if m:
        return m.group(1).strip('.,)')
    low = raw.lower()
    ig = re.search(r'instagram\s*@?([A-Za-z0-9_.]+)', low)
    if ig:
        return 'https://www.instagram.com/' + ig.group(1).strip('.')
    first = re.split(r'\s*/\s*', raw)[0].strip()
    if ' ' in first:
        first = raw.split()[0]
    if re.match(r'^[A-Za-z0-9][A-Za-z0-9.\-]+\.[A-Za-z]{2,}', first) and not re.search(r'[^\x00-\x7f]', first):
        return 'https://' + first
    return ''

out = []
jb = load(os.path.join(SRC, '전북_순환지도.csv'))
nat = load(os.path.join(SRC, '전국_업사이클링.csv'))

def norm(rows, layer):
    res = []
    for r in rows:
        lat = (r.get('위도') or '').strip()
        lng = (r.get('경도') or '').strip()
        try:
            flat, flng = float(lat), float(lng)
        except ValueError:
            flat = flng = None   # 좌표 미확인 장소도 목록에는 남깁니다
        res.append({
            'id': f"{layer}-{r['번호']}",
            'layer': layer,
            'no': int(r['번호']),
            'cat': r['카테고리'].strip(),
            'region': r['권역/시군'].strip(),
            'name': r['이름'].strip(),
            'addr': (r.get('도로명주소') or '').strip(),
            'lat': None if flat is None else round(flat, 6),
            'lng': None if flng is None else round(flng, 6),
            'tel': (r.get('전화번호') or '').strip(),
            'hours': (r.get('운영시간') or '').strip(),
            'desc': (r.get('주요내용/품목') or '').strip(),
            'home': homepage(r.get('홈페이지/SNS')),
            'home_raw': (r.get('홈페이지/SNS') or '').strip(),
            'verified': (r.get('영업확인') or '').strip(),
            'note': (r.get('비고') or '').strip(),
        })
    return res

out = norm(jb, 'jb') + norm(nat, 'national')
data = {'generated': '2026-12-10', 'source': '되살림공유연구소 지도 DB (Google Sheets)', 'places': out}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data.json'), 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
print('jb', sum(1 for p in out if p['layer']=='jb'), 'national', sum(1 for p in out if p['layer']=='national'), 'total', len(out))
print('missing coords skipped:', [ (r['이름'], r['도로명주소']) for r in jb+nat if not (r.get('위도') or '').strip()])
print('no homepage parsed:', [p['name'] for p in out if p['home_raw'] and not p['home']])
