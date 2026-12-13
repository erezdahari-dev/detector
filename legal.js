// דפי תקנון ופרטיות: בחירת שפה ומילוי פרטי קשר מתוך config.js
(function () {
  var langs = ['he', 'en', 'ru'], l = null;
  try { l = new URLSearchParams(location.search).get('lang') || localStorage.getItem('lang'); } catch (e) {}
  if (langs.indexOf(l) < 0) l = 'he';
  function setLang(x) {
    document.documentElement.lang = x; document.documentElement.dir = x === 'he' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-l]').forEach(function (s) { s.hidden = s.getAttribute('data-l') !== x; });
    document.querySelectorAll('.lang button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-set') === x); });
  }
  var mail = (window.APP_CONFIG && window.APP_CONFIG.contactEmail) || '';
  document.querySelectorAll('.contact').forEach(function (a) { a.textContent = mail; a.href = 'mailto:' + mail; });
  document.querySelectorAll('.lang button').forEach(function (b) { b.onclick = function () { setLang(b.getAttribute('data-set')); }; });
  setLang(l);
})();
