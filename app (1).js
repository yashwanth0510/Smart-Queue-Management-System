const STORAGE_KEY = 'smartqueue_demo_v2';
const ACTIVE_KEY = 'smartqueue_active_token_v2';
const AVG_CONSULT_MIN = 5;
const DEPARTMENTS = ['General Medicine', 'Cardiology', 'Orthopaedics', 'Paediatrics', 'Dermatology'];

let state = loadState();
let activeToken = loadActive();

/* ---------- storage ---------- */
function seedState() {
  const s = { lastToken: 127, patients: [], serving: {} };
  DEPARTMENTS.forEach(d => { s.serving[d] = null; });
  const seeds = { 'General Medicine': 5, 'Cardiology': 3, 'Orthopaedics': 3, 'Paediatrics': 4, 'Dermatology': 2 };
  const maxRounds = Math.max(...Object.values(seeds));
  for (let i = 0; i < maxRounds; i++) {
    DEPARTMENTS.forEach(d => {
      if (i < seeds[d]) {
        s.lastToken += 1;
        s.patients.push({ name: 'Demo patient', phone: '—', department: d, token: s.lastToken, status: 'Waiting' });
      }
    });
  }
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.patients) && typeof parsed.lastToken === 'number' && parsed.serving) {
        return parsed;
      }
    }
  } catch (e) { /* storage unavailable or corrupted: fall back to fresh data */ }
  return seedState();
}

function loadActive() {
  try {
    const raw = localStorage.getItem(ACTIVE_KEY);
    return raw ? Number(raw) : null;
  } catch (e) { return null; }
}

function saveAll() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (activeToken === null) localStorage.removeItem(ACTIVE_KEY);
    else localStorage.setItem(ACTIVE_KEY, String(activeToken));
  } catch (e) { /* ignore: demo keeps working in memory */ }
}

/* ---------- helpers ---------- */
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function findPatient(token) { return state.patients.find(p => p.token === token) || null; }
function waitingIn(dept) { return state.patients.filter(p => p.department === dept && p.status === 'Waiting'); }

/* ---------- navigation ---------- */
function showView(view) {
  document.getElementById('patientView').classList.toggle('hidden', view !== 'patient');
  document.getElementById('staffView').classList.toggle('hidden', view !== 'staff');
  document.getElementById('patientTab').classList.toggle('active', view === 'patient');
  document.getElementById('staffTab').classList.toggle('active', view === 'staff');
  if (view === 'staff') renderStaffGate();
}

/* ---------- patient actions ---------- */
function showRegisterMessage(text, ok) {
  const m = document.getElementById('registerMessage');
  m.textContent = text;
  m.classList.remove('hidden');
  m.classList.toggle('ok', !!ok);
}

function registerPatient() {
  const name = document.getElementById('patientName').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const department = document.getElementById('department').value;

  if (!name) { showRegisterMessage('Please enter the patient name to continue.', false); return; }
  if (!/^[0-9]{10}$/.test(phone)) { showRegisterMessage('Please enter a valid 10-digit mobile number to continue.', false); return; }

  const existing = activeToken !== null ? findPatient(activeToken) : null;
  if (existing && (existing.status === 'Waiting' || existing.status === 'Called')) {
    showRegisterMessage('You already have an active token (OPD-' + existing.token + '). Please finish or clear it before registering again.', false);
    return;
  }

  state.lastToken += 1;
  const patient = { name, phone, department, token: state.lastToken, status: 'Waiting' };
  state.patients.push(patient);
  activeToken = patient.token;
  saveAll();

  document.getElementById('patientName').value = '';
  document.getElementById('phone').value = '';
  showRegisterMessage('Token generated successfully! Your token number is OPD-' + patient.token + '. Please keep it ready.', true);
  renderAll();
}

function clearTicket() {
  const me = activeToken !== null ? findPatient(activeToken) : null;
  if (me && me.status === 'Waiting') {
    // cancelling a waiting token removes it so it doesn't block the staff queue
    state.patients = state.patients.filter(p => p.token !== me.token);
  }
  activeToken = null;
  saveAll();
  document.getElementById('registerMessage').classList.add('hidden');
  renderAll();
}

/* ---------- staff actions ---------- */
function callNext() {
  if (!staffUser) { renderStaffGate(); return; }
  const dept = document.getElementById('staffDepartment').value;
  const msg = document.getElementById('staffMessage');

  const current = state.patients.find(p => p.department === dept && p.status === 'Called');
  if (current) current.status = 'Completed';

  const next = waitingIn(dept)[0];
  if (!next) {
    saveAll();
    renderAll();
    msg.textContent = current
      ? 'Consultation for OPD-' + current.token + ' marked complete. No more patients are waiting in ' + dept + '.'
      : 'No patients are currently waiting in ' + dept + '.';
    return;
  }

  next.status = 'Called';
  state.serving[dept] = next.token;
  saveAll();
  renderAll();
  msg.textContent = 'Token OPD-' + next.token + ' has been called in ' + dept + '. The patient notification is shown in this browser demo.';
}

