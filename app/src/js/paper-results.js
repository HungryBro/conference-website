// NEW-06. Mock only: the code + email check runs in the browser; the backend must do the real access check.
(function () {
  const S = window.ReviewStore;
  const e = S.esc;
  const U = (th, en) => (S.lang === "en" ? en : th);
  const $ = (id) => document.getElementById(id);
  const msg = $("pr-msg");

  const say = (text, isError) => { msg.textContent = text; msg.classList.toggle("error", !!isError); };
  const kv = (rows) => `<div class="kv table-wrap">${rows.map(([k, v]) => `<div>${e(k)}</div><div class="pr-text">${v}</div>`).join("")}</div>`;
  const badge = (status) => `<span class="r-badge" data-status="${e(status)}">${e(S.label(S.STATUS, status))}</span>`;
  const reviewRows = (r) => [
    [U("ผลการพิจารณา", "Decision"), e(S.label(S.DECISION, r.decision))],
    [U("ความคิดเห็น", "Comment"), e(r.comment || "-")]
  ];
  const item = (p, body) => `<details class="pr-item"><summary><b>${e(p.id)}</b> <span>${e(p.title)}</span> ${badge(p.status)}</summary><div class="pr-body">${body}</div></details>`;
  const empty = `<p class="r-hint">${U("ไม่มีรายการ", "Nothing here.")}</p>`;

  function renderOrganizer() {
    const all = S.list();
    $("pr-reviewed").innerHTML = all.filter((p) => p.status === "reviewed" && p.review).map((p) => item(p, `
      ${kv([...reviewRows(p.review),
        [U("ลงชื่อผู้รีวิว", "Reviewer signature"), e(p.review.signedBy || "-")],
        [U("วันที่รีวิว", "Reviewed at"), e(S.date(p.review.at))],
        [U("อีเมลผู้เขียน", "Author email"), e(p.contactEmail)]])}
      <label class="pr-check"><input type="checkbox"> ${U("แสดงชื่อผู้รีวิวให้ผู้เขียนเห็น", "Show reviewer name to author")}</label>
      <div class="r-actions"><button type="button" class="r-btn" data-send="${e(p.id)}">${U("ส่งผล", "Send result")} ${e(p.id)}</button></div>`)).join("") || empty;
    $("pr-returned").innerHTML = all.filter((p) => p.status === "returned").map((p) =>
      item(p, kv([[U("เหตุผลที่ตีกลับ", "Return reason"), e(p.scanNote || "-")]]))).join("") || empty;
  }

  $("pr-reviewed").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-send]");
    if (!btn) return;
    const id = btn.dataset.send;
    const showReviewer = btn.closest(".pr-body").querySelector("input[type=checkbox]").checked;
    try {
      // another tab may have changed the paper since this list was drawn
      if (S.get(id)?.status !== "reviewed") {
        say(U(`สถานะของ ${id} เปลี่ยนไปแล้ว ไม่ได้ส่งผล`, `${id} has changed status. Nothing was sent.`), true);
      } else {
        S.update(id, { status: "result_sent", resultSent: { at: new Date().toISOString(), showReviewer } });
        say(showReviewer
          ? U(`บันทึกการส่งผล ${id} แล้ว (แสดงชื่อผู้รีวิว)`, `Result for ${id} marked as sent (reviewer name shown).`)
          : U(`บันทึกการส่งผล ${id} แล้ว (ไม่แสดงชื่อผู้รีวิว)`, `Result for ${id} marked as sent (reviewer name hidden).`));
      }
    } catch (err) {
      say(U("บันทึกไม่สำเร็จ กรุณาลองใหม่", "Could not save. Please try again."), true);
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
    if (btn.dataset.view === "organizer") renderOrganizer();
  }));

  function showResult(p) {
    const sent = p.resultSent && p.review && ["result_sent", "camera_ready"].includes(p.status);
    const rows = [[U("สถานะ", "Status"), badge(p.status)]];
    if (sent) {
      rows.push(...reviewRows(p.review));
      if (p.resultSent.showReviewer) rows.push([U("ผู้รีวิว", "Reviewer"), e(p.review.signedBy || "-")]);
      rows.push([U("วันที่ส่งผล", "Sent at"), e(S.date(p.resultSent.at))]);
    }
    if (p.status === "returned") rows.push([U("เหตุผลที่ตีกลับ", "Return reason"), e(p.scanNote || "-")]);
    $("pr-result").innerHTML = `<h2>${e(p.id)}: ${e(p.title)}</h2>${kv(rows)}`;
  }

  $("pr-form").addEventListener("submit", (ev) => {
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
    const p = S.get(code.value.trim().toUpperCase());
    // one message for both cases, so the form does not reveal which codes exist
    if (!p || String(p.contactEmail).toLowerCase() !== email.value.trim().toLowerCase()) {
      say(U("ไม่พบบทความที่ตรงกับรหัสและอีเมลนี้", "No paper matches this code and email."), true);
      return;
    }
    showResult(p);
    say(U(`พบบทความ ${p.id}: ${S.label(S.STATUS, p.status)}`, `Found ${p.id}: ${S.label(S.STATUS, p.status)}`));
  });

  renderOrganizer();
  // /paper-results/#author opens the author view (linked from the /submission/ steps)
  if (location.hash === "#author") document.querySelector('[data-view="author"]').click();
})();
