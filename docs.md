# FoodOrder - Project Documentation

## Overview

FoodOrder is a full-stack collaborative food ordering web application for teams. It allows admins to create ordering sessions, manage restaurant menus, and run polls, while users can browse menus, vote on restaurants, and place orders within sessions. Includes a payment tracking system (InstaPay / Cash) and global polls.

---

## Tech Stack

| Layer      | Technology                                      |
| ---------- | ----------------------------------------------- |
| Frontend   | Next.js 15.2.0, React 19, TypeScript, Tailwind CSS 3.4.17 |
| Backend    | Express.js 4.21.2, TypeScript, Node.js          |
| Database   | PostgreSQL with Prisma ORM 6.4.1                |
| Real-time  | Socket.IO 4.8.3 (client + server)               |
| Auth       | JWT (jsonwebtoken) + bcryptjs                    |
| Email      | Nodemailer (SMTP, Gmail default)                 |
| Uploads    | Multer (disk storage, 5MB limit)                 |
| DevOps     | Docker + Docker Compose                          |

---

## Project Structure

```
/order (monorepo root)
├── package.json                 # Root scripts: dev, install:all, db:push, db:seed, setup
├── docker-compose.yml           # Server + Client containers
├── .env.example                 # Environment template
│
├── /client                      # Next.js frontend
│   ├── /src
│   │   ├── /app                 # App Router pages
│   │   │   ├── /(auth)          # Auth group: login, register, verify-email, forgot-password, reset-password
│   │   │   ├── /admin           # Admin: dashboard, sessions/new, sessions/[id], menu-groups, menu-groups/[id]
│   │   │   ├── /dashboard       # User dashboard
│   │   │   ├── /sessions        # Session list + /[id] detail
│   │   │   ├── /polls           # Global polls page
│   │   │   ├── /menus           # Restaurant menus gallery
│   │   │   ├── /profile         # User profile page
│   │   │   ├── layout.tsx       # Root layout (AuthProvider, ToastProvider, Navbar)
│   │   │   ├── page.tsx         # Landing page
│   │   │   └── globals.css      # Tailwind base + custom component classes
│   │   ├── /components/layout
│   │   │   └── Navbar.tsx       # Main nav with notifications, user menu, mobile toggle
│   │   ├── /context
│   │   │   ├── AuthContext.tsx   # Auth state: user, login, register, logout, refreshUser
│   │   │   └── ToastContext.tsx  # Toast notifications: success, error, info (4s auto-dismiss)
│   │   ├── /hooks
│   │   │   └── useSocket.ts     # Socket.IO connection + notification listener
│   │   └── /lib
│   │       ├── api.ts           # ApiClient class (all API methods) + getImageUrl helper
│   │       └── utils.ts         # Utility functions
│   ├── next.config.js           # API/WebSocket rewrites, standalone output, image patterns
│   ├── tailwind.config.ts       # Brand colors (orange), custom animations, component classes
│   └── package.json
│
├── /server                      # Express backend
│   ├── /src
│   │   ├── index.ts             # HTTP + Socket.IO server entry point
│   │   ├── app.ts               # Express app: CORS, JSON, static /uploads, route mounting
│   │   ├── /config/index.ts     # Env loading: JWT, SMTP, ports, CORS origins
│   │   ├── /lib
│   │   │   ├── prisma.ts        # Prisma client singleton
│   │   │   ├── socket.ts        # Socket.IO init, user-socket mapping, emitToUser/emitToAll/getActiveSocketCount
│   │   │   └── email.ts         # Nodemailer transporter + sendEmail helper
│   │   ├── /middleware
│   │   │   ├── auth.ts          # JWT verification middleware (sets req.user)
│   │   │   └── upload.ts        # Multer config: disk storage, 5MB, image types only
│   │   └── /routes
│   │       ├── auth.ts          # POST register, login, verify-email, forgot-password, reset-password, resend-verification; GET me
│   │       ├── users.ts         # GET list, PUT profile, PUT ban/unban, DELETE user (admin)
│   │       ├── sessions.ts      # CRUD sessions, POST notify users
│   │       ├── orders.ts        # POST place order, GET orders, GET summary, POST pay, PUT payment
│   │       ├── polls.ts         # POST create poll, POST vote, PUT close poll, GET/POST/DELETE global polls
│   │       ├── settings.ts      # GET settings, PUT instapay QR (admin)
│   │       ├── menu-groups.ts   # CRUD menu groups + items + item requests
│   │       ├── notifications.ts # GET list, PUT mark read, PUT mark all read
│   │       └── restaurant-menus.ts # GET list, POST upload, DELETE
│   ├── /prisma
│   │   ├── schema.prisma        # Database schema (13 models)
│   │   └── seed.ts              # Seed script: test users + sample data
│   ├── /uploads                 # User-uploaded files (images)
│   └── package.json
```

