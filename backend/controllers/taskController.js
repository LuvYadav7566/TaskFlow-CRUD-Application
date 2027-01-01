/*
 * Task Controller
 * ---------------
 * Contains the business logic for all five CRUD REST API endpoints.
 * Keeping controllers separate from routes makes the backend easy to read
 * and maintain.
 */

const mongoose = require("mongoose");
const Task = require("../models/Task");

const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];
const ALLOWED_STATUSES = ["Pending", "Completed"];

/**
 * Helper: checks whether a route :id parameter is a valid MongoDB ObjectId.
 */
function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Helper: validates task input fields on POST / PUT requests.
 * Returns an array of readable error messages (empty array = valid).
 */
function validateTaskInput(body, { isUpdate = false } = {}) {
  const errors = [];

  if (!body || typeof body !== "object") {
    return ["Request body must be a valid JSON object."];
  }

  // Title validation (required on create, validated if provided on update)
  if (!isUpdate || body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) {
      errors.push("Task title is required.");
    } else if (body.title.trim().length < 3) {
      errors.push("Task title must be at least 3 characters.");
    } else if (body.title.trim().length > 100) {
      errors.push("Task title cannot exceed 100 characters.");
    }
  }

  // Description validation
  if (body.description !== undefined) {
    if (typeof body.description !== "string") {
      errors.push("Description must be a string.");
    } else if (body.description.trim().length > 500) {
      errors.push("Description cannot exceed 500 characters.");
    }
  }

  // Priority validation
  if (
    body.priority !== undefined &&
    !ALLOWED_PRIORITIES.includes(body.priority)
  ) {
    errors.push("Priority must be Low, Medium, or High.");
  }

  // Status validation
  if (body.status !== undefined && !ALLOWED_STATUSES.includes(body.status)) {
    errors.push("Status must be Pending or Completed.");
  }

  // Due date validation (optional; allow null or empty string to clear)
  if (body.dueDate !== undefined && body.dueDate !== null && body.dueDate !== "") {
    const parsedDate = new Date(body.dueDate);
    if (Number.isNaN(parsedDate.getTime())) {
      errors.push("Due date must be a valid date.");
    }
  }

  return errors;
}

/**
 * @desc    Retrieve all tasks (supports optional ?status= and ?search= filters)
 * @route   GET /api/tasks
 * @access  Public
 */
async function getTasks(req, res, next) {
  try {
    const filter = {};

    if (req.query.status && ALLOWED_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (req.query.search && req.query.search.trim()) {
      // Escape special regex characters so arbitrary search input is safe
      const safeSearch = req.query.search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(safeSearch, "i");
      filter.$or = [{ title: regex }, { description: regex }];
    }

    const tasks = await Task.find(filter).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: tasks.length,
      data: tasks,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Retrieve a single task by ID
 * @route   GET /api/tasks/:id
 * @access  Public
 */
async function getTaskById(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format.",
      });
    }

    const task = await Task.findById(id);

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    res.status(200).json({
      success: true,
      data: task,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Create a new task
 * @route   POST /api/tasks
 * @access  Public
 */
async function createTask(req, res, next) {
  try {
    const errors = validateTaskInput(req.body, { isUpdate: false });
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors,
      });
    }

    const newTask = await Task.create({
      title: req.body.title.trim(),
      description:
        typeof req.body.description === "string"
          ? req.body.description.trim()
          : "",
      priority: req.body.priority || "Medium",
      status: req.body.status || "Pending",
      dueDate:
        req.body.dueDate && req.body.dueDate !== ""
          ? new Date(req.body.dueDate)
          : null,
    });

    res.status(201).json({
      success: true,
      message: "Task created successfully.",
      data: newTask,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Update an existing task by ID
 * @route   PUT /api/tasks/:id
 * @access  Public
 */
async function updateTask(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format.",
      });
    }

    const errors = validateTaskInput(req.body, { isUpdate: true });
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: errors[0],
        errors,
      });
    }

    // Build an explicit update object so unexpected fields are ignored
    const updates = {};
    if (req.body.title !== undefined) {
      updates.title = req.body.title.trim();
    }
    if (req.body.description !== undefined) {
      updates.description = req.body.description.trim();
    }
    if (req.body.priority !== undefined) {
      updates.priority = req.body.priority;
    }
    if (req.body.status !== undefined) {
      updates.status = req.body.status;
    }
    if (req.body.dueDate !== undefined) {
      updates.dueDate =
        req.body.dueDate && req.body.dueDate !== ""
          ? new Date(req.body.dueDate)
          : null;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one field to update.",
      });
    }

    const updatedTask = await Task.findByIdAndUpdate(id, updates, {
      returnDocument: "after",
      runValidators: true,
    });

    if (!updatedTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Task updated successfully.",
      data: updatedTask,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * @desc    Delete a task by ID
 * @route   DELETE /api/tasks/:id
 * @access  Public
 */
async function deleteTask(req, res, next) {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID format.",
      });
    }

    const deletedTask = await Task.findByIdAndDelete(id);

    if (!deletedTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Task deleted successfully.",
      data: { id: deletedTask._id },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
