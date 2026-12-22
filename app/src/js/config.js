/* ค่าตั้งต้นของ backend — ใส่หลัง deploy Google Apps Script (ดู ../backend/SETUP.md)
   API_URL = URL ของ Web app ที่ลงท้าย /exec */
window.CPE_CONFIG = {
  // Client ID ของปุ่ม "เข้าสู่ระบบด้วย Google" (โปรเจกต์ Google Cloud: ICC-CDTI 2026) ไม่ใช่ความลับ
  GOOGLE_CLIENT_ID: "96531623719-d6ais0c8eblp96a7gdod77e1g6pptgbo.apps.googleusercontent.com",
  API_URL: "https://script.google.com/macros/s/AKfycbzf4dhaw12MwIXiXvMKfxNlGqGmjzNQzPIX_BGIu2r8dsRQV13MwIUzxBEXTub1Ug/exec"
};

// ล็อกอินเก่าเก็บ token ใน sessionStorage: ย้ายไป localStorage ครั้งเดียว ให้ยังล็อกอินค้างอยู่
try {
  ["cpe_admin_token", "cpe_reviewer_token"].forEach(function (k) {
    var t = sessionStorage.getItem(k);
    if (t && !localStorage.getItem(k)) localStorage.setItem(k, t);
    sessionStorage.removeItem(k);
  });
} catch (e) {}
