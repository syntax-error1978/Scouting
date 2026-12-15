'use strict';

/* ---------- Sync-module: PocketBase-backend ----------
 * Verbindt de Scout-app met de centrale database (PocketBase op dezelfde server).
 * - Iedereen op dezelfde locatie deelt dezelfde gegevens; de server schermt
 *   andere locaties af.
 * - Offline-first: elke wijziging gaat eerst in een wachtrij op de telefoon en
 *   wordt pas verwijderd als de server hem heeft verwerkt.
 * - Het wachtwoord wordt nooit bewaard, alleen een tijdelijke login (token).
 */

const SYNC_API = '/api';
const SYNC_TOKEN_KEY = 'scouting_pb_token';
const SYNC_USER_KEY = 'scouting_pb_user';
const SYNC_QUEUE_KEY = 'scouting_sync_queue_v1';
const SYNC_REJECTED_KEY = 'scouting_sync_geweigerd_v1';
const SYNC_FLAG_KEY = 'scouting_data_meta_v1';
const SYNC_LAST_SYNC_KEY = 'scouting_last_sync_v1';
const SYNC_LOCATIE_KEY = 'scouting_data_locatie_v1'; // van welke locatie zijn de gegevens op deze telefoon

// Oudere versies bewaarden het wachtwoord leesbaar op de telefoon: wissen.
localStorage.removeItem('scouting_pb_credentials');

let SYNC_TOKEN = localStorage.getItem(SYNC_TOKEN_KEY) || '';

function syncReadJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

/* ---------- Id's ---------- */

// Zelfde vorm als PocketBase gebruikt. Door het id op de telefoon te maken is
// een opnieuw verstuurde telling herkenbaar en ontstaan er geen dubbele.
function syncNewId() {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(15)), b => chars[b % 36]).join('');
}

function syncIsServerId(id) {
  return /^[a-z0-9]{15}$/.test(id || '');
}

/* ---------- Basis-fetch ---------- */

// Fouten krijgen een .status: 0 = geen verbinding, anders de HTTP-code.
async function pbFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (SYNC_TOKEN) headers['Authorization'] = SYNC_TOKEN;
  let res;
  try {
    res = await fetch(SYNC_API + path, { ...options, headers });
  } catch {
    throw Object.assign(new Error('Geen verbinding'), { status: 0 });
  }
  if (!res.ok) {
    const details = await res.json().catch(() => ({}));
    throw Object.assign(new Error('API-fout ' + res.status), { status: res.status, details });
  }
  return res;
}

/* ---------- Login / logout ---------- */

function syncCurrentUser() {
  return syncReadJson(SYNC_USER_KEY, null);
}

function syncIsLoggedIn() {
  return !!SYNC_TOKEN;
}

function syncStoreLogin(d) {
  const r = d.record;
  SYNC_TOKEN = d.token;
  localStorage.setItem(SYNC_TOKEN_KEY, d.token);
  localStorage.setItem(SYNC_USER_KEY, JSON.stringify({
    id: r.id,
    email: r.email,
    locatie: r.locatie || '',
    locatieNaam: r.expand && r.expand.locatie ? r.expand.locatie.naam : ''
  }));
}

async function pbLogin(email, password) {
  const vorige = syncCurrentUser();
  SYNC_TOKEN = '';
  let d;
  try {
    const res = await pbFetch('/collections/users/auth-with-password?expand=locatie', {
      method: 'POST', body: JSON.stringify({ identity: email, password })
    });
    d = await res.json();
  } catch (e) {
    if (e.status === 400) throw new Error('Onjuist e-mailadres of wachtwoord.');
    throw new Error('Inloggen mislukt (server reageert niet).');
  }
  // Gegevens van een vorige gebruiker uit een oudere app-versie: locatie onbekend.
  if (vorige && vorige.id !== d.record.id && !localStorage.getItem(SYNC_LOCATIE_KEY)) {
    localStorage.setItem(SYNC_LOCATIE_KEY, 'onbekend');
  }
  syncStoreLogin(d);
}

// De gebruiker blijft onthouden, zodat wachtende tellingen bij de juiste
// persoon en locatie blijven horen.
function pbLogout() {
  localStorage.removeItem(SYNC_TOKEN_KEY);
  SYNC_TOKEN = '';
}

