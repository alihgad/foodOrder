# Mobile-Ready Backend Plan — Firebase Push Notifications

> Goal: Add Firebase Cloud Messaging (FCM) push notifications to the Express server so the Flutter app receives push notifications even when backgrounded. All changes are server-side only.

---

## Current Notification Architecture

```
Event occurs (order paid, session status change, etc.)
    ↓
prisma.notification.create()         ← persists to DB
    ↓
emitToUser(userId, "notification", …) ← Socket.IO (web only)
    ↓
Client fetches GET /api/notifications  ← polling fallback
```

**Gap for mobile:** Socket.IO only works when the app is in the foreground. FCM is needed to wake the app when backgrounded or killed.

**New flow after this plan:**

```
Event occurs
    ↓
prisma.notification.create()
    ↓
emitToUser(…)                    ← keep for web
    ↓
sendPushToUser(userId, …)        ← NEW: FCM for mobile
```

---

## Phase 1 — Firebase Admin SDK Setup

### 1.1 Install dependency

```bash
npm install firebase-admin
```

### 1.2 Add environment variables to `.env`

```env
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@your-project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

> Get these from Firebase Console → Project Settings → Service Accounts → Generate new private key.

### 1.3 Expose in `src/config/index.ts`

Add to the existing config export:

```ts
firebase: {
  projectId: process.env.FIREBASE_PROJECT_ID || "",
  clientEmail: process.env.FIREBASE_CLIENT_EMAIL || "",
  privateKey: (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
},
```

### 1.4 Create `src/lib/firebase.ts`

```ts
import admin from "firebase-admin";
import { config } from "../config";

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: config.firebase.projectId,
      clientEmail: config.firebase.clientEmail,
      privateKey: config.firebase.privateKey,
    }),
  });
}

export const messaging = admin.messaging();
```

---

## Phase 2 — Device Token Storage

Flutter generates an FCM token per device install. We store it so the server can push to it.

### 2.1 Add `DeviceToken` model to `prisma/schema.prisma`

```prisma
model DeviceToken {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  token     String   @unique
  platform  String   @default("android") // "android" | "ios"
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([userId])
}
```

Also add the relation to the `User` model:

```prisma
deviceTokens DeviceToken[]
```

### 2.2 Run migration

```bash
npx prisma migrate dev --name add_device_tokens
```

### 2.3 Create `src/routes/devices.ts`

Two endpoints — called by Flutter on login/logout.

```ts
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest } from "../middleware/auth";

const router = Router();

// POST /api/devices/register
// Flutter calls this after login with its FCM token
router.post("/register", authenticate, async (req: AuthRequest, res) => {
  const { token, platform } = req.body as { token: string; platform?: string };
  if (!token) {
    res.status(400).json({ error: "token is required" });
    return;
  }
  await prisma.deviceToken.upsert({
    where: { token },
    update: { userId: req.user!.id, platform: platform || "android", updatedAt: new Date() },
    create: { userId: req.user!.id, token, platform: platform || "android" },
  });
  res.json({ ok: true });
});

// DELETE /api/devices/unregister
// Flutter calls this on logout so we stop pushing to a signed-out device
router.delete("/unregister", authenticate, async (req: AuthRequest, res) => {
  const { token } = req.body as { token: string };
  if (!token) {
    res.status(400).json({ error: "token is required" });
    return;
  }
  await prisma.deviceToken.deleteMany({
    where: { token, userId: req.user!.id },
  });
  res.json({ ok: true });
});

export default router;
```

### 2.4 Register route in `src/app.ts`

```ts
import devicesRouter from "./routes/devices";
app.use("/api/devices", devicesRouter);
```

---

## Phase 3 — Push Notification Service

### 3.1 Create `src/lib/pushNotification.ts`

```ts
import { messaging } from "./firebase";
import { prisma } from "./prisma";

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>; // string values only for FCM data payload
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  const deviceTokens = await prisma.deviceToken.findMany({
    where: { userId },
    select: { token: true, id: true },
  });

  if (deviceTokens.length === 0) return;

  const tokens = deviceTokens.map((d) => d.token);

  try {
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: payload.title,
        body: payload.body,
      },
      data: payload.data || {},
      android: {
        notification: {
          sound: "default",
          clickAction: "FLUTTER_NOTIFICATION_CLICK",
        },
      },
      apns: {
        payload: {
          aps: { sound: "default" },
        },
      },
    });

    // Clean up tokens that are no longer valid
    const invalidTokens: string[] = [];
    response.responses.forEach((resp, idx) => {
      if (!resp.success) {
        const code = resp.error?.code;
        if (
          code === "messaging/invalid-registration-token" ||
          code === "messaging/registration-token-not-registered"
        ) {
          invalidTokens.push(tokens[idx]);
        }
      }
    });

    if (invalidTokens.length > 0) {
      await prisma.deviceToken.deleteMany({ where: { token: { in: invalidTokens } } });
    }
  } catch (err) {
    console.error("[FCM] sendPushToUser error:", err);
  }
}
```

---

## Phase 4 — Wire FCM Into Existing Notification Triggers

Search the codebase for every place a `notification` is created (`prisma.notification.create`) and add a `sendPushToUser` call right after. The notification's `title`, `message`, and `sessionId` already exist — map them directly.

### Pattern to apply everywhere:

```ts
// BEFORE (existing code)
const notif = await prisma.notification.create({
  data: { userId, type, title, message, sessionId },
});
emitToUser(userId, "notification", { title, message, sessionId });

