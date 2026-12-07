// NEW-08: paper list by category with CSV export. Rows are filled by src/js/paper-report.js.
module.exports = ({ U, note }) => ({
  intro: U("รายการบทความทั้งหมดแยกตามหมวดหมู่ กรองตามสถานะ และส่งออกเป็นไฟล์ CSV",
    "All papers by category. Filter by status and export to CSV."),
  html: `
    ${note(U("รหัสบทความในหน้านี้เป็นรหัสตัวอย่าง การออกรหัสที่ไม่ซ้ำกันเป็นงานของระบบหลังบ้าน (backend)",
      "Paper codes on this page are sample codes. Generating unique codes is a backend task."))}
    <ul class="pr-counts" id="pr-counts" aria-label="${U("จำนวนบทความต่อหมวดหมู่", "Papers per category")}"></ul>
    <div class="pr-controls">
      <div class="r-field"><label for="pr-category">${U("หมวดหมู่", "Category")}</label>
        <select id="pr-category"><option value="">${U("ทุกหมวดหมู่", "All categories")}</option></select></div>
      <div class="r-field"><label for="pr-status">${U("สถานะ", "Status")}</label>
        <select id="pr-status"><option value="">${U("ทุกสถานะ", "All statuses")}</option></select></div>
      <div class="r-actions">
        <button type="button" class="r-btn" id="pr-export">${U("ส่งออก CSV", "Export CSV")}</button>
        <button type="button" class="r-btn secondary" id="pr-print">${U("พิมพ์", "Print")}</button>
      </div>
    </div>
    <p class="r-hint" id="pr-total" role="status"></p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${U("ตารางบทความ", "Paper table")}">
      <table class="pr-table">
        <thead><tr>${[U("รหัส", "Code"), U("ชื่อบทความ", "Title"), U("ผู้เขียน", "Authors"), U("หมวดหมู่", "Category"), U("สถานะ", "Status"), U("ผลการพิจารณา", "Decision")]
          .map((x) => `<th scope="col">${x}</th>`).join("")}</tr></thead>
        <tbody id="pr-rows"></tbody>
      </table>
    </div>
    <p class="r-mock">${U("ข้อมูลตัวอย่าง (mock) เก็บในเบราว์เซอร์นี้เท่านั้น", "Mock data, stored in this browser only.")}</p>`
});
