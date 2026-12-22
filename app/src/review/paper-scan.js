// NEW-03 quick scan. Reviewers are assigned on the admin page. Rows and the detail panel are rendered by src/js/paper-scan.js
module.exports = ({ U, gate }) => ({
  intro: U("ตรวจบทความเบื้องต้น แล้วตีกลับพร้อมเหตุผล หรือไปมอบหมายผู้รีวิวในหน้า Admin", "Screen each paper, then return it with a reason or assign reviewers on the admin page."),
  html: `
    ${gate({ title: U("เข้าสู่ระบบผู้จัดงาน", "Organizer sign-in"), hint: U("หน้านี้สำหรับผู้จัดงานเท่านั้น ใช้บัญชีเดียวกับหลังบ้านแอดมิน", "For organizers only. Use the same account as the admin page."), settings: true })}
    <div id="rs-app" hidden>
    <div class="r-field ps-filter">
      <label for="ps-filter">${U("กรองตามสถานะ", "Filter by status")}</label>
      <select id="ps-filter"><option value="">${U("ทุกสถานะ", "All statuses")}</option></select>
    </div>
    <div class="r-msg" id="ps-msg" role="status"></div>
    <div>
      <p class="r-hint" id="ps-count" aria-live="polite"></p>
      <div class="table-wrap" role="region" aria-label="${U("รายการบทความ", "Paper list")}" tabindex="0">
        <table class="ps-table">
          <thead><tr>
            <th scope="col">${U("รหัส", "Code")}</th>
            <th scope="col">${U("ชื่อบทความ", "Title")}</th>
            <th scope="col">${U("หมวด", "Category")}</th>
            <th scope="col">${U("วันที่ส่ง", "Submitted")}</th>
            <th scope="col">${U("สถานะ", "Status")}</th>
            <th scope="col">${U("ผู้รีวิว", "Reviewer")}</th>
          </tr></thead>
          <tbody id="ps-rows"></tbody>
        </table>
      </div>
    </div>
    <section id="ps-panel" aria-labelledby="ps-title" hidden></section>
    </div>`
});
