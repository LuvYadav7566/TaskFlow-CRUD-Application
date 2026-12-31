/*
 * Task Mongoose Model
 * -------------------
 * Defines the schema (structure and validation rules) for each task
 * document stored in MongoDB's "tasks" collection.
 */

const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Task title is required."],
      trim: true,
      minlength: [3, "Task title must be at least 3 characters."],
      maxlength: [100, "Task title cannot exceed 100 characters."],
    },
    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: [500, "Description cannot exceed 500 characters."],
    },
    priority: {
      type: String,
      enum: {
        values: ["Low", "Medium", "High"],
        message: "Priority must be Low, Medium, or High.",
      },
      default: "Medium",
    },
    status: {
      type: String,
      enum: {
        values: ["Pending", "Completed"],
        message: "Status must be Pending or Completed.",
      },
      default: "Pending",
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    // Automatically adds createdAt and updatedAt fields to every task
    timestamps: true,
  }
);

module.exports = mongoose.model("Task", taskSchema);
