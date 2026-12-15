'use strict';

/* ---------- Constants ---------- */

const DEFAULT_VAK_COUNT = 20;
const DEFAULT_DUP_COUNT = 4;

// Small schematic SVG silhouettes (no matching emoji exists for these pests).
const BUG_ICONS = {
  trips: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g fill="none" stroke="#d4a017" stroke-width="1" stroke-linecap="round"><ellipse cx="13" cy="12" rx="7.5" ry="1.8" fill="#d4a017" stroke="none"/><circle cx="5.5" cy="12" r="1.6" fill="#8a6d0f" stroke="none"/><line x1="4.2" y1="10.5" x2="2" y2="8.5"/><line x1="4.2" y1="13.5" x2="2" y2="15.5"/><line x1="9" y1="10.5" x2="9" y2="7.5"/><line x1="12" y1="10.5" x2="12" y2="7.2"/><line x1="15" y1="10.5" x2="15" y2="7.5"/><line x1="9" y1="13.5" x2="9" y2="16.5"/><line x1="12" y1="13.5" x2="12" y2="16.8"/><line x1="15" y1="13.5" x2="15" y2="16.5"/></g></svg>`,
  luis: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><ellipse cx="12" cy="14.5" rx="6" ry="7" fill="#2e7d32"/><circle cx="12" cy="6" r="2.4" fill="#1e5c22"/><line x1="10.5" y1="4.3" x2="8.5" y2="1.8" stroke="#1e5c22" stroke-width="1" stroke-linecap="round"/><line x1="13.5" y1="4.3" x2="15.5" y2="1.8" stroke="#1e5c22" stroke-width="1" stroke-linecap="round"/></svg>`,
  wolluis: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><g stroke="#8d7bb0" stroke-width="1.1" stroke-linecap="round"><line x1="19" y1="12" x2="23" y2="12"/><line x1="17.7" y1="14.9" x2="20.1" y2="16.7"/><line x1="14.2" y1="16.8" x2="15.1" y2="19.6"/><line x1="9.8" y1="16.8" x2="8.9" y2="19.6"/><line x1="6.3" y1="14.9" x2="3.9" y2="16.7"/><line x1="5" y1="12" x2="1" y2="12"/><line x1="6.3" y1="9.1" x2="3.9" y2="7.3"/><line x1="9.8" y1="7.2" x2="8.9" y2="4.4"/><line x1="14.2" y1="7.2" x2="15.1" y2="4.4"/><line x1="17.7" y1="9.1" x2="20.1" y2="7.3"/></g><ellipse cx="12" cy="12" rx="7" ry="5" fill="#f4f1ea" stroke="#8d7bb0" stroke-width="1"/></svg>`,
  witteVlieg: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polygon points="12,8 3,18 12,14" fill="#eef8fd" stroke="#3fa9d6" stroke-width="1"/><polygon points="12,8 21,18 12,14" fill="#eef8fd" stroke="#3fa9d6" stroke-width="1"/><line x1="12" y1="8" x2="12" y2="18" stroke="#4a4a4a" stroke-width="1"/><circle cx="12" cy="6.8" r="1.3" fill="#4a4a4a"/><line x1="11" y1="5.5" x2="9" y2="3" stroke="#4a4a4a" stroke-width="0.8" stroke-linecap="round"/><line x1="13" y1="5.5" x2="15" y2="3" stroke="#4a4a4a" stroke-width="0.8" stroke-linecap="round"/></svg>`
};

const INSECTS = [
  { key: 'trips', label: 'Trips', color: '#d4a017' },
  { key: 'luis', label: 'Luis', color: '#2e7d32' },
  { key: 'wolluis', label: 'Wolluis', color: '#8d7bb0' },
  { key: 'witteVlieg', label: 'Witte vlieg', color: '#4fc3f7' }
];

function bugIcon(key) {
  return `<span class="bug-icon">${BUG_ICONS[key] || ''}</span>`;
}

function renderBugIconPlaceholders() {
  document.querySelectorAll('[data-bug]').forEach(el => {
    el.innerHTML = BUG_ICONS[el.dataset.bug] || '';
  });
}

const DATA_KEY = 'scouting_data_v1';
const SETTINGS_KEY = 'scouting_settings_v1';

/* ---------- Utilities ---------- */

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function daysSince(dateStr) {
  if (!dateStr) return null;
  const then = new Date(dateStr + 'T00:00:00');
  const now = new Date(todayStr() + 'T00:00:00');
  return Math.round((now - then) / 86400000);
}

function genId() {
  return syncNewId();
}

function fmtDate(d) {
  const [y, m, day] = d.split('-');
  return `${day}-${m}-${y}`;
}

function escapeCsv(val) {
  const s = String(val ?? '');
  if (/[;"\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function escapeHtml(val) {
  return String(val ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- Data layer ---------- */

function makeVakken(count) {
  const vakken = {};
  for (let i = 1; i <= count; i++) {
    vakken[i] = { card: { side: 'A', sideStartDate: todayStr() }, readings: [] };
  }
  return vakken;
}

function makeDuponchelia(count) {
  const duponchelia = {};
  for (let i = 1; i <= count; i++) {
    duponchelia[i] = { pheromoneStartDate: todayStr(), readings: [] };
  }
  return duponchelia;
}

function makeDepartment(name, vakCount = DEFAULT_VAK_COUNT, duponcheliaCount = DEFAULT_DUP_COUNT) {
  return {
    id: genId(),
    name,
    vakCount,
    duponcheliaCount,
    vakken: makeVakken(vakCount),
    duponchelia: makeDuponchelia(duponcheliaCount)
  };
}

function defaultData() {
  return {
    departments: [
      makeDepartment('28'),
      makeDepartment('29'),
      makeDepartment('30')
    ]
  };
}

function defaultSettings() {
  return { cardMaxDays: 14, pheromoneMaxDays: 42, defaultEmails: '' };
}

// Older versions stored departments as a plain object keyed by department
// name (e.g. {"28": {...}}). Convert that into the current array-of-objects
// shape (stable id, editable name) without losing any recorded data.
function migrateDepartments(oldObj) {
  return Object.keys(oldObj).map(name => {
    const d = oldObj[name] || {};
    const vakken = d.vakken || {};
    const duponchelia = d.duponchelia || {};
    return {
      id: genId(),
      name,
      vakCount: Object.keys(vakken).length,
      duponcheliaCount: Object.keys(duponchelia).length,
      vakken,
      duponchelia
    };
  });
}

/* ---------- SYNC-integratie ---------- */

function syncHook() {
  return typeof syncIsLoggedIn === 'function' && syncIsLoggedIn();
}

let data = syncUpgradeLocal(loadData());
saveData();
let settings = loadSettings();

function loadData() {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw);
    if (parsed.departments && !Array.isArray(parsed.departments)) {
      parsed.departments = migrateDepartments(parsed.departments);
    }
    if (!Array.isArray(parsed.departments)) parsed.departments = [];
    return parsed;
  } catch (e) {
    console.error('Kon data niet laden, begin opnieuw', e);
    return defaultData();
  }
}

function saveData() {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return raw ? { ...defaultSettings(), ...JSON.parse(raw) } : defaultSettings();
  } catch (e) {
    return defaultSettings();
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function getDept(id) {
  return data.departments.find(d => d.id === id) || null;
}

function deptName(id) {
  const d = getDept(id);
  return d ? d.name : '?';
}

/* ---------- State ---------- */

let currentAfdeling = data.departments[0] ? data.departments[0].id : null;
let currentVak = '1';
let currentDup = '1';

/* ---------- Toast ---------- */

let toastTimer = null;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
}

/* ---------- Tabs ---------- */

function initTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      document.getElementById(btn.dataset.tab).classList.add('active');
      if (btn.dataset.tab === 'analyse') renderAnalyse();
    });
  });
}

