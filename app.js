/* ============================================
   RailOS – app.js
   Handles: Booking form, queue display,
            scheduling trigger, localStorage
   ============================================ */

// ---- STATE ----
let processQueue = JSON.parse(localStorage.getItem('railos_queue') || '[]');
let allBookings  = JSON.parse(localStorage.getItem('railos_bookings') || '[]');
let pidCounter   = parseInt(localStorage.getItem('railos_pid') || '1');
let lastResults  = JSON.parse(localStorage.getItem('railos_lastResults') || 'null');
let lastAlgo     = localStorage.getItem('railos_lastAlgo') || 'fcfs';

const CLASS_NAMES = { '1': '1st AC', '2': '2nd AC', '3': 'Sleeper', '4': 'General' };
const ALGO_NAMES  = { fcfs: 'FCFS', sjf: 'SJF', rr: 'Round Robin', priority: 'Priority' };

// ---- SAVE STATE ----
function saveState() {
  localStorage.setItem('railos_queue', JSON.stringify(processQueue));
  localStorage.setItem('railos_bookings', JSON.stringify(allBookings));
  localStorage.setItem('railos_pid', pidCounter);
  if (lastResults) localStorage.setItem('railos_lastResults', JSON.stringify(lastResults));
  localStorage.setItem('railos_lastAlgo', lastAlgo);
}

// ---- ADD BOOKING ----
function addBooking() {
  const name   = document.getElementById('passengerName')?.value.trim();
  const from   = document.getElementById('fromStation')?.value;
  const to     = document.getElementById('toStation')?.value;
  const date   = document.getElementById('travelDate')?.value;
  const cls    = document.getElementById('ticketClass')?.value;
  const at     = parseInt(document.getElementById('arrivalTime')?.value);
  const bt     = parseInt(document.getElementById('burstTime')?.value);
  const algo   = document.getElementById('algoSelect')?.value;
  const msgEl  = document.getElementById('bookingMsg');

  // Validation
  if (!name)          { showMsg(msgEl, 'Please enter passenger name.', 'error'); return; }
  if (!from || !to)   { showMsg(msgEl, 'Please select From and To stations.', 'error'); return; }
  if (from === to)    { showMsg(msgEl, 'From and To stations cannot be same.', 'error'); return; }
  if (!date)          { showMsg(msgEl, 'Please select a travel date.', 'error'); return; }
  if (isNaN(at) || at < 0)  { showMsg(msgEl, 'Arrival Time must be ≥ 0.', 'error'); return; }
  if (isNaN(bt) || bt < 1)  { showMsg(msgEl, 'Burst Time must be ≥ 1.', 'error'); return; }

  const booking = {
    pid:      pidCounter++,
    name,
    from,
    to,
    date,
    cls,
    at,
    bt,
    priority: parseInt(cls),
    algo,
    status:   'pending',
    createdAt: Date.now()
  };

  processQueue.push(booking);
  allBookings.push(booking);
  lastAlgo = algo;
  saveState();

  renderQueue();
  updateAlgoBadge();
  showMsg(msgEl, `✅ P${booking.pid} added to queue! (AT=${at}, BT=${bt}, Priority=${cls})`, 'success');

  // Update stats
  updateHomeStats();
}

// ---- RENDER QUEUE ----
function renderQueue() {
  const el = document.getElementById('processQueue');
  if (!el) return;
  if (processQueue.length === 0) {
    el.innerHTML = '<div class="empty-queue">No processes in queue yet.<br/>Add a booking to get started.</div>';
    return;
  }
  el.innerHTML = processQueue.map((p, i) => `
    <div class="process-row">
      <span class="pid-badge">P${p.pid}</span>
      <span class="p-name">${p.name}</span>
      <span class="p-meta">${p.from} → ${p.to}</span>
      <span class="p-meta">AT:${p.at} BT:${p.bt} Pr:${p.priority}</span>
      <button class="remove-btn" onclick="removeProcess(${i})" title="Remove">✕</button>
    </div>
  `).join('');
}

function removeProcess(idx) {
  processQueue.splice(idx, 1);
  saveState();
  renderQueue();
}

