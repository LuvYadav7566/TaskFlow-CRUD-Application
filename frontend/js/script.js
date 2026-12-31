/*
 * TaskFlow - Frontend JavaScript (Day 2)
 * --------------------------------------
 * Handles dynamic task rendering, Add/Edit/Delete UI interactions,
 * status toggling, live search, status filtering, sidebar sync,
 * form validation, delete confirmation modal, and toast notifications.
 *
 * NOTE: Tasks are stored in a temporary in-memory JavaScript array for Day 2.
 * On Day 4, we will replace these in-memory actions with Fetch API calls
 * connected to the Express + MongoDB Atlas backend (no localStorage needed!).
 */

// ---------------------------------------------------------------------------
// 1. Initial Sample Tasks (Replaced by GET /api/tasks on Day 4)
// ---------------------------------------------------------------------------
let tasks = [
  {
    id: "task-1",
    title: "Build Express REST API endpoints",
    description:
      "Set up Express Router and implement GET, POST, PUT, and DELETE routes for task management.",
    priority: "High",
    status: "Pending",
    dueDate: "2027-01-02",
    createdAt: "2026-12-30T09:30:00.000Z",
  },
  {
    id: "task-2",
    title: "Test search and status filtering",
    description:
      "Verify that typing in the search bar and changing the status dropdown updates task cards immediately.",
    priority: "Medium",
    status: "Pending",
    dueDate: "2027-01-03",
    createdAt: "2026-12-30T10:15:00.000Z",
  },
  {
    id: "task-3",
    title: "Design minimal light dashboard UI",
    description:
      "Use warm paper neutrals and a muted pine accent for a calm, readable, and professional layout.",
    priority: "High",
    status: "Completed",
    dueDate: "2026-12-31",
    createdAt: "2026-12-30T08:00:00.000Z",
  },
  {
    id: "task-4",
    title: "Initialize Git repository and folders",
    description:
      "Organize frontend and backend directories and configure .gitignore to protect secrets and node_modules.",
    priority: "Low",
    status: "Completed",
    dueDate: "2026-12-30",
    createdAt: "2026-12-30T07:20:00.000Z",
  },
];

// Tracks which task is currently pending deletion in the confirmation modal
let taskIdToDelete = null;

// Simple counter for unique in-memory IDs until MongoDB ObjectIds arrive on Day 4
let nextTempId = 5;

// ---------------------------------------------------------------------------
// 2. DOM Element References
// ---------------------------------------------------------------------------
const taskListEl = document.getElementById("task-list");
const emptyStateEl = document.getElementById("empty-state");
const emptyStateTitleEl = document.getElementById("empty-state-title");
const emptyStateTextEl = document.getElementById("empty-state-text");
const clearFiltersBtn = document.getElementById("clear-filters-btn");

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
// 3. Helper Functions (Formatting, Security & Notifications)
// ---------------------------------------------------------------------------

/**
 * Escapes HTML special characters so user-entered text can never inject scripts (XSS protection).
 */
function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Formats a YYYY-MM-DD date string into a readable format like "Jan 02, 2027".
 */
function formatDueDate(dateString) {
  if (!dateString) return "No due date";
  const parsed = new Date(`${dateString}T00:00:00`);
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
  }, 3000);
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
 * Builds the HTML markup for one task card.
 */
