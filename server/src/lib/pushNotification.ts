import { messaging } from "./firebase";
import prisma from "./prisma";

interface PushPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<void> {
  if (!messaging) return;

  const deviceTokens = await prisma.deviceToken.findMany({
    where: { userId },
    select: { token: true },
  });

  if (deviceTokens.length === 0) return;

  const tokens = deviceTokens.map((d) => d.token);

  try {
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: payload.title, body: payload.body },
      data: payload.data || {},
      android: {
        notification: {
          sound: "default",
          clickAction: "FLUTTER_NOTIFICATION_CLICK",
        },
      },
      apns: {
        payload: { aps: { sound: "default" } },
      },
    });

    // Clean up stale tokens
    const stale: string[] = [];
    response.responses.forEach((r, i) => {
      if (!r.success) {
        const code = r.error?.code;
        if (
          code === "messaging/invalid-registration-token" ||
          code === "messaging/registration-token-not-registered"
        ) {
          stale.push(tokens[i]);
        }
      }
    });
    if (stale.length > 0) {
      await prisma.deviceToken.deleteMany({ where: { token: { in: stale } } });
    }
  } catch (err) {
    console.error("[FCM] sendPushToUser error:", err);
  }
}

export async function sendPushToMany(userIds: string[], payload: PushPayload): Promise<void> {
  await Promise.all(userIds.map((id) => sendPushToUser(id, payload)));
}
