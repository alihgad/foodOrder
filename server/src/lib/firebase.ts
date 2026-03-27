import admin from "firebase-admin";
import { config } from "../config";

if (!admin.apps.length) {
  if (config.firebase.projectId && config.firebase.clientEmail && config.firebase.privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });
  } else {
    console.warn("[Firebase] Missing credentials — push notifications disabled");
  }
}

export const messaging = admin.apps.length ? admin.messaging() : null;
