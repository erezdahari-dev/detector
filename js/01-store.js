// ILDetect · 01-store
/* ---------- storage (IndexedDB) ---------- */
const STORES = ['sites','pois','finds','tracks','zones','permits','meta','audio'];
let dbh;
const openDb = () => new Promise((res, rej) => {
  const r = indexedDB.open('detector-log', 3);
  r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, {keyPath:'id'}); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = (s, mode, fn) => new Promise((res, rej) => { const t = dbh.transaction(s, mode); const st = t.objectStore(s); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); });
const SYNCED = ['sites','pois','finds','tracks','zones','permits'];
let seeding = false;
const rawPut = (s, o) => tx(s, 'readwrite', st => st.put(o));
const put = async (s, o, fromServer) => { if (SYNCED.includes(s) && !fromServer) o.updated = Date.now(); const r = await rawPut(s, o); if (SYNCED.includes(s) && !fromServer && !seeding) queueSync(s, o.id); return r; };
const rawDel = (s, id) => tx(s, 'readwrite', st => st.delete(id));
const del = async (s, id, fromServer) => { const r = await rawDel(s, id); if (SYNCED.includes(s) && !fromServer) queueSync(s, id); return r; };
const all = s => tx(s, 'readonly', st => st.getAll());
const D = {sites:[], pois:[], finds:[], tracks:[], zones:[], permits:[], meta:{}};
async function loadAll() { for (const s of SYNCED) D[s] = await all(s); D.pois.forEach(p => { if (p.type === 'חנייה') p.type = 'חנייה'; }); const m = await all('meta'); D.meta = Object.fromEntries(m.map(x => [x.id, x.v])); }
const setMeta = (id, v) => { D.meta[id] = v; return put('meta', {id, v}); };

async function seed() {
  if (D.meta.seeded) return;
  const site = {id:'kadima', name:'יער קדימה', lat:32.2879434, lng:34.9274971, zoom:16, notes:'חניון ומתחם פיקניק של קק״ל. אין שירותים.'};
  await put('sites', site);
  await put('pois', {id:uid(), siteId:'kadima', name:'חניון יער קדימה', type:'חנייה', lat:32.2879434, lng:34.9274971, notes:'נקודת התחלה', ts:Date.now()});
  await put('zones', {id:uid(), name:'שמורת אלוני קדימה (מיקום משוער)', lat:32.2872984, lng:34.9211473, radius:250, notes:'שמורת טבע — לא מחפשים. הגבול משוער, בדקו בשטח.'});
  await setMeta('seeded', true);
  await setMeta('site', 'kadima');
  await loadAll();
}