// Verlengt de login. De server antwoordt op een verlopen login bij gewone
// verzoeken met "geen gegevens" in plaats van een fout, dus dit moet altijd
// vóór het versturen en ophalen gebeuren.
async function syncRefreshLogin() {
  try {
    const res = await pbFetch('/collections/users/auth-refresh?expand=locatie', { method: 'POST' });
    syncStoreLogin(await res.json());
    return 'ok';
  } catch (e) {
    return [401, 403, 404].includes(e.status) ? 'verlopen' : 'offline';
  }
}

/* ---------- Wachtrij ---------- */

function loadQueue() {
  return syncReadJson(SYNC_QUEUE_KEY, []);
}

function saveQueue(queue) {
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
}

function enqueue(op) {
  const me = syncCurrentUser() || {};
  saveQueue([...loadQueue(), { qid: syncNewId(), user: me.id, locatie: me.locatie || '', ...op }]);
  if (typeof syncStatusChanged === 'function') syncStatusChanged();
  if (typeof syncRequest === 'function') syncRequest();
}

// Hoort deze wijziging bij wie nu is ingelogd? Wijzigingen van een andere
// locatie blijven wachten tot iemand van die locatie weer inlogt.
function syncOpIsMine(op, me) {
  return op.locatie ? op.locatie === me.locatie : (!op.user || op.user === me.id);
}

function syncPendingCount() {
  return loadQueue().length;
}

function syncRejectedCount() {
  return syncReadJson(SYNC_REJECTED_KEY, []).length;
}

async function syncSendOp(op, me) {
  const eigen = { owner: me.id, locatie: me.locatie };
  if (op.upsert) {
    // Eén record per vak/bak/locatie: bijwerken als het bestaat, anders aanmaken.
    const { collection, filter } = op.upsert;
    const qs = '?perPage=1' + (filter ? '&filter=' + encodeURIComponent(filter) : '');
    const found = (await (await pbFetch(`/collections/${collection}/records${qs}`)).json()).items[0];
    await pbFetch(`/collections/${collection}/records${found ? '/' + found.id : ''}`, {
      method: found ? 'PATCH' : 'POST',
      body: JSON.stringify(found ? op.body : { ...op.upsert.keys, ...op.body, ...eigen })
    });
    return;
  }
  const body = op.method === 'POST' ? { ...op.body, ...eigen } : op.body;
  try {
    await pbFetch(op.path, { method: op.method, body: body ? JSON.stringify(body) : undefined });
  } catch (e) {
    // Al eerder aangekomen of al verwijderd: klaar.
    const idFout = e.details && e.details.data && e.details.data.id;
    if (op.method === 'POST' && e.status === 400 && idFout && idFout.code === 'validation_not_unique') return;
    if (op.method === 'DELETE' && e.status === 404) return;
    // Oudere versies stuurden een nieuwe afdeling als wijziging: alsnog aanmaken.
    const m = op.method === 'PATCH' && e.status === 404 && op.path.match(/^\/collections\/afdelingen\/records\/([a-z0-9]{15})$/);
    if (m) {
      await pbFetch('/collections/afdelingen/records', { method: 'POST', body: JSON.stringify({ id: m[1], ...op.body, ...eigen }) });
      return;
    }
    throw e;
  }
}

// Verstuurt de wachtrij op volgorde. Geeft het aantal eigen wijzigingen terug
// dat nog wacht. Alleen aanroepen met een geldige login.
async function processQueue() {
  const me = syncCurrentUser();
  while (true) {
    const op = loadQueue().find(o => syncOpIsMine(o, me));
    if (!op) return 0;
    try {
      await syncSendOp(op, me);
    } catch (e) {
      if (![400, 403, 404].includes(e.status)) {
        return loadQueue().filter(o => syncOpIsMine(o, me)).length; // later opnieuw
      }
      // Definitief geweigerd: apart bewaren, nooit ongemerkt weggooien.
      localStorage.setItem(SYNC_REJECTED_KEY,
        JSON.stringify([...syncReadJson(SYNC_REJECTED_KEY, []), { ...op, reden: e.details || e.status }]));
    }
    saveQueue(loadQueue().filter(o => o.qid !== op.qid));
  }
}

/* ---------- Gegevens uit oudere app-versies ---------- */

