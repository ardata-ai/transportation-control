import './styles.css';
import './lib/engine.js';
import { supabase, supabaseConfig } from './supabase.js';
import { renderAuth, renderSetup } from './auth.js';
import { renderDashboard, toast } from './dashboard.js';
import { ensureProfile, seedIfEmpty } from './data.js';

const app = document.getElementById('app');

async function enter(session) {
  app.innerHTML = '<div class="boot">טוען נתונים…</div>';
  try {
    await ensureProfile(session.user);
    const { reports, exceptions, seeded } = await seedIfEmpty(session.user.id);
    renderDashboard(app, {
      user: session.user,
      reports,
      exceptions,
      onLogout: async () => { await supabase.auth.signOut(); showAuth(); }
    });
    if (seeded) toast('נטענו נתוני דמה. אפשר לערוך ולשמור.');
  } catch (err) {
    app.innerHTML = `<div class="auth"><div class="card"><h1>לא ניתן לטעון את המערכת</h1><p class="err">${err.message}</p><button id="retry">ניסיון נוסף</button><button id="out">יציאה</button></div></div>`;
    app.querySelector('#retry').onclick = () => enter(session);
    app.querySelector('#out').onclick = async () => { await supabase.auth.signOut(); showAuth(); };
  }
}

function showAuth() {
  renderAuth(app, { onReady: enter });
}

async function boot() {
  if (!supabaseConfig.ready || !supabase) { renderSetup(app); return; }
  const { data: { session } } = await supabase.auth.getSession();
  if (session) await enter(session);
  else showAuth();
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') showAuth();
  });
}

boot();
