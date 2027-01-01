/*
 * TaskFlow - Frontend JavaScript (Day 4: Full-Stack Integration)
 * --------------------------------------------------------------
 * Connects the minimal light dashboard UI to the Express.js REST API
 * and MongoDB database using the Fetch API.
 *
 * No localStorage is used as the database — MongoDB is the single
 * source of truth for all tasks.
 */

// ---------------------------------------------------------------------------
// 1. API Configuration & Application State
// ---------------------------------------------------------------------------
const API_BASE_URL = "http://localhost:5000/api/tasks";

let tasks = [];
let taskIdToDelete = null;
let isSubmitting = false;

// ---------------------------------------------------------------------------
// 2. DOM Element References
// ---------------------------------------------------------------------------
const taskListEl = document.getElementById("task-list");
const loadingStateEl = document.getElementById("loading-state");
const errorStateEl = document.getElementById("error-state");
const errorStateTextEl = document.getElementById("error-state-text");
const retryLoadBtn = document.getElementById("retry-load-btn");
const emptyStateEl = document.getElementById("empty-state");
const emptyStateTitleEl = document.getElementById("empty-state-title");
const emptyStateTextEl = document.getElementById("empty-state-text");
const clearFiltersBtn = document.getElementById("clear-filters-btn");

const apiStatusDotEl = document.getElementById("api-status-dot");
const apiStatusTextEl = document.getElementById("api-status-text");

const totalCountEl = document.getElementById("total-tasks-count");
const pendingCountEl = document.getElementById("pending-tasks-count");
const completedCountEl = document.getElementById("completed-tasks-count");
const navTotalCountEl = document.getElementById("nav-total-count");
const navPendingCountEl = document.getElementById("nav-pending-count");
const navCompletedCountEl = document.getElementById("nav-completed-count");
const resultCountEl = document.getElementById("result-count");

const searchInput = document.getElementById("search-input");
const statusFilter = document.getElementById("status-filter");
const sidebarToggle = document.getElementById("sidebar-toggle");
const navLinks = document.querySelectorAll(".nav-link");
const addTaskHeaderBtn = document.getElementById("add-task-btn");
const mobileAddTaskBtn = document.getElementById("mobile-add-task-btn");

const formPanelEl = document.getElementById("task-form-section");
const taskForm = document.getElementById("task-form");
const formHeadingEl = document.getElementById("form-heading");
const formSubtitleEl = document.getElementById("form-subtitle");
const taskIdInput = document.getElementById("task-id");
const titleInput = document.getElementById("task-title");
const descriptionInput = document.getElementById("task-description");
const priorityInput = document.getElementById("task-priority");
const statusInput = document.getElementById("task-status");
const dueDateInput = document.getElementById("task-due-date");
const submitTaskBtn = document.getElementById("submit-task-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

const titleErrorEl = document.getElementById("title-error");
const descriptionErrorEl = document.getElementById("description-error");
const dueDateErrorEl = document.getElementById("due-date-error");

const deleteModal = document.getElementById("delete-modal");
const deleteTaskNameEl = document.getElementById("delete-task-name");
const cancelDeleteBtn = document.getElementById("cancel-delete-btn");
const confirmDeleteBtn = document.getElementById("confirm-delete-btn");

const toastContainer = document.getElementById("toast-container");

// ---------------------------------------------------------------------------
// 3. Helper Functions (API, Formatting, Security & Notifications)
// ---------------------------------------------------------------------------

/**
 * Reusable Fetch API wrapper that handles JSON parsing and HTTP errors.
 */
async function apiRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let response;
  try {
    response = await fetch(url, { ...options, headers });
  } catch (networkError) {
    throw new Error(
      "Cannot reach the backend server. Start it with 'npm run dev' inside backend/."
    );
  }

  let payload = {};
  try {
    payload = await response.json();
  } catch (parseError) {
    payload = {};
  }

  if (!response.ok) {
    throw new Error(
      payload.message || `Request failed with status ${response.status}.`
    );
  }

  return payload;
}

/**
 * Updates the small status pill in the sidebar footer.
 */
function setApiConnectionStatus(isOnline) {
  if (!apiStatusDotEl || !apiStatusTextEl) return;
  apiStatusDotEl.classList.toggle("is-offline", !isOnline);
  apiStatusTextEl.textContent = isOnline
    ? "API Connected • MongoDB"
    : "API Offline • Check Server";
}

