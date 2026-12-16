// עמוד שירות איתור האבדות: כפתורי וואטסאפ וטופס שמכין הודעה. שום פרט לא נשלח לשרת.
(function () {
  var C = window.APP_CONFIG || {}, num = String(C.rescueWhatsApp || '').replace(/\D/g, '');
  if (num.charAt(0) === '0') num = '972' + num.slice(1);
  var by = C.rescueName || 'ILDetect';
  document.querySelectorAll('.by').forEach(function (e) { e.textContent = by; });
  var T = {
    he: {hi: 'היי, הגעתי מהעמוד של איתור האבדות.', what: 'מה אבד', where: 'איפה', when: 'מתי', name: 'שם', need: 'כתבו מה אבד ואיפה'},
    en: {hi: 'Hi, I found you on the lost-item recovery page.', what: 'What I lost', where: 'Where', when: 'When', name: 'Name', need: 'Please write what you lost and where'},
    ru: {hi: 'Здравствуйте, я нашёл вас на странице поиска потерянных вещей.', what: 'Что потерял', where: 'Где', when: 'Когда', name: 'Имя', need: 'Напишите, что потеряли и где'}
  };
  var link = function (text) { return 'https://wa.me/' + num + '?text=' + encodeURIComponent(text); };
  document.querySelectorAll('a.cta').forEach(function (a) {
    if (!num) { a.setAttribute('aria-disabled', 'true'); a.removeAttribute('href'); var s = a.closest('section').querySelector('.soon'); if (s) s.hidden = false; return; }
    a.href = link(T[a.getAttribute('data-msg')].hi); a.target = '_blank'; a.rel = 'noopener';
  });
  document.querySelectorAll('form.req').forEach(function (f) {
    var t = T[f.getAttribute('data-form')];
    if (!num) f.querySelector('button').disabled = true;
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = function (n) { return f.elements[n].value.trim(); };
      if (!v('what') || !v('where')) { alert(t.need); return; }
      var lines = [t.hi, t.what + ': ' + v('what'), t.where + ': ' + v('where')];
      if (v('when')) lines.push(t.when + ': ' + v('when'));
      if (v('name')) lines.push(t.name + ': ' + v('name'));
      window.open(link(lines.join('\n')), '_blank', 'noopener');
    };
  });
})();
