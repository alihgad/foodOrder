import express from "express";
import cors from "cors";
import path from "path";
import { config } from "./config";

import authRoutes from "./routes/auth";
import userRoutes from "./routes/users";
import sessionRoutes from "./routes/sessions";
import pollRoutes from "./routes/polls";
import orderRoutes from "./routes/orders";
import menuGroupRoutes from "./routes/menu-groups";
import notificationRoutes from "./routes/notifications";
import restaurantMenuRoutes from "./routes/restaurant-menus";
import settingsRoutes from "./routes/settings";
import devicesRoutes from "./routes/devices";

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      if (config.isAllowedOrigin(origin) || origin === "http://localhost:3000") {
        return callback(null, true);
      }
      return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api", pollRoutes);
app.use("/api", orderRoutes);
app.use("/api/menu-groups", menuGroupRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/restaurant-menus", restaurantMenuRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/devices", devicesRoutes);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

export default app;
