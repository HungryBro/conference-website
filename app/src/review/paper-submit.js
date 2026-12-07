// NEW-02: paper submission form. Browser logic: src/js/paper-submit.js
module.exports = ({ U, note }) => {
  const req = '<span class="req" aria-hidden="true">*</span>';
  const field = (id, label, control, hint = "") => `
    <div class="r-field">
      <label for="${id}">${label} ${req}</label>
      ${control(`id="${id}" required aria-describedby="${hint ? `${id}-hint ` : ""}${id}-err"`)}
      ${hint ? `<span class="r-hint" id="${id}-hint">${hint}</span>` : ""}
      <span class="r-error" id="${id}-err"></span>
    </div>`;
  // __N__ is replaced with a running number by the browser script
  const author = `
    <fieldset class="ps-author">
      <legend></legend>
      ${field("author-__N__-name", U("ชื่อ-นามสกุล", "Full name"), (a) => `<input type="text" data-key="name" autocomplete="off" ${a}>`)}
      ${field("author-__N__-email", U("อีเมล", "Email"), (a) => `<input type="email" data-key="email" autocomplete="off" ${a}>`)}
      ${field("author-__N__-affiliation", U("สังกัด", "Affiliation"), (a) => `<input type="text" data-key="affiliation" autocomplete="off" ${a}>`)}
      <div class="r-actions"><button type="button" class="r-btn secondary ps-remove">${U("ลบผู้เขียนคนนี้", "Remove this author")}</button></div>
    </fieldset>`;
  // option values match ReviewStore.CATEGORY keys; labels are filled from the store in the browser
  return {
    intro: U("กรอกข้อมูลบทความและอัปโหลดไฟล์ PDF เพื่อส่งเข้าระบบพิจารณา", "Fill in your paper details and upload a PDF to send it for review."),
    html: `
    ${note(U("ระบบทดลอง: ข้อมูลเป็นข้อมูลตัวอย่าง (mock) เก็บไว้ในเบราว์เซอร์นี้เท่านั้น จนกว่าจะมี API จริง ไฟล์ไม่ได้ถูกส่งออกไปไหน", "Prototype: this is mock data kept only in this browser until the real API exists. Your file is not sent anywhere."))}
    <div class="r-msg" id="ps-result" role="status" tabindex="-1"></div>
    <form class="r-form" id="ps-form" novalidate>
      <p class="r-hint">${U("ช่องที่มี * ต้องกรอก", "Fields marked * are required.")}</p>
      ${field("ps-title", U("ชื่อบทความ", "Paper title"), (a) => `<input type="text" ${a}>`)}
      ${field("ps-abstract", U("บทคัดย่อ", "Abstract"), (a) => `<textarea rows="6" ${a}></textarea>`)}
      ${field("ps-category", U("หมวดหมู่", "Category"), (a) => `<select ${a}><option value="">${U("— เลือกหมวดหมู่ —", "— Choose a category —")}</option></select>`)}
      <h2>${U("ผู้เขียน", "Authors")}</h2>
      <div class="r-form" id="ps-authors"></div>
      <template id="ps-author-tpl">${author}</template>
      <div class="r-actions"><button type="button" class="r-btn secondary" id="ps-add">${U("+ เพิ่มผู้เขียน", "+ Add author")}</button></div>
      ${field("ps-contact", U("อีเมลติดต่อ", "Contact email"), (a) => `<input type="email" autocomplete="email" ${a}>`, U("ใช้ส่งผลการพิจารณา", "Review results are sent here."))}
      ${field("ps-file", U("ไฟล์บทความ", "Paper file"), (a) => `<input type="file" accept=".pdf,application/pdf" ${a}>`, U("เฉพาะไฟล์ .pdf ขนาดไม่เกิน 10 MB", ".pdf only, 10 MB maximum."))}
      <div class="r-actions"><button type="submit" class="r-btn" disabled>${U("ส่งบทความ", "Submit paper")}</button></div>
    </form>`
  };
};
