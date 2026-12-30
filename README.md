<div dir="rtl">

# מערכת בקרת הסעות

POC ראשוני לרשות מקומית: כניסה עם אימייל וסיסמה, מסך חודש בעברית, ושמירה ב-Supabase.

האב-טיפוס המקורי נמצא בתיקייה `design/`. המנוע `src/lib/engine.js` נשאר קרוב לקוד הקיים, ומשמש כאן לחישוב הצפי.

## מה יש בגרסה הזו

- הרשמה והתחברות עם Supabase Auth
- שמירת session בדפדפן
- מסך ראשי: בחירת חודש, צפי, דוח בסיסי, חריגות, ייצוא CSV
- טבלאות `profiles`, `reports`, `exceptions` עם Row Level Security
- זריעת נתוני דמה בכניסה הראשונה של כל משתמש

## הרצה מקומית

נדרש Node.js 20 ומעלה.

```bash
npm install
copy .env.example .env
```

למלא ב-`.env` את `VITE_SUPABASE_URL` ו-`VITE_SUPABASE_ANON_KEY`, ואז:

```bash
npm run dev
```

לפתוח את הכתובת שמופיעה בטרמינל, בדרך כלל http://localhost:5173.

אפשר גם למלא את אותם ערכים ב-`public/config.js` לפי `public/config.example.js`.

בדיקות המנוע:

```bash
npm test
```

## חיבור ל-Supabase

1. להיכנס ל-[supabase.com](https://supabase.com) וליצור פרויקט חדש.
2. ב-Project Settings → API להעתיק:
   - Project URL → `VITE_SUPABASE_URL`
   - anon public key או publishable key → `VITE_SUPABASE_ANON_KEY`
3. ב-SQL Editor להדביק את כל הקובץ `supabase/schema.sql` ולהריץ.
4. ב-Authentication → Providers לוודא ש-Email מופעל.
5. ל-POC נוח לכבות את **Confirm email** תחת Authentication → Providers → Email, כדי שאפשר יהיה להירשם ולהיכנס מיד.
6. ב-Authentication → URL Configuration להוסיף:
   - Site URL: `http://localhost:5173` בפיתוח, ואחר כך כתובת GitHub Pages
   - Redirect URLs: `http://localhost:5173` ו-`https://ardata-ai.github.io/transportation-control/`

המפתח anon מיועד לדפדפן. ההגנה על הנתונים היא RLS: משתמש מחובר רואה ועורך רק את השורות שלו.

אחרי התחברות ראשונה, אם אין עדיין דוחות, המערכת יוצרת נתוני דמה לאותו משתמש.

## פריסה ל-GitHub Pages

הפרויקט נבנה כאתר סטטי. Supabase נשאר בענן.

1. ב-GitHub: Settings → Pages → Build and deployment → Source: **GitHub Actions**.
2. ב-Settings → Secrets and variables → Actions להוסיף:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. למזג ל-`main`, או להריץ ידנית את workflow **Deploy GitHub Pages**.
4. האתר יעלה לכתובת:
   `https://ardata-ai.github.io/transportation-control/`
5. לעדכן ב-Supabase את Site URL ו-Redirect URLs לכתובת הזו.

ה-workflow רץ על push ל-`main`. בזמן הבנייה `GITHUB_PAGES=true` כדי שהנתיבים יתאימו לתיקיית הריפו.

## עבודה עם branches

- `main` היא הגרסה היציבה. ממנה נפרס GitHub Pages.
- כל שינוי נעשה ב-feature branch, למשל `feature/poc-auth-dashboard`.
- אחרי סיום: Pull Request ל-`main`, בדיקה, ואז מיזוג.

דוגמה:

```bash
git checkout main
git pull
git checkout -b feature/short-name
# עבודה, commit
git push -u origin feature/short-name
```

אחר כך לפתוח PR ב-GitHub מ-`feature/short-name` אל `main`.

אין לעבוד ישירות על `main`, ואין לדחוף אליו בלי PR.

## מבנה

- `index.html`, `src/` — הממשק והחיבור ל-Supabase
- `src/lib/engine.js` — חישוב הצפי מהאב-טיפוס
- `src/data/` — נתוני דמה היסטוריים לחישוב הצפי
- `supabase/schema.sql` — טבלאות והרשאות
- `.github/workflows/pages.yml` — פריסה ל-GitHub Pages

</div>