function createTaskCardMarkup(task) {
  const isCompleted = task.status === "Completed";
  const priorityClass = `priority-${task.priority.toLowerCase()}`;
  const statusClass = isCompleted ? "status-completed" : "status-pending";
  const safeTitle = escapeHtml(task.title);
  const safeDescription = task.description
    ? escapeHtml(task.description)
    : "No description added.";
  const descriptionClass = task.description
    ? "task-description"
    : "task-description is-empty";

  return `
    <article class="task-card ${isCompleted ? "is-completed" : ""}" data-task-id="${escapeHtml(task.id)}">
      <div class="task-card-top">
        <div class="task-badges">
          <span class="badge ${priorityClass}">
            <span class="badge-dot"></span>
            ${escapeHtml(task.priority)} Priority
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
    emptyStateEl.hidden = false;

    if (tasks.length === 0) {
      emptyStateTitleEl.textContent = "No tasks yet";
      emptyStateTextEl.textContent =
        "Your workspace is clean. Add your first task using the form to get started.";
      clearFiltersBtn.hidden = true;
    } else if (hasActiveFilters) {
      emptyStateTitleEl.textContent = "No matching tasks";
      emptyStateTextEl.textContent =
        "Try a different keyword or switch the status filter.";
      clearFiltersBtn.hidden = false;
    }
    return;
  }

  emptyStateEl.hidden = true;
  taskListEl.innerHTML = filtered.map(createTaskCardMarkup).join("");
}

/**
 * Highlights the active sidebar link to match the selected status filter.
 */
function syncSidebarActiveState(filterValue) {
  navLinks.forEach((link) => {
    const linkFilter = link.dataset.filter;
    if (!linkFilter) return;

    const isMatch = linkFilter === filterValue;
    link.classList.toggle("active", isMatch);
  });

  // Avoid highlighting both "Dashboard" and "All Tasks" simultaneously
  if (filterValue === "all") {
    const dashboardLink = document.querySelector('.nav-link[href="#dashboard-top"]');
    const allTasksLink = document.querySelector('.nav-link[href="#tasks-section"][data-filter="all"]');
    if (dashboardLink && allTasksLink) {
      dashboardLink.classList.add("active");
      allTasksLink.classList.remove("active");
    }
  }
}

// ---------------------------------------------------------------------------
// 5. Form Validation & Edit Mode
// ---------------------------------------------------------------------------

/**
 * Clears all inline validation error messages and red border styles.
 */
function clearValidationErrors() {
  titleErrorEl.textContent = "";
  descriptionErrorEl.textContent = "";
  dueDateErrorEl.textContent = "";

  titleInput.classList.remove("is-invalid");
  descriptionInput.classList.remove("is-invalid");
  dueDateInput.classList.remove("is-invalid");
}

/**
 * Validates form inputs before creating or updating a task.
 * Returns true when valid, false when there are errors.
 */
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

/**
 * Switches the form into Create mode and clears all inputs.
 */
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

/**
 * Loads an existing task into the form so the user can edit it.
 */
function startEditTask(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  clearValidationErrors();
  taskIdInput.value = task.id;
  titleInput.value = task.title;
  descriptionInput.value = task.description;
  priorityInput.value = task.priority;
  statusInput.value = task.status;
  dueDateInput.value = task.dueDate || "";

  formPanelEl.classList.add("is-editing");
  formHeadingEl.textContent = "Edit Task";
  formSubtitleEl.textContent = "Update the task details and save your changes.";
  submitTaskBtn.textContent = "Update Task";
  cancelEditBtn.hidden = false;

  formPanelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  titleInput.focus();
}

// ---------------------------------------------------------------------------
// 6. Task CRUD Handlers (In-Memory for Day 2; Fetch API on Day 4)
// ---------------------------------------------------------------------------

function handleFormSubmit(event) {
  event.preventDefault();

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
    dueDate: dueDateInput.value,
  };

  if (editingId) {
    // Update existing task
    const index = tasks.findIndex((item) => item.id === editingId);
    if (index !== -1) {
      tasks[index] = { ...tasks[index], ...taskData };
      showToast("Task updated successfully.", "success");
    }
  } else {
    // Create new task at the top of the list
    const newTask = {
      id: `task-${nextTempId++}`,
      ...taskData,
      createdAt: new Date().toISOString(),
    };
    tasks.unshift(newTask);
    showToast("Task created successfully.", "success");
  }

  resetFormToCreateMode();
  renderTasks();
}

function handleToggleStatus(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  task.status = task.status === "Pending" ? "Completed" : "Pending";
  showToast(
    task.status === "Completed"
      ? "Task marked as completed."
      : "Task reopened as pending.",
    "success"
  );
  renderTasks();
}

function openDeleteModal(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;

  taskIdToDelete = task.id;
  deleteTaskNameEl.textContent = `"${task.title}"`;
  deleteModal.hidden = false;
  confirmDeleteBtn.focus();
}

function closeDeleteModal() {
  taskIdToDelete = null;
  deleteModal.hidden = true;
}

function confirmDeleteTask() {
  if (!taskIdToDelete) return;

  tasks = tasks.filter((item) => item.id !== taskIdToDelete);

  // If the user deleted the task they were currently editing, reset the form
  if (taskIdInput.value === taskIdToDelete) {
    resetFormToCreateMode();
  }

  closeDeleteModal();
  renderTasks();
  showToast("Task deleted.", "success");
}

// ---------------------------------------------------------------------------
// 7. Event Listeners
// ---------------------------------------------------------------------------

// Form submit & cancel edit
taskForm.addEventListener("submit", handleFormSubmit);
cancelEditBtn.addEventListener("click", () => {
  resetFormToCreateMode();
  showToast("Edit cancelled.", "success");
});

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
    handleToggleStatus(taskId);
  } else if (action === "edit") {
    startEditTask(taskId);
  } else if (action === "delete") {
    openDeleteModal(taskId);
  }
});

// Live search & status filter
searchInput.addEventListener("input", renderTasks);
statusFilter.addEventListener("change", () => {
  syncSidebarActiveState(statusFilter.value);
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
      renderTasks();
    }

    if (link.getAttribute("href") === "#task-form-section") {
      resetFormToCreateMode();
      window.setTimeout(() => titleInput.focus(), 150);
    }

    // Close drawer automatically on mobile screens
    if (sidebarToggle) {
      sidebarToggle.checked = false;
    }
  });
});

// Header "Add Task" button focuses the title input neatly
addTaskHeaderBtn.addEventListener("click", () => {
  resetFormToCreateMode();
  window.setTimeout(() => titleInput.focus(), 150);
});

// Delete confirmation modal events
cancelDeleteBtn.addEventListener("click", closeDeleteModal);
confirmDeleteBtn.addEventListener("click", confirmDeleteTask);

deleteModal.addEventListener("click", (event) => {
  if (event.target === deleteModal) {
    closeDeleteModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !deleteModal.hidden) {
    closeDeleteModal();
  }
});

// ---------------------------------------------------------------------------
// 8. Initialize Dashboard on Page Load
// ---------------------------------------------------------------------------
renderTasks();
