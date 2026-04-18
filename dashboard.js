/* ============================================
   RailOS – dashboard.js
   Renders all bookings, history, summary cards
   ============================================ */

const CLASS_LABELS = { '1': '1st AC', '2': '2nd AC', '3': 'Sleeper', '4': 'General' };
const ALGO_LABELS  = { fcfs: 'FCFS', sjf: 'SJF', rr: 'Round Robin', priority: 'Priority' };

function loadDashboard() {
  const bookings = JSON.parse(localStorage.getItem('railos_bookings') || '[]');
  const history  = JSON.parse(localStorage.getItem('railos_history')  || '[]');

  // ---- SUMMARY CARDS ----
  const total     = bookings.length;
  const confirmed = bookings.filter(b => b.status === 'confirmed').length;
  const pending   = bookings.filter(b => b.status === 'pending').length;

  document.getElementById('dashTotal').textContent     = total;
  document.getElementById('dashConfirmed').textContent = confirmed;
  document.getElementById('dashPending').textContent   = pending;

  // Avg WT from latest history
  if (history.length > 0 && history[0].avgWT) {
    document.getElementById('dashAvgWT').textContent = history[0].avgWT;
  }

  // ---- ALL BOOKINGS TABLE ----
  const noBookings = document.getElementById('noBookings');
  const wrap       = document.getElementById('allBookingsWrap');
  const tbody      = document.getElementById('allBookingsBody');

  if (bookings.length === 0) {
    noBookings.style.display = 'block';
    wrap.style.display       = 'none';
  } else {
    noBookings.style.display = 'none';
    wrap.style.display       = 'block';
    tbody.innerHTML = bookings.map(b => `
      <tr>
        <td>P${b.pid}</td>
        <td>${b.name}</td>
        <td>${b.from} → ${b.to}</td>
        <td>${CLASS_LABELS[b.cls] || b.cls}</td>
        <td>${b.date}</td>
        <td>${b.at}</td>
        <td>${b.bt}</td>
        <td><span class="status-badge ${b.status === 'confirmed' ? 'badge-confirmed' : 'badge-pending'}">
          ${b.status === 'confirmed' ? '✅ Confirmed' : '⏳ Pending'}
        </span></td>
        <td><button class="cancel-btn" onclick="cancelBooking(${b.pid})">Cancel</button></td>
      </tr>
    `).join('');
  }

  // ---- SCHEDULING HISTORY ----
  const noHistory  = document.getElementById('noHistory');
  const historyList = document.getElementById('historyList');

  if (history.length === 0) {
    noHistory.style.display  = 'block';
    historyList.style.display = 'none';
  } else {
    noHistory.style.display  = 'none';
    historyList.style.display = 'flex';
    historyList.innerHTML = history.map((h, i) => {
      const d = new Date(h.timestamp);
      const timeStr = d.toLocaleTimeString() + ', ' + d.toLocaleDateString();
      return `
        <div class="history-item">
          <span class="history-algo">${ALGO_LABELS[h.algo] || h.algo}</span>
          <span class="history-meta">Processes: <strong>${h.count}</strong></span>
          <span class="history-meta">Avg WT: <strong>${h.avgWT || '—'}</strong></span>
          <span class="history-meta">Avg TAT: <strong>${h.avgTAT || '—'}</strong></span>
          <span class="history-meta" style="margin-left:auto;font-size:0.72rem;">${timeStr}</span>
        </div>`;
    }).join('');
  }
}

function cancelBooking(pid) {
  if (!confirm(`Cancel booking for P${pid}?`)) return;
  let bookings = JSON.parse(localStorage.getItem('railos_bookings') || '[]');
  bookings = bookings.filter(b => b.pid !== pid);
  localStorage.setItem('railos_bookings', JSON.stringify(bookings));
  loadDashboard();
}

function clearAllData() {
  if (!confirm('Clear ALL reservations and history? This cannot be undone.')) return;
  localStorage.removeItem('railos_queue');
  localStorage.removeItem('railos_bookings');
  localStorage.removeItem('railos_history');
  localStorage.removeItem('railos_pid');
  localStorage.removeItem('railos_lastResults');
  loadDashboard();
}

document.addEventListener('DOMContentLoaded', loadDashboard);