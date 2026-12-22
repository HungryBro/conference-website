/**
 * Backend ของเว็บ Mini-Conference — ใช้ Google Drive + Google Sheets (รันบน Google Apps Script)
 *
 *  - ไฟล์บทความ (PDF)  → โฟลเดอร์ Google Drive
 *  - ข้อมูลบทความ / เวลา / รายชื่อแอดมิน → Google Sheets (3 แท็บ: Submissions, Settings, Admins)
 *  - แอดมินล็อกอินด้วยอีเมล + รหัสผ่าน (เก็บเป็นแฮชในแท็บ Admins) ไม่ผูกกับ Google
 *
 * ขั้นตอนติดตั้งอยู่ใน SETUP.md
 */

const TZ = 'Asia/Bangkok';
const TZ_OFFSET = '+07:00';
const MAX_BYTES = 10 * 1024 * 1024; // PDF ไม่เกิน 10 MB

const SUB_HEADERS = ['id', 'submittedAt', 'title', 'authors', 'email', 'affiliation', 'type', 'abstract',
  'fileName', 'fileUrl', 'folderId', 'status', 'slotDate', 'slotTime', 'room', 'note', 'updatedAt', 'updatedBy',
  // ระบบพิจารณาบทความ (เพิ่มต่อท้าย ข้อมูลเก่าไม่เลื่อนคอลัมน์)
  'category', 'code', 'pages', 'screen', 'screenNote', 'feedback', 'decidedAt', 'cameraFileName', 'cameraFileUrl', 'cameraAt'];
const SETTING_KEYS = ['submission_opens', 'submission_deadline', 'review_deadline', 'notification_date', 'camera_ready_date', 'conference_date'];
const STATUSES = ['submitted', 'under_review', 'revision', 'accepted', 'rejected', 'camera_ready', 'withdrawn'];
const TYPES = ['oral', 'poster', 'any'];

/* ============ ติดตั้งครั้งแรก: รันฟังก์ชันนี้ 1 ครั้งจากตัวแก้ไข ============ */
function setup() {
  const props = PropertiesService.getScriptProperties();
  // อ่านอีเมลเจ้าของได้เฉพาะเมื่อมีสิทธิ์ userinfo.email (ติดตั้งครั้งแรก) ถ้าไม่มีก็ข้าม เพราะเจ้าของมีอยู่แล้ว
  let owner = '';
  try { owner = Session.getEffectiveUser().getEmail(); } catch (e) { /* อัปเดตจากเวอร์ชันเก่า */ }

  let folder;
  if (props.getProperty('FOLDER_ID')) {
    folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
  } else {
    folder = DriveApp.createFolder('CPE Seminar - Submissions');
    props.setProperty('FOLDER_ID', folder.getId());
  }

  let ss;
  if (props.getProperty('SHEET_ID')) {
    ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID'));
  } else {
    ss = SpreadsheetApp.create('CPE Seminar - Data');
    props.setProperty('SHEET_ID', ss.getId());
    DriveApp.getFileById(ss.getId()).moveTo(folder);
  }

  ensureSheet_(ss, 'Submissions', SUB_HEADERS);
  ensureSheet_(ss, 'Settings', ['key', 'value', 'updatedAt', 'updatedBy']);
  ensureSheet_(ss, 'Admins', ['email', 'role', 'addedBy', 'addedAt']);
  ensureSheet_(ss, 'Templates', ['key', 'fileName', 'fileId', 'updatedAt', 'updatedBy']);
  ensureSheet_(ss, 'Content', ['key', 'value', 'updatedAt', 'updatedBy']);
  ensureSheet_(ss, 'Reviewers', REVIEWER_HEADERS);
  ensureSheet_(ss, 'Reviews', REVIEW_HEADERS);
  ensureSheet_(ss, 'Registrations', REG_HEADERS);
  ensureHeaders_(ss.getSheetByName('Submissions'), SUB_HEADERS);
  const first = ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);

  // คอลัมน์ที่เป็นเวลา/วันที่ ตั้งเป็นข้อความ กัน Sheets แปลงเอง
  const sub = ss.getSheetByName('Submissions');
  ['slotDate', 'slotTime', 'submittedAt', 'updatedAt'].forEach(function (h) {
    sub.getRange(2, SUB_HEADERS.indexOf(h) + 1, sub.getMaxRows() - 1, 1).setNumberFormat('@');
  });
  const st = ss.getSheetByName('Settings');
  st.getRange(2, 2, st.getMaxRows() - 1, 2).setNumberFormat('@');

  const have = readSettings_();
  const missing = {};
  SETTING_KEYS.forEach(function (k) { if (!(k in have)) missing[k] = ''; });
  if (Object.keys(missing).length) writeSettings_(missing, 'setup');

  if (owner && !findAdmin_(owner)) addAdminRow_(owner, 'owner', 'setup', '');

  Logger.log('เสร็จแล้ว\nโฟลเดอร์: ' + folder.getUrl() + '\nชีต: ' + ss.getUrl() + '\nแอดมินคนแรก (owner): ' + owner +
    '\nขั้นต่อไป: ตั้ง Script property ADMIN_BOOTSTRAP_PASSWORD (รหัสผ่านชั่วคราวของเจ้าของ) แล้ว Deploy เป็น Web app (ดู SETUP.md)');
}

function ensureSheet_(ss, name, headers) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    growCols_(sh, headers.length);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
// ชีตใหม่มี 26 คอลัมน์ (A–Z) ถ้าไม่พอต้องเพิ่มก่อนเขียน
function growCols_(sh, n) {
  const max = sh.getMaxColumns();
  if (max < n) sh.insertColumnsAfter(max, n - max);
}
// ชีตเก่าที่มีหัวคอลัมน์น้อยกว่า: เติมหัวคอลัมน์ใหม่ต่อท้าย
function ensureHeaders_(sh, headers) {
  if (sh.getLastColumn() >= headers.length) return;
  growCols_(sh, headers.length);
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
}

