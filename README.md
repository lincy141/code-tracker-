# CodeTrack — Daily Coding Tracker

A responsive HTML, CSS and JavaScript coding journal backed by Supabase.

## Features
- Log date, language, topic, platform, problem count, time, difficulty, problem URL and learning notes.
- Create, edit and delete entries in Supabase.
- Dashboard totals: problems solved, coding hours, current streak and active days.
- 12-week activity heatmap.
- Daily goals based on today's saved entries.
- Search topics/notes and filter by programming language.
- Responsive dark navy/blue layout.

## Setup

1. Create a project at https://supabase.com/.
2. In your Supabase project, open **SQL Editor**, create a new query, paste `supabase-setup.sql`, and run it.
3. Open **Project Settings → API** (or **Data API**, depending on dashboard layout). Copy the Project URL and the `anon` / publishable public key. Never use a `service_role` or secret key in browser code.
4. Open `app.js` and replace:
   - `YOUR_SUPABASE_PROJECT_URL`
   - `YOUR_SUPABASE_ANON_KEY`
5. Save the file.
6. Open the folder in VS Code. Run `index.html` using the **Live Server** extension. Avoid opening it as a `file://` URL.
7. Add a test entry and check that it appears in Supabase **Table Editor → coding_entries**.

## Important security note
The SQL file includes temporary public read/write policies so the starter app works without a login. Anyone with access to the site can read, add, edit and delete the records. Do not use this policy for sensitive data or a public deployment. For a real hosted/personal production app, enable Supabase Auth and change the table policies to `authenticated` plus a per-user `user_id` ownership column and policies. The browser must only contain the anon/publishable key, never the service-role key.

## Troubleshooting
- **Add Supabase keys**: confirm both constants in `app.js` are replaced.
- **relation coding_entries does not exist**: run the SQL script in the correct Supabase project.
- **permission denied / RLS error**: check that the temporary policies exist and are enabled for the `anon` role.
- **Failed to fetch**: verify the project URL, internet connection, and that the project is active.
