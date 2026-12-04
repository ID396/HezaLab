# HezaLab Africa

Browser-based practical science learning for student, teacher, and school workspaces.

## Run locally

Prerequisites: Node.js 20.19+ or 22.12+.

```powershell
npm install
Copy-Item .env.example .env.local
```

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`, then start the app:

```powershell
npm run dev
```

Never put a Supabase `service_role` key in frontend environment variables. The browser uses only the project's public anon/publishable key; RLS policies enforce access.

## Supabase setup

1. Create a Supabase project and copy its project URL and public anon/publishable key into `.env.local`.
2. Apply [`supabase/migrations/202611290001_initial_schema.sql`](./supabase/migrations/202611290001_initial_schema.sql) in the Supabase SQL Editor, or link the project with the Supabase CLI and run `supabase db push`.
3. In **Authentication → Providers**, enable email/password sign-in. Configure email confirmation and password recovery email templates.
4. In **Authentication → URL Configuration**, set the local URL to `http://localhost:3000` and add `/auth` to allowed redirect URLs. Add the deployed domain and its `/auth` route before release.
5. After reviewing a staff applicant, approve their requested role in the SQL Editor:

```sql
update public.profiles
set role = requested_role, role_approved = true
where id = 'AUTH_USER_UUID'
  and requested_role in ('teacher', 'school');
```

New users can request teacher or school access, but signups are assigned student access until staff approval. The migration enables RLS and protects role changes. The Supabase project admin must handle role approval; there is intentionally no self-service role elevation.

Simulator modules are bundled with the frontend; the migration seeds the authoritative experiment titles, subjects, and XP rewards in Supabase. Accounts, profiles, classrooms, enrollment, assignments, progress, and equipment are stored in Supabase. Offline results are queued per account in the browser and submitted through an idempotent database RPC after reconnecting.

## Checks

```powershell
npm run lint
npm test
npm run build
```

## Deployment

The project includes Vercel SPA rewrites/security headers and a Netlify `_redirects` fallback. Configure the same Supabase environment variables in the host dashboard. The service worker and installable app shell are served from `public/`.

Before a public launch, configure the production Supabase redirect URLs, verify email delivery and role approvals, add a production domain/social preview image, review privacy/terms with the data controller, and run browser/device accessibility and end-to-end testing.