/* ---------- Scouten tab: selectors ---------- */

function initSelectors() {
  const afdelingSelect = document.getElementById('afdelingSelect');
  afdelingSelect.addEventListener('change', () => {
    currentAfdeling = afdelingSelect.value;
    renderVakSelect();
    renderDupSelect();
    renderScoutenTab();
  });

  document.getElementById('vakSelect').addEventListener('change', e => {
    currentVak = e.target.value;
    renderScoutenTab();
  });

  document.getElementById('dupSelect').addEventListener('change', e => {
    currentDup = e.target.value;
    renderDuponchelia();
  });

  // Een keuzelijst houdt anders de focus vast, en dan ververst het scherm niet.
  document.querySelectorAll('select').forEach(s => s.addEventListener('change', () => s.blur()));

  populateAfdelingSelects();
  document.getElementById('tellingDatum').value = todayStr();
}

// Rebuilds the Scouten- and Analyse-tab afdeling dropdowns from the current
// department list. Called on init and whenever departments are added,
// renamed or removed via Instellingen.
function populateAfdelingSelects() {
  const afdelingSelect = document.getElementById('afdelingSelect');
  const wantedAfdeling = data.departments.some(d => d.id === currentAfdeling) ? currentAfdeling : (data.departments[0] ? data.departments[0].id : null);
  afdelingSelect.innerHTML = '';
  data.departments.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.name;
    afdelingSelect.appendChild(opt);
  });
  currentAfdeling = wantedAfdeling;
  if (currentAfdeling) afdelingSelect.value = currentAfdeling;

  const analyseSelect = document.getElementById('analyseAfdelingSelect');
  const keepAnalyseVal = analyseSelect.value;
  analyseSelect.innerHTML = '<option value="alle">Alle afdelingen</option>';
  data.departments.forEach(d => {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.name;
    analyseSelect.appendChild(opt);
  });
  const stillValid = keepAnalyseVal === 'alle' || data.departments.some(d => d.id === keepAnalyseVal);
  analyseSelect.value = stillValid ? keepAnalyseVal : 'alle';

  renderVakSelect();
  renderDupSelect();
}