/* ============ Web app endpoints ============ */
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'config';
  if (action === 'config') return json_(publicConfig_());
  if (action === 'template') return json_(templateDownload_(clean_(e.parameter.key, 10)));
  if (action === 'status') return json_(statusLookup_(e.parameter.id, e.parameter.email));
  if (action === 'media') return json_(mediaDownload_(clean_(e.parameter.id, 100)));
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.action === 'submit') return json_(handleSubmit_(req));
    if (req.action === 'register') return json_(register_(req));
    if (req.action === 'cameraReady') return json_(cameraReady_(req));
    if (req.action === 'reviewerRegister') return json_(reviewerRegister_(req));
    if (/^rv[A-Z]/.test(String(req.action))) return json_(handleReviewer_(req));
    return json_(handleAdmin_(req));
  } catch (err) {
    return json_({ ok: false, error: err && err.code ? err.code : 'server_error', detail: err && err.code ? '' : String(err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function fail_(code) { const e = new Error(code); e.code = code; return e; }

/* ============ ฝั่งสาธารณะ ============ */
function publicConfig_() {
  const s = readSettings_();
  return { ok: true, now: new Date().toISOString(), status: windowStatus_(s), maxMB: MAX_BYTES / 1048576,
    settings: pick_(s, SETTING_KEYS), templates: templatesMeta_(readTemplates_()), content: readContent_(),
    categories: readCategories_(), features: ['adminNote'] }; // features = สิ่งที่เวอร์ชันนี้รองรับเพิ่ม หน้าเว็บใช้ตัดสินใจว่าจะแสดงช่องไหน
}

function windowStatus_(s) {
  if (!s.submission_opens) return 'unset';
  const now = Date.now();
  if (now < toDate_(s.submission_opens).getTime()) return 'upcoming';
  if (s.submission_deadline && now > toDate_(s.submission_deadline).getTime()) return 'closed';
  return 'open';
}
// "2026-12-15T23:59" (เวลาไทย) → Date
function toDate_(v) {
  const d = new Date(String(v).length === 16 ? v + ':00' + TZ_OFFSET : v);
  if (isNaN(d.getTime())) throw fail_('bad_date');
  return d;
}

function handleSubmit_(r) {
  if (r.hp) return { ok: true, id: 'P-000' }; // กันบอท: ช่องซ่อนต้องว่าง
  const title = clean_(r.title, 300), authors = clean_(r.authors, 500), email = clean_(r.email, 200).toLowerCase();
  if (windowStatus_(readSettings_()) !== 'open') throw fail_('closed');
  const affiliation = clean_(r.affiliation, 300), abstract = clean_(r.abstract, 4000);
  const type = TYPES.indexOf(r.type) >= 0 ? r.type : 'any';
  if (!title || !authors || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw fail_('invalid_fields');
  const cats = readCategories_();
  const category = clean_(r.category, 10).toUpperCase();
  if (cats.length && !cats.some(function (c) { return c.code === category; })) throw fail_('bad_category');

  const bytes = Utilities.base64Decode(String(r.fileBase64 || ''));
  if (!bytes.length) throw fail_('no_file');
  if (bytes.length > MAX_BYTES) throw fail_('file_too_large');
  if (fileKind_(bytes) !== 'pdf') throw fail_('not_pdf');
  const pages = estimatePages_(bytes);

  const cache = CacheService.getScriptCache();
  const dupKey = 'dup_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, email + '|' + title));
  if (cache.get(dupKey)) throw fail_('duplicate');
  cache.put(dupKey, '1', 60);

  let id;
  const submittedAt = stamp_(new Date());
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_('Submissions');
    id = nextId_(sh);
    const safeTitle = title.substring(0, 60).replace(/[\/\\:*?"<>|]/g, ' ');
    const name = id + ' - ' + safeTitle + '.pdf';
    // วางไฟล์ลงโฟลเดอร์หลักโดยตรง (เร็วกว่าสร้างโฟลเดอร์ย่อยต่อบทความ)
    const file = DriveApp.getFolderById(prop_('FOLDER_ID')).createFile(Utilities.newBlob(bytes, 'application/pdf', name));
    appendSub_(sh, {
      id: id, submittedAt: submittedAt, title: title, authors: authors, email: email, affiliation: affiliation, type: type,
      abstract: abstract, fileName: name, fileUrl: 'https://drive.google.com/file/d/' + file.getId() + '/view', folderId: '', status: 'submitted',
      slotDate: '', slotTime: '', room: '', note: '', updatedAt: stamp_(new Date()), updatedBy: 'author',
      category: category, pages: pages
    });
  } finally {
    lock.releaseLock();
  }
  let emailSent = true;
  try { // ส่งอีเมลหลังปล่อยล็อก ไม่ให้คิวรอ
    MailApp.sendEmail(email, '[CPE Seminar] ได้รับบทความของคุณแล้ว / Submission received (' + id + ')',
      'ได้รับบทความ "' + title + '" เรียบร้อยแล้ว\nรหัสบทความ: ' + id + '\nส่งเมื่อ: ' + submittedAt.replace('T', ' ') + '\n\n' +
      'ตรวจสอบสถานะได้ที่หน้า "การส่งบทความ" ของเว็บ โดยใช้รหัสบทความและอีเมลนี้\n\n' +
      'We received your paper "' + title + '".\nPaper ID: ' + id + '\nSubmitted: ' + submittedAt.replace('T', ' ') + '\n\n' +
      'You can check the status on the Paper Submission page using this Paper ID and email.');
  } catch (mailErr) { emailSent = false; /* ส่งอีเมลไม่ได้ก็ไม่ล้มการส่งงาน */ }
  return { ok: true, id: id, title: title, submittedAt: submittedAt, emailSent: emailSent };
}

/* ============ ฝั่งแอดมิน (ล็อกอินด้วยอีเมล + รหัสผ่าน) ============ */
const SESSION_SECONDS = 6 * 3600; // อายุแคชของ session (เพดานของ CacheService)
const SESSION_DAYS = 30;          // ล็อกอินค้างได้ 30 วัน (เก็บใน Script Properties)
const MIN_PASSWORD = 8;

function handleAdmin_(r) {
  if (r.action === 'login') return login_(r);
  if (r.action === 'googleLogin') return googleLogin_(r);

  const email = verifySession_(r.token);
  const admin = findAdmin_(email);
  if (!admin) throw fail_('unauthorized'); // ถูกลบสิทธิ์ไปแล้ว

  switch (r.action) {
    case 'whoami': return { ok: true, email: email, role: admin.role };

    case 'init': return Object.assign({ ok: true }, initData_(email, admin)); // โหลดทุกอย่างในครั้งเดียว

    case 'deleteSubmission':
      deleteSub_(String(r.id));
      return { ok: true };

    case 'logout':
      if (r.token) dropSession_('sess_' + r.token);
      return { ok: true };

    case 'listSubmissions': return { ok: true, items: readSubs_(), statuses: STATUSES };

    case 'syncDrive': return syncDrive_(email);

    case 'downloadFile': { // ส่งไฟล์ผ่านระบบ แอดมินไม่ต้องมีสิทธิ์ใน Drive · which: 'camera' = ฉบับสมบูรณ์
      const sub = readSubs_().filter(function (x) { return x.id === String(r.id); })[0];
      const m = sub && /\/d\/([^\/]+)/.exec(r.which === 'camera' ? sub.cameraFileUrl : sub.fileUrl);
      if (!m) throw fail_('not_found');
      const f = DriveApp.getFileById(m[1]);
      return { ok: true, name: f.getName(), mime: f.getMimeType(), base64: Utilities.base64Encode(f.getBlob().getBytes()) };
    }

    /* ---- ระบบพิจารณาบทความ ---- */
    case 'listReviewers': return { ok: true, reviewers: reviewersPublic_() };
    case 'setReviewerStatus': return setReviewerStatus_(email, clean_(r.email, 200).toLowerCase(), String(r.status));
    case 'removeReviewer': return removeReviewer_(clean_(r.email, 200).toLowerCase());
    case 'screenSubmission': return screenSubmission_(email, String(r.id), r.result === 'pass', clean_(r.note, 2000), !!r.notify);
    case 'assignReviewers': return assignReviewers_(email, String(r.id), r.emails || [], String(r.dueDate || ''));
    case 'removeAssignment': return removeAssignment_(String(r.reviewId));
    case 'remindReviewer': return remindReviewer_(String(r.reviewId));
    case 'decide': return decide_(email, String(r.id), String(r.decision), clean_(r.message, 4000), !!r.includeReviews, !!r.showNames);
    case 'generateCodes': return generateCodes_(email, !!r.renumber);
    case 'setCategories': return setCategories_(email, String(r.text || ''));

    case 'updateSubmission': {
      const p = r.patch || {};
      const upd = {};
      if ('status' in p) { if (STATUSES.indexOf(p.status) < 0) throw fail_('bad_status'); upd.status = p.status; }
      if ('type' in p) { if (TYPES.indexOf(p.type) < 0) throw fail_('bad_type'); upd.type = p.type; }
      if ('slotDate' in p) { if (p.slotDate && !/^\d{4}-\d\d-\d\d$/.test(p.slotDate)) throw fail_('bad_date'); upd.slotDate = p.slotDate || ''; }
      if ('slotTime' in p) { if (p.slotTime && !/^\d\d:\d\d$/.test(p.slotTime)) throw fail_('bad_time'); upd.slotTime = p.slotTime || ''; }
      if ('room' in p) upd.room = clean_(p.room, 100);
      if ('note' in p) upd.note = clean_(p.note, 1000);
      if ('category' in p) {
        const c = clean_(p.category, 10).toUpperCase();
        if (c && !readCategories_().some(function (x) { return x.code === c; })) throw fail_('bad_category');
        upd.category = c;
      }
      if ('code' in p) upd.code = clean_(p.code, 20).toUpperCase();
      upd.updatedAt = stamp_(new Date());
      upd.updatedBy = email;
      updateSub_(String(r.id), upd);
      return { ok: true };
    }

    case 'getSettings': return { ok: true, settings: pick_(readSettings_(), SETTING_KEYS) };

    case 'setSettings': {
      const v = r.settings || {};
      const upd = {};
      SETTING_KEYS.forEach(function (k) {
        if (!(k in v)) return;
        const val = String(v[k] || '').trim();
        const isTime = (k === 'submission_opens' || k === 'submission_deadline');
        if (val && isTime && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(val)) throw fail_('bad_date');
        if (val && !isTime && !/^\d{4}-\d\d-\d\d$/.test(val)) throw fail_('bad_date');
        upd[k] = val;
      });
      writeSettings_(upd, email);
      return { ok: true, settings: pick_(readSettings_(), SETTING_KEYS) };
    }

    case 'uploadTemplate':
      return { ok: true, templates: saveTemplate_(email, clean_(r.key, 10), clean_(r.fileName, 120), String(r.fileBase64 || '')) };

    case 'deleteTemplate':
      return { ok: true, templates: deleteTemplate_(clean_(r.key, 10)) };

    case 'saveContent': return saveContent_(email, r.texts || {});

    case 'uploadMedia': return saveMedia_(email, r);

    case 'listAdmins': return { ok: true, admins: readAdmins_() };

    case 'addAdmin': {
      const e = clean_(r.email, 200).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw fail_('invalid_email');
      if (String(r.password || '').length < MIN_PASSWORD) throw fail_('weak_password');
      if (findAdmin_(e)) throw fail_('already_admin');
      addAdminRow_(e, 'admin', email, hashPass_(String(r.password)));
      return { ok: true, admins: readAdmins_() };
    }

    case 'removeAdmin': {
      const e = clean_(r.email, 200).toLowerCase();
      const target = findAdmin_(e);
      if (!target) throw fail_('not_found');
      if (target.role === 'owner') throw fail_('cannot_remove_owner');
      if (e === email) throw fail_('cannot_remove_self');
      removeAdminRow_(e);
      return { ok: true, admins: readAdmins_() };
    }

    case 'changePassword': { // เปลี่ยนรหัสของตัวเอง
      if (!checkPass_(String(r.oldPassword || ''), findAdminHash_(email))) throw fail_('invalid_login');
      if (String(r.newPassword || '').length < MIN_PASSWORD) throw fail_('weak_password');
      setPassHash_(email, hashPass_(String(r.newPassword)));
      return { ok: true };
    }

    case 'resetPassword': { // เจ้าของระบบตั้งรหัสใหม่ให้แอดมินคนอื่น
      if (admin.role !== 'owner') throw fail_('forbidden');
      const e = clean_(r.email, 200).toLowerCase();
      if (!findAdmin_(e)) throw fail_('not_found');
      if (String(r.newPassword || '').length < MIN_PASSWORD) throw fail_('weak_password');
      setPassHash_(e, hashPass_(String(r.newPassword)));
      return { ok: true };
    }
  }
  throw fail_('unknown_action');
}

/* ---- เข้าสู่ระบบด้วย Google (Sign in with Google) ----
   หน้าเว็บได้ ID token จาก Google แล้วส่งมา · ตรวจกับ Google ว่าออกให้แอปนี้จริง อีเมลยืนยันแล้ว และยังไม่หมดอายุ
   Client ID ไม่ใช่ความลับ ตั้งทับได้ด้วย Script property GOOGLE_CLIENT_ID */
const GOOGLE_CLIENT_ID = '96531623719-d6ais0c8eblp96a7gdod77e1g6pptgbo.apps.googleusercontent.com';
function googleEmail_(credential) {
  const token = String(credential || '');
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token.length > 4096) throw fail_('google_invalid');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw fail_('google_invalid');
  const t = JSON.parse(res.getContentText());
  const aud = optProp_('GOOGLE_CLIENT_ID') || GOOGLE_CLIENT_ID;
  if (t.aud !== aud) throw fail_('google_invalid');
  if (t.iss !== 'accounts.google.com' && t.iss !== 'https://accounts.google.com') throw fail_('google_invalid');
  if (String(t.email_verified) !== 'true' || !t.email) throw fail_('google_invalid');
  if (Number(t.exp) * 1000 < Date.now()) throw fail_('google_invalid');
  return { email: String(t.email).toLowerCase(), name: clean_(t.name, 150) };
}
/* session: เก็บใน Script Properties (อยู่ได้ SESSION_DAYS วัน) และแคชไว้ใน CacheService ให้อ่านเร็ว */
function newSession_(prefix, email) {
  const token = Utilities.getUuid() + Utilities.getUuid();
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  // ล้าง session ที่หมดอายุแล้ว
  const all = props.getProperties();
  for (const k in all) {
    if (k.indexOf('sess_') !== 0 && k.indexOf('rsess_') !== 0) continue;
    try { if (JSON.parse(all[k]).x < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  }
  props.setProperty(prefix + token, JSON.stringify({ e: email, x: now + SESSION_DAYS * 86400000 }));
  CacheService.getScriptCache().put(prefix + token, email, SESSION_SECONDS);
  return token;
}
function getSession_(key) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  if (hit) return hit;
  const raw = PropertiesService.getScriptProperties().getProperty(key);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (s.x > Date.now()) { cache.put(key, s.e, SESSION_SECONDS); return s.e; }
  } catch (e) {}
  PropertiesService.getScriptProperties().deleteProperty(key);
  return null;
}
function dropSession_(key) {
  CacheService.getScriptCache().remove(key);
  PropertiesService.getScriptProperties().deleteProperty(key);
}
function googleLogin_(r) {
  const g = googleEmail_(r.credential);
  const admin = findAdmin_(g.email);
  if (!admin) throw fail_('not_admin'); // ต้องถูกเพิ่มเป็นแอดมินก่อน
  return Object.assign({ ok: true, token: newSession_('sess_', g.email) }, initData_(g.email, admin));
}

function login_(r) {
  const email = clean_(r.email, 200).toLowerCase();
  const pw = String(r.password || '');
  const cache = CacheService.getScriptCache();
  const failKey = 'fail_' + email;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) throw fail_('too_many_attempts'); // ล็อก 15 นาทีหลังผิด 5 ครั้ง

  const admin = findAdmin_(email);
  let ok = false;
  if (admin) {
    if (admin.passHash) {
      ok = checkPass_(pw, admin.passHash);
      if (ok && isLegacyHash_(admin.passHash)) setPassHash_(email, hashPass_(pw)); // อัปเกรดแฮชเก่าให้เร็วขึ้น
    } else {
      // เจ้าของระบบล็อกอินครั้งแรกด้วยรหัสชั่วคราวจาก Script property ADMIN_BOOTSTRAP_PASSWORD
      const props = PropertiesService.getScriptProperties();
      const boot = props.getProperty('ADMIN_BOOTSTRAP_PASSWORD');
      if (admin.role === 'owner' && boot && pw === boot) {
        setPassHash_(email, hashPass_(pw));
        props.deleteProperty('ADMIN_BOOTSTRAP_PASSWORD');
        ok = true;
      }
    }
  }
  if (!ok) { cache.put(failKey, String(fails + 1), 900); throw fail_('invalid_login'); }

  cache.remove(failKey);
  // ส่งข้อมูลทั้งหมดกลับไปพร้อมกัน หน้าแอดมินไม่ต้องยิงขอซ้ำหลายครั้ง
  return Object.assign({ ok: true, token: newSession_('sess_', email) }, initData_(email, admin));
}

function initData_(email, admin) {
  return { email: email, role: admin.role, items: readSubs_(), statuses: STATUSES,
    settings: pick_(readSettings_(), SETTING_KEYS), admins: readAdmins_(), templates: templatesMeta_(readTemplates_()),
    reviewers: reviewersPublic_(), reviews: readReviews_(), categories: readCategories_() };
}

function verifySession_(token) {
  if (!token) throw fail_('unauthorized');
  const email = getSession_('sess_' + token);
  if (!email) throw fail_('unauthorized');
  return email;
}

// รหัสผ่านเก็บเป็น รอบ$salt$hash (SHA-256 วนซ้ำ) ไม่เก็บรหัสจริง · แบบเก่า salt$hash = 1000 รอบ
const PW_ROUNDS = 200;
function stretch_(salt, pw, rounds) {
  let b = Utilities.newBlob(salt + pw).getBytes();
  for (let i = 0; i < rounds; i++) b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
  return b.map(function (x) { return ('0' + (x & 0xff).toString(16)).slice(-2); }).join('');
}
function hashPass_(pw) {
  const salt = Utilities.getUuid().replace(/-/g, '');
  return PW_ROUNDS + '$' + salt + '$' + stretch_(salt, pw, PW_ROUNDS);
}
function isLegacyHash_(stored) { return String(stored).split('$').length === 2; }
function checkPass_(pw, stored) {
  if (!stored) return false;
  const p = String(stored).split('$');
  if (p.length === 3) return stretch_(p[1], pw, Number(p[0])) === p[2];
  if (p.length === 2) return stretch_(p[0], pw, 1000) === p[1];
  return false;
}

/* ============ ฟังก์ชันช่วยเกี่ยวกับ Sheets (มีแคชเพื่อความเร็ว) ============ */
// เปิดชีตและอ่าน property ครั้งเดียวต่อคำขอ (openById ช้าราว 0.3–1 วินาทีต่อครั้ง)
let _props = null, _ss = null;
function prop_(k) {
  if (!_props) _props = PropertiesService.getScriptProperties().getProperties();
  const v = _props[k];
  if (!v) throw new Error('ยังไม่ได้ตั้งค่า ' + k + ' (ดู SETUP.md)');
  return v;
}
function ss_() { return _ss || (_ss = SpreadsheetApp.openById(prop_('SHEET_ID'))); }
function sheet_(name) { return ss_().getSheetByName(name); }
function stamp_(d) { return Utilities.formatDate(d, TZ, "yyyy-MM-dd'T'HH:mm:ss"); }
function pick_(o, keys) { const out = {}; keys.forEach(function (k) { out[k] = o[k] || ''; }); return out; }
function clean_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().substring(0, max); }
// กัน formula injection ใน Sheets
function safe_(v) { const s = String(v == null ? '' : v); return /^[=+\-@]/.test(s) ? "'" + s : s; }

function cacheGet_(k) { const v = CacheService.getScriptCache().get(k); return v ? JSON.parse(v) : null; }
function cachePut_(k, o, ttl) { try { CacheService.getScriptCache().put(k, JSON.stringify(o), ttl); } catch (e) { /* ใหญ่เกินแคช ก็อ่านจากชีตแทน */ } }
function cacheDel_(k) { CacheService.getScriptCache().remove(k); }

function appendSub_(sh, obj) {
  ensureHeaders_(sh, SUB_HEADERS);
  sh.appendRow(SUB_HEADERS.map(function (h) { return safe_(obj[h]); }));
}
function readSubs_() {
  const sh = sheet_('Submissions');
  ensureHeaders_(sh, SUB_HEADERS);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, SUB_HEADERS.length).getDisplayValues().map(function (row) {
    const o = {};
    SUB_HEADERS.forEach(function (h, i) { o[h] = row[i]; });
    delete o.folderId;
    return o;
  });
}
// อ่านทั้งตารางครั้งเดียว แก้ในหน่วยความจำ แล้วเขียนกลับแถวเดียว (แทนที่จะเรียกชีตทีละช่อง)
function updateSub_(id, upd) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_('Submissions');
    ensureHeaders_(sh, SUB_HEADERS);
    const n = sh.getLastRow() - 1;
    if (n < 1) throw fail_('not_found');
    const vals = sh.getRange(2, 1, n, SUB_HEADERS.length).getValues();
    let i = -1;
    for (let k = 0; k < vals.length; k++) if (vals[k][0] === id) { i = k; break; }
    if (i < 0) throw fail_('not_found');
    Object.keys(upd).forEach(function (key) {
      const c = SUB_HEADERS.indexOf(key);
      if (c >= 0) vals[i][c] = safe_(upd[key]);
    });
    sh.getRange(i + 2, 1, 1, SUB_HEADERS.length).setValues([vals[i]]);
  } finally { lock.releaseLock(); }
}
// ลบแถวในชีต แล้วย้ายไฟล์ (และโฟลเดอร์ย่อยแบบเก่าถ้ามี) ไปถังขยะ Drive กู้คืนได้ 30 วัน
function deleteSub_(id) {
  let rec;
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_('Submissions');
    ensureHeaders_(sh, SUB_HEADERS);
    const n = sh.getLastRow() - 1;
    if (n < 1) throw fail_('not_found');
    const vals = sh.getRange(2, 1, n, SUB_HEADERS.length).getValues();
    let i = -1;
    for (let k = 0; k < vals.length; k++) if (vals[k][0] === id) { i = k; break; }
    if (i < 0) throw fail_('not_found');
    rec = vals[i];
    sh.deleteRow(i + 2);
    // ลบการมอบหมายรีวิวของบทความนี้ด้วย (ไล่จากล่างขึ้นบน แถวจะได้ไม่เลื่อน)
    const rs = table_('Reviews', REVIEW_HEADERS);
    readTable_('Reviews', REVIEW_HEADERS).filter(function (x) { return x.paperId === id; }).reverse()
      .forEach(function (x) { rs.deleteRow(x._row); });
  } finally { lock.releaseLock(); }
  trashFile_(fileIdOf_(rec[SUB_HEADERS.indexOf('cameraFileUrl')]));
  const folderId = String(rec[SUB_HEADERS.indexOf('folderId')] || '');
  const fileId = fileIdOf_(rec[SUB_HEADERS.indexOf('fileUrl')]);
  try {
    if (folderId && folderId !== prop_('FOLDER_ID')) DriveApp.getFolderById(folderId).setTrashed(true);
    else if (fileId) DriveApp.getFileById(fileId).setTrashed(true);
  } catch (e) { /* ไฟล์ถูกลบไปก่อนแล้ว ก็ถือว่าเรียบร้อย */ }
}

