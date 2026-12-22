// Reviewer page (NEW-05). Static shell; src/js/reviewer.js fills it after the reviewer signs in. Sign-up also lives here.
module.exports = ({ U, gate, HONEYPOT }) => {
  const req = '<span class="req" aria-hidden="true">*</span>';
  // Shown instead of the sign-in view at /reviewer/#signup; after signing up, reviewer.js goes back to the sign-in view.
  const signUp = {
    link: `<p class="r-switch">${U("ยังไม่มีบัญชี?", "No account yet?")} <a href="#signup">${U("สมัครเป็นผู้รีวิว", "Sign up as a reviewer")}</a></p>`,
    html: `
    <div class="r-view" id="rv-signup" hidden>
      <h2 id="rv-signup-title" tabindex="-1">${U("สมัครเป็นผู้รีวิว", "Sign up as a reviewer")}</h2>
      <form class="r-form" id="rv-reg">
        <p class="r-hint">${U("ผู้จัดงานต้องอนุมัติก่อนจึงจะเข้าสู่ระบบได้ ระบบจะส่งอีเมลแจ้งเมื่ออนุมัติแล้ว", "The organizers approve each account first. You get an email when it is approved.")}</p>
        <div class="r-field"><label for="rv-reg-name">${U("ชื่อ-นามสกุล (ใช้ลงชื่อในผลรีวิว)", "Full name (used to sign your reviews)")} ${req}</label><input type="text" id="rv-reg-name" name="name" maxlength="150" autocomplete="name" required></div>
        <div class="r-field"><label for="rv-reg-email">${U("อีเมล", "Email")} ${req}</label><input type="email" id="rv-reg-email" name="email" maxlength="200" autocomplete="email" required></div>
        <div class="r-field"><label for="rv-reg-org">${U("สังกัด / หน่วยงาน", "Affiliation")}</label><input type="text" id="rv-reg-org" name="affiliation" maxlength="300" autocomplete="organization"></div>
        <fieldset class="r-field"><legend>${U("หมวดที่เชี่ยวชาญ", "Areas of expertise")}</legend><div id="rv-reg-cats"></div></fieldset>
        <div class="r-field"><label for="rv-reg-pw">${U("รหัสผ่าน (8 ตัวขึ้นไป)", "Password (8 characters or more)")} ${req}</label><input type="password" id="rv-reg-pw" name="password" minlength="8" autocomplete="new-password" required></div>
        ${HONEYPOT}
        <div class="r-actions"><button type="submit" class="r-btn">${U("สมัคร", "Sign up")}</button></div>
        <div class="g-wrap"><span class="r-hint">${U("หรือสมัครด้วย Google โดยไม่ต้องตั้งรหัสผ่าน (ใช้ชื่อ สังกัด และหมวดที่กรอกด้านบน)", "Or sign up with Google, no password needed (uses the name, affiliation and areas above)")}</span><div id="rv-reg-google"></div></div>
        <p class="r-msg" id="rv-reg-msg" role="status" tabindex="-1"></p>
      </form>
      <p class="r-switch">${U("มีบัญชีแล้ว?", "Already have an account?")} <a href="#signin">${U("เข้าสู่ระบบ", "Sign in")}</a></p>
    </div>`
  };
  return {
    intro: U("อ่านบทความที่ได้รับมอบหมาย ให้คะแนนตามเกณฑ์ 6 ข้อ แล้วส่งผลการพิจารณาพร้อมความเห็นและลงชื่อ",
      "Read the papers assigned to you, score them on 6 criteria, then send a decision with signed comments."),
    html: `
    ${gate({ title: U("เข้าสู่ระบบผู้รีวิว", "Reviewer sign-in"), hint: U("ใช้อีเมลที่สมัครเป็นผู้รีวิวไว้", "Use the email you signed up with."), signUp })}
    <div id="rs-app" hidden>
      <p class="r-msg" id="rv-msg" role="status"></p>
      <section id="rv-list" aria-labelledby="rv-list-title">
        <h2 id="rv-list-title" tabindex="-1">${U("บทความที่รอคุณรีวิว", "Papers awaiting your review")}</h2>
        <ul class="rv-papers" id="rv-papers"></ul>
      </section>
      <div id="rv-detail"></div>
      <details class="r-details"><summary>${U("ตั้งหรือเปลี่ยนรหัสผ่าน", "Set or change password")}</summary>
        <form class="r-form" id="rv-pw">
          <div class="r-field"><label for="rv-pw-old">${U("รหัสผ่านเดิม (เว้นว่างถ้าสมัครด้วย Google)", "Current password (leave empty if you signed up with Google)")}</label><input type="password" id="rv-pw-old" name="oldPassword" autocomplete="current-password"></div>
          <div class="r-field"><label for="rv-pw-new">${U("รหัสผ่านใหม่ (8 ตัวขึ้นไป)", "New password (8 characters or more)")}</label><input type="password" id="rv-pw-new" name="newPassword" minlength="8" autocomplete="new-password" required></div>
          <div class="r-actions"><button type="submit" class="r-btn secondary">${U("บันทึกรหัสผ่าน", "Save password")}</button></div>
        </form>
      </details>
    </div>`
  };
};
