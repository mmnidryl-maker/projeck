import {
  DAY_NAMES, toLocalDateStr, formatReadableDate,
  getOccurrenceDateForSelectedDay, escapeHtml, getEffectiveClassesForDate
} from '../utils.js';
import { showInAppToast } from '../notifications.js';

export function createScheduleCardHtml(cls, dateStr, showControls) {
  const overrideTag = cls.isOverride ? `<span class="badge badge-red">Perubahan Sementara</span>` : '';
  const codeTag = cls.courseCode ? `<span class="badge badge-cream">${escapeHtml(cls.courseCode)}</span>` : '';
  const controlsHtml = showControls ? `
    <div class="item-actions">
      <button class="btn btn-sm btn-orange" data-edit-schedule="${cls.id}" data-occ-date="${dateStr}">Ubah Jadwal</button>
      ${!cls.isOverride
        ? `<button class="btn btn-sm btn-red" data-delete-schedule="${cls.id}">Hapus</button>`
        : `<button class="btn btn-sm btn-outline-brown" data-delete-override="${cls.overrideId}">Reset Normal</button>`}
    </div>` : '';

  return `
    <div class="schedule-item ${cls.isOverride ? 'is-override' : ''}">
      <div class="schedule-time-pill">${escapeHtml(cls.startTime)} – ${escapeHtml(cls.endTime)}</div>
      <div class="schedule-info">
        <div class="schedule-title-row"><h4>${escapeHtml(cls.courseName)}</h4>${codeTag}${overrideTag}</div>
        <div class="schedule-meta">Ruang: <strong>${escapeHtml(cls.room)}</strong>${cls.lecturer ? ` &bull; Dosen: ${escapeHtml(cls.lecturer)}` : ''}</div>
        ${cls.isOverride && cls.overrideReason ? `<div class="override-reason-note">Info: ${escapeHtml(cls.overrideReason)}</div>` : ''}
      </div>
      ${controlsHtml}
    </div>`;
}

export function renderScheduleView(state) {
  document.querySelectorAll('#scheduleDayTabs .day-tab').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.day) === state.selectedDay);
  });

  const targetDateStr = getOccurrenceDateForSelectedDay(state.selectedDay);
  document.getElementById('selectedDayHeading').textContent = `Jadwal Hari ${DAY_NAMES[state.selectedDay]}`;
  document.getElementById('selectedDayDateHint').textContent = `Menampilkan jadwal untuk tanggal ${formatReadableDate(targetDateStr)}`;

  const classes = getEffectiveClassesForDate(state, targetDateStr);
  const canceledForDate = state.overrides.filter((o) => o.isCanceled && o.originalDate === targetDateStr);

  const container = document.getElementById('scheduleListContainer');
  if (classes.length === 0 && canceledForDate.length === 0) {
    container.innerHTML = `<div class="empty-state">Belum ada mata kuliah terjadwal pada hari ${DAY_NAMES[state.selectedDay]}.</div>`;
  } else {
    const activeCards = classes.map((cls) => createScheduleCardHtml(cls, targetDateStr, true)).join('');
    const canceledCards = canceledForDate.map((c) => `
      <div class="schedule-item is-override">
        <div class="schedule-time-pill" style="background: var(--cream-inset);">DILIBURKAN</div>
        <div class="schedule-info">
          <div class="schedule-title-row"><h4>${escapeHtml(c.courseName)}</h4><span class="badge badge-red">Kelas Ditiadakan (${c.originalDate})</span></div>
          <div class="override-reason-note">Alasan: ${escapeHtml(c.reason || 'Diliburkan sementara')}</div>
        </div>
        <div class="item-actions"><button class="btn btn-sm btn-outline-brown" data-delete-override="${c.id}">Batalkan Status Libur</button></div>
      </div>`).join('');
    container.innerHTML = activeCards + canceledCards;
  }

  const todayStr = toLocalDateStr(new Date());
  const upcomingOverrides = state.overrides
    .filter((o) => o.targetDate >= todayStr || o.originalDate >= todayStr)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate));

  const ovrContainer = document.getElementById('activeOverridesList');
  ovrContainer.innerHTML = upcomingOverrides.length === 0
    ? `<div class="empty-state">Tidak ada perubahan jadwal sementara yang sedang aktif.</div>`
    : upcomingOverrides.map((o) => `
      <div class="schedule-item is-override">
        <div class="schedule-time-pill">${o.isCanceled ? 'LIBUR' : `${o.startTime}–${o.endTime}`}</div>
        <div class="schedule-info">
          <div class="schedule-title-row"><h4>${escapeHtml(o.courseName)}</h4><span class="badge badge-red">Sementara</span></div>
          <div class="schedule-meta">Asal: ${formatReadableDate(o.originalDate)} &rarr; ${o.isCanceled ? 'Ditiadakan' : `${formatReadableDate(o.targetDate)} (${escapeHtml(o.room)})`}</div>
          <div class="override-reason-note">${escapeHtml(o.reason || '')}</div>
        </div>
        <div class="item-actions"><button class="btn btn-sm btn-red" data-delete-override="${o.id}">Hapus Perubahan</button></div>
      </div>`).join('');
}

