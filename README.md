# Northstar Workspace & Access Portal (Option B)

A Next.js + PostgreSQL workspace app with reliable login, instant demo access,
projects, tasks, and session diagnostics.

## Demo login (already built in)
- Email: demo@northstar.app
- Password: Demo1234!
- Or click "Continue with Demo Access" on the login page.
  (The demo account and its sample projects/tasks are created automatically on
  first use, so no manual seeding is required.)

---

# Beginner deployment guide (one recommended path)

What you will use (all three have free plans):
- GitHub        -> stores your code
- Neon          -> stores your data (PostgreSQL database)
- Vercel        -> puts the app on the internet

You do NOT need to install anything on your computer.

## Step 1 - Download the code
While this app preview is open, go to:
  /option-b-source.zip
(e.g. https://YOUR-PREVIEW-LINK/option-b-source.zip)

Download it and unzip (extract) it. You will get a folder named "option-b-source"
containing files like package.json, src/, public/, etc.

## Step 2 - Put the code on GitHub
1. Go to github.com and create a free account (use "Continue with Google" if
   you prefer).
2. Click the "+" in the top right -> "New repository".
3. Repository name: northstar-workspace
4. Keep it Public. Click "Create repository".
5. On the next screen click "uploading an existing file".
6. Open the folder you extracted in Step 1. Select EVERYTHING inside it
   (Ctrl/Cmd + A) and drag it into the GitHub upload box.
   Do not add any extra files.
7. Click "Commit changes".

## Step 3 - Create the database (Neon)
1. Go to neon.tech and sign up / log in (GitHub login is easiest).
2. Click "Create project". Name: northstar. Region: pick the one closest to you.
   Click "Create project".
3. On the project dashboard, find "Connection string" (or "Connect").
   Choose the POOLED connection and copy it.
   It looks like:
   postgresql://user:password@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   Keep this string safe - you will paste it in Step 4.

## Step 4 - Create the database tables
1. In Neon, click "SQL Editor" in the left menu.
2. Copy ALL the SQL below, paste it into the editor, and click "Run".
3. You should see "Query executed successfully" (5 tables created).

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text NOT NULL,
  workspace_name text NOT NULL DEFAULT 'My Workspace',
  job_title text NOT NULL DEFAULT 'Workspace Member',
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  auth_method text NOT NULL DEFAULT 'password',
  user_agent text NOT NULL DEFAULT 'Unknown browser',
  ip_address text NOT NULL DEFAULT 'Unknown',
  last_active_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions(user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  accent_color text NOT NULL DEFAULT 'emerald',
  due_date text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS projects_user_id_idx ON projects(user_id);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES projects(id) ON DELETE SET NULL,
  title text NOT NULL,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'todo',
  priority text NOT NULL DEFAULT 'medium',
  due_date text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tasks_user_id_idx ON tasks(user_id);
CREATE INDEX IF NOT EXISTS tasks_project_id_idx ON tasks(project_id);

CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action text NOT NULL,
  summary text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_logs_user_id_idx ON activity_logs(user_id);
```

## Step 5 - Deploy on Vercel
1. Go to vercel.com and sign up / log in with GitHub.
2. Click "Add New..." -> "Project".
3. Find northstar-workspace and click "Import".
4. Leave Framework Preset as "Next.js" and Build Command as "npm run build".
5. Open "Environment Variables" and add:
   - Name:  DATABASE_URL
   - Value: paste the connection string you copied in Step 3
6. Click "Deploy" and wait 1-3 minutes.
7. When it finishes you get a link like:
   https://northstar-workspace.vercel.app

## Step 6 - Test it
1. Open https://YOUR-LINK/api/health  -> should show {"ok":true}
2. Open https://YOUR-LINK/login
3. Click "Continue with Demo Access" -> you should land on the dashboard and
   STAY signed in after refreshing.
4. Sign out, then create a new account and sign in again.
5. Open https://YOUR-LINK/api/auth/diagnostics -> check that:
   - "dbOk": true
   - "protocol": "https"
   - "secure": true
   - "sameSite": "none"
   - "partitioned": true

## Common beginner problems
- "relation users does not exist": the tables were not created. Repeat Step 4.
- Database connection error / app crashes:
  - DATABASE_URL must be the exact string from Neon (no quotes, no spaces).
  - It must end with ?sslmode=require
  - Make sure the variable name is exactly DATABASE_URL in Vercel.
- Login bounces back to the login page:
  - Open /api/auth/diagnostics and confirm "secure": true and "sameSite": "none".
  - Make sure you are not opening the app inside another website's iframe; use
    the direct Vercel link in a normal tab.
- Login works on your computer but not on the live site:
  - You used http:// instead of https:// . Always use the https link Vercel gave you.
- Demo account shows other people's edits: it is a shared demo account by design.
  For private data, create your own account.

## Making changes later
1. Edit the files on GitHub (or ask for changes here).
2. Vercel detects the change and rebuilds automatically in about a minute.
