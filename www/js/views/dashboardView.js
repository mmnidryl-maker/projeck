import {
  DAY_NAMES, MONTH_NAMES, pad, toLocalDateStr,
  formatReadableDate, getEffectiveClassesForDate
} from '../utils.js';
import { createScheduleCardHtml } from './scheduleView.js';
import { createTaskCardHtml } from './tasksView.js';

const DISMISSED_H45_KEY = 'akademikku_dismissed_h45';

function getDismissedH45() {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_H45_KEY) || '{}');
  } catch {
    return {};
  }
}

function dismissH45Alert(alertKey) {
  const data = getDismissedH45();
  data[alertKey] = true;
  localStorage.setItem(DISMISSED_H45_KEY, JSON.stringify(data));
}

function attachHeroSwipeAndDismiss(heroBox) {
  if (heroBox.dataset.swipeBound === 'true') return;
  heroBox.dataset.swipeBound = 'true';

  let startX = 0;
  let currentX = 0;
  let isSwiping = false;

  const triggerDismiss = () => {
    const activeKey = heroBox.dataset.h45Key;
    if (!activeKey || !heroBox.classList.contains('urgent-h45')) return;

    heroBox.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
    heroBox.style.transform = `translateX(${currentX < 0 ? '-110%' : '110%'})`;
    heroBox.style.opacity = '0';

    setTimeout(() => {
      dismissH45Alert(activeKey);
      heroBox.classList.remove('urgent-h45');
      heroBox.style.transition = '';
      heroBox.style.transform = '';
      heroBox.style.opacity = '';
      const btn = document.getElementById('dismissH45Btn');
      if (btn) btn.remove();
    }, 220);
  };

  heroBox.addEventListener('touchstart', (e) => {
    if (!heroBox.classList.contains('urgent-h45')) return;
    startX = e.touches[0].clientX;
    currentX = 0;
    isSwiping = true;
    heroBox.style.transition = 'none';
  }, { passive: true });

  heroBox.addEventListener('touchmove', (e) => {
    if (!isSwiping) return;
    currentX = e.touches[0].clientX - startX;
    heroBox.style.transform = `translateX(${currentX}px)`;
    heroBox.style.opacity = `${Math.max(0.35, 1 - Math.abs(currentX) / 220)}`;
  }, { passive: true });

  heroBox.addEventListener('touchend', () => {
    if (!isSwiping) return;
    isSwiping = false;
    if (Math.abs(currentX) > 85) {
      triggerDismiss();
    } else {
      heroBox.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
      heroBox.style.transform = '';
      heroBox.style.opacity = '';
    }
  });

  heroBox.triggerH45Dismiss = triggerDismiss;
}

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

  const todayStr = toLocalDateStr(now);
  const todayClasses = getEffectiveClassesForDate(state, todayStr);
  const heroBox = document.getElementById('heroNextClass');
  const tagEl = document.getElementById('heroClassTag');
  const nameEl = document.getElementById('heroClassName');
  const metaEl = document.getElementById('heroClassMeta');
  const cdLabelEl = document.getElementById('heroCountdownLabel');
  const cdValEl = document.getElementById('heroCountdownValue');
  if (!heroBox) return;

  attachHeroSwipeAndDismiss(heroBox);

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

  const existingBtn = document.getElementById('dismissH45Btn');

  if (!activeOrNext) {
    heroBox.classList.remove('urgent-h45');
    delete heroBox.dataset.h45Key;
    if (existingBtn) existingBtn.remove();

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
    heroBox.classList.remove('urgent-h45');
    delete heroBox.dataset.h45Key;
    if (existingBtn) existingBtn.remove();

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
    const h45Key = `${todayStr}_${cls.id || cls.courseName}_${cls.startTime}`;
    const isDismissed = Boolean(getDismissedH45()[h45Key]);

    if (totalMins <= 45 && !isDismissed) {
      heroBox.classList.add('urgent-h45');
      heroBox.dataset.h45Key = h45Key;
      tagEl.textContent = 'PENGINGAT H-45 MENIT!';

      if (!existingBtn && tagEl.parentElement) {
        const btn = document.createElement('button');
        btn.id = 'dismissH45Btn';
        btn.type = 'button';
        btn.textContent = '✕ Tutup';
        btn.title = 'Hilangkan pengingat H-45 menit';
        btn.style.cssText = 'margin-left:8px;padding:2px 8px;font-size:11px;font-weight:600;border-radius:999px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          heroBox.triggerH45Dismiss?.();
        });
        tagEl.insertAdjacentElement('afterend', btn);
      }
    } else {
      heroBox.classList.remove('urgent-h45');
      delete heroBox.dataset.h45Key;
      if (existingBtn) existingBtn.remove();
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