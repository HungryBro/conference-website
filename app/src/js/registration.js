/** Registration form (BL-03). Validates, then saves to the Registrations sheet through the backend. */
(function () {
  const form = document.getElementById("rg-form");
  if (!form) return;
  const S = window.ReviewStore, T = S.U;
  const msg = document.getElementById("rg-msg");
  const paperField = document.getElementById("rg-paper-field");
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // only presenters (type 0) have a paper code
  form.addEventListener("change", (e) => { if (e.target.name === "type") paperField.hidden = e.target.value !== "0"; });

  function setErr(id, text, input) {
    document.getElementById(id).textContent = text;
    (input ? [input] : form.querySelectorAll(`[aria-describedby="${id}"]`)).forEach((el) => el.setAttribute("aria-invalid", text ? "true" : "false"));
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = form.elements;
    const data = { name: f.name.value.trim(), email: f.email.value.trim(), org: f.org.value.trim(),
      type: (form.querySelector('input[name="type"]:checked') || { dataset: {} }).dataset.name, paper: paperField.hidden ? "" : f.paper.value.trim(), hp: f.hp.value, note: f.note.value.trim() };
    const errs = [
      ["rg-name-err", f.name, data.name ? "" : T("กรุณากรอกชื่อ-นามสกุล", "Please enter your name.")],
      ["rg-email-err", f.email, !data.email ? T("กรุณากรอกอีเมล", "Please enter your email.") : EMAIL.test(data.email) ? "" : T("รูปแบบอีเมลไม่ถูกต้อง", "Email format is not valid.")],
      ["rg-org-err", f.org, data.org ? "" : T("กรุณากรอกสังกัด", "Please enter your affiliation.")],
      ["rg-type-err", null, data.type ? "" : T("กรุณาเลือกประเภทผู้เข้าร่วม", "Please choose a participant type.")]
    ];
    errs.forEach(([id, input, text]) => setErr(id, text, input));
    const first = errs.find((x) => x[2]);
    if (first) { (first[1] || form.querySelector('input[name="type"]')).focus(); return; }

    msg.textContent = "";
    msg.classList.remove("error");
    try {
      const r = await S.busy(form.querySelector('[type="submit"]'), T("กำลังส่ง…", "Sending…"), () => S.post("register", data));
      form.reset(); paperField.hidden = true;
      msg.textContent = T(`ลงทะเบียนแล้ว เลขที่ลงทะเบียนของคุณคือ ${r.id}`, `You are registered. Your registration number is ${r.id}.`);
    } catch (err) {
      if (err.code === "already_registered") { setErr("rg-email-err", err.message, f.email); f.email.focus(); return; }
      msg.classList.add("error");
      msg.textContent = err.message;
    }
    msg.focus();
  });
})();
