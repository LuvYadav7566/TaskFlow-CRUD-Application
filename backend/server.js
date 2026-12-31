/*
 * TaskFlow Backend Entry Point
 * ----------------------------
 * Configures Express middleware, connects to MongoDB Atlas,
 * mounts REST API routes, and starts listening for requests.
 */

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const connectDB = require("./config/db");
const taskRoutes = require("./routes/taskRoutes");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

// Load environment variables from backend/.env
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// 1. Core Middleware
app.use(cors()); // Allow frontend running on a different origin/port to call this API
app.use(express.json()); // Parse incoming JSON request bodies

// 2. Health Check Route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TaskFlow API is running.",
    endpoints: {
      getAllTasks: "GET /api/tasks",
      getTaskById: "GET /api/tasks/:id",
      createTask: "POST /api/tasks",
      updateTask: "PUT /api/tasks/:id",
      deleteTask: "DELETE /api/tasks/:id",
    },
  });
});

// 3. Task CRUD API Routes
app.use("/api/tasks", taskRoutes);

// 4. Error Handling Middleware (must be registered after routes)
app.use(notFound);
app.use(errorHandler);

// 5. Connect to MongoDB Atlas, then start the server
async function startServer() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(
      `[Server] TaskFlow API running in ${process.env.NODE_ENV || "development"} mode on http://localhost:${PORT}`
    );
  });
}

// Start only when run directly (allows importing app safely for checks/tests)
if (require.main === module) {
  startServer();
}

module.exports = app;
