// NEW-02: validate and save a submission through ReviewStore (mock until the API exists).
(function () {
  const S = window.ReviewStore;
  const U = (th, en) => (S.lang === "en" ? en : th);
  const $ = (id) => document.getElementById(id);
  const form = $("ps-form"), authors = $("ps-authors"), result = $("ps-result");
  let seq = 0;

  for (const key of Object.keys(S.CATEGORY)) $("ps-category").add(new Option(S.label(S.CATEGORY, key), key));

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

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    result.textContent = "";
    result.classList.remove("error");
    const bad = [...form.querySelectorAll("[required]")].filter((el) => !show(el));
    if (bad.length) return bad[0].focus();

    let paper;
    try {
      paper = S.add({
        title: $("ps-title").value.trim(),
        abstract: $("ps-abstract").value.trim(),
        category: $("ps-category").value,
        authors: [...authors.querySelectorAll(".ps-author")].map((row) =>
          Object.fromEntries([...row.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el.value.trim()]))),
        contactEmail: $("ps-contact").value.trim(),
        file: S.fileMeta($("ps-file").files[0])
      });
    } catch (err) {
      result.classList.add("error");
      result.textContent = U("บันทึกไม่สำเร็จ กรุณาลองใหม่ (เบราว์เซอร์อาจปิดการเก็บข้อมูล)", "Could not save. Try again (browser storage may be blocked or full).");
      return result.focus();
    }
    form.reset();
    authors.textContent = "";
    addAuthor();
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    result.innerHTML = `${U("ส่งบทความแล้ว รหัสบทความของคุณคือ", "Paper submitted. Your paper code is")} <strong class="ps-code">${S.esc(paper.id)}</strong>
      · ${U("สถานะ", "Status")}: <span class="r-badge" data-status="${S.esc(paper.status)}">${S.esc(S.label(S.STATUS, paper.status))}</span>`;
    result.focus();
  });

  addAuthor();
  form.querySelector('[type="submit"]').disabled = false;
})();
