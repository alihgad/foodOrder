"use client";

import { useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";

export function useSocket(onNotification?: (data: any) => void) {
  const socketRef = useRef<Socket | null>(null);
  const callbackRef = useRef(onNotification);
  callbackRef.current = onNotification;

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) return;

    // Connect through same origin — Next.js rewrites /socket.io/* to the server
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || window.location.origin;
    const socket = io(url, {
      auth: { token },
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("notification", (data: any) => {
      callbackRef.current?.(data);
    });

    socket.on("connect_error", (err) => {
      console.warn("Socket connection error:", err.message);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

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