export function syncScheduleModalScopeUI() {
  const isEditing = Boolean(document.getElementById('schId').value);
  const scopeVal = document.querySelector('input[name="schEditScope"]:checked')?.value || 'permanent';
  const isCanceled = document.getElementById('schIsCanceled').checked;
  const regFields = document.getElementById('schRegularFields');

  document.getElementById('schScopeBox').hidden = !isEditing;

  if (isEditing && scopeVal === 'once') {
    document.getElementById('schTempFields').hidden = false;
    document.getElementById('schDayGroup').hidden = true;
    regFields.style.opacity = isCanceled ? '0.45' : '1';
    document.getElementById('schRoom').required = !isCanceled;
    document.getElementById('schStartTime').required = !isCanceled;
    document.getElementById('schEndTime').required = !isCanceled;
  } else {
    document.getElementById('schTempFields').hidden = true;
    document.getElementById('schDayGroup').hidden = false;
    regFields.style.opacity = '1';
    document.getElementById('schRoom').required = true;
    document.getElementById('schStartTime').required = true;
    document.getElementById('schEndTime').required = true;
  }
}

export function openAddScheduleModal(state, openModal) {
  document.getElementById('modalScheduleTitle').textContent = 'Tambah Jadwal Mata Kuliah';
  document.getElementById('formSchedule').reset();
  document.getElementById('schId').value = '';
  document.getElementById('schDayOfWeek').value = String(state.selectedDay);
  document.getElementById('schIsCanceled').checked = false;
  syncScheduleModalScopeUI();
  openModal('modalSchedule');
}

export function openEditScheduleModal(state, scheduleId, occurrenceDateStr, openModal) {
  const baseSch = state.schedules.find((s) => s.id === scheduleId);
  if (!baseSch) {
    showInAppToast('Info', 'Jadwal ini adalah jadwal pengganti sementara. Gunakan tombol Reset Normal untuk membatalkannya.');
    return;
  }
  document.getElementById('modalScheduleTitle').textContent = 'Ubah Jadwal Mata Kuliah';
  document.getElementById('schId').value = baseSch.id;
  document.getElementById('schCourseName').value = baseSch.courseName;
  document.getElementById('schCourseCode').value = baseSch.courseCode || '';
  document.getElementById('schDayOfWeek').value = String(baseSch.dayOfWeek);
  document.getElementById('schRoom').value = baseSch.room;
  document.getElementById('schStartTime').value = baseSch.startTime;
  document.getElementById('schEndTime').value = baseSch.endTime;
  document.getElementById('schLecturer').value = baseSch.lecturer || '';

  const onceRadio = document.querySelector('input[name="schEditScope"][value="once"]');
  if (onceRadio) onceRadio.checked = true;

  const occDate = occurrenceDateStr || getOccurrenceDateForSelectedDay(Number(baseSch.dayOfWeek));
  document.getElementById('schOriginalDate').value = occDate;
  document.getElementById('schTargetDate').value = occDate;
  document.getElementById('schIsCanceled').checked = false;
  document.getElementById('schOverrideReason').value = '';
  syncScheduleModalScopeUI();
  openModal('modalSchedule');
}