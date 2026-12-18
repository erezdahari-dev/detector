"""בדיקות סטטיות לפני פריסה: גרסה, CSP, קבצי מטמון ותרגומים."""
import os, re, json, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = []
def ok(name, cond, extra=''): R.append(('✅' if cond else '❌') + ' ' + name + (' — ' + str(extra) if extra else ''))
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

sw = rd('sw.js'); shell = re.search(r"SHELL = 'shell-(v\d+)'", sw).group(1)
ver = re.search(r"APP_VER = '(\d+\.\d+)'", rd('js/00-lang.js')).group(1)
swver = re.search(r"VER = '(\d+\.\d+)'", sw).group(1)
ok('מספר הגרסה ב־sw.js תואם לאפליקציה', swver == ver, (swver, ver))
base = os.environ.get('BASE_REF')
if base:
    try:
        changed = subprocess.run(['git', 'diff', '--name-only', base, 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split()
        app = [f for f in changed if not f.startswith(('tests/', '.github/', 'supabase/', 'tools/', 'android/', '.well-known/', 'store/', 'native/')) and f not in ('README.md', '.gitignore', 'CNAME', '.nojekyll')]
        old = subprocess.run(['git', 'show', f'{base}:sw.js'], cwd=ROOT, capture_output=True, text=True).stdout
        oldv = re.search(r"SHELL = 'shell-v(\d+)'", old)
        ok('הגרסה עלתה מאז הפריסה הקודמת (כשקבצי האפליקציה השתנו)', not app or not oldv or int(shell[1:]) > int(oldv.group(1)), (oldv and oldv.group(1), shell, app[:4]))
    except Exception as e: ok('השוואת גרסה', False, e)

before = {f: rd(f) for f in ['index.html', 'watch.html', 'terms.html', 'privacy.html']}
subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'csp.py')], capture_output=True)
after = {f: rd(f) for f in before}
ok('מדיניות CSP מעודכנת (tools/csp.py לא שינה כלום)', before == after, [f for f in before if before[f] != after[f]])
for f, s in before.items(): open(os.path.join(ROOT, f), 'w', encoding='utf-8').write(s)

assets = re.findall(r"'\./([^']+)'", sw.split('const CDN')[0])
missing = [a for a in assets if a and not os.path.exists(os.path.join(ROOT, a))]
ok('כל קבצי המטמון קיימים', not missing, missing)
idx = rd('index.html')
scripts = re.findall(r'<script src="(js/[^"]+)"', idx)
ok('כל קבצי js נטענים גם במטמון', all(f'./{s}' in sw for s in scripts), [s for s in scripts if f'./{s}' not in sw])

src = rd('i18n.js'); D = json.loads(src[src.index('=') + 1:].strip().rstrip(';'))
bad = [k for k, v in D.items() if any(x.count('{n}') != k.count('{n}') for x in v)]
ok('תרגומים: מספר המספרים תואם', not bad, bad[:3])
empty = [k for k, v in D.items() if len(v) != 2 or not all(v)]
ok('תרגומים: אנגלית ורוסית לכל מחרוזת', not empty, empty[:3])

g = rd('guides.js')
ok('מדריכים: שלוש שפות', g.count('he:`') == g.count('en:`') == g.count('ru:`'), (g.count('he:`'), g.count('en:`'), g.count('ru:`')))
# The Android build (native/prepare.mjs) rewrites these exact strings in index.html.
import re as _re
_prep = open(os.path.join(ROOT, 'native', 'prepare.mjs'), encoding='utf-8').read()
_idx = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
_want = [eval(m) for m in _re.findall(r"rep\(('[^']*'|\"[^\"]*\")", _prep)]
ok('אפליקציית האנדרואיד: כל מה שמוחלף בבנייה קיים ב-index.html', _want and all(w in _idx for w in _want), [w for w in _want if w not in _idx])
print('\n'.join(R))
sys.exit(0 if all(r.startswith('✅') for r in R) else 1)
