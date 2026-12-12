import { getNotificationStatusInfo } from '../notifications.js';

export function renderSettingsStatus() {
  const info = getNotificationStatusInfo();
  const platEl = document.getElementById('envPlatformLabel');
  const permEl = document.getElementById('envPermissionLabel');
  const sideText = document.getElementById('notifStatusText');
  const sideBadge = document.getElementById('notifStatusBadge');

  if (platEl) platEl.textContent = info.platform;
  if (permEl) permEl.textContent = info.permission;
  if (sideText) sideText.textContent = info.permission.includes('Diblokir') ? 'Banner Aktif' : 'Alarm H-45 Siap';
  if (sideBadge) sideBadge.classList.toggle('warn', info.permission.includes('Belum'));
}