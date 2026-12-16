#!/usr/bin/env python3
"""מעדכן את ה-Content-Security-Policy ב-index.html וב-watch.html לפי ה-hash של הסקריפטים הפנימיים.
להריץ אחרי כל שינוי בקוד:  python3 tools/csp.py"""
import re, hashlib, base64, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = ("default-src 'self'; script-src 'self' {h} https://unpkg.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://code.jquery.com https://www.govmap.gov.il https://*.govmap.gov.il; "
        "style-src 'self' 'unsafe-inline' https://unpkg.com https://fonts.googleapis.com https://*.govmap.gov.il; font-src https://fonts.gstatic.com data:; "
        "img-src 'self' https: data: blob:; media-src 'self' blob:; connect-src 'self' https: wss:; frame-src https://*.govmap.gov.il; worker-src 'self'; "
        "manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'")
for name in ['index.html', 'watch.html', 'terms.html', 'privacy.html', 'find.html']:
    p = ROOT / name; s = p.read_text(encoding='utf-8')
    s = re.sub(r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>', '', s)
    hs = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(m.encode('utf-8')).digest()).decode() for m in re.findall(r'<script>(.*?)</script>', s, re.S)]
    meta = '<meta http-equiv="Content-Security-Policy" content="%s">' % BASE.format(h=' '.join(hs))
    s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + meta, 1)
    p.write_text(s, encoding='utf-8'); print(name, len(hs), 'inline scripts')
