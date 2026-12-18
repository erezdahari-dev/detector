"""מריץ את כל הבדיקות. יוצא עם קוד שגיאה אם משהו נכשל."""
import subprocess, sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = ['check_static.py', 'test_round9.py', 'test_notif.py', 'test_move.py', 'test_native.py', 'test_offline.py', 'test_challenges.py', 'test_find.py', 'test_sites.py', 'test_gov.py', 'test_sheetback.py', 'test_join.py', 'test_groupreq.py', 'test_update.py', 'test_waze.py', 'test_admin.py', 'test_sites.py', 'test_core.py', 'test_field.py', 'test_guides.py', 'test_v8.py', 'test_legal.py', 'test_consent.py', 'test_a11y.py']
EXPECT = {'test_sites.py': 13, 'test_core.py': 30, 'test_field.py': 13, 'test_guides.py': 36, 'test_v8.py': 12, 'test_legal.py': 14, 'test_consent.py': 14, 'test_round9.py': 28, 'test_notif.py': 30, 'test_move.py': 14, 'test_native.py': 30, 'test_offline.py': 16, 'test_challenges.py': 34, 'test_find.py': 9, 'test_sites.py': 11, 'test_gov.py': 11, 'test_sheetback.py': 8, 'test_join.py': 10, 'test_groupreq.py': 11, 'test_update.py': 7, 'test_waze.py': 7, 'test_admin.py': 18}
fail = False
for t in TESTS:
    t0 = time.time()
    p = subprocess.run([sys.executable, os.path.join(HERE, t)], capture_output=True, text=True, timeout=600)
    out = p.stdout + p.stderr
    good, bad = out.count('✅'), out.count('❌')
    short = t in EXPECT and good < EXPECT[t]
    status = 'OK ' if (p.returncode == 0 and not bad and not short and good) else 'FAIL'
    if status == 'FAIL': fail = True
    print(f'{status} {t}: {good} עברו, {bad} נכשלו ({time.time() - t0:.0f} שנ׳)')
    if status == 'FAIL': print('\n'.join(l for l in out.splitlines() if '❌' in l or 'Error' in l or 'STOPPED' in l)[-3000:])
sys.exit(1 if fail else 0)
