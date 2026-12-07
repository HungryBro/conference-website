// NEW-06: send review results (organizer) and check a result (author). Behaviour is in src/js/paper-results.js
module.exports = ({ U, note }) => ({
  intro: U("ผู้จัดงานตรวจและส่งผลการพิจารณา ผู้เขียนตรวจสอบผลของตัวเอง", "Organizers check and send review results. Authors look up their own result."),
  html: `
    ${note(U("หน้านี้ใช้ข้อมูลตัวอย่าง ยังไม่มีการส่งอีเมลจริง การส่งอีเมลเป็นงานของระบบหลังบ้าน (backend)", "This page uses sample data. No real email is sent: email delivery is a backend task."))}
    <div class="r-actions" role="group" aria-label="${U("เลือกมุมมอง", "Choose view")}">
      <button type="button" class="r-btn" data-view="organizer" aria-pressed="true">${U("ผู้จัดงาน", "Organizer")}</button>
      <button type="button" class="r-btn secondary" data-view="author" aria-pressed="false">${U("ผู้เขียน", "Author")}</button>
    </div>
    <div class="r-msg" id="pr-msg" role="status" tabindex="-1"></div>
    <div id="pr-organizer">
      <h2>${U("รอส่งผล", "Waiting to be sent")}</h2>
      <p class="r-hint">${U("ทีมยังไม่ได้ตัดสินใจว่าผู้เขียนจะเห็นชื่อผู้รีวิวหรือไม่ ค่าเริ่มต้นคือไม่แสดง", "The team has not yet decided whether authors see reviewer names. The default is hidden.")}</p>
      <div id="pr-reviewed" class="pr-list"></div>
      <h2>${U("บทความที่ถูกตีกลับ", "Returned papers")}</h2>
      <div id="pr-returned" class="pr-list"></div>
    </div>
    <div id="pr-author" hidden>
      <h2>${U("ตรวจสอบผลการพิจารณา", "Check your result")}</h2>
      <form class="r-form" id="pr-form" novalidate>
        <div class="r-field">
          <label for="pr-code">${U("รหัสบทความ", "Paper code")}</label>
          <input type="text" id="pr-code" autocomplete="off" required aria-describedby="pr-code-error">
          <span class="r-error" id="pr-code-error"></span>
        </div>
        <div class="r-field">
          <label for="pr-email">${U("อีเมลติดต่อ", "Contact email")}</label>
          <input type="email" id="pr-email" autocomplete="email" required aria-describedby="pr-email-error">
          <span class="r-error" id="pr-email-error"></span>
        </div>
        <div class="r-actions"><button type="submit" class="r-btn">${U("ตรวจสอบ", "Check")}</button></div>
      </form>
      <div id="pr-result"></div>
    </div>`
});
