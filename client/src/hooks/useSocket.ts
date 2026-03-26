"use client";

import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";

export function useSocket(userId?: string, onNotification?: (data: any) => void) {
  const socketRef = useRef<Socket | null>(null);
  const callbackRef = useRef(onNotification);
  callbackRef.current = onNotification;

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token || !userId) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      return;
    }

    socketRef.current?.disconnect();

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL;
    const socketOptions = {
      auth: { token },
      path: "/socket.io",
      transports: ["polling", "websocket"] as ("polling" | "websocket")[],
      withCredentials: true,
      reconnection: true,
    };
    const socket = socketUrl ? io(socketUrl, socketOptions) : io(socketOptions);

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log(`[socket-client] connected user=${userId} socket=${socket.id}`);
    });

    socket.on("notification", (data: any) => {
      callbackRef.current?.(data);
    });

    socket.on("connect_error", (err) => {
      console.warn(`[socket-client] connect_error user=${userId} message=${err.message}`);
    });

    socket.on("disconnect", (reason) => {
      console.log(`[socket-client] disconnected user=${userId} socket=${socket.id ?? "unknown"} reason=${reason}`);
    });

    return () => {
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
      }
    };
  }, [userId]);

  return socketRef;
}

// Generate a short notification chime using Web Audio API
export function playNotificationSound() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;

    // Two-tone chime
    const frequencies = [830, 1050];
    const durations = [0.12, 0.18];

    frequencies.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.value = freq;

      gain.gain.setValueAtTime(0, now + i * 0.15);
      gain.gain.linearRampToValueAtTime(0.3, now + i * 0.15 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + durations[i]);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + durations[i] + 0.05);
    });

    // Clean up after sound finishes
    setTimeout(() => ctx.close(), 1000);
  } catch {
    // Audio not available
  }
}
