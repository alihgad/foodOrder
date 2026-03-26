# FoodOrder - Bugs & Issues Report

Generated: 2026-03-26

---

## Critical Severity

### 1. XSS Vulnerability in Email Templates

**File:** `server/src/lib/email.ts` (lines ~72, ~115)
**Description:** User-supplied `name` is interpolated directly into HTML email templates without escaping. An attacker could register with a name like `<script>alert('xss')</script>` and inject HTML/JS into emails.
**Fix:** HTML-escape all user-provided values before interpolating into HTML. Create a helper:

```ts
function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
```

Use it: `${escapeHtml(name)}` in all email templates.

---

### 2. Notification Authorization Bypass -- Any User Can Mark Any Notification as Read

**File:** `server/src/routes/notifications.ts` (lines ~24-35)
**Description:** The `PUT /:id/read` endpoint updates a notification by ID without verifying the notification belongs to `req.user.id`. Any authenticated user can mark another user's notification as read by guessing IDs.
**Fix:** Add ownership check to the `where` clause:

```ts
await prisma.notification.update({
  where: { id, userId: req.user!.id },
  data: { read: true },
});
```

---

### 3. Seed File Logs Wrong Admin Email

**File:** `server/prisma/seed.ts` (line ~124)
**Description:** The seed creates admin with email `alihgad2@gmail.com` but logs `ali@foodorder.com` as the admin login. Anyone following the seed output to log in will fail.
**Fix:** Change the console.log to match the actual seeded email `alihgad2@gmail.com`, or change the seed email to match the log.

---

### 4. User Deletion Misses Token and MenuItemRequest Cleanup

**File:** `server/src/routes/users.ts` (lines ~75-81)
**Description:** The delete user `$transaction` deletes notifications, poll votes, order items, and orders but does NOT delete `Token` records or `MenuItemRequest` records. This causes a **foreign key constraint error** and the delete will fail if any tokens or menu item requests exist for that user.
**Fix:** Add these to the transaction array (before the user delete):

```ts
prisma.token.deleteMany({ where: { userId: id } }),
prisma.menuItemRequest.deleteMany({ where: { userId: id } }),
```

---

### 5. Session Deletion Leaves Orphaned Notifications

**File:** `server/src/routes/sessions.ts` (lines ~152-160)
**Description:** Deleting a session does not clean up `Notification` records that reference that `sessionId`. Since `Notification.sessionId` is a plain String field (not a foreign key with cascade), these notifications will have broken session links when clicked in the UI.
**Fix:** Delete related notifications before deleting the session:

```ts
await prisma.notification.deleteMany({ where: { sessionId: id } });
await prisma.foodSession.delete({ where: { id } });
```

---

## High Severity

### 6. No Password Length Validation on Registration

**File:** `server/src/routes/auth.ts` (lines ~14-19)
**Description:** Registration only checks that email, password, and name are present, but does NOT enforce minimum length. The reset-password endpoint enforces 6 characters, but registration does not. A user can register with a 1-character password.
**Fix:** Add validation:

```ts
if (!password || password.length < 6) {
  return res.status(400).json({ error: "Password must be at least 6 characters" });
}
```

---

### 7. Order Summary Counts ALL Users Instead of Relevant Users

**File:** `server/src/routes/orders.ts` (line ~122)
**Description:** `const totalUsers = await prisma.user.count();` counts EVERY user in the system (including banned, unverified, admins). The `pendingUsers` calculation is therefore misleading.
**Fix:** Count only active, verified, non-banned, non-admin users:

```ts
const totalUsers = await prisma.user.count({
  where: { banned: false, isVerified: true, role: "USER" },
});
```

---

### 8. Poll Vote Accepts optionId From a Different Poll

**File:** `server/src/routes/polls.ts` (lines ~65-97)
**Description:** The vote endpoint accepts any `optionId` without verifying it belongs to the poll being voted on. A user could vote on poll A but submit an optionId from poll B.
**Fix:** Validate ownership before upserting:

