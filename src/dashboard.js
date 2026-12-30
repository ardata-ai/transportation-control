import { catalog, saveReport, saveException, deleteException } from './data.js';
import { esc, n0, n2, ml, dl, monthList, currentMonth, WD } from './format.js';

const E = window.Engine;
const CFG = window.CONFIG;
const TYPES = ['תוספת נסיעה', 'ביטול נסיעה', 'החלפת רכב או מחיר', 'שינוי מסלול', 'קו חדש', 'כוננות 50%', 'הפרה וקנס', 'אחר'];
const STATUSES = ['טיוטה', 'בתהליך אישור', 'אושר'];

let toastT;
export function toast(t) {
  const e = document.getElementById('toast');
  e.textContent = t; e.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 3500);
}

function labels(root) {
  root.querySelectorAll('.stack').forEach(t => {
    const h = [...t.querySelectorAll('thead th')].map(x => x.textContent);
    t.querySelectorAll('tbody tr').forEach(r => [...r.cells].forEach((c, i) => { c.dataset.l = h[i] || ''; }));
  });
}

function forecastOf(m) {
  return E.forecast(E.learn(catalog.history, m), m, catalog.holidays);
}

function exportCsv(m, reports, exceptions) {
  const rows = [['סוג', 'חודש', 'שדה', 'ערך']];
  reports.filter(r => r.month === m).forEach(r => {
    rows.push(['דוח', r.month, 'סוג קווים', r.kind]);
    rows.push(['דוח', r.month, 'מצב', r.status]);
    rows.push(['דוח', r.month, 'סכום', r.data?.net ?? '']);
    rows.push(['דוח', r.month, 'הערה', r.data?.note ?? '']);
  });
  exceptions.filter(e => String(e.date).slice(0, 7) === m).forEach(e => {
    rows.push(['חריגה', e.date, e.type, `${e.line || ''} | ${e.delta ?? ''} | ${e.status} | ${e.text || ''}`]);
  });
  const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `בקרת-הסעות-${m}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function renderDashboard(root, ctx) {
  const months = monthList(catalog.history);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('transportView') || '{}'); } catch { return {}; } })();
  const S = {
    m: months.includes(saved.m) ? saved.m : (months.includes(currentMonth()) ? currentMonth() : months[0]),
    k: saved.k === 'חוץ' ? 'חוץ' : 'פנים',
    reports: ctx.reports,
    exceptions: ctx.exceptions
  };
  const keep = () => { try { localStorage.setItem('transportView', JSON.stringify({ m: S.m, k: S.k })); } catch {} };

  const reportOf = (m, k) => S.reports.find(r => r.month === m && r.kind === k) || null;
  const exOf = (m, k) => S.exceptions.filter(e => String(e.date).slice(0, 7) === m && (!e.kind || e.kind === k));

  function draw() {
    const F = forecastOf(S.m);
    const plan = F.lines.filter(l => l.k === S.k);
    const pd = F.cal.map(c => c.off ? 0 : E.sum(plan.map(l => l.avg[c.w])));
    const mx = Math.max(1, ...pd);
    const r = reportOf(S.m, S.k);
    const ex = exOf(S.m, S.k);
    const expected = F[S.k === 'פנים' ? 'in' : 'out'];
    const src = F.src.map(ml).join(' ו') || 'אין חודש קודם';

    root.innerHTML = `
      <div class="banner">POC עם נתוני דמה. כל משתמש רואה רק את הנתונים שלו.</div>
      <header><div class="w"><div class="top">
        <h1>בקרת הסעות</h1>
        <label class="sm" for="month">חודש</label>
        <select id="month">${months.map(m => `<option value="${m}" ${m === S.m ? 'selected' : ''}>${ml(m)}</option>`).join('')}</select>
        <button class="x" id="xls">ייצוא לאקסל</button>
        <span class="who">${esc(ctx.user.email)}</span>
        <button id="out">יציאה</button>
      </div></div></header>
      <div class="hero"><div class="w g"><div>
        <p>${r ? 'דוח ' + esc(r.status) + ', קווי ' + S.k : 'הצפי לחשבון, קווי ' + S.k}</p>
        <div class="big num">${n0((r?.data?.net || expected) * (1 + CFG.vat))} ₪</div>
        <p>כולל מע"מ. שני הדוחות יחד לפי הצפי: ${n0(F.net * (1 + CFG.vat))} ₪</p>
        <dl>
          <div><dt>ימי לימוד</dt><dd>${F.full}</dd></div>
          <div><dt>ימי שישי</dt><dd>${F.fri}</dd></div>
          <div><dt>נסיעות צפויות</dt><dd>${n0(E.sum(plan.map(l => l.q)))}</dd></div>
        </dl>
        <div class="seg" style="margin-top:16px" role="group" aria-label="סוג הקווים">
          <button data-k="פנים" aria-pressed="${S.k === 'פנים'}">קווי פנים</button>
          <button data-k="חוץ" aria-pressed="${S.k === 'חוץ'}">קווי חוץ</button>
        </div>
      </div>
      <div>
        <div class="bars" role="img" aria-label="נסיעות צפויות ליום">${F.cal.map((c, i) => `<i class="${c.off ? 'off' : ''}" title="${c.d}.${+S.m.slice(5)} יום ${WD[c.w]}${c.h ? ', ' + esc(c.h) : ''}: צפי ${Math.round(pd[i])}"><b style="height:${pd[i] / mx * 84}%"></b><s>${c.d}</s></i>`).join('')}</div>
        <div class="key"><span style="--c:#3d7a6e">צפי ליום, לפי ${esc(src)}</span></div>
      </div></div></div>
      <main>
        <section class="b"><div class="w two">
          <div>
            <div class="hd"><h2>דוח החודש</h2><span class="chip ${r ? (r.status === 'אושר' ? 'ok' : 'warn') : 'wait'}">${r ? esc(r.status) : 'ממתין לדוח'}</span></div>
            <form id="rep" class="f">
              <label>מצב<select name="status">${STATUSES.map(s => `<option ${((r?.status) || 'טיוטה') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
              <label>מספר חשבונית<input name="no" value="${esc(r?.data?.invoice?.no || '')}"></label>
              <label>לפני מע"מ<input name="net" type="number" step="any" value="${esc(r?.data?.net ?? r?.data?.invoice?.net ?? '')}"></label>
              <label>נסיעות<input name="trips" type="number" value="${esc(r?.data?.trips ?? r?.data?.invoice?.qty ?? '')}"></label>
              <label class="wide">הערה<textarea name="note" rows="3">${esc(r?.data?.note || '')}</textarea></label>
              <div class="wide"><button class="p" type="submit">שמירת הדוח</button></div>
            </form>
          </div>
          <div>
            <div class="hd"><h2>הקווים הצפויים</h2><span class="mut">${plan.length} קווים, ${n2(E.sum(plan.map(l => l.amt)))} ₪ לפני מע"מ</span></div>
            ${plan.length ? `<div class="scroll"><table class="stack"><thead><tr><th>קו</th><th>מחיר</th><th>צפי נסיעות</th><th>צפי ₪</th></tr></thead><tbody>
              ${plan.map(l => `<tr><td><span class="mut">${l.d === 'א' ? 'איסוף' : 'פיזור'}</span> ${esc(l.s)}</td><td class="num">${n2(l.p)}</td><td class="num">${n0(l.q)}</td><td class="num">${n0(l.amt)}</td></tr>`).join('')}
            </tbody></table></div>` : '<p class="mut">אין תבנית קבועה לחודש הזה.</p>'}
          </div>
        </div></section>
        <section class="b"><div class="w">
          <div class="hd"><h2>חריגות החודש</h2><button class="p" id="newEx">חריגה חדשה</button></div>
          ${ex.length ? `<div class="scroll"><table class="stack"><thead><tr><th>תאריך</th><th>קו</th><th>סוג</th><th>הפרש</th><th>מצב</th><th></th></tr></thead><tbody>
            ${ex.map(e => `<tr>
              <td class="num">${dl(e.date)}</td>
              <td><b>${esc(e.line || 'כללי')}</b><div class="mut sm">${esc(e.text || '')}</div></td>
              <td>${esc(e.type)}</td>
              <td class="num">${e.delta > 0 ? '+' : ''}${e.delta || 0}</td>
              <td><span class="chip ${e.status === 'אושר' ? 'ok' : e.status === 'נדחה' ? 'bad' : 'warn'}">${esc(e.status)}</span></td>
              <td><button data-ed="${esc(e.id)}">פתיחה</button></td>
            </tr>`).join('')}
          </tbody></table></div>` : '<div class="drop"><p><b>אין חריגות לחודש הזה</b></p><p class="mut">אפשר לרשום תוספת, ביטול או שינוי אחר.</p></div>'}
        </div></section>
      </main>
      <dialog id="dlg"></dialog>`;

    labels(root);
    root.querySelector('#month').onchange = e => { S.m = e.target.value; keep(); draw(); };
    root.querySelectorAll('.seg button').forEach(b => b.onclick = () => { S.k = b.dataset.k; keep(); draw(); });
    root.querySelector('#out').onclick = () => ctx.onLogout();
    root.querySelector('#xls').onclick = () => { exportCsv(S.m, S.reports, S.exceptions); toast('הורד קובץ CSV בסיסי. ייצוא אקסל מלא יגיע בהמשך.'); };
    root.querySelector('#rep').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const net = fd.get('net') === '' ? null : +fd.get('net');
      const trips = fd.get('trips') === '' ? null : +fd.get('trips');
      try {
        const savedRep = await saveReport({
          user_id: ctx.user.id,
          month: S.m,
          kind: S.k,
          status: fd.get('status'),
          data: { note: fd.get('note'), net, trips, invoice: { no: fd.get('no'), net, qty: trips } }
        });
        S.reports = S.reports.filter(x => !(x.month === S.m && x.kind === S.k)).concat(savedRep);
        toast('הדוח נשמר.');
        draw();
      } catch (err) { toast(err.message); }
    };
    root.querySelector('#newEx').onclick = () => openEx(null);
    root.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => openEx(S.exceptions.find(x => x.id === b.dataset.ed)));
  }

  function openEx(existing) {
    const dlg = root.querySelector('#dlg');
    const e = existing || { date: S.m + '-01', type: 'תוספת נסיעה', delta: 1, status: 'ממתין', line: '', text: '', kind: S.k };
    dlg.innerHTML = `<form method="dialog" class="in" style="padding:22px;display:grid;gap:12px">
      <h3>${existing ? 'חריגה' : 'חריגה חדשה'}</h3>
      <div class="f">
        <label>תאריך<input name="date" type="date" required value="${esc(e.date)}"></label>
        <label>סוג<select name="type">${TYPES.map(t => `<option ${e.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>מצב<select name="status">${['ממתין', 'אושר', 'נדחה'].map(t => `<option ${e.status === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="wide">קו<input name="line" value="${esc(e.line || '')}"></label>
        <label>נסיעות, פלוס או מינוס<input name="delta" type="number" value="${esc(e.delta ?? 0)}"></label>
        <label class="wide">פירוט<textarea name="text" rows="3">${esc(e.text || '')}</textarea></label>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="p" value="save" type="submit">שמירה</button>
        ${existing ? '<button type="button" id="delEx">מחיקה</button>' : ''}
        <button type="button" id="closeEx">סגירה</button>
      </div>
    </form>`;
    dlg.showModal();
    dlg.querySelector('#closeEx').onclick = () => dlg.close();
    dlg.querySelector('form').onsubmit = async ev => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      try {
        const savedEx = await saveException({
          ...(existing?.id ? { id: existing.id } : {}),
          user_id: ctx.user.id,
          date: fd.get('date'),
          type: fd.get('type'),
          status: fd.get('status'),
          line: fd.get('line'),
          delta: +fd.get('delta') || 0,
          text: fd.get('text'),
          kind: S.k
        });
        S.exceptions = S.exceptions.filter(x => x.id !== savedEx.id).concat(savedEx);
        dlg.close(); toast('החריגה נשמרה.'); draw();
      } catch (err) { toast(err.message); }
    };
    const del = dlg.querySelector('#delEx');
    if (del) del.onclick = async () => {
      try {
        await deleteException(existing.id);
        S.exceptions = S.exceptions.filter(x => x.id !== existing.id);
        dlg.close(); toast('החריגה נמחקה.'); draw();
      } catch (err) { toast(err.message); }
    };
  }

  draw();
}
