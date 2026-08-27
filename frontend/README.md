# Lead Hunter Frontend

React/Vite frontend for the Lead Hunter dashboard.

## Stack

- React 19
- Vite 8
- TypeScript
- Ant Design
- React Router
- TanStack React Query
- Supabase browser client

## Structure

```text
frontend/src/
├── App.tsx                 # Route tree
├── main.tsx                # React entry point
├── api/                    # Typed API client wrappers
├── components/             # Shared UI components
├── config/                 # Constants, theme, Supabase client
├── contexts/               # Auth and theme providers
├── hooks/                  # Query hooks and UI hooks
├── layouts/                # Auth and app shell layouts
├── pages/                  # Dashboard, Leads, Scrape, Jobs, Settings, Admin
├── types/                  # Shared frontend types
└── utils/                  # Formatting, download, search, email helpers
```

## Environment

Copy the example file:

```bash
cp .env.example .env
```

Required values:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Use the Supabase anon/public key only. Never put the service-role key in frontend environment files.

## Commands

```bash
npm install
npm run dev
npm run build
npm run lint
npm run preview
```

`npm run build` writes the production app to `../public`, where the Express backend serves it.
