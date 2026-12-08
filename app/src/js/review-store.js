/**
 * Mock data store for the paper review system (NEW-02..NEW-08).
 * Saves to localStorage until the backend API exists. Every review page loads this first.
 * shortcut: localStorage only, one browser = one "server"; swap these functions for fetch() calls when the API is ready.
 *
 * Paper shape:
 *   { id, title, abstract, category, authors: [{name, email, affiliation}], contactEmail,
 *     file: {name, size, type}, cameraReady: {name, size, type, at} | null,
 *     status, scanNote, reviewer,
 *     review: {summary, scores: {<CRITERIA key>: 1-5}, strengths, weaknesses, suggestions, questions,
 *              decision, adminNote, signedBy, at} | null,
 *     resultSent: {at, showReviewer} | null, createdAt, history: [{at, status, note}] }
 */
(function () {
  const KEY = "icc-review-v2"; // v2: review form uses CRITERIA scores instead of one comment

  // Status flow: submitted → (returned | assigned) → reviewed → result_sent → camera_ready
  const STATUS = {
    submitted:    { th: "รับเข้าแล้ว", en: "Submitted" },
    returned:     { th: "ตีกลับ", en: "Returned" },
    assigned:     { th: "รอรีวิว", en: "Awaiting review" },
    reviewed:     { th: "รีวิวแล้ว", en: "Reviewed" },
    result_sent:  { th: "ส่งผลแล้ว", en: "Result sent" },
    camera_ready: { th: "ส่งฉบับสมบูรณ์แล้ว", en: "Camera-ready received" }
  };
  // Decisions, wording from the team's sample review form (NEW-05)
  const DECISION = {
    accept: { th: "ตอบรับโดยไม่ต้องแก้ไข", en: "Accept without changes" },
    minor:  { th: "ตอบรับโดยแก้ไขเล็กน้อย", en: "Accept with minor revisions" },
    major:  { th: "แก้ไขมากแล้วส่งพิจารณาใหม่", en: "Major revisions, then resubmit" },
    reject: { th: "ไม่ตอบรับ", en: "Reject" }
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
  // Reviewer scoring criteria, 1-5 each. r = rubric text for scores 1..5 (from the team's sample review form).
  const CRITERIA = {
    relevance: { th: "ความสอดคล้องกับ Scope", en: "Relevance",
      q: { th: "บทความอยู่ในขอบเขตของงานไหม", en: "Is the paper within the conference scope?" },
      r: { th: ["ไม่เกี่ยวกับ Scope", "เกี่ยวกับ Scope เพียงเล็กน้อย", "เกี่ยวบางส่วน", "อยู่ใน Scope แต่ยังเชื่อมกับธีมของงานไม่ชัด หรือมีบางส่วนอยู่นอกขอบเขต", "ตรงกับ Scope ชัดเจน"],
           en: ["Not related to the scope", "Only slightly related to the scope", "Partly related", "Within the scope, but weakly tied to the conference theme or partly outside it", "Clearly within the scope"] } },
    soundness: { th: "ความถูกต้องทางเทคนิค", en: "Technical Soundness",
      q: { th: "วิธีการสมเหตุสมผลและถูกต้องไหม", en: "Is the method reasonable and correct?" },
      r: { th: ["มีข้อผิดพลาดร้ายแรง", "มีข้อผิดพลาดหรือช่องโหว่หลายจุดที่กระทบผลลัพธ์ แต่ยังแก้ไขได้", "ใช้ได้ แต่มีจุดที่ยังไม่อธิบายหรือยังน่าสงสัย", "ถูกต้องโดยรวม ขาดรายละเอียดเล็กน้อย", "ถูกต้อง อธิบายครบ ทำซ้ำได้"],
           en: ["Serious errors", "Several errors or gaps that affect the results, but fixable", "Workable, but some parts are unexplained or doubtful", "Correct overall, minor details missing", "Correct, fully explained, reproducible"] } },
    evaluation: { th: "การทดลองและการประเมินผล", en: "Evaluation",
      q: { th: "ผลการทดลองรองรับข้อสรุปไหม", en: "Do the results support the conclusions?" },
      r: { th: ["ไม่มีการทดลอง หรือผลไม่สัมพันธ์กับข้อสรุป", "มีเพียงการสาธิตว่าระบบใช้งานได้ ไม่มีตัวเลขวัดผล", "มีการทดลอง แต่ข้อมูลน้อย หรือไม่มี baseline", "มีการทดลองและ baseline แต่ยังไม่ครบ", "ทดลองครบ มีตัวเปรียบเทียบ ตัวชี้วัดเหมาะสม"],
           en: ["No experiments, or results do not match the conclusions", "Only a demo that the system works, no measured results", "Some experiments, but little data or no baseline", "Experiments and baseline, but not complete", "Complete experiments with baselines and suitable metrics"] } },
    related: { th: "งานวิจัยที่เกี่ยวข้อง", en: "Related Work",
      q: { th: "รู้จักงานเดิมและวางตำแหน่งงานตัวเองได้ไหม", en: "Does the paper know prior work and position itself?" },
      r: { th: ["แทบไม่มีการอ้างอิง", "อ้างอิงน้อยกว่าที่กำหนด (ต่ำกว่า 3 เรื่อง) หรือแหล่งอ้างอิงไม่น่าเชื่อถือหรือไม่เกี่ยวข้อง", "อ้างอิงพอ แต่ไล่รายชื่อโดยไม่เปรียบเทียบ", "อ้างอิงพอและมีการเปรียบเทียบบ้าง แต่ยังไม่ชี้ชัดว่างานตัวเองต่างจากงานเดิมอย่างไร", "ครอบคลุม และอธิบายได้ชัดว่าต่างจากงานเดิมอย่างไร"],
           en: ["Almost no references", "Fewer references than required (under 3), or unreliable or unrelated sources", "Enough references, but listed without comparison", "Enough references with some comparison, but unclear how the work differs", "Thorough, and clearly explains how it differs from prior work"] } },
    clarity: { th: "ความชัดเจนในการนำเสนอ", en: "Clarity / Presentation",
      q: { th: "อ่านเข้าใจไหม ทำตาม template ไหม", en: "Is it easy to read, and does it follow the template?" },
      r: { th: ["อ่านไม่รู้เรื่อง ผิดรูปแบบ", "อ่านยาก ต้องอ่านซ้ำหลายรอบ และผิด template หลายจุด", "เข้าใจได้ แต่ต้องปรับภาษา รูป หรือโครงสร้าง", "อ่านง่าย เหลือปัญหาเล็กน้อย เช่น คำผิด หรือรูปเล็กจนอ่านยาก", "เขียนดี รูปและตารางชัด ถูก template"],
           en: ["Hard to follow, wrong format", "Hard to read, needs several passes, many template errors", "Understandable, but language, figures or structure need work", "Easy to read, small issues left such as typos or tiny figures", "Well written, clear figures and tables, follows the template"] } },
    significance: { th: "ความสำคัญ / ประโยชน์", en: "Significance",
      q: { th: "ผลงานมีคุณค่าต่อใครบ้าง", en: "Who benefits from this work?" },
      r: { th: ["แทบไม่มีผลต่อใคร", "ประโยชน์ไม่ชัด บทความไม่ได้บอกว่าใครจะได้ประโยชน์", "มีประโยชน์ในวงแคบ", "มีประโยชน์ชัดต่อกลุ่มเป้าหมาย แต่ยังต่อยอดได้จำกัด", "มีประโยชน์ชัด ต่อยอดได้"],
           en: ["Little value to anyone", "Unclear benefit, the paper does not say who benefits", "Useful to a small group", "Clearly useful to its target group, but limited room to build on", "Clearly useful and can be built on"] } }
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

  const sampleReview = (decision, score) => ({
    decision, summary: "สรุปบทความตัวอย่าง (mock data)", scores: Object.fromEntries(Object.keys(CRITERIA).map((k) => [k, score])),
    strengths: "หัวข้อตรงกับงาน\nอธิบายวิธีการชัด", weaknesses: "ยังไม่มีตัวเปรียบเทียบ", suggestions: "", questions: "", adminNote: ""
  });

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
        { reviewer: "r2", review: { ...sampleReview("minor", 3), weaknesses: "ควรเพิ่มผลการทดสอบประสิทธิภาพ", signedBy: "ผู้รีวิว ข (ตัวอย่าง)", at: day(1) } }),
      p("SEC-001", "ตรวจจับการโจมตี brute-force จาก log", "security", "นักศึกษา ตัวอย่าง 4", "result_sent",
        { reviewer: "r3", review: { ...sampleReview("accept", 4), signedBy: "ผู้รีวิว ค (ตัวอย่าง)", at: day(2) }, resultSent: { at: day(1), showReviewer: false } })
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
    STATUS, DECISION, CATEGORY, CRITERIA, REVIEWERS,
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
    /** Review as [label, html] rows. adminNote only when forAdmin: it is never shown to authors. */
    reviewRows(r, forAdmin) {
      const U = (th, en) => (api.lang === "en" ? en : th), e = api.esc;
      const scores = r.scores ? `<ul class="r-scores">${Object.keys(CRITERIA).map((k) =>
        `<li><span>${e(api.label(CRITERIA, k))}</span> <b>${e(r.scores[k] ?? "-")}/5</b></li>`).join("")}</ul>` : "-";
      const rows = [
        [U("ผลการพิจารณา", "Decision"), e(api.label(DECISION, r.decision))],
        [U("สรุปบทความ", "Summary"), e(r.summary || "-")],
        [U("คะแนนรายเกณฑ์", "Scores"), scores],
        [U("จุดแข็ง", "Strengths"), e(r.strengths || "-")],
        [U("จุดอ่อน", "Weaknesses"), e(r.weaknesses || "-")],
        [U("ข้อเสนอแนะ", "Suggestions"), e(r.suggestions || "-")],
        [U("คำถามถึงผู้เขียน", "Questions to authors"), e(r.questions || "-")]
      ];
      if (forAdmin) rows.push([U("ความเห็นถึง Admin", "Note to admin"), e(r.adminNote || "-")]);
      return rows;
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
