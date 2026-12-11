/**
 * OPC4 Port Switch - Cisco RoomOS macro
 *
 * Adds an "OPC4 Ports" panel to the Control Panel of the touch controller.
 * Pressing a port button asks the Ochno Operated API to switch the OPC4:
 *
 *   touch panel -> this macro -> HTTPS -> operated.ochno.com -> OPC4
 *
 * The OPC4 has no local HTTP API, so the switch goes through the Ochno cloud.
 * The codec needs outbound HTTPS to operated.ochno.com and the OPC4 must be
 * online in Ochno Operated.
 *
 * Credentials live in a separate macro named "opc4-secrets" (keep it
 * inactive), so this file is the same on every codec. See README.md in this folder.
 *
 * The highlighted button follows the port the OPC4 reports: right after a
 * switch from the API response, and at any time from the heartbeat widget
 * (opc_status). Run it next to opc4-heartbeat-monitor.js so changes made on
 * the OPC4 itself also show. Without the monitor the buttons still work.
 */
import xapi from 'xapi';
import { OPC4_API } from './opc4-secrets';

const CONFIG = {
  // Ochno Operated API (credentials come from the opc4-secrets macro)
  apiBaseUrl: 'https://operated.ochno.com',
  apiScope: 'hubs:read hubs:write', // hubs:write is enough when hubId is set

  // Touch panel
  panelName: 'OPC4 Ports',
  panelIcon: 'Input',
  ports: [1, 2, 3, 4],     // ports shown as buttons
  portLabels: {},          // optional names, e.g. { 1: 'Laptop', 2: 'Table HDMI' }
  showNoneButton: true,    // adds a "None" button (no port active)

  // Live feedback from opc4-heartbeat-monitor.js
  statusWidgetId: 'opc_status',
  statusPollSeconds: 2,

  requestTimeoutSeconds: 10,
  debug: true,
};

const SECRETS = OPC4_API || {};
const PANEL_ID = 'opc4_port_switch';
const W = {
  port: 'opc_port_select',
  msg: 'opc_switch_msg',
};
const READ_PREFIX = 'read:';
const TOKEN_MARGIN_MS = 5 * 60 * 1000;

let token = null;
let tokenExpiresAtMs = 0;
let hubId = SECRETS.hubId || '';
let busy = false;
let pending = null;        // latest press that arrived while busy
let lastReportedPort = null;

const log = (...a) => console.log('[OPC4 switch]', ...a);
const dbg = (...a) => { if (CONFIG.debug) log(...a); };

// ---------- UI ----------

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function panelXml() {
  const items = CONFIG.ports.map((p) => [p, CONFIG.portLabels[p] || `Port ${p}`]);
  if (CONFIG.showNoneButton) items.push([0, 'None']);

  const values = items.map(([key, name]) =>
    `<Value><Key>${esc(key)}</Key><Name>${esc(name)}</Name></Value>`).join('');

  const rows =
    `<Row><Name>Active port</Name><Widget><WidgetId>${W.port}</WidgetId><Type>GroupButton</Type>` +
    `<Options>size=4;columns=${Math.min(items.length, 4)}</Options>` +
    `<ValueSpace>${values}</ValueSpace></Widget></Row>` +
    `<Row><Name/><Widget><WidgetId>${W.msg}</WidgetId><Type>Text</Type>` +
    '<Options>size=4;fontSize=small;align=center</Options></Widget></Row>';

  return '<Extensions><Version>1.11</Version><Panel>' +
    `<PanelId>${PANEL_ID}</PanelId><Location>ControlPanel</Location>` +
    `<Icon>${esc(CONFIG.panelIcon)}</Icon><Name>${esc(CONFIG.panelName)}</Name>` +
    `<ActivityType>Custom</ActivityType><Page><Name>${esc(CONFIG.panelName)}</Name>` +
    `${rows}<Options>hideRowNames=0</Options></Page></Panel></Extensions>`;
}

async function setWidget(id, value) {
  try {
    await xapi.Command.UserInterface.Extensions.Widget.SetValue({ WidgetId: id, Value: String(value) });
  } catch (e) {
    dbg(`SetValue ${id} failed:`, e.message || e);
  }
}

