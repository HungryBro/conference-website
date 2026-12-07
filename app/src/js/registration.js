/**
 * Registration form (BL-03). Validates, then saves to localStorage.
 * shortcut: localStorage only, no real sign-up; replace save() with a fetch() to the backend API when it exists.
 */
(function () {
  const form = document.getElementById("rg-form");
  if (!form) return;
  const KEY = "icc-registration-v1";
  const en = document.documentElement.lang === "en";
  const T = (th, e) => (en ? e : th);
  const msg = document.getElementById("rg-msg");
  const paperField = document.getElementById("rg-paper-field");
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  // only presenters (type 0) have a paper code
  form.addEventListener("change", (e) => { if (e.target.name === "type") paperField.hidden = e.target.value !== "0"; });

  function setErr(id, text, input) {
    document.getElementById(id).textContent = text;
    (input ? [input] : form.querySelectorAll(`[aria-describedby="${id}"]`)).forEach((el) => el.setAttribute("aria-invalid", text ? "true" : "false"));
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = form.elements;
    const data = { name: f.name.value.trim(), email: f.email.value.trim(), org: f.org.value.trim(),
      type: (form.querySelector('input[name="type"]:checked') || {}).value, paper: f.paper.value.trim(), note: f.note.value.trim() };
    const errs = [
      ["rg-name-err", f.name, data.name ? "" : T("กรุณากรอกชื่อ-นามสกุล", "Please enter your name.")],
      ["rg-email-err", f.email, !data.email ? T("กรุณากรอกอีเมล", "Please enter your email.") : EMAIL.test(data.email) ? "" : T("รูปแบบอีเมลไม่ถูกต้อง", "Email format is not valid.")],
      ["rg-org-err", f.org, data.org ? "" : T("กรุณากรอกสังกัด", "Please enter your affiliation.")],
      ["rg-type-err", null, data.type != null ? "" : T("กรุณาเลือกประเภทผู้เข้าร่วม", "Please choose a participant type.")]
    ];
    errs.forEach(([id, input, text]) => setErr(id, text, input));
    const first = errs.find((x) => x[2]);
    if (first) { (first[1] || form.querySelector('input[name="type"]')).focus(); return; }

    let list = [];
    try { list = JSON.parse(localStorage.getItem(KEY)) || []; } catch (err) { list = []; }
    if (list.some((r) => r.email.toLowerCase() === data.email.toLowerCase())) {
      setErr("rg-email-err", T("อีเมลนี้ลงทะเบียนแล้ว", "This email is already registered."), f.email); f.email.focus(); return;
    }
    const id = "REG-" + String(list.length + 1).padStart(3, "0");
    list.push({ id, ...data, at: new Date().toISOString() });
    localStorage.setItem(KEY, JSON.stringify(list));
    form.reset(); paperField.hidden = true;
    msg.textContent = T(`ลงทะเบียนแล้ว เลขที่ลงทะเบียนของคุณคือ ${id}`, `You are registered. Your registration number is ${id}.`);
    msg.focus();
  });
})();