```ts
const option = await prisma.pollOption.findFirst({
  where: { id: optionId, pollId: poll.id },
});
if (!option) return res.status(400).json({ error: "Invalid option for this poll" });
```

---

### 9. Missing Admin Check on Restaurant Menu Upload

**File:** `server/src/routes/restaurant-menus.ts` (lines ~27-64)
**Description:** The POST endpoint uses `authenticate` but NOT `requireAdmin`. Any authenticated user can upload restaurant menu images. The DELETE endpoint does check admin. This is inconsistent.
**Fix:** Add `requireAdmin` middleware to the POST route if uploads should be admin-only. If intentional for all users, document it.

---

### 10. `parseInt` Can Store NaN for Age Field

**File:** `server/src/routes/users.ts` (line ~100)
**Description:** `if (age) data.age = parseInt(age);` -- if `age` is a non-numeric string like `"abc"`, `parseInt` returns `NaN` which will cause a database error.
**Fix:**

```ts
if (age) {
  const parsedAge = parseInt(age);
  if (!isNaN(parsedAge)) data.age = parsedAge;
}
```

---

### 11. Orphaned Uploaded Files Never Cleaned Up

**Files:** `server/src/routes/auth.ts`, `users.ts`, `orders.ts`, `settings.ts`, `menu-groups.ts`
**Description:** When a user updates their profile photo, payment screenshot, menu item image, or instapay QR code, the OLD file on disk is never deleted. Only `restaurant-menus.ts` handles file cleanup. Over time this wastes disk space.
**Fix:** Before updating, read the old record. If the file path changed, delete the old file:

```ts
import fs from "fs";
import path from "path";

// Before update:
const old = await prisma.user.findUnique({ where: { id }, select: { photo: true } });
// After update, if photo changed:
if (old?.photo && old.photo !== updatedUser.photo) {
  fs.unlink(path.join(config.uploadsDir, path.basename(old.photo)), () => {});
}
```

---

### 12. Memory Leak -- `URL.createObjectURL` Never Revoked

**Files:** `client/src/app/(auth)/register/page.tsx` (line ~32), `client/src/app/sessions/[id]/page.tsx` (line ~624)
**Description:** `URL.createObjectURL(file)` creates blob URLs that persist until `revokeObjectURL` is called. These are never revoked, causing memory leaks each time a photo is selected.
**Fix:**

```ts
// Store previous URL and revoke it
if (previousPreviewUrl) URL.revokeObjectURL(previousPreviewUrl);
const newUrl = URL.createObjectURL(file);
setPhotoPreview(newUrl);
```

---

### 13. Delivery Fee Calculation -- Full Fee Charged Per User

**File:** `client/src/app/sessions/[id]/page.tsx` (lines ~168, ~189)
**Description:** Each user's total adds the full `session.deliveryFee`. If the delivery fee should be split among all users who ordered, each user is overpaying. If per-user is intentional, it should be labeled clearly.
**Fix:** If splitting: `deliveryFee / numberOfOrders`. If per-user: add a label like "Delivery fee (per person)".

---

## Medium Severity

### 14. Banned Users Can Still Access App With Valid JWT

**File:** `server/src/middleware/auth.ts`
**Description:** The `authenticate` middleware checks if the user exists but does NOT check `user.banned` or `user.isVerified`. A banned user with a still-valid JWT (7 days) can continue accessing all authenticated endpoints.
**Fix:** Add checks in auth middleware:

```ts
if (user.banned) return res.status(403).json({ error: "Account is banned" });
if (!user.isVerified) return res.status(403).json({ error: "Email not verified" });
```

---

### 15. Login Page Links to Non-Existent `/forgot-password` Route