---

## Database Schema

### Enums

| Enum            | Values                              |
| --------------- | ----------------------------------- |
| `Role`            | ADMIN, USER                         |
| `SessionStatus`   | ACTIVE, ORDERING, CLOSED            |
| `PollStatus`      | OPEN, CLOSED                        |
| `TokenType`       | EMAIL_VERIFICATION, PASSWORD_RESET  |
| `RequestStatus`   | PENDING, APPROVED, REJECTED         |
| `PaymentStatus`   | UNPAID, PENDING, PAID               |
| `PaymentMethod`   | INSTAPAY, CASH                      |

### Models & Relationships

```
User (uuid)
├── email (unique), password (hashed), name, age?, gender?, company?, photo?
├── role (ADMIN/USER), banned, isVerified
├── Has many: FoodSession, PollVote, Order, Notification, Token, RestaurantMenu, MenuGroup, MenuItemRequest

FoodSession (uuid)
├── title, description?, status (ACTIVE/ORDERING/CLOSED), deliveryFee?
├── Belongs to: User (createdBy), MenuGroup? (menuGroup)
├── Has many: Poll, Order

MenuGroup (uuid)
├── name, description?
├── Belongs to: User (createdBy)
├── Has many: MenuItem, FoodSession, MenuItemRequest

MenuItem (uuid)
├── name, description?, price?, category?, image?
├── Belongs to: MenuGroup? (group)
├── Has many: OrderItem

MenuItemRequest (uuid)
├── name, description?, price?, category?, status (PENDING/APPROVED/REJECTED)
├── Belongs to: MenuGroup, User

Poll (uuid)
├── question, status (OPEN/CLOSED)
├── Belongs to: FoodSession? (nullable for global polls)
├── Has many: PollOption, PollVote

PollOption (uuid)
├── name, image?
├── Belongs to: Poll
├── Has many: PollVote

PollVote (uuid)
├── Belongs to: Poll, PollOption, User
├── Unique: [pollId, userId] (one vote per user per poll)

Order (uuid)
├── notes?, paymentStatus (UNPAID/PENDING/PAID), paymentMethod?, paidAmount?, paymentScreenshot?, timestamps
├── Belongs to: FoodSession, User
├── Has many: OrderItem
├── Unique: [sessionId, userId] (one order per user per session)

OrderItem (uuid)
├── quantity (default 1), notes?
├── Belongs to: Order, MenuItem

Notification (uuid)
├── type, title, message, sessionId?, read (default false)
├── Belongs to: User

Token (uuid)
├── token (unique), type, expiresAt
├── Belongs to: User

RestaurantMenu (uuid)
├── name, image
├── Belongs to: User (uploadedBy)

AppSettings (singleton, id="default")
├── instapayQr?, updatedAt
```

---

## API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint                | Auth | Description                       |
| ------ | ----------------------- | ---- | --------------------------------- |
| POST   | `/register`             | No   | Register with email + password (multipart for photo) |
| POST   | `/login`                | No   | Login, returns JWT token          |
| GET    | `/me`                   | Yes  | Get current user profile          |
| POST   | `/verify-email`         | No   | Verify email with token           |
| POST   | `/resend-verification`  | No   | Resend verification email         |
| POST   | `/forgot-password`      | No   | Send password reset email         |
| POST   | `/reset-password`       | No   | Reset password with token         |