/* ---------- rendering ---------- */
function renderPatientView() {
  const me = activeToken !== null ? findPatient(activeToken) : null;
  if (!me) {
    if (activeToken !== null) { activeToken = null; saveAll(); }
    document.getElementById('ticket').classList.add('hidden');
    document.getElementById('emptyTicket').classList.remove('hidden');
    return;
  }

  document.getElementById('emptyTicket').classList.add('hidden');
  document.getElementById('ticket').classList.remove('hidden');
  document.getElementById('tokenNumber').textContent = 'OPD-' + me.token;
  document.getElementById('ticketDepartment').textContent = me.department;

  const servingToken = state.serving[me.department];
  document.getElementById('nowServing').textContent = servingToken ? servingToken : '—';

  const ahead = me.status === 'Waiting' ? waitingIn(me.department).filter(p => p.token < me.token).length : 0;
  const alertBox = document.getElementById('patientAlert');
  let status, alertText, alertOk = false;

  if (me.status === 'Called') {
    status = 'Your turn';
    alertText = 'Your token OPD-' + me.token + ' has been called. Please proceed to the doctor’s consultation room.';
    alertOk = true;
  } else if (me.status === 'Completed') {
    status = 'Completed';
    alertText = 'Your consultation is marked complete. Thank you! You can clear this ticket.';
    alertOk = true;
  } else if (ahead === 0) {
    status = 'Next in line';
    alertText = 'You are next! Please stay close to the consultation room with your token ready.';
  } else if (ahead <= 2) {
    status = 'Almost your turn';
    alertText = 'Your turn is approaching. Please move near the consultation room.';
  } else {
    status = 'Waiting';
    alertText = 'You’ll be notified when your turn is approaching. Keep your token ready.';
  }

  document.getElementById('ahead').textContent = ahead;
  document.getElementById('waitTime').textContent = me.status === 'Waiting' ? (ahead * AVG_CONSULT_MIN) + ' min' : '—';
  document.getElementById('queueStatus').textContent = status;
  alertBox.className = alertOk ? 'notice ok' : 'notice';
  alertBox.textContent = alertText;
}

function renderStaffView() {
  const dept = document.getElementById('staffDepartment').value;
  const inDept = state.patients.filter(p => p.department === dept);
  const waiting = inDept.filter(p => p.status === 'Waiting');
  const completed = inDept.filter(p => p.status === 'Completed').length;
  const servingToken = state.serving[dept];

  document.getElementById('waitingCount').textContent = waiting.length;
  document.getElementById('servingCount').textContent = servingToken ? servingToken : '—';
  document.getElementById('completedCount').textContent = completed;
  document.getElementById('nextPatient').textContent = waiting.length ? 'OPD-' + waiting[0].token : '—';
  document.getElementById('loadLabel').textContent = waiting.length + (waiting.length === 1 ? ' patient' : ' patients');
  document.getElementById('loadBar').style.width = Math.min(100, waiting.length / 20 * 100) + '%';

  const list = document.getElementById('staffPatientList');
  const active = inDept.filter(p => p.status !== 'Completed');
  if (active.length === 0) {
    list.textContent = 'No active patients in ' + dept + '.';
    return;
  }
  list.innerHTML = active.map(p =>
    '<div class="queue-row"><span><strong>' + escapeHTML(p.name) + '</strong><br><small>' +
    escapeHTML(p.phone) + '</small></span><span style="text-align:right"><strong>OPD-' + p.token +
    '</strong><br><small>' + escapeHTML(p.status) + '</small></span></div>'
  ).join('');
}

function renderAll() {
  renderPatientView();
  renderStaffView();
}

/* ---------- staff authentication (demo only) ---------- */
const ACCOUNTS_KEY = 'smartqueue_staff_accounts_v1';
const SESSION_KEY = 'smartqueue_staff_session_v1';
const STAFF_INVITE_CODE = 'HOSPITAL2026'; // change this before your demo
const MAX_ATTEMPTS = 5;
const LOCK_SECONDS = 30;

let authMode = 'login';
let failedAttempts = 0;
let lockUntil = 0;
let staffUser = loadSession();

function loadAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && Array.isArray(parsed.users)) return parsed;
  } catch (e) { /* ignore */ }
  return { users: [] };
}
function saveAccounts(accounts) {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); return true; } catch (e) { return false; }
}
function loadSession() {
  try { return sessionStorage.getItem(SESSION_KEY); } catch (e) { return null; }
}
function saveSession() {
  try {
    if (staffUser) sessionStorage.setItem(SESSION_KEY, staffUser);
    else sessionStorage.removeItem(SESSION_KEY);
  } catch (e) { /* ignore */ }
}

function toHex(bytes) { return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join(''); }
function randomSalt() {
  const bytes = new Uint8Array(16);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return toHex(bytes);
}
function weakHash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return 'weak-' + (h >>> 0).toString(16);
}
// SHA-256 when the browser allows it (https, localhost, file); simple fallback otherwise
async function hashPassword(password, salt, forceWeak) {
  const text = salt + ':' + password;
  if (!forceWeak && window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return toHex(new Uint8Array(buf));
  }
  return weakHash(text);
}

