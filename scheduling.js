/* ============================================
   RailOS – scheduling.js
   Implements: FCFS, SJF, Round Robin, Priority
   Renders:    Gantt Chart, Results Table
   ============================================ */

let currentAlgo = 'fcfs';
let rowCount = 0;

// ---- ALGORITHM EXPLANATIONS ----
const ALGO_INFO = {
  fcfs: {
    title: 'FCFS – First Come First Served',
    text:  'Processes are executed in the order they arrive. The first process to arrive is the first to be executed. Simple and fair but can cause the convoy effect where short processes wait behind long ones.',
    type: 'Non-Preemptive', starve: 'No', overhead: 'Low'
  },
  sjf: {
    title: 'SJF – Shortest Job First',
    text:  'Among all available processes, the one with the shortest burst time is selected next. This minimizes average waiting time but may starve long processes if short ones keep arriving.',
    type: 'Non-Preemptive', starve: 'Yes', overhead: 'Medium'
  },
  rr: {
    title: 'Round Robin – Time Quantum Based',
    text:  'Each process gets a fixed time slice (quantum). After its quantum expires, the process goes to the back of the queue. Preemptive and fair for interactive systems.',
    type: 'Preemptive', starve: 'No', overhead: 'High'
  },
  priority: {
    title: 'Priority Scheduling',
    text:  'Processes are executed in order of their priority (lower number = higher priority). In our system, 1st AC class has highest priority. Can cause starvation of low-priority processes.',
    type: 'Non-Preemptive', starve: 'Yes', overhead: 'Medium'
  }
};

// ---- SELECT ALGO ----
function selectAlgo(algo, btn) {
  currentAlgo = algo;
  document.querySelectorAll('.algo-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');

  const info = ALGO_INFO[algo];
  document.getElementById('algoExplainTitle').textContent = info.title;
  document.getElementById('algoExplainText').textContent  = info.text;
  document.getElementById('algoPropType').textContent     = info.type;
  document.getElementById('algoPropStarve').textContent   = info.starve;
  document.getElementById('algoPropOverhead').textContent = info.overhead;

  const rrRow = document.getElementById('rrQuantumRow');
  if (rrRow) rrRow.style.display = algo === 'rr' ? 'flex' : 'none';

  // Hide results when switching
  document.getElementById('ganttSection').style.display = 'none';
  document.getElementById('schedResults').style.display = 'none';
}

