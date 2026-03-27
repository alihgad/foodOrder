import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { config } from "../config";
import prisma from "./prisma";

type JwtPayload = { id: string };
type SocketEvent = "notification";
type SocketPayload = Record<string, unknown>;
type AuthenticatedSocket = Socket & { userId?: string };

let io: Server | null = null;

// userId -> active socket ids
const userSockets = new Map<string, Set<string>>();

function registerSocket(userId: string, socketId: string) {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  const sockets = userSockets.get(userId)!;
  sockets.add(socketId);
  return sockets.size;
}

function unregisterSocket(userId: string, socketId: string) {
  const sockets = userSockets.get(userId);
  if (!sockets) return 0;

  sockets.delete(socketId);
  const remaining = sockets.size;
  if (remaining === 0) {
    userSockets.delete(userId);
  }
  return remaining;
}

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (config.isAllowedOrigin(origin) || origin === "http://localhost:3000") {
          return callback(null, true);
        }
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token || typeof token !== "string") {
      return next(new Error("No token"));
    }

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, banned: true, isVerified: true },
      });

      if (!user) {
        return next(new Error("User not found"));
      }
      if (user.banned) {
        return next(new Error("Account is banned"));
      }
      if (!user.isVerified) {
        return next(new Error("Email not verified"));
      }

      (socket as AuthenticatedSocket).userId = decoded.id;
      console.log(`[socket] authenticated user=${decoded.id}`);
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = (socket as AuthenticatedSocket).userId;
    if (!userId) {
      socket.disconnect(true);
      return;
    }

    const active = registerSocket(userId, socket.id);
    console.log(`[socket] connected user=${userId} socket=${socket.id} active=${active}`);

    socket.on("disconnect", (reason) => {
      const remaining = unregisterSocket(userId, socket.id);
      console.log(
        `[socket] disconnected user=${userId} socket=${socket.id} reason=${reason} remaining=${remaining}`
      );
    });
  });

  return io;
}

export function emitToUser(userId: string, event: SocketEvent, data: SocketPayload): number {
  if (!io) return 0;

  const sockets = userSockets.get(userId);
  if (!sockets || sockets.size === 0) {
    console.log(`[socket] skip emit user=${userId} event=${event} reason=no-active-sockets`);
    return 0;
  }

  console.log(`[socket] emit user=${userId} event=${event} sockets=${sockets.size}`);
  for (const socketId of sockets) {
    io.to(socketId).emit(event, data);
  }

  return sockets.size;
}

export function getActiveSocketCount(userId: string): number {
  return userSockets.get(userId)?.size ?? 0;
}

export function emitToAll(event: SocketEvent, data: SocketPayload) {
  if (!io) return;
  io.emit(event, data);
}

export function getIO() {
  return io;
}
