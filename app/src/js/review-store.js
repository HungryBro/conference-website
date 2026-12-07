/**
 * Mock data store for the paper review system (NEW-02..NEW-08).
 * Saves to localStorage until the backend API exists. Every review page loads this first.
 * shortcut: localStorage only, one browser = one "server"; swap these functions for fetch() calls when the API is ready.
 *
 * Paper shape:
 *   { id, title, abstract, category, authors: [{name, email, affiliation}], contactEmail,
 *     file: {name, size, type}, cameraReady: {name, size, type, at} | null,
 *     status, scanNote, reviewer, review: {decision, comment, signedBy, at} | null,
 *     resultSent: {at, showReviewer} | null, createdAt, history: [{at, status, note}] }
 */
(function () {
  const KEY = "icc-review-v1";

  // Status flow: submitted → (returned | assigned) → reviewed → result_sent → camera_ready
  const STATUS = {
    submitted:    { th: "รับเข้าแล้ว", en: "Submitted" },
    returned:     { th: "ตีกลับ", en: "Returned" },
    assigned:     { th: "รอรีวิว", en: "Awaiting review" },
    reviewed:     { th: "รีวิวแล้ว", en: "Reviewed" },
    result_sent:  { th: "ส่งผลแล้ว", en: "Result sent" },
    camera_ready: { th: "ส่งฉบับสมบูรณ์แล้ว", en: "Camera-ready received" }
  };
  // Proposed decisions, waiting for team confirmation (NEW-05)
  const DECISION = {
    accept: { th: "รับ (Accept)", en: "Accept" },
    minor:  { th: "แก้ไขเล็กน้อย (Minor Revision)", en: "Minor Revision" },
    major:  { th: "แก้ไขมาก (Major Revision)", en: "Major Revision" },
    reject: { th: "ปฏิเสธ (Reject)", en: "Reject" }
  };
  // Same 6 tracks as conference-data.js topics
  const CATEGORY = {
    system:   { th: "ระบบ", en: "System" },
    ai:       { th: "ปัญญาประดิษฐ์", en: "Artificial Intelligence (AI)" },
    database: { th: "ฐานข้อมูล", en: "Database" },
    ml:       { th: "การเรียนรู้ของเครื่อง", en: "Machine Learning (ML)" },
    iot:      { th: "อินเทอร์เน็ตของสรรพสิ่ง", en: "Internet of Things (IoT)" },
    security: { th: "ความมั่นคงปลอดภัย", en: "Security" }
  };
  const REVIEWERS = [
    { id: "r1", name: "ผู้รีวิว ก (ตัวอย่าง)", email: "reviewer.a@example.com" },
    { id: "r2", name: "ผู้รีวิว ข (ตัวอย่าง)", email: "reviewer.b@example.com" },
    { id: "r3", name: "ผู้รีวิว ค (ตัวอย่าง)", email: "reviewer.c@example.com" }
  ];
  // Code prefix per track. Example codes only: unique numbering is a backend job (NEW-08).
  const PREFIX = { system: "SYS", ai: "AI", database: "DB", ml: "ML", iot: "IOT", security: "SEC" };

  const now = () => new Date().toISOString();
  const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const pdf = (name) => ({ name, size: 412000, type: "application/pdf" });

  function seed() {
    const p = (id, title, category, author, status, extra = {}) => ({
      id, title, category, abstract: "บทคัดย่อตัวอย่างสำหรับทดสอบระบบ (mock data)",
      authors: [{ name: author, email: "author@example.com", affiliation: "CDTI" }], contactEmail: "author@example.com",
      file: pdf(id + ".pdf"), cameraReady: null, status, scanNote: "", reviewer: null, review: null, resultSent: null,
      createdAt: day(5), history: [{ at: day(5), status: "submitted", note: "" }], ...extra
    });
    return [
      p("AI-001", "ระบบจำแนกภาพใบพืชด้วย CNN", "ai", "นักศึกษา ตัวอย่าง 1", "submitted"),
      p("IOT-001", "ระบบเฝ้าระวังอุณหภูมิห้องเซิร์ฟเวอร์ด้วย ESP32", "iot", "นักศึกษา ตัวอย่าง 2", "assigned", { reviewer: "r1" }),
      p("DB-001", "ออกแบบฐานข้อมูลระบบยืมคืนอุปกรณ์", "database", "นักศึกษา ตัวอย่าง 3", "reviewed",
        { reviewer: "r2", review: { decision: "minor", comment: "ควรเพิ่มผลการทดสอบประสิทธิภาพ", signedBy: "ผู้รีวิว ข (ตัวอย่าง)", at: day(1) } }),
      p("SEC-001", "ตรวจจับการโจมตี brute-force จาก log", "security", "นักศึกษา ตัวอย่าง 4", "result_sent",
        { reviewer: "r3", review: { decision: "accept", comment: "งานชัดเจน", signedBy: "ผู้รีวิว ค (ตัวอย่าง)", at: day(2) }, resultSent: { at: day(1), showReviewer: false } })
    ];
  }

  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d)) return d; } catch (e) { /* bad JSON → reseed */ }
    const d = seed(); localStorage.setItem(KEY, JSON.stringify(d)); return d;
  }
  const save = (d) => localStorage.setItem(KEY, JSON.stringify(d));

  function nextId(category) {
    const pre = PREFIX[category] || "P";
    const n = load().filter((x) => x.id.startsWith(pre + "-")).length + 1;
    return `${pre}-${String(n).padStart(3, "0")}`;
  }

  const api = {
    STATUS, DECISION, CATEGORY, REVIEWERS,
    lang: document.documentElement.lang === "en" ? "en" : "th",
    label(map, key) { return map[key] ? map[key][api.lang] : key; },
    list() { return load(); },
    get(id) { return load().find((x) => x.id === id) || null; },
    add(paper) {
      const d = load();
      const rec = { cameraReady: null, scanNote: "", reviewer: null, review: null, resultSent: null, ...paper,
        id: nextId(paper.category), status: "submitted", createdAt: now(), history: [{ at: now(), status: "submitted", note: "" }] };
      d.push(rec); save(d); return rec;
    },
    // patch fields; pass status to also log it in history
    update(id, patch, note = "") {
      const d = load(); const i = d.findIndex((x) => x.id === id);
      if (i < 0) throw new Error("ไม่พบบทความ " + id);
      d[i] = { ...d[i], ...patch };
      if (patch.status) d[i].history.push({ at: now(), status: patch.status, note });
      save(d); return d[i];
    },
    reset() { localStorage.removeItem(KEY); return load(); },
    /** Check a File before upload. Returns "" when OK, else a message. Backend must check again. */
    checkFile(file, exts, maxMB) {
      if (!file) return api.lang === "en" ? "Please choose a file." : "กรุณาเลือกไฟล์";
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!exts.includes(ext)) return (api.lang === "en" ? "Allowed file types: " : "รับเฉพาะไฟล์ ") + exts.map((e) => "." + e).join(" ");
      if (file.size > maxMB * 1048576) return (api.lang === "en" ? `File must be ${maxMB} MB or smaller.` : `ไฟล์ต้องไม่เกิน ${maxMB} MB`);
      return "";
    },
    fileMeta(file) { return { name: file.name, size: file.size, type: file.type }; },
    esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
    date(iso) { return iso ? new Date(iso).toLocaleString(api.lang === "en" ? "en-GB" : "th-TH", { dateStyle: "medium", timeStyle: "short" }) : "-"; }
  };
  window.ReviewStore = api;
})();
