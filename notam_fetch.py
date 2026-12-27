"""抓韓國國土交通部 AIM 的國內有效航空公告（NOTAM），整理成 notam.json 給「韓國飛行地圖」用。
只留下離地 150 公尺以下、和無人機有關的項目。資料來源：https://aim.koca.go.kr/xNotam/
用法：python notam_fetch.py 輸出檔        （加 --raw 檔案 可改讀已存的原始資料測試）"""
import json, math, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

URL = 'https://aim.koca.go.kr/xNotam/searchValidNotam.do?ibpage=%d'
HOURS = 72          # 往後看幾小時
LOW_FT = 500        # 下限高於這個高度的公告不影響無人機
NM = 1.852
UTC = timezone.utc
MON = {m: i + 1 for i, m in enumerate('JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split())}


def fetch(now):
    end = now + timedelta(hours=HOURS)
    form = {'search_type': 'V', 'sch_inorout': 'D', 'sch_series': '', 'sch_snow_series': '', 'sch_select': '',
            'sch_from_date': now.strftime('%Y-%m-%d'), 'sch_from_time': now.strftime('%H%M'),
            'sch_to_date': end.strftime('%Y-%m-%d'), 'sch_to_time': end.strftime('%H%M'),
            'sch_notam_no': '', 'sch_elevation_min': '', 'sch_elevation_max': '', 'sch_airport': '', 'sch_full_text': ''}
    body, rows, total = urllib.parse.urlencode(form).encode(), [], None
    for page in range(1, 21):
        req = urllib.request.Request(URL % page, body, {'Content-Type': 'application/x-www-form-urlencoded',
                                                        'User-Agent': 'korea-drone-map (personal, every 2h)'})
        for tries in range(3):
            try:
                d = json.load(urllib.request.urlopen(req, timeout=60))
                break
            except Exception:
                if tries == 2:
                    raise
                time.sleep(10)
        total = int(d['Total'])
        rows += d['DATA']
        if len(rows) >= total or not d['DATA']:
            break
        time.sleep(1)
    if not rows or len(rows) < total:
        raise SystemExit(f'資料不完整：{len(rows)}/{total}')
    return rows


def stamp(s):
    m = re.match(r'(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})', s or '')
    return datetime(2000 + int(m[1]), *map(int, m.groups()[1:]), tzinfo=UTC) if m else None


def windows(d, s, e, now):
    """把 D) 欄的時段展開成未來 HOURS 小時內的 [起, 迄]。看不懂就回傳 None，由網頁當成整段有效。"""
    lim = now + timedelta(hours=HOURS)
    out = []
    if not d:
        out = [(s, e)]
    else:
        days = {}
        first, last = max(s, now - timedelta(days=2)).date(), min(e, lim).date()
        cal = [first + timedelta(days=i) for i in range((last - first).days + 1)]
        mon = None
        for seg in re.sub(r'\s+', ' ', d).strip().split(','):
            tok, when, times = seg.split(), [], []
            for t in tok:
                if t in MON:
                    mon = MON[t]
                elif re.fullmatch(r'\d{4}-\d{4}', t):
                    times.append((t[:4], t[5:]))
                elif re.fullmatch(r'\d{2}', t) and not times:
                    when.append((int(t), int(t)))
                elif re.fullmatch(r'\d{2}-\d{2}', t) and not times:
                    when.append((int(t[:2]), int(t[3:])))
                elif t in ('DLY', 'DAILY'):
                    pass
                else:
                    return None
            if not times:
                return None
            for c in cal:
                if not when or (any(a <= c.day <= b for a, b in when) and (mon is None or c.month == mon)):
                    days.setdefault(c, []).extend(times)
        for c, ts in days.items():
            for a, b in ts:
                if int(a[:2]) > 23 or int(b[:2]) > 24:
                    return None
                base = datetime(c.year, c.month, c.day, tzinfo=UTC)
                x = base + timedelta(hours=int(a[:2]), minutes=int(a[2:]))
                y = base + timedelta(hours=int(b[:2]), minutes=int(b[2:]))
                if y <= x:
                    y += timedelta(days=1)
                out.append((max(x, s), min(y, e)))
    out = sorted((a, b) for a, b in out if b > now and a < lim and b > a)
    merged = []
    for a, b in out:                     # 2359 接 0000 視為連續
        if merged and (a - merged[-1][1]).total_seconds() <= 120:
            merged[-1][1] = max(b, merged[-1][1])
        else:
            merged.append([a, b])
    return [[int(a.timestamp()), int(b.timestamp())] for a, b in merged]


def deg(s):
    k = 3 if s[-1] in 'EW' else 2
    r = s[k:-1]
    return round(int(s[:k]) + int(r[:2]) / 60 + (float(r[2:]) / 3600 if len(r) > 2 else 0), 5)


PT = r'(\d{4}(?:\d\d(?:\.\d+)?)?N)\s*(\d{5}(?:\d\d(?:\.\d+)?)?E)'
pts = lambda t: [[deg(a), deg(b)] for a, b in re.findall(PT, t)]
circle = lambda p, km: {'c': p, 'r': round(km, 3)}


def corridor(line, km):
    g = [circle(p, km) for p in line]
    for a, b in zip(line, line[1:]):
        kx = 111.32 * math.cos(math.radians((a[0] + b[0]) / 2))
        dx, dy = (b[1] - a[1]) * kx, (b[0] - a[0]) * 110.9
        n = math.hypot(dx, dy)
        if n:
            ox, oy = -dy / n * km / kx, dx / n * km / 110.9
            g.append({'p': [[round(q[0] + s * oy, 5), round(q[1] + s * ox, 5)] for q, s in ((a, 1), (b, 1), (b, -1), (a, -1))]})
    return g


def shape(text, q):
    """回傳 (圖形, 是否為概略範圍)。解析不了就用 Q 欄的圓，寧可畫大。"""
    t = re.sub(r'(?<=\d)[\r\n]+(?=[\dNE.])', '', text)     # 座標被換行切斷
    t = re.sub(r'\s+', ' ', t)
    m = re.search(r'(\d{4})N(\d{5})E(\d{3})', q)
    around = [circle([deg(m[1] + 'N'), deg(m[2] + 'E')], int(m[3]) * NM)] if m and int(m[3]) <= 60 else []
    cs = [circle([deg(a), deg(b)], float(r) * (NM if u == 'NM' else 1 if u == 'KM' else .001)) for r, u, a, b in
          re.findall(r'CIRCLE,? (?:WITH )?(?:A )?RADIUS (?:OF )?(\d*\.?\d+) ?(NM|KM|M) CENT(?:ERED|RED) (?:ON|AT) ' + PT, t)]
    p = pts(t)
    if cs and 'BOUNDED' not in t and 'EITHER SIDE' not in t:
        return cs, False
    if not cs and re.search(r'\bARC\b', t) is None and not re.search(r'\bEXC', t):
        w = re.search(r'(\d*\.?\d+) ?NM EITHER SIDE', t)
        if w and len(p) >= 2 and t.count('EITHER SIDE') == 1:
            return corridor(p, float(w[1]) * NM), False
        if 'BOUNDED' in t and t.count('BOUNDED') == 1 and len(p) >= 3:
            return [{'p': p}], False
    return around, True


def convert(rows, now):
    out, seen = [], set()
    for d in rows:
        no, code, full = d['NOTAM_NO'], d['QCODE'] or '', d['FULL_TEXT'] or ''
        q = (re.search(r'Q\)(.*)', full) or [''])[0]
        e = re.search(r'E\)(.*?)(?=[\r\n]+F\)|\)\s*$)', full, re.S)
        text = (e[1] if e else full).strip()
        drone = re.search(r'\b(UAS|UAV|UNMANNED|DRONES?)\b', text)
        if no in seen or not (re.match(r'Q(R[A-Z]|W[A-Z]|GW)', code) or drone) or code[-2:] in ('CD', 'CN'):
            continue
        lo = re.search(r'/(\d{3})/(\d{3})/', q)
        if lo and int(lo[1]) * 100 > LOW_FT:
            continue
        s, end = stamp(d['EFFECTIVESTART']), stamp(d['EFFECTIVEEND']) or now + timedelta(days=3650)
        dm = re.search(r'\nD\)(.*?)(?=[\r\n]+E\))', full, re.S)
        w = windows(dm[1] if dm else '', s, end, now)
        if w == []:
            continue
        kind = 'P' if code.startswith('QRP') else 'R' if code[:3] in ('QRT', 'QRR') else 'O'
        refs = re.findall(r'\bRK ?([RD]\d+[A-Z]?)\b', text)
        g, rough = shape(text, q)
        fg = re.search(r'F\)(.*?)G\)(.*?)\)?\s*$', full, re.S)
        seen.add(no)
        out.append({'id': no, 'q': code, 'k': kind, 'w': w, 's': int(s.timestamp()), 'e': int(end.timestamp()), 'g': g,
                    **({'est': 1} if rough and not (refs and not pts(text)) else {}), **({'ref': refs} if refs and not pts(text) else {}),
                    **({'dr': 1} if drone else {}), 'h': re.sub(r'\s+', ' ', f'{fg[1].strip()} - {fg[2].strip()}') if fg else '',
                    'x': re.sub(r'[ \t\r]+', ' ', text)[:600]})
    return out


if __name__ == '__main__':
    now = datetime.now(UTC).replace(microsecond=0)
    if '--raw' in sys.argv:
        rows = json.load(open(sys.argv[sys.argv.index('--raw') + 1]))
    else:
        rows = fetch(now)
    items = convert(rows, now)
    if not items:
        raise SystemExit('沒有任何項目，視為異常，不更新')
    json.dump({'t': int(now.timestamp()), 'total': len(rows), 'hours': HOURS, 'items': items},
              open(sys.argv[1], 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(rows), '筆公告，留下', len(items), '筆')
