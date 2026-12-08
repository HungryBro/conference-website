// Reviewer page (NEW-05): pick reviewer → pick paper → form → confirm → send.
(function () {
  const S = window.ReviewStore;
  const U = (th, en) => (S.lang === "en" ? en : th);
  const e = S.esc;
  const $ = (id) => document.getElementById(id);
  const who = $("rv-who"), msg = $("rv-msg"), list = $("rv-list"), papers = $("rv-papers"), detail = $("rv-detail");
  let openId = null;

  const mine = () => S.list().filter((p) => p.status === "assigned" && p.reviewer === who.value);
  const say = (text, isError) => { msg.textContent = text; msg.classList.toggle("error", !!isError); };

  who.insertAdjacentHTML("beforeend", S.REVIEWERS.map((r) => `<option value="${e(r.id)}">${e(r.name)}</option>`).join(""));

  function renderList() {
    list.hidden = !who.value;
    if (!who.value) { papers.innerHTML = ""; return; }
    papers.innerHTML = mine().map((p) => `
      <li><button type="button" class="rv-paper" data-id="${e(p.id)}" aria-pressed="${p.id === openId}">
        <span class="rv-id">${e(p.id)}</span> <span>${e(p.title)}</span>
        <span class="r-badge" data-status="${e(p.status)}">${e(S.label(S.STATUS, p.status))}</span>
      </button></li>`).join("") || `<li class="r-hint">${U("ไม่มีบทความรอรีวิว", "No papers awaiting your review.")}</li>`;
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
      <span class="r-hint" id="rv-${k}-hint">${e(c.q[S.lang])}<br>1 = ${e(r[0])}<br>3 = ${e(r[1])}<br>5 = ${e(r[2])}</span>
      <div class="rv-scale">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="score-${k}" value="${n}" required> ${n}</label>`).join("")}</div>
      <span class="r-error" id="rv-score-${k}-error"></span>
    </fieldset>`;
  };

  // shortcut: opening another paper drops the unsent draft, keep drafts per paper if reviewers get several long reviews
  function open(id) {
    const p = mine().find((x) => x.id === id);
    if (!p) return renderList();
    openId = id;
    renderList();
    const f = p.file || {};
    detail.innerHTML = `
      <article class="rv-card">
        <h2 id="rv-title" tabindex="-1">${e(p.id)}: ${e(p.title)}</h2>
        <dl>
          <dt>${U("หมวด", "Category")}</dt><dd>${e(S.label(S.CATEGORY, p.category))}</dd>
          <dt>${U("บทคัดย่อ", "Abstract")}</dt><dd class="rv-pre">${e(p.abstract)}</dd>
          <dt>${U("ไฟล์", "File")}</dt><dd>${e(f.name || "-")}${f.size ? ` · ${Math.ceil(f.size / 1024)} KB` : ""}${f.type ? ` · ${e(f.type)}` : ""}
            <br><span class="r-hint">${U("ข้อมูลตัวอย่าง ยังเปิดไฟล์จริงไม่ได้", "Mock data: the file itself cannot be opened yet.")}</span></dd>
        </dl>
      </article>
      <form class="r-form" id="rv-form" novalidate>
        ${textField(TEXTS[0])}
        <h3 class="rv-sub">${U("คะแนนรายเกณฑ์ (1–5)", "Scores by criterion (1–5)")}</h3>
        ${Object.keys(S.CRITERIA).map(scoreField).join("")}
        ${TEXTS.slice(1).map((t) => textField(t)).join("")}
        <fieldset class="r-field rv-decision" aria-describedby="rv-proposal rv-decision-error">
          <legend>${U("ผลการพิจารณา", "Decision")} <span class="req" aria-hidden="true">*</span></legend>
          <p class="r-hint" id="rv-proposal">${U("หมายเหตุ: ตัวเลือกผลการพิจารณานี้เป็นข้อเสนอ รอทีมยืนยัน", "Note: this list of decisions is a proposal waiting for team confirmation.")}</p>
          ${Object.keys(S.DECISION).map((k) => `<label><input type="radio" name="decision" value="${k}" required> ${e(S.label(S.DECISION, k))}</label>`).join("")}
          <span class="r-error" id="rv-decision-error"></span>
        </fieldset>
        ${textField(["rv-admin", "adminNote", "ความเห็นถึง Admin", "Note to the admin", false,
          "ไม่ส่งให้ผู้เขียนบทความ", "Not sent to the authors."], 3)}
        <div class="r-field">
          <label for="rv-sign">${U("ลงชื่อผู้รีวิว", "Reviewer signature (your name)")} ${req}</label>
          <input type="text" id="rv-sign" name="signedBy" autocomplete="off" required aria-describedby="rv-sign-error">
          <span class="r-error" id="rv-sign-error"></span>
        </div>
        <div class="r-actions"><button class="r-btn" type="submit">${U("ตรวจสอบก่อนส่ง", "Review before sending")}</button></div>
      </form>
      <section class="rv-card" id="rv-confirm" aria-labelledby="rv-confirm-title" hidden></section>`;
    $("rv-title").focus();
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
    $("rv-send").onclick = () => send(v);
    $("rv-confirm-title").focus();
  }

  function send(v) {
    const id = openId;
    // Another tab may have reassigned or reviewed this paper since the form opened.
    if (!mine().some((p) => p.id === id)) {
      close(); renderList(); $("rv-list-title").focus();
      return say(U("บทความนี้ไม่ได้รอรีวิวจากคุณแล้ว ผลไม่ถูกส่ง", "This paper is no longer awaiting your review. Nothing was sent."), true);
    }
    try {
      S.update(id, { status: "reviewed", review: { ...v, at: new Date().toISOString() } });
    } catch (err) {
      return say(U("ส่งผลไม่สำเร็จ กรุณาลองอีกครั้ง", "Could not send the review. Please try again."), true);
    }
    close(); renderList(); $("rv-list-title").focus();
    say(U(`ส่งผลการพิจารณาบทความ ${id} แล้ว`, `Review for ${id} sent.`));
  }

  who.addEventListener("change", () => { close(); say(""); renderList(); });
  papers.addEventListener("click", (ev) => {
    const b = ev.target.closest(".rv-paper");
    if (!b) return;
    say("");
    if (b.dataset.id === openId) $("rv-title").focus();
    else open(b.dataset.id);
  });
  detail.addEventListener("submit", (ev) => {
    ev.preventDefault();
    say("");
    const v = values();
    if (validate(v)) showConfirm(v);
  });
  renderList();
})();
