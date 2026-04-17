# FoodOrder

FoodOrder is a full-stack collaborative food ordering app for teams.

- **Client:** Next.js 15 + React 19 + TypeScript + Tailwind CSS
- **Server:** Express + TypeScript + Prisma
- **Database:** PostgreSQL
- **Real-time:** Socket.IO notifications

## Project Structure

```text
foodOrder/
├── client/               # Next.js frontend
│   └── .env.example      # Client environment template
├── server/               # Express backend + Prisma
│   └── .env.example      # Server environment template
├── docker-compose.yml    # Optional Docker setup
└── package.json          # Root scripts for both apps
```

## Prerequisites

- Node.js 20+
- npm 10+
- PostgreSQL database (local or cloud such as Supabase)

## 1) Install dependencies

From the project root:

```bash
npm run install:all
```

## 2) Configure environment variables

Copy environment files:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Then edit them:

- `server/.env`: `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CLIENT_URL`
- `client/.env`: `BACKEND_URL` and optional `NEXT_PUBLIC_*` values

## Which `.env` file is used?

- **Server**: loads `server/.env` from `server/src/config/index.ts`.
- **Client**: Next.js reads env files inside `client/`.

> No root `.env` is required for normal project setup.

## 3) Setup database

```bash
npm run db:push
npm run db:seed
```

Or run everything in one command:

```bash
npm run setup
```

## 4) Start the project

### Development (server + client together)

```bash
npm run dev
```

- Client: `http://localhost:8000`
- Server API: `http://localhost:8001/api`

### Production build/start

```bash
npm run build
npm run start
```

## Useful Scripts

- `npm run dev` – start client + server in dev mode
- `npm run dev:server` – start backend only
- `npm run dev:client` – start frontend only
- `npm run db:push` – sync Prisma schema to DB
- `npm run db:seed` – seed initial data
- `npm run stu` – open Prisma Studio
- `npm run setup` – install deps, create env files, push schema, seed DB

## API Notes

The frontend proxies `/api/*` and `/uploads/*` to the server using Next.js rewrites.
By default this points to `http://localhost:8001`.

## Docker (optional)

You can run with Docker Compose:

```bash
docker-compose up --build
```

This starts:

- Postgres (`db`)
- Express server (`server`)
- Next.js client (`client`)

## Troubleshooting

- If login/register fails, verify DB and JWT settings in `server/.env`.
- If email verification/reset fails, configure SMTP values in `server/.env`.
- If real-time notifications fail, check socket-related `NEXT_PUBLIC_*` values in `client/.env`.
