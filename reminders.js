/* Prayers, Psalms & Songs — daily reminder.
 *
 * Native-only (Capacitor Local Notifications). In a plain web browser this file
 * does NOTHING and shows NOTHING — it returns immediately unless the app is
 * running as the installed native app (window.Capacitor.isNativePlatform()).
 *
 * This is the one genuine native feature: a single repeating daily local
 * notification, with an in-app on/off + time control (a 🔔 button in the header
 * that only appears in the native app).
 *
 * © 2026 Taiwo Adegoke · All rights reserved.
 */
(function () {
  'use strict';

  function isNative() {
    try {
      return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    } catch (e) { return false; }
  }

  // Web browser (or SSR / no Capacitor): stay completely dormant.
  if (!isNative()) return;

  var LN = (window.Capacitor && window.Capacitor.Plugins) ? window.Capacitor.Plugins.LocalNotifications : null;
  if (!LN) return;

  var NOTE_ID = 1;
  var TITLE = 'Prayers, Psalms & Songs';
  var BODY = 'A psalm to read, a song to sing, a prayer to pray — for today.';
  var KEY = 'pss_reminder';

  function pad2(n) { n = '' + n; return n.length < 2 ? '0' + n : n; }

  // ---- saved preference ----
  function load() {
    var d = { on: false, hour: 7, min: 0 };
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && typeof s.hour === 'number') { d.on = !!s.on; d.hour = s.hour; d.min = s.min || 0; }
    } catch (e) {}
    return d;
  }
  var R = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) {} }

  // ---- notification plumbing (mirrors the Selah pattern) ----
  function ensurePerm() {
    return LN.checkPermissions()
      .then(function (s) {
        return (s.display === 'prompt' || s.display === 'prompt-with-rationale') ? LN.requestPermissions() : s;
      })
      .then(function (s) { return !!(s && s.display === 'granted'); })
      .catch(function () { return false; });
  }

  // Cancel the existing schedule, then (if on) re-schedule the daily reminder.
  // Called on every launch so the OS stays in step with the saved preference.
  function sync() {
    return LN.cancel({ notifications: [{ id: NOTE_ID }] }).catch(function () {}).then(function () {
      if (!R.on) return;
      return LN.schedule({
        notifications: [{
          id: NOTE_ID,
          title: TITLE,
          body: BODY,
          schedule: { on: { hour: R.hour, minute: R.min } },
          extra: {}
        }]
      });
    }).catch(function () {});
  }

  // ---- tiny UI helpers ----
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) { for (var k in attrs) { if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]); } }
    if (html != null) e.innerHTML = html;
    return e;
  }

  function injectStyles() {
    var css =
      '.pss-rem-ov{position:fixed;inset:0;z-index:60;display:none;align-items:flex-end;justify-content:center;' +
        'background:rgba(5,10,20,.55)}' +
      '.pss-rem-ov.show{display:flex}' +
      '.pss-rem-sheet{width:100%;max-width:520px;margin:0 12px 12px;' +
        'background:linear-gradient(170deg,var(--card2,#1c3a5e),var(--card,#17304f));' +
        'border:1px solid var(--line,rgba(227,189,90,.18));border-radius:18px;' +
        'box-shadow:0 18px 44px rgba(0,0,0,.5);padding:18px 18px 20px}' +
      '.pss-rem-sheet h2{font-family:"Fraunces",serif;font-weight:600;font-size:20px;margin:0 0 4px;' +
        'color:var(--gold-soft,#f6e3a8)}' +
      '.pss-rem-sheet .sub{margin:0 0 14px;color:var(--muted,#9db4d4);font-size:13.5px;line-height:1.5}' +
      '.pss-rem-row{display:flex;align-items:center;gap:12px;padding:13px 0;' +
        'border-top:1px solid var(--line,rgba(227,189,90,.18))}' +
      '.pss-rem-row .lab{flex:1;font-weight:700;font-size:15px;color:var(--ink,#eaf1fb)}' +
      '.pss-rem-tog{width:50px;height:30px;border-radius:999px;background:var(--navy2,#13263f);' +
        'border:1px solid var(--line,rgba(227,189,90,.18));position:relative;cursor:pointer;flex:none;transition:.18s}' +
      '.pss-rem-tog::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;' +
        'background:#8ca4c6;transition:.18s}' +
      '.pss-rem-tog.on{background:linear-gradient(180deg,var(--gold-soft,#f6e3a8),var(--gold,#e3bd5a));border-color:transparent}' +
      '.pss-rem-tog.on::after{left:25px;background:#1a1407}' +
      '.pss-rem-time{background:var(--navy2,#13263f);border:1px solid var(--line,rgba(227,189,90,.18));border-radius:10px;' +
        'color:var(--ink,#eaf1fb);font-family:inherit;font-size:16px;padding:8px 10px}' +
      '.pss-rem-time:disabled{opacity:.45}' +
      '.pss-rem-done{margin-top:16px;width:100%;border:0;border-radius:12px;padding:13px;font-family:inherit;' +
        'font-weight:800;font-size:15px;cursor:pointer;' +
        'background:linear-gradient(180deg,var(--gold-soft,#f6e3a8),var(--gold,#e3bd5a));color:#1a1407}';
    document.head.appendChild(el('style', null, css));
  }

  var ov, togEl, timeEl;

  function reflect() {
    if (togEl) togEl.classList.toggle('on', R.on);
    if (timeEl) timeEl.disabled = !R.on;
  }

  function turnOn() {
    ensurePerm().then(function (ok) {
      if (ok) { R.on = true; save(); reflect(); sync(); }
      else { R.on = false; reflect(); }   // permission denied — stay off, nothing intrusive
    });
  }

  function buildSheet() {
    ov = el('div', { 'class': 'pss-rem-ov' });
    var sheet = el('div', { 'class': 'pss-rem-sheet' });
    sheet.appendChild(el('h2', null, '🔔 Daily reminder'));
    sheet.appendChild(el('div', { 'class': 'sub' }, 'A gentle daily nudge to come to the Word — a psalm to read, a song to sing, a prayer to pray.'));

    var row1 = el('div', { 'class': 'pss-rem-row' });
    row1.appendChild(el('div', { 'class': 'lab' }, 'Remind me each day'));
    togEl = el('div', { 'class': 'pss-rem-tog' + (R.on ? ' on' : ''), 'role': 'switch', 'tabindex': '0' });
    row1.appendChild(togEl);

    var row2 = el('div', { 'class': 'pss-rem-row' });
    row2.appendChild(el('div', { 'class': 'lab' }, 'Time'));
    timeEl = el('input', { 'type': 'time', 'class': 'pss-rem-time' });
    timeEl.value = pad2(R.hour) + ':' + pad2(R.min);
    timeEl.disabled = !R.on;
    row2.appendChild(timeEl);

    sheet.appendChild(row1);
    sheet.appendChild(row2);

    var done = el('button', { 'class': 'pss-rem-done' }, 'Done');
    sheet.appendChild(done);
    ov.appendChild(sheet);
    document.body.appendChild(ov);

    ov.addEventListener('click', function (e) { if (e.target === ov) closeSheet(); });
    done.addEventListener('click', closeSheet);

    function toggle() { if (!R.on) { turnOn(); } else { R.on = false; save(); reflect(); sync(); } }
    togEl.addEventListener('click', toggle);
    togEl.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });

    timeEl.addEventListener('change', function () {
      var p = (timeEl.value || '').split(':');
      if (p.length === 2) {
        R.hour = parseInt(p[0], 10) || 0;
        R.min = parseInt(p[1], 10) || 0;
        save();
        if (R.on) sync();
      }
    });
  }

  function openSheet() { if (!ov) buildSheet(); reflect(); ov.classList.add('show'); }
  function closeSheet() { if (ov) ov.classList.remove('show'); }

  function injectButton() {
    var hbar = document.querySelector('header .hbar');
    if (!hbar) return;
    var btn = el('button', { 'class': 'iconbtn', 'id': 'remBtn', 'title': 'Daily reminder', 'aria-label': 'Daily reminder' }, '🔔');
    var search = document.getElementById('searchBtn');
    if (search && search.parentNode === hbar) hbar.insertBefore(btn, search);
    else hbar.appendChild(btn);
    btn.addEventListener('click', openSheet);
  }

  function init() {
    injectStyles();
    injectButton();
    try {
      LN.addListener('localNotificationActionPerformed', function () {
        // opening the app from the reminder already brings it to the fore; land at the top.
        try { window.scrollTo(0, 0); } catch (e) {}
      });
    } catch (e) {}
    sync();   // keep the OS schedule in step with the saved preference on every launch
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
