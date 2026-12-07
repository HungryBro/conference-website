// NEW-07: attach the camera-ready file to an accepted paper (mock until the API exists).
(function () {
  const S = window.ReviewStore;
  const U = (th, en) => (S.lang === "en" ? en : th);
  const $ = (id) => document.getElementById(id);
  const form = $("cr-form"), pick = $("cr-pick"), code = $("cr-code"), file = $("cr-file"), result = $("cr-result");
  const eligible = (p) => p.status === "result_sent" && ["accept", "minor", "major"].includes(p.review?.decision);

  function fillPick() {
    pick.length = 1; // keep the placeholder
    for (const p of S.list().filter(eligible)) pick.add(new Option(`${p.id} · ${p.title}`, p.id));
  }

  function checkCode() {
    const id = code.value.trim().toUpperCase();
    if (!id) return U("กรุณากรอกรหัสบทความ", "Enter your paper code.");
    const p = S.get(id);
    if (!p) return U(`ไม่พบบทความรหัส ${id}`, `No paper with code ${id}.`);
    if (p.status === "camera_ready") return U(`บทความ ${id} ส่งฉบับสมบูรณ์แล้ว`, `A final version for ${id} was already received.`);
    if (!eligible(p)) return U(`บทความ ${id} ยังส่งฉบับสมบูรณ์ไม่ได้ ต้องได้รับผลการพิจารณาว่ารับหรือให้แก้ไขก่อน`, `${id} cannot upload a final version. It needs a sent result of accept or revision first.`);
    return "";
  }
  function checkFile() {
    const f = file.files[0];
    const msg = S.checkFile(f, ["pdf", "doc", "docx"], 10);
    return msg && f ? U(`ใช้ไฟล์ "${f.name}" ไม่ได้: `, `Cannot use "${f.name}": `) + msg : msg;
  }
  function show(el, msg) {
    el.setAttribute("aria-invalid", String(!!msg));
    $(el.id + "-err").textContent = msg;
    return !msg;
  }

  pick.addEventListener("change", () => { if (pick.value) { code.value = pick.value; show(code, ""); } });
  code.addEventListener("input", () => { pick.value = ""; if (code.getAttribute("aria-invalid") === "true") show(code, checkCode()); });
  file.addEventListener("change", () => show(file, file.files.length ? checkFile() : ""));

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    result.textContent = "";
    result.classList.remove("error");
    const codeOk = show(code, checkCode()), fileOk = show(file, checkFile());
    if (!codeOk) return code.focus();
    if (!fileOk) return file.focus();

    let paper;
    try {
      paper = S.update(code.value.trim().toUpperCase(),
        { cameraReady: { ...S.fileMeta(file.files[0]), at: new Date().toISOString() }, status: "camera_ready" });
    } catch (err) {
      result.classList.add("error");
      result.textContent = U("บันทึกไม่สำเร็จ กรุณาลองใหม่ (เบราว์เซอร์อาจปิดการเก็บข้อมูล)", "Could not save. Try again (browser storage may be blocked or full).");
      return result.focus();
    }
    form.reset();
    form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    fillPick();
    result.innerHTML = `${U("ได้รับฉบับสมบูรณ์แล้ว", "Final version received")}: <strong>${S.esc(paper.id)}</strong> · ${S.esc(paper.cameraReady.name)}
      · ${S.esc(S.date(paper.cameraReady.at))} · <span class="r-badge" data-status="${S.esc(paper.status)}">${S.esc(S.label(S.STATUS, paper.status))}</span>`;
    result.focus();
  });

  fillPick();
  form.querySelector('[type="submit"]').disabled = false;
})();
