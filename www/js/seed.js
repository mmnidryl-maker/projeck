// Sample Data Generator for Testing AkademikKu Immediately

import { clearAllUserData, putItem } from './db.js';

function pad(n) {
  return String(n).padStart(2, '0');
}

function toLocalDateStr(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLocalDateTimeStr(d) {
  return `${toLocalDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function loadSampleSeedData() {
  await clearAllUserData();

  const now = new Date();
  const todayDow = now.getDay();
  const todayStr = toLocalDateStr(now);

  const inThreeDays = new Date(now);
  inThreeDays.setDate(now.getDate() + 3);
  inThreeDays.setHours(23, 59, 0, 0);

  const inFiveHours = new Date(now.getTime() + 5 * 60 * 60 * 1000);

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  // Sample Schedules (including one on today's day-of-week so dashboard immediately displays classes)
  const schedules = [
    {
      id: 'sch_seed_1',
      courseName: 'Pemrograman Web Back-End',
      courseCode: 'TRK-301',
      dayOfWeek: todayDow,
      startTime: '08:00',
      endTime: '10:30',
      room: 'Lab Komputer 2',
      lecturer: 'Ir. Prayitno, Ph.D.'
    },
    {
      id: 'sch_seed_2',
      courseName: 'Sistem Basis Data Lanjut',
      courseCode: 'TRK-304',
      dayOfWeek: todayDow,
      startTime: '13:00',
      endTime: '15:30',
      room: 'Ruang Teori B-204',
      lecturer: 'Bu Wikta, M.Kom.'
    },
    {
      id: 'sch_seed_3',
      courseName: 'Keamanan Jaringan & Sistem',
      courseCode: 'TRK-307',
      dayOfWeek: (todayDow + 1) % 7,
      startTime: '09:30',
      endTime: '12:00',
      room: 'Lab Jaringan 1',
      lecturer: 'Pak Kuwat, M.T.'
    },
    {
      id: 'sch_seed_4',
      courseName: 'Sistem Tertanam & Mikrokontroler',
      courseCode: 'TRK-309',
      dayOfWeek: (todayDow + 2) % 7,
      startTime: '10:00',
      endTime: '12:30',
      room: 'Lab Instrumentasi',
      lecturer: 'Pak Tahan, M.T.'
    }
  ];

  // Sample Temporary Schedule Override on today's afternoon class
  const overrides = [
    {
      id: 'ovr_seed_1',
      scheduleId: 'sch_seed_2',
      originalDate: todayStr,
      targetDate: todayStr,
      isCanceled: false,
      courseName: 'Sistem Basis Data Lanjut',
      courseCode: 'TRK-304',
      startTime: '14:00',
      endTime: '16:15',
      room: 'Lab Database (Pindah Ruang)',
      lecturer: 'Bu Wikta, M.Kom.',
      reason: 'Ruang B-204 dipakai seminar, mundur 1 jam khusus hari ini'
    }
  ];

  // Sample Tasks
  const tasks = [
    {
      id: 'tsk_seed_1',
      title: 'Implementasi REST API Auth & Middleware',
      courseName: 'Pemrograman Web Back-End',
      deadline: toLocalDateTimeStr(inFiveHours),
      priority: 'high',
      description: 'Upload repository GitHub dan lampirkan screenshot pengujian endpoint di Postman.',
      completed: false,
      completedAt: null,
      createdAt: now.toISOString()
    },
    {
      id: 'tsk_seed_2',
      title: 'Optimasi Query Indexing & Normalisasi BCNF',
      courseName: 'Sistem Basis Data Lanjut',
      deadline: toLocalDateTimeStr(inThreeDays),
      priority: 'normal',
      description: 'Bandingkan waktu eksekusi EXPLAIN ANALYZE sebelum dan sesudah indexing.',
      completed: false,
      completedAt: null,
      createdAt: now.toISOString()
    },
    {
      id: 'tsk_seed_3',
      title: 'Konfigurasi Firewall & IPv4 ACL Packet Tracer',
      courseName: 'Keamanan Jaringan & Sistem',
      deadline: toLocalDateTimeStr(yesterday),
      priority: 'normal',
      description: 'Simpan file .pkt dan rekaman pengujian ping antar VLAN.',
      completed: true,
      completedAt: yesterday.toISOString(),
      createdAt: yesterday.toISOString()
    }
  ];

  // Sample Daily Notes
  const notes = [
    {
      id: 'note_seed_1',
      courseName: 'Pemrograman Web Back-End',
      sessionDate: todayStr,
      topic: 'Pertemuan 11 — Arsitektur Controller & Validasi Request',
      content: '1. Pisahkan logika validasi input dari controller menggunakan Form Request atau middleware khusus.\n2. Gunakan HTTP status code yang konsisten (201 Created, 422 Unprocessable Entity, 401 Unauthorized).\n3. Selalu bungkus operasi multi-tabel dengan database transaction.',
      keyTakeaways: 'Minggu depan review struktur folder project PBL sebelum integrasi frontend.',
      updatedAt: now.toISOString()
    },
    {
      id: 'note_seed_2',
      courseName: 'Sistem Basis Data Lanjut',
      sessionDate: toLocalDateStr(yesterday),
      topic: 'Pertemuan 10 — Composite Index & Query Execution Plan',
      content: 'Urutan kolom pada composite index mengikuti aturan leftmost prefix. Kolom dengan kardinalitas tinggi dan sering dipakai pada klausa WHERE (=) diletakkan paling depan sebelum kolom range (<, >, BETWEEN).',
      keyTakeaways: 'Cek ulang query laporan bulanan agar tidak melakukan full table scan.',
      updatedAt: yesterday.toISOString()
    }
  ];

  for (const s of schedules) await putItem('schedules', s);
  for (const o of overrides) await putItem('overrides', o);
  for (const t of tasks) await putItem('tasks', t);
  for (const n of notes) await putItem('notes', n);
}