function showAuthMessage(text, ok) {
  const m = document.getElementById('authMessage');
  m.textContent = text;
  m.classList.remove('hidden');
  m.classList.toggle('ok', !!ok);
}

function setAuthMode(mode) {
  authMode = mode;
  const reg = mode === 'register';
  document.getElementById('authTitle').textContent = reg ? 'Create staff account' : 'Staff login';
  document.getElementById('authSub').textContent = reg
    ? 'Register with the staff access code given by your hospital admin.'
    : 'Only registered hospital staff can open the dashboard.';
  document.getElementById('authRegisterFields').classList.toggle('hidden', !reg);
  document.getElementById('authSubmit').textContent = reg ? 'Create account' : 'Log in';
  document.getElementById('authToggleText').textContent = reg ? 'Already registered?' : 'New staff member?';
  document.getElementById('authToggleBtn').textContent = reg ? 'Log in' : 'Create an account';
  document.getElementById('authPass').autocomplete = reg ? 'new-password' : 'current-password';
  document.getElementById('authMessage').classList.add('hidden');
}
function toggleAuthMode() { setAuthMode(authMode === 'login' ? 'register' : 'login'); }

function registerFailure() {
  failedAttempts += 1;
  if (failedAttempts >= MAX_ATTEMPTS) {
    lockUntil = Date.now() + LOCK_SECONDS * 1000;
    failedAttempts = 0;
  }
}

async function submitAuth() {
  const username = document.getElementById('authUser').value.trim().toLowerCase();
  const password = document.getElementById('authPass').value;

  if (Date.now() < lockUntil) {
    showAuthMessage('Too many failed attempts. Try again in ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' seconds.', false);
    return;
  }
  if (!/^[a-z0-9_.-]{3,20}$/.test(username)) {
    showAuthMessage('Username must be 3–20 characters: letters, numbers, dot, dash or underscore.', false);
    return;
  }
  if (authMode === 'register') await registerStaff(username, password);
  else await loginStaff(username, password);
}

async function registerStaff(username, password) {
  const confirmPw = document.getElementById('authPass2').value;
  const code = document.getElementById('authCode').value;

  if (password.length < 6) { showAuthMessage('Password must be at least 6 characters.', false); return; }
  if (password !== confirmPw) { showAuthMessage('Passwords do not match.', false); return; }
  if (code !== STAFF_INVITE_CODE) {
    registerFailure();
    showAuthMessage('Invalid staff access code.', false);
    return;
  }
  const accounts = loadAccounts();
  if (accounts.users.some(u => u.username === username)) {
    showAuthMessage('That username is already taken. Please choose another or log in.', false);
    return;
  }
  const salt = randomSalt();
  const hash = await hashPassword(password, salt, false);
  accounts.users.push({ username, salt, hash });
  if (!saveAccounts(accounts)) { showAuthMessage('Could not save the account in this browser (storage is blocked).', false); return; }
  enterStaff(username);
}

async function loginStaff(username, password) {
  const accounts = loadAccounts();
  const user = accounts.users.find(u => u.username === username);
  let valid = false;
  if (user) {
    const weak = String(user.hash).startsWith('weak-');
    if (weak || (window.crypto && crypto.subtle)) {
      valid = (await hashPassword(password, user.salt, weak)) === user.hash;
    }
  }
  if (!valid) {
    registerFailure();
    showAuthMessage('Incorrect username or password.', false);
    return;
  }
  failedAttempts = 0;
  enterStaff(username);
}

function enterStaff(username) {
  staffUser = username;
  saveSession();
  ['authUser', 'authPass', 'authPass2', 'authCode'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('authMessage').classList.add('hidden');
  renderStaffGate();
}

function logoutStaff() {
  staffUser = null;
  saveSession();
  renderStaffGate();
}

function renderStaffGate() {
  const accounts = loadAccounts();
  if (staffUser && !accounts.users.some(u => u.username === staffUser)) {
    staffUser = null;
    saveSession();
  }
  const loggedIn = !!staffUser;
  document.getElementById('staffAuth').classList.toggle('hidden', loggedIn);
  document.getElementById('staffBar').classList.toggle('hidden', !loggedIn);
  document.getElementById('staffDashboard').classList.toggle('hidden', !loggedIn);
  if (loggedIn) {
    document.getElementById('staffUserLabel').textContent = staffUser;
    renderStaffView();
  } else {
    setAuthMode(accounts.users.length === 0 ? 'register' : authMode);
  }
}

/* ---------- init ---------- */
['authUser', 'authPass', 'authPass2', 'authCode'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => { if (e.key === 'Enter') submitAuth(); });
});

document.getElementById('phone').addEventListener('input', function () {
  this.value = this.value.replace(/\D/g, '').slice(0, 10);
});

// keep Patient and Staff views in sync across tabs of the same browser
window.addEventListener('storage', e => {
  if (e.key === STORAGE_KEY || e.key === ACTIVE_KEY) {
    state = loadState();
    activeToken = loadActive();
    renderAll();
  }
});

renderAll();
renderStaffGate();
