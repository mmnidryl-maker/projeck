import { toLocalDateStr, formatReadableDate, escapeHtml } from '../utils.js';

export function renderNotesView(state) {
  const q = state.noteSearch.toLowerCase().trim();
  const filtered = state.notes
    .filter((n) => {
      if (state.noteFilterCourse !== 'ALL' && n.courseName !== state.noteFilterCourse) return false;
      if (q && !n.topic.toLowerCase().includes(q) && !n.content.toLowerCase().includes(q) && !n.courseName.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));

  const container = document.getElementById('notesGridContainer');
  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state" style="grid-column: 1 / -1;">Belum ada notulensi kuliah yang sesuai filter. Klik "+ Tulis Notulensi" untuk mencatat materi hari ini.</div>`;
    return;
  }

  container.innerHTML = filtered.map((n) => `
    <article class="note-card">
      <div class="note-card-top">
        <span class="badge badge-orange">${escapeHtml(n.courseName)}</span>
        <small style="font-weight:700; color:var(--brown-muted);">${formatReadableDate(n.sessionDate)}</small>
      </div>
      <h4>${escapeHtml(n.topic)}</h4>
      <div class="note-preview">${escapeHtml(n.content)}</div>
      ${n.keyTakeaways ? `<div class="note-takeaway">Poin Penting: ${escapeHtml(n.keyTakeaways)}</div>` : ''}
      <div class="item-actions" style="margin-top:auto;">
        <button class="btn btn-sm btn-outline-brown" data-edit-note="${n.id}">Edit Catatan</button>
        <button class="btn btn-sm btn-red" data-delete-note="${n.id}">Hapus</button>
      </div>
    </article>`).join('');
}

export function openNoteModal(state, noteId = null, openModal) {
  document.getElementById('formNote').reset();
  if (!noteId) {
    document.getElementById('modalNoteTitle').textContent = 'Tulis Notulensi Kuliah';
    document.getElementById('noteId').value = '';
    document.getElementById('noteDate').value = toLocalDateStr(new Date());
  } else {
    const n = state.notes.find((item) => item.id === noteId);
    if (!n) return;
    document.getElementById('modalNoteTitle').textContent = 'Edit Notulensi Kuliah';
    document.getElementById('noteId').value = n.id;
    document.getElementById('noteCourse').value = n.courseName;
    document.getElementById('noteDate').value = n.sessionDate;
    document.getElementById('noteTopic').value = n.topic;
    document.getElementById('noteContent').value = n.content;
    document.getElementById('noteTakeaways').value = n.keyTakeaways || '';
  }
  openModal('modalNote');
}