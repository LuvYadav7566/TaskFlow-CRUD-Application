/*
 * Error Handling Middleware
 * -------------------------
 * Catches unmatched routes (404) and runtime/database errors so the API
 * always responds with clean, consistent JSON instead of HTML error pages.
 */

/**
 * Handles requests to routes that do not exist.
 */
function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Global Express error-handling middleware (must have 4 parameters).
 */
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error.";
  let errors;

  // Invalid JSON syntax in request body
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON payload in request body.";
  }

  // Invalid MongoDB ObjectId (Mongoose CastError)
  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid task ID format.";
  }

  // Mongoose schema validation error
  if (err.name === "ValidationError") {
    statusCode = 400;
    errors = Object.values(err.errors).map((item) => item.message);
    message = errors[0] || "Validation failed.";
  }

  const response = {
    success: false,
    message,
  };

  if (errors) {
    response.errors = errors;
  }

  // Show stack trace only during local development
  if (process.env.NODE_ENV === "development" && statusCode === 500) {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

module.exports = {
  notFound,
  errorHandler,
};
