import {
  DAY_NAMES, MONTH_NAMES, pad, toLocalDateStr,
  formatReadableDate, getEffectiveClassesForDate
} from '../utils.js';
import { createScheduleCardHtml } from './scheduleView.js';
import { createTaskCardHtml } from './tasksView.js';

export function updateLiveClockAndHero(state) {
  const now = new Date();
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const dateStrLong = `${DAY_NAMES[now.getDay()]}, ${now.getDate()} ${MONTH_NAMES[now.getMonth()]} ${now.getFullYear()}`;

  const clockEl = document.getElementById('liveClock');
  const dateEl = document.getElementById('liveDate');
  const mobileDateEl = document.getElementById('mobileDateLabel');

  if (clockEl) clockEl.textContent = timeStr;
  if (dateEl) dateEl.textContent = dateStrLong;
  if (mobileDateEl) {
    mobileDateEl.textContent = `${DAY_NAMES[now.getDay()]}, ${now.getDate()} ${MONTH_NAMES[now.getMonth()].slice(0, 3)}`;
  }

  const todayClasses = getEffectiveClassesForDate(state, toLocalDateStr(now));
  const heroBox = document.getElementById('heroNextClass');
  const tagEl = document.getElementById('heroClassTag');
  const nameEl = document.getElementById('heroClassName');
  const metaEl = document.getElementById('heroClassMeta');
  const cdLabelEl = document.getElementById('heroCountdownLabel');
  const cdValEl = document.getElementById('heroCountdownValue');
  if (!heroBox) return;

  let activeOrNext = null;
  let mode = 'none';

  for (const cls of todayClasses) {
    const [sh, sm] = cls.startTime.split(':').map(Number);
    const [eh, em] = cls.endTime.split(':').map(Number);
    const startDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), sh, sm, 0);
    const endDt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), eh, em, 0);

    if (now >= startDt && now <= endDt) { activeOrNext = { cls, startDt, endDt }; mode = 'ongoing'; break; }
    if (now < startDt) { activeOrNext = { cls, startDt, endDt }; mode = 'upcoming'; break; }
  }

  heroBox.classList.remove('urgent-h45');
  if (!activeOrNext) {
    tagEl.textContent = 'JADWAL HARI INI';
    nameEl.textContent = todayClasses.length > 0
      ? 'Semua mata kuliah hari ini sudah selesai!'
      : 'Tidak ada jadwal mata kuliah hari ini';
    metaEl.textContent = 'Gunakan waktu luang untuk mencicil tugas atau merapikan notulensi kuliah.';
    cdLabelEl.textContent = 'STATUS';
    cdValEl.textContent = 'Selesai';
    return;
  }

  const { cls, startDt, endDt } = activeOrNext;
  const overrideBadge = cls.isOverride ? ' • [Jadwal Pengganti]' : '';

  if (mode === 'ongoing') {
    const remMins = Math.ceil(Math.max(0, endDt - now) / 60000);
    tagEl.textContent = 'SEDANG BERLANGSUNG';
    nameEl.textContent = `${cls.courseName}${overrideBadge}`;
    metaEl.textContent = `Ruang ${cls.room} • Pukul ${cls.startTime} – ${cls.endTime}${cls.lecturer ? ` • ${cls.lecturer}` : ''}`;
    cdLabelEl.textContent = 'SISA WAKTU';
    cdValEl.textContent = `${remMins} mnt`;
  } else {
    const totalMins = Math.floor(Math.max(0, startDt - now) / 60000);
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    if (totalMins <= 45) {
      heroBox.classList.add('urgent-h45');
      tagEl.textContent = 'PENGINGAT H-45 MENIT!';
    } else {
      tagEl.textContent = 'KELAS BERIKUTNYA HARI INI';
    }
    nameEl.textContent = `${cls.courseName}${overrideBadge}`;
    metaEl.textContent = `Ruang ${cls.room} • Pukul ${cls.startTime} – ${cls.endTime}${cls.lecturer ? ` • ${cls.lecturer}` : ''}`;
    cdLabelEl.textContent = 'MULAI DALAM';
    cdValEl.textContent = hrs > 0 ? `${hrs}j ${mins}m` : `${mins} mnt`;
  }
}

export function renderDashboard(state) {
  const now = new Date();
  const todayStr = toLocalDateStr(now);
  const todayClasses = getEffectiveClassesForDate(state, todayStr);

  const pendingTasks = state.tasks
    .filter((t) => !t.completed)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
  const completedTasks = state.tasks.filter((t) => t.completed);
  const pct = state.tasks.length > 0 ? Math.round((completedTasks.length / state.tasks.length) * 100) : 0;
  const urgentCount = pendingTasks.filter((t) => new Date(t.deadline).getTime() - now.getTime() <= 86400000).length;

  document.getElementById('statPendingTasks').textContent = pendingTasks.length;
  document.getElementById('statUrgentBadge').textContent = `${urgentCount} Mendesak`;
  document.getElementById('statCompletedTasks').textContent = completedTasks.length;
  document.getElementById('statCompletionPct').textContent = `${pct}%`;
  document.getElementById('statProgressFill').style.width = `${pct}%`;
  document.getElementById('statTodayClasses').textContent = todayClasses.length;
  document.getElementById('statOverrideCount').textContent = `${todayClasses.filter((c) => c.isOverride).length} Perubahan`;
  document.getElementById('statTotalNotes').textContent = state.notes.length;

  const navBadge = document.getElementById('navPendingBadge');
  if (navBadge) navBadge.textContent = pendingTasks.length;
  document.getElementById('todayScheduleSubtitle').textContent = formatReadableDate(todayStr);

  const dashSchedEl = document.getElementById('dashTodayScheduleList');
  dashSchedEl.innerHTML = todayClasses.length === 0
    ? `<div class="empty-state">Tidak ada jadwal kelas hari ini. Klik "Kelola Jadwal" untuk mengatur jadwal matkul.</div>`
    : todayClasses.map((cls) => createScheduleCardHtml(cls, todayStr, false)).join('');

  const dashTaskEl = document.getElementById('dashPendingTaskList');
  dashTaskEl.innerHTML = pendingTasks.length === 0
    ? `<div class="empty-state">Semua tugas beres! Klik "+ Tugas Baru" jika ada tugas baru dari dosen.</div>`
    : pendingTasks.slice(0, 5).map((t) => createTaskCardHtml(t, false)).join('');
}