function readSettings_() {
  const hit = cacheGet_('settings');
  if (hit) return hit;
  const sh = sheet_('Settings');
  const n = sh.getLastRow() - 1;
  const out = {};
  if (n > 0) sh.getRange(2, 1, n, 2).getDisplayValues().forEach(function (r) { out[r[0]] = r[1]; });
  cachePut_('settings', out, 300);
  return out;
}
// เขียนหลายค่าในครั้งเดียว แล้วล้างแคช
function writeSettings_(obj, by) {
  const sh = sheet_('Settings');
  const n = sh.getLastRow() - 1;
  const rows = n > 0 ? sh.getRange(2, 1, n, 4).getValues() : [];
  Object.keys(obj).forEach(function (k) {
    const rec = [k, obj[k], stamp_(new Date()), by];
    let i = -1;
    for (let j = 0; j < rows.length; j++) if (rows[j][0] === k) { i = j; break; }
    if (i >= 0) rows[i] = rec; else rows.push(rec);
  });
  if (rows.length) sh.getRange(2, 1, rows.length, 4).setNumberFormat('@').setValues(rows);
  cacheDel_('settings');
}

function adminSheet_() { // ใช้ตอนเขียน: ตรวจให้แน่ใจว่ามีหัวคอลัมน์ passHash
  const sh = sheet_('Admins');
  if (sh.getRange(1, 5).getValue() !== 'passHash') sh.getRange(1, 5).setValue('passHash').setFontWeight('bold');
  return sh;
}
function adminsFull_() { // รายชื่อแอดมิน (รวมแฮช) เก็บแคช 10 นาที ล้างทุกครั้งที่แก้
  const hit = cacheGet_('admins');
  if (hit) return hit;
  const sh = sheet_('Admins');
  const n = sh.getLastRow() - 1;
  const list = n < 1 ? [] : sh.getRange(2, 1, n, 5).getDisplayValues().map(function (r) {
    return { email: String(r[0]).toLowerCase(), role: r[1], addedBy: r[2], addedAt: r[3], passHash: r[4] };
  });
  cachePut_('admins', list, 600);
  return list;
}
function readAdmins_() {
  return adminsFull_().map(function (a) { return { email: a.email, role: a.role, addedBy: a.addedBy, addedAt: a.addedAt }; });
}
function findAdmin_(email) {
  const list = adminsFull_();
  const e = String(email).toLowerCase();
  for (let i = 0; i < list.length; i++) if (list[i].email === e) return list[i];
  return null;
}
function findAdminHash_(email) { const a = findAdmin_(email); return a ? a.passHash : ''; }
function adminRow_(email) {
  const sh = adminSheet_();
  const rows = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  for (let i = 0; i < rows.length; i++) if (String(rows[i][0]).toLowerCase() === String(email).toLowerCase()) return i + 2;
  return -1;
}
function setPassHash_(email, hash) {
  const row = adminRow_(email);
  if (row < 0) throw fail_('not_found');
  adminSheet_().getRange(row, 5).setNumberFormat('@').setValue(hash);
  cacheDel_('admins');
}
function addAdminRow_(email, role, by, hash) {
  adminSheet_().appendRow([email.toLowerCase(), role, by, stamp_(new Date()), hash || '']);
  cacheDel_('admins');
}
function removeAdminRow_(email) {
  const row = adminRow_(email);
  if (row > 0) adminSheet_().deleteRow(row);
  cacheDel_('admins');
}