### Users (`/api/users`)

| Method | Endpoint          | Auth  | Description                |
| ------ | ----------------- | ----- | -------------------------- |
| GET    | `/`               | Admin | List all users             |
| PUT    | `/profile`        | Yes   | Update own profile (multipart) |
| PUT    | `/:id/ban`        | Admin | Ban a user                 |
| PUT    | `/:id/unban`      | Admin | Unban a user               |
| DELETE | `/:id`            | Admin | Delete a user              |

### Sessions (`/api/sessions`)

| Method | Endpoint             | Auth  | Description                   |
| ------ | -------------------- | ----- | ----------------------------- |
| GET    | `/`                  | Yes   | List all sessions             |
| GET    | `/:id`               | Yes   | Get session details           |
| POST   | `/`                  | Admin | Create session                |
| PUT    | `/:id`               | Admin | Update session                |
| DELETE | `/:id`               | Admin | Delete session                |
| POST   | `/:id/notify`        | Admin | Notify all users about session |

### Orders (`/api/sessions/:sessionId`)

| Method | Endpoint       | Auth | Description                    |
| ------ | -------------- | ---- | ------------------------------ |
| POST   | `/orders`      | Yes  | Place/update order             |
| GET    | `/orders`      | Yes  | Get all orders for session     |
| GET    | `/summary`     | Yes  | Get order summary for session  |

### Order Payments (`/api/orders`)

| Method | Endpoint            | Auth  | Description                              |
| ------ | ------------------- | ----- | ---------------------------------------- |
| POST   | `/:id/pay`          | Yes   | Submit payment (multipart, screenshot for InstaPay) |
| PUT    | `/:id/payment`      | Admin | Confirm/update payment status            |

### Polls (`/api`)

| Method | Endpoint                       | Auth  | Description                     |
| ------ | ------------------------------ | ----- | ------------------------------- |
| GET    | `/polls`                       | Yes   | List all global polls           |
| POST   | `/polls`                       | Admin | Create global poll              |
| DELETE | `/polls/:id`                   | Admin | Delete poll                     |
| POST   | `/sessions/:id/polls`          | Admin | Create session poll             |
| POST   | `/polls/:id/vote`              | Yes   | Vote on poll                    |
| PUT    | `/polls/:id/close`             | Admin | Close poll                      |

### Menu Groups (`/api/menu-groups`)

| Method | Endpoint                    | Auth  | Description                |
| ------ | --------------------------- | ----- | -------------------------- |
| GET    | `/`                         | Yes   | List all menu groups       |
| GET    | `/:id`                      | Yes   | Get menu group details     |
| POST   | `/`                         | Admin | Create menu group          |
| PUT    | `/:id`                      | Admin | Update menu group          |
| DELETE | `/:id`                      | Admin | Delete menu group          |
| POST   | `/:id/items`                | Admin | Add item to group (multipart) |
| PUT    | `/items/:id`                | Admin | Update menu item (multipart)  |
| DELETE | `/items/:id`                | Admin | Delete menu item           |
| POST   | `/:id/requests`             | Yes   | Request a new item         |
| PUT    | `/requests/:id`             | Admin | Approve/reject request     |

### Restaurant Menus (`/api/restaurant-menus`)

| Method | Endpoint  | Auth | Description                    |
| ------ | --------- | ---- | ------------------------------ |
| GET    | `/`       | Yes  | List uploaded menus            |
| POST   | `/`       | Yes  | Upload menu image (multipart)  |
| DELETE | `/:id`    | Yes  | Delete uploaded menu           |

### Restaurant Contacts (`/api/restaurant-contacts`)

| Method | Endpoint | Auth  | Description                 |
| ------ | -------- | ----- | --------------------------- |
| GET    | `/`      | Yes   | List restaurant contacts    |
| POST   | `/`      | Yes   | Add a restaurant contact    |
| PUT    | `/:id`   | Admin | Update a restaurant contact |
| DELETE | `/:id`   | Admin | Delete a restaurant contact |

