(function () {
  "use strict";
  var cfg = window.CPE_CONFIG || {};
  var $ = function (id) { return document.getElementById(id); };
  var TOKEN_KEY = "cpe_admin_token";
  var me = null, items = [], statuses = [];
  var reviewers = [], reviews = [], categories = [], settings = {}, openId = null;

  var STATUS_TH = { submitted: "ส่งแล้ว", under_review: "กำลังพิจารณา", revision: "ต้องแก้ไข", accepted: "รับแล้ว", rejected: "ไม่รับ", camera_ready: "ส่งฉบับสมบูรณ์แล้ว", withdrawn: "ถอนบทความ" };
  var TYPE_TH = { oral: "บรรยาย", poster: "โปสเตอร์", any: "ไม่ระบุ" };
  var ERR_TH = {
    unauthorized: "หมดเวลาการใช้งาน กรุณาเข้าสู่ระบบใหม่", invalid_login: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    too_many_attempts: "ลองผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่", weak_password: "รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร", forbidden: "เฉพาะเจ้าของระบบ",
    bad_date: "รูปแบบวันที่ไม่ถูกต้อง", bad_time: "รูปแบบเวลาไม่ถูกต้อง", bad_status: "สถานะไม่ถูกต้อง",
    invalid_email: "อีเมลไม่ถูกต้อง", already_admin: "อีเมลนี้เป็นแอดมินอยู่แล้ว", cannot_remove_owner: "ลบเจ้าของระบบไม่ได้",
    cannot_remove_self: "ลบตัวเองไม่ได้", not_found: "ไม่พบรายการ",
    not_admin: "บัญชี Google นี้ยังไม่ได้เป็นแอดมิน (ให้แอดมินเพิ่มอีเมลนี้ก่อน)", google_invalid: "ยืนยันตัวตนกับ Google ไม่สำเร็จ กรุณาลองใหม่",
    no_reviewers: "กรุณาเลือกผู้รีวิวอย่างน้อย 1 คน", reviewer_not_approved: "มีผู้รีวิวที่ยังไม่ได้รับอนุมัติ",
    already_done: "ผู้รีวิวส่งผลแล้ว", bad_category: "หมวดไม่ถูกต้อง", bad_category_line: "รูปแบบหมวดไม่ถูกต้อง (รหัส|ชื่อไทย|English)",
    duplicate_category: "รหัสหมวดซ้ำกัน", too_many_categories: "หมวดมากเกิน 30 หมวด", file_too_large: "ไฟล์ใหญ่เกิน 10 MB"
  };

  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === "text") n.textContent = props[k]; else if (k === "class") n.className = props[k]; else n.setAttribute(k, props[k]);
    });
    (kids || []).forEach(function (c) { n.appendChild(c); });
    return n;
  }

  var calls = 0; // นับคำสั่งอื่นที่ไม่ใช่การโหลดข้อมูล ใช้ใน refresh()
  function api(action, data) {
    if (action !== "init") calls++;
    var body = Object.assign({ action: action, token: localStorage.getItem(TOKEN_KEY) || "" }, data || {});
    return fetch(cfg.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) {
          var e = new Error(res.error || "error"); e.code = res.error;
          if (res.error === "unauthorized" && action !== "login") logout(ERR_TH.unauthorized);
          throw e;
        }
        return res;
      });
  }
  function errText(e) { return ERR_TH[e.code] || "เกิดข้อผิดพลาด กรุณาลองใหม่"; }

  var toastTimer;
  function toast(msg, isErr) {
    var t = $("toast");
    t.textContent = msg; t.className = "form-msg" + (isErr ? " err" : " ok");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.textContent = ""; }, 5000);
  }

  /* ---------- login ---------- */
  function showLogin(msg) {
    $("boot").hidden = true; $("app").hidden = true; $("who").hidden = true; $("login").hidden = false;
    $("login-msg").textContent = msg || "";
  }
  function logout(msg) {
    if (localStorage.getItem(TOKEN_KEY)) fetch(cfg.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "logout", token: localStorage.getItem(TOKEN_KEY) }) }).catch(function () {});
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem("cpe_edit"); me = null;
    showLogin(msg);
  }
  $("login-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = $("login-form").elements, btn = $("login-form").querySelector("button");
    btn.disabled = true; $("login-msg").textContent = "กำลังเข้าสู่ระบบ…";
    api("login", { email: f.email.value, password: f.password.value }).then(function (r) {
      localStorage.setItem(TOKEN_KEY, r.token); f.password.value = ""; $("login-msg").textContent = ""; start(r);
    }).catch(function (e) { $("login-msg").textContent = errText(e); })
      .then(function () { btn.disabled = false; });
  });

  // ข้อมูลทั้งหมดมาในคำขอเดียว (ตอนล็อกอิน หรือ init ตอนรีเฟรชหน้า) ไม่ต้องยิงขอแยกทีละส่วน
  function applyInit(r) {
    me = { email: r.email, role: r.role };
    $("boot").hidden = true; $("login").hidden = true; $("app").hidden = false; $("who").hidden = false;
    $("who-email").textContent = r.email + (r.role === "owner" ? " (เจ้าของ)" : "");
    document.querySelector('.admin-tabs button[data-tab="time"]').click(); // เข้าแล้วเปิดหน้ากำหนดเวลาก่อน
    reviewers = r.reviewers || []; reviews = r.reviews || []; setCategories(r.categories || []);
    fillSettings(r.settings);
    setSubs(r.items, r.statuses);
    renderReviewers();
    renderAdmins(r.admins);
    renderTemplates(r.templates || {});
    // มาจากปุ่ม "มอบหมายในหน้า Admin" ของหน้าสแกน: เปิดบทความนั้นให้เลย
    var want = (/^#paper=([\w-]+)$/.exec(location.hash) || [])[1];
    if (want && items.some(function (x) { return x.id === want; })) {
      openId = want;
      document.querySelector('.admin-tabs button[data-tab="subs"]').click();
      renderSubs();
      document.querySelector("#subs .row-open").scrollIntoView({ block: "start" });
    }
  }
  function start(data) {
    if (data) { applyInit(data); return; }
    api("init").then(applyInit).catch(function (e) {
      if (e.code !== "unauthorized") showLogin("เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่");
    });
  }

  /* ---------- tabs ---------- */
  document.querySelectorAll(".admin-tabs button[data-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".admin-tabs button[data-tab]").forEach(function (x) {
        x.setAttribute("aria-selected", String(x === b));
        $("tab-" + x.dataset.tab).hidden = x !== b;
      });
      if (b.dataset.tab === "reviewers" && me) refresh(true);
    });
  });

  /* ---------- submissions ---------- */
  function setSubs(list, st) {
    items = list.slice().reverse(); statuses = st;
    var sel = $("f-status"), keep = sel.value;
    sel.textContent = "";
    sel.appendChild(el("option", { value: "", text: "ทุกสถานะ" }));
    statuses.forEach(function (x) { sel.appendChild(el("option", { value: x, text: STATUS_TH[x] || x })); });
    sel.value = keep;
    renderSubs();
    renderReport();
  }
  // โหลดบทความ ผู้รีวิว และผลรีวิวล่าสุดในคำขอเดียว คนที่สมัครหลังเปิดหน้านี้จะขึ้นด้วย
  // keepEdits = ไม่วาดรายการบทความใหม่ถ้ามีช่องที่แก้ค้างไว้ยังไม่บันทึก
  var refreshNo = 0, edited = false;
  $("subs").addEventListener("input", function () { edited = true; });
  function refresh(keepEdits) {
    var my = ++refreshNo, at = calls;
    $("rv-loading").hidden = false;
    return api("init").then(function (r) {
      if (my !== refreshNo) return; // มีการโหลดที่ใหม่กว่า
      if (at !== calls) return refresh(keepEdits); // กดอนุมัติหรือมอบหมายระหว่างรอ ข้อมูลชุดนี้เก่าแล้ว
      reviewers = r.reviewers || []; reviews = r.reviews || [];
      renderReviewers();
      if (!(keepEdits && edited)) setSubs(r.items, r.statuses);
    }).catch(function (e) { toast(errText(e), true); })
      .then(function () { if (my === refreshNo) $("rv-loading").hidden = true; });
  }

  function today() { return nowTH().slice(0, 10); }
  function catName(code) { var c = categories.filter(function (x) { return x.code === code; })[0]; return c ? c.th : (code || "ไม่ระบุหมวด"); }
  function papReviews(id) { return reviews.filter(function (x) { return x.paperId === id; }); }
  function activeReviews(id) { return papReviews(id).filter(function (x) { return x.status !== "declined"; }); }
  function isOverdue(x) { return x.status === "assigned" && x.dueDate && x.dueDate < today(); }
  function replaceItem(n) { if (!n) return; items = items.map(function (x) { return x.id === n.id ? n : x; }); }
  function normTitle(t) { return String(t || "").toLowerCase().replace(/[^a-z0-9฀-๿]+/g, ""); }

  // ขั้นตอนปัจจุบันของบทความ ใช้กรองรายการ
  function flowOf(i) {
    var act = activeReviews(i.id);
    if (i.status === "submitted" && !i.screen) return "screen";
    if ((i.status === "submitted" || i.status === "under_review") && !act.length) return "assign";
    if (i.status === "under_review" && act.some(isOverdue)) return "overdue";
    if (i.status === "under_review" && act.some(function (x) { return x.status === "assigned"; })) return "waiting";
    if (i.status === "under_review" && act.length) return "decide";
    return "";
  }

  // สแกนเร็ว: จุดที่ควรตรวจก่อนส่งรีวิว
  function scanFlags(i) {
    var out = [];
    if (!i.email) out.push(["warn", "ไม่มีอีเมลผู้ส่ง (เพิ่มจาก Drive)"]);
    if (!i.category) out.push(["warn", "ไม่ระบุหมวด"]);
    if (!i.abstract) out.push(["warn", "ไม่มีบทคัดย่อ"]);
    var dup = items.filter(function (x) { return x.id !== i.id && normTitle(x.title) && normTitle(x.title) === normTitle(i.title); });
    if (dup.length) out.push(["warn", "ชื่อเรื่องซ้ำกับ " + dup.map(function (x) { return x.id; }).join(", ")]);
    out.push(i.pages ? ["ok", "ประมาณ " + i.pages + " หน้า"] : ["info", "นับหน้าไม่ได้ (ตรวจเอง)"]);
    out.push(["ok", "ไฟล์เป็น PDF จริง ไม่เกิน 10 MB"]);
    return out;
  }

  function downloadB64(r) {
    var bin = atob(r.base64), arr = new Uint8Array(bin.length);
    for (var k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
    var url = URL.createObjectURL(new Blob([arr], { type: r.mime || "application/pdf" }));
    var a = el("a", { href: url, download: r.name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  function dlButton(i, which, label) {
    var dl = el("button", { type: "button", class: "btn-link", text: label });
    dl.addEventListener("click", function () {
      dl.disabled = true; dl.textContent = "กำลังโหลด…";
      api("downloadFile", { id: i.id, which: which }).then(downloadB64).catch(function (e) { toast(errText(e), true); })
        .then(function () { dl.disabled = false; dl.textContent = label; });
    });
    return dl;
  }

  function renderSubs() {
    var q = $("q").value.trim().toLowerCase(), st = $("f-status").value, cat = $("f-cat").value, flow = $("f-flow").value;
    var list = items.filter(function (i) {
      return (!st || i.status === st) && (!cat || i.category === cat) && (!flow || flowOf(i) === flow) &&
        (!q || (i.id + " " + i.code + " " + i.title + " " + i.authors + " " + i.email).toLowerCase().indexOf(q) >= 0);
    });
    $("count").textContent = list.length + " / " + items.length + " รายการ";
    var tb = $("subs"); tb.textContent = ""; edited = false;
    if (!list.length) { tb.appendChild(el("tr", {}, [el("td", { colspan: "7", class: "muted", text: "ไม่มีรายการ" })])); return; }
    list.forEach(function (i) {
      var status = el("select", { "aria-label": "สถานะ " + i.id });
      statuses.forEach(function (s) { var o = el("option", { value: s, text: STATUS_TH[s] || s }); if (s === i.status) o.selected = true; status.appendChild(o); });
      var catSel = el("select", { "aria-label": "หมวด " + i.id }, [el("option", { value: "", text: "—" })]);
      categories.forEach(function (c) { var o = el("option", { value: c.code, text: c.code + " " + c.th }); if (c.code === i.category) o.selected = true; catSel.appendChild(o); });
      var date = el("input", { type: "date", value: i.slotDate, "aria-label": "วันที่นำเสนอ " + i.id });
      var time = el("input", { type: "time", value: i.slotTime, "aria-label": "เวลา " + i.id });
      var room = el("input", { type: "text", value: i.room, maxlength: "100", "aria-label": "ห้อง " + i.id, placeholder: "ห้อง" });
      var save = el("button", { type: "button", class: "btn btn-cdti small", text: "บันทึก" });
      save.addEventListener("click", function () {
        save.disabled = true;
        var patch = { status: status.value, category: catSel.value, slotDate: date.value, slotTime: time.value, room: room.value };
        api("updateSubmission", { id: i.id, patch: patch })
          .then(function () { Object.assign(i, patch); toast("บันทึก " + i.id + " แล้ว"); renderSubs(); renderReport(); })
          .catch(function (e) { toast(errText(e), true); })
          .then(function () { save.disabled = false; });
      });
      var title = el("td", { class: "title-cell" }, [
        missingIds.indexOf(i.id) >= 0 ? el("div", { class: "form-msg err", text: "ไม่พบไฟล์นี้ใน Drive แล้ว" }) : el("span"),
        el("strong", { text: i.title }),
        el("div", { class: "muted", text: i.authors + " · " + i.email }),
        el("div", { class: "muted", text: "ส่งเมื่อ " + i.submittedAt.replace("T", " ") + " · " + (TYPE_TH[i.type] || "") + (i.code ? " · รหัสนำเสนอ " + i.code : "") })
      ]);
      if (i.fileUrl) title.appendChild(dlButton(i, "", "ดาวน์โหลดไฟล์ PDF"));
      if (i.cameraFileUrl) title.appendChild(dlButton(i, "camera", "ฉบับสมบูรณ์: " + i.cameraFileName.split(".").pop().toUpperCase()));
      if (i.abstract) title.appendChild(el("details", {}, [el("summary", { text: "บทคัดย่อ" }), el("p", { text: i.abstract })]));

      var act = activeReviews(i.id), done = act.filter(function (x) { return x.status === "done"; }).length, late = act.filter(isOverdue).length;
      var prog = el("td", { class: "prog-cell" }, [el("div", { text: act.length ? done + "/" + act.length + " ส่งผล" : "—" })]);
      if (late) prog.appendChild(el("div", { class: "form-msg err", text: "เลยกำหนด " + late }));
      var fl = flowOf(i), FLOW_TH = { screen: "รอสแกน", assign: "รอส่งรีวิว", waiting: "รอผลรีวิว", overdue: "รีวิวเลยกำหนด", decide: "รอตัดสิน" };
      if (fl) prog.appendChild(el("span", { class: "flow-chip f-" + fl, text: FLOW_TH[fl] }));

      var tog = el("button", { type: "button", class: "btn btn-yellow small", text: openId === i.id ? "ปิดการพิจารณา" : "มอบหมาย / พิจารณา", "aria-expanded": String(openId === i.id) });
      tog.addEventListener("click", function () { openId = openId === i.id ? null : i.id; renderSubs(); });
      prog.appendChild(tog); // อยู่คอลัมน์นี้เพื่อให้เห็นโดยไม่ต้องเลื่อนตารางไปทางขวา
      var del = el("button", { type: "button", class: "btn-link danger", text: "ลบ" });
      del.addEventListener("click", function () {
        if (!confirm("ลบบทความ " + i.id + " ?\n" + i.title + "\n\nแถวในรายการและการมอบหมายรีวิวจะถูกลบ ไฟล์ถูกย้ายไปถังขยะของ Google Drive (กู้คืนได้ภายใน 30 วัน)")) return;
        del.disabled = true;
        api("deleteSubmission", { id: i.id }).then(function () {
          items = items.filter(function (x) { return x.id !== i.id; });
          reviews = reviews.filter(function (x) { return x.paperId !== i.id; });
          renderSubs(); renderReport(); toast("ลบ " + i.id + " แล้ว");
        }).catch(function (e) { del.disabled = false; toast(errText(e), true); });
      });
      tb.appendChild(el("tr", { class: openId === i.id ? "row-open" : "" }, [el("td", { text: i.id }), title, el("td", {}, [catSel]), el("td", {}, [status]), prog,
        el("td", { class: "slot-cell" }, [date, time, room]), el("td", { class: "row-actions" }, [save, del])]));
      if (openId === i.id) tb.appendChild(el("tr", { class: "wf-row" }, [el("td", { colspan: "7" }, [workflow(i)])]));
    });
  }

  /* ---------- แผงพิจารณาบทความ: สแกน → ส่งรีวิว → ตัดสิน ---------- */
  function workflow(i) {
    var wrap = el("div", { class: "wf" });
    var closed = i.status === "rejected" || i.status === "withdrawn";

    // 1. สแกนเร็ว
    var s1 = el("section", { class: "wf-step" }, [el("h3", { text: "1. สแกนเร็ว" })]);
    var ul = el("ul", { class: "scan-list" });
    scanFlags(i).forEach(function (f) { ul.appendChild(el("li", { class: "scan-" + f[0], text: f[1] })); });
    s1.appendChild(ul);
    if (i.screen) {
      s1.appendChild(el("p", { class: "form-msg " + (i.screen === "pass" ? "ok" : "err"), text: (i.screen === "pass" ? "✓ ผ่านการสแกน" : "✗ ไม่ผ่านการสแกน") + (i.screenNote ? " · " + i.screenNote : "") }));
    } else if (i.status === "submitted") {
      var note = el("input", { type: "text", maxlength: "2000", placeholder: "หมายเหตุ (ถ้าไม่ผ่าน ข้อความนี้ส่งถึงผู้ส่ง)", "aria-label": "หมายเหตุการสแกน" });
      var pass = el("button", { type: "button", class: "btn btn-cdti small", text: "ผ่าน" });
      var fail = el("button", { type: "button", class: "btn btn-outline small", text: "ไม่ผ่าน (แจ้งผู้ส่ง)" });
      var screen = function (ok) {
        if (!ok && !confirm("ตั้ง " + i.id + " เป็น \"ไม่รับ\" และส่งอีเมลแจ้งผู้ส่ง?")) return;
        pass.disabled = fail.disabled = true;
        api("screenSubmission", { id: i.id, result: ok ? "pass" : "fail", note: note.value, notify: !ok })
          .then(function (r) { replaceItem(r.item); renderSubs(); toast(ok ? i.id + " ผ่านการสแกน ส่งต่อผู้รีวิวได้" : i.id + " ไม่ผ่าน" + (r.emailSent ? " แจ้งผู้ส่งทางอีเมลแล้ว" : "")); })
          .catch(function (e) { pass.disabled = fail.disabled = false; toast(errText(e), true); });
      };
      pass.addEventListener("click", function () { screen(true); });
      fail.addEventListener("click", function () { screen(false); });
      s1.appendChild(el("div", { class: "form-actions" }, [note, pass, fail]));
    }
    wrap.appendChild(s1);

    // 2. ส่งต่อผู้รีวิว + จัดสรรเวลา
    var s2 = el("section", { class: "wf-step" }, [el("h3", { text: "2. ส่งต่อผู้รีวิว / กำหนดส่งผล" })]);
    var mine = papReviews(i.id);
    if (mine.length) {
      var t = el("table", { class: "admin-table rv-table" }, [el("thead", {}, [el("tr", {}, ["ผู้รีวิว", "สถานะ", "กำหนดส่ง", "ผล / ความเห็น", ""].map(function (h) { return el("th", { text: h }); }))])]);
      var body = el("tbody");
      mine.forEach(function (x) {
        var stTxt = x.status === "done" ? "ส่งผลแล้ว" : x.status === "declined" ? "ปฏิเสธ" : isOverdue(x) ? "เลยกำหนด" : "รอผล";
        var res = el("td");
        if (x.status === "done") {
          res.appendChild(el("strong", { text: REC_TH[x.recommendation] || x.recommendation }));
          res.appendChild(el("p", { class: "pre", text: x.comment }));
          if (x.adminNote) res.appendChild(el("p", { class: "pre muted", text: "ถึงแอดมิน (ผู้เขียนไม่เห็น): " + x.adminNote }));
          res.appendChild(el("div", { class: "muted", text: "ลงชื่อ: " + x.signature + " · " + x.submittedAt.replace("T", " ") }));
        } else if (x.status === "declined") res.appendChild(el("div", { class: "muted", text: "เหตุผล: " + x.comment }));
        var acts = el("td");
        if (x.status === "assigned") {
          var rem = el("button", { type: "button", class: "btn-link", text: "ส่งอีเมลเตือน" });
          rem.addEventListener("click", function () {
            rem.disabled = true;
            api("remindReviewer", { reviewId: x.reviewId }).then(function (r) { toast(r.emailSent ? "ส่งอีเมลเตือน " + x.reviewerName + " แล้ว" : "ส่งอีเมลไม่สำเร็จ", !r.emailSent); })
              .catch(function (e) { toast(errText(e), true); }).then(function () { rem.disabled = false; });
          });
          acts.appendChild(rem);
        }
        var rm = el("button", { type: "button", class: "btn-link danger", text: "ถอน" });
        rm.addEventListener("click", function () {
          if (!confirm("ถอน " + x.reviewerName + " ออกจากบทความ " + i.id + "?" + (x.status === "done" ? "\nผลรีวิวที่ส่งแล้วจะถูกลบด้วย" : ""))) return;
          api("removeAssignment", { reviewId: x.reviewId }).then(function (r) { reviews = r.reviews; renderSubs(); renderReviewers(); toast("ถอนผู้รีวิวแล้ว"); })
            .catch(function (e) { toast(errText(e), true); });
        });
        acts.appendChild(rm);
        body.appendChild(el("tr", { class: isOverdue(x) ? "overdue" : "" }, [el("td", {}, [el("div", { text: x.reviewerName }), el("div", { class: "muted", text: x.reviewerEmail })]),
          el("td", { text: stTxt }), el("td", { text: x.dueDate || "—" }), res, acts]));
      });
      t.appendChild(body);
      s2.appendChild(el("div", { class: "table-wrap" }, [t]));
    } else s2.appendChild(el("p", { class: "muted", text: "ยังไม่ได้ส่งต่อให้ผู้รีวิว" }));

    if (!closed) {
      var ok = reviewers.filter(function (r) { return r.status === "approved"; });
      if (!ok.length) s2.appendChild(el("p", { class: "form-msg err", text: "ยังไม่มีผู้รีวิวที่อนุมัติแล้ว (ดูแท็บ \"ผู้รีวิว\")" }));
      else {
        var taken = {}; activeReviews(i.id).forEach(function (x) { taken[x.reviewerEmail] = true; });
        var load = function (e) { return reviews.filter(function (x) { return x.reviewerEmail === e && x.status === "assigned"; }).length; };
        var match = function (r) { return String(r.expertise).split(",").indexOf(i.category) >= 0; };
        ok.sort(function (a, b) { return (match(b) - match(a)) || (load(a.email) - load(b.email)); });
        var pick = el("div", { class: "pick-list" });
        ok.forEach(function (r) {
          var cb = el("input", { type: "checkbox", value: r.email });
          if (taken[r.email]) { cb.checked = true; cb.disabled = true; }
          pick.appendChild(el("label", { class: "chk" + (match(r) ? " match" : "") }, [cb, document.createTextNode(" " + r.name + (match(r) ? " ★ ตรงหมวด" : "") + " · งานค้าง " + load(r.email))]));
        });
        var due = el("input", { type: "date", value: settings.review_deadline || "", "aria-label": "กำหนดส่งผลรีวิว" });
        var send = el("button", { type: "button", class: "btn btn-cdti small", text: "ส่งต่อให้ผู้รีวิว" });
        var upd = el("button", { type: "button", class: "btn btn-outline small", text: "เปลี่ยนกำหนดส่งของคนเดิม" });
        var doAssign = function (emails) {
          send.disabled = upd.disabled = true;
          api("assignReviewers", { id: i.id, emails: emails, dueDate: due.value })
            .then(function (r) { reviews = r.reviews; replaceItem(r.item); renderSubs(); renderReviewers(); toast(r.added ? "ส่งต่อให้ผู้รีวิว " + r.added + " คนแล้ว (ส่งอีเมลเชิญแล้ว)" : "อัปเดตกำหนดส่งแล้ว"); })
            .catch(function (e) { send.disabled = upd.disabled = false; toast(errText(e), true); });
        };
        send.addEventListener("click", function () {
          var emails = Array.prototype.slice.call(pick.querySelectorAll("input:checked:not(:disabled)")).map(function (x) { return x.value; });
          if (!emails.length) { toast(ERR_TH.no_reviewers, true); return; }
          doAssign(emails);
        });
        upd.addEventListener("click", function () {
          var emails = activeReviews(i.id).filter(function (x) { return x.status === "assigned"; }).map(function (x) { return x.reviewerEmail; });
          if (!emails.length || !due.value) { toast("ต้องมีผู้รีวิวที่รอผลอยู่ และเลือกวันกำหนดส่งก่อน", true); return; }
          doAssign(emails);
        });
        s2.appendChild(pick);
        s2.appendChild(el("div", { class: "form-actions" }, [el("label", { class: "inline" }, [document.createTextNode("กำหนดส่งผล "), due]), send, upd]));
      }
    }
    wrap.appendChild(s2);

    // 3. ตัดสินผลและส่งผลกลับผู้ส่ง
    var s3 = el("section", { class: "wf-step" }, [el("h3", { text: "3. ตัดสินผลและส่งผลกลับผู้ส่ง" })]);
    if (i.feedback || i.decidedAt) {
      s3.appendChild(el("p", { class: "muted", text: "ส่งผลล่าสุดเมื่อ " + (i.decidedAt || "").replace("T", " ") + " · สถานะ " + (STATUS_TH[i.status] || i.status) }));
      if (i.feedback) s3.appendChild(el("details", {}, [el("summary", { text: "ข้อความที่ส่งถึงผู้ส่ง" }), el("p", { class: "pre", text: i.feedback })]));
    }
    var dec = el("select", { "aria-label": "ผลการตัดสิน" }, [["accepted", "ตอบรับ"], ["revision", "แก้ไขมากแล้วส่งพิจารณาใหม่"], ["rejected", "ไม่ตอบรับ"]].map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
    var msg = el("textarea", { rows: "4", maxlength: "4000", placeholder: "ข้อความถึงผู้ส่ง (ไม่บังคับ)", "aria-label": "ข้อความถึงผู้ส่ง" });
    var inc = el("input", { type: "checkbox" }); inc.checked = true;
    var names = el("input", { type: "checkbox" });
    var go = el("button", { type: "button", class: "btn btn-cdti small", text: "บันทึกและส่งผลให้ผู้ส่ง" });
    var doneCount = papReviews(i.id).filter(function (x) { return x.status === "done"; }).length;
    go.addEventListener("click", function () {
      var pend = activeReviews(i.id).filter(function (x) { return x.status === "assigned"; }).length;
      if (!confirm("ตัดสิน " + i.id + " เป็น \"" + dec.options[dec.selectedIndex].text + "\" และส่งอีเมลแจ้งผู้ส่ง?" + (pend ? "\n\nยังมีผู้รีวิวที่ไม่ส่งผล " + pend + " คน" : ""))) return;
      go.disabled = true;
      api("decide", { id: i.id, decision: dec.value, message: msg.value, includeReviews: inc.checked, showNames: names.checked })
        .then(function (r) { replaceItem(r.item); renderSubs(); renderReport(); toast("บันทึกผล " + i.id + " แล้ว" + (r.emailSent ? " · ส่งอีเมลถึงผู้ส่งแล้ว" : " · ส่งอีเมลไม่สำเร็จ (ผู้ส่งยังดูผลที่หน้าตรวจสถานะได้)"), !r.emailSent); })
        .catch(function (e) { go.disabled = false; toast(errText(e), true); });
    });
    s3.appendChild(el("div", { class: "form-row" }, [el("label", {}, [document.createTextNode("ผลการตัดสิน"), dec])]));
    s3.appendChild(msg);
    s3.appendChild(el("label", { class: "chk" }, [inc, document.createTextNode(" แนบความเห็นผู้รีวิวที่ส่งผลแล้ว (" + doneCount + " คน)")]));
    s3.appendChild(el("label", { class: "chk" }, [names, document.createTextNode(" แสดงชื่อผู้รีวิวที่ลงนามให้ผู้ส่งเห็น")]));
    s3.appendChild(el("div", { class: "form-actions" }, [go]));
    wrap.appendChild(s3);
    return wrap;
  }
  $("q").addEventListener("input", renderSubs);
  $("f-status").addEventListener("change", renderSubs);
  $("f-cat").addEventListener("change", renderSubs);
  $("f-flow").addEventListener("change", renderSubs);
  $("reload").addEventListener("click", function () {
    var b = $("reload"); b.disabled = true; b.textContent = "กำลังโหลด…";
    refresh().then(function () { b.disabled = false; b.textContent = "โหลดใหม่"; });
  });
  var missingIds = [];
  $("sync").addEventListener("click", function () {
    var b = $("sync"); b.disabled = true; b.textContent = "กำลังซิงค์…";
    api("syncDrive").then(function (r) {
      missingIds = r.missing;
      toast("ซิงค์แล้ว: เพิ่ม " + r.added.length + " รายการใหม่จาก Drive" + (r.missing.length ? " · ไม่พบไฟล์ใน Drive: " + r.missing.join(", ") : ""), r.missing.length > 0);
      refresh();
    }).catch(function (e) { toast(errText(e), true); })
      .then(function () { b.disabled = false; b.textContent = "ซิงค์จาก Drive"; });
  });

  /* ---------- time settings ---------- */
  var TIME_KEYS = ["submission_opens", "submission_deadline", "review_deadline", "notification_date", "camera_ready_date", "conference_date"];
  function nowTH() { return new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16); } // เวลาไทย รูปแบบ YYYY-MM-DDTHH:mm
  function thText(v) { return v.replace("T", " ") + " น."; }

  // บอกสถานะฟอร์มตามค่าในช่อง (ตรรกะเดียวกับเซิร์ฟเวอร์)
  function showStatus() {
    var f = $("time-form").elements, o = f.submission_opens.value, d = f.submission_deadline.value, n = nowTH(), t, cls = "muted";
    if (!o) t = "ยังไม่ได้ตั้งเวลาเปิดรับ — ฟอร์มปิดอยู่";
    else if (n < o) t = "ยังไม่ถึงเวลาเปิดรับ (เปิด " + thText(o) + ") — ฟอร์มปิดอยู่";
    else if (d && n >= d) t = "ปิดรับแล้ว (ปิดเมื่อ " + thText(d) + ")";
    else { t = "กำลังเปิดรับบทความ" + (d ? " · ปิด " + thText(d) : " · ไม่กำหนดเวลาปิด"); cls = "ok"; }
    var el2 = $("time-status"); el2.textContent = "สถานะตอนนี้: " + t; el2.className = "form-msg " + cls;
  }

  function fillSettings(st) {
    settings = st || {};
    var f = $("time-form").elements;
    Object.keys(settings).forEach(function (k) { if (f[k]) f[k].value = settings[k]; });
    showStatus();
  }

  // บันทึกค่าทั้งหมดในฟอร์ม แล้วแจ้งผลหลังเซิร์ฟเวอร์ตอบกลับจริงเท่านั้น
  function saveTimes(okMsg) {
    var f = $("time-form").elements, s = {};
    TIME_KEYS.forEach(function (k) { s[k] = f[k].value; });
    if (s.submission_opens && s.submission_deadline && s.submission_deadline < s.submission_opens) {
      toast("เวลาปิดรับต้องไม่ก่อนเวลาเปิดรับ", true); return Promise.resolve();
    }
    var btns = $("time-form").querySelectorAll("button");
    btns.forEach(function (b) { b.disabled = true; });
    return api("setSettings", { settings: s }).then(function (r) {
      fillSettings(r.settings);
      try { sessionStorage.removeItem("cpe_cfg_v1"); localStorage.setItem("cpe_cfg_changed", String(Date.now())); } catch (e) {} // แท็บหน้าเว็บอื่นในเบราว์เซอร์นี้รีโหลดสถานะทันที
      toast(okMsg || "บันทึกกำหนดเวลาแล้ว");
    }).catch(function (e) { toast(errText(e), true); })
      .then(function () { btns.forEach(function (b) { b.disabled = false; }); });
  }

  $("time-form").addEventListener("submit", function (ev) { ev.preventDefault(); saveTimes(); });
  $("time-form").addEventListener("input", showStatus);

  // เปิดรับตอนนี้: เวลาเปิด = ตอนนี้ และถ้าเวลาปิดเดิมผ่านไปแล้ว ให้ล้างทิ้ง (ไม่งั้นจะปิดทันที)
  $("open-now").addEventListener("click", function () {
    var f = $("time-form").elements, n = nowTH(), cleared = f.submission_deadline.value && f.submission_deadline.value <= n;
    f.submission_opens.value = n;
    if (cleared) f.submission_deadline.value = "";
    saveTimes("เปิดรับบทความแล้ว" + (cleared ? " (ล้างเวลาปิดเดิมที่ผ่านไปแล้ว ตั้งเวลาปิดใหม่ได้)" : ""));
  });
  // ปิดรับตอนนี้: เวลาปิด = ตอนนี้ และถ้ายังไม่ถึงเวลาเปิด ให้ถือว่าเปิดตั้งแต่ตอนนี้แล้วปิดเลย
  $("close-now").addEventListener("click", function () {
    var f = $("time-form").elements, n = nowTH();
    if (!f.submission_opens.value || f.submission_opens.value > n) f.submission_opens.value = n;
    f.submission_deadline.value = n;
    saveTimes("ปิดรับบทความแล้ว");
  });

  /* ---------- หมวดหมู่ ---------- */
  var REC_TH = { accept: "ตอบรับโดยไม่ต้องแก้ไข", minor: "ตอบรับโดยแก้ไขเล็กน้อย", major: "แก้ไขมากแล้วส่งพิจารณาใหม่", reject: "ไม่ตอบรับ" };
  function setCategories(list) {
    categories = list;
    var sel = $("f-cat"), keep = sel.value;
    sel.textContent = "";
    sel.appendChild(el("option", { value: "", text: "ทุกหมวด" }));
    categories.forEach(function (c) { sel.appendChild(el("option", { value: c.code, text: c.code + " · " + c.th })); });
    sel.value = keep;
    $("cat-form").elements.text.value = categories.map(function (c) { return c.code + "|" + c.th + "|" + c.en; }).join("\n");
  }
  $("cat-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    api("setCategories", { text: $("cat-form").elements.text.value }).then(function (r) {
      setCategories(r.categories); renderSubs(); renderReport();
      try { sessionStorage.removeItem("cpe_cfg_v1"); } catch (e) {}
      toast("บันทึกหมวดแล้ว (" + r.categories.length + " หมวด)");
    }).catch(function (e) { toast(errText(e), true); });
  });

  /* ---------- ผู้รีวิว ---------- */
  var RV_ST = { pending: "รออนุมัติ", approved: "อนุมัติแล้ว", disabled: "ระงับ" };
  function renderReviewers() {
    var tb = $("reviewers"); tb.textContent = "";
    var pend = reviewers.filter(function (r) { return r.status === "pending"; }).length;
    $("rv-badge").hidden = !pend; $("rv-badge").textContent = pend;
    if (!reviewers.length) { tb.appendChild(el("tr", {}, [el("td", { colspan: "5", class: "muted", text: "ยังไม่มีผู้สมัคร" })])); return; }
    reviewers.slice().sort(function (a, b) { return (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1); }).forEach(function (r) {
      var mine = reviews.filter(function (x) { return x.reviewerEmail === r.email; });
      var acts = el("td");
      var setSt = function (st, label) {
        var b = el("button", { type: "button", class: st === "approved" ? "btn btn-cdti small" : "btn-link" + (st === "disabled" ? " danger" : ""), text: label });
        b.addEventListener("click", function () {
          b.disabled = true;
          api("setReviewerStatus", { email: r.email, status: st }).then(function (x) {
            reviewers = x.reviewers; renderReviewers(); if (!edited) renderSubs(); toast(label + " " + r.name + " แล้ว" + (x.emailSent ? " (ส่งอีเมลแจ้งแล้ว)" : ""));
          }).catch(function (e) { b.disabled = false; toast(errText(e), true); });
        });
        acts.appendChild(b);
      };
      if (r.status !== "approved") setSt("approved", "อนุมัติ");
      if (r.status !== "disabled") setSt("disabled", "ระงับ");
      var del = el("button", { type: "button", class: "btn-link danger", text: "ลบ" });
      del.addEventListener("click", function () {
        if (!confirm("ลบผู้รีวิว " + r.name + " (" + r.email + ")?\nประวัติผลรีวิวที่ส่งแล้วยังเก็บไว้")) return;
        api("removeReviewer", { email: r.email }).then(function (x) { reviewers = x.reviewers; renderReviewers(); if (!edited) renderSubs(); toast("ลบผู้รีวิวแล้ว"); })
          .catch(function (e) { toast(errText(e), true); });
      });
      acts.appendChild(del);
      var exp = String(r.expertise || "").split(",").filter(Boolean).map(function (c) { return c + " " + catName(c); }).join(", ");
      tb.appendChild(el("tr", {}, [
        el("td", {}, [el("strong", { text: r.name }), el("div", { class: "muted", text: r.email }), el("div", { class: "muted", text: r.affiliation || "" })]),
        el("td", { text: exp || "—" }),
        el("td", {}, [el("span", { class: "status-pill s-" + (r.status === "approved" ? "accepted" : r.status === "pending" ? "under_review" : "rejected"), text: RV_ST[r.status] || r.status }),
          el("div", { class: "muted", text: "สมัคร " + String(r.registeredAt).replace("T", " ") })]),
        el("td", { text: "รอผล " + mine.filter(function (x) { return x.status === "assigned"; }).length + " · ส่งแล้ว " + mine.filter(function (x) { return x.status === "done"; }).length }),
        acts
      ]));
    });
  }

  /* ---------- รายงาน / ตารางเวลา ---------- */
  var TYPE_EN = { oral: "บรรยาย", poster: "โปสเตอร์", any: "ไม่ระบุ" };
  function reportRows() {
    var all = $("rp-all").checked, byTime = $("rp-sort").value === "time";
    var list = items.filter(function (i) { return all || i.status === "accepted" || i.status === "camera_ready"; });
    var key = function (i) { return byTime ? (i.slotDate || "9999") + " " + (i.slotTime || "99:99") + " " + (i.code || i.id) : (i.code || "~" + i.id); };
    return list.sort(function (a, b) { return key(a).localeCompare(key(b), "en", { numeric: true }); });
  }
  function groups(list) {
    var order = categories.map(function (c) { return c.code; }), out = {};
    list.forEach(function (i) { var k = i.category || ""; (out[k] = out[k] || []).push(i); });
    return Object.keys(out).sort(function (a, b) { var x = order.indexOf(a), y = order.indexOf(b); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); })
      .map(function (k) { return { code: k, name: k ? catName(k) : "ไม่ระบุหมวด", items: out[k] }; });
  }
  function recSummary(id) { return papReviews(id).filter(function (x) { return x.status === "done"; }).map(function (x) { return REC_TH[x.recommendation] || x.recommendation; }).join(", "); }

  function renderReport() {
    if (!$("rp-body")) return;
    var list = reportRows(), gs = groups(list), body = $("rp-body"), sum = $("rp-summary");
    body.textContent = ""; sum.textContent = "";
    sum.appendChild(el("span", { class: "rp-chip total", text: "ทั้งหมด " + list.length + " เรื่อง" }));
    gs.forEach(function (g) { sum.appendChild(el("span", { class: "rp-chip", text: (g.code || "—") + " " + g.name + ": " + g.items.length })); });
    var noCode = list.filter(function (i) { return !i.code; }).length;
    if (noCode) sum.appendChild(el("span", { class: "rp-chip warn", text: "ยังไม่มีรหัส " + noCode }));
    if (!list.length) { body.appendChild(el("p", { class: "muted", text: "ยังไม่มีบทความที่รับแล้ว (ติ๊ก \"รวมทุกสถานะ\" เพื่อดูทั้งหมด)" })); return; }
    gs.forEach(function (g) {
      body.appendChild(el("h3", { class: "rp-group", text: (g.code ? g.code + " · " : "") + g.name + " (" + g.items.length + ")" }));
      var t = el("table", { class: "admin-table rp-table" }, [el("thead", {}, [el("tr", {}, ["รหัส", "ชื่อบทความ / ผู้เขียน", "รูปแบบ", "วันที่", "เวลา", "ห้อง", "ฉบับสมบูรณ์", "สถานะ"].map(function (h) { return el("th", { text: h }); }))])]);
      var tb = el("tbody");
      g.items.forEach(function (i) {
        tb.appendChild(el("tr", {}, [
          el("td", {}, [el("strong", { text: i.code || "—" }), el("div", { class: "muted", text: i.id })]),
          el("td", {}, [el("div", { text: i.title }), el("div", { class: "muted", text: i.authors + (i.affiliation ? " · " + i.affiliation : "") })]),
          el("td", { text: TYPE_EN[i.type] || "" }), el("td", { text: i.slotDate || "—" }), el("td", { text: i.slotTime || "—" }), el("td", { text: i.room || "—" }),
          el("td", { text: i.cameraFileName ? "✓ " + i.cameraFileName.split(".").pop().toUpperCase() : "ยังไม่ส่ง" }),
          el("td", { text: STATUS_TH[i.status] || i.status })
        ]));
      });
      t.appendChild(tb);
      body.appendChild(el("div", { class: "table-wrap" }, [t]));
    });
  }
  $("rp-all").addEventListener("change", renderReport);
  $("rp-sort").addEventListener("change", renderReport);

  function genCodes(renumber) {
    if (renumber && !confirm("รันรหัสนำเสนอใหม่ทั้งหมดของบทความที่รับแล้ว?\nรหัสเดิมจะเปลี่ยน ถ้าแจ้งรหัสให้ผู้ส่งไปแล้วควรใช้ \"รันรหัสที่ยังไม่มี\" แทน")) return;
    var b = $(renumber ? "rp-renumber" : "rp-codes"); b.disabled = true;
    api("generateCodes", { renumber: renumber }).then(function (r) {
      setSubs(r.items, statuses); toast("รันรหัสแล้ว " + r.assigned + " เรื่อง");
    }).catch(function (e) { toast(errText(e), true); }).then(function () { b.disabled = false; });
  }
  $("rp-codes").addEventListener("click", function () { genCodes(false); });
  $("rp-renumber").addEventListener("click", function () { genCodes(true); });

  // CSV สำหรับ Excel: ใส่ BOM ให้ภาษาไทยไม่เพี้ยน และกันสูตรใน Excel (ค่าที่ขึ้นต้นด้วย = + - @)
  function csvCell(v) { var s = String(v == null ? "" : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }
  $("rp-csv").addEventListener("click", function () {
    var head = ["รหัสนำเสนอ", "รหัสหมวด", "หมวด", "รหัสบทความ", "ชื่อบทความ", "ผู้เขียน", "สังกัด", "อีเมล", "รูปแบบ", "สถานะ",
      "วันที่นำเสนอ", "เวลา", "ห้อง", "ฉบับสมบูรณ์", "ผลรีวิว", "ส่งเมื่อ"];
    var rows = [head];
    groups(reportRows()).forEach(function (g) {
      g.items.forEach(function (i) {
        rows.push([i.code, i.category, g.name, i.id, i.title, i.authors, i.affiliation, i.email, TYPE_EN[i.type] || "", STATUS_TH[i.status] || i.status,
          i.slotDate, i.slotTime, i.room, i.cameraFileName, recSummary(i.id), String(i.submittedAt).replace("T", " ")]);
      });
    });
    var csv = "﻿" + rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n");
    var url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    var a = el("a", { href: url, download: "report-" + today() + ".csv" }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  });
  $("rp-print").addEventListener("click", function () {
    document.body.classList.add("print-report");
    window.print();
    setTimeout(function () { document.body.classList.remove("print-report"); }, 500);
  });

  /* ---------- templates ---------- */
  var TPL = [
    { key: "word", label: "เทมเพลต Word", accept: ".docx,.doc,.dotx", hint: "ไฟล์ .docx / .doc / .dotx" }
  ];
  function renderTemplates(t) {
    var box = $("tpl-list"); box.textContent = "";
    TPL.forEach(function (d) {
      var cur = t[d.key];
      var input = el("input", { type: "file", accept: d.accept, "aria-label": "เลือกไฟล์ " + d.label });
      var up = el("button", { type: "button", class: "btn btn-cdti small", text: cur ? "แทนที่ไฟล์" : "อัปโหลด" });
      up.addEventListener("click", function () {
        var file = input.files[0];
        if (!file) { toast("กรุณาเลือกไฟล์ก่อน", true); return; }
        if (file.size > 10 * 1024 * 1024) { toast(ERR_TH.file_too_large, true); return; }
        up.disabled = true; up.textContent = "กำลังอัปโหลด…";
        var rd = new FileReader();
        rd.onload = function () {
          api("uploadTemplate", { key: d.key, fileName: file.name, fileBase64: String(rd.result).split(",")[1] })
            .then(function (r) { renderTemplates(r.templates); toast("อัปโหลด" + d.label + "แล้ว"); })
            .catch(function (e) { up.disabled = false; up.textContent = cur ? "แทนที่ไฟล์" : "อัปโหลด"; toast(errText(e), true); });
        };
        rd.readAsDataURL(file);
      });
      var kids = [
        el("h3", { text: d.label }),
        el("p", { class: cur ? "" : "muted", text: cur ? "ไฟล์ปัจจุบัน: " + cur.name + " (อัปเดต " + cur.updatedAt.replace("T", " ") + ")" : "ยังไม่มีไฟล์ — หน้าเว็บแสดง \"เร็ว ๆ นี้\"" }),
        el("p", { class: "muted", text: d.hint }), input, el("div", { class: "form-actions" }, [up])
      ];
      if (cur) {
        var del = el("button", { type: "button", class: "btn-link danger", text: "ลบ" });
        del.addEventListener("click", function () {
          if (!confirm("ลบ" + d.label + "?\nหน้าเว็บจะกลับไปแสดง \"เร็ว ๆ นี้\" (ไฟล์ถูกย้ายไปถังขยะ Drive)")) return;
          del.disabled = true;
          api("deleteTemplate", { key: d.key }).then(function (r) { renderTemplates(r.templates); toast("ลบ" + d.label + "แล้ว"); })
            .catch(function (e) { del.disabled = false; toast(errText(e), true); });
        });
        kids[4].appendChild(del);
      }
      box.appendChild(el("div", { class: "card tpl-card" }, kids));
    });
  }

  /* ---------- admins ---------- */
  function renderAdmins(list) {
    var tb = $("admins"); tb.textContent = "";
    list.forEach(function (a) {
      var del = el("td");
      if (a.role !== "owner" && a.email !== me.email) {
        var b = el("button", { type: "button", class: "btn-link danger", text: "ลบ" });
        b.addEventListener("click", function () {
          if (!confirm("ลบสิทธิ์แอดมินของ " + a.email + " ?")) return;
          api("removeAdmin", { email: a.email }).then(function (r) { renderAdmins(r.admins); toast("ลบแอดมินแล้ว"); }).catch(function (e) { toast(errText(e), true); });
        });
        del.appendChild(b);
      }
      if (me && me.role === "owner" && a.role !== "owner") {
        var rs = el("button", { type: "button", class: "btn-link", text: "ตั้งรหัสใหม่" });
        rs.addEventListener("click", function () {
          var np = prompt("รหัสผ่านใหม่ของ " + a.email + " (8 ตัวขึ้นไป)");
          if (!np) return;
          api("resetPassword", { email: a.email, newPassword: np }).then(function () { toast("ตั้งรหัสผ่านใหม่แล้ว"); }).catch(function (e) { toast(errText(e), true); });
        });
        del.insertBefore(rs, del.firstChild);
      }
      tb.appendChild(el("tr", {}, [el("td", { text: a.email }), el("td", { text: a.role === "owner" ? "เจ้าของ" : "แอดมิน" }), el("td", { text: a.addedBy }), del]));
    });
  }
  $("admin-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = $("admin-form").elements;
    api("addAdmin", { email: f.email.value, password: f.password.value }).then(function (r) {
      $("admin-form").reset(); renderAdmins(r.admins); toast("เพิ่มแอดมินแล้ว กรุณาแจ้งรหัสผ่านให้เขา");
    }).catch(function (e) { toast(errText(e), true); });
  });
  $("pw-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var f = $("pw-form").elements;
    api("changePassword", { oldPassword: f.oldPassword.value, newPassword: f.newPassword.value }).then(function () {
      $("pw-form").reset(); toast("เปลี่ยนรหัสผ่านแล้ว");
    }).catch(function (e) { toast(errText(e), true); });
  });

  $("logout").addEventListener("click", function () { try { sessionStorage.removeItem("cpe_edit"); } catch (e) {} logout(""); });
  // เข้าโหมดแก้ไขเว็บไซต์: เปิดหน้าแรกในแท็บเดิม (ใช้ token เดียวกัน) แล้วแก้ข้อความ/รูปบนหน้าจริงได้เลย
  $("edit-site").addEventListener("click", function () {
    try { sessionStorage.setItem("cpe_edit", "1"); } catch (e) {}
    location.href = "../index.html";
  });

  // เข้าสู่ระบบด้วย Google
  if (window.CPE_GSI) window.CPE_GSI($("g-admin"), function (credential) {
    $("login-msg").textContent = "กำลังเข้าสู่ระบบ…";
    api("googleLogin", { credential: credential }).then(function (r) {
      localStorage.setItem(TOKEN_KEY, r.token); $("login-msg").textContent = ""; start(r);
    }).catch(function (e) { $("login-msg").textContent = errText(e); });
  });

  /* ---------- boot ---------- */
  if (!cfg.API_URL) { showLogin("ยังไม่ได้ตั้งค่า API_URL ในไฟล์ app/src/js/config.js (ดู backend/SETUP.md)"); return; }
  if (!localStorage.getItem(TOKEN_KEY)) showLogin("");
  else { $("login").hidden = true; $("boot").hidden = false; start(); } // ล็อกอินค้างอยู่: ไม่โชว์ฟอร์ม ระหว่างตรวจ token
})();