**File:** `client/src/app/(auth)/login/page.tsx` (line ~113)
**Description:** The "Forgot password?" link points to `/forgot-password`, but the actual page is at `/(auth)/reset-password`. Users clicking this link will get a 404.
**Fix:** Change the link href to `/reset-password`, or create a `/forgot-password` page.

---

### 16. Session Status Not Validated Against Enum

**File:** `server/src/routes/sessions.ts` (line ~105)
**Description:** `if (status) data.status = status;` accepts any string for status without validating against the `SessionStatus` enum (ACTIVE, ORDERING, CLOSED). Invalid values cause a Prisma database error.
**Fix:**

```ts
const validStatuses = ["ACTIVE", "ORDERING", "CLOSED"];
if (status && !validStatuses.includes(status)) {
  return res.status(400).json({ error: "Invalid status" });
}
```

---

### 17. Uploads Directory May Not Exist

**File:** `server/src/middleware/upload.ts` (line ~7)
**Description:** Multer destination is set to `config.uploadsDir` but nothing ensures this directory exists. If it doesn't, ALL file uploads will fail with `ENOENT`.
**Fix:** Add at server startup or in upload config:

```ts
import fs from "fs";
fs.mkdirSync(config.uploadsDir, { recursive: true });
```

---

### 18. Dropdown Menus Don't Close on Outside Click

**Files:** `client/src/components/layout/Navbar.tsx`, `client/src/app/admin/page.tsx`
**Description:** Notification dropdown, user menu, and action menus toggle by state but have no click-outside handler. They only close when clicking the toggle button again.
**Fix:** Add a `useEffect` click-outside listener:

```ts
useEffect(() => {
  const handler = (e: MouseEvent) => {
    if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
  };
  document.addEventListener("mousedown", handler);
  return () => document.removeEventListener("mousedown", handler);
}, []);
```

---

### 19. Missing `useEffect` Dependencies (React Warnings)

**Files:**
- `client/src/app/sessions/[id]/page.tsx` (line ~96)
- `client/src/app/polls/page.tsx` (line ~48)
- `client/src/app/admin/sessions/[id]/page.tsx` (line ~169)
- `client/src/app/admin/page.tsx` (line ~73)

**Description:** Several `useEffect` hooks call functions or reference variables without including them in the dependency array. Causes React warnings and potential stale closure bugs.
**Fix:** Wrap fetch functions in `useCallback` and add to dependency arrays, or move the function inside `useEffect`.

---

### 20. File Delete Uses Wrong Path on Windows

**File:** `server/src/routes/restaurant-menus.ts` (line ~81)
**Description:** `path.join(__dirname, "../..", menu.image)` -- `menu.image` is stored as `/uploads/filename.ext` (with leading slash). On Windows, `path.join` with a leading-slash segment can produce an incorrect absolute path, silently failing to delete.
**Fix:**

```ts
const filePath = path.join(__dirname, "../..", menu.image.replace(/^\//, ""));
```

---

### 21. Session Detail Page Allows Ordering on ACTIVE Status

**File:** `client/src/app/sessions/[id]/page.tsx` (lines ~320, ~524)
**Description:** The UI only hides ordering when `status === "CLOSED"`. Users can order when status is `ACTIVE` (pre-ordering phase). The server also only blocks `CLOSED`. If `ACTIVE` means "not yet open for orders", this is a bug.
**Fix:** Also block ordering when `status === "ACTIVE"` if that is the intended workflow. Show ordering UI only when `status === "ORDERING"`.

---

### 22. CORS Hardcoded Localhost Redundancy

**Files:** `server/src/app.ts` (line ~22), `server/src/lib/socket.ts` (line ~41)
**Description:** Both CORS configs check `config.isAllowedOrigin(origin) || origin === "http://localhost:3000"`. The hardcoded check is redundant since `isAllowedOrigin` already handles it.
**Fix:** Remove `|| origin === "http://localhost:3000"` from both files.

---

## Low Severity

### 23. No Rate Limiting on Auth Endpoints

