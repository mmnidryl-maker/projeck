export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function pad(n) {
  return String(n).padStart(2, '0');
}

export function toLocalDateStr(dateObj) {
  return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}`;
}

export function parseLocalDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function formatReadableDate(dateStr) {
  if (!dateStr) return '-';
  const d = parseLocalDate(dateStr);
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatDeadlineDisplay(isoLocal) {
  if (!isoLocal) return '-';
  const dt = new Date(isoLocal);
  if (Number.isNaN(dt.getTime())) return isoLocal;
  return `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}, ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function getOccurrenceDateForSelectedDay(dayOfWeek) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = (dayOfWeek - today.getDay() + 7) % 7;
  const target = new Date(today);
  target.setDate(today.getDate() + diff);
  return toLocalDateStr(target);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function getEffectiveClassesForDate(state, dateStr) {
  const dow = parseLocalDate(dateStr).getDay();
  const regularForDay = state.schedules.filter((s) => Number(s.dayOfWeek) === dow);
  const overridesFromThisDate = state.overrides.filter((o) => o.originalDate === dateStr);
  const replacedIds = new Set(overridesFromThisDate.map((o) => o.scheduleId).filter(Boolean));

  const effective = [];
  for (const reg of regularForDay) {
    if (!replacedIds.has(reg.id)) {
      effective.push({ ...reg, dateStr, isOverride: false, overrideId: null, overrideReason: '' });
    }
  }

  for (const ovr of state.overrides.filter((o) => !o.isCanceled && o.targetDate === dateStr)) {
    effective.push({
      id: ovr.scheduleId || ovr.id,
      courseName: ovr.courseName,
      courseCode: ovr.courseCode || '',
      dayOfWeek: dow,
      startTime: ovr.startTime,
      endTime: ovr.endTime,
      room: ovr.room,
      lecturer: ovr.lecturer || '',
      dateStr,
      isOverride: true,
      overrideId: ovr.id,
      overrideReason: ovr.reason || 'Perubahan jadwal sementara'
    });
  }

  effective.sort((a, b) => a.startTime.localeCompare(b.startTime));
  return effective;
}

export function getEffectiveClassesNext7Days(state) {
  const list = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    list.push(...getEffectiveClassesForDate(state, toLocalDateStr(d)));
  }
  return list;
}