// Dual Notification Engine:
// - Laptop Browser: Web Notification API + In-App Toast Banner + Web Audio Chime
// - Android APK: Capacitor Local Notifications (Background Alarm Scheduling)

import { getByKey, putItem } from './db.js';

export function isCapacitorNative() {
  return Boolean(
    window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === 'function' &&
    window.Capacitor.isNativePlatform()
  );
}

function getCapacitorLocalNotifPlugin() {
  if (!isCapacitorNative()) return null;
  return window.Capacitor.Plugins?.LocalNotifications || null;
}

function hashKeyToInt32(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) || 1;
}

export function playChimeSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [587.33, 880]; // D5 -> A5 warm chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.48);
    });
  } catch (_) {
    // Audio playback blocked before user interaction; silent fallback
  }
}

export function showInAppToast(title, body, urgent = false) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const card = document.createElement('div');
  card.className = `toast-card ${urgent ? 'toast-urgent' : ''}`;
  card.innerHTML = `
    <strong>${escapeHtml(title)}</strong>
    <p>${escapeHtml(body)}</p>
  `;
  container.appendChild(card);

  setTimeout(() => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(-6px)';
    card.style.transition = 'all 0.25s ease';
    setTimeout(() => card.remove(), 260);
  }, 6500);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function requestNotificationPermission() {
  const capPlugin = getCapacitorLocalNotifPlugin();
  if (capPlugin) {
    const res = await capPlugin.requestPermissions();
    return res.display === 'granted';
  }

  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const result = await Notification.requestPermission();
    return result === 'granted';
  }
  return false;
}

export function getNotificationStatusInfo() {
  if (isCapacitorNative()) {
    return {
      platform: 'Android APK (Capacitor Native)',
      permission: 'Aktif (Background Alarm)'
    };
  }
  if (!('Notification' in window)) {
    return {
      platform: 'Web Browser (Laptop)',
      permission: 'Banner Dalam Aplikasi'
    };
  }
  const map = {
    granted: 'Diizinkan (Desktop + Banner)',
    denied: 'Diblokir Browser (Banner Aktif)',
    default: 'Belum Diizinkan (Klik Aktifkan)'
  };
  return {
    platform: 'Web Browser (Laptop)',
    permission: map[Notification.permission] || Notification.permission
  };
}

export async function triggerImmediateAlert(title, body, urgent = true) {
  playChimeSound();
  showInAppToast(title, body, urgent);

  const capPlugin = getCapacitorLocalNotifPlugin();
  if (capPlugin) {
    try {
      await capPlugin.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 1000000),
            title,
            body,
            schedule: { at: new Date(Date.now() + 1200) },
            ongoing: false,
            autoCancel: true
          }
        ]
      });
    } catch (err) {
      console.warn('Capacitor immediate alert error:', err);
    }
    return;
  }

  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch (_) {
      // Fallback handled by in-app toast
    }
  }
}

/**
 * Builds all upcoming alert triggers for the next 7 days:
 * - 45 minutes before each effective class session
 * - 24 hours and 2 hours before incomplete task deadlines
 */
export function buildUpcomingAlerts(effectiveClassesNext7Days, tasks) {
  const alerts = [];
  const nowMs = Date.now();

  // 1. Class H-45 min alerts
  for (const cls of effectiveClassesNext7Days) {
    const [hh, mm] = cls.startTime.split(':').map(Number);
    const [yyyy, mo, dd] = cls.dateStr.split('-').map(Number);
    const classStart = new Date(yyyy, mo - 1, dd, hh, mm, 0, 0);
    const triggerAt = new Date(classStart.getTime() - 45 * 60 * 1000);

    // Keep alerts whose class hasn't started yet (or started within last 2 mins)
    if (classStart.getTime() >= nowMs - 2 * 60 * 1000) {
      const overrideTag = cls.isOverride ? ' [Jadwal Pengganti]' : '';
      alerts.push({
        key: `class_h45_${cls.dateStr}_${cls.courseName}_${cls.startTime}`,
        triggerAt,
        eventEndAt: classStart,
        urgent: true,
        title: `45 Menit Lagi: ${cls.courseName}${overrideTag}`,
        body: `Mulai pukul ${cls.startTime}–${cls.endTime} di ${cls.room}. Siapkan perlengkapan kuliah!`
      });
    }
  }

  // 2. Task Deadline alerts (H-24h & H-2h)
  for (const task of tasks) {
    if (task.completed || !task.deadline) continue;
    const deadlineDate = new Date(task.deadline);
    if (Number.isNaN(deadlineDate.getTime()) || deadlineDate.getTime() < nowMs) continue;

    const h24 = new Date(deadlineDate.getTime() - 24 * 60 * 60 * 1000);
    const h2 = new Date(deadlineDate.getTime() - 2 * 60 * 60 * 1000);

    if (deadlineDate.getTime() > nowMs) {
      alerts.push({
        key: `task_h24_${task.id}_${task.deadline}`,
        triggerAt: h24,
        eventEndAt: deadlineDate,
        urgent: false,
        title: `Deadline Besok (H-24j): ${task.title}`,
        body: `Mata kuliah ${task.courseName}. Batas akhir: ${task.deadline.replace('T', ' ')}.`
      });

      alerts.push({
        key: `task_h2_${task.id}_${task.deadline}`,
        triggerAt: h2,
        eventEndAt: deadlineDate,
        urgent: true,
        title: `Mendesak 2 Jam Lagi: ${task.title}`,
        body: `Segera selesaikan & kumpulkan tugas ${task.courseName} sebelum ${task.deadline.replace('T', ' ')}!`
      });
    }
  }

  return alerts;
}

export async function syncAndCheckNotifications(effectiveClassesNext7Days, tasks) {
  const alerts = buildUpcomingAlerts(effectiveClassesNext7Days, tasks);
  const nowMs = Date.now();

  // A. If running inside Android APK (Capacitor), schedule native background notifications
  const capPlugin = getCapacitorLocalNotifPlugin();
  if (capPlugin) {
    try {
      const pending = await capPlugin.getPending();
      if (pending.notifications && pending.notifications.length > 0) {
        await capPlugin.cancel({ notifications: pending.notifications });
      }

      const futureNative = alerts
        .filter((a) => a.triggerAt.getTime() > nowMs + 5000)
        .map((a) => ({
          id: hashKeyToInt32(a.key),
          title: a.title,
          body: a.body,
          schedule: {
            at: a.triggerAt,
            allowWhileIdle: true
          }
        }));

      if (futureNative.length > 0) {
        await capPlugin.schedule({ notifications: futureNative });
      }
    } catch (err) {
      console.warn('Capacitor notification sync error:', err);
    }
    return;
  }

  // B. Laptop Browser Polling Check
  for (const alert of alerts) {
    const trigMs = alert.triggerAt.getTime();
    const endMs = alert.eventEndAt.getTime();

    if (nowMs >= trigMs && nowMs <= endMs) {
      const alreadySent = await getByKey('notified_logs', alert.key);
      if (!alreadySent) {
        await putItem('notified_logs', {
          key: alert.key,
          sentAt: new Date().toISOString()
        });
        await triggerImmediateAlert(alert.title, alert.body, alert.urgent);
      }
    }
  }
}
