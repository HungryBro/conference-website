// Reviewer page (NEW-05). Static shell; src/js/reviewer.js fills it from ReviewStore.
module.exports = ({ U, note }) => ({
  intro: U("อ่านบทความที่ได้รับมอบหมาย ให้คะแนนตามเกณฑ์ 6 ข้อ แล้วส่งผลการพิจารณาพร้อมความเห็นและลงชื่อ",
    "Read the papers assigned to you, score them on 6 criteria, then send a decision with signed comments."),
  html: `
    ${note(U("เข้าสู่ระบบจำลอง: เลือกชื่อผู้รีวิวได้เลยโดยไม่ต้องใช้รหัสผ่าน ข้อมูลทั้งหมดเป็นข้อมูลตัวอย่างที่เก็บในเบราว์เซอร์นี้เท่านั้น",
      "Mock login: pick a reviewer name, no password needed. All data is sample data stored only in this browser."))}
    <noscript><p class="r-msg error">${U("หน้านี้ต้องเปิดใช้ JavaScript", "This page needs JavaScript.")}</p></noscript>
    <div class="r-form">
      <div class="r-field">
        <label for="rv-who">${U("คุณคือผู้รีวิวคนไหน", "Which reviewer are you?")}</label>
        <select id="rv-who"><option value="">${U("— เลือกผู้รีวิว —", "— Choose a reviewer —")}</option></select>
      </div>
    </div>
    <p class="r-msg" id="rv-msg" role="status"></p>
    <section id="rv-list" aria-labelledby="rv-list-title" hidden>
      <h2 id="rv-list-title" tabindex="-1">${U("บทความที่รอคุณรีวิว", "Papers awaiting your review")}</h2>
      <ul class="rv-papers" id="rv-papers"></ul>
    </section>
    <div id="rv-detail"></div>`
});
