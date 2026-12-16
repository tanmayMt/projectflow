# ProjectFlow

Enterprise project and team management system for **Suro Bharati Sangeet Kala Kendra**.

The application is split into two independently runnable services:

- `frontend/` — React, Vite, TypeScript, Tailwind CSS, React Router
- `backend/` — Express API, Prisma, PostgreSQL, JWT authentication

## Architecture

```
frontend (React + Vite, port 3000)
  -> JWT login against the Express API
  -> Axios REST calls with Bearer token

backend (Express, port 4000)
  -> Prisma ORM
  -> PostgreSQL / Neon
  -> Supabase Storage in production
  -> Local private file storage for development when Supabase keys are absent
```

## Local installation

1. Install Node.js 20+.
2. Keep environment variables in these files:

- `backend/.env`
- `frontend/.env`

The backend loads `backend/.env` directly. Vite loads `frontend/.env` automatically.

3. Start a PostgreSQL database.

For local development without a system Postgres install:

```bash
cd backend
npm install
npm run db:local
```

Keep that process running. It serves PostgreSQL on port `54329`.

For production, set `DATABASE_URL` to a Neon connection string.

4. Install and migrate:

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed

cd ../frontend
npm install

cd ..
npm install
```

5. Run both apps from the project root:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API listens on [http://localhost:4000](http://localhost:4000).

## Demo accounts

`npm run db:seed` creates fictional demo accounts for administrators, project managers and team members. Sign-in passwords are not listed in the interface or this README. Change those accounts before any shared deployment.

Public registration always creates a Team Member. Users cannot assign themselves administrator privileges.

## Database migrations

```bash
cd backend
npx prisma migrate dev
npx prisma migrate deploy   # production
npx prisma db seed
```

Schema documentation: [docs/DATABASE.md](docs/DATABASE.md)

## External services

### Neon PostgreSQL

Create a Neon project, copy the connection string into `backend/.env` as `DATABASE_URL`, then run migrations.

### Supabase Storage

1. Create a private bucket named `projectflow-documents`.
2. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_BUCKET` in the backend environment.
3. Never expose the service role key to the frontend.

If Supabase keys are missing, the backend stores files in `backend/uploads` and issues short-lived signed download URLs. This local fallback is for development only and has not been treated as a tested Supabase integration.

### Deployment

This repository keeps backend and frontend separate:

- Deploy `frontend` as a static Vite build.
- Deploy `backend` to a Node host.
- Set `VITE_API_URL` on the frontend to the backend URL.
- Set `FRONTEND_URL` on the backend to the frontend origin.

## Testing

```bash
cd backend
npm run lint
npm run typecheck
npm test

cd ../frontend
npm run lint
npm run typecheck
npm run build
```

See [docs/TESTING.md](docs/TESTING.md), [docs/API.md](docs/API.md), [docs/FEATURES.md](docs/FEATURES.md) and [docs/WORKFLOWS.md](docs/WORKFLOWS.md).

## Deployment checklist

- Use strong unique values for `JWT_SECRET` and `STORAGE_SIGNING_SECRET`.
- Point `DATABASE_URL` at Neon.
- Configure Supabase Storage before using documents in production.
- Restrict CORS with `FRONTEND_URL`.
- Do not commit `.env` files.
