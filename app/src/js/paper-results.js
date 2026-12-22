// NEW-06. Organizer view needs a sign-in. Author view looks a paper up by code + contact email; the backend checks both.
(function () {
  const S = window.ReviewStore, O = S.organizer, e = S.esc, U = S.U;
  const $ = (id) => document.getElementById(id);
  const msg = $("pr-msg");

  const say = (text, isError) => { msg.textContent = text; msg.classList.toggle("error", !!isError); };
  const kv = (rows) => `<div class="kv table-wrap">${rows.map(([k, v]) => `<div>${e(k)}</div><div class="pr-text">${v}</div>`).join("")}</div>`;
  const badge = (status) => `<span class="r-badge" data-status="${e(status)}">${e(S.label(S.STATUS, status))}</span>`;
  const item = (p, body) => `<details class="pr-item"><summary><b>${e(p.id)}</b> <span>${e(p.title)}</span> ${badge(p.status)}</summary><div class="pr-body">${body}</div></details>`;
  const empty = `<p class="r-hint">${U("ไม่มีรายการ", "Nothing here.")}</p>`;

  // Suggested result when every reviewer points the same way; otherwise the organizer has to choose.
  function suggested(p) {
    const all = [...new Set(p.reviews.map((r) => S.OUTCOME_OF[r.decision]))];
    return all.length === 1 ? all[0] : "";
  }
  const reviewBlock = (p, r, i) => `${p.reviews.length > 1 ? `<h3>${U("ผู้รีวิวคนที่", "Reviewer")} ${i + 1}</h3>` : ""}
    ${kv([...S.reviewRows(r, true), [U("ลงชื่อผู้รีวิว", "Reviewer signature"), e(r.signedBy || "-")], [U("วันที่รีวิว", "Reviewed at"), e(S.date(r.at))]])}`;

  function renderOrganizer() {
    const all = O.list();
    $("pr-reviewed").innerHTML = all.filter((p) => p.status === "reviewed").map((p) => {
      const pick = suggested(p);
      return item(p, `
      ${p.reviews.map((r, i) => reviewBlock(p, r, i)).join("")}
      ${kv([[U("อีเมลผู้เขียน", "Author email"), e(p.contactEmail || "-")]])}
      <div class="r-field"><label for="pr-out-${e(p.id)}">${U("ผลที่จะส่งให้ผู้เขียน", "Result to send")}</label>
        <select id="pr-out-${e(p.id)}" required><option value="">${U("— เลือกผล —", "— Choose a result —")}</option>
          ${Object.keys(S.OUTCOME).map((k) => `<option value="${k}"${k === pick ? " selected" : ""}>${e(S.label(S.OUTCOME, k))}</option>`).join("")}</select></div>
      <label class="pr-check"><input type="checkbox"> ${U("แสดงชื่อผู้รีวิวให้ผู้เขียนเห็น", "Show reviewer name to author")}</label>
      <div class="r-actions"><button type="button" class="r-btn" data-send="${e(p.id)}">${U("ส่งผล", "Send result")} ${e(p.id)}</button></div>`);
    }).join("") || empty;
    $("pr-returned").innerHTML = all.filter((p) => p.status === "returned").map((p) =>
      item(p, kv([[U("เหตุผลที่ตีกลับ", "Return reason"), e(p.scanNote || "-")]]))).join("") || empty;
  }

  $("pr-reviewed").addEventListener("click", async (ev) => {
    const btn = ev.target.closest("[data-send]");
    if (!btn) return;
    const id = btn.dataset.send, body = btn.closest(".pr-body"), outcome = body.querySelector("select");
    const showReviewer = body.querySelector("input[type=checkbox]").checked;
    outcome.setAttribute("aria-invalid", String(!outcome.value));
    if (!outcome.value) { say(U("กรุณาเลือกผลที่จะส่งให้ผู้เขียน", "Please choose the result to send."), true); return outcome.focus(); }
    say("");
    try {
      await S.busy(btn, U("กำลังส่ง…", "Sending…"), async () => {
        // another organizer may have sent this result since the list was loaded
        await O.refresh();
        if ((O.get(id) || {}).status !== "reviewed") throw new Error(U(`สถานะของ ${id} เปลี่ยนไปแล้ว ไม่ได้ส่งผล`, `${id} has changed status. Nothing was sent.`));
        const r = await O.sendResult(id, outcome.value, showReviewer);
        const names = showReviewer ? U(" (แสดงชื่อผู้รีวิว)", " (reviewer name shown)") : U(" (ไม่แสดงชื่อผู้รีวิว)", " (reviewer name hidden)");
        say(U(`บันทึกผล ${id} แล้ว`, `Result for ${id} saved`) + names + (r.emailSent ? U(" และส่งอีเมลถึงผู้เขียนแล้ว", " and emailed to the author.")
          : U(" แต่ส่งอีเมลไม่สำเร็จ ผู้เขียนยังดูผลได้ที่แท็บ “ผู้เขียน”", ", but the email could not be sent. The author can still see it in the Author view.")), !r.emailSent);
      });
    } catch (err) {
      say(err.message, true);
    }
    renderOrganizer();
    msg.focus();
  });

  document.querySelectorAll("[data-view]").forEach((btn) => btn.addEventListener("click", () => {
    document.querySelectorAll("[data-view]").forEach((b) => {
      const on = b === btn;
      b.setAttribute("aria-pressed", on);
      b.classList.toggle("secondary", !on);
      $("pr-" + b.dataset.view).hidden = !on;
    });
    say("");
    $("pr-result").innerHTML = "";
  }));

  // The author sees backend statuses: under review, then the final result with the text sent by email.
  const AUTHOR_STATUS = { under_review: "assigned", accepted: "result_sent", revision: "result_sent", rejected: "result_sent" };
  // The sent text names each recommendation in the backend's words ("ข้อเสนอแนะ: … (Minor revision)"); show the website's words.
  const REC_LINE = /^ข้อเสนอแนะ: .*\((Accept|Minor revision|Major revision|Reject)\)$/gm;
  const REC_KEY = { Accept: "accept", "Minor revision": "minor", "Major revision": "major", Reject: "reject" };
  function showResult(r) {
    const recs = [], feedback = String(r.feedback || "").replace(REC_LINE, (_, k) => {
      recs.push(REC_KEY[k]);
      return `${U("ผลจากผู้รีวิว", "Reviewer decision")}: ${S.label(S.DECISION, REC_KEY[k])}`;
    });
    const outcome = r.status === "camera_ready" ? "accepted" : S.OUTCOME[r.status] ? r.status : "";
    const status = AUTHOR_STATUS[r.status] || r.status;
    const rows = [[U("สถานะ", "Status"), badge(status)], [U("วันที่ส่ง", "Submitted"), e(S.date(r.submittedAt))]];
    if (outcome) rows.push([U("ผลการพิจารณา", "Decision"), `<strong>${e(S.result(outcome, recs))}</strong>`]);
    if (feedback) rows.push([U("ความเห็น", "Comments"), e(feedback)]);
    if (r.decidedAt) rows.push([U("วันที่ส่งผล", "Sent at"), e(S.date(r.decidedAt))]);
    if (r.cameraFileName) rows.push([U("ฉบับสมบูรณ์", "Camera-ready file"), e(`${r.cameraFileName} · ${S.date(r.cameraAt)}`)]);
    if (r.code) rows.push([U("รหัสนำเสนอ", "Presentation code"), e(r.code)]);
    const slot = [r.slotDate && S.date(r.slotDate), r.slotTime, r.room && U("ห้อง ", "Room ") + r.room].filter(Boolean).join(" · ");
    if (slot) rows.push([U("กำหนดนำเสนอ", "Presentation"), e(slot)]);
    $("pr-result").innerHTML = `<h2>${e(r.id)}: ${e(r.title)}</h2>${kv(rows)}${r.status === "accepted" && r.cameraOpen
      ? `<p class="r-actions" style="margin-top:18px"><a class="r-btn" href="../camera-ready/index.html">${U("ส่งฉบับสมบูรณ์", "Send the camera-ready version")}</a></p>` : ""}`;
    return S.label(S.STATUS, status);
  }

  $("pr-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    say("");
    $("pr-result").innerHTML = "";
    const code = $("pr-code"), email = $("pr-email");
    let firstBad = null;
    [[code, U("กรุณากรอกรหัสบทความ", "Enter the paper code.")], [email, U("กรุณากรอกอีเมลให้ถูกต้อง", "Enter a valid email address.")]].forEach(([input, text]) => {
      const bad = !input.value.trim() || !input.validity.valid;
      input.setAttribute("aria-invalid", bad);
      $(input.id + "-error").textContent = bad ? text : "";
      if (bad) firstBad = firstBad || input;
    });
    if (firstBad) { firstBad.focus(); return; }
    try {
      const r = await S.busy(ev.target.querySelector('[type="submit"]'), U("กำลังตรวจสอบ…", "Checking…"), () => S.status(code.value.trim(), email.value.trim()));
      const label = showResult(r);
      say(U(`พบบทความ ${r.id}: ${label}`, `Found ${r.id}: ${label}`));
    } catch (err) {
      // one message for a wrong code or a wrong email, so the form does not reveal which codes exist
      say(err.code === "not_found" ? U("ไม่พบบทความที่ตรงกับรหัสและอีเมลนี้", "No paper matches this code and email.") : err.message, true);
    }
  });

  S.gate("admin", renderOrganizer);
  // /paper-results/#author opens the author view (linked from the /submission/ steps)
  if (location.hash === "#author") document.querySelector('[data-view="author"]').click();
})();