### Notifications (`/api/notifications`)

| Method | Endpoint        | Auth | Description                |
| ------ | --------------- | ---- | -------------------------- |
| GET    | `/`             | Yes  | Get user notifications     |
| PUT    | `/:id/read`     | Yes  | Mark notification as read  |
| PUT    | `/read-all`     | Yes  | Mark all as read           |

### Settings (`/api/settings`)

| Method | Endpoint        | Auth  | Description                    |
| ------ | --------------- | ----- | ------------------------------ |
| GET    | `/`             | Yes   | Get app settings               |
| PUT    | `/instapay`     | Admin | Update InstaPay QR (multipart) |

### Health

| Method | Endpoint       | Auth | Description    |
| ------ | -------------- | ---- | -------------- |
| GET    | `/api/health`  | No   | Health check   |

---

## Authentication Flow

1. **Register** -> server hashes password (bcryptjs, 10 rounds), creates EMAIL_VERIFICATION token (24h), sends email
2. **Verify Email** -> token validated, user `isVerified = true`
3. **Login** -> checks: exists, not banned, verified -> returns JWT (7d default)
4. **Client** stores JWT in `localStorage`, sends as `Authorization: Bearer <token>`
5. **Auth middleware** verifies JWT on every protected request, fetches user from DB, sets `req.user`
6. **401 response** -> client clears token, redirects to `/login`
7. **Password Reset** -> generates PASSWORD_RESET token (1h), emails link, verifies and updates password

---

## Real-Time (Socket.IO)

- **Server** (`server/src/lib/socket.ts`): Authenticates via JWT in handshake, tracks user-socket mapping (`Map<userId, Set<socketId>>`), provides `emitToUser()`, `emitToAll()`, and `getActiveSocketCount()` helpers
- **Client** (`client/src/hooks/useSocket.ts`): Connects on auth, listens for `"notification"` events, plays 2-tone chime via Web Audio API
- **Events**: `notification` (server -> client when admin sends notifications)

---

## State Management

- **AuthContext** (`client/src/context/AuthContext.tsx`): Global user state, login/register/logout methods, `isAdmin` flag, token persistence in localStorage
- **ToastContext** (`client/src/context/ToastContext.tsx`): Toast notifications (success/error/info), 4-second auto-dismiss
- **No external state library** (no Redux/Zustand) - uses React Context + component-level useState

---

## Styling System

