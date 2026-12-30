/* מנוע הבדיקה: לומד תבנית מהחודשים שאושרו, חוזה חודש חדש ובודק דוח וחשבונית מול התבנית, המכרז והחריגות. פונקציות טהורות, בלי DOM. */
import './config.js';

(function (root) {
  const CFG = root.CONFIG;
  if (!CFG) throw new Error('CONFIG is missing');
  const VAT = CFG.vat;
  const sum = a => a.reduce((x, y) => x + y, 0);
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const dim = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
  const wd = (m, d) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5) - 1, d)).getUTCDay(); // 0=א
  const iso = (m, d) => m + '-' + String(d).padStart(2, '0');
  const days = x => (Array.isArray(x) ? x : [...String(x)]).map(Number);
  const qty = r => sum(days(r.x));
  const kindOf = r => r.k;

  const PRE = /^[\s()]*([אפ])(?![א-ת'\"])\s*(?:-\s*\d)?[\s()]*/;
  const abbr = s => CFG.abbr.reduce((t, q) => t.replace(q[0], q[1]), s);
  const PFX = new RegExp('(^|\\s)[ולמ]+(?=(' + CFG.places.join('|') + '))', 'g');
  function norm(s) {
    return abbr(String(s || '').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(PRE, ' '))
      .replace(/ביה"?ס|בי"ס|בית ספר/g, 'ביהס').replace(/["'׳״().,]/g, ' ').replace(/[+\-–—/]/g, ' ')
      .replace(PFX, '$1').replace(/\s+/g, ' ').trim();
  }
  function dirOf(s, d) {
    if (d) return d;
    const m = PRE.exec(String(s || '').replace(/[\u200e\u200f]/g, ''));
    return m ? m[1] : 'פ';
  }
  function sim(a, b) {
    const A = new Set(norm(a).split(' ')), B = new Set(norm(b).split(' '));
    let n = 0; A.forEach(t => { if (B.has(t)) n++; });
    return A.size + B.size ? 2 * n / (A.size + B.size) : 0;
  }
  const keyOf = r => [r.k, r.d, norm(r.s), Number(r.p).toFixed(2)].join('|');

  /* מצב הימים בחודש: רגיל / שישי / חלקי, לפי היקף הנסיעות בפועל */
  function dayTotals(rows, m) {
    const t = Array(32).fill(0);
    rows.forEach(r => { if (r.m === m) days(r.x).forEach((n, i) => { t[i + 1] += n; }); });
    return t;
  }
  function regularDays(rows, m) {
    const t = dayTotals(rows, m), out = [];
    for (let d = 1; d <= dim(m); d++) { const w = wd(m, d); if (w === 5 ? t[d] >= CFG.minTripsFriday : w !== 6 && t[d] >= CFG.minTripsWeekday) out.push(d); }
    return out;
  }
  const schoolYear = m => (+m.slice(5) >= 9 ? +m.slice(0, 4) : +m.slice(0, 4) - 1);

  /* לומד מהחודשים הרגילים האחרונים לפני החודש הנבדק */
  function learn(rows, m, want = 2) {
    const all = [...new Set(rows.map(r => r.m))].filter(x => x < m).sort().reverse()
      .filter(x => regularDays(rows, x).length >= 10);
    let src = all.filter(x => schoolYear(x) === schoolYear(m)).slice(0, want);
    if (!src.length) src = all.slice(0, 1);
    const last = src[0], byKey = new Map(), nW = {}, months = {};
    src.forEach(mm => {
      const reg = regularDays(rows, mm); nW[mm] = Array(7).fill(0); reg.forEach(d => nW[mm][wd(mm, d)]++);
      rows.filter(r => r.m === mm).forEach(r => {
        const k = keyOf(r); let e = byKey.get(k);
        if (!e) byKey.set(k, e = { key: k, k: r.k, d: r.d, s: r.s, f: r.f, g: r.g, p: r.p, by: {} });
        const b = e.by[mm] || (e.by[mm] = { t: Array(7).fill(0), mx: Array(7).fill(0) });
        const x = days(r.x); reg.forEach(d => { const w = wd(mm, d), n = x[d - 1] || 0; b.t[w] += n; });
        reg.forEach(d => { const w = wd(mm, d); b.day = b.day || {}; b.day[d] = (b.day[d] || 0) + (x[d - 1] || 0); if (b.day[d] > b.mx[w]) b.mx[w] = b.day[d]; });
      });
    });
    const plan = [], gone = [], fam = new Map();
    src.forEach(mm => { const reg = regularDays(rows, mm); rows.filter(r => r.m === mm).forEach(r => {
      const k = [r.k, r.d, r.f].join('|'), o = fam.get(k) || { mx: Array(7).fill(0), avg: Array(7).fill(0), by: {} }; fam.set(k, o);
      const b = o.by[mm] || (o.by[mm] = {}), x = days(r.x); reg.forEach(d => { b[d] = (b[d] || 0) + (x[d - 1] || 0); }); }); });
    fam.forEach(o => { src.forEach(mm => { const b = o.by[mm]; if (b) Object.keys(b).forEach(d => { const w = wd(mm, +d); o.mx[w] = Math.max(o.mx[w], b[d]); if (mm === last) o.avg[w] += b[d] / nW[last][w]; }); }); });
    byKey.forEach(e => {
      const ms = src.filter(x => e.by[x]); if (!e.by[last]) { gone.push(e); return; }
      /* הממוצע מהחודש האחרון, כדי לא לספור פעמיים קו שהוחלף. הקודמים משמשים לתקרה. */
      e.avg = [0, 1, 2, 3, 4, 5, 6].map(w => nW[last][w] ? e.by[last].t[w] / nW[last][w] : 0);
      e.max = [0, 1, 2, 3, 4, 5, 6].map(w => Math.max(...ms.map(x => e.by[x].mx[w])));
      e.fixed = Math.max(...e.avg) >= 0.6; delete e.by; plan.push(e);
    });
    plan.sort((a, b) => a.k.localeCompare(b.k) || a.g.localeCompare(b.g) || a.f.localeCompare(b.f) || a.d.localeCompare(b.d) || a.p - b.p);
    return { src, plan, gone, fam };
  }

  /* לוח החודש: אילו ימים פעילים */
  function calendar(m, holidays) {
    const H = new Map((holidays || []).map(h => [h.d, h]));
    return Array.from({ length: dim(m) }, (_, i) => {
      const d = i + 1, w = wd(m, d), h = H.get(iso(m, d));
      return { d, w, off: w === 6 || !!(h && h.who !== 'על-יסודי'), soft: w !== 6 && !!h && /קיץ/.test(h.t), h: h ? h.t : '' };
    });
  }
  function forecast(L, m, holidays) {
    const cal = calendar(m, holidays), nW = Array(7).fill(0); cal.forEach(c => { if (!c.off) nW[c.w]++; });
    const lines = L.plan.map(e => { const q = sum(e.avg.map((a, w) => a * nW[w])); return Object.assign({ q: r2(q), amt: r2(q * e.p) }, e); });
    const by = k => r2(sum(lines.filter(l => !k || l.k === k).map(l => l.amt)));
    return { src: L.src, cal, nW, full: nW[0] + nW[1] + nW[2] + nW[3] + nW[4], fri: nW[5], lines, net: by(), in: by('פנים'), out: by('חוץ') };
  }

  /* התאמת שורות הדוח לקווים שנלמדו */
  function match(rows, plan) {
    const used = new Set(), res = rows.map(r => ({ r, e: null, how: 'new' }));
    const idx = new Map(plan.map(e => [e.key, e]));
    res.forEach(x => { const e = idx.get(keyOf(x.r)); if (e) { x.e = e; x.how = 'same'; used.add(e.key); } });
    res.forEach(x => {
      if (x.e) return; let b = null, bs = 0;
      plan.forEach(e => {
        if (e.k !== x.r.k || e.d !== x.r.d) return;
        const s = sim(e.s, x.r.s) + (Math.abs(e.p - x.r.p) < 0.5 ? 0.12 : 0);
        if (s > bs) { bs = s; b = e; }
      });
      if (b && bs >= 0.9) { x.e = b; x.how = Math.abs(b.p - x.r.p) < 0.005 ? 'near' : 'price'; used.add(b.key); }
    });
    return { res, missing: plan.filter(e => e.fixed && !used.has(e.key)) };
  }

  /* כללי מחיר מהמכרז לקווים שהמחיר בהם חרג בעבר. מוגדרים ב-config.js */
  const RULES = CFG.rules;
  const expand = s => abbr(String(s || '').replace(PRE, '')).trim();
  function ruleFor(r) {
    const s = expand(r.s);
    return RULES.find(q => q.re.test(s) && q.need.test(s) && !(q.no && q.no.test(s)) && (!q.d || q.d === r.d) && q.p.some(z => Math.abs(z - r.p) < 0.005));
  }
  function contractPrices(C) { const s = new Set(); C.forEach(l => l.c.forEach(p => s.add(p.toFixed(2)))); return s; }
  function inContract(set, p) { if (set.has(Number(p).toFixed(2))) return true; for (const q of set) if (Math.abs(q - p) <= 0.5) return true; return false; }

  /* חריגות מאושרות שמסבירות הפרש ביום מסוים */
  function explained(ex, r, m, d, need) {
    return ex.filter(e => e.status === 'אושר' && e.date === iso(m, d) && (!e.kind || e.kind === r.k) && Math.sign(e.delta || 0) === Math.sign(need) &&
      (!e.line || sim(e.line, r.s) >= 0.55));
  }

  /* הבדיקה המלאה. rep = {m,k,rows,invoice,report} */
  function check(rep, ctx) {
    const { m, k } = rep, rows = rep.rows.map(r => Object.assign({}, r, { k })), inv = rep.invoice || {}, R = rep.report || {}, ex = ctx.exceptions || [];
    const L = learn(ctx.history, m), F = forecast(L, m, ctx.holidays), plan = F.lines.filter(e => e.k === k);
    const M = match(rows, plan), C = [], add = (id, st, t, d, amt) => C.push({ id, st, t, d: String(d || '').replace(/(^|[ ,])1 נסיעות נוספות/, '$1נסיעה אחת נוספת').replace(/^1 נסיעות/, 'נסיעה אחת').replace(/^1 שורות/, 'שורה אחת').replace(/^1 קווים שלא היו/, 'קו אחד שלא היה').replace(/^כל 1 התוספות מכוסות/, 'התוספת מכוסה'), amt: amt || 0 });
    const net = r2(sum(rows.map(r => qty(r) * r.p))), trips = sum(rows.map(qty));
    const f = n => Number(n).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const badSum = rows.filter(r => r.q != null && r.q !== '' && +r.q !== qty(r));
    add('rows', badSum.length ? 'bad' : 'ok', 'סכום הימים בכל שורה שווה לכמות', badSum.length ? badSum.length + ' שורות לא נסכמות. לתקן את השורות המסומנות לפני שממשיכים.' : rows.length + ' שורות, ' + trips + ' נסיעות.');
    if (R.net) add('repnet', Math.abs(R.net - net) < 0.05 ? 'ok' : 'bad', 'סכום השורות שווה לסכום הדוח', 'שורות ' + f(net) + ', דוח ' + f(R.net) + '.', Math.abs(R.net - net) < 0.05 ? 0 : r2(R.net - net));
    if (inv.net) {
      const g = r2(inv.net - net);
      add('invnet', Math.abs(g) < 1 ? 'ok' : 'bad', 'סכום החשבונית מגובה בדוח', Math.abs(g) < 1 ? 'לפני מע"מ ' + f(inv.net) + '.' : 'הפרש ' + f(g) + ' ₪ בין החשבונית לדוח. ייתכן שחסר עמוד בדוח.', Math.abs(g) < 1 ? 0 : g);
      if (inv.gross) add('vat', Math.abs(inv.net * (1 + VAT) - inv.gross) <= 1.01 ? 'ok' : 'bad', 'מע"מ 18% מחושב נכון', 'כולל מע"מ ' + f(inv.gross) + '.');
    } else add('invnet', 'wait', 'סכום החשבונית מגובה בדוח', 'חסרים פרטי חשבונית.');
    const iq = inv.qty || inv.qi; if (iq) add('qty', +iq === trips ? 'ok' : 'warn', 'מספר הנסיעות בחשבונית זהה לדוח', 'חשבונית ' + iq + ', דוח ' + trips + '.');
    if (R.pages) add('pages', R.pagesRead >= R.pages ? 'ok' : 'bad', 'כל עמודי הדוח התקבלו', R.pagesRead + ' מתוך ' + R.pages + '.');
    const dup = (ctx.invoices || []).filter(i => inv.no && String(i.n) === String(inv.no) && !(i.m === m && i.k === k));
    if (inv.no) add('dup', dup.length ? 'bad' : 'ok', 'מספר החשבונית לא הופיע בעבר', dup.length ? 'החשבונית כבר נקלטה בחודש ' + dup[0].m + '.' : 'חשבונית ' + inv.no + '.');

    const offDays = [], cal = F.cal;
    rows.forEach(r => days(r.x).forEach((n, i) => { if (n && cal[i] && cal[i].off && !cal[i].soft) offDays.push({ r, d: i + 1, n, h: cal[i].h || 'שבת' }); if (n && !cal[i]) offDays.push({ r, d: i + 1, n, h: 'אין תאריך כזה' }); }));
    const offBad = offDays.filter(o => !explained(ex, o.r, m, o.d, 1).length);
    add('off', offBad.length ? 'bad' : 'ok', 'אין נסיעות בשבת, בחג או בחופשה', offBad.length ? sum(offBad.map(o => o.n)) + ' נסיעות: ' + [...new Set(offBad.map(o => o.d + ' (' + o.h + ')'))].join(', ') : 'לא נמצאו.', r2(sum(offBad.map(o => o.n * o.r.p))));

    /* השוואה יומית לתבנית: מאחדים שורות זהות */
    const G = new Map();
    M.res.forEach(x => { if (!x.e) return; const g = G.get(x.e.key) || { e: x.e, x: Array(31).fill(0), rows: [], how: x.how }; days(x.r.x).forEach((n, i) => { g.x[i] += n; }); g.rows.push(x.r); if (x.how === 'price') g.how = 'price'; G.set(x.e.key, g); });
    const over = [], under = [], FG = new Map();
    M.res.forEach(x => { if (!x.e) return; const key = [x.r.k, x.r.d, x.e.f].join('|'); (FG.get(key) || FG.set(key, []).get(key)).push(x.r); });
    FG.forEach((rs, key) => { const o = L.fam.get(key); if (!o) return; cal.forEach(c => {
      if (c.off) return; const on = rs.filter(r => days(r.x)[c.d - 1] > 0), n = sum(on.map(r => days(r.x)[c.d - 1])), w = c.w;
      const r = on.length ? on.reduce((a, b) => (sum(days(a.x)) <= sum(days(b.x)) ? a : b)) : rs[0], f = key.split('|')[2];
      if (n > o.mx[w]) { const z = n - o.mx[w], e = explained(ex, r, m, c.d, 1); over.push({ r, f, d: c.d, w, n: z, amt: r2(z * r.p), ok: e.length > 0 }); }
      else { const min = Math.floor(o.avg[w] + 0.1); if (n < min) { const z = min - n, e = explained(ex, r, m, c.d, -1); under.push({ r, f, d: c.d, w, n: z, amt: r2(z * r.p), ok: e.length > 0 }); } }
    }); });
    const oB = over.filter(o => !o.ok);
    add('over', oB.length ? 'warn' : 'ok', 'אין נסיעות מעבר לתבנית בלי חריגה מאושרת', oB.length ? sum(oB.map(o => o.n)) + ' נסיעות נוספות בלי אישור רשום.' : over.length ? 'כל ' + over.length + ' התוספות מכוסות בחריגות.' : 'אין תוספות.', r2(sum(oB.map(o => o.amt))));
    const nw = M.res.filter(x => x.how === 'new'), nwB = nw.filter(x => !ex.some(e => e.status === 'אושר' && e.date.slice(0, 7) === m && e.line && sim(e.line, x.r.s) >= 0.55));
    add('new', nwB.length ? 'warn' : 'ok', 'אין קווים חדשים בלי אישור', nwB.length ? nwB.length + ' קווים שלא היו בחודשים שנלמדו.' : 'כל הקווים מוכרים.', r2(sum(nwB.map(x => qty(x.r) * x.r.p))));
    const pr = M.res.filter(x => x.how === 'price' && !ex.some(e => e.status === 'אושר' && e.date.slice(0, 7) === m && Math.abs(+e.price - x.r.p) < 0.005 && e.line && sim(e.line, x.r.s) >= 0.55)); const prU = pr.filter(x => x.r.p > x.e.p + 0.5);
    const odd = pr.filter(x => ctx.contract && !inContract(ctx.contract, x.r.p));
    add('price', odd.length ? 'bad' : pr.length ? 'warn' : 'ok', 'הרכב והמחיר לא השתנו', pr.length ? pr.length + ' שורות במחיר אחר מהחודשים שנלמדו' + (odd.length ? ', מהן ' + odd.length + ' במחיר שאינו במכרז.' : '. המחיר קיים במכרז, כנראה רכב אחר.') : 'כל המחירים כמו קודם.', r2(sum(prU.map(x => (x.r.p - x.e.p) * qty(x.r)))));
    const ru = rows.map(r => ({ r, q: ruleFor(r) })).filter(x => x.q), rA = r2(sum(ru.map(x => (x.r.p - x.q.c) * qty(x.r))));
    add('tender', ru.length ? 'warn' : 'ok', 'המחיר תואם את המכרז', ru.length ? ru.length + ' שורות מעל מחיר המכרז לפי הרכב שנבדק בעבר.' : 'לא נמצאו חריגות מחיר מוכרות.', rA);
    if (R.veh === false) add('veh', 'warn', 'סוג הרכב מופיע בדוח', 'חסרה עמודת סוג רכב. המחיר במכרז נקבע לפי רכב, לכן יש לבקש דוח מלא.');
    if (R.veh === true) add('veh', 'ok', 'סוג הרכב מופיע בדוח', 'העמודה קיימת.');
    const exp = r2(sum(plan.map(e => e.amt))), pct = exp ? net / exp - 1 : 0;
    if (exp) add('fore', Math.abs(pct) <= CFG.tolerance ? 'ok' : 'warn', 'הסכום קרוב לצפי', 'צפי ' + f(exp) + ', בפועל ' + f(net) + ' (' + (pct >= 0 ? '+' : '') + (pct * 100).toFixed(1) + '%).');
    else add('fore', 'wait', 'הסכום קרוב לצפי', 'אין צפי: ' + (/^\d{4}-0[78]$/.test(m) ? 'בחודשי הקיץ אין תבנית קבועה, יש לבדוק מול רשימת הפעילויות.' : 'אין חודש רגיל קודם ללמוד ממנו.'));
    const fines = ex.filter(e => e.status === 'אושר' && e.date.slice(0, 7) === m && (!e.kind || e.kind === k) && +e.fine > 0), fT = sum(fines.map(e => +e.fine));
    if (fines.length) add('fine', 'warn', 'קיזוז פיצויים מוסכמים', fines.length + ' אירועים לפי סעיף 9.4. לקזז לפני התשלום.', fT);
    return { checks: C, net, trips, exp, plan, match: M, groups: [...G.values()], over, under, newRows: nw, newOpen: nwB, priceRows: pr, ruleRows: ru, offDays, offBad, fines, learn: L, forecast: F };
  }

  /* קריאת טבלה מתוך שכבת הטקסט של ה-PDF. items = [{s,x,y,w}] */
  function parseTextPage(items) {
    const num = s => /^-?[\d,]+(\.\d+)?$/.test(s);
    const it = items.map(i => ({ s: i.s.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim(), x: i.x + (i.w || 0) / 2, x0: i.x, y: i.y })).filter(i => i.s);
    const lines = []; it.sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const l = lines[lines.length - 1]; if (l && Math.abs(l.y - i.y) < 3.2) l.i.push(i); else lines.push({ y: i.y, i: [i] }); });
    let head = null; lines.forEach(l => { const n = l.i.filter(i => /^\d{1,2}$/.test(i.s) && +i.s >= 1 && +i.s <= 31); if (n.length >= 28 && (!head || n.length > head.length)) head = n; });
    const txt = lines.map(l => l.i.slice().sort((a, b) => b.x - a.x).map(i => i.s).join(' ')).join('\n'), out = { rows: [], net: null, trips: null, page: null, pages: null, veh: /סוג\s*הרכב|מקומות|אוטובוס\s*(55|60)/.test(txt), kind: /קווי\s*חוץ|ץוח/.test(txt) ? 'חוץ' : /קווי\s*פנים|םינפ/.test(txt) ? 'פנים' : null };
    let q; if ((q = /(\d{2})\/(\d{2})\/(\d{4})/.exec(txt))) out.m = q[3] + '-' + q[2];
    if ((q = /עמוד\D{0,6}(\d+)\s*\/\s*(\d+)/.exec(txt))) { const a = +q[1], b = +q[2]; out.page = Math.min(a, b); out.pages = Math.max(a, b); }
    lines.forEach(l => { const t = l.i.map(i => i.s).join(' '); if (/ללקוח/.test(t)) { const v = l.i.find(i => /^[\d,]+\.\d{2}$/.test(i.s)); if (v) out.net = +v.s.replace(/,/g, ''); } });
    if (!head) return out;
    const gap = Math.abs(head.map(h => h.x).sort((a, b) => a - b).reduce((s, x, i, a) => i ? s + x - a[i - 1] : 0, 0)) / (head.length - 1), hx = Math.max(...head.map(h => h.x)), lx = Math.min(...head.map(h => h.x));
    const R = [], loose = [], hy = lines.find(l => l.i.includes(head[0])).y;
    lines.forEach(l => {
      const L = l.i.slice().sort((a, b) => a.x - b.x), p = L[0], T = L.filter(i => i.x > hx + gap * 0.5 && !/^\d{1,2}$/.test(i.s));
      if (!p || !/^\d{2,3}\.\d{2}$/.test(p.s) || p.x > lx) { if (l.y < hy - 2 && T.some(i => /[א-ת]/.test(i.s))) loose.push({ y: l.y, T }); return; }
      const qv = L.find(i => i !== p && num(i.s) && i.x < lx - gap * 0.4), x = Array(31).fill(0);
      L.forEach(i => { if (i === p || i === qv || !/^\d{1,2}$/.test(i.s) || i.x > hx + gap * 0.6) return; let b = null, bd = 1e9; head.forEach(h => { const z = Math.abs(h.x - i.x); if (z < bd) { bd = z; b = h; } }); if (b && bd < gap * 0.6) x[+b.s - 1] = +i.s; });
      R.push({ y: l.y, p: +p.s, q: qv ? +qv.s : null, x, t: [{ y: l.y, T }] });
    });
    /* שם קו שנשבר לשתי שורות */
    loose.forEach(o => { let b = null, bd = 13; R.forEach(r => { const z = Math.abs(r.y - o.y); if (z < bd) { bd = z; b = r; } }); if (b && !/סה"?כ|כמות נוסעים/.test(o.T.map(i => i.s).join(' '))) b.t.push(o); });
    R.forEach(r => {
      const T = r.t.sort((a, b) => b.y - a.y).map(o => o.T.sort((a, b) => b.x0 - a.x0).map(i => i.s).join(' ')).join(' ').replace(/\s+/g, ' ');
      const v = /(\d+)\s*מקומות|אוטובוס\s*(\d+)/.exec(T), s = T.replace(/(\d+\s*מקומות|אוטובוס\s*\d+)/, '').trim();
      out.rows.push({ s: s.replace(PRE, '').replace(/\)\s*([^()]*?)\s*\(/g, '($1)').trim(), d: dirOf(s), p: r.p, q: r.q, x: r.x, v: v ? (v[1] ? v[1] + ' מקומות' : 'אוטובוס ' + v[2]) : '' });
    });
    return out;
  }
  root.Engine = { VAT, sum, r2, dim, wd, iso, days, qty, norm, dirOf, sim, keyOf, regularDays, dayTotals, learn, calendar, forecast, match, check, RULES, ruleFor, contractPrices, inContract, parseTextPage, schoolYear };
})(typeof window !== 'undefined' ? window : globalThis);

export default globalThis.Engine;
