/*
 * Task Routes (Express Router)
 * ----------------------------
 * Maps each HTTP method + URL path to its controller function.
 * All routes here are mounted under "/api/tasks" in server.js.
 */

const express = require("express");
const {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} = require("../controllers/taskController");

const router = express.Router();

// /api/tasks
router.route("/").get(getTasks).post(createTask);

// /api/tasks/:id
router.route("/:id").get(getTaskById).put(updateTask).delete(deleteTask);

module.exports = router;
