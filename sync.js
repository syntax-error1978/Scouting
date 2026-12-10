'use strict';

/* ---------- Sync-module: PocketBase-backend ----------
 * Verbindt de Scout-app met de centrale database (PocketBase op fambakker.tech).
 * Offline-first: alles wordt óók in localStorage bewaard; bij verbinding wordt
 * gesynchroniseerd. Geen serververbinding nodig om te scouten.
 */

const SYNC_API = '/api';
const SYNC_TOKEN_KEY = 'scouting_pb_token';
const SYNC_USER_KEY = 'scouting_pb_user';
const SYNC_QUEUE_KEY = 'scouting_sync_queue_v1';
const SYNC_FLAG_KEY = 'scouting_data_meta_v1';
const SYNC_LAST_SYNC_KEY = 'scouting_last_sync_v1';

let SYNC_TOKEN = localStorage.getItem(SYNC_TOKEN_KEY) || '';
let SYNC_USER = null;
let SYNC_ONLINE = false;
let syncQueue = [];

/* ---------- Basis-fetch met token ---------- */

async function pbFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (SYNC_TOKEN) headers['Authorization'] = SYNC_TOKEN;
  const res = await fetch(SYNC_API + path, { ...options, headers });
  if (res.status === 401) {
    // token verlopen: één keer opnieuw inloggen met opgeslagen credentials proberen
    const relogged = await tryRelogin();
    if (relogged) {
      headers['Authorization'] = SYNC_TOKEN;
      const res2 = await fetch(SYNC_API + path, { ...options, headers });
      if (!res2.ok) throw new Error('API-fout ' + res2.status);
      return res2;
    }
    throw new Error('Niet ingelogd');
  }
  if (!res.ok) throw new Error('API-fout ' + res.status);
  return res;
}

/* ---------- Login / logout ---------- */

function getStoredCredentials() {
  try {
    return JSON.parse(localStorage.getItem('scouting_pb_credentials') || 'null');
  } catch { return null; }
}

async function tryRelogin() {
  const creds = getStoredCredentials();
  if (!creds) return false;
  try {
    const r = await pbLogin(creds.email, creds.password, true);
    return !!r;
  } catch { return false; }
}

async function pbLogin(email, password, skipPersistCreds = false) {
  const res = await fetch(SYNC_API + '/collections/users/auth-with-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identity: email, password })
  });
  if (!res.ok) {
    if (res.status === 400) throw new Error('Onjuist e-mailadres of wachtwoord.');
    throw new Error('Inloggen mislukt (server reageert niet).');
  }
  const d = await res.json();
  SYNC_TOKEN = d.token;
  SYNC_USER = d.record;
  localStorage.setItem(SYNC_TOKEN_KEY, d.token);
  localStorage.setItem(SYNC_USER_KEY, JSON.stringify({ id: d.record.id, email: d.record.email }));
  if (!skipPersistCreds) {
    localStorage.setItem('scouting_pb_credentials', JSON.stringify({ email, password }));
  }
  SYNC_ONLINE = true;
  return d;
}

async function pbLogout() {
  localStorage.removeItem(SYNC_TOKEN_KEY);
  localStorage.removeItem(SYNC_USER_KEY);
  localStorage.removeItem('scouting_pb_credentials');
  SYNC_TOKEN = '';
  SYNC_USER = null;
  SYNC_ONLINE = false;
}

function syncCurrentUser() {
  try { return JSON.parse(localStorage.getItem(SYNC_USER_KEY) || 'null'); }
  catch { return null; }
}

function syncIsLoggedIn() {
  return !!SYNC_TOKEN;
}

/* ---------- Wachtrij (offline) ---------- */

function loadQueue() {
  try { syncQueue = JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) || '[]'); }
  catch { syncQueue = []; }
}

function saveQueue() {
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(syncQueue));
}

function enqueue(operation) {
  loadQueue();
  syncQueue.push(operation);
  saveQueue();
}