/**
 * Escapes HTML special characters so user-entered text can never inject scripts (XSS protection).
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text ?? "");
  return div.innerHTML;
}

/**
 * Safely extracts "YYYY-MM-DD" from an ISO date string returned by MongoDB.
 * Slicing the date part avoids timezone shifts when showing or editing due dates.
 */
function extractDateInputValue(dateValue) {
  if (!dateValue) return "";
  if (typeof dateValue === "string") {
    return dateValue.slice(0, 10);
  }
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

/**
 * Formats a date value into a readable label like "Jan 02, 2027".
 */
function formatDueDate(dateValue) {
  const datePart = extractDateInputValue(dateValue);
  if (!datePart) return "No due date";

  const parsed = new Date(`${datePart}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Invalid date";

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

/**
 * Formats an ISO timestamp string into a readable creation date.
 */
function formatCreatedDate(isoString) {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

/**
 * Shows a temporary toast notification in the bottom-right corner.
 */
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "opacity 0.2s ease, transform 0.2s ease";
    window.setTimeout(() => toast.remove(), 220);
  }, 3200);
}

/**
 * Controls which main panel state is visible: loading, error, empty, or task list.
 */
function setPanelState(state) {
  loadingStateEl.hidden = state !== "loading";
  errorStateEl.hidden = state !== "error";
  emptyStateEl.hidden = state !== "empty";
  taskListEl.hidden = state !== "list";
}

// ---------------------------------------------------------------------------
// 4. Counters, Filtering & Rendering
// ---------------------------------------------------------------------------

/**
 * Updates the 3 dashboard summary cards and sidebar badge counts.
 */
function updateCounters() {
  const total = tasks.length;
  const pending = tasks.filter((task) => task.status === "Pending").length;
  const completed = tasks.filter((task) => task.status === "Completed").length;

  totalCountEl.textContent = total;
  pendingCountEl.textContent = pending;
  completedCountEl.textContent = completed;

  navTotalCountEl.textContent = total;
  navPendingCountEl.textContent = pending;
  navCompletedCountEl.textContent = completed;
}

/**
 * Returns tasks filtered by the current search keyword and status dropdown.
 */
function getFilteredTasks() {
  const query = searchInput.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;

  return tasks.filter((task) => {
    const matchesStatus =
      selectedStatus === "all" || task.status === selectedStatus;

    const matchesSearch =
      !query ||
      task.title.toLowerCase().includes(query) ||
      (task.description && task.description.toLowerCase().includes(query));

    return matchesStatus && matchesSearch;
  });
}

/**
 * Builds the HTML markup for one task card using MongoDB's "_id".
 */
function createTaskCardMarkup(task) {
  const isCompleted = task.status === "Completed";
  const priority = task.priority || "Medium";
  const priorityClass = `priority-${priority.toLowerCase()}`;
  const statusClass = isCompleted ? "status-completed" : "status-pending";
  const safeTitle = escapeHtml(task.title);
  const safeDescription = task.description
    ? escapeHtml(task.description)
    : "No description added.";
  const descriptionClass = task.description
    ? "task-description"
    : "task-description is-empty";

  return `
    <article class="task-card ${isCompleted ? "is-completed" : ""}" data-task-id="${escapeHtml(task._id)}">
      <div class="task-card-top">
        <div class="task-badges">
          <span class="badge ${priorityClass}">
            <span class="badge-dot"></span>
            ${escapeHtml(priority)} Priority
          </span>
          <span class="badge ${statusClass}">${escapeHtml(task.status)}</span>
        </div>
        <span class="task-due">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          Due: ${escapeHtml(formatDueDate(task.dueDate))}
        </span>
      </div>

      <div class="task-body">
        <h3 class="task-title">${safeTitle}</h3>
        <p class="${descriptionClass}">${safeDescription}</p>
      </div>

      <div class="task-card-footer">
        <span class="task-created">Created ${escapeHtml(formatCreatedDate(task.createdAt))}</span>
        <div class="task-actions">
          <button type="button" class="btn btn-soft btn-sm" data-action="toggle-status">
            ${isCompleted ? "Reopen" : "Mark Done"}
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-action="edit">
            Edit
          </button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-action="delete">
            Delete
          </button>
        </div>
      </div>
    </article>
  `;
}

/**
 * Renders the task list, empty state, result count pill, and summary counters.
 */
function renderTasks() {
  updateCounters();

  const filtered = getFilteredTasks();
  const hasActiveFilters =
    searchInput.value.trim().length > 0 || statusFilter.value !== "all";

  resultCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? "task" : "tasks"}`;

  if (filtered.length === 0) {
    taskListEl.innerHTML = "";
    setPanelState("empty");

    if (tasks.length === 0) {
      emptyStateTitleEl.textContent = "No tasks yet";
      emptyStateTextEl.textContent =
        "Your database is ready. Add your first task using the form to save it in MongoDB.";
      clearFiltersBtn.hidden = true;
    } else if (hasActiveFilters) {
      emptyStateTitleEl.textContent = "No matching tasks";
      emptyStateTextEl.textContent =
        "Try a different keyword or switch the status filter.";
      clearFiltersBtn.hidden = false;
    }
    return;
  }

  taskListEl.innerHTML = filtered.map(createTaskCardMarkup).join("");
  setPanelState("list");
}

/**
 * Highlights the active sidebar link to match the selected status filter.
 */
function syncSidebarActiveState(filterValue) {
  navLinks.forEach((link) => {
    const linkFilter = link.dataset.filter;
    if (!linkFilter) return;

    link.classList.toggle("active", linkFilter === filterValue);
  });

  if (filterValue === "all") {
    const dashboardLink = document.querySelector(
      '.nav-link[href="#dashboard-top"]'
    );
    const allTasksLink = document.querySelector(
      '.nav-link[href="#tasks-section"][data-filter="all"]'
    );
    if (dashboardLink && allTasksLink) {
      dashboardLink.classList.add("active");
      allTasksLink.classList.remove("active");
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Form Validation & Edit Mode
// ---------------------------------------------------------------------------

function clearValidationErrors() {
  titleErrorEl.textContent = "";
  descriptionErrorEl.textContent = "";
  dueDateErrorEl.textContent = "";

  titleInput.classList.remove("is-invalid");
  descriptionInput.classList.remove("is-invalid");
  dueDateInput.classList.remove("is-invalid");
}

function validateForm() {
  clearValidationErrors();
  let isValid = true;

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  const dueDate = dueDateInput.value;

  if (!title) {
    titleErrorEl.textContent = "Task title is required.";
    titleInput.classList.add("is-invalid");
    isValid = false;
  } else if (title.length < 3) {
    titleErrorEl.textContent = "Task title must be at least 3 characters.";
    titleInput.classList.add("is-invalid");
    isValid = false;
  } else if (title.length > 100) {
    titleErrorEl.textContent = "Task title cannot exceed 100 characters.";
    titleInput.classList.add("is-invalid");
    isValid = false;
  }

  if (description.length > 500) {
    descriptionErrorEl.textContent =
      "Description cannot exceed 500 characters.";
    descriptionInput.classList.add("is-invalid");
    isValid = false;
  }

  if (dueDate) {
    const parsed = new Date(`${dueDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      dueDateErrorEl.textContent = "Please choose a valid due date.";
      dueDateInput.classList.add("is-invalid");
      isValid = false;
    }
  }

  return isValid;
}

function setFormBusy(busy, editingId = "") {
  isSubmitting = busy;
  submitTaskBtn.disabled = busy;
  cancelEditBtn.disabled = busy;

  if (busy) {
    submitTaskBtn.textContent = editingId ? "Updating..." : "Saving...";
  } else {
    submitTaskBtn.textContent = taskIdInput.value ? "Update Task" : "Save Task";
  }
}

function resetFormToCreateMode() {
  taskForm.reset();
  taskIdInput.value = "";
  priorityInput.value = "Medium";
  statusInput.value = "Pending";
  clearValidationErrors();

  formPanelEl.classList.remove("is-editing");
  formHeadingEl.textContent = "Create New Task";
  formSubtitleEl.textContent = "Fill in the details below to add a task.";
  submitTaskBtn.textContent = "Save Task";
  cancelEditBtn.hidden = true;
}

function startEditTask(taskId) {
  const task = tasks.find((item) => item._id === taskId);
  if (!task) return;

  clearValidationErrors();
  taskIdInput.value = task._id;
  titleInput.value = task.title;
  descriptionInput.value = task.description || "";
  priorityInput.value = task.priority || "Medium";
  statusInput.value = task.status || "Pending";
  dueDateInput.value = extractDateInputValue(task.dueDate);

  formPanelEl.classList.add("is-editing");
  formHeadingEl.textContent = "Edit Task";
  formSubtitleEl.textContent = "Update the task details and save your changes.";
  submitTaskBtn.textContent = "Update Task";
  cancelEditBtn.hidden = false;

  formPanelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  titleInput.focus();
}

// ---------------------------------------------------------------------------
// 6. Backend CRUD Operations (Fetch API -> Express -> MongoDB)
// ---------------------------------------------------------------------------

/**
 * READ: Fetch all tasks from MongoDB via GET /api/tasks.
 */
async function loadTasks({ showLoader = true } = {}) {
  if (showLoader) {
    setPanelState("loading");
  }

  try {
    const result = await apiRequest(API_BASE_URL);
    tasks = Array.isArray(result.data) ? result.data : [];
    setApiConnectionStatus(true);
    renderTasks();
  } catch (error) {
    setApiConnectionStatus(false);
    errorStateTextEl.textContent = error.message;
    setPanelState("error");
    showToast(error.message, "error");
  }
}

/**
 * CREATE / UPDATE: Submit form data using POST /api/tasks or PUT /api/tasks/:id.
 */
async function handleFormSubmit(event) {
  event.preventDefault();
  if (isSubmitting) return;

  if (!validateForm()) {
    showToast("Please fix the highlighted form errors.", "error");
    return;
  }

  const editingId = taskIdInput.value;
  const taskData = {
    title: titleInput.value.trim(),
    description: descriptionInput.value.trim(),
    priority: priorityInput.value,
    status: statusInput.value,
    dueDate: dueDateInput.value || null,
  };

  setFormBusy(true, editingId);

  try {
    if (editingId) {
      await apiRequest(`${API_BASE_URL}/${encodeURIComponent(editingId)}`, {
        method: "PUT",
        body: JSON.stringify(taskData),
      });
      showToast("Task updated successfully.", "success");
    } else {
      await apiRequest(API_BASE_URL, {
        method: "POST",
        body: JSON.stringify(taskData),
      });
      showToast("Task created successfully.", "success");
    }

    resetFormToCreateMode();
    await loadTasks({ showLoader: false });
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setFormBusy(false, editingId);
  }
}

/**
 * UPDATE (Status Toggle): Flip Pending <-> Completed using PUT /api/tasks/:id.
 */
async function handleToggleStatus(taskId, buttonEl) {
  const task = tasks.find((item) => item._id === taskId);
  if (!task) return;

  const nextStatus = task.status === "Pending" ? "Completed" : "Pending";
  const originalLabel = buttonEl.textContent;
  buttonEl.disabled = true;
  buttonEl.textContent = "Updating...";

  try {
    await apiRequest(`${API_BASE_URL}/${encodeURIComponent(taskId)}`, {
      method: "PUT",
      body: JSON.stringify({ status: nextStatus }),
    });
    showToast(
      nextStatus === "Completed"
        ? "Task marked as completed."
        : "Task reopened as pending.",
      "success"
    );
    await loadTasks({ showLoader: false });
  } catch (error) {
    buttonEl.disabled = false;
    buttonEl.textContent = originalLabel;
    showToast(error.message, "error");
  }
}

function openDeleteModal(taskId) {
  const task = tasks.find((item) => item._id === taskId);
  if (!task) return;

  taskIdToDelete = task._id;
  deleteTaskNameEl.textContent = `"${task.title}"`;
  deleteModal.hidden = false;
  confirmDeleteBtn.focus();
}

function closeDeleteModal() {
  taskIdToDelete = null;
  deleteModal.hidden = true;
  confirmDeleteBtn.disabled = false;
  confirmDeleteBtn.textContent = "Yes, Delete";
  cancelDeleteBtn.disabled = false;
}

/**
 * DELETE: Permanently delete a task using DELETE /api/tasks/:id.
 */
async function confirmDeleteTask() {
  if (!taskIdToDelete) return;

  const idToRemove = taskIdToDelete;
  confirmDeleteBtn.disabled = true;
  cancelDeleteBtn.disabled = true;
  confirmDeleteBtn.textContent = "Deleting...";

  try {
    await apiRequest(`${API_BASE_URL}/${encodeURIComponent(idToRemove)}`, {
      method: "DELETE",
    });

    if (taskIdInput.value === idToRemove) {
      resetFormToCreateMode();
    }

    closeDeleteModal();
    showToast("Task deleted successfully.", "success");
    await loadTasks({ showLoader: false });
  } catch (error) {
    confirmDeleteBtn.disabled = false;
    cancelDeleteBtn.disabled = false;
    confirmDeleteBtn.textContent = "Yes, Delete";
    showToast(error.message, "error");
  }
}

// ---------------------------------------------------------------------------
// 7. Event Listeners
// ---------------------------------------------------------------------------

taskForm.addEventListener("submit", handleFormSubmit);

cancelEditBtn.addEventListener("click", () => {
  resetFormToCreateMode();
  showToast("Edit cancelled.", "success");
});

retryLoadBtn.addEventListener("click", () => loadTasks({ showLoader: true }));

// Clear field errors immediately as the user corrects inputs
titleInput.addEventListener("input", () => {
  if (titleInput.classList.contains("is-invalid")) {
    titleErrorEl.textContent = "";
    titleInput.classList.remove("is-invalid");
  }
});

descriptionInput.addEventListener("input", () => {
  if (descriptionInput.classList.contains("is-invalid")) {
    descriptionErrorEl.textContent = "";
    descriptionInput.classList.remove("is-invalid");
  }
});

dueDateInput.addEventListener("change", () => {
  if (dueDateInput.classList.contains("is-invalid")) {
    dueDateErrorEl.textContent = "";
    dueDateInput.classList.remove("is-invalid");
  }
});

// Event delegation on task list for Mark Done / Edit / Delete buttons
taskListEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".task-card");
  if (!card) return;

  const { taskId } = card.dataset;
  const { action } = button.dataset;

  if (action === "toggle-status") {
    handleToggleStatus(taskId, button);
  } else if (action === "edit") {
    startEditTask(taskId);
  } else if (action === "delete") {
    openDeleteModal(taskId);
  }
});

// Live search & status filter
searchInput.addEventListener("input", () => {
  if (!errorStateEl.hidden || !loadingStateEl.hidden) return;
  renderTasks();
});

statusFilter.addEventListener("change", () => {
  syncSidebarActiveState(statusFilter.value);
  if (!errorStateEl.hidden || !loadingStateEl.hidden) return;
  renderTasks();
});

clearFiltersBtn.addEventListener("click", () => {
  searchInput.value = "";
  statusFilter.value = "all";
  syncSidebarActiveState("all");
  renderTasks();
});

// Sidebar navigation links sync with filter & close mobile drawer
navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    const filterValue = link.dataset.filter;
    if (filterValue) {
      statusFilter.value = filterValue;
      navLinks.forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
      if (errorStateEl.hidden && loadingStateEl.hidden) {
        renderTasks();
      }
    }

    if (link.getAttribute("href") === "#task-form-section") {
      resetFormToCreateMode();
      window.setTimeout(() => titleInput.focus(), 150);
    }

    if (sidebarToggle) {
      sidebarToggle.checked = false;
    }
  });
});

addTaskHeaderBtn.addEventListener("click", () => {
  resetFormToCreateMode();
  window.setTimeout(() => titleInput.focus(), 150);
});

if (mobileAddTaskBtn) {
  mobileAddTaskBtn.addEventListener("click", () => {
    resetFormToCreateMode();
    window.setTimeout(() => titleInput.focus(), 150);
  });
}

// Delete confirmation modal events
cancelDeleteBtn.addEventListener("click", closeDeleteModal);
confirmDeleteBtn.addEventListener("click", confirmDeleteTask);

deleteModal.addEventListener("click", (event) => {
  if (event.target === deleteModal && !confirmDeleteBtn.disabled) {
    closeDeleteModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !deleteModal.hidden && !confirmDeleteBtn.disabled) {
    closeDeleteModal();
  }
});

// ---------------------------------------------------------------------------
// 8. Initialize Dashboard from Backend API
// ---------------------------------------------------------------------------
loadTasks({ showLoader: true });
