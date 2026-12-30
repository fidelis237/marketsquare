/* Market Square - shared helpers (language, formatting, dialogs, toasts) */
(function () {
  const MS = window.MS = window.MS || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  MS.$ = $; MS.$$ = $$;
  MS.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const esc = MS.esc;

  /* ---------- language ---------- */
  let lang = 'en';
  try { lang = localStorage.getItem('ms_lang') || ((navigator.language || '').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch (e) { /* ignore */ }
  MS.lang = () => lang;
  try { document.documentElement.lang = lang; } catch (e) { /* ignore */ }
  MS.setLang = (l) => { lang = l === 'fr' ? 'fr' : 'en'; try { localStorage.setItem('ms_lang', lang); } catch (e) { /* ignore */ } document.documentElement.lang = lang; };
  document.documentElement.lang = lang;
  MS.t = (k, v) => {
    const e = (window.MS_TEXT || {})[k]; let s = e ? (e[lang === 'fr' ? 1 : 0] || e[0]) : k;
    if (v) Object.keys(v).forEach((n) => { s = s.split('{' + n + '}').join(v[n]); });
    return s;
  };
  const t = MS.t;

  /* ---------- formatting ---------- */
  MS.price = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') + ' FCFA';
  MS.num = (n) => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
  MS.phone = (p) => { const d = String(p || '').replace(/\D/g, '').slice(-9); return d.length === 9 ? '+237 ' + d[0] + ' ' + d.slice(1, 3) + ' ' + d.slice(3, 5) + ' ' + d.slice(5, 7) + ' ' + d.slice(7) : String(p || ''); };
  MS.ago = (ts) => {
    const m = Math.floor((Date.now() - ts) / 60000);
    if (m < 2) return t('t_now'); if (m < 60) return t('t_min', { n: m });
    const h = Math.floor(m / 60); if (h < 24) return t('t_hour', { n: h });
    const d = Math.floor(h / 24); if (d < 30) return d === 1 ? t('t_yday') : t('t_days', { n: d });
    const mo = Math.floor(d / 30); return t('t_months', { n: mo });
  };
  MS.date = (ts) => new Date(ts).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  MS.daysLeft = (ts) => Math.ceil((ts - Date.now()) / 86400000);

  /* ---------- lists ---------- */
  MS.cats = () => window.MS_CATS;
  MS.cat = (id) => window.MS_CATS.find((c) => c.id === id);
  MS.catName = (id) => { const c = MS.cat(id); return c ? c[lang] : ''; };
  MS.subName = (cat, sub) => { const c = MS.cat(cat); const s = c && c.subs.find((x) => x.id === sub); return s ? s[lang] : ''; };
  MS.regions = () => window.MS_REGIONS;
  MS.region = (id) => window.MS_REGIONS.find((r) => r.id === id);
  MS.regionName = (id) => { const r = MS.region(id); return r ? r[lang] : ''; };
  MS.divisions = (rid) => { const r = MS.region(rid); return r ? r.divs : []; };
  MS.towns = (rid, div) => { const d = MS.divisions(rid).find((x) => x.name === div); return d ? d.towns : []; };
  MS.opts = (items, sel, first) => (first ? '<option value="">' + esc(first) + '</option>' : '') + items.map((i) => '<option value="' + esc(i.v) + '"' + (String(i.v) === String(sel) ? ' selected' : '') + '>' + esc(i.l) + '</option>').join('');
  MS.catOpts = (sel, first) => MS.opts(MS.cats().map((c) => ({ v: c.id, l: c[lang] })), sel, first);
  MS.subOpts = (cat, sel, first) => MS.opts(((MS.cat(cat) || { subs: [] }).subs).map((s) => ({ v: s.id, l: s[lang] })), sel, first);
  MS.regionOpts = (sel, first) => MS.opts(MS.regions().map((r) => ({ v: r.id, l: r[lang] })), sel, first);
  MS.divOpts = (rid, sel, first) => MS.opts(MS.divisions(rid).map((d) => ({ v: d.name, l: d.name })), sel, first);
  MS.townOpts = (rid, div, sel, first) => MS.opts(MS.towns(rid, div).map((x) => ({ v: x, l: x })), sel, first);

  /* images: only our own files or photos resized in the browser are allowed */
  MS.safeImg = (s) => (typeof s === 'string' && (/^images\/[\w\-./]+$/.test(s) && !s.includes('..') || /^\/photo\/p\/[\w-]+\/[\w-]+\.(jpg|png|webp)$/.test(s) || /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s))) ? s : '';

  MS.initial = (name) => (String(name || '?').trim()[0] || '?').toUpperCase();

  /* ---------- toasts ---------- */
  MS.toast = (msg, kind) => {
    let box = $('#toasts'); if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'toast ' + (kind || 'ok');
    el.innerHTML = '<i class="fa-solid ' + (kind === 'err' ? 'fa-circle-exclamation' : kind === 'info' ? 'fa-circle-info' : 'fa-circle-check') + '"></i><span>' + esc(msg) + '</span>';
    box.appendChild(el); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 3800);
  };

  /* ---------- dialog ---------- */
  MS.dialog = (html, cls) => {
    let d = $('#dlg'); if (!d) { d = document.createElement('dialog'); d.id = 'dlg'; d.className = 'modal'; document.body.appendChild(d); d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); }
    d.className = 'modal ' + (cls || '');
    d.innerHTML = '<button class="modal-x" data-close aria-label="' + esc(t('close')) + '"><i class="fa-solid fa-xmark"></i></button><div class="modal-body">' + html + '</div>';
    d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));
    if (!d.open) d.showModal(); return d;
  };
  MS.closeDialog = () => { const d = $('#dlg'); if (d && d.open) d.close(); };
  MS.confirm = (title, text, okLabel, danger) => new Promise((res) => {
    const d = MS.dialog('<h3>' + esc(title) + '</h3><p class="modal-sub">' + esc(text || '') + '</p><div class="dlg-actions"><button class="btn-ghost" data-no>' + esc(t('cancel')) + '</button><button class="' + (danger ? 'btn-danger' : 'btn') + '" data-yes>' + esc(okLabel || t('ok')) + '</button></div>');
    let done = false; const fin = (v) => { if (done) return; done = true; res(v); d.close(); };
    d.querySelector('[data-yes]').addEventListener('click', () => fin(true)); d.querySelector('[data-no]').addEventListener('click', () => fin(false));
    d.addEventListener('close', () => fin(false), { once: true });
  });

  /* ---------- photos: shrink before saving (saves storage and data) ---------- */
  MS.resizeImage = (file, max, q) => new Promise((res, rej) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error('type'));
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, (max || 1000) / Math.max(im.width, im.height)); const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', q || 0.72)); }; im.onerror = () => rej(new Error('img')); im.src = r.result; };
    r.onerror = () => rej(new Error('read')); r.readAsDataURL(file);
  });

  /* WhatsApp link (number is 9 digits, Cameroon = 237) */
  MS.waLink = (num, text) => 'https://wa.me/237' + String(num).replace(/\D/g, '').slice(-9) + (text ? '?text=' + encodeURIComponent(text) : '');
  MS.pageLink = (hash) => location.origin + location.pathname + hash;
})();
