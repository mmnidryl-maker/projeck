import {
  getAll, putItem, deleteItem, clearAllUserData, exportDatabaseJSON, importDatabaseJSON,
  loginAccount, verifyAuthSession, clearAuthSession
} from './db.js';
import { loadSampleSeedData } from './seed.js';
import { requestNotificationPermission, triggerImmediateAlert, syncAndCheckNotifications, showInAppToast } from './notifications.js';
import { DAY_NAMES, toLocalDateStr, escapeHtml, getEffectiveClassesNext7Days } from './utils.js';
import { updateLiveClockAndHero, renderDashboard } from './views/dashboardView.js';
import { renderScheduleView, syncScheduleModalScopeUI, openAddScheduleModal, openEditScheduleModal } from './views/scheduleView.js';
import { renderTasksView, openTaskModal } from './views/tasksView.js';
import { renderNotesView, openNoteModal } from './views/notesView.js';
import { renderSettingsStatus } from './views/settingsView.js';

const state = {
  schedules: [], overrides: [], tasks: [], notes: [],
  selectedDay: new Date().getDay(),
  taskFilterStatus: 'all', taskFilterCourse: 'ALL', taskSearch: '',
  noteFilterCourse: 'ALL', noteSearch: ''
};

let intervalsStarted = false;

function showLoginScreen() {
  const loginEl = document.getElementById('loginScreen');
  const appEl = document.getElementById('appShell');
  if (loginEl) {
    loginEl.style.display = 'flex';
    loginEl.hidden = false;
  }
  if (appEl) appEl.hidden = true;
}

function showAppShell() {
  const loginEl = document.getElementById('loginScreen');
  const appEl = document.getElementById('appShell');
  if (loginEl) {
    loginEl.style.display = 'none';
    loginEl.hidden = true;
  }
  if (appEl) appEl.hidden = false;
}

function switchView(viewName) {
  document.querySelectorAll('.view-section').forEach((sec) => sec.classList.toggle('active', sec.id === `view-${viewName}`));
  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
}

function openModal(id) { const el = document.getElementById(id); if (el) el.hidden = false; }
function closeModal(id) { const el = document.getElementById(id); if (el) el.hidden = true; }

function refreshCourseDropdowns() {
  const courseSet = new Set();
  state.schedules.forEach((s) => s.courseName && courseSet.add(s.courseName.trim()));
  state.tasks.forEach((t) => t.courseName && courseSet.add(t.courseName.trim()));
  state.notes.forEach((n) => n.courseName && courseSet.add(n.courseName.trim()));
  const sorted = Array.from(courseSet).sort((a, b) => a.localeCompare(b));

  const datalist = document.getElementById('courseSuggestions');
  if (datalist) datalist.innerHTML = sorted.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('');

  for (const [elId, key] of [['taskCourseFilter', 'taskFilterCourse'], ['noteCourseFilter', 'noteFilterCourse']]) {
    const el = document.getElementById(elId);
    if (!el) continue;
    const cur = state[key];
    el.innerHTML = `<option value="ALL">Semua Mata Kuliah</option>` + sorted.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    el.value = sorted.includes(cur) ? cur : 'ALL';
  }
}

function renderAllViews() {
  renderDashboard(state);
  renderScheduleView(state);
  renderTasksView(state);
  renderNotesView(state);
  renderSettingsStatus();
}

async function reloadAllState() {
  const [schedules, overrides, tasks, notes] = await Promise.all([
    getAll('schedules'), getAll('overrides'), getAll('tasks'), getAll('notes')
  ]);
  state.schedules = schedules; state.overrides = overrides;
  state.tasks = tasks; state.notes = notes;

  refreshCourseDropdowns();
  renderAllViews();
  await syncAndCheckNotifications(getEffectiveClassesNext7Days(state), state.tasks);
}

async function enterAuthenticatedApp() {
  showAppShell();
  await reloadAllState();
  updateLiveClockAndHero(state);
  if (!intervalsStarted) {
    intervalsStarted = true;
    setInterval(() => updateLiveClockAndHero(state), 1000);
    setInterval(() => syncAndCheckNotifications(getEffectiveClassesNext7Days(state), state.tasks), 20000);
  }
}