**File:** `server/src/routes/auth.ts`
**Description:** Login, registration, forgot-password, and resend-verification have no rate limiting. Vulnerable to brute-force attacks and email spam.
**Fix:** Add `express-rate-limit`:

```ts
import rateLimit from "express-rate-limit";
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });
router.post("/login", authLimiter, ...);
```

---

### 24. `any` Type Used Everywhere in Client Code

**Files:** All client files
**Description:** Almost every API response, state variable, and callback is typed as `any`, eliminating TypeScript's safety.
**Fix:** Define interfaces for API responses and use them throughout. Start with the most-used types (User, Session, Order, Poll).

---

### 25. Missing Database Indexes on Foreign Keys

**File:** `server/prisma/schema.prisma`
**Description:** Frequently queried foreign key columns lack explicit indexes: `Notification.userId`, `Notification.sessionId`, `Order.sessionId`, `Order.userId`, `Token.userId`, `MenuItemRequest.groupId`, `MenuItemRequest.userId`.
**Fix:** Add `@@index` directives:

```prisma
model Notification {
  // ...
  @@index([userId])
  @@index([sessionId])
}
```

---

### 26. AudioContext Created Repeatedly on Every Notification

**File:** `client/src/hooks/useSocket.ts` (lines ~61-93)
**Description:** `playNotificationSound()` creates and closes a new `AudioContext` every time. This is wasteful and some browsers block AudioContext without a prior user gesture.
**Fix:** Create a single AudioContext on first user interaction, store it in a ref, and reuse.

---

### 27. Login Response Includes Unnecessary Fields

**File:** `server/src/routes/auth.ts` (lines ~105-106)
**Description:** Login strips the password but sends all other fields including `isVerified`, `updatedAt`, etc. The `/auth/me` endpoint is more restrictive with its `select`. Inconsistent response shapes.
**Fix:** Use the same `select` clause as `/auth/me` for login response.

---

### 28. Cascade Delete Missing on Several Relations

**File:** `server/prisma/schema.prisma`
**Description:** `PollVote.user`, `Order.user`, `Notification.user`, `FoodSession.createdBy` lack `onDelete: Cascade`. If a user is deleted directly (not through the custom handler), these cause FK constraint errors.
**Fix:** Either add `onDelete: Cascade` to these relations, or ensure the custom delete handler in `users.ts` covers ALL related records (see bug #4).

---

### 29. No `express.json()` Body Size Limit Set

**File:** `server/src/app.ts` (line ~30)
**Description:** `express.json()` without a `limit` option uses the default 100kb. Should be explicit.
**Fix:** `app.use(express.json({ limit: "1mb" }));`

---

### 30. Token Not Cleaned Up on Verify-Email Failure

**File:** `server/src/routes/auth.ts` (lines ~113-151)
**Description:** If the token record exists but `user.update` fails, the token is not cleaned up. The user gets stuck with an unusable token.
**Fix:** Wrap in a Prisma transaction:

```ts
await prisma.$transaction(async (tx) => {
  await tx.user.update({ where: { id: tokenRecord.userId }, data: { isVerified: true } });
  await tx.token.delete({ where: { id: tokenRecord.id } });
});
```

---

## Summary

| Severity | Count |
| -------- | ----- |
| Critical | 5     |
| High     | 8     |
| Medium   | 9     |
| Low      | 8     |
| **Total**| **30**|

### Recommended Fix Priority

1. **First** -- Fix Critical #2 (notification auth bypass) and #4 (user deletion FK errors) -- these cause runtime crashes or security holes
2. **Second** -- Fix Critical #1 (XSS in emails) and High #6 (password validation)
3. **Third** -- Fix Medium #14 (banned user bypass) -- security gap
4. **Fourth** -- Fix High #8 (poll vote validation) and #7 (summary count)
5. **Then** -- Work through remaining High and Medium issues
6. **Last** -- Low severity items (indexes, types, rate limiting)
