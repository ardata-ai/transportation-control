import { supabase } from './supabase.js';
import history from './data/history.json';
import invoices from './data/invoices.json';
import holidays from './data/holidays.json';
import contract from './data/contract.json';

export const catalog = { history, invoices, holidays, contract };

function fail(error, fallback) {
  if (!error) return;
  const msg = error.message || fallback;
  if (/relation .* does not exist|Could not find the table/i.test(msg)) {
    throw new Error('הטבלאות עדיין לא נוצרו ב-Supabase. להריץ את supabase/schema.sql.');
  }
  throw new Error(msg);
}

export async function ensureProfile(user) {
  const { error } = await supabase.from('profiles').upsert({
    id: user.id,
    email: user.email,
    full_name: user.user_metadata?.full_name || ''
  }, { onConflict: 'id' });
  fail(error, 'לא ניתן לשמור פרופיל');
}

export async function loadReports() {
  const { data, error } = await supabase.from('reports').select('*').order('month', { ascending: false });
  fail(error, 'טעינת הדוחות נכשלה');
  return data || [];
}

export async function loadExceptions() {
  const { data, error } = await supabase.from('exceptions').select('*').order('date', { ascending: false });
  fail(error, 'טעינת החריגות נכשלה');
  return data || [];
}

export async function saveReport(row) {
  const { data, error } = await supabase.from('reports').upsert(row, { onConflict: 'user_id,month,kind' }).select().single();
  fail(error, 'שמירת הדוח נכשלה');
  return data;
}

export async function saveException(row) {
  const q = row.id
    ? supabase.from('exceptions').update(row).eq('id', row.id)
    : supabase.from('exceptions').insert(row);
  const { data, error } = await q.select().single();
  fail(error, 'שמירת החריגה נכשלה');
  return data;
}

export async function deleteException(id) {
  const { error } = await supabase.from('exceptions').delete().eq('id', id);
  fail(error, 'מחיקת החריגה נכשלה');
}

export async function seedIfEmpty(userId) {
  const reports = await loadReports();
  const exceptions = await loadExceptions();
  if (reports.length || exceptions.length) return { reports, exceptions, seeded: false };

  const demoReports = [
    {
      user_id: userId, month: '2026-11', kind: 'פנים', status: 'אושר',
      data: { note: 'דוח דמה לחודש שאושר', invoice: { no: '10123', net: 37218.6, gross: 43918, qty: 144 }, trips: 144, net: 37218.6 }
    },
    {
      user_id: userId, month: '2026-11', kind: 'חוץ', status: 'אושר',
      data: { note: 'דוח דמה לחודש שאושר', invoice: { no: '10124', net: 50031.2, gross: 59037, qty: 156 }, trips: 156, net: 50031.2 }
    },
    {
      user_id: userId, month: '2026-12', kind: 'פנים', status: 'טיוטה',
      data: { note: 'טיוטה לבדיקה. אפשר לערוך ולשמור.', invoice: { no: '', net: null, gross: null, qty: null }, trips: null, net: null }
    }
  ];
  const demoEx = [
    {
      user_id: userId, date: '2026-12-08', type: 'תוספת נסיעה', line: 'מושב ברוש – ליסודי קיבוץ אלונים',
      delta: 1, status: 'ממתין', text: 'נסיעה נוספת בגלל חוג. ממתין לאישור.', kind: 'פנים'
    },
    {
      user_id: userId, date: '2026-12-15', type: 'ביטול נסיעה', line: 'נוף דקל – לתיכון עיר הגפן',
      delta: -1, status: 'אושר', text: 'ביטול פיזור בגלל יציאה מוקדמת.', kind: 'חוץ'
    },
    {
      user_id: userId, date: '2026-11-20', type: 'החלפת רכב או מחיר', line: 'קיבוץ אלונים + גבעת הדס – לתיכון הגפן',
      delta: 0, status: 'ממתין', text: 'החברה שלחה רכב גדול יותר. לבדוק מול המכרז.', kind: 'חוץ'
    }
  ];

  const r1 = await supabase.from('reports').insert(demoReports);
  fail(r1.error, 'זריעת דוחות הדמה נכשלה');
  const r2 = await supabase.from('exceptions').insert(demoEx);
  fail(r2.error, 'זריעת חריגות הדמה נכשלה');
  return { reports: await loadReports(), exceptions: await loadExceptions(), seeded: true };
}