// Geeft oude lokale id's de vorm die de server kent en past de wachtrij
// daarop aan. Verandert niets als alles al klopt.
function syncUpgradeLocal(localData) {
  const map = {};
  const nieuw = id => (map[id] = map[id] || syncNewId());
  localData.departments.forEach(dep => {
    if (!syncIsServerId(dep.id)) dep.id = nieuw(dep.id);
    [...Object.values(dep.vakken), ...Object.values(dep.duponchelia)].forEach(p =>
      p.readings.forEach(r => { if (!syncIsServerId(r.id)) r.id = nieuw(r.id); }));
  });

  const user = syncCurrentUser() || {};
  const queue = loadQueue().map(op => {
    if (op.qid) return op;
    const q = { ...op, qid: syncNewId(), user: (op.body && op.body.owner) || user.id, locatie: '' };
    if (q.path) q.path = q.path.replace(/[^/]+$/, id => map[id] || id);
    if (q.body) {
      q.body = { ...q.body };
      if (map[q.body.afdeling]) q.body.afdeling = map[q.body.afdeling];
      if (q.method === 'POST' && !q.body.id) q.body.id = syncNewId();
    }
    return q;
  });
  saveQueue(queue);
  return localData;
}

/* ---------- Data ophalen ---------- */

async function fetchAllRecords(collection, filter = '') {
  const items = [];
  let page = 1;
  while (true) {
    const qs = `?perPage=200&page=${page}${filter ? '&' + filter : ''}`;
    const d = await (await pbFetch(`/collections/${collection}/records${qs}`)).json();
    items.push(...d.items);
    if (page >= d.totalPages) break;
    page++;
  }
  return items;
}

async function syncPullAll() {
  const afdelingen = await fetchAllRecords('afdelingen', 'sort=naam,id');
  const vakKaarten = await fetchAllRecords('vak_kaarten', 'sort=id');
  const vangbakken = await fetchAllRecords('vangbakken', 'sort=id');
  const vakTellingen = await fetchAllRecords('vak_tellingen', 'sort=datum,id');
  const bakTellingen = await fetchAllRecords('bak_tellingen', 'sort=datum,id');
  const instellingenRec = (await fetchAllRecords('instellingen', 'sort=id'))[0] || null;

  // Bouw de app-structuur (dezelfde vorm als in localStorage)
  const byId = {};
  const departments = afdelingen.map(a => {
    const d = {
      id: a.id,
      name: a.naam,
      vakCount: a.vakCount || 20,
      duponcheliaCount: a.duponcheliaCount ?? 4,
      vakken: {},
      duponchelia: {}
    };
    for (let i = 1; i <= d.vakCount; i++) {
      d.vakken[i] = { card: { side: 'A', sideStartDate: todayStr() }, readings: [] };
    }
    for (let i = 1; i <= d.duponcheliaCount; i++) {
      d.duponchelia[i] = { pheromoneStartDate: todayStr(), readings: [] };
    }
    byId[d.id] = d;
    return d;
  });

  vakKaarten.forEach(k => {
    const vak = byId[k.afdeling] && byId[k.afdeling].vakken[k.vak];
    if (vak) vak.card = { side: k.side || 'A', sideStartDate: (k.sideStartDate || '').slice(0, 10) || todayStr() };
  });
  vangbakken.forEach(v => {
    const bak = byId[v.afdeling] && byId[v.afdeling].duponchelia[v.bak];
    if (bak) bak.pheromoneStartDate = (v.pheromoneStartDate || '').slice(0, 10) || todayStr();
  });
  vakTellingen.forEach(t => {
    const vak = byId[t.afdeling] && byId[t.afdeling].vakken[t.vak];
    if (vak) vak.readings.push({
      id: t.id,
      date: (t.datum || '').slice(0, 10),
      side: t.kant || '',
      trips: t.trips || 0,
      luis: t.luis || 0,
      wolluis: t.wolluis || 0,
      witteVlieg: t.witteVlieg || 0,
      notitie: t.notitie || '',
      door: t.gebruiker || ''
    });
  });
  bakTellingen.forEach(t => {
    const bak = byId[t.afdeling] && byId[t.afdeling].duponchelia[t.bak];
    if (bak) bak.readings.push({ id: t.id, date: (t.datum || '').slice(0, 10), aantal: t.aantal || 0 });
  });

  const settings = instellingenRec
    ? {
        cardMaxDays: instellingenRec.cardMaxDays || 14,
        pheromoneMaxDays: instellingenRec.pheromoneMaxDays || 42,
        defaultEmails: instellingenRec.defaultEmails || ''
      }
    : null;

  return { departments, settings };
}

/* ---------- Schrijfacties: altijd via de wachtrij ---------- */