/* ============ ดึงงานจาก Google Drive ============ */
function nextId_(sh) {
  const n = sh.getLastRow() - 1;
  let max = 0;
  if (n > 0) sh.getRange(2, 1, n, 1).getValues().forEach(function (r) {
    const m = /^P-(\d+)$/.exec(String(r[0]));
    if (m) max = Math.max(max, Number(m[1]));
  });
  return 'P-' + ('000' + (max + 1)).slice(-3);
}
function fileIdOf_(url) { const m = /\/d\/([^\/]+)/.exec(String(url)); return m ? m[1] : ''; }

// สแกนโฟลเดอร์ Drive: เพิ่มไฟล์ PDF ที่ยังไม่อยู่ในชีต และรายงานแถวที่ไฟล์หายไปจาก Drive
function syncDrive_(byEmail) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = sheet_('Submissions');
    const subs = readSubs_();
    const known = {};
    subs.forEach(function (x) { [x.fileUrl, x.cameraFileUrl].forEach(function (u) { const f = fileIdOf_(u); if (f) known[f] = true; }); });

    const found = {};
    const added = [];
    const parent = DriveApp.getFolderById(prop_('FOLDER_ID'));
    const add = function (file, folderName, folderId) {
      if (file.getMimeType() !== 'application/pdf') return;
      found[file.getId()] = true;
      if (known[file.getId()]) return;
      if (/^P-\d+ - CAMERA READY - /.test(file.getName())) return; // ฉบับสมบูรณ์ (รวมฉบับเก่าที่ถูกแทนที่) ไม่ใช่บทความใหม่
      known[file.getId()] = true;
      const id = nextId_(sh);
      const title = String(folderName || file.getName()).replace(/^P-\d+\s*-\s*/, '').replace(/\.pdf$/i, '');
      appendSub_(sh, {
        id: id, submittedAt: stamp_(file.getDateCreated()), title: clean_(title, 300), authors: '(ไม่ระบุ — เพิ่มจาก Drive)', email: '',
        affiliation: '', type: 'any', abstract: '', fileName: file.getName(), fileUrl: file.getUrl(), folderId: folderId || '',
        status: 'submitted', slotDate: '', slotTime: '', room: '', note: 'เพิ่มจากการซิงค์ Drive', updatedAt: stamp_(new Date()), updatedBy: 'sync:' + byEmail
      });
      added.push(id);
    };
    const folders = parent.getFolders();
    while (folders.hasNext()) {
      const f = folders.next();
      const files = f.getFiles();
      while (files.hasNext()) add(files.next(), f.getName(), f.getId());
    }
    const loose = parent.getFiles();
    while (loose.hasNext()) add(loose.next(), '', '');

    const missing = subs.filter(function (x) { return x.fileUrl && !found[fileIdOf_(x.fileUrl)]; }).map(function (x) { return x.id; });
    return { ok: true, added: added, missing: missing };
  } finally { lock.releaseLock(); }
}

/* ============ เทมเพลตบทความ (Word / LaTeX) ============ */
const TEMPLATE_TYPES = { word: ['docx', 'doc', 'dotx', 'dot'], latex: ['zip', 'tex'] };
const MIME_BY_EXT = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword',
  dotx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.template', dot: 'application/msword',
  zip: 'application/zip', tex: 'application/x-tex'
};

// อ่านรายการเทมเพลต (แคช 10 นาที ล้างเมื่อแก้) → { word: {name, fileId, updatedAt} | null, latex: ... }
function readTemplates_() {
  const hit = cacheGet_('templates');
  if (hit) return hit;
  const out = { word: null, latex: null };
  const sh = ss_().getSheetByName('Templates');
  const n = sh ? sh.getLastRow() - 1 : 0;
  if (n > 0) sh.getRange(2, 1, n, 5).getDisplayValues().forEach(function (r) {
    if (TEMPLATE_TYPES[r[0]]) out[r[0]] = { name: r[1], fileId: r[2], updatedAt: r[3] };
  });
  cachePut_('templates', out, 600);
  return out;
}
// ส่วนที่เปิดเผยต่อสาธารณะ (ไม่รวม fileId)
function templatesMeta_(t) {
  const out = {};
  Object.keys(TEMPLATE_TYPES).forEach(function (k) { out[k] = t[k] ? { name: t[k].name, updatedAt: t[k].updatedAt } : null; });
  return out;
}

function saveTemplate_(by, key, fileName, b64) {
  if (!TEMPLATE_TYPES[key]) throw fail_('bad_key');
  const m = /\.([A-Za-z0-9]+)$/.exec(fileName);
  const ext = m ? m[1].toLowerCase() : '';
  if (TEMPLATE_TYPES[key].indexOf(ext) < 0) throw fail_('bad_file_type');
  const bytes = Utilities.base64Decode(b64);
  if (!bytes.length) throw fail_('no_file');
  if (bytes.length > MAX_BYTES) throw fail_('file_too_large');

  const safeName = fileName.replace(/[\/\\:*?"<>|]/g, '_');
  const file = DriveApp.getFolderById(prop_('FOLDER_ID')).createFile(
    Utilities.newBlob(bytes, MIME_BY_EXT[ext] || 'application/octet-stream', 'TEMPLATE_' + key + '_' + safeName));

  let oldId = '';
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ensureSheet_(ss_(), 'Templates', ['key', 'fileName', 'fileId', 'updatedAt', 'updatedBy']);
    const n = sh.getLastRow() - 1;
    const rows = n > 0 ? sh.getRange(2, 1, n, 5).getValues() : [];
    let i = -1;
    for (let j = 0; j < rows.length; j++) if (rows[j][0] === key) { i = j; break; }
    const rec = [key, safeName, file.getId(), stamp_(new Date()), by];
    if (i >= 0) { oldId = String(rows[i][2]); rows[i] = rec; } else rows.push(rec);
    sh.getRange(2, 1, rows.length, 5).setNumberFormat('@').setValues(rows);
    cacheDel_('templates');
  } finally { lock.releaseLock(); }
  trashFile_(oldId);
  return templatesMeta_(readTemplates_());
}

function deleteTemplate_(key) {
  if (!TEMPLATE_TYPES[key]) throw fail_('bad_key');
  let oldId = '';
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ss_().getSheetByName('Templates');
    const n = sh ? sh.getLastRow() - 1 : 0;
    const rows = n > 0 ? sh.getRange(2, 1, n, 5).getValues() : [];
    for (let j = 0; j < rows.length; j++) {
      if (rows[j][0] === key) { oldId = String(rows[j][2]); sh.deleteRow(j + 2); break; }
    }
    cacheDel_('templates');
  } finally { lock.releaseLock(); }
  trashFile_(oldId);
  return templatesMeta_(readTemplates_());
}
function trashFile_(id) { if (!id) return; try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { /* ไม่มีแล้วก็ไม่เป็นไร */ } }

// ผู้ใช้ทั่วไปโหลดเทมเพลต: ส่งผ่านระบบ ไม่ต้องแชร์ไฟล์ใน Drive เป็นสาธารณะ
function templateDownload_(key) {
  const t = TEMPLATE_TYPES[key] ? readTemplates_()[key] : null;
  if (!t) return { ok: false, error: 'not_found' };
  try {
    return { ok: true, name: t.name, base64: Utilities.base64Encode(DriveApp.getFileById(t.fileId).getBlob().getBytes()) };
  } catch (e) { return { ok: false, error: 'not_found' }; }
}

/* ============ ผู้ส่งตรวจสถานะบทความเอง (รหัสบทความ + อีเมลที่ใช้ส่ง) ============ */
function statusLookup_(idRaw, emailRaw) {
  let sub;
  try { sub = authorSub_(idRaw, emailRaw); } catch (e) { return { ok: false, error: e.code || 'not_found' }; }
  // ส่งกลับเฉพาะข้อมูลที่ผู้ส่งควรเห็น (ไม่รวมอีเมล ผู้เขียน หรือหมายเหตุของแอดมิน)
  return { ok: true, id: sub.id, title: sub.title, status: sub.status, type: sub.type, submittedAt: sub.submittedAt,
    slotDate: sub.slotDate, slotTime: sub.slotTime, room: sub.room, updatedAt: sub.updatedAt,
    category: sub.category, code: sub.code, feedback: sub.feedback, decidedAt: sub.decidedAt,
    cameraFileName: sub.cameraFileName, cameraAt: sub.cameraAt, cameraOpen: cameraWindowOpen_() };
}