function renderVakSelect() {
  const vakSelect = document.getElementById('vakSelect');
  const dept = getDept(currentAfdeling);
  vakSelect.innerHTML = '';
  if (!dept) return;
  for (let i = 1; i <= dept.vakCount; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Vak ${i}`;
    vakSelect.appendChild(opt);
  }
  if (!dept.vakken[currentVak]) currentVak = '1';
  vakSelect.value = currentVak;
}

function renderDupSelect() {
  const dupSelect = document.getElementById('dupSelect');
  const dept = getDept(currentAfdeling);
  dupSelect.innerHTML = '';
  if (!dept) return;
  for (let i = 1; i <= dept.duponcheliaCount; i++) {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = `Vangbak ${i}`;
    dupSelect.appendChild(opt);
  }
  if (!dept.duponchelia[currentDup]) currentDup = '1';
  dupSelect.value = currentDup;
}

function getVak(afdelingId, vak) {
  const dept = getDept(afdelingId);
  return dept ? dept.vakken[vak] : null;
}

/* ---------- Card status ---------- */

function renderCardStatus() {
  const vak = getVak(currentAfdeling, currentVak);
  if (!vak) return;
  document.getElementById('vakTitel').textContent = `— ${deptName(currentAfdeling)}, Vak ${currentVak}`;
  const days = daysSince(vak.card.sideStartDate);
  const maxDays = settings.cardMaxDays;
  const warn = days !== null && days >= maxDays;
  document.getElementById('cardStatusBody').innerHTML = `
    <div class="status-line"><span>Huidige kant</span><span class="val">${vak.card.side}</span></div>
    <div class="status-line"><span>In gebruik sinds</span><span class="val">${fmtDate(vak.card.sideStartDate)}</span></div>
    <div class="status-line"><span>Dagen in gebruik</span><span class="val">${days} ${warn ? `<span class="badge warn">⚠️ draaien/vervangen</span>` : `<span class="badge ok">OK</span>`}</span></div>
  `;
}

function initCardActions() {
  document.getElementById('btnGedraaid').addEventListener('click', () => {
    const vak = getVak(currentAfdeling, currentVak);
    if (!vak) return;
    const effDate = document.getElementById('tellingDatum').value || todayStr();
    vak.card.side = vak.card.side === 'A' ? 'B' : 'A';
    vak.card.sideStartDate = effDate;
    saveData();
    if (syncHook()) syncSaveKaart(currentAfdeling, currentVak, vak.card.side, vak.card.sideStartDate);
    renderCardStatus();
    toast(`Kaart gedraaid naar kant ${vak.card.side}`);
  });

  document.getElementById('btnVervangen').addEventListener('click', () => {
    const vak = getVak(currentAfdeling, currentVak);
    if (!vak) return;
    const effDate = document.getElementById('tellingDatum').value || todayStr();
    vak.card.side = 'A';
    vak.card.sideStartDate = effDate;
    saveData();
    if (syncHook()) syncSaveKaart(currentAfdeling, currentVak, vak.card.side, vak.card.sideStartDate);
    renderCardStatus();
    toast('Nieuwe vangkaart geplaatst');
  });
}

/* ---------- Telling form ---------- */

function initTellingForm() {
  document.getElementById('tellingForm').addEventListener('submit', e => {
    e.preventDefault();
    const vak = getVak(currentAfdeling, currentVak);
    if (!vak) return;
    const reading = {
      id: genId(),
      date: document.getElementById('tellingDatum').value || todayStr(),
      side: vak.card.side,
      trips: Number(document.getElementById('inputTrips').value) || 0,
      luis: Number(document.getElementById('inputLuis').value) || 0,
      wolluis: Number(document.getElementById('inputWolluis').value) || 0,
      witteVlieg: Number(document.getElementById('inputWitteVlieg').value) || 0,
      notitie: document.getElementById('inputNotitie').value.trim(),
      door: (syncCurrentUser() || {}).email || ''
    };
    vak.readings.push(reading);
    saveData();
    if (syncHook()) syncSaveTelling(currentAfdeling, currentVak, reading);
    renderVakHistorie();
    if (document.activeElement) document.activeElement.blur();
    document.getElementById('tellingForm').reset();
    document.getElementById('tellingDatum').value = todayStr();
    toast('Telling opgeslagen');
  });
}

function renderVakHistorie() {
  const vak = getVak(currentAfdeling, currentVak);
  const el = document.getElementById('vakHistorie');
  if (!vak) { el.innerHTML = ''; return; }
  const list = [...vak.readings].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) {
    el.innerHTML = '<p class="muted">Nog geen tellingen voor dit vak.</p>';
    return;
  }
  el.innerHTML = list.map(r => `
    <div class="hist-item">
      <div>
        <div><strong>${fmtDate(r.date)}</strong> · kant ${r.side}${r.door ? ' · door ' + escapeHtml(r.door.split('@')[0]) : ''}</div>
        <div class="meta">${bugIcon('trips')}${r.trips} · ${bugIcon('luis')}${r.luis} · ${bugIcon('wolluis')}${r.wolluis} · ${bugIcon('witteVlieg')}${r.witteVlieg}${r.notitie ? ' · ' + escapeHtml(r.notitie) : ''}</div>
      </div>
      <button class="del-btn" data-id="${r.id}" aria-label="Verwijderen">🗑️</button>
    </div>
  `).join('');
  el.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const vak2 = getVak(currentAfdeling, currentVak);
      vak2.readings = vak2.readings.filter(r => r.id !== btn.dataset.id);
      saveData();
      if (syncHook()) syncDeleteTelling(btn.dataset.id);
      renderVakHistorie();
    });
  });
}

/* ---------- Duponchelia ---------- */

function renderDuponchelia() {
  document.getElementById('duponcheliaAfdelingLabel').textContent = `— ${deptName(currentAfdeling)}`;
  const dept = getDept(currentAfdeling);
  const el = document.getElementById('duponcheliaList');
  if (!dept) { el.innerHTML = ''; return; }
  const maxDays = settings.pheromoneMaxDays;

  const num = currentDup;
  const trap = dept.duponchelia[num];
  if (!trap) { el.innerHTML = ''; return; }
  const days = daysSince(trap.pheromoneStartDate);
  const warn = days !== null && days >= maxDays;
  const lastReading = [...trap.readings].sort((a, b) => b.date.localeCompare(a.date))[0];

  el.innerHTML = `
    <div class="dup-trap">
      <div class="row1">
        <strong>Vangbak ${num}</strong>
        ${warn ? `<span class="badge warn">⚠️ feromoon vervangen</span>` : `<span class="badge ok">feromoon OK (${days}d)</span>`}
      </div>
      <div class="muted" style="margin-bottom:0.5rem;">Feromoon geplaatst: ${fmtDate(trap.pheromoneStartDate)}${lastReading ? ` · Laatste telling: ${lastReading.aantal} op ${fmtDate(lastReading.date)}` : ''}</div>
      <div class="count-row">
        <label class="field-aantal">Aantal
          <input type="number" min="0" inputmode="numeric" id="dupCount-${num}" value="0">
        </label>
        <label class="field-datum">Datum
          <input type="date" id="dupDate-${num}" value="${todayStr()}">
        </label>
        <button class="btn secondary" data-save-dup="${num}">Opslaan</button>
      </div>
      <div class="btn-row" style="margin-top:0.5rem;">
        <button class="btn secondary" data-replace-pher="${num}">🆕 Feromoon vervangen</button>
      </div>
    </div>
  `;

  el.querySelector('[data-save-dup]').addEventListener('click', () => {
    const trap2 = getDept(currentAfdeling).duponchelia[num];
    const aantal = Number(document.getElementById(`dupCount-${num}`).value) || 0;
    const date = document.getElementById(`dupDate-${num}`).value || todayStr();
    const newReading = { id: genId(), date, aantal };
    trap2.readings.push(newReading);
    saveData();
    if (syncHook()) syncSaveBakTelling(currentAfdeling, num, newReading);
    renderDuponchelia();
    toast(`Telling vangbak ${num} opgeslagen`);
  });

  el.querySelector('[data-replace-pher]').addEventListener('click', () => {
    const trap2 = getDept(currentAfdeling).duponchelia[num];
    trap2.pheromoneStartDate = todayStr();
    saveData();
    if (syncHook()) syncSavePheromoon(currentAfdeling, num, trap2.pheromoneStartDate);
    renderDuponchelia();
    toast(`Feromoon vangbak ${num} vervangen`);
  });
}

/* ---------- Render whole Scouten tab ---------- */

function renderScoutenTab() {
  const empty = document.getElementById('scoutenEmpty');
  const hasDept = data.departments.length > 0;
  document.querySelectorAll('#scouten .card:not(#scoutenEmpty)').forEach(c => c.classList.toggle('hidden', !hasDept));
  document.querySelector('#scouten .selectors').classList.toggle('hidden', !hasDept);
  empty.classList.toggle('hidden', hasDept);
  if (!hasDept) return;
  renderCardStatus();
  renderVakHistorie();
  renderDuponchelia();
}

/* ---------- Analyse tab ---------- */

function initAnalyseSelectors() {
  const sel = document.getElementById('analyseAfdelingSelect');
  sel.addEventListener('change', renderAnalyse);
  document.getElementById('analysePeriodeSelect').addEventListener('change', renderAnalyse);
}

function getSelectedDepartments() {
  const val = document.getElementById('analyseAfdelingSelect').value;
  return val === 'alle' ? data.departments.map(d => d.id) : [val];
}

function getPeriodCutoff() {
  const val = document.getElementById('analysePeriodeSelect').value;
  if (val === 'alles') return null;
  const days = Number(val);
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

function collectVakRows(deps, cutoff) {
  const rows = [];
  deps.forEach(depId => {
    const dept = getDept(depId);
    if (!dept) return;
    Object.keys(dept.vakken).forEach(num => {
      const vak = dept.vakken[num];
      const inPeriod = vak.readings.filter(r => !cutoff || r.date >= cutoff);
      const sums = { trips: 0, luis: 0, wolluis: 0, witteVlieg: 0 };
      inPeriod.forEach(r => INSECTS.forEach(i => sums[i.key] += r[i.key]));
      const last = [...vak.readings].sort((a, b) => b.date.localeCompare(a.date))[0];
      rows.push({ dep: depId, depName: dept.name, num, sums, total: INSECTS.reduce((s, i) => s + sums[i.key], 0), last, card: vak.card });
    });
  });
  return rows;
}

function renderTotals(rows) {
  const totals = { trips: 0, luis: 0, wolluis: 0, witteVlieg: 0 };
  rows.forEach(r => INSECTS.forEach(i => totals[i.key] += r.sums[i.key]));
  document.getElementById('totalsGrid').innerHTML = INSECTS.map(i => `
    <div class="total-tile">
      <span class="num">${totals[i.key]}</span>
      <span class="lbl">${bugIcon(i.key)}${i.label}</span>
    </div>
  `).join('');
}

function renderAttention(deps) {
  const items = [];
  deps.forEach(depId => {
    const dept = getDept(depId);
    if (!dept) return;
    Object.keys(dept.vakken).forEach(num => {
      const days = daysSince(dept.vakken[num].card.sideStartDate);
      if (days >= settings.cardMaxDays) {
        items.push(`🗂️ ${escapeHtml(dept.name)}, Vak ${num}: vangkaart al ${days} dagen op kant ${dept.vakken[num].card.side} — draaien/vervangen.`);
      }
    });
    Object.keys(dept.duponchelia).forEach(num => {
      const days = daysSince(dept.duponchelia[num].pheromoneStartDate);
      if (days >= settings.pheromoneMaxDays) {
        items.push(`🪤 ${escapeHtml(dept.name)}, Duponchelia vangbak ${num}: feromoon al ${days} dagen oud — vervangen.`);
      }
    });
  });
  const el = document.getElementById('attentionList');
  el.innerHTML = items.length
    ? items.map(t => `<div class="attention-item">${t}</div>`).join('')
    : '<p class="muted">Geen aandachtspunten. 👍</p>';
}

function renderVakTableAndChart(rows) {
  const sorted = [...rows].sort((a, b) => b.total - a.total);
  const tbody = document.querySelector('#vakTable tbody');
  tbody.innerHTML = sorted.map(r => `
    <tr>
      <td>${escapeHtml(r.depName)}-${r.num}</td>
      <td>${r.sums.trips}</td>
      <td>${r.sums.luis}</td>
      <td>${r.sums.wolluis}</td>
      <td>${r.sums.witteVlieg}</td>
      <td>${r.last ? fmtDate(r.last.date) : '—'}</td>
    </tr>
  `).join('');

  renderChart(sorted.slice(0, 20));
}

function renderChart(rows) {
  const svg = document.getElementById('chartPerVak');
  const maxTotal = Math.max(1, ...rows.map(r => r.total));
  const barW = 22, gap = 6, leftPad = 4, bottomPad = 26, topPad = 10;
  const width = rows.length * (barW + gap) + leftPad;
  const chartH = 180 - bottomPad - topPad;
  svg.setAttribute('viewBox', `0 0 ${width} 180`);
  svg.setAttribute('width', width);

  let bars = '';
  rows.forEach((r, idx) => {
    const x = leftPad + idx * (barW + gap);
    let yOffset = 0;
    let segs = '';
    INSECTS.forEach(ins => {
      const val = r.sums[ins.key];
      if (val <= 0) return;
      const h = (val / maxTotal) * chartH;
      const y = topPad + chartH - yOffset - h;
      segs += `<rect x="${x}" y="${y}" width="${barW}" height="${h}" fill="${ins.color}"><title>${ins.label}: ${val}</title></rect>`;
      yOffset += h;
    });
    if (!segs) {
      segs = `<rect x="${x}" y="${topPad + chartH - 1}" width="${barW}" height="1" fill="var(--border)"></rect>`;
    }
    bars += segs;
    bars += `<text x="${x + barW / 2}" y="${180 - 8}" font-size="9" text-anchor="middle" fill="currentColor">${escapeHtml(r.depName)}-${r.num}</text>`;
  });

  svg.innerHTML = `<g style="color:var(--muted)">${bars}</g>`;
}

function renderDuponcheliaAnalyse(deps, cutoff) {
  const el = document.getElementById('duponcheliaAnalyse');
  const rows = [];
  let html = '';
  deps.forEach(depId => {
    const dept = getDept(depId);
    if (!dept) return;
    Object.keys(dept.duponchelia).forEach(num => {
      const trap = dept.duponchelia[num];
      const inPeriod = trap.readings.filter(r => !cutoff || r.date >= cutoff);
      const total = inPeriod.reduce((s, r) => s + r.aantal, 0);
      const days = daysSince(trap.pheromoneStartDate);
      const warn = days !== null && days >= settings.pheromoneMaxDays;
      rows.push({ label: `${dept.name}-${num}`, total, warn });
      html += `<div class="status-line"><span>Vangbak ${num} (${escapeHtml(dept.name)})</span><span class="val">${total} in periode ${warn ? '· <span class="badge warn">⚠️ feromoon</span>' : ''}</span></div>`;
    });
  });
  el.innerHTML = html || '<p class="muted">Geen data.</p>';
  renderDupChart(rows);
}

function renderDupChart(rows) {
  const svg = document.getElementById('chartDuponchelia');
  if (!rows.length) { svg.innerHTML = ''; return; }
  const maxTotal = Math.max(1, ...rows.map(r => r.total));
  const barW = 26, gap = 10, leftPad = 4, bottomPad = 26, topPad = 10;
  const width = rows.length * (barW + gap) + leftPad;
  const chartH = 180 - bottomPad - topPad;
  svg.setAttribute('viewBox', `0 0 ${width} 180`);
  svg.setAttribute('width', width);

  let bars = '';
  rows.forEach((r, idx) => {
    const x = leftPad + idx * (barW + gap);
    const h = Math.max((r.total / maxTotal) * chartH, r.total > 0 ? 1 : 0);
    const y = topPad + chartH - h;
    const color = r.warn ? 'var(--accent)' : 'var(--primary)';
    bars += `<rect x="${x}" y="${y}" width="${barW}" height="${h || 1}" style="fill:${h ? color : 'var(--border)'}"><title>Vangbak ${escapeHtml(r.label)}: ${r.total}${r.warn ? ' (feromoon aan vervanging toe)' : ''}</title></rect>`;
    bars += `<text x="${x + barW / 2}" y="${180 - 8}" font-size="9" text-anchor="middle" fill="currentColor">${escapeHtml(r.label)}</text>`;
  });

  svg.innerHTML = `<g style="color:var(--muted)">${bars}</g>`;
}

/* ---------- Jaaroverzicht: rij = vak, kolom = week ---------- */

// Ondergrens per kleurstap, in aantal gevonden insecten per week. Vast, zodat
// afdelingen en jaren onderling te vergelijken zijn.
const YEAR_STEPS = [0, 1, 4, 9, 16];
const YEAR_ALPHA = ['', '40', '80', 'bf', 'ff'];
const YEAR_PESTS = [
  { key: 'alles', label: 'Alles', color: '#c0392b' },
  ...INSECTS,
  { key: 'duponchelia', label: 'Duponchelia', color: '#b5562a' }
];
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

let yearPest = 'alles';
let yearSelected = null; // { dep, num, week }

// ISO-week: week 1 bevat de eerste donderdag, dus 29 december kan week 1 van
// het volgende jaar zijn.
function isoWeek(dateStr) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const year = d.getUTCFullYear();
  return { year, week: Math.ceil(((d - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7) };
}

function weeksInYear(year) {
  return isoWeek(`${year}-12-28`).week;
}

// Maand waarin de donderdag van deze week valt.
function monthOfWeek(year, week) {
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const thursday = 4 + 4 - (jan4.getUTCDay() || 7) + (week - 1) * 7;
  return new Date(Date.UTC(year, 0, thursday)).getUTCMonth();
}

function yearRows(dept) {
  return Object.entries(yearPest === 'duponchelia' ? dept.duponchelia : dept.vakken)
    .sort((a, b) => a[0] - b[0]);
}

function yearValue(reading) {
  if (yearPest === 'duponchelia') return reading.aantal;
  if (yearPest === 'alles') return INSECTS.reduce((s, i) => s + reading[i.key], 0);
  return reading[yearPest];
}

function yearLevel(total) {
  return YEAR_STEPS.filter(min => total >= min).length - 1;
}

function yearColor(level) {
  const pest = YEAR_PESTS.find(p => p.key === yearPest);
  return level === 0 ? 'var(--border)' : pest.color + YEAR_ALPHA[level];
}

function renderYearSelect() {
  const sel = document.getElementById('yearSelect');
  const current = isoWeek(todayStr()).year;
  const years = new Set([current]);
  data.departments.forEach(d => [...Object.values(d.vakken), ...Object.values(d.duponchelia)]
    .forEach(p => p.readings.forEach(r => { if (r.date) years.add(isoWeek(r.date).year); })));
  const wanted = Number(sel.value) || current;
  sel.innerHTML = [...years].sort((a, b) => b - a).map(y => `<option value="${y}">${y}</option>`).join('');
  sel.value = years.has(wanted) ? wanted : current;
  return Number(sel.value);
}

function renderYearMaps() {
  const year = renderYearSelect();
  const weeks = weeksInYear(year);
  const now = isoWeek(todayStr());
  const rowName = yearPest === 'duponchelia' ? 'Bak' : 'Vak';
  const el = document.getElementById('yearMaps');
  // Verversen mag de schuifstand niet verspringen.
  const scroll = {};
  el.querySelectorAll('.year-scroll[data-placed]').forEach(s => { scroll[s.dataset.dep] = s.scrollLeft; });

  document.getElementById('yearPests').innerHTML = YEAR_PESTS.map(p =>
    `<button type="button" data-pest="${p.key}" aria-pressed="${p.key === yearPest}"><span class="year-dot" style="background:${p.color}"></span>${p.label}</button>`).join('');

  const months = [];
  for (let w = 1; w <= weeks; w++) {
    const m = monthOfWeek(year, w);
    if (months.length && months[months.length - 1].m === m) months[months.length - 1].n++;
    else months.push({ m, n: 1 });
  }
  const monthHtml = months.map(x => `<span class="year-month" style="grid-column:span ${x.n}">${MONTHS[x.m]}</span>`).join('');

  const depts = getSelectedDepartments().map(getDept).filter(Boolean);
  el.innerHTML = depts.map(dept => {
    const rows = yearRows(dept);
    if (!rows.length) return `<h3>Afdeling ${escapeHtml(dept.name)}</h3><p class="muted">Geen vangbakken in deze afdeling.</p>`;
    const body = rows.map(([num, row]) => {
      const perWeek = {};
      row.readings.forEach(r => {
        const iw = r.date ? isoWeek(r.date) : {};
        if (iw.year === year) perWeek[iw.week] = (perWeek[iw.week] || 0) + yearValue(r);
      });
      let cells = '';
      for (let w = 1; w <= weeks; w++) {
        const total = perWeek[w];
        const future = year > now.year || (year === now.year && w > now.week);
        const label = `${rowName} ${num}, week ${w}: ${total === undefined ? (future ? 'nog niet geweest' : 'niet geteld') : total}`;
        const cls = total === undefined ? (future ? ' future' : ' none') : '';
        const picked = yearSelected && yearSelected.dep === dept.id && yearSelected.num === num && yearSelected.week === w;
        cells += `<button type="button" class="year-cell${cls}${picked ? ' picked' : ''}" data-num="${num}" data-week="${w}" title="${label}" aria-label="${label}"${total === undefined ? '' : ` style="background:${yearColor(yearLevel(total))}"`}></button>`;
      }
      return `<span class="year-row">${rowName} ${num}</span>${cells}`;
    }).join('');
    return `<h3>Afdeling ${escapeHtml(dept.name)}</h3>
      <div class="year-scroll" data-dep="${dept.id}"><div class="year-grid" style="grid-template-columns:auto repeat(${weeks}, minmax(16px, 1fr))"><span class="year-row"></span>${monthHtml}${body}</div></div>`;
  }).join('') || '<p class="muted">Nog geen afdelingen.</p>';

  el.querySelectorAll('.year-scroll').forEach(s => {
    if (!s.clientWidth) return; // tabblad nog niet zichtbaar
    const kept = scroll[s.dataset.dep];
    // Eerste keer: de huidige week rechts in beeld.
    const week = year === now.year ? now.week : 1;
    const cell = s.querySelector(`[data-week="${week}"]`);
    s.scrollLeft = kept !== undefined ? kept : cell.offsetLeft + cell.offsetWidth * 2 - s.clientWidth;
    s.dataset.placed = '1';
  });

  const ranges = YEAR_STEPS.map((min, i) => {
    const next = YEAR_STEPS[i + 1];
    return next === undefined ? `${min}+` : next - 1 === min ? `${min}` : `${min}–${next - 1}`;
  });
  document.getElementById('yearLegend').innerHTML =
    '<span><i class="none"></i>niet geteld</span>' +
    ranges.map((t, i) => `<span><i style="background:${yearColor(i)}"></i>${t}</span>`).join('');
  renderYearDetail(year, rowName);
}

function renderYearDetail(year, rowName) {
  const el = document.getElementById('yearDetail');
  const s = yearSelected;
  const dept = s && getDept(s.dep);
  const row = dept && yearRows(dept).find(([num]) => num === s.num);
  if (!row || !getSelectedDepartments().includes(s.dep)) {
    el.textContent = 'Tik op een vakje voor de telling van die week.';
    return;
  }
  const found = row[1].readings
    .filter(r => r.date && isoWeek(r.date).year === year && isoWeek(r.date).week === s.week)
    .sort((a, b) => a.date.localeCompare(b.date));
  const lines = found.map(r => {
    const counts = yearPest === 'duponchelia' ? `${r.aantal} gevonden`
      : INSECTS.map(i => `${i.label.toLowerCase()} ${r[i.key]}`).join(', ');
    return `<div>${fmtDate(r.date)}: ${counts}${r.notitie ? ' · ' + escapeHtml(r.notitie) : ''}</div>`;
  });
  el.innerHTML = `<strong>Afdeling ${escapeHtml(dept.name)}, ${rowName.toLowerCase()} ${s.num}, week ${s.week}</strong>${lines.join('') || '<div>Niet geteld</div>'}`;
}

function initYearMaps() {
  document.getElementById('yearSelect').addEventListener('change', () => {
    yearSelected = null;
    document.getElementById('yearMaps').innerHTML = '';
    renderYearMaps();
  });
  document.getElementById('yearPests').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    // Een vak en een vangbak met hetzelfde nummer zijn niet hetzelfde.
    if ((btn.dataset.pest === 'duponchelia') !== (yearPest === 'duponchelia')) yearSelected = null;
    yearPest = btn.dataset.pest;
    renderYearMaps();
    document.querySelector(`#yearPests [data-pest="${yearPest}"]`).focus();
  });
  document.getElementById('yearMaps').addEventListener('click', e => {
    const cell = e.target.closest('.year-cell');
    if (!cell) return;
    document.querySelectorAll('.year-cell.picked').forEach(c => c.classList.remove('picked'));
    cell.classList.add('picked');
    yearSelected = { dep: cell.closest('.year-scroll').dataset.dep, num: cell.dataset.num, week: Number(cell.dataset.week) };
    renderYearDetail(Number(document.getElementById('yearSelect').value), yearPest === 'duponchelia' ? 'Bak' : 'Vak');
  });
}

