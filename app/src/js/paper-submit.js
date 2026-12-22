// NEW-02: validate a submission and send it to the backend. The form only opens inside the submission window set in /admin/.
(function () {
  const S = window.ReviewStore;
  const U = S.U;
  const $ = (id) => document.getElementById(id);
  const form = $("ps-form"), authors = $("ps-authors"), result = $("ps-result");
  const banner = $("ps-window"), button = form.querySelector('[type="submit"]');
  let seq = 0, isOpen = false, sending = false;

  function applyWindow(c) {
    const s = c.settings || {};
    isOpen = c.status === "open";
    const text = isOpen
      ? U("เปิดรับบทความ", "Submissions are open") + (s.submission_deadline ? U(" ถึง ", " until ") + S.date(s.submission_deadline) : "")
      : c.status === "upcoming" ? U("ระบบจะเปิดรับบทความ ", "Submissions open on ") + S.date(s.submission_opens)
      : c.status === "closed" ? U("ปิดรับบทความแล้ว เมื่อ ", "Submissions closed on ") + S.date(s.submission_deadline)
      : U("ยังไม่กำหนดวันเปิดรับบทความ", "The submission dates have not been set yet.");
    if (banner.textContent !== text) banner.textContent = text; // same text again would be read aloud every 15 seconds
    banner.classList.toggle("error", !isOpen);
    button.disabled = !isOpen || sending;
  }
  S.ready.then((c) => {
    for (const key of Object.keys(S.CATEGORY)) $("ps-category").add(new Option(S.label(S.CATEGORY, key), key));
    applyWindow(c);
    window.CPE_ONCHANGE(applyWindow); // live.js checks again every 15 seconds
  }).catch((err) => { banner.classList.add("error"); banner.textContent = err.message; });

  function renumber() {
    const rows = authors.querySelectorAll(".ps-author");
    rows.forEach((row, i) => {
      row.querySelector("legend").textContent = U("ผู้เขียนคนที่ ", "Author ") + (i + 1);
      row.querySelector(".ps-remove").parentElement.hidden = rows.length === 1;
    });
  }
  function addAuthor() {
    authors.insertAdjacentHTML("beforeend", $("ps-author-tpl").innerHTML.replaceAll("__N__", ++seq));
    renumber();
    return authors.lastElementChild;
  }
  $("ps-add").addEventListener("click", () => addAuthor().querySelector("input").focus());
  authors.addEventListener("click", (e) => {
    const btn = e.target.closest(".ps-remove");
    if (!btn) return;
    btn.closest(".ps-author").remove();
    renumber();
    $("ps-add").focus();
  });

  function check(el) {
    if (el.type === "file") return S.checkFile(el.files[0], ["pdf"], 10);
    if (!el.value.trim()) return U("กรุณากรอกข้อมูลช่องนี้", "This field is required.");
    // type=email alone accepts "a@b", so also require a dot in the domain
    if (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) return U("รูปแบบอีเมลไม่ถูกต้อง เช่น name@example.com", "Enter a valid email, e.g. name@example.com");
    return "";
  }
  function show(el) {
    const msg = check(el);
    el.setAttribute("aria-invalid", String(!!msg));
    $(el.id + "-err").textContent = msg;
    return !msg;
  }
  // wrong file type/size is reported right away; other fields re-check only after an error was shown
  form.addEventListener("change", (e) => { if (e.target.type === "file" && e.target.files.length) show(e.target); });
  form.addEventListener("input", (e) => { if (e.target.getAttribute("aria-invalid") === "true") show(e.target); });

  // The backend keeps authors and affiliations as text; ReviewStore.parseAuthors() reads this format back.
  function authorText() {
    const rows = [...authors.querySelectorAll(".ps-author")].map((row) =>
      Object.fromEntries([...row.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, S.plain(el.value)])));
    return { authors: rows.map((a) => `${a.name} <${a.email}>`).join("; "), affiliation: rows.map((a) => a.affiliation).join("; ") };
  }
  function showError(text) {
    result.classList.add("error");
    result.textContent = text;
    result.focus();
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isOpen || sending) return;
    result.textContent = "";
    result.classList.remove("error");
    const bad = [...form.querySelectorAll("[required]")].filter((el) => !show(el));
    if (bad.length) return bad[0].focus();

    const who = authorText();
    if (who.authors.length > 500 || who.affiliation.length > 300) return showError(U("รายชื่อหรือสังกัดผู้เขียนยาวเกินไป กรุณาย่อให้สั้นลง", "The author names or affiliations are too long. Please shorten them."));

    let paper;
    sending = true;
    try {
      paper = await S.busy(button, U("กำลังส่ง กรุณาอย่าปิดหน้านี้…", "Sending. Please keep this page open…"), async () => S.post("submit", {
        ...who, title: $("ps-title").value.trim(), abstract: $("ps-abstract").value.trim(), category: $("ps-category").value,
        email: $("ps-contact").value.trim(), hp: form.elements.hp.value,
        fileName: $("ps-file").files[0].name, fileBase64: await S.readFile($("ps-file").files[0])
      }));
    } catch (err) {
      if (err.code === "closed") window.CPE_REFRESH().catch(() => {});
      return showError(err.code === "closed" ? U("ปิดรับบทความแล้ว", "Submissions are closed.") : err.message);
    } finally {
      sending = false;
      button.disabled = !isOpen;
    }
    form.reset();
    authors.textContent = "";
    addAuthor();
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    result.innerHTML = `${U("ส่งบทความแล้ว รหัสบทความของคุณคือ", "Paper submitted. Your paper code is")} <strong class="ps-code">${S.esc(paper.id)}</strong>
      · ${U("สถานะ", "Status")}: <span class="r-badge" data-status="submitted">${S.esc(S.label(S.STATUS, "submitted"))}</span><br>${paper.emailSent
        ? U("ส่งอีเมลยืนยันให้แล้ว ใช้รหัสนี้กับอีเมลติดต่อเพื่อตรวจสอบผล", "A confirmation email is on its way. Use this code with your contact email to check the result.")
        : U("ส่งอีเมลยืนยันไม่สำเร็จ กรุณาจดรหัสนี้ไว้ ใช้คู่กับอีเมลติดต่อเพื่อตรวจสอบผล", "The confirmation email could not be sent. Please write this code down: you need it with your contact email to check the result.")}`;
    result.focus();
  });

  addAuthor();
})();