// หาบทความด้วยรหัส + อีเมลผู้ส่ง (ผิด 10 ครั้งต่อรหัสบทความ ล็อก 15 นาที กันเดา)
function authorSub_(idRaw, emailRaw) {
  const m = /^P-?(\d{1,6})$/i.exec(clean_(idRaw, 12));
  const email = clean_(emailRaw, 200).toLowerCase();
  if (!m || !email) throw fail_('not_found');
  const num = String(Number(m[1]));
  const id = 'P-' + (num.length < 3 ? ('000' + num).slice(-3) : num);
  const cache = CacheService.getScriptCache();
  const key = 'stf_' + id;
  const fails = Number(cache.get(key) || 0);
  if (fails >= 10) throw fail_('too_many_attempts');
  const sub = readSubs_().filter(function (x) { return x.id === id; })[0];
  if (!sub || String(sub.email).toLowerCase() !== email) {
    cache.put(key, String(fails + 1), 900);
    throw fail_('not_found'); // ไม่บอกว่าผิดที่รหัสหรืออีเมล
  }
  return sub;
}

/* ============ แก้เนื้อหาเว็บผ่านหน้าเว็บ (ข้อความ + รูปภาพ) ============
   เก็บเป็นคู่ key → ค่า ในชีต Content แล้วทุกหน้าเว็บนำไปทับข้อความ/รูปเดิมตอนโหลด
   คีย์ข้อความ  t|<ภาษา>|<ขอบเขต>|<แฮชข้อความเดิม>|<ลำดับที่>    คีย์รูป  i|<แฮชชื่อไฟล์รูปเดิม> (ค่า = fileId|mime) */
const TEXT_KEY_RE = /^t\|(th|en)\|[a-z0-9-]{1,24}\|[0-9a-f]{8}\|\d{1,3}$/;
const IMG_KEY_RE = /^i\|[0-9a-f]{8}$/;
const IMG_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg' };
const MAX_IMG_BYTES = 4 * 1024 * 1024;
const MAX_CONTENT_KEYS = 3000;

// → { ver, map } (แคช 10 นาที ล้างทุกครั้งที่แก้) ver เปลี่ยนทุกครั้งที่มีการแก้ ใช้ให้เบราว์เซอร์รู้ว่าแคชเก่า
function readContent_() {
  const hit = cacheGet_('content');
  if (hit) return hit;
  const out = { ver: '0', map: {} };
  const sh = ss_().getSheetByName('Content');
  const n = sh ? sh.getLastRow() - 1 : 0;
  if (n > 0) sh.getRange(2, 1, n, 2).getDisplayValues().forEach(function (r) {
    if (r[0] === '_ver') out.ver = r[1]; else out.map[r[0]] = r[1];
  });
  cachePut_('content', out, 600);
  return out;
}

// upd: { key: ค่าใหม่ | null (ลบ) } เขียนครั้งเดียวทั้งชุด · คืนรายการค่ารูปที่ถูกแทนที่/ลบ เพื่อย้ายไฟล์ไปถังขยะ
function writeContent_(upd, by) {
  const replaced = [];
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = ensureSheet_(ss_(), 'Content', ['key', 'value', 'updatedAt', 'updatedBy']);
    const n = sh.getLastRow() - 1;
    const rows = n > 0 ? sh.getRange(2, 1, n, 4).getValues() : [];
    const now = stamp_(new Date());
    const idx = {};
    rows.forEach(function (r, i) { idx[r[0]] = i; });
    Object.keys(upd).forEach(function (k) {
      const v = upd[k];
      if (k in idx) {
        const old = String(rows[idx[k]][1]);
        if (k.indexOf('i|') === 0 && old) replaced.push(old);
        if (v === null) rows[idx[k]] = null; else rows[idx[k]] = [k, v, now, by];
      } else if (v !== null) { idx[k] = rows.length; rows.push([k, v, now, by]); }
    });
    const keep = rows.filter(function (r) { return r && r[0] !== '_ver'; });
    if (keep.length > MAX_CONTENT_KEYS) throw fail_('too_many_edits');
    const prev = '_ver' in idx && rows[idx._ver] ? Number(rows[idx._ver][1]) || 0 : 0;
    keep.push(['_ver', String(Math.max(Date.now(), prev + 1)), now, by]); // เพิ่มขึ้นเสมอ
    // ช่องเป็นรูปแบบ "ข้อความล้วน" ค่าที่ขึ้นต้นด้วย = + - @ จึงไม่ถูกตีเป็นสูตร
    sh.getRange(2, 1, Math.max(sh.getMaxRows() - 1, 1), 4).clearContent();
    sh.getRange(2, 1, keep.length, 4).setNumberFormat('@').setValues(keep);
    cacheDel_('content');
  } finally { lock.releaseLock(); }
  return replaced;
}

// บันทึกการแก้ข้อความ (null = คืนค่าเดิม) · คีย์รูปลบได้ (คืนรูปเดิม) แต่ตั้งค่าได้ทาง uploadMedia เท่านั้น
function saveContent_(by, texts) {
  const upd = {};
  Object.keys(texts).forEach(function (k) {
    const v = texts[k];
    if (TEXT_KEY_RE.test(k)) {
      if (v === null) upd[k] = null;
      else { const t = clean_(v, 3000); if (!t) throw fail_('empty_text'); upd[k] = t; }
    } else if (IMG_KEY_RE.test(k) && v === null) upd[k] = null;
    else throw fail_('bad_key');
  });
  if (!Object.keys(upd).length) return { ok: true, content: readContent_() };
  writeContent_(upd, by).forEach(function (old) { trashFile_(old.split('|')[0]); });
  return { ok: true, content: readContent_() };
}

function saveMedia_(by, r) {
  const key = clean_(r.key, 12);
  if (!IMG_KEY_RE.test(key)) throw fail_('bad_key');
  const mime = String(r.mime || '');
  const ext = IMG_MIME[mime];
  if (!ext) throw fail_('bad_file_type');
  const bytes = Utilities.base64Decode(String(r.base64 || ''));
  if (!bytes.length) throw fail_('no_file');
  if (bytes.length > MAX_IMG_BYTES) throw fail_('file_too_large');
  const file = DriveApp.getFolderById(prop_('FOLDER_ID')).createFile(
    Utilities.newBlob(bytes, mime, 'SITEIMG_' + key.slice(2) + '_' + Date.now() + '.' + ext));
  const upd = {}; upd[key] = file.getId() + '|' + mime;
  writeContent_(upd, by).forEach(function (old) { trashFile_(old.split('|')[0]); });
  return { ok: true, content: readContent_() };
}

// ผู้เข้าชมโหลดรูปที่แอดมินอัปโหลด: ส่งเฉพาะไฟล์ที่อยู่ในรายการเนื้อหาเท่านั้น (ไม่เปิดไฟล์อื่นใน Drive)
function mediaDownload_(id) {
  const map = readContent_().map;
  let mime = '';
  Object.keys(map).forEach(function (k) {
    if (k.indexOf('i|') !== 0) return;
    const p = String(map[k]).split('|');
    if (p[0] === id) mime = p[1];
  });
  if (!mime) return { ok: false, error: 'not_found' };
  try {
    return { ok: true, mime: mime, base64: Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()) };
  } catch (e) { return { ok: false, error: 'not_found' }; }
}

/* ============ ระบบพิจารณาบทความ ============
   รับเข้า → สแกนเร็ว (แอดมิน) → ส่งต่อผู้รีวิว → ผู้รีวิวส่งผล + ความเห็น + ลงชื่อ → แอดมินตัดสิน → ส่งผลกลับผู้ส่ง
   → ผู้ส่งอัปโหลดฉบับสมบูรณ์ (PDF/Word) → รันรหัสตามหมวด → Export รายงานจัดตารางเวลา */
const REVIEWER_HEADERS = ['email', 'name', 'affiliation', 'expertise', 'status', 'passHash', 'registeredAt', 'approvedBy'];
const REVIEW_HEADERS = ['reviewId', 'paperId', 'reviewerEmail', 'reviewerName', 'assignedAt', 'assignedBy', 'dueDate',
  'status', 'recommendation', 'comment', 'signature', 'submittedAt',
  'adminNote']; // ความเห็นถึงแอดมินเท่านั้น ไม่ส่งให้ผู้เขียน (เพิ่มต่อท้าย ข้อมูลเก่าไม่เลื่อนคอลัมน์)
const RECS = ['accept', 'minor', 'major', 'reject'];
// คำไทยชุดเดียวกับหน้าเว็บ (review-store.js) · คำอังกฤษในวงเล็บห้ามเปลี่ยน หน้าเว็บใช้อ่านผลของผู้รีวิว
const REC_TH = { accept: 'ตอบรับโดยไม่ต้องแก้ไข (Accept)', minor: 'ตอบรับโดยแก้ไขเล็กน้อย (Minor revision)', major: 'แก้ไขมากแล้วส่งพิจารณาใหม่ (Major revision)', reject: 'ไม่ตอบรับ (Reject)' };
const DECISIONS = { accepted: 'ตอบรับ (Accepted)', revision: 'แก้ไขมากแล้วส่งพิจารณาใหม่ (Major revisions, then resubmit)', rejected: 'ไม่ตอบรับ (Not accepted)' };
// ผลที่แจ้งผู้ส่ง: ถ้ารับและแนบความเห็นผู้รีวิว ใช้คำตามผู้รีวิวที่เข้มกว่า
function resultText_(decision, recs) {
  if (decision === 'accepted' && recs.indexOf('minor') >= 0) return 'ตอบรับโดยแก้ไขเล็กน้อย (Accepted with minor revisions)';
  if (decision === 'accepted' && recs.indexOf('accept') >= 0) return 'ตอบรับโดยไม่ต้องแก้ไข (Accepted without changes)';
  return DECISIONS[decision];
}
const CAMERA_EXT = ['pdf', 'docx', 'doc'];
const DEFAULT_CATEGORIES = 'SEC|ความมั่นคงปลอดภัย|Security\nINFRA|โครงสร้างพื้นฐาน|Infrastructure\n' +
  'AI|การเรียนรู้ของเครื่องและปัญญาประดิษฐ์|ML / AI';