function renderAnalyse() {
  const deps = getSelectedDepartments();
  const cutoff = getPeriodCutoff();
  const rows = collectVakRows(deps, cutoff);
  renderTotals(rows);
  renderAttention(deps);
  renderVakTableAndChart(rows);
  renderYearMaps();
  renderDuponcheliaAnalyse(deps, cutoff);
}

/* ---------- Export / share ---------- */

function buildCsv(deps, cutoff) {
  const lines = ['Type;Afdeling;Nummer;Datum;KantOfFeromoon;Trips;Luis;Wolluis;WitteVlieg;AantalDuponchelia;Notitie'];
  deps.forEach(depId => {
    const dept = getDept(depId);
    if (!dept) return;
    Object.keys(dept.vakken).forEach(num => {
      dept.vakken[num].readings.filter(r => !cutoff || r.date >= cutoff).forEach(r => {
        lines.push(['Vak', dept.name, num, r.date, r.side, r.trips, r.luis, r.wolluis, r.witteVlieg, '', r.notitie].map(escapeCsv).join(';'));
      });
    });
    Object.keys(dept.duponchelia).forEach(num => {
      dept.duponchelia[num].readings.filter(r => !cutoff || r.date >= cutoff).forEach(r => {
        lines.push(['Duponchelia', dept.name, num, r.date, '', '', '', '', '', r.aantal, ''].map(escapeCsv).join(';'));
      });
    });
  });
  return lines.join('\n');
}