async function unsetWidget(id) {
  try {
    await xapi.Command.UserInterface.Extensions.Widget.UnsetValue({ WidgetId: id });
  } catch (e) { /* widget may not exist */ }
}

const showMsg = (text) => setWidget(W.msg, text);
const portName = (p) => (p === 0 ? 'None' : (CONFIG.portLabels[p] || `port ${p}`));

// ---------- Ochno Operated API ----------

// Failure kinds, each with a message for the person at the touch panel.
// The technical detail goes to the macro log only.
const FRIENDLY = {
  setup: 'Port switching is not set up correctly. Please contact IT support.',
  network: 'Could not reach the switching service. Please try again.',
  device: 'The OPC4 is not responding. Please try again shortly.',
  other: 'Could not switch the port. Please try again.',
};

function fail(kind, text) {
  const e = new Error(text);
  e.kind = kind;
  return e;
}

function httpError(e) {
  const code = e && e.data && e.data.StatusCode;
  let body = '';
  try { body = e.data.Body || ''; } catch (x) { /* ignore */ }
  const n = code ? Number(code) : 0;
  let kind = 'other';
  if (!n) kind = 'network';                       // timeout, DNS, no route, TLS
  else if (n === 400 || n === 401 || n === 403 || n === 404) kind = 'setup';
  else if (n === 408 || n >= 500) kind = 'device'; // hub offline or did not answer
  return { code: n, kind, text: n ? `HTTP ${n} ${body}`.trim() : (e.message || String(e)) };
}

async function getToken(force) {
  if (!force && token && Date.now() < tokenExpiresAtMs - TOKEN_MARGIN_MS) return token;

  const body = `grant_type=client_credentials&client_id=${encodeURIComponent(SECRETS.clientId)}` +
    `&client_secret=${encodeURIComponent(SECRETS.clientSecret)}&scope=${encodeURIComponent(CONFIG.apiScope)}`;
  let res;
  try {
    res = await xapi.Command.HttpClient.Post({
      Url: `${CONFIG.apiBaseUrl}/identity/oauth/v2/token`,
      Header: ['Content-Type: application/x-www-form-urlencoded', 'Accept: application/json'],
      ResultBody: 'PlainText',
      Timeout: CONFIG.requestTimeoutSeconds,
    }, body);
  } catch (e) {
    const err = httpError(e);
    throw fail(err.kind === 'network' || err.code >= 500 ? 'network' : 'setup', `Login failed: ${err.text}`);
  }

  let json = {};
  try { json = JSON.parse(res.Body); } catch (e) { /* handled below */ }
  if (!json.access_token) throw fail('setup', 'Login failed: no access_token in response');
  token = json.access_token;
  const exp = Date.parse(json.access_expires_in);
  tokenExpiresAtMs = Number.isFinite(exp) ? exp : Date.now() + 60 * 60 * 1000;
  dbg('Got API token, valid until', new Date(tokenExpiresAtMs).toISOString());
  return token;
}

async function api(method, path, payload) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = await getToken(attempt > 0);
    const params = {
      Url: `${CONFIG.apiBaseUrl}${path}`,
      Header: [`Authorization: Bearer ${t}`, 'Content-Type: application/json', 'Accept: application/json'],
      ResultBody: 'PlainText',
      Timeout: CONFIG.requestTimeoutSeconds,
    };
    let res;
    try {
      res = payload === undefined
        ? await xapi.Command.HttpClient[method](params)
        : await xapi.Command.HttpClient[method](params, JSON.stringify(payload));
    } catch (e) {
      const err = httpError(e);
      if (err.code === 401 && attempt === 0) { dbg('Token rejected, getting a new one'); continue; }
      throw fail(err.kind, err.text);
    }
    try {
      return res && res.Body ? JSON.parse(res.Body) : {};
    } catch (e) {
      dbg('Response was not JSON:', String(res.Body).slice(0, 200));
      return {};
    }
  }
  throw fail('setup', 'Unauthorized');
}