function optProp_(k) { try { return prop_(k); } catch (e) { return ''; } }
function mail_(to, subject, body) {
  if (!to) return false;
  try { MailApp.sendEmail(to, '[CPE Seminar] ' + subject, body); return true; } catch (e) { return false; }
}
function siteLine_(path) { const u = optProp_('SITE_URL'); return u ? '\n' + u.replace(/\/$/, '') + path + '\n' : ''; }
function getSub_(id) { return readSubs_().filter(function (x) { return x.id === id; })[0] || null; }
function validEmail_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }

// ชนิดไฟล์จากไบต์แรก (ไบต์ใน Apps Script มีเครื่องหมาย จึง & 0xff)
function fileKind_(b) {
  const u = function (i) { return b[i] & 0xff; };
  if (u(0) === 0x25 && u(1) === 0x50 && u(2) === 0x44 && u(3) === 0x46) return 'pdf'; // %PDF
  if (u(0) === 0x50 && u(1) === 0x4B && u(2) === 0x03 && u(3) === 0x04) return 'zip'; // .docx
  if (u(0) === 0xD0 && u(1) === 0xCF && u(2) === 0x11 && u(3) === 0xE0) return 'ole'; // .doc
  return '';
}
// สแกนเร็ว: ประมาณจำนวนหน้าจากโครงสร้าง PDF (ว่าง = นับไม่ได้)
function estimatePages_(bytes) {
  try {
    const s = Utilities.newBlob(bytes).getDataAsString('ISO-8859-1');
    let max = 0, m;
    const re = /\/Type\s*\/Pages\b[^>]{0,400}?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]{0,400}?\/Type\s*\/Pages\b/g;
    while ((m = re.exec(s))) max = Math.max(max, Number(m[1] || m[2]));
    if (!max) { const p = s.match(/\/Type\s*\/Page(?![a-zA-Z])/g); max = p ? p.length : 0; }
    return max ? String(max) : '';
  } catch (e) { return ''; }
}

/* ---- หมวดหมู่ (แก้ได้ในหน้าแอดมิน เก็บใน Settings: บรรทัดละ CODE|ชื่อไทย|English) ---- */
function parseCategories_(text) {
  const out = [], seen = {};
  String(text || '').split(/\r?\n/).forEach(function (line) {
    if (!line.trim()) return;
    const p = line.split('|').map(function (x) { return x.trim(); });
    const code = String(p[0] || '').toUpperCase();
    if (!/^[A-Z][A-Z0-9]{0,7}$/.test(code) || !p[1]) throw fail_('bad_category_line');
    if (seen[code]) throw fail_('duplicate_category');
    seen[code] = true;
    out.push({ code: code, th: p[1].substring(0, 100), en: (p[2] || p[1]).substring(0, 100) });
  });
  return out;
}
function readCategories_() {
  const t = readSettings_().categories;
  try { return parseCategories_(t || DEFAULT_CATEGORIES); } catch (e) { return parseCategories_(DEFAULT_CATEGORIES); }
}
function setCategories_(by, text) {
  const list = parseCategories_(text);
  if (!list.length) throw fail_('bad_category_line');
  if (list.length > 30) throw fail_('too_many_categories');
  writeSettings_({ categories: list.map(function (c) { return c.code + '|' + c.th + '|' + c.en; }).join('\n') }, by);
  return { ok: true, categories: readCategories_() };
}

/* ---- ตารางทั่วไป (Reviewers, Reviews) ช่องเป็นข้อความล้วน ค่าที่ขึ้นต้นด้วย = จึงไม่ถูกตีเป็นสูตร ---- */
function table_(name, headers) { const sh = ensureSheet_(ss_(), name, headers); ensureHeaders_(sh, headers); return sh; }
function readTable_(name, headers) {
  const sh = table_(name, headers);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, headers.length).getDisplayValues().map(function (r, i) {
    const o = { _row: i + 2 };
    headers.forEach(function (h, j) { o[h] = r[j]; });
    return o;
  });
}
function writeObj_(sh, headers, row, obj) {
  sh.getRange(row, 1, 1, headers.length).setNumberFormat('@')
    .setValues([headers.map(function (h) { return String(obj[h] == null ? '' : obj[h]); })]);
}
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function strip_(o) { const c = Object.assign({}, o); delete c._row; delete c.passHash; return c; }

/* ---- ผู้รีวิว ---- */
function reviewersFull_() {
  const hit = cacheGet_('reviewers');
  if (hit) return hit;
  const list = readTable_('Reviewers', REVIEWER_HEADERS).map(function (o) { o.email = String(o.email).toLowerCase(); return o; });
  cachePut_('reviewers', list, 600);
  return list;
}
function findReviewer_(email) {
  const e = String(email).toLowerCase();
  return reviewersFull_().filter(function (x) { return x.email === e; })[0] || null;
}
function reviewersPublic_() { return reviewersFull_().map(strip_); }
function updateReviewer_(email, upd) {
  withLock_(function () {
    const rec = readTable_('Reviewers', REVIEWER_HEADERS).filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
    if (!rec) throw fail_('not_found');
    writeObj_(table_('Reviewers', REVIEWER_HEADERS), REVIEWER_HEADERS, rec._row, Object.assign(rec, upd));
    cacheDel_('reviewers');
  });
}

// สมัครเป็นผู้รีวิว (สาธารณะ) → สถานะ "pending" รอแอดมินอนุมัติ
function reviewerRegister_(r) {
  if (r.hp) return { ok: true };
  // สมัครด้วยบัญชี Google: ใช้อีเมลจาก Google (ยืนยันแล้ว) ไม่ต้องตั้งรหัสผ่าน
  const g = r.credential ? googleEmail_(r.credential) : null;
  const name = clean_(r.name, 150) || (g ? g.name : ''), email = g ? g.email : clean_(r.email, 200).toLowerCase();
  const affiliation = clean_(r.affiliation, 300);
  const pw = String(r.password || '');
  if (!name || !validEmail_(email)) throw fail_('invalid_fields');
  if (!g && pw.length < MIN_PASSWORD) throw fail_('weak_password');
  const codes = readCategories_().map(function (c) { return c.code; });
  const expertise = (Array.isArray(r.expertise) ? r.expertise : []).map(function (x) { return clean_(x, 10).toUpperCase(); })
    .filter(function (x, i, a) { return codes.indexOf(x) >= 0 && a.indexOf(x) === i; }).join(',');
  const cache = CacheService.getScriptCache();
  if (cache.get('rreg_' + email)) throw fail_('duplicate');
  cache.put('rreg_' + email, '1', 60);

  withLock_(function () {
    const all = readTable_('Reviewers', REVIEWER_HEADERS);
    if (all.some(function (x) { return String(x.email).toLowerCase() === email; })) throw fail_('already_registered');
    const sh = table_('Reviewers', REVIEWER_HEADERS);
    writeObj_(sh, REVIEWER_HEADERS, sh.getLastRow() + 1, { email: email, name: name, affiliation: affiliation, expertise: expertise,
      status: 'pending', passHash: g ? '' : hashPass_(pw), registeredAt: stamp_(new Date()), approvedBy: '' });
    cacheDel_('reviewers');
  });
  mail_(readAdmins_().map(function (a) { return a.email; }).join(','), 'มีผู้สมัครเป็นผู้รีวิวใหม่: ' + name,
    name + ' (' + email + ')\nสังกัด: ' + (affiliation || '-') + '\nหมวดที่เชี่ยวชาญ: ' + (expertise || '-') +
    '\n\nอนุมัติได้ที่หน้าแอดมิน แท็บ "ผู้รีวิว"');
  return { ok: true };
}

function setReviewerStatus_(by, email, status) {
  if (['approved', 'disabled', 'pending'].indexOf(status) < 0) throw fail_('bad_status');
  const before = findReviewer_(email);
  if (!before) throw fail_('not_found');
  updateReviewer_(email, { status: status, approvedBy: status === 'approved' ? by : before.approvedBy });
  let emailSent = false;
  if (status === 'approved' && before.status !== 'approved') {
    emailSent = mail_(email, 'บัญชีผู้รีวิวของคุณได้รับการอนุมัติแล้ว / Reviewer account approved',
      'เรียน ' + before.name + '\n\nบัญชีผู้รีวิวของคุณได้รับการอนุมัติแล้ว เข้าสู่ระบบได้ที่หน้า "สำหรับผู้รีวิว" ของเว็บไซต์' + siteLine_('/review/') +
      '\nYour reviewer account has been approved. Please sign in on the Reviewer page of the website.');
  }
  return { ok: true, reviewers: reviewersPublic_(), emailSent: emailSent };
}
function removeReviewer_(email) {
  withLock_(function () {
    const rec = readTable_('Reviewers', REVIEWER_HEADERS).filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
    if (!rec) throw fail_('not_found');
    table_('Reviewers', REVIEWER_HEADERS).deleteRow(rec._row);
    cacheDel_('reviewers');
  });
  return { ok: true, reviewers: reviewersPublic_() }; // ประวัติรีวิวเดิมยังเก็บไว้ในแท็บ Reviews
}

/* ---- การมอบหมาย / ผลรีวิว ---- */
function readReviews_() { return readTable_('Reviews', REVIEW_HEADERS).map(strip_); }

function screenSubmission_(by, id, pass, note, notify) {
  const sub = getSub_(id);
  if (!sub) throw fail_('not_found');
  const now = stamp_(new Date());
  let emailSent = false;
  if (pass) {
    updateSub_(id, { screen: 'pass', screenNote: note, updatedAt: now, updatedBy: by });
  } else {
    const feedback = note || 'บทความไม่ผ่านการตรวจสอบเบื้องต้น (รูปแบบหรือเนื้อหาไม่ตรงตามเงื่อนไขของงาน)';
    updateSub_(id, { screen: 'fail', screenNote: note, status: 'rejected', feedback: feedback, decidedAt: now, updatedAt: now, updatedBy: by });
    if (notify) emailSent = mailDecision_(sub, 'rejected', feedback, []);
  }
  return { ok: true, item: getSub_(id), emailSent: emailSent };
}

