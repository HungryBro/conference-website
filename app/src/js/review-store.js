/**
 * Data layer for the paper review pages. Every review page loads this first.
 * Talks to the Google Apps Script backend (backend/Code.gs) set in js/config.js; js/live.js loads the public config.
 *
 * The backend stores one row per paper plus one row per reviewer assignment. toPaper() joins them into:
 *   { id, code, title, abstract, category, authors: [{name, email, affiliation}], contactEmail, fileName, pages,
 *     status (STATUS key), outcome (OUTCOME key or ""), scanNote, createdAt, decidedAt, cameraFileName,
 *     reviewers: [{email, name, status, dueDate}], reviews: [{...parseComment(), decision, signedBy, at, adminNote}] }
 */
(function () {
  const cfg = window.CPE_CONFIG || {};
  const lang = document.documentElement.lang === "en" ? "en" : "th";
  const U = (th, en) => (lang === "en" ? en : th);
  const $ = (id) => document.getElementById(id);

  // Status flow: submitted → (returned | assigned) → reviewed → result_sent → camera_ready
  const STATUS = {
    submitted:    { th: "รับเข้าแล้ว", en: "Submitted" },
    returned:     { th: "ตีกลับ", en: "Returned" },
    assigned:     { th: "รอรีวิว", en: "Awaiting review" },
    reviewed:     { th: "รีวิวแล้ว", en: "Reviewed" },
    result_sent:  { th: "ส่งผลแล้ว", en: "Result sent" },
    camera_ready: { th: "ส่งฉบับสมบูรณ์แล้ว", en: "Camera-ready received" },
    withdrawn:    { th: "ถอนบทความ", en: "Withdrawn" }
  };
  // Decisions, wording from the team's sample review form (NEW-05)
  const DECISION = {
    accept: { th: "ตอบรับโดยไม่ต้องแก้ไข", en: "Accept without changes" },
    minor:  { th: "ตอบรับโดยแก้ไขเล็กน้อย", en: "Accept with minor revisions" },
    major:  { th: "แก้ไขมากแล้วส่งพิจารณาใหม่", en: "Major revisions, then resubmit" },
    reject: { th: "ไม่ตอบรับ", en: "Reject" }
  };
  // Final result set by the organizers (backend status values). DECISION above is what a reviewer recommends.
  const OUTCOME = {
    accepted: { th: "ตอบรับ", en: "Accepted" },
    revision: DECISION.major,
    rejected: DECISION.reject
  };
  const OUTCOME_OF = { accept: "accepted", minor: "accepted", major: "revision", reject: "rejected" };
  // { CODE: {th, en} } from the backend: admins can edit the list, so it is filled when the config arrives
  const CATEGORY = {};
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

  /* ---------- requests ---------- */
  const ERR = {
    network: ["เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่", "Cannot reach the system. Please try again."],
    unauthorized: ["หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่", "Your session has ended. Please sign in again."],
    invalid_login: ["อีเมลหรือรหัสผ่านไม่ถูกต้อง", "Wrong email or password."],
    too_many_attempts: ["ลองผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่", "Too many attempts. Please wait 15 minutes."],
    not_admin: ["บัญชี Google นี้ยังไม่ได้เป็นแอดมิน", "This Google account is not an organizer account."],
    not_registered: ["บัญชี Google นี้ยังไม่ได้สมัครเป็นผู้รีวิว กรุณาสมัครก่อน", "This Google account is not registered as a reviewer. Please sign up first."],
    google_invalid: ["ยืนยันตัวตนกับ Google ไม่สำเร็จ กรุณาลองใหม่", "Google sign-in failed. Please try again."],
    pending_approval: ["บัญชีของคุณยังรอผู้จัดงานอนุมัติ", "Your account is still waiting for approval."],
    account_disabled: ["บัญชีของคุณถูกระงับ กรุณาติดต่อผู้จัดงาน", "Your account is disabled. Please contact the organizers."],
    already_registered: ["อีเมลนี้ลงทะเบียนไว้แล้ว", "This email is already registered."],
    weak_password: ["รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร", "The password needs at least 8 characters."],
    invalid_fields: ["กรอกข้อมูลไม่ครบหรืออีเมลไม่ถูกต้อง", "Please complete all fields with a valid email."],
    closed: ["ปิดรับแล้ว", "This is closed."],
    duplicate: ["เพิ่งส่งไปแล้ว กรุณารอสักครู่", "Just sent. Please wait a moment."],
    bad_category: ["กรุณาเลือกหมวดหมู่", "Please choose a category."],
    no_file: ["กรุณาเลือกไฟล์", "Please choose a file."],
    not_pdf: ["ไฟล์นี้ไม่ใช่ PDF จริง", "This file is not a real PDF."],
    bad_file_type: ["ชนิดไฟล์ไม่ถูกต้อง หรือเนื้อไฟล์ไม่ตรงกับนามสกุล", "Wrong file type, or the content does not match the extension."],
    file_too_large: ["ไฟล์ใหญ่เกิน 10 MB", "The file is larger than 10 MB."],
    not_accepted: ["บทความนี้ยังส่งฉบับสมบูรณ์ไม่ได้ ต้องได้รับผลว่ารับบทความก่อน", "This paper cannot upload a final version yet. It must be accepted first."],
    not_found: ["ไม่พบรายการ", "Not found."],
    locked: ["บทความนี้ตัดสินผลแล้ว แก้ไขผลรีวิวไม่ได้", "This paper has been decided. The review can no longer be changed."],
    already_done: ["ส่งผลไปแล้ว", "Already sent."],
    reviewer_not_approved: ["ผู้รีวิวคนนี้ยังไม่ได้รับอนุมัติ", "This reviewer is not approved yet."]
  };
  const fail = (code) => Object.assign(new Error((ERR[code] || [`เกิดข้อผิดพลาด กรุณาลองใหม่ (${code})`, `Something went wrong. Please try again. (${code})`])[lang === "en" ? 1 : 0]), { code });

  const ROLES = {
    admin: { key: "cpe_admin_token", init: "init", login: "login", google: "googleLogin", logout: "logout" },
    reviewer: { key: "cpe_reviewer_token", init: "rvInit", login: "rvLogin", google: "rvGoogleLogin", logout: "rvLogout" }
  };
  const token = (role) => sessionStorage.getItem(ROLES[role].key) || "";
  const onExpired = {}; // role → function, set by gate()

  async function send(url, options) {
    if (!cfg.API_URL) throw fail("network");
    let r;
    try { r = await (await fetch(url, options)).json(); } catch (e) { throw fail("network"); }
    if (!r.ok) throw fail(r.error || "server_error");
    return r;
  }
  /** POST one action. role adds that role's session token. text/plain avoids a CORS preflight, which Apps Script cannot answer. */
  async function post(action, data, role) {
    const body = JSON.stringify({ ...data, action, ...(role ? { token: token(role) } : {}) });
    try {
      return await send(cfg.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body });
    } catch (e) {
      if (role && e.code === "unauthorized" && onExpired[role]) onExpired[role](e.message);
      throw e;
    }
  }

  /* ---------- review text ---------- */
  // The backend has one comment field per review, so the form is stored as text under "■" headings.
  // It stays readable in the Google Sheet and in result emails, and parseComment() turns it back into fields.
  const SECTIONS = [
    ["summary", "สรุปบทความ", "Summary"], ["scores", "คะแนนรายเกณฑ์", "Scores"], ["strengths", "จุดแข็ง", "Strengths"],
    ["weaknesses", "จุดอ่อน", "Weaknesses"], ["suggestions", "ข้อเสนอแนะ", "Suggestions"], ["questions", "คำถามถึงผู้เขียน", "Questions to authors"]
  ];
  function formatComment(v) {
    const text = (k) => (k === "scores"
      ? Object.keys(CRITERIA).map((c) => `- ${CRITERIA[c].th} / ${CRITERIA[c].en}: ${v.scores[c]}/5`).join("\n")
      : String(v[k] || "").replace(/\r\n?/g, "\n").replace(/^■/gm, "▪").trim());
    return SECTIONS.map(([k, th, en]) => [`■ ${th} / ${en}`, text(k)]).filter((x) => x[1]).map((x) => x.join("\n")).join("\n\n");
  }
  function parseComment(comment) {
    const parts = String(comment || "").split(/^■ /m), out = {};
    if (parts[0].trim() || parts.length < 2) return { text: String(comment || "") }; // written elsewhere: show as is
    for (const part of parts.slice(1)) {
      const [head, ...rest] = part.split("\n");
      const sec = SECTIONS.find(([, th, en]) => head.trim() === `${th} / ${en}`);
      if (sec) out[sec[0]] = rest.join("\n").trim();
    }
    if (out.scores) out.scores = Object.fromEntries(Object.keys(CRITERIA).map((c) => {
      const line = out.scores.split("\n").find((l) => l.startsWith(`- ${CRITERIA[c].th} / `));
      return [c, line ? Number((/: ([1-5])\/5$/.exec(line) || [])[1]) || 0 : 0];
    }));
    return out;
  }

  /* ---------- organizer data ---------- */
  // Authors are stored as "name <email>; name <email>" with affiliations in the same order.
  const plain = (s) => String(s || "").replace(/[;<>]/g, " ").replace(/\s+/g, " ").trim();
  function parseAuthors(s) {
    const people = String(s.authors || "").split("; ").map((x) => /^(.*?) <([^<>]+)>$/.exec(x));
    if (!people.length || people.some((m) => !m)) return [{ name: s.authors, email: "", affiliation: s.affiliation }];
    const orgs = String(s.affiliation || "").split("; ");
    return people.map((m, i) => ({ name: m[1], email: m[2], affiliation: orgs.length === people.length ? orgs[i] : s.affiliation }));
  }

  let data = { items: [], reviews: [], reviewers: [] };
  function toPaper(s) {
    const mine = data.reviews.filter((r) => r.paperId === s.id && r.status !== "declined");
    const done = mine.filter((r) => r.status === "done");
    const status = s.status === "under_review" ? (mine.length && done.length === mine.length ? "reviewed" : "assigned")
      : s.status === "rejected" && s.screen === "fail" ? "returned"
      : OUTCOME[s.status] ? "result_sent" : s.status;
    return {
      id: s.id, code: s.code, title: s.title, abstract: s.abstract, category: s.category, authors: parseAuthors(s), contactEmail: s.email,
      fileName: s.fileName, pages: s.pages, status, outcome: status === "returned" ? "" : OUTCOME[s.status] ? s.status : status === "camera_ready" ? "accepted" : "",
      scanNote: s.screen === "fail" ? s.screenNote || s.feedback : "", createdAt: s.submittedAt, decidedAt: s.decidedAt, cameraFileName: s.cameraFileName,
      reviewers: mine.map((r) => ({ email: r.reviewerEmail, name: r.reviewerName, status: r.status, dueDate: r.dueDate })),
      reviews: done.map((r) => ({ ...parseComment(r.comment), decision: r.recommendation, signedBy: r.signature, at: r.submittedAt, adminNote: r.adminNote }))
    };
  }
  function merge(r) {
    for (const k of ["items", "reviews", "reviewers"]) if (r[k]) data[k] = r[k];
    if (r.item) data.items = data.items.map((x) => (x.id === r.item.id ? r.item : x));
    return r;
  }
  const organizer = {
    list: () => data.items.map(toPaper),
    get: (id) => organizer.list().find((p) => p.id === id) || null,
    refresh: () => post("init", {}, "admin").then(merge),
    returnPaper: (id, note) => post("screenSubmission", { id, result: "fail", note, notify: true }, "admin").then(merge),
    sendResult: (id, decision, showNames) => post("decide", { id, decision, message: "", includeReviews: true, showNames }, "admin").then(merge),
    download: (id, which = "") => post("downloadFile", { id, which }, "admin").then(saveFile)
  };

  /* ---------- files ---------- */
  const readFile = (file) => new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(fail("no_file"));
    r.readAsDataURL(file);
  });
  function saveFile(r) {
    const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: r.mime || "application/pdf" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: r.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  /** Disable a button and show busy text while a request runs. Rejects like the promise it wraps. */
  async function busy(btn, text, work) {
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = text;
    try { return await work(); } finally { btn.disabled = false; btn.textContent = label; }
  }

  /* ---------- sign in ---------- */
  /** Wire the login box made by gate() in build.js. onData(reply) runs after every sign-in or page reload. */
  function gate(role, onData) {
    const R = ROLES[role], box = $("rs-gate"), app = $("rs-app"), bar = $("rs-session"), msg = $("rs-msg"), form = $("rs-login");
    const say = (text, isError) => { msg.textContent = text || ""; msg.classList.toggle("error", !!isError); };
    const show = (signedIn) => { box.hidden = signedIn; app.hidden = bar.hidden = !signedIn; };
    const enter = (r) => {
      if (r.token) sessionStorage.setItem(R.key, r.token);
      if (role === "admin") merge(r);
      $("rs-who").textContent = r.name ? `${r.name} · ${r.email}` : r.email;
      say(""); show(true); onData(r);
    };
    const leave = (text, isError) => { sessionStorage.removeItem(R.key); show(false); say(text, isError); };
    const login = async (action, body) => {
      say(U("กำลังเข้าสู่ระบบ…", "Signing in…"));
      try { enter(await post(action, body)); } catch (e) { say(e.message, true); }
    };
    onExpired[role] = (text) => leave(text, true);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = form.elements, btn = form.querySelector("button");
      btn.disabled = true;
      await login(R.login, { email: f.email.value.trim(), password: f.password.value });
      f.password.value = ""; btn.disabled = false;
    });
    $("rs-logout").addEventListener("click", () => { post(R.logout, {}, role).catch(() => {}); leave(""); });
    if (window.CPE_GSI) window.CPE_GSI($("rs-google"), (credential) => login(R.google, { credential }));

    if (!token(role)) return show(false);
    say(U("กำลังโหลดข้อมูล…", "Loading…"));
    post(R.init, {}, role).then(enter).catch((e) => { if (e.code !== "unauthorized") { show(false); say(e.message, true); } });
  }

  const api = {
    STATUS, DECISION, OUTCOME, OUTCOME_OF, CATEGORY, CRITERIA, lang, U, post, gate, organizer, busy, readFile, saveFile, plain, formatComment, parseComment,
    /** Resolves with the public config (dates, open/closed, categories) after CATEGORY is filled. */
    ready: (window.CPE_LIVE || Promise.reject(fail("network"))).then((c) => {
      for (const x of c.categories || []) CATEGORY[x.code] = { th: x.th, en: x.en };
      return c;
    }, () => { throw fail("network"); }),
    /** Author lookup by paper code + contact email. */
    status: (id, email) => send(`${cfg.API_URL}?action=status&id=${encodeURIComponent(id)}&email=${encodeURIComponent(email)}`),
    /** Wording of a final result. Uses the reviewers' wording when it fits the result, the stricter one if they differ:
        accepted + [accept, minor] → "ตอบรับโดยแก้ไขเล็กน้อย". An organizer who overrules the reviewers gets the plain result. */
    result(outcome, recommendations) {
      const fit = Object.keys(DECISION).filter((k) => OUTCOME_OF[k] === outcome && recommendations.includes(k));
      return fit.length ? api.label(DECISION, fit.pop()) : api.label(OUTCOME, outcome);
    },
    label(map, key) { return map[key] ? map[key][lang] : key || "-"; },
    /** Review as [label, html] rows. adminNote only when forAdmin: it is never shown to authors. */
    reviewRows(r, forAdmin) {
      const e = api.esc;
      const rows = [[U("ผลการพิจารณา", "Decision"), e(api.label(DECISION, r.decision))]];
      if (r.text != null) rows.push([U("ความเห็น", "Comments"), e(r.text || "-")]);
      else for (const [k, th, en] of SECTIONS) rows.push([U(th, en), k !== "scores" ? e(r[k] || "-") : r.scores
        ? `<ul class="r-scores">${Object.keys(CRITERIA).map((c) => `<li><span>${e(api.label(CRITERIA, c))}</span> <b>${e(r.scores[c] || "-")}/5</b></li>`).join("")}</ul>` : "-"]);
      if (forAdmin && r.adminNote) rows.push([U("ความเห็นถึง Admin", "Note to admin"), e(r.adminNote)]);
      return rows;
    },
    /** Check a File before upload. Returns "" when OK, else a message. The backend checks again. */
    checkFile(file, exts, maxMB) {
      if (!file) return U("กรุณาเลือกไฟล์", "Please choose a file.");
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      if (!exts.includes(ext)) return U("รับเฉพาะไฟล์ ", "Allowed file types: ") + exts.map((e) => "." + e).join(" ");
      if (file.size > maxMB * 1048576) return U(`ไฟล์ต้องไม่เกิน ${maxMB} MB`, `File must be ${maxMB} MB or smaller.`);
      return "";
    },
    esc(s) { return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); },
    /** Backend times are Thai time without a zone: 2026-12-19T09:30[:00], or a plain date. */
    date(v) {
      const s = String(v || ""), day = /^\d{4}-\d\d-\d\d$/.test(s);
      if (!s) return "-";
      const t = /^(\d{4}-\d\d-\d\d)[T ](\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(s); // Sheets returns "2026-11-17 9:05:00"; every stamp is Thai time
      const d = new Date(day ? `${s}T00:00:00+07:00` : t ? `${t[1]}T${t[2].padStart(2, "0")}:${t[3]}:${t[4] || "00"}+07:00` : s);
      if (isNaN(d)) return s;
      return d.toLocaleString(lang === "en" ? "en-GB" : "th-TH", { dateStyle: "medium", ...(day ? {} : { timeStyle: "short" }), timeZone: "Asia/Bangkok" });
    }
  };
  api.ready.catch(() => {}); // pages that need it handle the error themselves
  window.ReviewStore = api;
})();
