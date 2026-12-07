/* NEW-03 quick scan + NEW-04 assign to reviewer */
(function () {
  const S = window.ReviewStore, esc = S.esc;
  const U = (th, en) => (S.lang === "en" ? en : th);
  const $ = (id) => document.getElementById(id);
  const filter = $("ps-filter"), rows = $("ps-rows"), panel = $("ps-panel"), msg = $("ps-msg");
  let openId = null;

  const reviewerName = (id) => (id ? (S.REVIEWERS.find((r) => r.id === id) || { name: id }).name : "-");
  const badge = (status) => `<span class="r-badge" data-status="${esc(status)}">${esc(S.label(S.STATUS, status))}</span>`;
  const size = (bytes) => (!Number.isFinite(bytes) ? "-" : bytes < 1048576 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

  for (const key of Object.keys(S.STATUS)) filter.add(new Option(S.label(S.STATUS, key), key));

  function renderList() {
    const all = S.list();
    const shown = all.filter((p) => !filter.value || p.status === filter.value);
    $("ps-count").textContent = U(`แสดง ${shown.length} จาก ${all.length} บทความ`, `Showing ${shown.length} of ${all.length} papers`);
    rows.innerHTML = shown.map((p) => `
      <tr>
        <td><button type="button" class="r-btn secondary ps-open" data-id="${esc(p.id)}" aria-label="${esc(U("เปิดบทความ ", "Open paper ") + p.id)}">${esc(p.id)}</button></td>
        <td class="ps-title">${esc(p.title)}</td>
        <td>${esc(S.label(S.CATEGORY, p.category))}</td>
        <td>${esc(S.date(p.createdAt))}</td>
        <td>${badge(p.status)}</td>
        <td>${esc(reviewerName(p.reviewer))}</td>
      </tr>`).join("") || `<tr><td colspan="6">${U("ไม่มีบทความในสถานะนี้", "No papers with this status.")}</td></tr>`;
  }

  const actions = () => `
    <form class="r-form" id="ps-assign" novalidate>
      <h3>${U("ผ่าน: ส่งให้ผู้รีวิว", "Pass: send to a reviewer")}</h3>
      <div class="r-field">
        <label for="ps-reviewer">${U("ผู้รีวิว", "Reviewer")}</label>
        <select id="ps-reviewer" required aria-describedby="ps-reviewer-error">
          <option value="">${U("เลือกผู้รีวิว", "Choose a reviewer")}</option>
          ${S.REVIEWERS.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("")}
        </select>
        <span class="r-error" id="ps-reviewer-error"></span>
      </div>
      <div class="r-actions"><button class="r-btn" type="submit">${U("ส่งให้ผู้รีวิว", "Send to reviewer")}</button></div>
    </form>
    <form class="r-form" id="ps-return" novalidate>
      <h3>${U("ไม่ผ่าน: ตีกลับ", "Return to author")}</h3>
      <div class="r-field">
        <label for="ps-reason">${U("เหตุผลที่ตีกลับ", "Reason for returning")}</label>
        <textarea id="ps-reason" required aria-describedby="ps-reason-error"></textarea>
        <span class="r-error" id="ps-reason-error"></span>
      </div>
      <div class="r-actions"><button class="r-btn danger" type="submit">${U("ตีกลับบทความ", "Return paper")}</button></div>
    </form>`;

  function renderPanel() {
    const p = openId && S.get(openId);
    panel.hidden = !p;
    if (!p) { panel.innerHTML = ""; return; }
    const file = p.file || {};
    const info = [
      [U("สถานะ", "Status"), badge(p.status)],
      [U("หมวด", "Category"), esc(S.label(S.CATEGORY, p.category))],
      [U("ผู้เขียน", "Authors"), (p.authors || []).map((a) => esc(a.affiliation ? `${a.name} (${a.affiliation})` : a.name)).join("<br>")],
      [U("อีเมลติดต่อ", "Contact email"), esc(p.contactEmail)],
      [U("วันที่ส่ง", "Submitted"), esc(S.date(p.createdAt))],
      [U("บทคัดย่อ", "Abstract"), esc(p.abstract)],
      [U("ชื่อไฟล์", "File name"), esc(file.name || "-")],
      [U("ขนาดไฟล์", "File size"), size(file.size)]
    ];
    if (p.reviewer) info.push([U("ผู้รีวิว", "Reviewer"), esc(reviewerName(p.reviewer))]);
    if (p.scanNote) info.push([U("เหตุผลที่ตีกลับ", "Return reason"), esc(p.scanNote)]);
    panel.innerHTML = `
      <h2 id="ps-title" tabindex="-1">${esc(p.id)}: ${esc(p.title)}</h2>
      <dl class="ps-info">${info.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
      ${p.status === "submitted" ? `<div class="ps-actions">${actions()}</div>` : ""}
      <div class="r-actions"><button type="button" class="r-btn secondary" id="ps-close">${U("ปิด", "Close")}</button></div>`;
  }

  function open(id) {
    openId = id;
    msg.textContent = "";
    msg.classList.remove("error");
    renderPanel();
    if ($("ps-title")) $("ps-title").focus();
  }

  function close() {
    const btn = rows.querySelector(`[data-id="${CSS.escape(openId || "")}"]`);
    openId = null;
    renderPanel();
    (btn || filter).focus();
  }

  function save(patch, note, done) {
    msg.classList.remove("error");
    try {
      // another tab may have handled this paper since the panel was opened
      if ((S.get(openId) || {}).status !== "submitted") throw new Error(U("บทความนี้ถูกดำเนินการไปแล้ว", "This paper has already been processed."));
      S.update(openId, patch, note);
      msg.textContent = done;
    } catch (e) {
      msg.classList.add("error");
      msg.textContent = U("บันทึกไม่สำเร็จ: ", "Could not save: ") + e.message;
    }
    renderList();
    renderPanel();
    if ($("ps-title")) $("ps-title").focus();
  }

  function required(field, message) {
    const ok = field.value.trim() !== "";
    field.setAttribute("aria-invalid", String(!ok));
    $(field.id + "-error").textContent = ok ? "" : message;
    if (!ok) field.focus();
    return ok;
  }

  panel.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.target.id === "ps-assign") {
      const field = $("ps-reviewer");
      if (!required(field, U("กรุณาเลือกผู้รีวิว", "Please choose a reviewer."))) return;
      save({ status: "assigned", reviewer: field.value }, "",
        U(`ส่ง ${openId} ให้ ${reviewerName(field.value)} แล้ว`, `${openId} sent to ${reviewerName(field.value)}.`));
    } else {
      const field = $("ps-reason");
      if (!required(field, U("กรุณาระบุเหตุผล", "Please enter a reason."))) return;
      const reason = field.value.trim();
      save({ status: "returned", scanNote: reason }, reason, U(`ตีกลับ ${openId} แล้ว`, `${openId} returned.`));
    }
  });
  panel.addEventListener("click", (e) => { if (e.target.id === "ps-close") close(); });
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  rows.addEventListener("click", (e) => { const b = e.target.closest(".ps-open"); if (b) open(b.dataset.id); });
  filter.addEventListener("change", renderList);

  renderList();
})();