// มอบหมายผู้รีวิว (คนเดิมที่มอบหมายไว้แล้ว = อัปเดตกำหนดส่ง) แล้วส่งอีเมลเชิญคนใหม่
function assignReviewers_(by, id, emails, dueDate) {
  if (dueDate && !/^\d{4}-\d\d-\d\d$/.test(dueDate)) throw fail_('bad_date');
  const due = dueDate || readSettings_().review_deadline || '';
  const sub = getSub_(id);
  if (!sub) throw fail_('not_found');
  if (sub.status === 'withdrawn') throw fail_('bad_status');
  const list = emails.map(function (e) { return clean_(e, 200).toLowerCase(); })
    .filter(function (e, i, a) { return e && a.indexOf(e) === i; });
  if (!list.length) throw fail_('no_reviewers');
  const people = list.map(function (e) {
    const rv = findReviewer_(e);
    if (!rv || rv.status !== 'approved') throw fail_('reviewer_not_approved');
    return rv;
  });
  const now = stamp_(new Date());
  const added = withLock_(function () {
    const sh = table_('Reviews', REVIEW_HEADERS);
    const all = readTable_('Reviews', REVIEW_HEADERS);
    const out = [];
    let next = sh.getLastRow() + 1;
    people.forEach(function (rv) {
      const cur = all.filter(function (x) { return x.paperId === id && x.reviewerEmail === rv.email && x.status !== 'declined'; })[0];
      if (cur) { if (due && cur.dueDate !== due) { cur.dueDate = due; writeObj_(sh, REVIEW_HEADERS, cur._row, cur); } return; }
      const rec = { reviewId: 'R-' + Utilities.getUuid().replace(/-/g, '').substring(0, 8), paperId: id, reviewerEmail: rv.email,
        reviewerName: rv.name, assignedAt: now, assignedBy: by, dueDate: due, status: 'assigned', recommendation: '', comment: '', signature: '', submittedAt: '' };
      writeObj_(sh, REVIEW_HEADERS, next++, rec);
      out.push(rv);
    });
    return out;
  });
  if (sub.status === 'submitted') updateSub_(id, { status: 'under_review', screen: sub.screen || 'pass', updatedAt: now, updatedBy: by });
  const cat = catName_(sub.category);
  added.forEach(function (rv) {
    mail_(rv.email, 'ขอเชิญพิจารณาบทความ ' + id + ' / Review invitation',
      'เรียน ' + rv.name + '\n\nขอเชิญพิจารณาบทความ\nรหัส: ' + id + '\nชื่อเรื่อง: ' + sub.title + '\nหมวด: ' + cat +
      '\nกำหนดส่งผล: ' + (due || 'ไม่กำหนด') + '\n\nเข้าสู่ระบบที่หน้า "สำหรับผู้รีวิว" ของเว็บไซต์เพื่อดาวน์โหลดบทความและส่งผล' + siteLine_('/review/'));
  });
  return { ok: true, added: added.length, reviews: readReviews_(), item: getSub_(id) };
}
function catName_(code) {
  const c = readCategories_().filter(function (x) { return x.code === code; })[0];
  return c ? c.th + ' (' + c.code + ')' : (code || '-');
}

function removeAssignment_(reviewId) {
  withLock_(function () {
    const rec = readTable_('Reviews', REVIEW_HEADERS).filter(function (x) { return x.reviewId === reviewId; })[0];
    if (!rec) throw fail_('not_found');
    table_('Reviews', REVIEW_HEADERS).deleteRow(rec._row);
  });
  return { ok: true, reviews: readReviews_() };
}
function remindReviewer_(reviewId) {
  const rec = readReviews_().filter(function (x) { return x.reviewId === reviewId; })[0];
  if (!rec) throw fail_('not_found');
  if (rec.status !== 'assigned') throw fail_('already_done');
  const sub = getSub_(rec.paperId) || { title: '' };
  const sent = mail_(rec.reviewerEmail, 'เตือนส่งผลการพิจารณาบทความ ' + rec.paperId + ' / Review reminder',
    'เรียน ' + rec.reviewerName + '\n\nขอเตือนการส่งผลพิจารณาบทความ ' + rec.paperId + ' "' + sub.title + '"\nกำหนดส่ง: ' +
    (rec.dueDate || 'ไม่กำหนด') + '\n\nส่งผลได้ที่หน้า "สำหรับผู้รีวิว" ของเว็บไซต์' + siteLine_('/review/'));
  return { ok: true, emailSent: sent };
}

// แอดมินตัดสินผล แล้วส่งผล (และความเห็นผู้รีวิวถ้าเลือก) กลับไปหาผู้ส่ง
function decide_(by, id, decision, message, includeReviews, showNames) {
  if (!DECISIONS[decision]) throw fail_('bad_status');
  const sub = getSub_(id);
  if (!sub) throw fail_('not_found');
  let feedback = message;
  const recs = []; // ผลของผู้รีวิวที่แนบไปกับผลนี้
  if (includeReviews) {
    readReviews_().filter(function (x) { return x.paperId === id && x.status === 'done'; }).forEach(function (x, i) {
      recs.push(x.recommendation);
      feedback += (feedback ? '\n\n' : '') + '— ความเห็นผู้รีวิวคนที่ ' + (i + 1) + (showNames ? ' (' + x.signature + ')' : '') +
        '\nข้อเสนอแนะ: ' + (REC_TH[x.recommendation] || x.recommendation) + '\n' + x.comment;
    });
  }
  const now = stamp_(new Date());
  updateSub_(id, { status: decision, feedback: feedback, decidedAt: now, updatedAt: now, updatedBy: by });
  return { ok: true, item: getSub_(id), emailSent: mailDecision_(sub, decision, feedback, recs) };
}
function mailDecision_(sub, decision, feedback, recs) {
  const result = resultText_(decision, recs);
  let extra = '';
  if (decision === 'accepted') {
    const d = readSettings_().camera_ready_date;
    extra = '\n\nขั้นต่อไป: ส่งบทความฉบับสมบูรณ์ (PDF หรือ Word)' + (d ? ' ภายในวันที่ ' + d : '') +
      ' ที่หน้า "ส่งฉบับสมบูรณ์" ของเว็บไซต์ โดยใช้รหัสบทความและอีเมลนี้\n' +
      'Next step: upload the camera-ready version (PDF or Word) on the Camera-Ready page with this Paper ID and email.' + siteLine_('/camera-ready/');
  } else if (decision === 'revision') {
    extra = '\n\nกรุณาแก้ไขตามความเห็นข้างต้น แล้วส่งบทความฉบับแก้ไขเข้าระบบอีกครั้ง\nPlease revise your paper according to the comments and submit it again.';
  }
  return mail_(sub.email, 'ผลการพิจารณาบทความ ' + sub.id + ': ' + result,
    'บทความ: ' + sub.title + '\nรหัส: ' + sub.id + '\nผลการพิจารณา: ' + result +
    (feedback ? '\n\n' + feedback : '') + extra + '\n\nดูผลได้ตลอดที่หน้าการส่งบทความ ลิงก์ "ตรวจสอบสถานะบทความ"' + siteLine_('/paper-results/#author'));
}

// รันรหัสบทความตามหมวด เช่น AI-01 (เฉพาะที่รับแล้ว/ส่งฉบับสมบูรณ์แล้ว) · renumber = รันใหม่ทั้งหมด
function generateCodes_(by, renumber) {
  const assigned = withLock_(function () {
    const sh = sheet_('Submissions');
    ensureHeaders_(sh, SUB_HEADERS);
    const n = sh.getLastRow() - 1;
    if (n < 1) return 0;
    const vals = sh.getRange(2, 1, n, SUB_HEADERS.length).getValues();
    const C = function (h) { return SUB_HEADERS.indexOf(h); };
    const ok = function (r) { return r[C('status')] === 'accepted' || r[C('status')] === 'camera_ready'; };
    const used = {};
    vals.forEach(function (r) {
      if (renumber && ok(r)) { r[C('code')] = ''; return; }
      const m = /^([A-Z0-9]+)-(\d+)$/.exec(String(r[C('code')]));
      if (m) used[m[1]] = Math.max(used[m[1]] || 0, Number(m[2]));
    });
    const order = vals.map(function (r, i) { return i; }).filter(function (i) { return ok(vals[i]) && !vals[i][C('code')]; })
      .sort(function (a, b) { return String(vals[a][0]).localeCompare(String(vals[b][0]), 'en', { numeric: true }); });
    order.forEach(function (i) {
      const prefix = String(vals[i][C('category')] || 'GEN').toUpperCase();
      used[prefix] = (used[prefix] || 0) + 1;
      vals[i][C('code')] = prefix + '-' + (used[prefix] < 10 ? '0' : '') + used[prefix];
    });
    sh.getRange(2, C('code') + 1, n, 1).setNumberFormat('@').setValues(vals.map(function (r) { return [r[C('code')]]; }));
    return order.length;
  });
  return { ok: true, assigned: assigned, items: readSubs_() };
}