async function resolveHubId() {
  if (hubId) return hubId;
  if (!SECRETS.hubSerial) throw fail('setup', 'Set hubId or hubSerial in the opc4-secrets macro');
  const hubs = await api('Get', '/api/hubs/v1');
  const list = Array.isArray(hubs) ? hubs : (hubs.data || []);
  const hub = list.find((h) => String(h.serialNumber).toLowerCase() === String(SECRETS.hubSerial).toLowerCase());
  if (!hub) throw fail('setup', `Hub with serial ${SECRETS.hubSerial} not found for this API client`);
  hubId = hub.id || hub._id;
  log(`Hub ${SECRETS.hubSerial} has id ${hubId} - put this in opc4-secrets as hubId`);
  return hubId;
}

async function switchPort(port) {
  if (!SECRETS.clientId || !SECRETS.clientSecret) throw fail('setup', 'clientId / clientSecret missing in the opc4-secrets macro');
  const id = await resolveHubId();
  return api('Put', `/api/hubs/v1/${encodeURIComponent(id)}/state`, { activeport: port });
}

// ---------- Button presses ----------

async function run(port) {
  if (busy) { pending = port; dbg(`Busy, queued ${port}`); return; }
  busy = true;
  try {
    let next = port;
    while (next !== null) {
      pending = null;
      showMsg(`Switching to ${portName(next)}...`);
      log(`Request activeport=${next}`);
      try {
        const state = await switchPort(next);
        log(`Done activeport=${next}`);
        showMsg(`Switched to ${portName(next)}`);
        // The API returns the state reported by the OPC4 (e.g. {"active":2,...}).
        const reported = state && (state.active !== undefined ? state.active : (state.result && state.result.active));
        if (Number.isInteger(reported)) {
          lastReportedPort = String(reported);
          if (pending === null) restoreHighlight();
        }
      } catch (e) {
        const kind = (e && e.kind) || 'other';
        log(`Failed (${kind}):`, e.message || e);
        showMsg(FRIENDLY[kind] || FRIENDLY.other);
        restoreHighlight();
      }
      next = pending;
    }
  } finally {
    busy = false;
  }
}

function onAction(event) {
  // Group buttons fire "pressed" then "released" with the chosen value; act once.
  if (event.Type !== 'released' || event.WidgetId !== W.port) return;
  const port = Number(event.Value);
  if (Number.isInteger(port) && port >= 0 && port <= 4) run(port);
}

// ---------- Feedback from heartbeat widget ----------

function restoreHighlight() {
  if (lastReportedPort === null) unsetWidget(W.port); else setWidget(W.port, lastReportedPort);
}

async function pollStatus() {
  let value;
  try {
    const widgets = await xapi.Status.UserInterface.Extensions.Widget.get();
    const w = (widgets || []).find((x) => x.WidgetId === CONFIG.statusWidgetId);
    value = w && w.Value;
  } catch (e) { return; }
  if (!value) return;
  if (value.startsWith(READ_PREFIX)) value = value.slice(READ_PREFIX.length);

  const m = value.match(/(?:^|,)\s*active=(\d+)/);
  if (!m) return; // plain heartbeat without port info
  const active = String(Number(m[1]));
  if (active === lastReportedPort) return;

  lastReportedPort = active;
  dbg(`OPC4 reports active port ${active}`);
  if (!busy) restoreHighlight();
}

// ---------- Start ----------

async function start() {
  if (!SECRETS.clientId || !SECRETS.clientSecret) {
    log('WARNING: clientId / clientSecret missing in the opc4-secrets macro - presses will fail');
  }
  if (!SECRETS.hubId && !SECRETS.hubSerial) {
    log('WARNING: set hubId or hubSerial in the opc4-secrets macro - presses will fail');
  }

  try { await xapi.Config.HttpClient.Mode.set('On'); } catch (e) { log('Could not enable HttpClient:', e.message || e); }

  await xapi.Command.UserInterface.Extensions.Panel.Save({ PanelId: PANEL_ID }, panelXml());
  log(`Panel "${CONFIG.panelName}" saved to the Control Panel`);

  xapi.Event.UserInterface.Extensions.Widget.Action.on(onAction);
  xapi.Event.UserInterface.Extensions.Widget.LayoutUpdated.on(() => { restoreHighlight(); showMsg(''); });

  showMsg('');
  restoreHighlight();
  setInterval(pollStatus, CONFIG.statusPollSeconds * 1000);
  pollStatus();
}

start().catch((e) => log('Start failed:', e.message || e));
