// NEW-08 paper report. toCsv is pure so tests/paper-report-csv.test.js can require this file in Node.
(function () {
  /** rows: array of arrays. Output opens in Excel with Thai text (UTF-8 BOM, CRLF, all fields quoted). */
  function toCsv(rows) {
    const cell = (v) => {
      let s = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // CSV formula injection: authors control title and names
      return '"' + s.replace(/"/g, '""') + '"';
    };
    return "﻿" + rows.map((r) => r.map(cell).join(",") + "\r\n").join("");
  }
  if (typeof module !== "undefined") module.exports = { toCsv };
  if (typeof document === "undefined") return;

  const S = window.ReviewStore;
  const $ = (id) => document.getElementById(id);
  const en = S.lang === "en";
  const order = Object.keys(S.CATEGORY);
  const papers = S.list().sort((a, b) =>
    order.indexOf(a.category) - order.indexOf(b.category) || a.id.localeCompare(b.id, "en", { numeric: true }));
  const fields = (p) => [
    p.id, p.title, (p.authors || []).map((a) => a.name).join(", "),
    S.label(S.CATEGORY, p.category), S.label(S.STATUS, p.status),
    p.review && p.review.decision ? S.label(S.DECISION, p.review.decision) : ""
  ];
  let shown = [];

  for (const [id, map] of [["pr-category", S.CATEGORY], ["pr-status", S.STATUS]])
    for (const key of Object.keys(map)) $(id).add(new Option(S.label(map, key), key));

  $("pr-counts").innerHTML = order.map((k) =>
    `<li>${S.esc(S.label(S.CATEGORY, k))} <strong>${papers.filter((p) => p.category === k).length}</strong></li>`).join("");

  function render() {
    const c = $("pr-category").value, s = $("pr-status").value;
    shown = papers.filter((p) => (!c || p.category === c) && (!s || p.status === s));
    $("pr-total").textContent = en ? `Showing ${shown.length} of ${papers.length} papers`
      : `แสดง ${shown.length} จาก ${papers.length} บทความ`;
    $("pr-export").disabled = !shown.length;
    $("pr-rows").innerHTML = shown.map((p) => {
      const [code, title, authors, category, status, decision] = fields(p).map(S.esc);
      return `<tr><th scope="row">${code}</th><td>${title}</td><td>${authors}</td><td>${category}</td>` +
        `<td><span class="r-badge" data-status="${S.esc(p.status)}">${status}</span></td><td>${decision || "-"}</td></tr>`;
    }).join("") || `<tr><td colspan="6">${en ? "No papers match these filters." : "ไม่พบบทความตามตัวกรองนี้"}</td></tr>`;
  }

  $("pr-category").addEventListener("change", render);
  $("pr-status").addEventListener("change", render);
  $("pr-print").addEventListener("click", () => window.print());
  $("pr-export").addEventListener("click", () => {
    const head = en ? ["Code", "Title", "Authors", "Category", "Status", "Decision"]
      : ["รหัส", "ชื่อบทความ", "ผู้เขียน", "หมวดหมู่", "สถานะ", "ผลการพิจารณา"];
    const url = URL.createObjectURL(new Blob([toCsv([head, ...shown.map(fields)])], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `icc-papers-${new Date().toLocaleDateString("sv")}.csv`; // "sv" = local YYYY-MM-DD
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
})();
