import { supabase } from './supabase.js';
import { authMessage, esc } from './format.js';

export function renderSetup(root) {
  root.innerHTML = `<div class="auth"><div class="card setup">
    <h1>בקרת הסעות</h1>
    <p class="mut">חסר חיבור ל-Supabase. בלי המפתחות אי אפשר להיכנס.</p>
    <ol>
      <li>ליצור פרויקט ב-<a href="https://supabase.com" target="_blank" rel="noopener">supabase.com</a></li>
      <li>להעתיק את <code>.env.example</code> ל-<code>.env</code> ולמלא URL ו-anon key</li>
      <li>להריץ את <code>supabase/schema.sql</code> ב-SQL Editor</li>
      <li>להפעיל מחדש את <code>npm run dev</code></li>
    </ol>
    <p class="sm mut">ההוראות המלאות נמצאות ב-README.</p>
  </div></div>`;
}

export function renderAuth(root, { onReady }) {
  let mode = 'login';
  const draw = (err = '') => {
    root.innerHTML = `<div class="auth"><form class="card" id="authForm">
      <h1>בקרת הסעות</h1>
      <p class="mut">כניסה למערכת הבקרה של הרשות. אחרי ההתחברות עוברים למסך החודש.</p>
      <div class="tabs" role="tablist">
        <button type="button" data-mode="login" aria-selected="${mode === 'login'}">התחברות</button>
        <button type="button" data-mode="signup" aria-selected="${mode === 'signup'}">הרשמה</button>
      </div>
      ${mode === 'signup' ? '<label class="sm mut">שם מלא<input name="full_name" autocomplete="name"></label>' : ''}
      <label class="sm mut">אימייל<input name="email" type="email" required autocomplete="username" dir="ltr"></label>
      <label class="sm mut">סיסמה<input name="password" type="password" required minlength="6" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" dir="ltr"></label>
      ${err ? `<p class="err" role="alert">${esc(err)}</p>` : ''}
      <button class="p" type="submit">${mode === 'login' ? 'כניסה' : 'יצירת חשבון'}</button>
    </form></div>`;
    root.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { mode = b.dataset.mode; draw(); });
    root.querySelector('#authForm').onsubmit = async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const email = String(fd.get('email') || '').trim();
      const password = String(fd.get('password') || '');
      const full_name = String(fd.get('full_name') || '').trim();
      const btn = e.target.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        if (mode === 'signup') {
          const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name } } });
          if (error) throw error;
          if (!data.session) {
            draw('נשלח אימייל לאישור. אם Confirm email כבוי ב-Supabase, אפשר להתחבר מיד.');
            mode = 'login';
            return;
          }
        } else {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) throw error;
        }
        const { data: { session } } = await supabase.auth.getSession();
        if (session) onReady(session);
      } catch (ex) {
        draw(authMessage(ex));
      }
    };
  };
  draw();
}