function syncSaveTelling(afdelingId, vak, r) {
  enqueue({ path: '/collections/vak_tellingen/records', method: 'POST', body: {
    id: r.id, afdeling: afdelingId, vak: Number(vak), datum: r.date, kant: r.side,
    trips: r.trips, luis: r.luis, wolluis: r.wolluis, witteVlieg: r.witteVlieg,
    notitie: r.notitie || '', gebruiker: r.door || ''
  } });
}

function syncDeleteTelling(recordId) {
  enqueue({ path: `/collections/vak_tellingen/records/${recordId}`, method: 'DELETE' });
}

function syncSaveBakTelling(afdelingId, bak, r) {
  enqueue({ path: '/collections/bak_tellingen/records', method: 'POST', body: {
    id: r.id, afdeling: afdelingId, bak: Number(bak), datum: r.date, aantal: r.aantal,
    gebruiker: (syncCurrentUser() || {}).email || ''
  } });
}

function syncSaveKaart(afdelingId, vak, side, sideStartDate) {
  enqueue({
    upsert: { collection: 'vak_kaarten', filter: `afdeling='${afdelingId}' && vak=${Number(vak)}`, keys: { afdeling: afdelingId, vak: Number(vak) } },
    body: { side, sideStartDate }
  });
}

function syncSavePheromoon(afdelingId, bak, startDate) {
  enqueue({
    upsert: { collection: 'vangbakken', filter: `afdeling='${afdelingId}' && bak=${Number(bak)}`, keys: { afdeling: afdelingId, bak: Number(bak) } },
    body: { pheromoneStartDate: startDate }
  });
}

function syncAfdelingBody(dept) {
  return { naam: dept.name, vakCount: dept.vakCount, duponcheliaCount: dept.duponcheliaCount };
}

function syncAddAfdeling(dept) {
  enqueue({ path: '/collections/afdelingen/records', method: 'POST', body: { id: dept.id, ...syncAfdelingBody(dept) } });
}

function syncSaveAfdeling(dept) {
  enqueue({ path: `/collections/afdelingen/records/${dept.id}`, method: 'PATCH', body: syncAfdelingBody(dept) });
}

function syncDeleteAfdeling(deptId) {
  enqueue({ path: `/collections/afdelingen/records/${deptId}`, method: 'DELETE' });
}

function syncSaveSettings(s) {
  enqueue({
    upsert: { collection: 'instellingen', filter: '', keys: {} },
    body: { cardMaxDays: s.cardMaxDays, pheromoneMaxDays: s.pheromoneMaxDays, defaultEmails: s.defaultEmails || '' }
  });
}

/* ---------- Eerste upload: telefoon met gegevens, lege server ---------- */

// Zet alles in de wachtrij. Valt de verbinding halverwege weg, dan gaat het
// versturen later gewoon verder.
function syncQueueAllLocal(localData, localSettings) {
  const me = syncCurrentUser();
  // Lokale gegevens zijn volledig; losse wachtende wijzigingen zitten er al in.
  saveQueue(loadQueue().filter(o => !syncOpIsMine(o, me)));
  for (const dep of localData.departments) {
    syncAddAfdeling(dep);
    for (const [num, vak] of Object.entries(dep.vakken)) {
      syncSaveKaart(dep.id, num, vak.card.side, vak.card.sideStartDate);
      vak.readings.forEach(r => syncSaveTelling(dep.id, num, { ...r, door: r.door || me.email }));
    }
    for (const [num, trap] of Object.entries(dep.duponchelia)) {
      syncSavePheromoon(dep.id, num, trap.pheromoneStartDate);
      trap.readings.forEach(r => syncSaveBakTelling(dep.id, num, r));
    }
  }
  if (localSettings) syncSaveSettings(localSettings);
}

/* ---------- Volledige sync-cyclus ---------- */

// reason: 'niet-ingelogd' | 'verlopen' | 'offline' | 'geen-locatie' | 'wachtrij'
async function syncNow() {
  if (!syncIsLoggedIn()) return { ok: false, reason: 'niet-ingelogd' };
  const login = await syncRefreshLogin();
  if (login !== 'ok') return { ok: false, reason: login };
  if (!syncCurrentUser().locatie) return { ok: false, reason: 'geen-locatie' };
  try {
    // Pas ophalen als alles verstuurd is, anders verdwijnen nieuwe tellingen van het scherm.
    if (await processQueue() > 0) return { ok: false, reason: 'wachtrij' };
    const data = await syncPullAll();
    return { ok: true, data, serverEmpty: data.departments.length === 0 };
  } catch {
    return { ok: false, reason: 'offline' };
  }
}