- **Framework**: Tailwind CSS with custom config
- **Brand colors**: Orange palette (#F97316 base, 50-950 scale)
- **Custom CSS classes** (in `globals.css` via `@layer`):
  - `.glass` - glassmorphism (blur + transparency)
  - `.gradient-brand` / `.gradient-brand-light` - orange gradients
  - `.card-hover` - hover elevation effect
  - `.input-base` - consistent input styling
  - `.btn-primary`, `.btn-secondary`, `.btn-ghost`, `.btn-danger` - button variants
- **Animations** (in `tailwind.config.ts`): `fade-in`, `slide-up`, `slide-down`, `scale-in`
- **Font**: Inter (Google Fonts)
- **Icons**: Lucide React

---

## Environment Variables

```env
# Required
DATABASE_URL=postgresql://user:pass@host:5432/foodorder?schema=public  # supports Supabase pooler format
DIRECT_URL=postgresql://user:pass@host:5432/foodorder?schema=public    # direct connection for migrations
JWT_SECRET=your-super-secret-jwt-key-change-this
PORT=8001
CLIENT_URL=http://localhost:3000,http://localhost:8000  # comma-separated, multiple origins supported

# Optional - Email (features fail silently without these)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=FoodOrder <noreply@foodorder.com>

# Optional
JWT_EXPIRES_IN=7d
UPLOADS_DIR=uploads
NODE_ENV=development

# Client-side
NEXT_PUBLIC_API_URL=/api
NEXT_PUBLIC_UPLOADS_URL=
BACKEND_URL=http://localhost:8001  # used by next.config.js for API rewrites
```

---

## Development Setup

```bash
# 1. Install all dependencies
npm run install:all

# 2. Copy env file and configure
cp .env.example .env
# Edit .env with your DATABASE_URL and other settings

# 3. Push schema to database
npm run db:push

# 4. Seed database with test data
npm run db:seed

# 5. Run both client and server
npm run dev

# Or run the full setup in one command:
npm run setup
```

### Individual Commands

| Command               | Description                                |
| --------------------- | ------------------------------------------ |
| `npm run dev`         | Start client (port 8000) + server (port 8001) concurrently |
| `npm run dev:server`  | Start server only (tsx watch mode)         |
| `npm run dev:client`  | Start client only (Next.js + Turbopack)    |
| `npm run db:push`     | Sync Prisma schema to database             |
| `npm run db:seed`     | Seed database with test data               |
| `npm run stu`         | Open Prisma Studio (DB GUI)                |
| `npm run setup`       | Full setup: install, env, push, seed       |

---

## Docker Deployment

```bash
docker-compose up --build
```

- **Server**: Builds from `./server`, exposes 8001, health check at `/api/health`
- **Client**: Builds from `./client`, depends on server health, exposes 8000
- **Uploads**: Persistent named volume for uploaded files

---

## Payment Flow

1. **Admin** creates a session (optionally with `deliveryFee`)
2. **Admin** uploads InstaPay QR code via `PUT /api/settings/instapay`
3. **User** places order, then submits payment via `POST /api/orders/:id/pay`:
   - `paymentMethod`: `INSTAPAY` (requires screenshot upload) or `CASH`
   - `paidAmount`: amount paid
   - Order status moves from `UNPAID` -> `PENDING`
4. **Admin** reviews and confirms via `PUT /api/orders/:id/payment` -> status becomes `PAID`

---

## Key Architecture Decisions

1. **Monorepo** with `/client` and `/server` - shared root scripts
2. **Next.js rewrites** proxy `/api/*` and `/socket.io/*` to backend (no CORS needed in dev)
3. **React Context** for state (lightweight, no external library)
4. **JWT in localStorage** with Bearer header pattern
5. **Prisma** for type-safe DB queries with PostgreSQL (supports Supabase)
6. **Disk storage** for uploads (not cloud), served as static files
7. **Socket.IO** for real-time notifications with in-memory user mapping
8. **Nodemailer SMTP** for emails (Gmail by default)
9. **One order per user per session** (unique constraint)
10. **One vote per user per poll** (unique constraint)
11. **Multi-origin CORS** via comma-separated `CLIENT_URL` env var
12. **Global + session polls** - polls can exist independently or tied to a session

---

## Common Workflows

### Adding a new API endpoint
1. Add route handler in `server/src/routes/<resource>.ts`
2. Mount route in `server/src/app.ts` if new file
3. Add client method in `client/src/lib/api.ts`
4. Use in page/component via `api.<method>()`

### Adding a new page
1. Create directory under `client/src/app/<path>/`
2. Add `page.tsx` with `"use client"` directive
3. Use `useAuth()` hook for protected pages
4. Use `api` client for data fetching

### Modifying the database
1. Edit `server/prisma/schema.prisma`
2. Run `npm run db:push` to sync
3. Update seed if needed in `server/prisma/seed.ts`
4. Prisma client auto-regenerates types

### Adding a new notification type
1. Create notification in route handler via `prisma.notification.create()`
2. Emit via `emitToUser(userId, "notification", data)` or `emitToAll()`
3. Client auto-receives via `useSocket` hook

---

## Seed Data

The seed script (`server/prisma/seed.ts`) creates test users and sample data for development. Run with `npm run db:seed`.

---

## File Upload Rules

- **Max size**: 5MB
- **Allowed types**: jpeg, jpg, png, gif, webp
- **Storage**: `server/uploads/` directory
- **Naming**: `{timestamp}-{random}.{ext}`
- **Served at**: `/uploads/<filename>` (static files)
- **Used for**: User photos, menu item images, restaurant menu images, payment screenshots, InstaPay QR code
