// NEW-07: camera-ready upload. Browser logic: src/js/camera-ready.js
module.exports = ({ U }) => ({
  intro: U("ส่งบทความฉบับสมบูรณ์สำหรับบทความที่ได้รับผลการพิจารณาแล้ว", "Upload the final version of a paper that has received its review result."),
  html: `
    <div class="r-msg" id="cr-result" role="status" tabindex="-1"></div>
    <form class="r-form" id="cr-form" novalidate>
      <div class="r-field">
        <label for="cr-code">${U("รหัสบทความ", "Paper code")} <span class="req" aria-hidden="true">*</span></label>
        <input type="text" id="cr-code" required autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="cr-code-hint cr-code-err">
        <span class="r-hint" id="cr-code-hint">${U("รหัสที่ได้รับตอนส่งบทความ เช่น P-001", "The code you received when you submitted, e.g. P-001.")}</span>
        <span class="r-error" id="cr-code-err"></span>
      </div>
      <div class="r-field">
        <label for="cr-email">${U("อีเมลติดต่อ", "Contact email")} <span class="req" aria-hidden="true">*</span></label>
        <input type="email" id="cr-email" required autocomplete="email" aria-describedby="cr-email-hint cr-email-err">
        <span class="r-hint" id="cr-email-hint">${U("อีเมลเดียวกับที่ใช้ส่งบทความ", "The same email you used to submit the paper.")}</span>
        <span class="r-error" id="cr-email-err"></span>
      </div>
      <div class="r-field">
        <label for="cr-file">${U("ไฟล์ฉบับสมบูรณ์", "Final file")} <span class="req" aria-hidden="true">*</span></label>
        <input type="file" id="cr-file" required accept=".pdf,.doc,.docx" aria-describedby="cr-file-hint cr-file-err">
        <span class="r-hint" id="cr-file-hint">${U("เฉพาะ .pdf .doc .docx ขนาดไม่เกิน 10 MB", ".pdf .doc .docx only, 10 MB maximum.")}</span>
        <span class="r-error" id="cr-file-err" role="alert"></span>
      </div>
      <div class="r-actions"><button type="submit" class="r-btn" disabled>${U("ส่งฉบับสมบูรณ์", "Upload final version")}</button></div>
    </form>`
});