function clearQueue() {
  if (!confirm('Clear all processes from queue?')) return;
  processQueue = [];
  saveState();
  renderQueue();
}

// ---- UPDATE ALGO BADGE ----
function updateAlgoBadge() {
  const el = document.getElementById('currentAlgoBadge');
  const sel = document.getElementById('algoSelect');
  if (el && sel) {
    el.textContent = 'Algorithm: ' + ALGO_NAMES[sel.value];
  }
}

// ---- RUN SCHEDULING (from booking page) ----
function runScheduling() {
  if (processQueue.length === 0) {
    alert('Queue is empty. Add at least one booking first.');
    return;
  }
  const algo = processQueue[0].algo || lastAlgo;
  const results = computeSchedule(processQueue, algo);
  displayResults(results, algo);

  // Mark as confirmed
  processQueue.forEach(p => { p.status = 'confirmed'; });
  allBookings.forEach(b => {
    if (processQueue.find(p => p.pid === b.pid)) b.status = 'confirmed';
  });

  // Save history
  const history = JSON.parse(localStorage.getItem('railos_history') || '[]');
  history.unshift({ algo, results, timestamp: Date.now(), count: results.length });
  localStorage.setItem('railos_history', JSON.stringify(history.slice(0, 10)));

  processQueue = [];
  saveState();
  renderQueue();
}

// ---- DISPLAY RESULTS ----
function displayResults(results, algo) {
  const section = document.getElementById('resultsSection');
  const label   = document.getElementById('resultsAlgoLabel');
  const tbody   = document.getElementById('resultsBody');
  const avgDiv  = document.getElementById('avgTimes');
  if (!section) return;

  section.style.display = 'block';
  label.textContent = '▶ Algorithm Used: ' + ALGO_NAMES[algo];

  let totalTAT = 0, totalWT = 0;
  tbody.innerHTML = results.map(r => {
    totalTAT += r.tat; totalWT += r.wt;
    return `<tr>
      <td>P${r.pid}</td>
      <td>${r.name}</td>
      <td>${r.from} → ${r.to}</td>
      <td>${CLASS_NAMES[r.cls]}</td>
      <td>${r.at}</td>
      <td>${r.bt}</td>
      <td>${r.ct}</td>
      <td>${r.tat}</td>
      <td>${r.wt}</td>
    </tr>`;
  }).join('');

  const n = results.length;
  avgDiv.innerHTML = `
    <span>Processes: <strong>${n}</strong></span>
    <span>Avg TAT: <strong>${(totalTAT/n).toFixed(2)}</strong></span>
    <span>Avg WT: <strong>${(totalWT/n).toFixed(2)}</strong></span>
  `;
  section.scrollIntoView({ behavior: 'smooth' });
}

// ---- HOME STATS ----
function updateHomeStats() {
  const el = document.getElementById('statTickets');
  if (el) el.textContent = allBookings.length;
  const aw = document.getElementById('statAvgWait');
  if (aw && lastResults) {
    const wts = lastResults.map(r => r.wt);
    aw.textContent = (wts.reduce((a,b)=>a+b,0)/wts.length).toFixed(1);
  }
}

// ---- MESSAGE HELPER ----
function showMsg(el, msg, type) {
  if (!el) return;
  el.textContent = msg;
  el.className = 'booking-msg ' + type;
  setTimeout(() => { el.style.display = 'none'; }, 4000);
}

// ---- INIT BOOKING PAGE ----
document.addEventListener('DOMContentLoaded', () => {
  // Set min date to today
  const dateInput = document.getElementById('travelDate');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.min = today;
    dateInput.value = today;
  }

  // Set defaults
  const atInput = document.getElementById('arrivalTime');
  if (atInput) atInput.value = processQueue.length;
  const btInput = document.getElementById('burstTime');
  if (btInput) btInput.value = Math.floor(Math.random() * 8) + 2;

  renderQueue();
  updateAlgoBadge();
  updateHomeStats();

  // Algo badge updates live
  const algoSel = document.getElementById('algoSelect');
  if (algoSel) {
    algoSel.value = lastAlgo;
    algoSel.addEventListener('change', updateAlgoBadge);
  }
});