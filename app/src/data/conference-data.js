/**
 * ข้อมูลทั้งหมดของเว็บ Mini-Conference อยู่ในไฟล์นี้ไฟล์เดียว (ทั้งภาษาไทยและอังกฤษ)
 * แก้ข้อความ/วันที่/รายชื่อที่นี่ แล้วรัน `npm run build` เว็บทุกหน้าทั้ง 2 ภาษาจะอัปเดตตาม
 *
 * รูปแบบข้อความ:
 *   { th: "ภาษาไทย", en: "English" }  → แสดงตามภาษาที่เลือก
 *   "ข้อความเดียว"                     → แสดงเหมือนกันทั้ง 2 ภาษา (เช่น ตัวเลข ชื่อคน)
 *
 * Placeholder ที่ใช้ (แสดงเป็นสีจางอัตโนมัติ):
 *   "[...]"            = ยังไม่ได้ตั้งชื่อ/ข้อความ
 *   "รอประกาศ" / "TBA" = ยังไม่มีข้อมูล
 *   "---"              = ยังไม่ได้ระบุชื่อคน
 */

const TBA = { th: "รอประกาศ", en: "TBA" };
const HEAD = { th: "หัวหน้า", en: "Head" };
const SUBHEAD = { th: "รองหัวหน้า", en: "Subhead" };
const LEAD = { th: "ผู้รับผิดชอบ", en: "Lead" };
const MEMBER = { th: "สมาชิก", en: "Member" };
const PR = { th: "ประชาสัมพันธ์", en: "Public Relations" };

