/* הרצה: node test/engine.test.js */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../src/lib/config.js';
import E from '../src/lib/engine.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const J = f => JSON.parse(fs.readFileSync(path.join(dir, '../src/data', f + '.json')));
const history = J('history'), invoices = J('invoices'), holidays = J('holidays'), contract = E.contractPrices(J('contract'));
const m = '2027-01', F = E.forecast(E.learn(history, m), m, holidays), ctx = ex => ({ history, invoices, holidays, contract, exceptions: ex || [] });
const make = () => { const rows = F.lines.filter(l => l.k === 'פנים' && l.fixed).map(l => ({ s: l.s, d: l.d, p: l.p, q: null, x: F.cal.map(c => c.off ? 0 : Math.round(l.avg[c.w])) })); return { m, k: 'פנים', rows, invoice: {}, report: { veh: true } }; };
const st = (r, id, ex) => E.check(r, ctx(ex)).checks.find(c => c.id === id).st;
assert.equal(st(make(), 'off'), 'ok'); assert.equal(st(make(), 'over'), 'ok'); assert.equal(st(make(), 'price'), 'ok');
let r = make(); r.rows[0].x[8] = 1; assert.equal(st(r, 'off'), 'bad', 'נסיעה בשבת');
r = make(); r.rows[0].p += 7.77; assert.equal(st(r, 'price'), 'bad', 'מחיר שאינו במכרז');
r = make(); r.rows[2].x[4] += 2; assert.equal(st(r, 'over'), 'warn', 'תוספת בלי אישור');
assert.equal(st(r, 'over', [{ status: 'אושר', date: '2027-01-05', kind: 'פנים', line: r.rows[2].s, delta: 2, type: 'תוספת נסיעה' }]), 'ok', 'תוספת עם חריגה מאושרת');
r = make(); r.invoice = { no: '10101', net: 1 }; assert.equal(st(r, 'dup'), 'bad', 'חשבונית כפולה'); assert.equal(st(r, 'invnet'), 'bad');
console.log('כל הבדיקות עברו');
