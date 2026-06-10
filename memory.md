# Project Memory - FoodOrder

Updated: 2026-03-27

## Project Snapshot

- Monorepo with:
  - `server/` = Express + Prisma + PostgreSQL + Socket.IO
  - `client/` = Next.js app
- Main working directory: `c:\Users\Ali\OneDrive\Desktop\order`

## What Was Fixed Recently

- Auth/email flow:
  - verification and reset-password now use Prisma transactions
  - auth endpoints now use rate limiting via `express-rate-limit`
  - login response now matches the safer `/auth/me` shape
- API/server:
  - `express.json({ limit: "1mb" })` added
  - Prisma schema updated with missing indexes and several `onDelete: Cascade` relations
  - Prisma schema was pushed to the configured database successfully
- Client:
  - session/register preview cleanup improved
  - shared client API types added in `client/src/lib/types.ts`
  - notification sound now reuses a shared `AudioContext`

## Verified Commands

- `server/npm.cmd run build` passed
- `client/npm.cmd run build` passed
- `server/npx.cmd prisma generate` passed
- `server/npx.cmd prisma db push` passed

## Current Open Bugs

These are also tracked in `bugs.md`.

1. `#31` Socket auth does not reload the user from DB or re-check `banned` / `isVerified`
   - File: `server/src/lib/socket.ts`
2. `#32` Orders accept `menuItemId`s that do not belong to the session menu
   - File: `server/src/routes/orders.ts`
3. `#33` Re-approving a menu item request creates duplicate menu items
   - File: `server/src/routes/menu-groups.ts`
4. `#34` Deleting menu items/groups leaves uploaded item images on disk
   - File: `server/src/routes/menu-groups.ts`
5. `#35` Menu upload page leaks preview blob URLs
   - File: `client/src/app/menus/page.tsx`

## Recommended Next Order

1. Fix `#31` in socket auth first
2. Fix `#32` order item validation
3. Fix `#33` duplicate request approval behavior
4. Fix `#34` file cleanup for deleted menu items/groups
5. Fix `#35` blob URL cleanup on menus upload page

## Helpful Files

- `bugs.md` = current open bug list
- `memory.md` = quick resume context
- `server/src/routes/auth.ts` = recent auth/rate-limit work
- `server/src/lib/socket.ts` = next security fix target
- `server/src/routes/orders.ts` = next integrity fix target
- `server/src/routes/menu-groups.ts` = next duplicate/file-cleanup fixes