function buildSummaryText(deps, cutoff) {
  const rows = collectVakRows(deps, cutoff);
  const totals = { trips: 0, luis: 0, wolluis: 0, witteVlieg: 0 };
  rows.forEach(r => INSECTS.forEach(i => totals[i.key] += r.sums[i.key]));
  const periodeLabel = document.getElementById('analysePeriodeSelect').selectedOptions[0].textContent;
  const afdLabel = deps.length === data.departments.length ? 'alle afdelingen' : 'afdeling ' + deps.map(deptName).join(', ');

  let text = `Plaagscouting analyse — ${afdLabel} (${periodeLabel})\n`;
  text += `Datum export: ${fmtDate(todayStr())}\n\n`;
  text += `Totalen:\n`;
  INSECTS.forEach(i => { text += `  ${i.label}: ${totals[i.key]}\n`; });

  const top5 = [...rows].sort((a, b) => b.total - a.total).filter(r => r.total > 0).slice(0, 5);
  if (top5.length) {
    text += `\nTop vakken (hoogste aantallen):\n`;
    top5.forEach(r => { text += `  ${r.depName}, Vak ${r.num}: ${r.total} (T${r.sums.trips} L${r.sums.luis} W${r.sums.wolluis} Wv${r.sums.witteVlieg})\n`; });
  }

  const attentionItems = [];
  deps.forEach(depId => {
    const dept = getDept(depId);
    if (!dept) return;
    Object.keys(dept.vakken).forEach(num => {
      const days = daysSince(dept.vakken[num].card.sideStartDate);
      if (days >= settings.cardMaxDays) attentionItems.push(`${dept.name}, Vak ${num}: kaart ${days} dagen oud (kant ${dept.vakken[num].card.side})`);
    });
    Object.keys(dept.duponchelia).forEach(num => {
      const days = daysSince(dept.duponchelia[num].pheromoneStartDate);
      if (days >= settings.pheromoneMaxDays) attentionItems.push(`${dept.name}, Duponchelia vangbak ${num}: feromoon ${days} dagen oud`);
    });
  });
  if (attentionItems.length) {
    text += `\nAandachtspunten:\n`;
    attentionItems.forEach(t => { text += `  - ${t}\n`; });
  }

  text += `\n(Volledige data als CSV bijgevoegd)`;
  return text;
}

