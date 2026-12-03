// Capa visual que se inyecta en cada página mientras se graba: cursor animado, clic, resaltado, textos y títulos.
// Se dibuja en la «capa superior» del navegador (popover) para verse incluso encima de las ventanas modales.
export const OVERLAY = String.raw`(() => {
  if (window.__demo) return;
  const isTop = window.top === window;
  const D = (window.__demo = {});

  // ---------- Búsqueda de elementos (funciona en la página y dentro de un iframe) ----------
  const norm = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const visible = el => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  D.find = (spec, scrollMode) => {
    let root = (!spec.page && document.querySelector('dialog[open]')) || document;
    if (spec.within) { const scope = D.find(Object.assign({}, spec.within, { page: !document.querySelector('dialog[open]') }), false); if (!scope) return null; root = scope; }
    let list = [];
    if (spec.css) { list = [...root.querySelectorAll(spec.css)]; if (spec.text) { const q0 = norm(spec.text); list = list.filter(e => spec.exact ? norm(e.textContent) === q0 : norm(e.textContent).includes(q0)); } }
    else if (spec.name) list = [...root.querySelectorAll('[name="' + spec.name + '"]')];
    else if (spec.aria) list = [...root.querySelectorAll('[aria-label]')].filter(e => norm(e.getAttribute('aria-label')).includes(norm(spec.aria)));
    else if (spec.placeholder) list = [...root.querySelectorAll('[placeholder]')].filter(e => norm(e.getAttribute('placeholder')).includes(norm(spec.placeholder)));
    else if (spec.field) {
      list = [...root.querySelectorAll('label')].filter(l => norm(l.textContent).includes(norm(spec.field))).map(l => l.querySelector('input,textarea,select')).filter(Boolean);
    } else if (spec.text) {
      const sel = spec.tag || 'button, a, summary, [role=button], label, input[type=checkbox], input[type=radio], h1, h2, h3, h4, strong, span, p, td, li, b';
      const q = norm(spec.text);
      list = [...root.querySelectorAll(sel)].filter(e => (spec.exact ? norm(e.textContent) === q : norm(e.textContent).includes(q)));
      // El más específico: el de texto más corto (evita elegir un contenedor entero)
      list.sort((a, b) => norm(a.textContent).length - norm(b.textContent).length);
    }
    list = list.filter(visible);
    const el = list[spec.nth || 0];
    if (!el) return null;
    if (scrollMode) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: scrollMode });
    return el;
  };
  D.rect = el => { const r = el.getBoundingClientRect(); let ox = 0, oy = 0; if (window !== window.top) { try { const f = window.frameElement.getBoundingClientRect(); ox = f.x; oy = f.y; } catch {} } return { x: r.x + ox, y: r.y + oy, w: r.width, h: r.height }; };
  D.locate = (spec, scrollMode) => {
    let win = window, specInner = spec;
    if (spec.frame) { const f = document.querySelector(spec.frame); if (!f) return null; win = f.contentWindow; const el = win.__demo.find({ ...spec, frame: undefined }, scrollMode); if (!el) return null; const r = win.__demo.rect(el), fr = f.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.w, h: r.h, tag: el.tagName }; }
    const el = D.find(specInner, scrollMode); if (!el) return null; const r = D.rect(el); return { ...r, tag: el.tagName, type: el.type || '' };
  };
  D.setValue = (spec, value) => {
    const el = D.locate && D.find(spec, false); if (!el) return false;
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    if (el.tagName === 'SELECT') {
      const opt = [...el.options].find(o => norm(o.textContent).includes(norm(String(value))) || o.value === value);
      if (!opt) return false; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, opt.value);
    } else Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  };
  D.text = () => document.body ? document.body.innerText : '';
  if (!isTop) return;

  // ---------- Capa visible (solo en la página principal) ----------
  const S = { x: 760, y: 420, caption: '', step: '', chip: '' };
  try { Object.assign(S, JSON.parse(sessionStorage.getItem('__demoState') || '{}')); } catch {}
  const save = () => { try { sessionStorage.setItem('__demoState', JSON.stringify({ x: S.x, y: S.y, caption: S.caption, step: S.step, chip: S.chip })); } catch {} };

  const css = [
    '#__dh{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:hidden;pointer-events:none;color:#eaf1ff;font-family:var(--font-body),"Segoe UI",sans-serif}',
    '#__dh *{box-sizing:border-box}',
    '#__cur{position:absolute;left:0;top:0;width:34px;height:34px;filter:drop-shadow(0 3px 5px rgba(7,23,46,.45));will-change:transform}',
    '#__rip{position:absolute;width:20px;height:20px;margin:-10px 0 0 -10px;border-radius:50%;border:4px solid #c7ff4a;background:rgba(199,255,74,.25);animation:__rip .65s ease-out forwards}',
    '@keyframes __rip{from{transform:scale(.4);opacity:1}to{transform:scale(3.2);opacity:0}}',
    '#__ring{position:absolute;display:none;border:4px solid #c7ff4a;border-radius:14px;box-shadow:0 0 0 6px rgba(199,255,74,.22),0 0 28px rgba(199,255,74,.55);animation:__pulse 1s ease-in-out infinite}',
    '@keyframes __pulse{0%,100%{box-shadow:0 0 0 4px rgba(199,255,74,.22),0 0 18px rgba(199,255,74,.4)}50%{box-shadow:0 0 0 10px rgba(199,255,74,.14),0 0 34px rgba(199,255,74,.7)}}',
    '#__cap{position:absolute;left:50%;bottom:34px;transform:translateX(-50%);display:none;align-items:center;gap:14px;max-width:min(1180px,86vw);padding:14px 26px 14px 16px;border-radius:18px;background:rgba(7,23,46,.94);border:1px solid #284b78;box-shadow:0 12px 40px rgba(7,23,46,.5)}',
    '#__cap b{flex:none;min-width:40px;height:40px;padding:0 12px;display:grid;place-items:center;border-radius:12px;background:#c7ff4a;color:#07172e;font:700 20px var(--font-display),sans-serif}',
    '#__cap span{font:600 26px/1.3 var(--font-body),sans-serif;color:#eaf1ff}',
    '#__chip{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:none;align-items:center;gap:10px;padding:8px 16px 8px 10px;border-radius:99px;background:rgba(7,23,46,.9);border:1px solid #284b78;font:700 15px var(--font-display),sans-serif;color:#eaf1ff}',
    '#__chip i{width:12px;height:12px;border-radius:50%;background:#35dec7;box-shadow:0 0 12px #35dec7}',
    '#__card{position:absolute;inset:0;display:none;opacity:0;transition:opacity .45s ease;align-items:center;justify-content:center;flex-direction:column;text-align:center;gap:18px;background:radial-gradient(circle at 85% 82%,rgba(112,81,255,.36),transparent 40%),radial-gradient(circle at 10% 6%,rgba(53,222,199,.18),transparent 36%),#07172e}',
    '#__card img.sym{width:92px;height:92px;object-fit:contain}',
    '#__card img.tyx{width:430px;filter:drop-shadow(0 18px 40px rgba(112,81,255,.5))}',
    '#__card .kick{font:600 18px var(--font-tech),monospace;letter-spacing:.18em;text-transform:uppercase;color:#35dec7}',
    '#__card h1{margin:0;font:700 76px/1.05 var(--font-display),sans-serif;letter-spacing:-.03em;color:#eaf1ff;max-width:1100px}',
    '#__card h1 em{font-style:normal;color:#c7ff4a}',
    '#__card p{margin:0;font:500 30px/1.4 var(--font-body),sans-serif;color:#b7c5d9;max-width:1000px}',
    '#__card .dots{display:flex;gap:10px;margin-top:10px}',
    '#__card .dots i{width:14px;height:14px;border-radius:50%;background:#284b78}',
    '#__card .dots i.on{background:#c7ff4a;box-shadow:0 0 14px #c7ff4a}',
    '#__ban{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:none;max-width:900px;padding:26px 34px;border-radius:20px;background:#fff;color:#10264a;border:3px solid #c7ff4a;box-shadow:0 26px 80px rgba(7,23,46,.55);font:600 28px/1.4 var(--font-body),sans-serif;text-align:center}',
    'dialog[open]{max-height:calc(100vh - 200px)!important;margin:30px auto auto!important}',
    '#__ban small{display:block;margin-bottom:8px;font:700 15px var(--font-tech),monospace;letter-spacing:.12em;text-transform:uppercase;color:#087867}',
  ].join('');
  const style = document.createElement('style'); style.textContent = css;
  const host = document.createElement('div'); host.id = '__dh'; host.setAttribute('popover', 'manual');
  host.innerHTML = '<div id="__ring"></div><div id="__chip"><i></i><span></span></div><div id="__cap"><b></b><span></span></div><div id="__ban"></div><div id="__card"></div><div id="__cur"><svg viewBox="0 0 24 24" width="34" height="34"><path d="M3 2l17 8.2-7.4 2.1L9.9 20z" fill="#fff" stroke="#07172e" stroke-width="1.6" stroke-linejoin="round"/></svg></div>';
  const mount = () => { if (host.isConnected || !document.body) return; document.body.append(style, host); try { host.showPopover(); } catch {} place(); paintCap(); paintChip(); };
  const $ = s => host.querySelector(s);
  const place = () => { const c = $('#__cur'); if (c) c.style.transform = 'translate(' + (S.x - 6) + 'px,' + (S.y - 4) + 'px)'; };
  const paintCap = () => { const c = $('#__cap'); if (!c) return; c.style.display = S.caption ? 'flex' : 'none'; c.querySelector('b').style.display = S.step ? 'grid' : 'none'; c.querySelector('b').textContent = S.step; c.querySelector('span').textContent = S.caption; };
  const paintChip = () => { const c = $('#__chip'); if (!c) return; c.style.display = S.chip ? 'flex' : 'none'; c.querySelector('span').textContent = S.chip; };
  // Mantener la capa por encima de las ventanas modales que se abren después
  const promote = () => { if (!host.isConnected) return; try { host.hidePopover(); host.showPopover(); } catch {} };
  new MutationObserver(muts => { if (muts.some(m => m.type === 'attributes' && m.target.tagName === 'DIALOG')) promote(); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] });
  document.addEventListener('DOMContentLoaded', mount);
  if (document.body) mount();
  window.addEventListener('load', mount);

  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  D.move = (x, y, ms) => new Promise(res => {
    mount(); const x0 = S.x, y0 = S.y, t0 = performance.now();
    if (!ms) { S.x = x; S.y = y; place(); save(); return res(true); }
    const tick = now => { const k = Math.min(1, (now - t0) / ms), e = ease(k); S.x = x0 + (x - x0) * e; S.y = y0 + (y - y0) * e; place(); if (k < 1) requestAnimationFrame(tick); else { save(); res(true); } };
    requestAnimationFrame(tick);
  });
  D.ripple = () => { mount(); const r = document.createElement('div'); r.id = '__rip'; r.style.left = S.x + 'px'; r.style.top = S.y + 'px'; host.append(r); setTimeout(() => r.remove(), 700); };
  D.ring = r => { mount(); const g = $('#__ring'); if (!r) { g.style.display = 'none'; return; } g.style.display = 'block'; g.style.left = (r.x - 8) + 'px'; g.style.top = (r.y - 8) + 'px'; g.style.width = (r.w + 16) + 'px'; g.style.height = (r.h + 16) + 'px'; };
  D.caption = (text, step) => { mount(); S.caption = text || ''; S.step = step || ''; paintCap(); save(); };
  D.chip = text => { mount(); S.chip = text || ''; paintChip(); save(); };
  D.banner = (text, label) => { mount(); const b = $('#__ban'); b.style.display = 'block'; b.innerHTML = '<small>' + (label || 'Mantis-IA pide confirmar') + '</small>' + text.replace(/</g, '&lt;'); promote(); setTimeout(() => { b.style.display = 'none'; }, 3200); };
  D.card = (o, show) => new Promise(res => {
    mount(); const c = $('#__card');
    if (show) {
      c.innerHTML = (o.tyx ? '<img class="tyx" src="/brand/tyx-sin-fondo.webp">' : '<img class="sym" src="/brand/simbolo-192.png">') + (o.kicker ? '<div class="kick">' + o.kicker + '</div>' : '') + '<h1>' + o.title + '</h1>' + (o.subtitle ? '<p>' + o.subtitle + '</p>' : '') + (o.dots ? '<div class="dots">' + o.dots.map((on) => '<i class="' + (on ? 'on' : '') + '"></i>').join('') + '</div>' : '');
      c.style.display = 'flex'; promote(); requestAnimationFrame(() => requestAnimationFrame(() => { c.style.opacity = '1'; setTimeout(res, 480); }));
    } else { c.style.opacity = '0'; setTimeout(() => { c.style.display = 'none'; res(); }, 480); }
  });
  // «Confirmaciones» del navegador: se muestran dentro de la página para que se vean en el video y se aceptan solas
  window.confirm = msg => { D.banner(String(msg)); return true; };
  window.alert = msg => { D.banner(String(msg), 'Aviso'); };
})();`;