// ---- ADD PROCESS ROW ----
function addProcessRow(pid, name, at, bt, pr) {
  rowCount++;
  const tbody = document.getElementById('inputTableBody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.id = 'row_' + rowCount;
  tr.innerHTML = `
    <td><span style="color:var(--amber);font-weight:700">P${pid || rowCount}</span></td>
    <td><input type="text" value="${name || 'Passenger ' + rowCount}" style="width:130px"/></td>
    <td><input type="number" value="${at !== undefined ? at : rowCount - 1}" min="0" max="50"/></td>
    <td><input type="number" value="${bt || (Math.floor(Math.random()*7)+2)}" min="1" max="30"/></td>
    <td><input type="number" value="${pr || Math.ceil(Math.random()*4)}" min="1" max="4"/></td>
    <td><button class="del-row-btn" onclick="deleteRow('row_${rowCount}')">✕</button></td>
  `;
  tbody.appendChild(tr);
}

function deleteRow(id) {
  const el = document.getElementById(id);
  if (el) el.remove();
}

// ---- GET PROCESSES FROM TABLE ----
function getProcessesFromTable() {
  const rows = document.querySelectorAll('#inputTableBody tr');
  const processes = [];
  rows.forEach((row, i) => {
    const inputs = row.querySelectorAll('input');
    processes.push({
      pid:      i + 1,
      name:     inputs[0]?.value || `P${i+1}`,
      at:       parseInt(inputs[1]?.value) || 0,
      bt:       parseInt(inputs[2]?.value) || 1,
      priority: parseInt(inputs[3]?.value) || 1,
      cls:      String(parseInt(inputs[3]?.value) || 1)
    });
  });
  return processes;
}

// ---- RUN ALGORITHM ----
function runAlgorithm() {
  const processes = getProcessesFromTable();
  if (processes.length === 0) { alert('Add at least one process!'); return; }

  const quantum = parseInt(document.getElementById('quantumInput')?.value) || 2;
  const results = computeSchedule(processes, currentAlgo, quantum);
  const gantt   = computeGantt(processes, currentAlgo, quantum);

  renderGantt(gantt);
  renderSchedResults(results);

  // Save history
  const history = JSON.parse(localStorage.getItem('railos_history') || '[]');
  history.unshift({
    algo: currentAlgo, results, timestamp: Date.now(), count: results.length,
    avgWT: (results.reduce((a,r)=>a+r.wt,0)/results.length).toFixed(2),
    avgTAT: (results.reduce((a,r)=>a+r.tat,0)/results.length).toFixed(2)
  });
  localStorage.setItem('railos_history', JSON.stringify(history.slice(0,10)));
}

// ---- RENDER GANTT ----
function renderGantt(gantt) {
  const section = document.getElementById('ganttSection');
  const chart   = document.getElementById('ganttChart');
  const timeline= document.getElementById('ganttTimeline');
  if (!section) return;

  section.style.display = 'block';
  const totalTime = gantt[gantt.length - 1]?.end || 1;

  chart.innerHTML = gantt.map((block, i) => {
    const width = ((block.end - block.start) / totalTime * 100).toFixed(2);
    const colorClass = block.pid === 0 ? 'gantt-idle' : `gc-${(block.pid - 1) % 9}`;
    const label = block.pid === 0 ? 'IDLE' : `P${block.pid}`;
    const tipText = block.pid === 0
      ? `Idle: ${block.start}–${block.end}`
      : `P${block.pid} | ${block.name} | ${block.start}–${block.end}`;
    return `
      <div class="gantt-block ${colorClass}" style="width:${width}%"
           title="${tipText}">
        ${label}
        <div class="tooltip">${tipText}</div>
      </div>`;
  }).join('');

  // Timeline ticks
  const ticks = [];
  gantt.forEach(b => {
    if (!ticks.includes(b.start)) ticks.push(b.start);
  });
  ticks.push(gantt[gantt.length-1]?.end);
  timeline.innerHTML = ticks.map(t => `<span>${t}</span>`).join('');

  section.scrollIntoView({ behavior: 'smooth' });
}

// ---- RENDER SCHED RESULTS ----
function renderSchedResults(results) {
  const section = document.getElementById('schedResults');
  const tbody   = document.getElementById('schedResultsBody');
  const avgDiv  = document.getElementById('schedAvgTimes');
  if (!section) return;

  section.style.display = 'block';
  let totalTAT = 0, totalWT = 0;

  tbody.innerHTML = results.map(r => {
    totalTAT += r.tat; totalWT += r.wt;
    return `<tr>
      <td>P${r.pid}</td>
      <td>${r.name}</td>
      <td>${r.at}</td>
      <td>${r.bt}</td>
      <td>${r.priority}</td>
      <td>${r.ct}</td>
      <td>${r.tat}</td>
      <td>${r.wt}</td>
    </tr>`;
  }).join('');

  const n = results.length;
  avgDiv.innerHTML = `
    <span>Total Processes: <strong>${n}</strong></span>
    <span>Avg TAT: <strong>${(totalTAT/n).toFixed(2)}</strong></span>
    <span>Avg WT: <strong>${(totalWT/n).toFixed(2)}</strong></span>
  `;
}

// ============================================
// SCHEDULING ALGORITHM IMPLEMENTATIONS
// ============================================

/**
 * Main dispatcher – routes to the correct algo
 */
function computeSchedule(processes, algo, quantum = 2) {
  const ps = processes.map(p => ({ ...p })); // deep copy
  switch (algo) {
    case 'fcfs':     return fcfs(ps);
    case 'sjf':      return sjf(ps);
    case 'rr':       return roundRobin(ps, quantum);
    case 'priority': return priorityScheduling(ps);
    default:         return fcfs(ps);
  }
}

/**
 * Compute Gantt blocks (separate from metric computation)
 */
function computeGantt(processes, algo, quantum = 2) {
  const ps = processes.map(p => ({ ...p }));
  switch (algo) {
    case 'fcfs':     return ganttFCFS(ps);
    case 'sjf':      return ganttSJF(ps);
    case 'rr':       return ganttRR(ps, quantum);
    case 'priority': return ganttPriority(ps);
    default:         return ganttFCFS(ps);
  }
}

// ---- FCFS ----
function fcfs(processes) {
  const ps = [...processes].sort((a, b) => a.at - b.at);
  let time = 0;
  return ps.map(p => {
    if (time < p.at) time = p.at;
    time += p.bt;
    const ct  = time;
    const tat = ct - p.at;
    const wt  = tat - p.bt;
    return { ...p, ct, tat, wt };
  });
}

function ganttFCFS(processes) {
  const ps = [...processes].sort((a, b) => a.at - b.at);
  let time = 0;
  const gantt = [];
  ps.forEach(p => {
    if (time < p.at) { gantt.push({ pid: 0, name: 'Idle', start: time, end: p.at }); time = p.at; }
    gantt.push({ pid: p.pid, name: p.name, start: time, end: time + p.bt });
    time += p.bt;
  });
  return gantt;
}

// ---- SJF (Non-preemptive) ----
function sjf(processes) {
  const ps = processes.map(p => ({ ...p, done: false }));
  const n = ps.length;
  const results = [];
  let time = 0, completed = 0;

  while (completed < n) {
    // Find all arrived and not done processes, pick shortest BT
    const available = ps.filter(p => !p.done && p.at <= time);
    if (available.length === 0) {
      // Jump to next arrival
      const next = ps.filter(p => !p.done).sort((a,b) => a.at - b.at)[0];
      time = next.at;
      continue;
    }
    available.sort((a, b) => a.bt - b.bt || a.at - b.at);
    const p = available[0];
    time += p.bt;
    const ct  = time;
    const tat = ct - p.at;
    const wt  = tat - p.bt;
    p.done = true;
    completed++;
    results.push({ ...p, ct, tat, wt });
  }
  return results;
}

function ganttSJF(processes) {
  const ps = processes.map(p => ({ ...p, done: false }));
  const n = ps.length;
  const gantt = [];
  let time = 0, completed = 0;

  while (completed < n) {
    const available = ps.filter(p => !p.done && p.at <= time);
    if (available.length === 0) {
      const next = ps.filter(p => !p.done).sort((a,b) => a.at - b.at)[0];
      if (time < next.at) gantt.push({ pid: 0, name: 'Idle', start: time, end: next.at });
      time = next.at;
      continue;
    }
    available.sort((a, b) => a.bt - b.bt || a.at - b.at);
    const p = available[0];
    gantt.push({ pid: p.pid, name: p.name, start: time, end: time + p.bt });
    time += p.bt;
    p.done = true;
    completed++;
  }
  return gantt;
}

// ---- ROUND ROBIN ----
function roundRobin(processes, quantum) {
  const ps = processes.map(p => ({ ...p, rem: p.bt, ct: 0 }));
  const n = ps.length;
  const queue = [];
  const inQueue = new Array(n).fill(false);
  let time = 0;

  // Sort by arrival time
  ps.sort((a, b) => a.at - b.at);

  // Add processes that have arrived at time 0
  ps.forEach((p, i) => { if (p.at <= 0) { queue.push(i); inQueue[i] = true; } });

  while (queue.length > 0) {
    const idx = queue.shift();
    const p = ps[idx];

    if (time < p.at) time = p.at;

    const execTime = Math.min(quantum, p.rem);
    p.rem -= execTime;
    time += execTime;

    // Add newly arrived processes to queue
    ps.forEach((other, i) => {
      if (!inQueue[i] && other.at <= time) {
        queue.push(i);
        inQueue[i] = true;
      }
    });

    if (p.rem > 0) {
      queue.push(idx); // re-add to end of queue
    } else {
      p.ct = time;
    }
  }

  return ps.map(p => {
    const tat = p.ct - p.at;
    const wt  = tat - p.bt;
    return { ...p, tat, wt };
  });
}

function ganttRR(processes, quantum) {
  const ps = processes.map(p => ({ ...p, rem: p.bt }));
  ps.sort((a, b) => a.at - b.at);
  const n = ps.length;
  const queue = [];
  const inQueue = new Array(n).fill(false);
  const gantt = [];
  let time = 0;

  ps.forEach((p, i) => { if (p.at <= 0) { queue.push(i); inQueue[i] = true; } });

  let safety = 0;
  while (queue.length > 0 && safety++ < 500) {
    const idx = queue.shift();
    const p = ps[idx];

    if (time < p.at) {
      gantt.push({ pid: 0, name: 'Idle', start: time, end: p.at });
      time = p.at;
    }

    const execTime = Math.min(quantum, p.rem);
    gantt.push({ pid: p.pid, name: p.name, start: time, end: time + execTime });
    p.rem -= execTime;
    time += execTime;

    ps.forEach((other, i) => {
      if (!inQueue[i] && other.at <= time) {
        queue.push(i);
        inQueue[i] = true;
      }
    });

    if (p.rem > 0) queue.push(idx);
  }
  return gantt;
}

// ---- PRIORITY (Non-preemptive, lower number = higher priority) ----
function priorityScheduling(processes) {
  const ps = processes.map(p => ({ ...p, done: false }));
  const n = ps.length;
  const results = [];
  let time = 0, completed = 0;

  while (completed < n) {
    const available = ps.filter(p => !p.done && p.at <= time);
    if (available.length === 0) {
      const next = ps.filter(p => !p.done).sort((a,b) => a.at - b.at)[0];
      time = next.at;
      continue;
    }
    // Lower priority number = higher priority
    available.sort((a, b) => a.priority - b.priority || a.at - b.at);
    const p = available[0];
    time += p.bt;
    const ct  = time;
    const tat = ct - p.at;
    const wt  = tat - p.bt;
    p.done = true;
    completed++;
    results.push({ ...p, ct, tat, wt });
  }
  return results;
}

function ganttPriority(processes) {
  const ps = processes.map(p => ({ ...p, done: false }));
  const n = ps.length;
  const gantt = [];
  let time = 0, completed = 0;

  while (completed < n) {
    const available = ps.filter(p => !p.done && p.at <= time);
    if (available.length === 0) {
      const next = ps.filter(p => !p.done).sort((a,b) => a.at - b.at)[0];
      if (time < next.at) gantt.push({ pid: 0, name: 'Idle', start: time, end: next.at });
      time = next.at;
      continue;
    }
    available.sort((a, b) => a.priority - b.priority || a.at - b.at);
    const p = available[0];
    gantt.push({ pid: p.pid, name: p.name, start: time, end: time + p.bt });
    time += p.bt;
    p.done = true;
    completed++;
  }
  return gantt;
}

// ---- INIT SCHEDULING PAGE ----
document.addEventListener('DOMContentLoaded', () => {
  const tbody = document.getElementById('inputTableBody');
  if (!tbody) return;

  // Load from queue if available, else add defaults
  const queue = JSON.parse(localStorage.getItem('railos_queue') || '[]');
  if (queue.length > 0) {
    queue.forEach(p => addProcessRow(p.pid, p.name, p.at, p.bt, p.priority));
  } else {
    // Default demo processes
    [
      { name: 'Arjun (1AC)', at: 0, bt: 6, pr: 1 },
      { name: 'Priya (2AC)', at: 2, bt: 4, pr: 2 },
      { name: 'Raju (Slp)',  at: 4, bt: 2, pr: 3 },
      { name: 'Meena (Gen)', at: 6, bt: 8, pr: 4 },
      { name: 'Vikram(1AC)', at: 3, bt: 3, pr: 1 },
    ].forEach((p, i) => addProcessRow(i+1, p.name, p.at, p.bt, p.pr));
  }
});