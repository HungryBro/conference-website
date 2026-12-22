/* NEW-03 quick scan. Reviewers are assigned on the admin page. Organizers only: data loads after sign-in. */
(function () {
  const S = window.ReviewStore, O = S.organizer, esc = S.esc, U = S.U;
  const $ = (id) => document.getElementById(id);
  const filter = $("ps-filter"), rows = $("ps-rows"), panel = $("ps-panel"), msg = $("ps-msg");
  let openId = null;

  const reviewerNames = (p) => p.reviewers.map((r) => r.name).join(", ") || "-";
  const badge = (status) => `<span class="r-badge" data-status="${esc(status)}">${esc(S.label(S.STATUS, status))}</span>`;

  for (const key of Object.keys(S.STATUS)) filter.add(new Option(S.label(S.STATUS, key), key));

  function renderList() {
    const all = O.list().reverse(); // newest first
    const shown = all.filter((p) => !filter.value || p.status === filter.value);
    $("ps-count").textContent = U(`แสดง ${shown.length} จาก ${all.length} บทความ`, `Showing ${shown.length} of ${all.length} papers`);
    rows.innerHTML = shown.map((p) => `
      <tr>
        <td><button type="button" class="r-btn secondary ps-open" data-id="${esc(p.id)}" aria-label="${esc(U("เปิดบทความ ", "Open paper ") + p.id)}">${esc(p.id)}</button></td>
        <td class="ps-title">${esc(p.title)}</td>
        <td>${esc(S.label(S.CATEGORY, p.category))}</td>
        <td>${esc(S.date(p.createdAt))}</td>
        <td>${badge(p.status)}</td>
        <td>${esc(reviewerNames(p))}</td>
      </tr>`).join("") || `<tr><td colspan="6">${U("ไม่มีบทความในสถานะนี้", "No papers with this status.")}</td></tr>`;
  }

  // Assigning is done in one place: the admin page (several reviewers, due date, reminders, withdrawing).
  const assignLink = (p) => `
    <div class="r-form">
      <h3>${p.reviewers.length ? U("จัดการผู้รีวิว", "Manage reviewers") : U("ผ่าน: มอบหมายผู้รีวิว", "Pass: assign reviewers")}</h3>
      <p class="r-hint">${U("เลือกผู้รีวิว ตั้งกำหนดส่ง เตือน หรือถอนผู้รีวิวได้ในหน้า Admin", "Choose reviewers, set the due date, send reminders or withdraw a reviewer on the admin page.")}</p>
      <div class="r-actions"><a class="r-btn" href="${esc(document.body.dataset.admin)}#paper=${esc(p.id)}">${U("มอบหมายในหน้า Admin", "Open in Admin")}</a></div>
    </div>`;
  const returnForm = () => `
    <form class="r-form" id="ps-return" novalidate>
      <h3>${U("ไม่ผ่าน: ตีกลับ", "Return to author")}</h3>
      <div class="r-field">
        <label for="ps-reason">${U("เหตุผลที่ตีกลับ", "Reason for returning")}</label>
        <textarea id="ps-reason" maxlength="2000" required aria-describedby="ps-reason-error"></textarea>
        <span class="r-hint">${U("ระบบจะส่งเหตุผลนี้ให้ผู้เขียนทางอีเมล", "This reason is emailed to the author.")}</span>
        <span class="r-error" id="ps-reason-error"></span>
      </div>
      <div class="r-actions"><button class="r-btn danger" type="submit">${U("ตีกลับบทความ", "Return paper")}</button></div>
    </form>`;

  function renderPanel() {
    const p = openId && O.get(openId);
    panel.hidden = !p;
    if (!p) { panel.innerHTML = ""; return; }
    const info = [
      [U("สถานะ", "Status"), badge(p.status)],
      [U("หมวด", "Category"), esc(S.label(S.CATEGORY, p.category))],
      [U("ผู้เขียน", "Authors"), (p.authors || []).map((a) => esc(a.affiliation ? `${a.name} (${a.affiliation})` : a.name)).join("<br>")],
      [U("อีเมลติดต่อ", "Contact email"), esc(p.contactEmail)],
      [U("วันที่ส่ง", "Submitted"), esc(S.date(p.createdAt))],
      [U("บทคัดย่อ", "Abstract"), esc(p.abstract)],
      [U("ชื่อไฟล์", "File name"), esc(p.fileName || "-")],
      [U("จำนวนหน้า (ประมาณ)", "Pages (estimate)"), esc(p.pages || "-")]
    ];
    if (p.reviewers.length) info.push([U("ผู้รีวิว", "Reviewer"), p.reviewers.map((r) =>
      esc(`${r.name} · ${r.status === "done" ? U("ส่งผลแล้ว", "review sent") : U("รอผล", "waiting")}${r.dueDate ? U(" · กำหนด ", " · due ") + S.date(r.dueDate) : ""}`)).join("<br>")]);
    if (p.scanNote) info.push([U("เหตุผลที่ตีกลับ", "Return reason"), esc(p.scanNote)]);
    panel.innerHTML = `
      <h2 id="ps-title" tabindex="-1">${esc(p.id)}: ${esc(p.title)}</h2>
      <dl class="ps-info">${info.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
      ${["submitted", "assigned"].includes(p.status) ? `<div class="ps-actions">${assignLink(p)}${p.status === "submitted" ? returnForm() : ""}</div>` : ""}
      <div class="r-actions">${p.fileName ? `<button type="button" class="r-btn" id="ps-download">${U("ดาวน์โหลดบทความ", "Download paper")}</button>` : ""}<button type="button" class="r-btn secondary" id="ps-close">${U("ปิด", "Close")}</button></div>`;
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

  async function save(button, allowed, work, done) {
    msg.textContent = "";
    msg.classList.remove("error");
    try {
      await S.busy(button, U("กำลังบันทึก…", "Saving…"), async () => {
        // another organizer may have handled this paper since the list was loaded
        await O.refresh();
        if (!allowed.includes((O.get(openId) || {}).status)) throw new Error(U("บทความนี้ถูกดำเนินการไปแล้ว", "This paper has already been processed."));
        await work();
      });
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
    const button = e.target.querySelector('[type="submit"]');
    const field = $("ps-reason");
    if (!required(field, U("กรุณาระบุเหตุผล", "Please enter a reason."))) return;
    save(button, ["submitted"], () => O.returnPaper(openId, field.value.trim()), U(`ตีกลับ ${openId} แล้ว`, `${openId} returned.`));
  });
  panel.addEventListener("click", (e) => {
    if (e.target.id === "ps-close") close();
    if (e.target.id === "ps-download") S.busy(e.target, U("กำลังโหลด…", "Downloading…"), () => O.download(openId)).catch((err) => { msg.classList.add("error"); msg.textContent = err.message; });
  });
  panel.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  rows.addEventListener("click", (e) => { const b = e.target.closest(".ps-open"); if (b) open(b.dataset.id); });
  filter.addEventListener("change", renderList);

  S.gate("admin", () => S.ready.catch(() => {}).then(() => { renderList(); renderPanel(); }));
})();
