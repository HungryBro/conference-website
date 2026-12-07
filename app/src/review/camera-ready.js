// NEW-07: camera-ready upload. Browser logic: src/js/camera-ready.js
module.exports = ({ U, note }) => ({
  intro: U("ส่งบทความฉบับสมบูรณ์สำหรับบทความที่ได้รับผลการพิจารณาแล้ว", "Upload the final version of a paper that has received its review result."),
  html: `
    ${note(U("ระบบทดลอง: ข้อมูลเป็นข้อมูลตัวอย่าง (mock) เก็บไว้ในเบราว์เซอร์นี้เท่านั้น จนกว่าจะมี API จริง ไฟล์ไม่ได้ถูกส่งออกไปไหน การตรวจชนิดไฟล์ในหน้านี้เป็นการตรวจเบื้องต้น ระบบหลังบ้าน (backend) ต้องตรวจชนิดไฟล์ซ้ำอีกครั้ง", "Prototype: this is mock data kept only in this browser until the real API exists. Your file is not sent anywhere. The file type check on this page is only a first check; the backend must check the file type again."))}
    <div class="r-msg" id="cr-result" role="status" tabindex="-1"></div>
    <form class="r-form" id="cr-form" novalidate>
      <div class="r-field">
        <label for="cr-pick">${U("เลือกจากบทความที่ส่งฉบับสมบูรณ์ได้", "Pick a paper that is ready for its final version")}</label>
        <select id="cr-pick"><option value="">${U("— เลือกบทความ —", "— Choose a paper —")}</option></select>
      </div>
      <div class="r-field">
        <label for="cr-code">${U("รหัสบทความ", "Paper code")} <span class="req" aria-hidden="true">*</span></label>
        <input type="text" id="cr-code" required autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="cr-code-hint cr-code-err">
        <span class="r-hint" id="cr-code-hint">${U("พิมพ์รหัสเอง หรือเลือกจากรายการด้านบน เช่น SEC-001", "Type the code or pick it above, e.g. SEC-001.")}</span>
        <span class="r-error" id="cr-code-err"></span>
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
