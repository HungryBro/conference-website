/* ปุ่ม "เข้าสู่ระบบด้วย Google" (Google Identity Services)
   CPE_GSI(กล่อง, ฟังก์ชันรับ credential, ข้อความปุ่ม) · ไม่มี GOOGLE_CLIENT_ID = ซ่อนปุ่ม ใช้รหัสผ่านได้ตามเดิม */
(function () {
  "use strict";
  var cfg = window.CPE_CONFIG || {};
  var loading = null, current = null, ready = false;
  function load() {
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
    return loading;
  }
  window.CPE_GSI = function (box, onCredential, text) {
    if (!box) return;
    var wrap = box.closest(".g-wrap") || box;
    if (!cfg.GOOGLE_CLIENT_ID) { wrap.hidden = true; return; }
    load().then(function () {
      if (!ready) {
        google.accounts.id.initialize({ client_id: cfg.GOOGLE_CLIENT_ID, ux_mode: "popup", auto_select: false,
          callback: function (r) { if (current && r && r.credential) current(r.credential); } });
        ready = true;
      }
      // ปุ่มไหนถูกกด ก็ส่ง credential ไปที่ฟังก์ชันของปุ่มนั้น
      google.accounts.id.renderButton(box, { theme: "outline", size: "large", shape: "pill", text: text || "signin_with",
        locale: document.documentElement.lang === "en" ? "en" : "th", width: 280, click_listener: function () { current = onCredential; } });
    }).catch(function () { wrap.hidden = true; });
  };
})();
