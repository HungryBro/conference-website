// NEW-07: send the camera-ready file of an accepted paper. The backend checks code + email, the result and the deadline.
(function () {
  const S = window.ReviewStore, U = S.U;
  const $ = (id) => document.getElementById(id);
  const form = $("cr-form"), code = $("cr-code"), email = $("cr-email"), file = $("cr-file"), result = $("cr-result");
  const button = form.querySelector('[type="submit"]');

  const checkCode = () => (code.value.trim() ? "" : U("กรุณากรอกรหัสบทความ", "Enter your paper code."));
  const checkEmail = () => (email.value.trim() && email.validity.valid ? "" : U("กรุณากรอกอีเมลให้ถูกต้อง", "Enter a valid email address."));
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
  for (const [el, check] of [[code, checkCode], [email, checkEmail]])
    el.addEventListener("input", () => { if (el.getAttribute("aria-invalid") === "true") show(el, check()); });
  file.addEventListener("change", () => show(file, file.files.length ? checkFile() : ""));

  const ERR = {
    closed: U("เลยกำหนดส่งฉบับสมบูรณ์แล้ว", "The camera-ready deadline has passed."),
    not_found: U("ไม่พบบทความที่ตรงกับรหัสและอีเมลนี้", "No paper matches this code and email.")
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    result.textContent = "";
    result.classList.remove("error");
    const bad = [[code, checkCode()], [email, checkEmail()], [file, checkFile()]].filter(([el, msg]) => !show(el, msg));
    if (bad.length) return bad[0][0].focus();

    try {
      const f = file.files[0];
      const r = await S.busy(button, U("กำลังอัปโหลด กรุณาอย่าปิดหน้านี้…", "Uploading. Please keep this page open…"), async () =>
        S.post("cameraReady", { id: code.value.trim(), email: email.value.trim(), fileName: f.name, fileBase64: await S.readFile(f) }));
      form.reset();
      result.innerHTML = `${U("ได้รับฉบับสมบูรณ์แล้ว", "Final version received")}: <strong>${S.esc(r.id)}</strong> · ${S.esc(r.cameraFileName)}
        · ${S.esc(S.date(r.cameraAt))} · <span class="r-badge" data-status="camera_ready">${S.esc(S.label(S.STATUS, "camera_ready"))}</span>`;
    } catch (err) {
      result.classList.add("error");
      result.textContent = ERR[err.code] || err.message;
    }
    result.focus();
  });
  button.disabled = false;
})();
