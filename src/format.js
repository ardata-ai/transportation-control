export const MN = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
export const WD = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const n0 = n => Math.round(+n || 0).toLocaleString('he-IL');
export const n2 = n => (+n || 0).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const ml = m => MN[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
export const dl = d => d ? d.slice(8) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4) : '';

export function monthList(history) {
  const a = new Set((history || []).map(r => r.m));
  for (let y = 2026, q = 11; y < 2028; q++) {
    if (q > 12) { q = 1; y++; if (y > 2027) break; }
    a.add(y + '-' + String(q).padStart(2, '0'));
  }
  return [...a].sort().reverse();
}

export function currentMonth() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

export function authMessage(err) {
  const t = String(err?.message || err || '');
  if (/invalid login/i.test(t)) return 'אימייל או סיסמה שגויים.';
  if (/already registered|already been registered/i.test(t)) return 'המשתמש כבר רשום. אפשר להתחבר.';
  if (/password should be at least/i.test(t)) return 'הסיסמה צריכה לפחות 6 תווים.';
  if (/email not confirmed/i.test(t)) return 'צריך לאשר את האימייל, או לבטל Confirm email בהגדרות Supabase.';
  if (/rate limit/i.test(t)) return 'יותר מדי ניסיונות. לנסות שוב בעוד כמה דקות.';
  if (/failed to fetch|network/i.test(t)) return 'אין חיבור ל-Supabase. לבדוק את ה-URL, המפתח והרשת.';
  return t || 'הפעולה לא הצליחה. לנסות שוב.';
}