/* ---- ฉบับสมบูรณ์ (Camera-ready) ผู้ส่งอัปโหลดเองด้วยรหัสบทความ + อีเมล รับ PDF / Word ---- */
function cameraWindowOpen_() {
  const d = readSettings_().camera_ready_date;
  if (!d) return true;
  try { return Date.now() <= toDate_(d + 'T23:59').getTime() + 59999; } catch (e) { return true; }
}
function cameraReady_(r) {
  const sub = authorSub_(r.id, r.email);
  if (sub.status !== 'accepted' && sub.status !== 'camera_ready') throw fail_('not_accepted');
  if (!cameraWindowOpen_()) throw fail_('closed');
  const m = /\.([A-Za-z0-9]+)$/.exec(clean_(r.fileName, 200));
  const ext = m ? m[1].toLowerCase() : '';
  if (CAMERA_EXT.indexOf(ext) < 0) throw fail_('bad_file_type');
  const bytes = Utilities.base64Decode(String(r.fileBase64 || ''));
  if (!bytes.length) throw fail_('no_file');
  if (bytes.length > MAX_BYTES) throw fail_('file_too_large');
  const kind = fileKind_(bytes);
  if ((ext === 'pdf' && kind !== 'pdf') || (ext === 'docx' && kind !== 'zip') || (ext === 'doc' && kind !== 'ole')) throw fail_('bad_file_type');

  const safeTitle = sub.title.substring(0, 60).replace(/[\/\\:*?"<>|]/g, ' ');
  const name = sub.id + ' - CAMERA READY - ' + safeTitle + '.' + ext;
  const file = DriveApp.getFolderById(prop_('FOLDER_ID')).createFile(
    Utilities.newBlob(bytes, ext === 'pdf' ? 'application/pdf' : MIME_BY_EXT[ext], name));
  const at = stamp_(new Date());
  updateSub_(sub.id, { cameraFileName: name, cameraFileUrl: 'https://drive.google.com/file/d/' + file.getId() + '/view', cameraAt: at,
    status: 'camera_ready', updatedAt: at, updatedBy: 'author' });
  trashFile_(fileIdOf_(sub.cameraFileUrl)); // ส่งซ้ำ = แทนไฟล์เดิม
  const emailSent = mail_(sub.email, 'ได้รับบทความฉบับสมบูรณ์แล้ว ' + sub.id + ' / Camera-ready received',
    'ได้รับบทความฉบับสมบูรณ์ "' + sub.title + '" แล้ว\nไฟล์: ' + name + '\nเมื่อ: ' + at.replace('T', ' ') +
    '\n\nWe received the camera-ready version of your paper.');
  return { ok: true, id: sub.id, cameraFileName: name, cameraAt: at, emailSent: emailSent };
}

/* ---- ฝั่งผู้รีวิว (ล็อกอินแยกจากแอดมิน) ---- */
function handleReviewer_(r) {
  if (r.action === 'rvLogin') return reviewerLogin_(r);
  if (r.action === 'rvGoogleLogin') {
    const g = googleEmail_(r.credential);
    const rv = findReviewer_(g.email);
    if (!rv) throw fail_('not_registered');
    if (rv.status === 'pending') throw fail_('pending_approval');
    if (rv.status !== 'approved') throw fail_('account_disabled');
    return Object.assign({ ok: true, token: newSession_('rsess_', rv.email) }, reviewerData_(rv));
  }
  const email = r.token ? getSession_('rsess_' + r.token) : null;
  if (!email) throw fail_('unauthorized');
  const me = findReviewer_(email);
  if (!me || me.status !== 'approved') throw fail_('unauthorized'); // ถูกระงับ/ลบแล้ว มีผลทันที

  switch (r.action) {
    case 'rvInit': return Object.assign({ ok: true }, reviewerData_(me));
    case 'rvDownload': {
      const a = readReviews_().filter(function (x) { return x.paperId === String(r.paperId) && x.reviewerEmail === me.email && x.status !== 'declined'; })[0];
      const sub = a && getSub_(a.paperId);
      const fid = sub && fileIdOf_(sub.fileUrl);
      if (!fid) throw fail_('not_found');
      return { ok: true, name: sub.id + '.pdf', base64: Utilities.base64Encode(DriveApp.getFileById(fid).getBlob().getBytes()) };
    }
    case 'rvSubmit': return reviewerSubmit_(me, r, false);
    case 'rvDecline': return reviewerSubmit_(me, r, true);
    case 'rvChangePassword':
      // สมัครด้วย Google ยังไม่มีรหัสผ่าน: ตั้งได้เลยโดยไม่ต้องใส่รหัสเดิม
      if (me.passHash && !checkPass_(String(r.oldPassword || ''), me.passHash)) throw fail_('invalid_login');
      if (String(r.newPassword || '').length < MIN_PASSWORD) throw fail_('weak_password');
      updateReviewer_(me.email, { passHash: hashPass_(String(r.newPassword)) });
      return { ok: true };
    case 'rvLogout':
      if (r.token) dropSession_('rsess_' + r.token);
      return { ok: true };
  }
  throw fail_('unknown_action');
}

function reviewerLogin_(r) {
  const email = clean_(r.email, 200).toLowerCase();
  const cache = CacheService.getScriptCache();
  const failKey = 'rfail_' + email;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) throw fail_('too_many_attempts');
  const rv = findReviewer_(email);
  if (!rv || !checkPass_(String(r.password || ''), rv.passHash)) { cache.put(failKey, String(fails + 1), 900); throw fail_('invalid_login'); }
  cache.remove(failKey);
  if (rv.status === 'pending') throw fail_('pending_approval');
  if (rv.status !== 'approved') throw fail_('account_disabled');
  return Object.assign({ ok: true, token: newSession_('rsess_', email) }, reviewerData_(rv));
}

// งานของผู้รีวิว: ไม่ส่งชื่อผู้เขียน / อีเมล / สังกัด (blind review)
function reviewerData_(me) {
  const subs = {};
  readSubs_().forEach(function (s) { subs[s.id] = s; });
  const items = readReviews_().filter(function (x) { return x.reviewerEmail === me.email && subs[x.paperId]; }).map(function (x) {
    const s = subs[x.paperId];
    return { reviewId: x.reviewId, paperId: x.paperId, dueDate: x.dueDate, assignedAt: x.assignedAt, status: x.status,
      recommendation: x.recommendation, comment: x.comment, signature: x.signature, submittedAt: x.submittedAt, adminNote: x.adminNote,
      title: s.title, abstract: s.abstract, category: s.category, type: s.type, pages: s.pages, locked: s.status !== 'under_review' };
  });
  return { email: me.email, name: me.name, affiliation: me.affiliation, expertise: me.expertise, categories: readCategories_(), items: items };
}

// ส่งผลรีวิว (แก้ได้จนกว่าแอดมินตัดสิน) หรือปฏิเสธงาน
function reviewerSubmit_(me, r, decline) {
  const reviewId = String(r.reviewId || '');
  const rec = decline ? '' : String(r.recommendation || '');
  const comment = clean_(r.comment, 8000), signature = decline ? me.name : clean_(r.signature, 150);
  if (!decline && RECS.indexOf(rec) < 0) throw fail_('bad_recommendation');
  if (!comment) throw fail_('empty_comment');
  if (!signature) throw fail_('no_signature');
  withLock_(function () {
    const a = readTable_('Reviews', REVIEW_HEADERS).filter(function (x) { return x.reviewId === reviewId && x.reviewerEmail === me.email; })[0];
    if (!a) throw fail_('not_found');
    const sub = getSub_(a.paperId);
    if (!sub || sub.status !== 'under_review') throw fail_('locked');
    if (decline && a.status !== 'assigned') throw fail_('already_done');
    Object.assign(a, { status: decline ? 'declined' : 'done', recommendation: rec, comment: comment, signature: signature,
      adminNote: decline ? '' : clean_(r.adminNote, 4000), reviewerName: me.name, submittedAt: stamp_(new Date()) });
    writeObj_(table_('Reviews', REVIEW_HEADERS), REVIEW_HEADERS, a._row, a);
  });
  return Object.assign({ ok: true }, reviewerData_(me));
}

/* ============ ลงทะเบียนเข้าร่วมงาน (สาธารณะ) เก็บในแท็บ Registrations ============ */
const REG_HEADERS = ['regId', 'name', 'email', 'org', 'type', 'paperCode', 'note', 'registeredAt'];
function register_(r) {
  if (r.hp) return { ok: true, id: 'REG-000' }; // กันบอท: ช่องซ่อนต้องว่าง
  const name = clean_(r.name, 150), email = clean_(r.email, 200).toLowerCase(), org = clean_(r.org, 300), type = clean_(r.type, 100);
  if (!name || !org || !type || !validEmail_(email)) throw fail_('invalid_fields');
  const cache = CacheService.getScriptCache();
  if (cache.get('reg_' + email)) throw fail_('duplicate');
  const id = withLock_(function () {
    const all = readTable_('Registrations', REG_HEADERS);
    if (all.some(function (x) { return String(x.email).toLowerCase() === email; })) throw fail_('already_registered');
    const max = all.reduce(function (m, x) { return Math.max(m, Number(String(x.regId).replace(/\D/g, '')) || 0); }, 0);
    const regId = 'REG-' + ('000' + (max + 1)).slice(-Math.max(3, String(max + 1).length));
    const sh = table_('Registrations', REG_HEADERS);
    writeObj_(sh, REG_HEADERS, sh.getLastRow() + 1, { regId: regId, name: name, email: email, org: org, type: type,
      paperCode: clean_(r.paper, 20).toUpperCase(), note: clean_(r.note, 1000), registeredAt: stamp_(new Date()) });
    return regId;
  });
  cache.put('reg_' + email, '1', 60);
  const emailSent = mail_(email, 'ลงทะเบียนเข้าร่วมงานแล้ว / Registration received (' + id + ')',
    'เรียน ' + name + '\n\nได้รับการลงทะเบียนเข้าร่วมงานของคุณแล้ว\nเลขที่ลงทะเบียน: ' + id + '\nประเภท: ' + type +
    '\n\nWe received your registration. Your registration number is ' + id + '.');
  return { ok: true, id: id, emailSent: emailSent };
}

/* ============ ตรวจการตั้งค่า: รันฟังก์ชันนี้จากตัวแก้ไข แล้วดู Execution log ============ */
function diagnose() {
  const props = PropertiesService.getScriptProperties();
  ['FOLDER_ID', 'SHEET_ID'].forEach(function (k) {
    const id = props.getProperty(k);
    if (!id) { Logger.log(k + ': ยังไม่ได้ตั้งค่า'); return; }
    try {
      const f = DriveApp.getFileById(id);
      Logger.log(k + ' = ' + id + '\n   ชี้ไปที่: "' + f.getName() + '"  ประเภท: ' + f.getMimeType());
    } catch (e) {
      Logger.log(k + ' = ' + id + '\n   ไม่ใช่ไฟล์ (อาจเป็นโฟลเดอร์ ซึ่งถูกต้องสำหรับ FOLDER_ID) หรือไม่มีสิทธิ์เข้าถึง');
      try { Logger.log('   โฟลเดอร์: "' + DriveApp.getFolderById(id).getName() + '"'); } catch (e2) { Logger.log('   ไม่พบโฟลเดอร์นี้: ' + e2); }
    }
  });
  Logger.log('ที่ถูกต้อง: FOLDER_ID ต้องเป็น "โฟลเดอร์" (ไม่ใช่ไฟล์) และ SHEET_ID ต้องเป็นประเภท application/vnd.google-apps.spreadsheet');
}
