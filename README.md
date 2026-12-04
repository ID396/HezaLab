# HezaLab Africa

Browser-based practical science learning for students, teachers, and schools.
HezaLab combines interactive virtual laboratories with classroom and student
workspaces to make practical science accessible on the web.

![Students exploring virtual reality in a classroom](./docs/images/hezalab-vr-classroom.jpg)

## Features

- Interactive physics, chemistry, and biology simulations.
- Student, teacher, and school workspaces with role-based access.
- Classroom invite codes, experiment assignments, progress tracking, and XP.
- Experiment objectives, instructions, observations, quizzes, and results.
- Immersive 3D experiences and demonstrations.
- Installable web app shell with cached assets and offline result queuing.
- Supabase-backed authentication and data storage.

## Technology

- React 19 and TypeScript
- Vite 8
- Tailwind CSS 4
- Supabase Auth and Postgres
- Three.js

## Getting started

### Prerequisites

- Node.js 20.19+ or 22.12+
- npm
- A Supabase project for authentication and cloud-backed features

### Install and run

```bash
git clone https://github.com/ID396/HezaLab.git
cd HezaLab
npm ci
```

Create a local environment file from the example:

```powershell
Copy-Item .env.example .env.local
```

On macOS or Linux, use `cp .env.example .env.local`.

Set the following values in `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Security:** Vite environment variables are included in browser code. Use
> only your Supabase project's public anon/publishable key here. Never expose a
> Supabase `service_role` key in this app or in a `VITE_` variable. Configure
> Row Level Security (RLS) in Supabase to protect data.

## Supabase setup

1. Create a Supabase project and add its URL and public anon/publishable key to
   `.env.local`.
2. In the Supabase SQL Editor, apply the migrations in timestamp order:
   - [`202611290001_initial_schema.sql`](./supabase/migrations/202611290001_initial_schema.sql)
   - [`202612010001_role_dashboard_fixes.sql`](./supabase/migrations/202612010001_role_dashboard_fixes.sql)
3. In **Authentication → Providers**, enable email/password sign-in and
   configure email confirmation and password recovery.
4. In **Authentication → URL Configuration**, set the local site URL to
   `http://localhost:3000` and allow `http://localhost:3000/auth` as a redirect
   URL. Add your production domain and its `/auth` route before deployment.

New accounts receive student access by default. Teacher and school access
requests require review and approval by a Supabase project administrator. After
reviewing an applicant, an administrator can approve the requested role in the
SQL Editor:

```sql
update public.profiles
set role = requested_role, role_approved = true
where id = 'AUTH_USER_UUID'
  and requested_role in ('teacher', 'school');
```

RLS policies enforce access to application data. Role approval is intentionally
an administrative action; users cannot grant themselves elevated access.

## Development commands

```bash
npm run dev      # Start the Vite development server on port 3000
npm run lint     # Type-check the project
npm test         # Run the Vitest suite
npm run build    # Create a production build in dist/
npm run preview  # Serve the production build locally
```

## Project structure

```text
src/
  components/
    auth/          Authentication screens
    experiments/   Physics, chemistry, and biology simulations
    lab/           Experiment workflow
    student/       Student workspace
    teacher/       Teacher workspace
    school/        School workspace
  context/         Shared application state and data access
  data/            Experiment catalog and initial offline package data
  lib/             Supabase client
  utils/           Browser storage utilities
supabase/
  migrations/      Database schema, policies, and updates
public/            App manifest, service worker, and static assets
```

## Deployment

Build the production app with `npm run build` and deploy the generated `dist/`
directory to a static hosting provider. The repository includes Vercel
rewrites/security headers and a Netlify SPA fallback. Configure the two
Supabase environment variables in the hosting provider and add the production
domain to Supabase's allowed authentication URLs.

## License

No license file is currently included in this repository.
