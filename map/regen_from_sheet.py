# -*- coding: utf-8 -*-
"""구글 시트(gviz CSV) -> data.json  (지도 내장 데이터)
   2026-12-11: 전북_순환지도·전국_업사이클링 두 탭을 그대로 받아 data.json을 다시 만듭니다.
   gviz는 기본 헤더 추론이 깨지는 탭이 있어 headers=0 으로 받습니다.
"""
import csv, json, os, re, subprocess, sys, urllib.parse, datetime

SHEET_ID = '1DNQN3r1WgSHAlXG_jMWtM2So3SmTXPeaW5__95K-HoU'
TABS = [('jb', '전북_순환지도'), ('national', '전국_업사이클링')]
HERE = os.path.dirname(os.path.abspath(__file__))

def fetch_csv(tab, dest):
    url = ('https://docs.google.com/spreadsheets/d/' + SHEET_ID +
           '/gviz/tq?tqx=out:csv&headers=0&sheet=' + urllib.parse.quote(tab))
    subprocess.run(['curl', '-s', url, '-o', dest], check=True)
    with open(dest, encoding='utf-8-sig') as f:
        return list(csv.reader(f))

def homepage(raw):
    raw = (raw or '').strip()
    if not raw:
        return ''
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

# 헤더 이름이 비어 나오는 열(번호·위도·경도)이 있어 열 위치로 읽습니다.
COLS = {'번호': 0, '카테고리': 1, '권역/시군': 2, '이름': 3, '도로명주소': 4,
        '위도': 5, '경도': 6, '전화번호': 7, '운영시간': 8, '주요내용/품목': 9,
        '홈페이지/SNS': 10, '영업확인': 11, '비고': 12}

def norm(rows, layer):
    out = []
    for r in rows[1:]:
        if not r or not r[0].strip():
            continue
        get = lambda k: (r[COLS[k]].strip() if COLS[k] < len(r) else '')
        lat, lng = get('위도'), get('경도')
        try:
            flat, flng = float(lat), float(lng)
        except ValueError:
            flat = flng = None
        out.append({
            'id': '%s-%s' % (layer, get('번호')),
            'layer': layer,
            'no': int(float(get('번호'))),
            'cat': get('카테고리'),
            'region': get('권역/시군'),
            'name': get('이름'),
            'addr': get('도로명주소'),
            'lat': None if flat is None else round(flat, 6),
            'lng': None if flng is None else round(flng, 6),
            'tel': get('전화번호'),
            'hours': get('운영시간'),
            'desc': get('주요내용/품목'),
            'home': homepage(get('홈페이지/SNS')),
            'home_raw': get('홈페이지/SNS'),
            'verified': get('영업확인'),
            'note': get('비고'),
        })
    return out

os.makedirs(os.path.join(HERE, '..', 'tmp'), exist_ok=True)
places = []
for layer, tab in TABS:
    rows = fetch_csv(tab, os.path.join(HERE, '..', 'tmp', layer + '.csv'))
    got = norm(rows, layer)
    print('%-9s %s  rows=%d' % (layer, tab, len(got)))
    places.append(got)

places = places[0] + places[1]
data = {'generated': datetime.date.today().isoformat(), 'source': '되살림공유연구소 지도 DB (Google Sheets)', 'places': places}
with open(os.path.join(HERE, 'data.json'), 'w', encoding='utf-8') as f:
    json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

from collections import Counter
for layer in ('jb', 'national'):
    sub = [p for p in places if p['layer'] == layer]
    print(layer, len(sub), dict(Counter(p['cat'] for p in sub).most_common()))
print('좌표 없음:', [(p['name'], p['region']) for p in places if p['lat'] is None])
print('total', len(places))
