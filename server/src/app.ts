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

const app = express();

app.use(
  cors({
    origin: config.clientUrl ? config.clientUrl.split(",") : "*",
    credentials: true,
  })
);
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api", pollRoutes);
app.use("/api", orderRoutes);
app.use("/api/menu-groups", menuGroupRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/restaurant-menus", restaurantMenuRoutes);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

export default app;