// AFTER (add FCM)
const notif = await prisma.notification.create({
  data: { userId, type, title, message, sessionId },
});
emitToUser(userId, "notification", { title, message, sessionId });
await sendPushToUser(userId, {           // ← add this
  title,
  body: message,
  data: sessionId ? { sessionId } : {},
});
```

### Files to update:

| File | Trigger |
|------|---------|
| `src/routes/orders.ts` | Payment status update (PAID/PENDING) |
| `src/routes/sessions.ts` | Session status change (ORDERING/CLOSED) |
| `src/routes/menu-groups.ts` | Menu item request approved/rejected |
| Any future notification creation | Same pattern |

---

## Phase 5 — Flutter Integration Notes (for the mobile dev)

These are the API contracts Flutter needs to implement. No server changes required.

### 5.1 Auth flow
- Login → `POST /api/auth/login` → receive JWT
- Store JWT securely (flutter_secure_storage)
- All requests: `Authorization: Bearer <jwt>`

### 5.2 FCM token registration
```
// After login AND after FCM token refresh (onTokenRefresh)
POST /api/devices/register
Body: { "token": "<fcm_token>", "platform": "android" | "ios" }

// On logout
DELETE /api/devices/unregister
Body: { "token": "<fcm_token>" }
```

### 5.3 Notification deep link data
Every FCM notification includes a `data` payload. Use it for deep linking:
```json
{ "sessionId": "uuid-of-session" }
```
Flutter handler: if `sessionId` present → navigate to `/sessions/:sessionId`.

### 5.4 FCM notification click action (Android)
Set `click_action: FLUTTER_NOTIFICATION_CLICK` in AndroidManifest intent filter — already included in Phase 3 payload.

### 5.5 Background message handler (Flutter)
```dart
FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
```
Must be a top-level function (not a closure).

### 5.6 File/image URLs
All `photo`, `image`, `instapayQr` fields return relative paths like `/uploads/filename.jpg`.
Prepend the server base URL: `https://your-server.com/uploads/filename.jpg`.

### 5.7 Socket.IO (optional, for real-time in foreground)
Flutter can use `socket_io_client` for live updates. Auth: pass JWT in handshake extras.
```dart
socket = io('https://your-server.com', OptionBuilder()
  .setTransports(['websocket'])
  .setExtraHeaders({'authorization': 'Bearer $jwt'})
  .build());
socket.on('notification', (data) { /* show in-app banner */ });
```

---

## Implementation Order & Effort

| # | Task | Effort | Depends on |
|---|------|--------|------------|
| 1 | Install firebase-admin, add env vars | 15 min | — |
| 2 | Create `src/lib/firebase.ts` | 10 min | 1 |
| 3 | Add DeviceToken schema + migrate | 20 min | — |
| 4 | Create `src/routes/devices.ts` | 20 min | 2, 3 |
| 5 | Register devices route in app.ts | 5 min | 4 |
| 6 | Create `src/lib/pushNotification.ts` | 30 min | 2, 3 |
| 7 | Wire FCM into orders.ts | 15 min | 6 |
| 8 | Wire FCM into sessions.ts | 15 min | 6 |
| 9 | Wire FCM into menu-groups.ts | 10 min | 6 |
| 10 | Test with real Flutter device | 30 min | all |

**Total estimated effort: ~3 hours**

---

## Files Created / Modified Summary

### New files
- `server/src/lib/firebase.ts`
- `server/src/lib/pushNotification.ts`
- `server/src/routes/devices.ts`

### Modified files
- `server/src/config/index.ts` — add firebase config
- `server/prisma/schema.prisma` — add DeviceToken model
- `server/src/app.ts` — register /api/devices route
- `server/src/routes/orders.ts` — add sendPushToUser calls
- `server/src/routes/sessions.ts` — add sendPushToUser calls
- `server/src/routes/menu-groups.ts` — add sendPushToUser calls
- `server/.env` — add FIREBASE_* vars

### No changes needed
- `server/src/lib/socket.ts` — keep as-is for web
- `server/src/middleware/auth.ts` — JWT works for mobile too
- `server/src/routes/notifications.ts` — REST polling works for mobile too