function downloadCsvBlob(csv, filename) {
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function shareAnalyse() {
  const deps = getSelectedDepartments();
  const cutoff = getPeriodCutoff();
  const text = buildSummaryText(deps, cutoff);
  const csv = buildCsv(deps, cutoff);
  const filename = `scouting-analyse-${todayStr()}.csv`;

  try {
    if (navigator.canShare) {
      const file = new File([csv], filename, { type: 'text/csv' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'Plaagscouting analyse', text, files: [file] });
        return;
      }
    }
    if (navigator.share) {
      await navigator.share({ title: 'Plaagscouting analyse', text });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    console.warn('Delen mislukt, gebruik e-mail fallback', e);
  }

  downloadCsvBlob(csv, filename);
  const emails = settings.defaultEmails || '';
  const subject = encodeURIComponent('Plaagscouting analyse');
  const body = encodeURIComponent(text + '\n\n(CSV-bestand is gedownload — voeg het handmatig toe als bijlage)');
  window.location.href = `mailto:${emails}?subject=${subject}&body=${body}`;
}

function initShareButtons() {
  document.getElementById('btnShareAnalyse').addEventListener('click', shareAnalyse);
  document.getElementById('btnDownloadCsv').addEventListener('click', () => {
    const deps = getSelectedDepartments();
    const cutoff = getPeriodCutoff();
    downloadCsvBlob(buildCsv(deps, cutoff), `scouting-analyse-${todayStr()}.csv`);
  });
}

/* ---------- Afdelingen beheren (Instellingen) ---------- */

function renderDeptManageList() {
  const el = document.getElementById('deptManageList');
  if (!data.departments.length) {
    el.innerHTML = '<p class="muted">Nog geen afdelingen. Voeg er hieronder een toe.</p>';
    return;
  }
  el.innerHTML = data.departments.map(d => `
    <div class="dept-row" data-id="${d.id}">
      <input type="text" class="dept-name" value="${escapeHtml(d.name)}" placeholder="Naam afdeling" aria-label="Naam afdeling">
      <label class="dept-mini">Vakken
        <input type="number" min="1" max="200" class="dept-vakcount" value="${d.vakCount}">
      </label>
      <label class="dept-mini">Duponchelia
        <input type="number" min="0" max="50" class="dept-dupcount" value="${d.duponcheliaCount}">
      </label>
      <button class="icon-btn dept-delete" data-id="${d.id}" aria-label="Afdeling verwijderen">🗑️</button>
    </div>
  `).join('');

  el.querySelectorAll('.dept-name').forEach(input => {
    input.addEventListener('change', () => {
      const dept = getDept(input.closest('.dept-row').dataset.id);
      const newName = input.value.trim();
      if (!dept || !newName) { input.value = dept ? dept.name : ''; return; }
      dept.name = newName;
      saveData();
      if (syncHook()) syncSaveAfdeling(dept);
      populateAfdelingSelects();
      renderScoutenTab();
      toast('Afdeling hernoemd');
    });
  });

  el.querySelectorAll('.dept-vakcount').forEach(input => {
    input.addEventListener('change', () => {
      const dept = getDept(input.closest('.dept-row').dataset.id);
      if (!dept) return;
      applyVakCount(dept, input);
    });
  });

  el.querySelectorAll('.dept-dupcount').forEach(input => {
    input.addEventListener('change', () => {
      const dept = getDept(input.closest('.dept-row').dataset.id);
      if (!dept) return;
      applyDupCount(dept, input);
    });
  });

  el.querySelectorAll('.dept-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const dept = getDept(btn.dataset.id);
      if (!dept) return;
      if (!confirm(`Afdeling "${dept.name}" en alle bijbehorende tellingen verwijderen? Dit kan niet ongedaan gemaakt worden.`)) return;
      data.departments = data.departments.filter(d => d.id !== dept.id);
      saveData();
      if (syncHook()) syncDeleteAfdeling(dept.id);
      renderDeptManageList();
      populateAfdelingSelects();
      renderScoutenTab();
      toast('Afdeling verwijderd');
    });
  });
}

