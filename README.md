# FoodOrder

**Team food ordering, without the endless group-chat messages.**

FoodOrder is a self-hosted, full-stack web application for offices, teams and organizations to coordinate group meals. Create a food ordering session, let colleagues choose their meals, consolidate the order for the restaurant, split delivery fees and track who has paid.

![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-black?logo=socketdotio)
![License](https://img.shields.io/badge/License-PolyForm%20NC%20%7C%20Internal%20Use-orange)

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Docker deployment](#docker-deployment)
- [Project structure](#project-structure)
- [REST API](#rest-api)
- [Production checklist](#production-checklist)
- [License](#license)

## Features

### Ordering and payments

- **Ordering sessions:** admins create, edit, open and close sessions, and associate them with reusable restaurant menus. Closed sessions can be deleted by admins.
- **Individual orders:** select menu items, quantities and special instructions. Each user has one editable order per session; users can view and delete their own orders, while admins can manage all orders.
- **Consolidated reports:** admin dashboard with participation, pending users, item quantities, individual orders and total food cost.
- **Delivery fees:** admins specify the session delivery charge; the interface calculates an equal share per order, rounded up to a whole EGP, and notifies users when the fee changes.
- **Payment tracking:** cash, InstaPay QR code, payment-proof image uploads, submitted payment amount and unpaid/pending/paid status.
- **Manual confirmation:** admins review payment proof, record cash payments and adjust payment status. FoodOrder does not automatically process or verify bank transfers.

### Menus, restaurant choices and contacts

- Reusable menu groups with categorized items, descriptions, prices and photos.
- Users can suggest new menu items; admins review and approve or reject requests.
- Restaurant menu gallery with image uploads and admin removal.
- Shared restaurant contact directory with restaurant names, phone numbers, optional addresses and notes; admins can edit and delete entries.
- Global polls with multiple restaurant or other options, one vote per user, results, and admin controls to close or delete polls.

### Accounts, dashboard and notifications

- Email/password registration, email verification, JWT authentication and password recovery by email.
- Profile editing, profile photos and account information.
- Admin and regular-user roles; admins can manage roles, ban/unban and delete users.
- User dashboard with ordering sessions, poll results, menus and payment progress.
- Persisted in-app notifications, unread counts and individual or bulk mark-as-read controls.
- Real-time notifications over authenticated Socket.IO connections, including browser notification chimes.
- Admin broadcast messages, ordering reminders and delivery-fee or payment updates.
- Optional Firebase Cloud Messaging (FCM) backend integration for registered mobile device tokens; the Flutter mobile client is not included in this repository.
- Responsive web interface in English and Arabic, including right-to-left layout and persistent language preference.

## How it works

1. An administrator creates a menu group and adds food items, or initiates a poll to choose a restaurant.
2. The administrator creates an ordering session and links the menu.
3. Team members sign in, select their meals, quantities and notes, and submit or update their orders.
4. The administrator reviews the consolidated quantities and places the group order with the restaurant externally.
5. The administrator adds the delivery fee; the members see their individual share and total.
6. Members submit an InstaPay payment screenshot or request cash payment. The administrator verifies payments manually.
7. The administrator closes the session after ordering is finished.

## Technology stack

| Layer | Technology |
| --- | --- |
| Web | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 3 |
| API | Node.js, Express 4, TypeScript |
| Database | PostgreSQL, Prisma ORM 6 |
| Authentication | JWT, bcryptjs |
| Real-time | Socket.IO 4 |
| Email | Nodemailer / SMTP |
| Mobile push (optional) | Firebase Admin SDK / FCM |
| Image uploads | Multer, local filesystem (5 MB per image) |
| Deployment | Docker, Docker Compose |

```mermaid
flowchart LR
    A[Web browser] --> B[Next.js client]
    B -->|REST API and images| C[Express API]
    A <-->|Socket.IO| C
    C --> D[(PostgreSQL / Prisma)]
    C --> E[Local image uploads]
    C --> F[SMTP]
    C --> G[Firebase Cloud Messaging]
```

## Getting started

### Prerequisites

- Node.js 22 and npm (the existing Dockerfiles use Node.js 20).
- Git.
- PostgreSQL 16, or an accessible PostgreSQL instance.
- SMTP credentials for registration verification and password recovery.
- Docker is optional for local development and required for the Docker instructions.

### 1. Clone and install

```bash
git clone https://github.com/alihgad/foodOrder.git
cd foodOrder
npm ci
npm --prefix server ci
npm --prefix client ci
```

### 2. Prepare a fresh PostgreSQL database

Use an existing **empty** database, or create a local one with Docker:

```bash
docker run --name foodorder-dev-db \
  -e POSTGRES_USER=foodorder \
  -e POSTGRES_PASSWORD=local_dev_only_change_me \
  -e POSTGRES_DB=foodorder \
  -p 127.0.0.1:5432:5432 \
  -v foodorder-dev-data:/var/lib/postgresql/data \
  -d postgres:16-alpine
```

Wait until the database is ready (`docker exec foodorder-dev-db pg_isready -U foodorder -d foodorder`). If port 5432 is already occupied, use another host port and update the database URL below. The credentials above are illustrative, local-development values only. Do not reuse PostgreSQL data directories checked into Git.

### 3. Configure the backend

Create `server/.env` using [server/.env.example](server/.env.example) as a reference. Replace all sample credentials and URLs with your own values. A minimal local configuration:

```dotenv
NODE_ENV=development
PORT=8001
CLIENT_URL=http://localhost:3000
DATABASE_URL=postgresql://foodorder:local_dev_only_change_me@localhost:5432/foodorder?schema=public
DIRECT_URL=postgresql://foodorder:local_dev_only_change_me@localhost:5432/foodorder?schema=public
JWT_SECRET=replace_with_a_long_random_secret
JWT_EXPIRES_IN=7d
UPLOADS_DIR=uploads
```

Generate a random secret, e.g. `openssl rand -hex 32`. With hosted PostgreSQL connection pooling, use the pooled URL for `DATABASE_URL` and the direct URL for `DIRECT_URL`. For self-hosted PostgreSQL without pooling, both may be identical.

Add SMTP settings from the environment table to enable email verification and password resets. Firebase settings are optional.

### 4. Initialize the schema and your first account

From the repository root:

```bash
cd server
npx prisma generate
npx prisma migrate deploy
cd ..
```

For a disposable local demo database only, optionally populate sample users, menus, a poll and an ordering session:

```bash
npm run db:seed
```

The seed script prints the demo login credentials to your terminal. Do not seed production databases: the script creates predictable passwords. For a real installation, register your own account, verify its email, and have a trusted database administrator set its `role` to `ADMIN` in the `User` table. The local Prisma Studio command is `npm run stu`; keep access to it private.

### 5. Start the application

```bash
npm run dev
```

| Service | Default local URL |
| --- | --- |
| Web app | http://localhost:3000 |
| REST API | http://localhost:8001/api |
| Health endpoint | http://localhost:8001/api/health |

Next.js proxies API and upload requests to the backend at `http://localhost:8001` by default. The browser also connects to Socket.IO on port 8001. If you change the backend port or host, configure the client accordingly.

```bash
curl http://localhost:8001/api/health
# Expected: {"status":"ok"}
```

### Useful commands

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development web and API servers together |
| `npm run dev:server` / `npm run dev:client` | Start one development service |
| `npm run install:all` | Install dependencies across the three packages |
| `npm run db:push` | Sync the schema directly for disposable development databases |
| `npm run db:seed` | Seed demo data |
| `npm run stu` | Open Prisma Studio |
| `npm run build` | Generate the Prisma client and build the API and web app |
| `npm run start` | Launch both built applications |
| `npm run build:server` / `npm run build:client` | Build one application |
| `npm run start:server` / `npm run start:client` | Run one built application |

Prefer migrations over schema push for existing or production databases. Do not use the root `setup` shortcut without reviewing its environment path and seed behavior.

## Environment variables

### Server (`server/.env`)

| Variable | Function |
| --- | --- |
| `DATABASE_URL` | PostgreSQL runtime connection |
| `DIRECT_URL` | Direct PostgreSQL connection for Prisma operations |
| `PORT` | HTTP and Socket.IO port (default 8001) |
| `NODE_ENV` | Development or production |
| `CLIENT_URL` | Client origin(s), comma-separated; first origin is used in email links |
| `JWT_SECRET` | Unique signing secret; required in production |
| `JWT_EXPIRES_IN` | Token lifetime (default 7d) |
| `UPLOADS_DIR` | Local upload directory (keep default `uploads` unless serving paths are also configured) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | SMTP server, port and TLS mode |
| `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | SMTP credentials and sender address |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Optional FCM service-account settings; private key stays server-side |

### Client (`client/.env.local`)

The local defaults work when the backend is on port 8001. Use these variables if deploying separately or changing ports.

| Variable | Function |
| --- | --- |
| `BACKEND_URL` | Backend target for Next.js rewrites (default http://localhost:8001) |
| `NEXT_PUBLIC_API_URL` | Browser API base URL (default /api) |
| `NEXT_PUBLIC_UPLOADS_URL` | Browser-accessible base URL for uploads |
| `NEXT_PUBLIC_SOCKET_URL` | Browser-accessible Socket.IO origin |
| `NEXT_PUBLIC_SERVER_PORT` | Direct browser Socket.IO fallback port (default 8001) |

Variables prefixed with `NEXT_PUBLIC_` must never contain secrets and are embedded at build time. Rebuild the web app if changing them for production.

## Docker deployment

The repository contains separate [server](server/Dockerfile) and [client](client/Dockerfile) Dockerfiles. The original [docker-compose.yml](docker-compose.yml) uses a checked-in database directory and a shared port variable, so use a fresh database volume and separate port bindings instead.

For an isolated local Docker deployment, save the following as `compose.local.yml` in the repository root and create `server/.env` as above. Create a private root `.env` with a strong, URL-safe `POSTGRES_PASSWORD` (for example, a random hexadecimal string). Replace `CLIENT_URL` for other deployment hosts.

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: foodorder
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
      POSTGRES_DB: foodorder
    volumes:
      - fresh-db:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U foodorder -d foodorder"]
      interval: 5s
      timeout: 5s
      retries: 12

  server:
    build:
      context: .
      dockerfile: server/Dockerfile
    env_file: ./server/.env
    environment:
      NODE_ENV: production
      PORT: 8001
      CLIENT_URL: http://localhost:8000
      DATABASE_URL: postgresql://foodorder:${POSTGRES_PASSWORD}@db:5432/foodorder?schema=public
      DIRECT_URL: postgresql://foodorder:${POSTGRES_PASSWORD}@db:5432/foodorder?schema=public
      SEED_DB: "false"
      PRISMA_DB_PUSH_ACCEPT_DATA_LOSS: "false"
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "127.0.0.1:8001:8001"
    volumes:
      - fresh-uploads:/app/uploads
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:8001/api/health"]
      interval: 10s
      timeout: 5s
      retries: 12

  client:
    build:
      context: ./client
      args:
        BACKEND_URL: http://server:8001
    environment:
      PORT: 8000
      HOSTNAME: 0.0.0.0
    depends_on:
      server:
        condition: service_healthy
    ports:
      - "127.0.0.1:8000:8000"

volumes:
  fresh-db:
  fresh-uploads:
```

```bash
docker compose -f compose.local.yml up --build -d
docker compose -f compose.local.yml ps
docker compose -f compose.local.yml logs -f server
```

Open http://localhost:8000. The server entrypoint runs Prisma migrations on startup, with seeding disabled. Use `docker compose -f compose.local.yml down` to stop the stack without deleting the named volumes.

The Docker example is intended for a local installation. For network access, configure an HTTPS reverse proxy and a browser-accessible Socket.IO origin; review upload permissions, database backups, secrets and the production checklist before exposing it.

## Project structure

```text
foodOrder/
├── client/                     # Next.js frontend
│   ├── src/app/                # Auth, dashboards, sessions, polls, menus, contacts
│   ├── src/components/         # Navigation and shared components
│   ├── src/context/            # Auth, language and toast providers
│   ├── src/hooks/              # Socket.IO client
│   └── src/lib/                # API client, translations, types
├── server/                     # Express backend
│   ├── src/config/             # Environment configuration
│   ├── src/routes/             # REST endpoints
│   ├── src/middleware/         # Auth, roles and uploads
│   ├── src/lib/                # Prisma, Socket.IO, SMTP and FCM
│   ├── prisma/                 # Database schema, migrations and demo seed
│   └── uploads/                # Runtime-generated images (do not commit)
├── docker-compose.yml
├── docs.md                     # Additional implementation notes
├── LICENSE
└── licenses/
```

## REST API

The base path is `/api`. Authenticated requests use `Authorization: Bearer <jwt>`. Requests are generally JSON; profile photos, menu images, payment proof and QR uploads use multipart form data.

| Resource | Endpoints and responsibilities |
| --- | --- |
| Authentication | `/auth/register`, `/auth/login`, `/auth/me`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/forgot-password`, `/auth/reset-password` |
| Users | `/users`, `/users/profile`, role and account administration |
| Sessions | `/sessions`, `/sessions/:id`, `/sessions/:id/notify` |
| Orders | `/sessions/:id/orders`, `/sessions/:id/summary`, `/orders/:id` |
| Payments | `/orders/:id/pay`, `/orders/:id/payment` |
| Polls | `/polls`, `/polls/:id/vote`, `/polls/:id/close` |
| Menu groups | `/menu-groups`, group items and item requests |
| Restaurant directory | `/restaurant-menus`, `/restaurant-contacts` |
| Notifications | `/notifications`, read and broadcast operations |
| Settings | `/settings`, `/settings/instapay` |
| Device tokens | `/devices/register`, `/devices/unregister` |
| Health | `GET /health` (no authentication) |

See the [server route implementations](server/src/routes) for authoritative methods, request bodies and access controls, and [docs.md](docs.md) for additional architectural notes.

## Production checklist

- Use a new database and securely generated credentials; never deploy demo accounts or use sample passwords.
- Keep all environment files, private keys, raw database files and real user uploads outside version control. Review repository history before public deployment.
- Restrict database network access and back up your database and uploaded files.
- Use HTTPS, set the public client URL, configure reverse proxy WebSocket support and review HTTP and Socket.IO CORS policies.
- Review upload privacy and authorization before storing payment screenshots or sensitive information: the current server exposes the uploads directory through static URLs.
- Configure SMTP and optionally Firebase using your own credentials; never expose service-account keys in the frontend.
- Restrict access to trusted users and administrators; this is a shared team installation, not a tenant-isolated marketplace.
- Apply security updates and run an end-to-end smoke test (registration, login, ordering, payments and notifications) before putting a real organization on the system.

## Contributing

Bug reports and improvements are welcome. Open an issue to describe the change, create a feature branch, and submit a focused pull request with reproduction or verification steps. Do not include secrets, personal data, real database files or payment images.

## License

Copyright © 2026 Ali Hassan.

FoodOrder's original project code is available, at your choice, under either:

- [PolyForm Noncommercial 1.0.0](licenses/PolyForm-Noncommercial-1.0.0.md): personal, educational and other permitted noncommercial uses, including modification and redistribution under its terms.
- [PolyForm Internal Use 1.0.0](licenses/PolyForm-Internal-Use-1.0.0.md): use and modification for internal business operations, without redistribution under that license.

Companies may install and operate FoodOrder for their own internal needs. Reselling FoodOrder to customers, providing it as a hosted commercial service to third parties, or other uses not permitted by either license require separate permission from the copyright holder.

This is a **source-available** project, not an OSI-approved open-source license. Third-party dependencies and assets retain their respective licenses. See [LICENSE](LICENSE) for the licensing notice and governing terms. Previous valid license grants are unaffected.

For commercial licensing inquiries, contact [Ali Hassan on GitHub](https://github.com/alihgad).
