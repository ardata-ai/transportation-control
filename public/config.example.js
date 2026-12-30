/* אופציונלי: אם אין משתני סביבה בזמן הבנייה, אפשר להעתיק לקובץ public/config.js
   המפתח anon ציבורי בכוונה. ההגנה על הנתונים היא Row Level Security ב-Supabase. */
window.SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT.supabase.co',
  anonKey: 'YOUR_ANON_KEY'
};
