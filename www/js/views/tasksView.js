import { toLocalDateStr, formatDeadlineDisplay, escapeHtml } from '../utils.js';

export function createTaskCardHtml(task, showEditDelete) {
  const diffHrs = (new Date(task.deadline).getTime() - Date.now()) / 3600000;
  let statusBadge = '';
  if (task.completed) statusBadge = `<span class="badge badge-brown">Selesai</span>`;
  else if (diffHrs < 0) statusBadge = `<span class="badge badge-red">Terlewat!</span>`;
  else if (diffHrs <= 24) statusBadge = `<span class="badge badge-red">Mendesak (&lt; 24j)</span>`;
  else if (task.priority === 'high') statusBadge = `<span class="badge badge-orange">Prioritas Tinggi</span>`;

  const actionsHtml = showEditDelete ? `
    <div class="item-actions">
      <button class="btn btn-sm btn-outline-brown" data-edit-task="${task.id}">Edit</button>
      <button class="btn btn-sm btn-red" data-delete-task="${task.id}">Hapus</button>
    </div>` : '';

  return `
    <div class="task-item ${task.completed ? 'completed' : ''}">
      <input type="checkbox" class="task-checkbox" data-toggle-task="${task.id}" ${task.completed ? 'checked' : ''} />
      <div class="task-body">
        <div class="task-head">
          <span class="task-title">${escapeHtml(task.title)}</span>
          <span class="badge badge-cream">${escapeHtml(task.courseName)}</span>
          ${statusBadge}
        </div>
        ${task.description ? `<p class="task-desc">${escapeHtml(task.description)}</p>` : ''}
        <div class="task-foot"><span>Deadline: ${formatDeadlineDisplay(task.deadline)}</span></div>
      </div>
      ${actionsHtml}
    </div>`;
}

export function renderTasksView(state) {
  document.querySelectorAll('#taskStatusFilters .filter-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === state.taskFilterStatus);
  });

  const q = state.taskSearch.toLowerCase().trim();
  const filtered = state.tasks
    .filter((t) => {
      if (state.taskFilterStatus === 'pending' && t.completed) return false;
      if (state.taskFilterStatus === 'completed' && !t.completed) return false;
      if (state.taskFilterCourse !== 'ALL' && t.courseName !== state.taskFilterCourse) return false;
      if (q && !t.title.toLowerCase().includes(q) && !(t.description || '').toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => (a.completed !== b.completed ? (a.completed ? 1 : -1) : new Date(a.deadline) - new Date(b.deadline)));

  const container = document.getElementById('tasksFullList');
  container.innerHTML = filtered.length === 0
    ? `<div class="empty-state">Tidak ada tugas yang sesuai filter saat ini.</div>`
    : filtered.map((t) => createTaskCardHtml(t, true)).join('');
}

export function openTaskModal(state, taskId = null, openModal) {
  document.getElementById('formTask').reset();
  if (!taskId) {
    document.getElementById('modalTaskTitle').textContent = 'Tambah Tugas Baru';
    document.getElementById('taskId').value = '';
    const tomorrow = new Date(Date.now() + 86400000);
    document.getElementById('taskDeadline').value = `${toLocalDateStr(tomorrow)}T23:59`;
  } else {
    const t = state.tasks.find((item) => item.id === taskId);
    if (!t) return;
    document.getElementById('modalTaskTitle').textContent = 'Edit Tugas';
    document.getElementById('taskId').value = t.id;
    document.getElementById('taskTitle').value = t.title;
    document.getElementById('taskCourse').value = t.courseName;
    document.getElementById('taskPriority').value = t.priority || 'normal';
    document.getElementById('taskDeadline').value = t.deadline;
    document.getElementById('taskDescription').value = t.description || '';
  }
  openModal('modalTask');
}