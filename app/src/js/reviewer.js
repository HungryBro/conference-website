// Reviewer page (NEW-05): sign in → pick paper → form → confirm → send. A sent review can be edited until the organizers decide.
(function () {
  const S = window.ReviewStore, U = S.U, e = S.esc;
  const $ = (id) => document.getElementById(id);
  const msg = $("rv-msg"), papers = $("rv-papers"), detail = $("rv-detail");
  const MAX_COMMENT = 8000; // backend limit for one review
  let me = {}, items = [], openId = null, adminNotes = false; // openId = reviewId

  const canEdit = (it) => !it.locked && (it.status === "assigned" || it.status === "done");
  // waiting first, then sent ones; declined or already decided without a review are left out
  const mine = () => items.filter((it) => it.status === "done" || canEdit(it)).sort((a, b) => (a.status === "done") - (b.status === "done"));
  const say = (text, isError) => { msg.textContent = text; msg.classList.toggle("error", !!isError); };
  const load = (r) => { me = r; items = r.items || []; };

  function renderList() {
    papers.innerHTML = mine().map((it) => {
      const status = it.status === "done" ? "reviewed" : "assigned";
      return `
      <li><button type="button" class="rv-paper" data-id="${e(it.reviewId)}" aria-pressed="${it.reviewId === openId}">
        <span class="rv-id">${e(it.paperId)}</span> <span>${e(it.title)}</span>
        <span class="r-badge" data-status="${status}">${e(S.label(S.STATUS, status))}</span>
        ${it.dueDate && status === "assigned" ? `<span class="r-hint">${U("ส่งผลภายใน", "Due")} ${e(S.date(it.dueDate))}</span>` : ""}
      </button></li>`;
    }).join("") || `<li class="r-hint">${U("ไม่มีบทความรอรีวิว", "No papers awaiting your review.")}</li>`;
  }

  function close() { openId = null; detail.innerHTML = ""; }

  const TEXTS = [ // [id, name, th, en, required, hint th, hint en]
    ["rv-summary", "summary", "สรุปบทความ", "Summary of the paper", true,
      "3–5 ประโยค เพื่อแสดงว่าอ่านและเข้าใจ ถ้าสรุปไม่ได้ แปลว่าบทความไม่ชัดหรืออ่านไม่ละเอียด",
      "3–5 sentences to show you read and understood it. If you cannot summarise it, the paper is unclear or needs a closer read."],
    ["rv-strengths", "strengths", "จุดแข็ง", "Strengths", true, "2–4 ข้อ บรรทัดละข้อ", "2–4 points, one per line."],
    ["rv-weaknesses", "weaknesses", "จุดอ่อน", "Weaknesses", true,
      "เรียงจากเรื่องใหญ่ไปเรื่องเล็ก แยกปัญหาหลักออกจากปัญหาย่อย", "Most serious first. Separate major problems from minor ones."],
    ["rv-suggestions", "suggestions", "ข้อเสนอแนะ", "Suggestions", false,
      "บอกสิ่งที่ผู้เขียนทำได้ พร้อมระบุตำแหน่ง เช่น หน้าหรือหัวข้อ", "What the authors can do, with where (page or section)."],
    ["rv-questions", "questions", "คำถามถึงผู้เขียน", "Questions to the authors", false,
      "จุดที่ยังไม่แน่ใจและอยากให้ผู้เขียนชี้แจง", "Points you are unsure about and want the authors to explain."]
  ];
  const req = `<span class="req" aria-hidden="true">*</span>`;
  const opt = `<span class="r-hint">(${U("ไม่บังคับ", "optional")})</span>`;
  const textField = ([id, name, th, en, required, hth, hen], rows = 4) => `
    <div class="r-field">
      <label for="${id}">${U(th, en)} ${required ? req : opt}</label>
      <span class="r-hint" id="${id}-hint">${U(hth, hen)}</span>
      <textarea id="${id}" name="${name}" rows="${rows}" ${required ? "required" : ""} aria-describedby="${id}-hint ${id}-error"></textarea>
      <span class="r-error" id="${id}-error"></span>
    </div>`;
  const scoreField = (k) => {
    const c = S.CRITERIA[k], r = c.r[S.lang];
    return `
    <fieldset class="r-field rv-score" aria-describedby="rv-${k}-hint rv-score-${k}-error">
      <legend>${e(S.label(S.CRITERIA, k))}${S.lang === "th" ? ` (${e(c.en)})` : ""} ${req}</legend>
      <span class="r-hint" id="rv-${k}-hint">${e(c.q[S.lang])}</span>
      <div class="rv-scale">${r.map((text, i) => `<label><input type="radio" name="score-${k}" value="${i + 1}" required> <span><b>${i + 1}</b> – ${e(text)}</span></label>`).join("")}</div>
      <span class="r-error" id="rv-score-${k}-error"></span>
    </fieldset>`;
  };

  // shortcut: opening another paper drops the unsent draft, keep drafts per paper if reviewers get several long reviews
  function open(id) {
    const p = mine().find((x) => x.reviewId === id);
    if (!p) return renderList();
    openId = id;
    renderList();
    const sent = p.status === "done" ? { ...S.parseComment(p.comment), decision: p.recommendation, adminNote: p.adminNote, signedBy: p.signature } : null;
    detail.innerHTML = `
      <article class="rv-card">
        <h2 id="rv-title" tabindex="-1">${e(p.paperId)}: ${e(p.title)}</h2>
        <dl>
          <dt>${U("หมวด", "Category")}</dt><dd>${e(S.label(S.CATEGORY, p.category))}</dd>
          <dt>${U("บทคัดย่อ", "Abstract")}</dt><dd class="rv-pre">${e(p.abstract || "-")}</dd>
          ${p.pages ? `<dt>${U("จำนวนหน้า (ประมาณ)", "Pages (estimate)")}</dt><dd>${e(p.pages)}</dd>` : ""}
          ${sent ? `<dt>${U("ส่งผลเมื่อ", "Review sent")}</dt><dd>${e(S.date(p.submittedAt))}</dd>` : ""}
          ${sent && !canEdit(p) ? [...S.reviewRows(sent, true), [U("ลงชื่อ", "Signed by"), e(sent.signedBy)]].map(([k, h]) => `<dt>${e(k)}</dt><dd class="rv-pre">${h}</dd>`).join("") : ""}
        </dl>
        <div class="r-actions">
          <button type="button" class="r-btn" id="rv-download">${U("ดาวน์โหลดบทความ (PDF)", "Download paper (PDF)")}</button>
          ${sent ? "" : `<button type="button" class="r-btn secondary" id="rv-decline">${U("ปฏิเสธงานนี้", "Decline this review")}</button>`}
        </div>
      </article>
      ${canEdit(p) ? `<form class="r-form" id="rv-form" novalidate>
        ${textField(TEXTS[0])}
        <h3 class="rv-sub">${U("คะแนนรายเกณฑ์ (1–5)", "Scores by criterion (1–5)")}</h3>
        ${Object.keys(S.CRITERIA).map(scoreField).join("")}
        ${TEXTS.slice(1).map((t) => textField(t)).join("")}
        <fieldset class="r-field rv-decision" aria-describedby="rv-decision-error">
          <legend>${U("ผลการพิจารณา", "Decision")} <span class="req" aria-hidden="true">*</span></legend>
          ${Object.keys(S.DECISION).map((k) => `<label><input type="radio" name="decision" value="${k}" required> ${e(S.label(S.DECISION, k))}</label>`).join("")}
          <span class="r-error" id="rv-decision-error"></span>
        </fieldset>
        ${adminNotes ? textField(["rv-admin", "adminNote", "ความเห็นถึง Admin", "Note to the admin", false,
          "ไม่ส่งให้ผู้เขียนบทความ", "Not sent to the authors."], 3) : ""}
        <div class="r-field">
          <label for="rv-sign">${U("ลงชื่อผู้รีวิว", "Reviewer signature (your name)")} ${req}</label>
          <input type="text" id="rv-sign" name="signedBy" maxlength="150" autocomplete="off" required aria-describedby="rv-sign-error">
          <span class="r-error" id="rv-sign-error"></span>
        </div>
        <div class="r-actions"><button class="r-btn" type="submit">${U("ตรวจสอบก่อนส่ง", "Review before sending")}</button></div>
      </form>
      <section class="rv-card" id="rv-confirm" aria-labelledby="rv-confirm-title" hidden></section>` : ""}`;
    if (canEdit(p)) fill(sent || { signedBy: me.name });
    $("rv-title").focus();
  }
  function fill(v) {
    const f = $("rv-form").elements;
    for (const k of ["summary", "strengths", "weaknesses", "suggestions", "questions", "adminNote", "signedBy", "decision"]) if (f[k]) f[k].value = v[k] || "";
    if (v.text) f.summary.value = v.text; // review written before this form existed
    for (const k of Object.keys(S.CRITERIA)) f["score-" + k].value = String((v.scores || {})[k] || "");
  }

  const values = () => {
    const d = new FormData($("rv-form"));
    const t = (k) => (d.get(k) || "").trim();
    return {
      summary: t("summary"),
      scores: Object.fromEntries(Object.keys(S.CRITERIA).map((k) => [k, Number(d.get("score-" + k)) || 0])),
      strengths: t("strengths"), weaknesses: t("weaknesses"), suggestions: t("suggestions"), questions: t("questions"),
      decision: t("decision"), adminNote: t("adminNote"), signedBy: t("signedBy")
    };
  };

  function validate(v) {
    const form = $("rv-form");
    const radios = (name) => [...form.querySelectorAll(`[name="${name}"]`)];
    const checks = [
      ["rv-summary-error", [$("rv-summary")], v.summary, U("กรุณาสรุปบทความ", "Please summarise the paper.")],
      ...Object.keys(S.CRITERIA).map((k) => [`rv-score-${k}-error`, radios("score-" + k), v.scores[k],
        U(`กรุณาให้คะแนน ${S.CRITERIA[k].th}`, `Please score ${S.CRITERIA[k].en}.`)]),
      ["rv-strengths-error", [$("rv-strengths")], v.strengths, U("กรุณาเขียนจุดแข็ง", "Please list the strengths.")],
      ["rv-weaknesses-error", [$("rv-weaknesses")], v.weaknesses, U("กรุณาเขียนจุดอ่อน", "Please list the weaknesses.")],
      ["rv-decision-error", radios("decision"), v.decision, U("กรุณาเลือกผลการพิจารณา", "Please choose a decision.")],
      ["rv-sign-error", [$("rv-sign")], v.signedBy, U("กรุณาลงชื่อ", "Please enter your name.")]
    ];
    let first = null;
    for (const [errorId, inputs, value, text] of checks) {
      $(errorId).textContent = value ? "" : text;
      inputs.forEach((i) => i.setAttribute("aria-invalid", String(!value)));
      if (!value && !first) first = inputs[0];
    }
    if (first) first.focus();
    else if (S.formatComment(v).length > MAX_COMMENT) {
      say(U("ความเห็นรวมกันยาวเกิน 8,000 ตัวอักษร กรุณาย่อให้สั้นลง", "Your comments are longer than 8,000 characters in total. Please shorten them."), true);
      return false;
    }
    return !first;
  }

  function showConfirm(v) {
    const box = $("rv-confirm");
    box.innerHTML = `
      <h2 id="rv-confirm-title" tabindex="-1">${U("ยืนยันก่อนส่งผล", "Confirm before sending")}</h2>
      <dl>
        ${[...S.reviewRows(v, true), [U("ลงชื่อ", "Signed by"), e(v.signedBy)]].map(([k, h]) => `<dt>${e(k)}</dt><dd class="rv-pre">${h}</dd>`).join("")}
      </dl>
      <div class="r-actions">
        <button type="button" class="r-btn secondary" id="rv-back">${U("กลับไปแก้ไข", "Back to edit")}</button>
        <button type="button" class="r-btn" id="rv-send">${U("ยืนยันส่ง", "Confirm send")}</button>
      </div>`;
    $("rv-form").hidden = true;
    box.hidden = false;
    $("rv-back").onclick = () => { box.hidden = true; $("rv-form").hidden = false; $("rv-summary").focus(); };
    $("rv-send").onclick = (ev) => send(v, ev.target);
    $("rv-confirm-title").focus();
  }

  /** Run a request that returns the reviewer's fresh list, then go back to that list. */
  async function act(btn, busyText, request, done) {
    say("");
    try { load(await S.busy(btn, busyText, request)); } catch (err) { if (err.code !== "unauthorized") say(err.message, true); return; }
    close(); renderList(); $("rv-list-title").focus();
    say(done);
  }
  function send(v, btn) {
    const it = items.find((x) => x.reviewId === openId);
    act(btn, U("กำลังส่ง…", "Sending…"),
      () => S.post("rvSubmit", { reviewId: it.reviewId, recommendation: v.decision, comment: S.formatComment(v), signature: v.signedBy, adminNote: v.adminNote }, "reviewer"),
      U(`ส่งผลการพิจารณาบทความ ${it.paperId} แล้ว`, `Review for ${it.paperId} sent.`));
  }

  papers.addEventListener("click", (ev) => {
    const b = ev.target.closest(".rv-paper");
    if (!b) return;
    say("");
    if (b.dataset.id === openId) $("rv-title").focus();
    else open(b.dataset.id);
  });
  detail.addEventListener("click", (ev) => {
    const btn = ev.target, it = items.find((x) => x.reviewId === openId);
    if (btn.id === "rv-download") {
      S.busy(btn, U("กำลังโหลด…", "Downloading…"), () => S.post("rvDownload", { paperId: it.paperId }, "reviewer").then(S.saveFile)).catch((err) => say(err.message, true));
    } else if (btn.id === "rv-decline") {
      const why = (prompt(U("เหตุผลที่ปฏิเสธ เช่น ไม่ตรงความเชี่ยวชาญ", "Reason for declining, e.g. outside my expertise")) || "").trim();
      if (why) act(btn, U("กำลังส่ง…", "Sending…"), () => S.post("rvDecline", { reviewId: it.reviewId, comment: why }, "reviewer"),
        U(`ปฏิเสธงาน ${it.paperId} แล้ว ผู้จัดงานจะมอบหมายคนอื่นแทน`, `You declined ${it.paperId}. The organizers will assign someone else.`));
    }
  });
  detail.addEventListener("submit", (ev) => {
    ev.preventDefault();
    say("");
    const v = values();
    if (validate(v)) showConfirm(v);
  });

  /* ---------- sign-up and password ---------- */
  const reg = $("rv-reg"), regMsg = $("rv-reg-msg"), gateMsg = $("rs-msg");
  /** One view at a time: /reviewer/ = sign in, /reviewer/#signup = sign up. */
  function showView() {
    const up = location.hash === "#signup";
    $("rs-signin").hidden = up; $("rv-signup").hidden = !up;
  }
  window.addEventListener("hashchange", () => {
    showView();
    if ($("rs-gate").hidden) return; // already signed in
    gateMsg.textContent = regMsg.textContent = "";
    $(location.hash === "#signup" ? "rv-signup-title" : "rs-gate-title").focus();
  });
  showView();
  async function signUp(btn, extra) {
    const f = reg.elements;
    regMsg.textContent = ""; regMsg.classList.remove("error");
    try {
      await S.busy(btn, U("กำลังส่ง…", "Sending…"), () => S.post("reviewerRegister", { name: f.name.value.trim(), affiliation: f.affiliation.value.trim(), hp: f.hp.value,
        expertise: [...reg.querySelectorAll('[name="expertise"]:checked')].map((x) => x.value), ...extra }));
    } catch (err) { regMsg.classList.add("error"); regMsg.textContent = err.message; regMsg.focus(); return; }
    reg.reset();
    // on to the sign-in view, with the new email filled in. replaceState: Back does not reopen the finished form
    history.replaceState(null, "", location.pathname + location.search);
    showView();
    const login = $("rs-login").elements;
    login.email.value = extra.email || ""; login.password.value = "";
    gateMsg.classList.remove("error");
    gateMsg.textContent = U("สมัครแล้ว รอผู้จัดงานอนุมัติก่อนจึงเข้าสู่ระบบได้ ระบบจะส่งอีเมลแจ้งเมื่ออนุมัติ", "Signed up. You can sign in once the organizers approve your account: you will get an email.");
    gateMsg.tabIndex = -1; gateMsg.focus();
  }
  reg.addEventListener("submit", (ev) => {
    ev.preventDefault();
    signUp(reg.querySelector('[type="submit"]'), { email: reg.elements.email.value.trim(), password: reg.elements.password.value });
  });
  if (window.CPE_GSI) window.CPE_GSI($("rv-reg-google"), (credential) => signUp(reg.querySelector('[type="submit"]'), { credential }), "signup_with");

  $("rv-pw").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const f = ev.target, v = f.elements;
    try {
      await S.busy(f.querySelector("button"), U("กำลังบันทึก…", "Saving…"), () => S.post("rvChangePassword", { oldPassword: v.oldPassword.value, newPassword: v.newPassword.value }, "reviewer"));
      f.reset(); say(U("บันทึกรหัสผ่านใหม่แล้ว", "Password saved."));
    } catch (err) { say(err.code === "invalid_login" ? U("รหัสผ่านเดิมไม่ถูกต้อง", "The current password is wrong.") : err.message, true); }
  });

  S.ready.then((c) => {
    adminNotes = (c.features || []).includes("adminNote"); // backends deployed before this field would drop the note silently
    $("rv-reg-cats").innerHTML = Object.keys(S.CATEGORY).map((k) =>
      `<label class="rg-choice"><input type="checkbox" name="expertise" value="${e(k)}"> ${e(S.label(S.CATEGORY, k))}</label>`).join("");
  }).catch(() => {}).then(() => S.gate("reviewer", (r) => { load(r); close(); say(""); renderList(); }));
})();
