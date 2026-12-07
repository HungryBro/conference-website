// NEW-03 quick scan + NEW-04 assign to reviewer. Rows and the detail panel are rendered by src/js/paper-scan.js
module.exports = ({ U }) => ({
  intro: U("ตรวจบทความเบื้องต้น แล้วตีกลับพร้อมเหตุผล หรือส่งต่อให้ผู้รีวิว", "Screen each paper, then return it with a reason or assign it to a reviewer."),
  html: `
    <p class="r-mock">${U("ข้อมูลตัวอย่าง เก็บไว้ในเบราว์เซอร์นี้เท่านั้น", "Sample data, stored in this browser only.")}</p>
    <noscript><p class="r-msg error">${U("หน้านี้ต้องเปิดใช้ JavaScript", "This page needs JavaScript.")}</p></noscript>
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
    <section id="ps-panel" aria-labelledby="ps-title" hidden></section>`
});