async function seed2() {
  if (D.meta.seed2) return;
  const sites = [
    {id:'poleg', name:'חוף פולג, נתניה', lat:32.2731288, lng:34.833096, zoom:17, notes:'חוף עירוני עמוס. הכי טוב בבוקר מוקדם או אחרי סערה, ליד המצילה ובקו המים. לבדוק ב־GovMap את האזור לפני שמתחילים.'},
    {id:'michmoret', name:'חוף מכמורת', lat:32.407109, lng:34.8675898, zoom:17, notes:'חוף חולי רחב. מדרום לו גן לאומי נחל אלכסנדר ובית ינאי, ושם אסור לחפש. לבדוק ב־GovMap לפני שמתחילים.'}
  ];
  const pois = [
    {siteId:'kadima', name:'שביל מעגלי צפוני', type:'אזור מבטיח', lat:32.29017, lng:34.92729, notes:'מיקום משוער. סורקים את שולי השביל.'},
    {siteId:'kadima', name:'צומת דרך היער', type:'אזור מבטיח', lat:32.28818, lng:34.92546, notes:'מיקום משוער. מקום עצירה טבעי, כדאי לסרוק סביב הצומת.'},
    {siteId:'kadima', name:'צומת דרכי עפר דרומית', type:'לבדוק שוב', lat:32.28554, lng:34.92653, notes:'מיקום משוער.'},
    {siteId:'kadima', name:'שולי היער ליד כביש 562', type:'אזור מבטיח', lat:32.28763, lng:34.9303, notes:'מיקום משוער. להיזהר מהכביש.'},
    {siteId:'poleg', name:'חוף פולג — אזור הכניסה', type:'חנייה', lat:32.2731288, lng:34.833096, notes:''},
    {siteId:'michmoret', name:'חוף מכמורת — אזור הכניסה', type:'חנייה', lat:32.407109, lng:34.8675898, notes:''}
  ];
  const zones = [
    {name:'בית העלמין קדימה', lat:32.2834271, lng:34.9253356, radius:120, notes:'בית עלמין — לא מחפשים.'},
    {name:'גן לאומי אפולוניה (תל ארשף)', lat:32.194219, lng:34.807907, radius:450, notes:'גן לאומי ואתר עתיקות — אסור לחפש. הגבול משוער.'},
    {name:'גן לאומי נחל אלכסנדר — בית ינאי', lat:32.3867634, lng:34.8637603, radius:600, notes:'גן לאומי — אסור לחפש. הגבול משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const p of pois) await put('pois', {id:uid(), ts:Date.now(), ...p});
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed2', true); await loadAll();
}


async function seed3() {
  if (D.meta.seed3) return;
  const sites = [
    {id:'hadera', name:'יער חדרה', lat:32.4194644, lng:34.8913641, zoom:16, notes:'יער קק״ל גדול לאורך שביל ישראל. מדרום נמצאת שמורת בריכת יער, ושם לא מחפשים.'},
    {id:'ilanot-east', name:'יער אילנות — החורשה המזרחית', lat:32.2912368, lng:34.8967742, zoom:17, notes:'חניון פיקניק של קק״ל. לא נכנסים לגן הבוטני (הארבורטום) עצמו.'}
  ];
  const pois = [
    {siteId:'hadera', name:'שולחנות פיקניק על שביל ישראל', type:'מקום ישיבה / פיקניק', lat:32.4194644, lng:34.8913641, notes:'אזור עצירה של מטיילים.'},
    {siteId:'hadera', name:'יער חדרה — צפון', type:'אזור מבטיח', lat:32.4320361, lng:34.8971175, notes:'שבילי הליכה ושטחים פתוחים.'},
    {siteId:'ilanot-east', name:'חניון יער אילנות', type:'חנייה', lat:32.2912368, lng:34.8967742, notes:'חנייה נגישה ומגרש משחקים.'}
  ];
  const zones = [
    {name:'שמורת בריכת יער (חדרה)', lat:32.410999, lng:34.898113, radius:350, notes:'שמורת טבע — אסור לחפש. הגבול משוער.'},
    {name:'גן בוטני אילנות (ארבורטום)', lat:32.2924069, lng:34.8995845, radius:250, notes:'אוסף עצים מחקרי — לא חופרים. הגבול משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const p of pois) await put('pois', {id:uid(), ts:Date.now(), ...p});
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed3', true); await loadAll();
}


async function seed4() {
  if (D.meta.seed4) return;
  const sites = [
    {id:'herz-north', name:'חופי הרצליה — אכדיה והצופים', lat:32.1699119, lng:34.7987467, zoom:16, notes:'חופים עירוניים עמוסים. מחפשים בבוקר מוקדם או בחורף. מצפון נמצא גן לאומי אפולוניה ומדרום תל מיכל, ובשניהם לא מחפשים.'},
    {id:'herz-south', name:'חופי הרצליה — הכוכבים והדרומי', lat:32.1564965, lng:34.7952954, zoom:16, notes:'ממש מצפון לחוף נמצא תל מיכל, אתר עתיקות. נשארים על החוף ולא עולים לכורכר.'},
    {id:'herz-park', name:'פארק הרצליה', lat:32.1711016, lng:34.8237631, zoom:16, notes:'פארק עירוני. מחפשים רק בשטחי הדשא והפיקניק, ולא באגם, בבריכת החורף או באזור הצפרות. כדאי לברר מול העירייה שאין הגבלה.'}
  ];
  const pois = [
    {siteId:'herz-north', name:'חוף הצופים', type:'אזור מבטיח', lat:32.1743888, lng:34.8005398, notes:'שקט יותר בימי חול בבוקר.'},
    {siteId:'herz-north', name:'חוף הרצליה', type:'אזור מבטיח', lat:32.1670727, lng:34.7973614, notes:'ליד המעלית והמצילה, ובקו המים אחרי סערה.'},
    {siteId:'herz-south', name:'החוף הדרומי — חנייה', type:'חנייה', lat:32.1567948, lng:34.7949796, notes:'חנייה חינם.'},
    {siteId:'herz-south', name:'החוף הנפרד', type:'לבדוק שוב', lat:32.1521445, lng:34.7938316, notes:'ימים נפרדים לגברים ולנשים — לבדוק לפני שמגיעים.'},
    {siteId:'herz-park', name:'מתחם המנגלים', type:'מקום ישיבה / פיקניק', lat:32.1665741, lng:34.8216367, notes:'שולחנות ודשא. סורקים בפסים סביב השולחנות.'},
    {siteId:'herz-park', name:'מגרש המשחקים הגדול', type:'אזור מבטיח', lat:32.1697851, lng:34.8229929, notes:'רק כשאין ילדים בסביבה.'}
  ];
  const zones = [
    {name:'תל מיכל (אתר עתיקות)', lat:32.160477, lng:34.7978776, radius:250, notes:'אתר עתיקות — אסור לחפש. הגבול משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const p of pois) await put('pois', {id:uid(), ts:Date.now(), ...p});
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed4', true); await loadAll();
}


async function seed5() {
  if (D.meta.seed5) return;
  const W = ' באזור הזה יש הרבה אתרי עתיקות מוכרזים (חורבות, כבשנים, מערות) — חובה לבדוק ב־GovMap (🏛) לפני כל חיפוש.';
  const sites = [
    {id:'rosh-haayin', name:'יער ראש העין', lat:32.0988349, lng:34.9822174, zoom:16, notes:'יער על גבעות, רקפות בחורף.' + W},
    {id:'horshim', name:'יער חורשים', lat:32.145008, lng:34.971757, zoom:16, notes:'יער קק״ל עם שבילי אופניים, שולחנות ומקומות מדורה. אין שירותים.' + W},
    {id:'ben-shemen', name:'יער בן שמן', lat:31.9469992, lng:34.9507802, zoom:15, notes:'יער גדול מאוד עם חניוני פיקניק רבים. אין שירותים.' + W}
  ];
  const pois = [
    {siteId:'rosh-haayin', name:'מצפור אילן', type:'אזור מבטיח', lat:32.0988349, lng:34.9822174, notes:'נקודת תצפית ומקום עצירה.'},
    {siteId:'rosh-haayin', name:'כניסה מרחוב ה׳ באייר', type:'חנייה', lat:32.0969619, lng:34.9736176, notes:'שבילי הליכה ואזורי צל.'},
    {siteId:'rosh-haayin', name:'חניון נחל רבה', type:'חנייה', lat:32.1013547, lng:34.9694657, notes:''},
    {siteId:'horshim', name:'יער חורשים — חניון', type:'חנייה', lat:32.145008, lng:34.971757, notes:'שולחנות פיקניק ומקומות מדורה.'},
    {siteId:'ben-shemen', name:'יער בן שמן — מרכז', type:'מקום ישיבה / פיקניק', lat:31.9469992, lng:34.9507802, notes:'אזור פיקניק ומנגלים.'}
  ];
  const zones = [
    {name:'גן לאומי מגדל צדק', lat:32.0808533, lng:34.9570586, radius:500, notes:'גן לאומי ואתר עתיקות — אסור לחפש. הגבול משוער.'},
    {name:'גן לאומי תל אפק', lat:32.1053092, lng:34.930512, radius:500, notes:'גן לאומי ואתר עתיקות — אסור לחפש. הגבול משוער.'},
    {name:'גן לאומי מקורות הירקון', lat:32.1118487, lng:34.9135486, radius:500, notes:'גן לאומי — אסור לחפש. הגבול משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const p of pois) await put('pois', {id:uid(), ts:Date.now(), ...p});
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed5', true); await loadAll();
}


async function seed6() {
  if (D.meta.seed6) return;
  const W = ' ⚠ אזור קרבות היסטורי: סכנת נפלים ותחמושת ישנה — לא נוגעים בשום חפץ חשוד (⚠ תחמושת במסך הבית). לבדוק ב־🏛 GovMap לפני חיפוש.';
  const sites = [
    {id:'m-kula', region:'מרכז', tag:'מנדט', name:'יער קולה ומחנה בית נבאלא (צפון)', lat:32.0155, lng:34.9565, zoom:16, notes:'שוהם / אלעד. יער וחורש פתוח. מחנה צבאי בריטי גדול במלחמת העולם השנייה וזירת קרבות 1948. נראים משטחי בטון, רמפות ועמדות אבן.' + W},
    {id:'m-shilton', region:'מרכז', tag:'מנדט', name:'גבעות שלטון', lat:31.9218, lng:35.0252, zoom:16, notes:'מודיעין / כפר רות / שילת. גבעות טרשיות ושטחי בתה. זירת קרבות 1948 מול הלגיון הירדני: עמדות אבן ודרכי עפר.' + W},
    {id:'m-yarkon', region:'מרכז', tag:'מנדט', name:'מרחב צליחת הירקון (אבו רבאח)', lat:32.1132, lng:34.8568, zoom:16, notes:'צפון תל אביב / רמת השרון. זירת צליחת הירקון (דצמבר 1917). שדות פתוחים וחקלאיים — בשדות מחפשים רק באישור החקלאי. בקרבת הירקון יש גם אתרי עתיקות.' + W},
    {id:'m-burma', region:'מרכז', tag:'מנדט', name:'דרך בורמה (מקטע מערבי)', lat:31.8195, lng:34.9960, zoom:16, notes:'לטרון / נווה שלום. יער קק״ל ושטחים פתוחים לאורך דרך העפר מ־1948. אתר מורשת — לא חופרים על הדרך עצמה ובמבנים.' + W},
    {id:'m-nirzvi', region:'מרכז', tag:'מנדט', name:'שדות ניר צבי ותוואי המסילה הבריטית', lat:31.9585, lng:34.8630, zoom:16, notes:'לוד / באר יעקב / צריפין. שדות חקלאיים לאורך תוואי מסילה צבאית בריטית. בשדות מחפשים רק באישור החקלאי (📜 אישורי בעלים).' + W}
  ];
  const zones = [
    {name:'אתר בנייה — שכונת צמרת (מחנה סירקין לשעבר)', lat:32.0672, lng:34.9185, radius:1200, notes:'המנחת והמחנה פונו והשטח הוא אתר בנייה פעיל. אין כניסה.'},
    {name:'מחנה צה״ל תל השומר / שיבא', lat:32.0498, lng:34.8475, radius:700, notes:'מחנה צבאי פעיל ובית חולים. אין כניסה.'},
    {name:'מתקן מאובטח — נס ציונה', lat:31.9242508, lng:34.793267, radius:800, notes:'מתקן ממשלתי מאובטח. לא מתקרבים לגדר.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed6', true); await loadAll();
}


async function seed7() {
  if (D.meta.seed7) return;
  const W = ' ⚠ אזור קרבות היסטורי: לא נוגעים בחפץ שנראה כמו תחמושת. לבדוק ב־🏛 GovMap לפני חיפוש.';
  const sites = [
    {id:'r-ruhama', region:'דרום', tag:'מנדט', name:'יער רוחמה', lat:31.4903558, lng:34.6905551, zoom:15, notes:'יער קק״ל בצפון הנגב, על קו החזית עזה–באר שבע של 1917. ממזרח נמצאת שמורת בתרונות רוחמה — שם לא מחפשים. לבדוק לפני יציאה אם יש הגבלות ביטחוניות באזור.' + W},
    {id:'r-lahav', region:'דרום', tag:'מנדט', name:'יער להב', lat:31.3830435, lng:34.8511511, zoom:15, notes:'יער קק״ל ליד קיבוץ להב, באזור קרבות נובמבר 1917. ביער יש שרידי בית כנסת עתיק ובקרבתו תל חליף — אתרי עתיקות, לא מחפשים שם.' + W},
    {id:'r-hulda', region:'מרכז', tag:'מנדט', name:'יער חולדה', lat:31.8230412, lng:34.8937052, zoom:16, notes:'יער קק״ל ותיק (בית הרצל). אזור שיירות וקרבות 1948. שבילים סלולים וחניוני פיקניק.' + W},
    {id:'r-kiryat-haim', region:'צפון', name:'חוף קריית חיים', lat:32.835301, lng:35.0530249, zoom:16, notes:'חוף עירוני במפרץ חיפה. בבוקר מוקדם ואחרי סערה, ליד המצילות ובקו המים.'},
    {id:'r-balfour', region:'צפון', name:'יער בלפור', lat:32.6705556, lng:35.2588889, zoom:15, notes:'יער קק״ל ותיק בעמק יזרעאל, ליד מגדל העמק. לבדוק ב־🏛 GovMap — בעמק יש הרבה אתרי עתיקות.'},
    {id:'r-biriya', region:'צפון', tag:'מנדט', name:'יער ביריה', lat:32.9945484, lng:35.5003673, zoom:15, notes:'יער קק״ל ליד צפת, עם מצודת ביריה (אתר מורשת — לא מחפשים סביבו). בגליל יש הרבה חורבות ואתרי עתיקות — חובה לבדוק ב־🏛 GovMap.' + W}
  ];
  const zones = [
    {name:'שמורת בתרונות רוחמה', lat:31.4911206, lng:34.7347604, radius:1500, notes:'שמורת טבע — אסור לחפש. הגבול משוער.'},
    {name:'תל חליף (אתר עתיקות)', lat:31.382322, lng:34.866805, radius:400, notes:'אתר עתיקות — אסור לחפש. הגבול משוער.'},
    {name:'מצודת ביריה (אתר מורשת)', lat:32.9945484, lng:35.5003673, radius:200, notes:'אתר מורשת ומוזיאון — לא מחפשים. המיקום משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const z of zones) await put('zones', {id:uid(), ...z});
  await setMeta('seed7', true); await loadAll();
}

async function seed8() {
  if (D.meta.seed8) return;
  const W = ' 📍 המיקום משוער ולא נבדק בשטח. ⚠ ייתכנו נפלים: לא נוגעים בחפץ שנראה כמו תחמושת, מתרחקים ומתקשרים ל־100. מצאתם עצמות, דסקית או ציוד אישי של חייל? עוצרים, לא מזיזים ומתקשרים ל־100. לבדוק ב־🏛 GovMap לפני חיפוש.';
  const sites = [
    {id:'b-batzra', region:'מרכז', tag:'מנדט', name:'רעננה צפון – בצרה (קרב טבסור)', lat:32.2085, lng:34.879, zoom:15, notes:'קו הביצורים העות׳מאני שנפרץ בספטמבר 1918 עבר באזור. מסלול של 3–4 שעות: שולי השדות מצפון לרעננה, ואז הדרכים החקלאיות לכיוון בצרה. בשדות רק באישור החקלאי. גבעת טבסור והשמורות ליד בני ציון וחרוצים מחוץ לתחום.' + W},
    {id:'b-shefayim', region:'מרכז', tag:'מנדט', name:'שפיים – צפון ארסוף (קרב 1918)', lat:32.2185, lng:34.8225, zoom:15, notes:'ביוני 1918 תקפו כאן הבריטים מוצבים עות׳מאניים. מסלול של כ־3 שעות בשטחים הפתוחים סביב שפיים, באישור בעל הקרקע. לא נכנסים לגן לאומי אפולוניה, לשמורות ולמצוק.' + W},
    {id:'b-herz-east', region:'מרכז', tag:'מנדט', name:'מזרח הרצליה (הקו הבריטי 1918)', lat:32.176, lng:34.856, zoom:15, notes:'כאן ישב רוב המערך הבריטי במערב הקו: חפירות, מחנות ומצבורים. חלק גדול כבר בנוי. מסלול של כ־3 שעות בשטחים שנשארו פתוחים. בשדות רק באישור החקלאי, ולא נכנסים לאתרי בנייה ולשדה התעופה.' + W},
    {id:'b-geulim', region:'מרכז', tag:'מנדט', name:'גאולים (קרב מאי 1948)', lat:32.2975, lng:34.937, zoom:15, notes:'הכוח העיראקי נכנס למושב ונסוג כשהתקרב כוח של אלכסנדרוני. מסלול של כ־3 שעות בשולי השדות והפרדסים, רק באישור המושב והחקלאים.' + W},
    {id:'b-shoham', region:'מרכז', tag:'מנדט', name:'יער שוהם דרום – המפעל הבריטי', lat:31.986, lng:34.952, zoom:16, notes:'יער סביב מפעל ג׳ריקנים של הצבא הבריטי, עם שרידי סוללה של מסילה צבאית. מסלול של כ־3 שעות ביער ולאורך הסוללה. המבנים מתפוררים ומיועדים לשימור — לא נכנסים ולא חופרים לידם. ממזרח בסיס צה״ל פעיל.' + W},
    {id:'b-olga', region:'מרכז', tag:'מנדט', name:'חוף גבעת אולגה', lat:32.4395, lng:34.8795, zoom:16, notes:'תחנת משטרת החופים הבריטית שמעל החוף פוצצה ב־1945 וב־1946. מסלול של כ־3 שעות על החול, בבוקר מוקדם או אחרי סערה. לא עולים לגבעה ולמבנה, ולא נכנסים לשמורת חוף גדור מדרום.' + W},
    {id:'b-lavi', region:'צפון', tag:'מנדט', name:'יער לביא (קרבות 1948)', lat:32.7765, lng:35.4155, zoom:15, notes:'יער קק״ל ליד צומת גולני. ביוני 1948 נכשלה כאן התקפה של גולני ונפלו 21 לוחמים. מסלול של כ־3 שעות סביב החניונים ודרכי היער. לא נכנסים לשרידי לוביא, לבית הקברות ולאתרים העתיקים.' + W},
    {id:'b-keshet', region:'צפון', tag:'מנדט', name:'יער בית קשת', lat:32.725, lng:35.375, zoom:15, notes:'יער קק״ל גדול. ב־1948 היו כאן שני קרבות קשים. מסלול של 3–4 שעות סביב חניון בית היערן. לא מחפשים בשמורת אלוני בית קשת, בתל גובל וליד האנדרטאות.' + W},
    {id:'b-mishmar', region:'צפון', tag:'מנדט', name:'יער משמר העמק', lat:32.605, lng:35.143, zoom:15, notes:'זירת קרב משמר העמק, אפריל 1948. מסלול של 3–4 שעות בדרכי היער, בתיאום עם הקיבוץ. לא מחפשים ליד מערת הפלמ״ח, רצפת הפסיפס ושרידי הכפרים.' + W},
    {id:'b-plugot', region:'דרום', tag:'מנדט', name:'יער פלוגות', lat:31.618, lng:34.737, zoom:15, notes:'יער קק״ל ליד קריית גת, באזור כיס פלוג׳ה של 1948. ביער נראית דרך אבן שסלל הצבא המצרי. מסלול של כ־3 שעות לאורך השבילים. סכנת הנפלים כאן גבוהה. לא מתקרבים לבסיס צה״ל שמצפון לכביש.' + W},
    {id:'b-golda', region:'דרום', tag:'מנדט', name:'פארק גולדה (ביר עסלוג׳)', lat:31.017028, lng:34.761917, zoom:16, notes:'פארק קק״ל ליד רביבים. היו כאן מחנה ומשטרה בריטיים, וב־1948 קרבות קשים. מסלול של כ־3 שעות סביב המדשאות והאגם. לא מחפשים ליד בית הבאר, המבנים הישנים והאנדרטה שמעבר לכביש.' + W}
  ];
  const zones = [
    {id:'z8-tabsor', name:'גבעת טבסור (עתיקות)', lat:32.1975, lng:34.8795, radius:400, notes:'נמצאו כאן פסיפסים וגת עתיקה — לא מחפשים. הגבול משוער.'},
    {id:'z8-harutzim', name:'שמורות בני ציון וחרוצים', lat:32.2305, lng:34.865, radius:900, notes:'שמורות טבע — לא מחפשים. הגבול משוער.'},
    {id:'z8-zakur', name:'חורבת זכור ומערות הקבורה (יער חורשים)', lat:32.145, lng:34.984, radius:500, notes:'אתר עתיקות — לא מחפשים. הגבול משוער.'},
    {id:'z8-qula', name:'מבצר קולה הצלבני ושרידי הכפר', lat:32.0375, lng:34.95556, radius:350, notes:'אתר עתיקות — לא מחפשים. הגבול משוער.'},
    {id:'z8-mazor', name:'מאוזוליאום מזור', lat:32.047, lng:34.954, radius:400, notes:'אתר עתיקות — לא מחפשים. הגבול משוער.'},
    {id:'z8-gur', name:'מחנה גור (בית ליד)', lat:32.328177, lng:34.926684, radius:800, notes:'בסיס צה״ל פעיל. אין כניסה. הגבול משוער.'},
    {id:'z8-dora', name:'בריכת דורה, נתניה', lat:32.2935, lng:34.8475, radius:500, notes:'שמורת טבע — לא מחפשים. הגבול משוער.'},
    {id:'z8-nesher', name:'גבעת העמדות, נשר', lat:32.7665, lng:35.04, radius:300, notes:'שטח פרטי ואתר לשימור. סגור לציבור. הגבול משוער.'},
    {id:'z8-ks-east', name:'מזרח כפר סבא — זירת קרב 1948', lat:32.183, lng:34.942, radius:1200, notes:'מקום קבורתם של 7 מהנופלים לא ידוע. לא מחפשים ולא חופרים. הגבול משוער.'},
    {id:'z8-gador', name:'שמורת חוף גדור', lat:32.424, lng:34.875, radius:700, notes:'שמורת טבע ואתר עתיקות — לא מחפשים. הגבול משוער.'},
    {id:'z8-lubya', name:'שרידי לוביא ובית הקברות (יער לביא)', lat:32.77583, lng:35.42944, radius:600, notes:'שרידי כפר, בית קברות ויישוב עתיק — לא מחפשים. הגבול משוער.'},
    {id:'z8-palmach', name:'מערת הפלמ״ח, משמר העמק', lat:32.608924, lng:35.137276, radius:250, notes:'אתר מורשת — לא מחפשים. הגבול משוער.'},
    {id:'z8-ghubayya', name:'שרידי כפר ליד משמר העמק', lat:32.60139, lng:35.15139, radius:300, notes:'שרידי כפר — לא מחפשים. הגבול משוער.'}
  ];
  for (const s of sites) if (!D.sites.some(x => x.id === s.id)) await put('sites', s);
  for (const z of zones) if (!D.zones.some(x => x.id === z.id)) await put('zones', z);
  const ku = D.sites.find(x => x.id === 'm-kula'), kn = 'עדכון: שביל הלוחמים סגור בגלל הרחבת אלעד וכריתת עצים. מבצר קולה ומאוזוליאום מזור הם אתרי עתיקות ולא מחפשים בהם.';
  if (ku && !(ku.notes || '').includes(kn)) await put('sites', {...ku, notes:((ku.notes || '') + ' ' + kn).trim()});
  await setMeta('seed8', true); await loadAll();
}