const CONFERENCE_DATA = {
  course: {
    code: "300-1412",
    name: { th: "สัมมนาทางวิศวกรรมคอมพิวเตอร์", en: "Seminar in Computer Engineering" },
    faculty: { th: "คณะเทคโนโลยีดิจิทัล", en: "Faculty of Digital Technology" },
    institute: { th: "สถาบันเทคโนโลยีจิตรลดา", en: "Chitralada Technology Institute" },
    instituteShort: "CDTI",
    instituteUrl: "https://www.cdti.ac.th",
    siteUrl: "https://cpe-seminar-2026.netlify.app",   // ลิงก์เว็บจริง (ใช้บอก Google ว่ามี 2 ภาษา)
    instructors: ["Sumalee Unhavanich", "Arnon Rungsawang"],
    year: "2026"
  },

  conference: {
    acronym: "ICC-CDTI 2026",
    // ชื่อภาษาไทยแปลจากชื่ออังกฤษไว้ก่อน (ที่ประชุม 12/11/2026 ยังไม่ได้ตั้งชื่อไทย)
    name: { th: "การประชุมวิชาการด้านคอมพิวเตอร์ภายใน CDTI ครั้งที่ 1", en: "The 1st Internal Computing CDTI Mini-Conference" },
    // วัน เวลา ห้อง จากบอร์ด Jira VEN (VEN-1, VEN-3)
    date: { th: "22 มกราคม 2570", en: "22 January 2027" },
    dateNote: { th: "09:00–12:00 น.", en: "09:00–12:00" },
    venue: { th: "ห้อง 15309 และ 15312", en: "Rooms 15309 and 15312" },
    venueNote: { th: "สถาบันเทคโนโลยีจิตรลดา", en: "Chitralada Technology Institute" },
    format: { th: "บรรยาย + โปสเตอร์", en: "Oral + Poster" },
    audience: { th: "[กลุ่มเป้าหมาย เช่น นักศึกษา อาจารย์ และผู้สนใจด้านวิศวกรรมคอมพิวเตอร์]",
                en: "[Target audience, e.g. students, faculty and anyone interested in computer engineering]" },
    status: { th: "กำลังเตรียมงาน", en: "In preparation" }
  },

  stats: [
    { value: "14", label: { th: "ผู้เขียน", en: "Authors" } },
    { value: "14", label: { th: "บทความ", en: "Papers" } },
    { value: "4", label: { th: "นำเสนอแบบบรรยาย", en: "Oral presentations" } },
    { value: "10", label: { th: "นำเสนอแบบโปสเตอร์", en: "Poster presentations" } },
    { value: "9", label: { th: "สัปดาห์เตรียมงาน", en: "Weeks of preparation" } }
  ],

  // กำหนดการสำคัญ — ใส่วันที่จริงแทน TBA เมื่อตกลงแล้ว เช่น date: { th: "15 ธ.ค. 2569", en: "15 Dec 2026" }
  dates: [
    { week: 3, title: { th: "ประกาศรับบทความ", en: "Call for papers" }, date: TBA },
    { week: 4, title: { th: "เปิดระบบส่งบทความ", en: "Submission opens" }, date: TBA },
    { week: 6, title: { th: "ปิดรับบทความ", en: "Submission deadline" }, date: TBA, key: true },
    { week: 7, title: { th: "แจ้งผลการพิจารณา", en: "Notification of acceptance" }, date: TBA },
    { week: 8, title: { th: "ส่งบทความฉบับสมบูรณ์", en: "Camera-ready due" }, date: TBA },
    { week: 9, title: { th: "วันจัดงาน", en: "Conference day" }, date: { th: "22 มกราคม 2570", en: "22 January 2027" }, key: true }
  ],

  // ขอบเขตหัวข้อ 3 กลุ่ม (ปรับ 22/12/2026) (ตกลงในที่ประชุม 12/11/2026) — คำอธิบายเป็นร่าง แก้ได้
  topics: [
    { icon: "shield", name: { th: "ความมั่นคงปลอดภัย", en: "Security" },
      desc: { th: "ความปลอดภัยของระบบ เครือข่าย และข้อมูล", en: "System, network and data security" } },
    { icon: "database", name: { th: "โครงสร้างพื้นฐาน", en: "Infrastructure" },
      desc: { th: "ระบบจัดเก็บและประมวลผลข้อมูล คลาวด์ เครือข่าย และอุปกรณ์ IoT", en: "Data storage and processing, cloud, networks and IoT devices" } },
    { icon: "cpu", name: { th: "การเรียนรู้ของเครื่องและปัญญาประดิษฐ์", en: "ML / AI" },
      desc: { th: "โมเดลการเรียนรู้ของเครื่อง ระบบอัจฉริยะ การประมวลผลภาษาและภาพ", en: "Machine learning models, intelligent systems, language and image processing" } }
  ],

  // วิทยากร — เติมเมื่อได้ชื่อ
  keynotes: [
    { name: { th: "[ชื่อวิทยากร]", en: "[Speaker name]" }, affiliation: { th: "[หน่วยงาน]", en: "[Affiliation]" }, talk: { th: "[หัวข้อบรรยาย]", en: "[Talk title]" } },
    { name: { th: "[ชื่อวิทยากร]", en: "[Speaker name]" }, affiliation: { th: "[หน่วยงาน]", en: "[Affiliation]" }, talk: { th: "[หัวข้อบรรยาย]", en: "[Talk title]" } }
  ],

  // กำหนดการวันงาน จาก Jira VEN-1 — แท็บละห้อง (type: break / talk / oral / poster)
  program: [
    {
      tab: { th: "ห้องหลัก 15309", en: "Main room 15309" },
      items: [
        { time: "09:00–09:30", type: "talk", title: { th: "เปิดงาน", en: "Opening" } },
        { time: "09:30–09:50", type: "oral", title: { th: "นำเสนอบทความที่ 1", en: "Paper 1" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "09:50–10:10", type: "oral", title: { th: "นำเสนอบทความที่ 2", en: "Paper 2" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "10:10–10:40", type: "break", title: { th: "พักเบรก", en: "Break" }, note: { th: "น้ำดื่มและอาหารว่าง · กิจกรรมสติกเกอร์โหวต", en: "Drinks and snacks · Sticker voting" } },
        { time: "10:40–11:00", type: "oral", title: { th: "นำเสนอบทความที่ 3", en: "Paper 3" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "11:00–11:20", type: "oral", title: { th: "นำเสนอบทความที่ 4", en: "Paper 4" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "11:20–11:40", type: "talk", title: { th: "ปิดงาน", en: "Closing" } }
      ]
    },
    {
      tab: { th: "ห้องเสริม 15312", en: "Second room 15312" },
      items: [
        { time: "09:00–09:30", type: "talk", title: { th: "เปิดงาน", en: "Opening" } },
        { time: "09:30–09:50", type: "oral", title: { th: "นำเสนอบทความที่ 1", en: "Paper 1" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "09:50–10:10", type: "oral", title: { th: "นำเสนอบทความที่ 2", en: "Paper 2" }, note: { th: "[ชื่อบทความ]", en: "[Paper title]" } },
        { time: "10:10–10:40", type: "break", title: { th: "พักเบรก", en: "Break" }, note: { th: "น้ำดื่มและอาหารว่าง · กิจกรรมสติกเกอร์โหวต", en: "Drinks and snacks · Sticker voting" } }
      ]
    }
  ],

  // ทีมผู้จัดงาน (ที่ประชุม 12/11/2026) — people: บทบาท + ชื่อ, ยังไม่มีคนใส่ "---"
  // ชื่อแสดงเป็นภาษาไทยทั้ง 2 ภาษาไปก่อน ถ้ามีชื่อสะกดอังกฤษให้เขียน name: { th: "...", en: "..." }
  teams: [
    { id: "chair", name: { th: "ประธานจัดงาน", en: "General Chair" }, duty: { th: "ประสานงานภาพรวมของทุกทีม", en: "Overall coordination" },
      people: [{ role: HEAD, name: "วีรภัทร สาลีผล" }] },
    { id: "tpc", name: { th: "ฝ่ายวิชาการ", en: "Technical Chair" }, duty: { th: "พิจารณาบทความและจัดโปรแกรม", en: "Paper review and program" },
      people: [{ role: HEAD, name: "พชร เพิ่มพูล" }, { role: SUBHEAD, name: "พัชรนันท์ หทัยภรณ์พงศ์" },
        { role: MEMBER, name: "ชิษณุชา ธัมสัตยา" }, { role: MEMBER, name: "นราธิป วิชาธีรสกุล" }, { role: MEMBER, name: "ณิชาภัทร ปัสเสนะ" }] },
    { id: "web", name: { th: "ฝ่ายเว็บไซต์และประชาสัมพันธ์", en: "Website & Public Chair" }, duty: { th: "เว็บไซต์ ระบบส่งบทความ และการประชาสัมพันธ์", en: "Website, submission system and publicity" },
      people: [{ role: "Frontend", name: "กฤตชัย พรายศรี" }, { role: "Backend", name: "จุลพงศ์ ณ ลำพูน" },
        { role: MEMBER, name: "ณัฏฐานนท์ จันทรบุตร" }, { role: PR, name: "จิระ ทดลา" }, { role: PR, name: "ธนพนธ์ แก้วแจ่มใส" }] },
    { id: "design", name: { th: "ฝ่ายออกแบบ", en: "Design" }, duty: { th: "อัตลักษณ์ของงาน โปสเตอร์ และสื่อต่าง ๆ", en: "Visual identity, posters and media" },
      people: [{ role: LEAD, name: "เนติ อนันต์กุล" }, { role: MEMBER, name: "สุภมงคล ชอบรัมย์" }] },
    { id: "venue", name: { th: "ฝ่ายสถานที่และการจัดงาน", en: "Venue & Logistics" }, duty: { th: "ห้อง อุปกรณ์ และการจัดงานในวันจริง", en: "Room, equipment and event operation" },
      people: [{ role: HEAD, name: "กมลวรรณ คันศร" }, { role: SUBHEAD, name: "ชินวัตร กิตติ๊ะ" },
        { role: MEMBER, name: "วีระชัย สงวนกิตติพันธ์" }, { role: MEMBER, name: "ศุภณัฐ ฉวีวรรณ" }] },
    { id: "pub", name: { th: "ฝ่ายสิ่งพิมพ์", en: "Publication Team" }, duty: { th: "เทมเพลตบทความและรวมเล่มบทความ", en: "Templates and proceedings" },
      people: [{ role: HEAD, name: "---" }] }
  ],

  // แผนงาน 9 สัปดาห์ (จากสไลด์ Week 1)
  roadmap: [
    { week: 1, title: { th: "เปิดโครงการและตั้งทีม", en: "Conference kickoff and organization" }, done: true },
    { week: 2, title: { th: "พัฒนาบทความวิจัย", en: "Research paper development" } },
    { week: 3, title: { th: "ประกาศรับบทความและนโยบายการพิจารณา", en: "CFP and review policy" } },
    { week: 4, title: { th: "เว็บไซต์และระบบส่งบทความ", en: "Website and submission system" } },
    { week: 5, title: { th: "เตรียมการพิจารณาบทความ", en: "Peer review preparation" } },
    { week: 6, title: { th: "ปิดรับบทความ ฝึกการนำเสนอ", en: "Submission deadline and presentation skills" } },
    { week: 7, title: { th: "ประชุมคณะกรรมการวิชาการและตัดสินผล", en: "PC meeting and decisions" } },
    { week: 8, title: { th: "เตรียมงานและซ้อมใหญ่", en: "Final preparation and rehearsal" } },
    { week: 9, title: { th: "วันจัดงาน", en: "Mini-Conference" } }
  ],

  // ขั้นตอนของงานประชุมวิชาการ (จากสไลด์ Week 1)
  workflow: [
    { th: "ประกาศรับบทความ", en: "Call for Papers" }, { th: "ส่งบทความ", en: "Paper Submission" },
    { th: "พิจารณาบทความ", en: "Peer Review" }, { th: "ประชุมคณะกรรมการวิชาการ", en: "PC Meeting" },
    { th: "แจ้งผลการพิจารณา", en: "Acceptance" }, { th: "ส่งฉบับสมบูรณ์", en: "Camera-Ready" },
    { th: "จัดทำกำหนดการ", en: "Program" }, { th: "วันจัดงาน", en: "Conference Day" },
    { th: "รวมเล่มบทความ", en: "Proceedings" }
  ],

  submission: {
    systemNote: { th: "ส่งบทความ ตรวจสอบสถานะ และส่งฉบับสมบูรณ์ผ่านระบบออนไลน์ได้ที่นี่", en: "Submit a paper, check its status and send the camera-ready version online." },
    length: { th: "[จำนวนหน้า]", en: "[Page limit]" },
    language: { th: "[ภาษาของบทความ]", en: "[Paper language]" },
    review: { th: "[รูปแบบการพิจารณา เช่น ไม่เปิดเผยชื่อทั้งสองฝ่าย]", en: "[Review type, e.g. double-blind]" },
    templates: [
      { key: "word", label: { th: "เทมเพลต Word", en: "Word template" }, file: "" }
    ]
  },

  // ระยะเวลาพิจารณาบทความ (NEW-01) — ตัวอย่างเบื้องต้น รอทีมยืนยัน
  reviewTimeline: [
    { step: { th: "รับเข้า", en: "Submission" }, who: { th: "ผู้เขียน", en: "Authors" }, time: { th: "เปิดรับจนถึงวันปิดรับ (สัปดาห์ที่ 6)", en: "Until the submission deadline (week 6)" }, page: "paper-submit" },
    { step: { th: "สแกนแบบเร็ว", en: "Quick screening" }, who: { th: "ฝ่ายวิชาการ", en: "Technical Chair" }, time: { th: "ภายใน 2 วันหลังรับเข้า", en: "Within 2 days of submission" }, page: "paper-scan" },
    { step: { th: "ส่งต่อผู้รีวิว", en: "Assign reviewers" }, who: { th: "ฝ่ายวิชาการ", en: "Technical Chair" }, time: { th: "วันเดียวกับที่สแกนผ่าน", en: "Same day as screening" }, page: "paper-scan" },
    { step: { th: "รีวิว", en: "Review" }, who: { th: "ผู้รีวิว", en: "Reviewers" }, time: { th: "7 วันนับจากวันที่ได้รับ", en: "7 days after assignment" }, page: "reviewer" },
    { step: { th: "ตรวจผลและส่งกลับผู้เขียน", en: "Check and send results" }, who: { th: "ฝ่ายวิชาการ", en: "Technical Chair" }, time: { th: "2 วันหลังรีวิวเสร็จ (ไม่เกินสัปดาห์ที่ 7)", en: "2 days after review (by week 7)" }, page: "paper-results" },
    { step: { th: "ส่งฉบับสมบูรณ์", en: "Camera-ready" }, who: { th: "ผู้เขียน", en: "Authors" }, time: { th: "5 วันหลังได้รับผล (สัปดาห์ที่ 8)", en: "5 days after results (week 8)" }, page: "camera-ready" },
    { step: { th: "จัดหมวดและ Export ตารางนำเสนอ", en: "Group and export schedule" }, who: { th: "ฝ่ายวิชาการ", en: "Technical Chair" }, time: { th: "หลังรับฉบับสมบูรณ์ครบ", en: "After all camera-ready papers arrive" }, page: "paper-report" }
  ],

  registration: {
    fee: TBA,
    // จาก Jira VEN-4 (ลงทะเบียนแบบกระดาษหน้าห้อง) และ VEN-1 (60 คน)
    note: { th: "ลงชื่อแบบกระดาษที่จุดลงทะเบียนหน้าห้องจัดงาน เปิดก่อน 09:00 น. รับผู้เข้าร่วม 60 คน", en: "Sign in on paper at the registration desk outside the room. It opens before 09:00. There are 60 seats." },
    types: [
      { name: { th: "ผู้นำเสนอบทความ", en: "Author / presenter" }, detail: { th: "ลงทะเบียนพร้อมส่งบทความ", en: "Register when you submit your paper" } },
      { name: { th: "ผู้เข้าร่วมทั่วไป", en: "Attendee" }, detail: TBA }
    ]
  },

  venue: {
    // ห้องจาก Jira VEN-3 — ยังไม่มีชื่ออาคาร
    name: { th: "ห้องหลัก 15309 · ห้องเสริม 15312", en: "Main room 15309 · Second room 15312" },
    address: { th: "สถาบันเทคโนโลยีจิตรลดา [อาคาร]", en: "Chitralada Technology Institute [building]" },
    // ข้อมูลวันงาน จาก Jira VEN-1, VEN-2, VEN-5, VEN-6
    dayInfo: [
      { th: "รับผู้เข้าร่วม 60 คน", en: "60 seats" },
      { th: "มีน้ำดื่มและอาหารว่างช่วงพักเบรก 10:10–10:40 น.", en: "Drinks and snacks in the 10:10–10:40 break" },
      { th: "ช่วงพักมีกิจกรรมสติกเกอร์โหวต", en: "Sticker voting during the break" },
      { th: "มีการถ่ายภาพและวิดีโอตลอดงาน", en: "The event will be photographed and filmed" }
    ]
  },

  // รูปประกอบ (อยู่ใน src/img) — ภาพจริงจากเว็บสถาบันเทคโนโลยีจิตรลดา (cdti.ac.th)
  // เปลี่ยนรูปได้: วางไฟล์ใหม่ใน src/img แล้วแก้ชื่อไฟล์ตรงนี้
  images: {
    hero: { file: "cdti-cpe-lab-group.jpg",
      alt: { th: "นักศึกษาวิศวกรรมคอมพิวเตอร์ CDTI ทำงานกับอุปกรณ์ในห้องปฏิบัติการ", en: "CDTI computer engineering students working with lab equipment" },
      credit: "สถาบันเทคโนโลยีจิตรลดา: หลักสูตรวิศวกรรมคอมพิวเตอร์", source: "https://www.cdti.ac.th/branch/computer-engineering-program/" },
    poster: { file: "cdti-students-team.jpg",
      alt: { th: "นักศึกษา CDTI ช่วยกันทำงานที่โต๊ะคอมพิวเตอร์", en: "CDTI students working together at a computer" },
      credit: "สถาบันเทคโนโลยีจิตรลดา: หลักสูตรวิศวกรรมคอมพิวเตอร์", source: "https://www.cdti.ac.th/branch/computer-engineering-program/" },
    research: { file: "cdti-cpe-hardware.jpg",
      alt: { th: "นักศึกษา CDTI วัดค่าวงจรบนแผงคอมพิวเตอร์", en: "A CDTI student measuring a computer circuit board" },
      credit: "สถาบันเทคโนโลยีจิตรลดา: หลักสูตรวิศวกรรมคอมพิวเตอร์", source: "https://www.cdti.ac.th/branch/computer-engineering-program/" },
    panel: { file: "cdti-server-room.jpg",
      alt: { th: "นักศึกษา CDTI ทำงานในห้องเซิร์ฟเวอร์", en: "CDTI students working in a server room" },
      credit: "สถาบันเทคโนโลยีจิตรลดา: คณะเทคโนโลยีดิจิทัล", source: "https://www.cdti.ac.th/faculty/faculty-of-digital-technology/" }
  },

  contact: {
    email: TBA,
    phone: TBA,
    office: { th: "คณะเทคโนโลยีดิจิทัล สถาบันเทคโนโลยีจิตรลดา", en: "Faculty of Digital Technology, Chitralada Technology Institute" }
  }
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = CONFERENCE_DATA;
}