function bindEvents() {
  // Login & Logout Events
  document.getElementById('formLogin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginErrorMsg');
    const submitBtn = document.getElementById('btnLoginSubmit');
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memverifikasi...';

    try {
      const username = document.getElementById('loginUsername').value;
      const password = document.getElementById('loginPassword').value;
      await loginAccount(username, password);
      document.getElementById('loginPassword').value = '';
      await enterAuthenticatedApp();
      showInAppToast('Login Berhasil', `Selamat datang kembali, ${username}!`);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Masuk ke Dashboard';
    }
  });

  const handleLogout = () => {
    clearAuthSession();
    showLoginScreen();
  };
  document.getElementById('btnDesktopLogout')?.addEventListener('click', handleLogout);
  document.getElementById('btnMobileLogout')?.addEventListener('click', handleLogout);
  window.addEventListener('akademikku:unauthorized', handleLogout);

  // Navigation Events
  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));

  document.querySelectorAll('[data-goto]').forEach((el) => {
    const handleNavigate = () => {
      if (el.dataset.taskFilter) {
        state.taskFilterStatus = el.dataset.taskFilter;
        renderTasksView(state);
      }
      switchView(el.dataset.goto);
    };
    el.addEventListener('click', handleNavigate);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNavigate();
      }
    });
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', () => closeModal(btn.dataset.closeModal)));

  document.getElementById('btnDashAddTask').addEventListener('click', () => openTaskModal(state, null, openModal));
  document.getElementById('btnDashAddNote').addEventListener('click', () => openNoteModal(state, null, openModal));

  document.querySelectorAll('#scheduleDayTabs .day-tab').forEach((btn) => {
    btn.addEventListener('click', () => { state.selectedDay = Number(btn.dataset.day); renderScheduleView(state); });
  });
  document.getElementById('btnOpenAddSchedule').addEventListener('click', () => openAddScheduleModal(state, openModal));
  document.querySelectorAll('input[name="schEditScope"]').forEach((r) => r.addEventListener('change', syncScheduleModalScopeUI));
  document.getElementById('schIsCanceled').addEventListener('change', syncScheduleModalScopeUI);

  document.getElementById('formSchedule').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const id = document.getElementById('schId').value;
      const scope = document.querySelector('input[name="schEditScope"]:checked')?.value || 'permanent';
      const courseName = document.getElementById('schCourseName').value.trim();
      const courseCode = document.getElementById('schCourseCode').value.trim();
      const dayOfWeek = Number(document.getElementById('schDayOfWeek').value);
      const room = document.getElementById('schRoom').value.trim();
      const startTime = document.getElementById('schStartTime').value;
      const endTime = document.getElementById('schEndTime').value;
      const lecturer = document.getElementById('schLecturer').value.trim();

      if (id && scope === 'once') {
        const originalDate = document.getElementById('schOriginalDate').value;
        const isCanceled = document.getElementById('schIsCanceled').checked;
        const targetDate = isCanceled ? originalDate : (document.getElementById('schTargetDate').value || originalDate);
        const reason = document.getElementById('schOverrideReason').value.trim();
        if (!originalDate) { alert('Pilih tanggal kelas asli yang diganti.'); return; }

        const existing = state.overrides.find((o) => o.scheduleId === id && o.originalDate === originalDate);
        if (existing) await deleteItem('overrides', existing.id);

        await putItem('overrides', {
          id: `ovr_${Date.now()}`, scheduleId: id, originalDate, targetDate, isCanceled,
          courseName, courseCode, startTime, endTime, room, lecturer,
          reason: reason || (isCanceled ? 'Kelas diliburkan sementara' : 'Perubahan jadwal sementara')
        });
        showInAppToast('Jadwal Sementara Disimpan', `${courseName} disesuaikan khusus tanggal ${targetDate}.`);
      } else {
        await putItem('schedules', { id: id || `sch_${Date.now()}`, courseName, courseCode, dayOfWeek, startTime, endTime, room, lecturer });
        if (id) {
          const relatedOverrides = state.overrides.filter((o) => o.scheduleId === id);
          for (const ovr of relatedOverrides) await deleteItem('overrides', ovr.id);
        }
        state.selectedDay = dayOfWeek;
        showInAppToast('Jadwal Rutin Tersimpan', `${courseName} (${DAY_NAMES[dayOfWeek]}, ${startTime}–${endTime}).`);
      }
      closeModal('modalSchedule');
      await reloadAllState();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btnOpenAddTask').addEventListener('click', () => openTaskModal(state, null, openModal));
  document.querySelectorAll('#taskStatusFilters .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => { state.taskFilterStatus = btn.dataset.filter; renderTasksView(state); });
  });
  document.getElementById('taskCourseFilter').addEventListener('change', (e) => { state.taskFilterCourse = e.target.value; renderTasksView(state); });
  document.getElementById('taskSearchInput').addEventListener('input', (e) => { state.taskSearch = e.target.value; renderTasksView(state); });

  document.getElementById('formTask').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const id = document.getElementById('taskId').value;
      const existing = id ? state.tasks.find((t) => t.id === id) : null;
      const record = {
        id: id || `tsk_${Date.now()}`,
        title: document.getElementById('taskTitle').value.trim(),
        courseName: document.getElementById('taskCourse').value.trim(),
        priority: document.getElementById('taskPriority').value,
        deadline: document.getElementById('taskDeadline').value,
        description: document.getElementById('taskDescription').value.trim(),
        completed: existing ? existing.completed : false,
        completedAt: existing ? existing.completedAt : null,
        createdAt: existing ? existing.createdAt : new Date().toISOString()
      };
      await putItem('tasks', record);
      closeModal('modalTask');
      showInAppToast('Tugas Tersimpan', `${record.title} berhasil disimpan.`);
      await reloadAllState();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btnOpenAddNote').addEventListener('click', () => openNoteModal(state, null, openModal));
  document.getElementById('noteCourseFilter').addEventListener('change', (e) => { state.noteFilterCourse = e.target.value; renderNotesView(state); });
  document.getElementById('noteSearchInput').addEventListener('input', (e) => { state.noteSearch = e.target.value; renderNotesView(state); });

  document.getElementById('formNote').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const id = document.getElementById('noteId').value;
      const record = {
        id: id || `note_${Date.now()}`,
        courseName: document.getElementById('noteCourse').value.trim(),
        sessionDate: document.getElementById('noteDate').value,
        topic: document.getElementById('noteTopic').value.trim(),
        content: document.getElementById('noteContent').value.trim(),
        keyTakeaways: document.getElementById('noteTakeaways').value.trim(),
        updatedAt: new Date().toISOString()
      };
      await putItem('notes', record);
      closeModal('modalNote');
      showInAppToast('Notulensi Tersimpan', `Catatan "${record.topic}" berhasil disimpan.`);
      await reloadAllState();
    } catch (err) {
      alert(err.message);
    }
  });

  document.body.addEventListener('click', async (e) => {
    try {
      const editSch = e.target.closest('[data-edit-schedule]');
      if (editSch) return openEditScheduleModal(state, editSch.dataset.editSchedule, editSch.dataset.occDate, openModal);

      const delSch = e.target.closest('[data-delete-schedule]');
      if (delSch && confirm('Hapus jadwal mata kuliah rutin ini secara permanen?')) {
        await deleteItem('schedules', delSch.dataset.deleteSchedule);
        return reloadAllState();
      }

      const delOvr = e.target.closest('[data-delete-override]');
      if (delOvr) {
        await deleteItem('overrides', delOvr.dataset.deleteOverride);
        showInAppToast('Jadwal Dikembalikan', 'Perubahan sementara dihapus, jadwal kembali normal.');
        return reloadAllState();
      }

      const editTask = e.target.closest('[data-edit-task]');
      if (editTask) return openTaskModal(state, editTask.dataset.editTask, openModal);

      const delTask = e.target.closest('[data-delete-task]');
      if (delTask && confirm('Hapus tugas ini?')) {
        await deleteItem('tasks', delTask.dataset.deleteTask);
        return reloadAllState();
      }

      const editNote = e.target.closest('[data-edit-note]');
      if (editNote) return openNoteModal(state, editNote.dataset.editNote, openModal);

      const delNote = e.target.closest('[data-delete-note]');
      if (delNote && confirm('Hapus notulensi ini?')) {
        await deleteItem('notes', delNote.dataset.deleteNote);
        return reloadAllState();
      }
    } catch (err) {
      alert(err.message);
    }
  });

  document.body.addEventListener('change', async (e) => {
    const toggleCb = e.target.closest('[data-toggle-task]');
    if (!toggleCb) return;
    const task = state.tasks.find((t) => t.id === toggleCb.dataset.toggleTask);
    if (!task) return;
    task.completed = toggleCb.checked;
    task.completedAt = task.completed ? new Date().toISOString() : null;
    try {
      await putItem('tasks', task);
      showInAppToast(task.completed ? 'Tugas Selesai!' : 'Status Diperbarui', `"${task.title}" ditandai ${task.completed ? 'sudah dikerjakan' : 'belum selesai'}.`);
      await reloadAllState();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btnExportJson')?.addEventListener('click', async () => {
    const payload = await exportDatabaseJSON();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `AkademikKu_Backup_${toLocalDateStr(new Date())}.json`; a.click();
    URL.revokeObjectURL(url);
    showInAppToast('Export Berhasil', 'File backup JSON siap dipindahkan ke HP/APK.');
  });

  document.getElementById('inputImportJson')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const summary = await importDatabaseJSON(JSON.parse(await file.text()));
      await reloadAllState();
      showInAppToast('Import Berhasil', `Memulihkan ${summary.schedules} jadwal, ${summary.tasks} tugas, dan ${summary.notes} notulensi.`);
    } catch (err) { alert(`Gagal mengimpor JSON: ${err.message}`); }
    finally { e.target.value = ''; }
  });

  document.getElementById('btnLoadSeedData')?.addEventListener('click', async () => {
    if (confirm('Muat data contoh? Data yang ada saat ini akan diganti dengan data contoh.')) {
      try {
        await loadSampleSeedData(); await reloadAllState(); switchView('dashboard');
        showInAppToast('Data Contoh Dimuat', 'Silakan cek jadwal hari ini, perubahan sementara, tugas, dan notulensi.');
      } catch (err) { alert(err.message); }
    }
  });

  document.getElementById('btnClearAllData')?.addEventListener('click', async () => {
    if (confirm('Yakin ingin menghapus seluruh jadwal, tugas, dan notulensi?')) {
      try {
        await clearAllUserData(); await reloadAllState();
        showInAppToast('Data Dibersihkan', 'Seluruh penyimpanan telah dikosongkan.');
      } catch (err) { alert(err.message); }
    }
  });

  const handleTestNotif = async () => {
    await requestNotificationPermission();
    renderSettingsStatus();
    await triggerImmediateAlert('Pengingat H-45 Menit: Pemrograman Web Back-End', 'Kelas dimulai pukul 08:00 di Lab Komputer 2. Ini adalah simulasi pengingat otomatis.', true);
  };
  document.getElementById('btnSettingsTestNotif')?.addEventListener('click', handleTestNotif);

  document.getElementById('btnRequestNotifPerm')?.addEventListener('click', async () => {
    const granted = await requestNotificationPermission();
    renderSettingsStatus();
    showInAppToast(granted ? 'Notifikasi Diizinkan' : 'Izin Belum Aktif', granted ? 'Pengingat H-45 menit sebelum kelas & deadline tugas aktif.' : 'Banner dalam aplikasi tetap aktif meskipun notifikasi OS diblokir.');
  });
}

async function initApp() {
  bindEvents();
  const isAuthenticated = await verifyAuthSession();
  if (isAuthenticated) {
    await enterAuthenticatedApp();
  } else {
    showLoginScreen();
  }
}

initApp();