import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import connectDB from "./config/db.js";

import authRoutes from "./routes/authroutes.js";
import userRoutes from "./routes/userRoutes.js";
import festivalRoutes from "./routes/festivalRoutes.js";
import eventRoutes from "./routes/eventRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import registrationRoutes from "./routes/registrationRoutes.js";
import judgeRoutes from "./routes/judgeRoutes.js";
import homeRoutes from "./routes/homeRoutes.js";

dotenv.config();

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (
      !origin ||
      (process.env.NODE_ENV !== "production" && allowedOrigins.length === 0) ||
      allowedOrigins.includes(origin)
    ) {
      callback(null, true);
      return;
    }

    callback(new Error("Origin is not allowed by CORS."));
  }
}));
app.use(express.json());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/festival", festivalRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/registrations", registrationRoutes);
app.use("/api/judge", judgeRoutes);
app.use("/api/home", homeRoutes);

// Home Route
app.get("/", (req, res) => {
  res.send("University Technology Festival API is running");
});

// Start Server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (
      process.env.NODE_ENV === "production" &&
      allowedOrigins.length === 0
    ) {
      throw new Error("CORS_ORIGIN must be configured in production.");
    }

    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not configured.");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured.");
    }

    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.log("Server failed to start:", error.message);
  }
};

export default app;

if (process.env.NODE_ENV !== "test") {
  startServer();
}