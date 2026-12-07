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

  const field = (id, label, control) => `
    <div class="r-field">
      <label for="${id}">${label} <span class="req" aria-hidden="true">*</span></label>
      ${control}
      <span class="r-error" id="${id}-error"></span>
    </div>`;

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
        <fieldset class="r-field rv-decision" aria-describedby="rv-proposal rv-decision-error">
          <legend>${U("ผลการพิจารณา", "Decision")} <span class="req" aria-hidden="true">*</span></legend>
          <p class="r-hint" id="rv-proposal">${U("หมายเหตุ: ตัวเลือกผลการพิจารณานี้เป็นข้อเสนอ รอทีมยืนยัน", "Note: this list of decisions is a proposal waiting for team confirmation.")}</p>
          ${Object.keys(S.DECISION).map((k) => `<label><input type="radio" name="decision" value="${k}" required> ${e(S.label(S.DECISION, k))}</label>`).join("")}
          <span class="r-error" id="rv-decision-error"></span>
        </fieldset>
        ${field("rv-comment", U("ความเห็นถึงผู้เขียน", "Comments to the authors"), `<textarea id="rv-comment" name="comment" rows="6" required aria-describedby="rv-comment-error"></textarea>`)}
        ${field("rv-sign", U("ลงชื่อผู้รีวิว", "Reviewer signature (your name)"), `<input type="text" id="rv-sign" name="signedBy" autocomplete="off" required aria-describedby="rv-sign-error">`)}
        <div class="r-actions"><button class="r-btn" type="submit">${U("ตรวจสอบก่อนส่ง", "Review before sending")}</button></div>
      </form>
      <section class="rv-card" id="rv-confirm" aria-labelledby="rv-confirm-title" hidden></section>`;
    $("rv-title").focus();
  }

  const values = () => {
    const d = new FormData($("rv-form"));
    return { decision: d.get("decision") || "", comment: (d.get("comment") || "").trim(), signedBy: (d.get("signedBy") || "").trim() };
  };

  function validate(v) {
    const form = $("rv-form");
    const checks = [
      ["rv-decision-error", [...form.querySelectorAll('[name="decision"]')], v.decision, U("กรุณาเลือกผลการพิจารณา", "Please choose a decision.")],
      ["rv-comment-error", [$("rv-comment")], v.comment, U("กรุณาเขียนความเห็น", "Please write a comment.")],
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
        <dt>${U("ผลการพิจารณา", "Decision")}</dt><dd>${e(S.label(S.DECISION, v.decision))}</dd>
        <dt>${U("ความเห็น", "Comments")}</dt><dd class="rv-pre">${e(v.comment)}</dd>
        <dt>${U("ลงชื่อ", "Signed by")}</dt><dd>${e(v.signedBy)}</dd>
      </dl>
      <div class="r-actions">
        <button type="button" class="r-btn secondary" id="rv-back">${U("กลับไปแก้ไข", "Back to edit")}</button>
        <button type="button" class="r-btn" id="rv-send">${U("ยืนยันส่ง", "Confirm send")}</button>
      </div>`;
    $("rv-form").hidden = true;
    box.hidden = false;
    $("rv-back").onclick = () => { box.hidden = true; $("rv-form").hidden = false; $("rv-comment").focus(); };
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