function applyVakCount(dept, input) {
  const newCount = Math.max(1, Number(input.value) || dept.vakCount);
  if (newCount === dept.vakCount) { input.value = newCount; return; }
  if (newCount < dept.vakCount) {
    if (!confirm(`Dit verwijdert de historie van vak ${newCount + 1} t/m ${dept.vakCount} in "${dept.name}". Doorgaan?`)) {
      input.value = dept.vakCount;
      return;
    }
    for (let i = newCount + 1; i <= dept.vakCount; i++) delete dept.vakken[i];
  } else {
    for (let i = dept.vakCount + 1; i <= newCount; i++) {
      dept.vakken[i] = { card: { side: 'A', sideStartDate: todayStr() }, readings: [] };
    }
  }
  dept.vakCount = newCount;
  saveData();
  if (syncHook()) syncSaveAfdeling(dept);
  renderVakSelect();
  renderScoutenTab();
  toast('Aantal vakken bijgewerkt');
}

function applyDupCount(dept, input) {
  const newCount = Math.max(0, Number(input.value) || 0);
  if (newCount === dept.duponcheliaCount) { input.value = newCount; return; }
  if (newCount < dept.duponcheliaCount) {
    if (!confirm(`Dit verwijdert de historie van vangbak ${newCount + 1} t/m ${dept.duponcheliaCount} in "${dept.name}". Doorgaan?`)) {
      input.value = dept.duponcheliaCount;
      return;
    }
    for (let i = newCount + 1; i <= dept.duponcheliaCount; i++) delete dept.duponchelia[i];
  } else {
    for (let i = dept.duponcheliaCount + 1; i <= newCount; i++) {
      dept.duponchelia[i] = { pheromoneStartDate: todayStr(), readings: [] };
    }
  }
  dept.duponcheliaCount = newCount;
  saveData();
  if (syncHook()) syncSaveAfdeling(dept);
  renderDupSelect();
  renderScoutenTab();
  toast('Aantal vangbakken bijgewerkt');
}

function initDeptManagement() {
  document.getElementById('btnAddDept').addEventListener('click', () => {
    const existingNumbers = data.departments.map(d => Number(d.name)).filter(n => !isNaN(n));
    const nextName = existingNumbers.length ? String(Math.max(...existingNumbers) + 1) : 'Nieuwe afdeling';
    const dept = makeDepartment(nextName);
    data.departments.push(dept);
    saveData();
    if (syncHook()) syncAddAfdeling(dept);
    renderDeptManageList();
    populateAfdelingSelects();
    currentAfdeling = dept.id;
    document.getElementById('afdelingSelect').value = dept.id;
    renderVakSelect();
    renderDupSelect();
    renderScoutenTab();
    toast(`Afdeling "${nextName}" toegevoegd`);
  });
}

/* ---------- Settings modal ---------- */

function initSettingsModal() {
  const modal = document.getElementById('settingsModal');
  document.getElementById('copyrightYear').textContent = new Date().getFullYear();
  const setModalOpen = open => {
    modal.classList.toggle('hidden', !open);
    document.body.classList.toggle('modal-open', open);
  };
  document.getElementById('settingsBtn').addEventListener('click', () => {
    document.getElementById('defaultEmails').value = settings.defaultEmails;
    document.getElementById('cardMaxDays').value = settings.cardMaxDays;
    document.getElementById('pheromoneMaxDays').value = settings.pheromoneMaxDays;
    renderDeptManageList();
    const me = syncCurrentUser() || {};
    document.getElementById('accountInfo').textContent = `Ingelogd als ${me.email || '?'} — locatie: ${me.locatieNaam || 'onbekend'}`;
    setModalOpen(true);
  });
  document.getElementById('closeSettings').addEventListener('click', () => setModalOpen(false));
  modal.addEventListener('click', e => { if (e.target === modal) setModalOpen(false); });

  document.getElementById('saveSettings').addEventListener('click', () => {
    settings.defaultEmails = document.getElementById('defaultEmails').value.trim();
    settings.cardMaxDays = Number(document.getElementById('cardMaxDays').value) || 14;
    settings.pheromoneMaxDays = Number(document.getElementById('pheromoneMaxDays').value) || 42;
    saveSettings();
    if (syncHook()) syncSaveSettings(settings);
    renderScoutenTab();
    toast('Instellingen opgeslagen');
    setModalOpen(false);
  });

  document.getElementById('btnExportBackup').addEventListener('click', () => {
    const payload = JSON.stringify({
      data, settings,
      nietVerstuurd: loadQueue(),
      geweigerd: syncReadJson(SYNC_REJECTED_KEY, []),
      lokaalVoorSync: syncReadJson(LOCAL_COPY_KEY, null)
    }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scouting-backup-${todayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  });

  document.getElementById('btnImportBackup').addEventListener('click', () => {
    document.getElementById('importFile').click();
  });

  document.getElementById('importFile').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed.data || !parsed.data.departments) throw new Error('Ongeldig back-up bestand');
        if (!confirm('Gegevens op deze telefoon vervangen door deze back-up? De back-up wordt niet naar de server gestuurd: bij de volgende synchronisatie zie je weer de gegevens van de server.')) return;
        data = parsed.data;
        if (data.departments && !Array.isArray(data.departments)) {
          data.departments = migrateDepartments(data.departments);
        }
        syncUpgradeLocal(data);
        settings = { ...defaultSettings(), ...(parsed.settings || {}) };
        saveData();
        saveSettings();
        populateAfdelingSelects();
        renderDeptManageList();
        renderScoutenTab();
        renderAnalyse();
        toast('Back-up geïmporteerd');
        document.getElementById('settingsModal').classList.add('hidden');
      } catch (err) {
        alert('Kon back-up niet importeren: ' + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('btnResetData').addEventListener('click', () => {
    if (!confirm('Gegevens op deze telefoon wissen? De gegevens op de server blijven staan en worden daarna opnieuw opgehaald.')) return;
    data = defaultData();
    saveData();
    populateAfdelingSelects();
    renderDeptManageList();
    renderScoutenTab();
    renderAnalyse();
    toast('Telefoon gewist — gegevens worden opnieuw opgehaald');
    syncRequest();
    document.getElementById('settingsModal').classList.add('hidden');
  });

  document.getElementById('btnCheckUpdate').addEventListener('click', async () => {
    if (!('serviceWorker' in navigator)) { toast('Niet ondersteund in deze browser'); window.location.reload(); return; }
    toast('Bezig met controleren op updates...');
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await reg.update();
    // De service worker activeert nieuwe versies automatisch (skipWaiting) en
    // herlaadt de pagina dan zelf via de controllerchange-listener; deze
    // herlaad-timer is een fallback voor het geval er niets te activeren viel.
    setTimeout(() => window.location.reload(), 800);
  });
}

/* ---------- Login & sync ---------- */

const LOCAL_COPY_KEY = 'scouting_lokaal_voor_sync_v1';
let syncState = 'bezig';
let syncRunning = false;
let syncAgain = false;
let syncTimer = null;

function showLogin(message = '') {
  document.getElementById('loginError').textContent = message;
  document.getElementById('loginOverlay').classList.remove('hidden');
  document.getElementById('settingsModal').classList.add('hidden');
  document.body.classList.remove('modal-open');
}

function initLoginLayer() {
  document.getElementById('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';
    btn.disabled = true;
    try {
      await pbLogin(document.getElementById('loginEmail').value.trim(), document.getElementById('loginPassword').value);
      document.getElementById('loginPassword').value = '';
      // Gegevens van een andere locatie meteen weghalen, nog vóór het ophalen.
      const dataLocatie = localStorage.getItem(SYNC_LOCATIE_KEY);
      if (dataLocatie && dataLocatie !== syncCurrentUser().locatie) {
        data.departments = [];
        saveData();
        populateAfdelingSelects();
        renderScoutenTab();
        renderAnalyse();
      }
      document.getElementById('loginOverlay').classList.add('hidden');
      await runSync(true);
    } catch (err) {
      errEl.textContent = err.message;
    }
    btn.disabled = false;
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    const n = syncPendingCount();
    if (n && !confirm(`Er ${n === 1 ? 'wacht nog 1 wijziging' : `wachten nog ${n} wijzigingen`} op verzending. Die blijven op deze telefoon staan tot je weer inlogt. Toch uitloggen?`)) return;
    pbLogout();
    syncState = 'login';
    syncStatusChanged();
    showLogin();
  });

  if (syncIsLoggedIn()) {
    document.getElementById('loginOverlay').classList.add('hidden');
    runSync(true);
  } else {
    syncState = 'login';
    showLogin();
  }

  window.addEventListener('online', () => runSync());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) runSync(); });
  // Wijzigingen van collega's ophalen en wachtende tellingen opnieuw proberen.
  setInterval(() => { if (!document.hidden) runSync(); }, 120000);
  syncStatusChanged();
}