async function processQueue() {
  loadQueue();
  if (!syncQueue.length) return 0;
  const failed = [];
  for (const op of syncQueue) {
    try {
      await pbFetch(op.path, { method: op.method, body: op.body ? JSON.stringify(op.body) : undefined });
    } catch (e) {
      // Definitief geweigerd door de server -> laten vallen:
      // - DELETE van iets dat niet (meer) bestaat of niet van jou is (404/403)
      // - Validatiefouten (400): opnieuw proberen helpt niet
      if (e.status === 404 || e.status === 403 || e.status === 400) continue;
      failed.push(op); // netwerkfout etc.: blijft in de wachtrij staan
    }
  }
  syncQueue = failed;
  saveQueue();
  return syncQueue.length;
}

/* ---------- Data ophalen (alle afdelingen + kaarten + tellingen) ---------- */

async function fetchAllRecords(collection, filter = '') {
  const items = [];
  let page = 1;
  while (true) {
    const qs = `?perPage=200&page=${page}${filter ? '&' + filter : ''}`;
    const res = await pbFetch(`/collections/${collection}/records${qs}`);
    const d = await res.json();
    items.push(...d.items);
    if (page >= d.totalPages) break;
    page++;
  }
  return items;
}

async function syncPullAll() {
  const afdelingen = await fetchAllRecords('afdelingen');
  const vakKaarten = await fetchAllRecords('vak_kaarten');
  const vangbakken = await fetchAllRecords('vangbakken');
  const vakTellingen = await fetchAllRecords('vak_tellingen', 'sort=datum');
  const bakTellingen = await fetchAllRecords('bak_tellingen', 'sort=datum');
  const instellingenRec = (await fetchAllRecords('instellingen'))[0] || null;

  // Bouw de app-structuur (dezelfde vorm als voorheen uit localStorage)
  const departments = afdelingen.map(a => ({
    id: a.id,
    name: a.naam,
    vakCount: a.vakCount || 20,
    duponcheliaCount: a.duponcheliaCount || 4,
    vakken: {},
    duponchelia: {}
  }));

  const byId = {};
  departments.forEach(d => { byId[d.id] = d; });

  // lege vakken/bakken structuur
  departments.forEach(d => {
    for (let i = 1; i <= d.vakCount; i++) {
      d.vakken[i] = { card: { side: 'A', sideStartDate: todayStr() }, readings: [] };
    }
    for (let i = 1; i <= d.duponcheliaCount; i++) {
      d.duponchelia[i] = { pheromoneStartDate: todayStr(), readings: [] };
    }
  });

  vakKaarten.forEach(k => {
    const d = byId[k.afdeling];
    if (!d || !d.vakken[k.vak]) return;
    d.vakken[k.vak].card = { side: k.side || 'A', sideStartDate: (k.sideStartDate || '').slice(0, 10) };
  });

  vangbakken.forEach(v => {
    const d = byId[v.afdeling];
    if (!d || !d.duponchelia[v.bak]) return;
    d.duponchelia[v.bak].pheromoneStartDate = (v.pheromoneStartDate || '').slice(0, 10);
  });

  vakTellingen.forEach(t => {
    const d = byId[t.afdeling];
    if (!d || !d.vakken[t.vak]) return;
    d.vakken[t.vak].readings.push({
      id: t.id,
      date: (t.datum || '').slice(0, 10),
      side: t.kant || '',
      trips: t.trips || 0,
      luis: t.luis || 0,
      wolluis: t.wolluis || 0,
      witteVlieg: t.witteVlieg || 0,
      notitie: t.notitie || ''
    });
  });

  bakTellingen.forEach(t => {
    const d = byId[t.afdeling];
    if (!d || !d.duponchelia[t.bak]) return;
    d.duponchelia[t.bak].readings.push({
      id: t.id,
      date: (t.datum || '').slice(0, 10),
      aantal: t.aantal || 0
    });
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

/* ---------- Push: schrijfacties die offline ook werken ---------- */

function syncUpsertTelling(afdelingId, vak, reading, isNew = true) {
  const body = {
    afdeling: afdelingId,
    vak: Number(vak),
    datum: reading.date,
    kant: reading.side,
    trips: reading.trips,
    luis: reading.luis,
    wolluis: reading.wolluis,
    witteVlieg: reading.witteVlieg,
    notitie: reading.notitie || '',
    gebruiker: (syncCurrentUser() || {}).email || '',
    owner: syncOwnerId()
  };
  const path = isNew
    ? '/collections/vak_tellingen/records'
    : `/collections/vak_tellingen/records/${reading.id}`;
  const method = isNew ? 'POST' : 'PATCH';
  return tryOnline(path, method, body);
}

function syncDeleteTelling(recordId) {
  return tryOnline(`/collections/vak_tellingen/records/${recordId}`, 'DELETE', null);
}

function syncSaveBakTelling(afdelingId, bak, telling) {
  return tryOnline('/collections/bak_tellingen/records', 'POST', {
    afdeling: afdelingId,
    bak: Number(bak),
    datum: telling.date,
    aantal: telling.aantal,
    gebruiker: (syncCurrentUser() || {}).email || '',
    owner: syncOwnerId()
  });
}

function syncSaveKaart(afdelingId, vak, side, sideStartDate) {
  // Upsert: zoek bestaande kaart, anders aanmaken
  return (async () => {
    try {
      const res = await pbFetch(`/collections/vak_kaarten/records?filter=(afdeling='${afdelingId}' && vak=${vak})`);
      const d = await res.json();
      if (d.items && d.items.length) {
        return tryOnline(`/collections/vak_kaarten/records/${d.items[0].id}`, 'PATCH', {
          side, sideStartDate
        });
      }
      return tryOnline('/collections/vak_kaarten/records', 'POST', {
        afdeling: afdelingId, vak: Number(vak), side, sideStartDate, owner: syncOwnerId()
      });
    } catch {
      // offline of filterweigering: in de wachtrij zetten als nieuwe kaart
      return tryOnline('/collections/vak_kaarten/records', 'POST', {
        afdeling: afdelingId, vak: Number(vak), side, sideStartDate, owner: syncOwnerId()
      });
    }
  })();
}

function syncSavePheromoon(afdelingId, bak, startDate) {
  return (async () => {
    try {
      const res = await pbFetch(`/collections/vangbakken/records?filter=(afdeling='${afdelingId}' && bak=${bak})`);
      const d = await res.json();
      if (d.items && d.items.length) {
        return tryOnline(`/collections/vangbakken/records/${d.items[0].id}`, 'PATCH', {
          pheromoneStartDate: startDate
        });
      }
      return tryOnline('/collections/vangbakken/records', 'POST', {
        afdeling: afdelingId, bak: Number(bak), pheromoneStartDate: startDate, owner: syncOwnerId()
      });
    } catch {
      return tryOnline('/collections/vangbakken/records', 'POST', {
        afdeling: afdelingId, bak: Number(bak), pheromoneStartDate: startDate, owner: syncOwnerId()
      });
    }
  })();
}

function syncSaveAfdeling(dept) {
  // dept = {id?, name, vakCount, duponcheliaCount}
  if (dept.id) {
    return tryOnline(`/collections/afdelingen/records/${dept.id}`, 'PATCH', {
      naam: dept.name, vakCount: dept.vakCount, duponcheliaCount: dept.duponcheliaCount
    });
  }
  return tryOnline('/collections/afdelingen/records', 'POST', {
    naam: dept.name, vakCount: dept.vakCount, duponcheliaCount: dept.duponcheliaCount, owner: syncOwnerId()
  });
}

function syncDeleteAfdeling(deptId) {
  return tryOnline(`/collections/afdelingen/records/${deptId}`, 'DELETE', null);
}

function syncSaveSettings(s) {
  // instellingen is één record; upsert
  return (async () => {
    try {
      const res = await pbFetch('/collections/instellingen/records?perPage=1');
      const d = await res.json();
      if (d.items && d.items.length) {
        return tryOnline(`/collections/instellingen/records/${d.items[0].id}`, 'PATCH', s);
      }
      return tryOnline('/collections/instellingen/records', 'POST', { ...s, owner: syncOwnerId() });
    } catch {
      return tryOnline('/collections/instellingen/records', 'POST', { ...s, owner: syncOwnerId() });
    }
  })();
}

async function tryOnline(path, method, body) {
  try {
    await pbFetch(path, { method, body: body ? JSON.stringify(body) : undefined });
    SYNC_ONLINE = true;
    return { queued: false };
  } catch (e) {
    enqueue({ path, method, body });
    SYNC_ONLINE = false;
    return { queued: true };
  }
}

/* ---------- Bootstrap-upload: lokale data naar lege server-pushen ---------- */

async function syncPushAllLocal(localData, localSettings) {
  const me = syncOwnerId();
  if (!me) return false;
  const idMap = {};

  for (const dep of localData.departments) {
    const body = { naam: dep.name, vakCount: dep.vakCount, duponcheliaCount: dep.duponcheliaCount, owner: me };
    const res = await pbFetch('/collections/afdelingen/records', { method: 'POST', body: JSON.stringify(body) });
    const rec = await res.json();
    idMap[dep.id] = rec.id;

    for (const [num, vak] of Object.entries(dep.vakken)) {
      await pbFetch('/collections/vak_kaarten/records', { method: 'POST', body: JSON.stringify({
        afdeling: rec.id, vak: Number(num), side: vak.card.side, sideStartDate: vak.card.sideStartDate, owner: me
      }) });
      for (const r of vak.readings) {
        await pbFetch('/collections/vak_tellingen/records', { method: 'POST', body: JSON.stringify({
          afdeling: rec.id, vak: Number(num), datum: r.date, kant: r.side, trips: r.trips,
          luis: r.luis, wolluis: r.wolluis, witteVlieg: r.witteVlieg, notitie: r.notitie || '',
          gebruiker: (syncCurrentUser() || {}).email || '', owner: me
        }) });
      }
    }
    for (const [num, trap] of Object.entries(dep.duponchelia)) {
      await pbFetch('/collections/vangbakken/records', { method: 'POST', body: JSON.stringify({
        afdeling: rec.id, bak: Number(num), pheromoneStartDate: trap.pheromoneStartDate, owner: me
      }) });
      for (const r of trap.readings) {
        await pbFetch('/collections/bak_tellingen/records', { method: 'POST', body: JSON.stringify({
          afdeling: rec.id, bak: Number(num), datum: r.date, aantal: r.aantal,
          gebruiker: (syncCurrentUser() || {}).email || '', owner: me
        }) });
      }
    }
  }

  if (localSettings) {
    await pbFetch('/collections/instellingen/records', { method: 'POST', body: JSON.stringify({
      cardMaxDays: localSettings.cardMaxDays, pheromoneMaxDays: localSettings.pheromoneMaxDays,
      defaultEmails: localSettings.defaultEmails || '', owner: me
    }) });
  }

  // lokale ids omzetten naar server-ids zodat vervolg-sync klopt
  localData.departments.forEach(dep => {
    dep.id = idMap[dep.id] || dep.id;
  });
  return true;
}

/* ---------- Volledige sync-cyclus ---------- */



async function syncNow(options = {}) {
  if (!syncIsLoggedIn()) return { ok: false, reason: 'niet-ingelogd' };
  let pushed = await processQueue();
  try {
    const pulled = await syncPullAll();
    localStorage.setItem(SYNC_FLAG_KEY, JSON.stringify({ syncedWithBackend: true }));
    localStorage.setItem(SYNC_LAST_SYNC_KEY, new Date().toISOString());
    const serverEmpty = pulled.departments.length === 0;
    return { ok: true, data: pulled, queueLength: pushed, serverEmpty };
  } catch (e) {
    return { ok: false, reason: e.message, queueLength: pushed };
  }
}

/* Online/offline indicator */
setInterval(async () => {
  try {
    await fetch(SYNC_API + '/health', { method: 'HEAD' });
    SYNC_ONLINE = true;
    if (typeof syncStatusChanged === 'function') syncStatusChanged(true);
  } catch {
    SYNC_ONLINE = false;
    if (typeof syncStatusChanged === 'function') syncStatusChanged(false);
  }
}, 30000);
