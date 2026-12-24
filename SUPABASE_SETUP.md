# Khidmat Connect — Supabase + Admin Setup

Do not write the admin password in code. Professionals create the admin
account in Supabase Auth and keep secrets in environment variables.

## 1. Create the database tables
1. Open your Supabase project.
2. Go to **SQL Editor**.
3. Paste and run `supabase/schema.sql`.
4. This creates empty tables. It inserts no sample data.

## 2. Create the admin account
1. In Supabase, go to **Authentication → Users → Add user**.
2. Type the admin email and a strong password there.
3. Confirm/create the user.
4. Go to **Authentication → Providers → Email** and disable public sign-ups
   if your Supabase plan/UI provides that option. Only admins should exist.

## 3. Put secrets in `.env.local` on your laptop
Create/edit `.env.local` beside `package.json`. Never commit or share it.

```env
GEMINI_API_KEY=your_gemini_key

SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_sb_publishable_key
SUPABASE_SECRET_KEY=your_sb_secret_key
ADMIN_EMAILS=your_admin_email@example.com
```

Where to find values in Supabase:
- **Settings → API Keys**: publishable key (`sb_publishable_...`) and secret key (`sb_secret_...`). Project URL is shown on the project home / Connect dialog.
- `ADMIN_EMAILS`: the same email you created in Authentication → Users.
  For more admins, separate emails with commas.

The service-role key is a server secret. Never put it in browser code,
GitHub, screenshots, chat, or a zip.

## 4. Vercel
Add the same variables in **Vercel → Project → Settings → Environment Variables**,
then redeploy.

## 5. Test
1. Restart `npm run dev`.
2. Submit one real test request from the public website.
3. Open **Admin Login** and sign in with the Supabase admin email/password.
4. The request should appear only in the English Admin Dashboard.
5. Add a real help center from the Admin Dashboard.
6. Verify → Assign Center → Mark Delivered.