// Kort wachten, zodat meerdere wijzigingen achter elkaar samen gaan.
function syncRequest() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => runSync(), 500);
}

// Niet verversen terwijl iemand iets invult.
function userIsEditing() {
  const el = document.activeElement;
  if (el && ['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) return true;
  if (!document.getElementById('settingsModal').classList.contains('hidden')) return true;
  const dup = document.querySelector('#duponcheliaList input[type="number"]');
  return !!dup && dup.value !== '0';
}

async function runSync(force = false) {
  if (!syncIsLoggedIn()) return;
  if (syncRunning) { syncAgain = true; return; }
  syncRunning = true;
  try {
    const r = await syncNow();
    if (syncIsLoggedIn()) applySync(r, force);
  } finally {
    syncRunning = false;
    syncStatusChanged();
  }
  if (syncAgain) { syncAgain = false; syncRequest(); }
}

function applySync(r, force) {
  if (!r.ok) {
    syncState = r.reason === 'wachtrij' ? 'offline' : r.reason;
    if (r.reason === 'verlopen') {
      pbLogout();
      syncState = 'login';
      showLogin('Je login is verlopen. Log opnieuw in; je tellingen zijn bewaard en worden daarna verstuurd.');
    } else if (r.reason === 'geen-locatie') {
      pbLogout();
      syncState = 'login';
      showLogin('Je account is nog niet aan een locatie gekoppeld. Vraag dit aan de beheerder.');
    }
    return;
  }
  syncState = 'ok';

  const me = syncCurrentUser();
  const dataLocatie = localStorage.getItem(SYNC_LOCATIE_KEY);
  const eerderGesynct = dataLocatie || localStorage.getItem(SYNC_FLAG_KEY);
  const hasLocalData = data.departments.some(d =>
    Object.values(d.vakken).some(v => v.readings.length > 0) ||
    Object.values(d.duponchelia).some(b => b.readings.length > 0));

  // Telefoon die nog nooit met de server heeft gewerkt, maar wel tellingen heeft
  if (!eerderGesynct && hasLocalData) {
    if (r.serverEmpty && confirm(`Op deze telefoon staan tellingen die nog niet op de server staan. Horen deze bij locatie ${me.locatieNaam}? Kies OK om ze te versturen en te delen met je collega's.`)) {
      markSynced(me);
      syncQueueAllLocal(data, settings);
      return;
    }
    localStorage.setItem(LOCAL_COPY_KEY, JSON.stringify({ data, settings }));
    alert('De tellingen die alleen op deze telefoon stonden zijn apart bewaard. Ze zitten in het bestand dat je maakt met Instellingen → Back-up exporteren.');
    force = true;
  }

  // Er is tijdens het ophalen iets ingevoerd: eerst versturen, dan opnieuw ophalen.
  if (loadQueue().some(op => syncOpIsMine(op, me))) return;
  const andereLocatie = dataLocatie !== me.locatie;
  if (!force && !andereLocatie && userIsEditing()) return;

  data.departments = r.data.departments;
  if (r.data.settings || andereLocatie) {
    settings = { ...defaultSettings(), ...(r.data.settings || {}) };
    saveSettings();
  }
  saveData();
  markSynced(me);
  populateAfdelingSelects();
  renderScoutenTab();
  renderAnalyse();
}

function markSynced(me) {
  localStorage.setItem(SYNC_LOCATIE_KEY, me.locatie);
  localStorage.setItem(SYNC_FLAG_KEY, JSON.stringify({ syncedWithBackend: true }));
  localStorage.setItem(SYNC_LAST_SYNC_KEY, new Date().toISOString());
}

function syncStatusChanged() {
  const el = document.getElementById('syncIndicator');
  if (!el) return;
  const n = syncPendingCount();
  const geweigerd = syncRejectedCount();
  const wacht = n ? ` — ${n} wacht${n === 1 ? '' : 'en'} op verzending` : '';
  if (syncState === 'login') el.textContent = '🔒 Niet ingelogd' + wacht;
  else if (syncState === 'offline') el.textContent = '🔴 Geen verbinding' + wacht;
  else if (n) el.textContent = `⏳ ${n} wacht${n === 1 ? '' : 'en'} op verzending`;
  else if (geweigerd) el.textContent = `⚠️ ${geweigerd} niet verwerkt — maak een back-up`;
  else if (syncState === 'ok') el.textContent = `🟢 ${(syncCurrentUser() || {}).locatieNaam || 'Gesynchroniseerd'}`;
  else el.textContent = '…';
}

/* ---------- Service worker ---------- */

function initServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then(reg => {
        reg.update();
      }).catch(err => console.warn('SW registratie mislukt', err));

      // Zodra een nieuwe service worker de pagina overneemt (na een update),
      // eenmalig herladen zodat de nieuwe versie direct zichtbaar is —
      // anders blijft een al geopende/geinstalleerde PWA de oude cache tonen.
      // Niet bij het allereerste bezoek: dan is er nog geen oude versie.
      let reloaded = !navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return;
        reloaded = true;
        window.location.reload();
      });
    });
  }
}

/* ---------- Init ---------- */

function init() {
  renderBugIconPlaceholders();
  initLoginLayer();
  initTabs();
  initSelectors();
  initCardActions();
  initTellingForm();
  initAnalyseSelectors();
  initYearMaps();
  initShareButtons();
  initDeptManagement();
  initSettingsModal();
  initServiceWorker();
  renderScoutenTab();
}

document.addEventListener('DOMContentLoaded', init);
