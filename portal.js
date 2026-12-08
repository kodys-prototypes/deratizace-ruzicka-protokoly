/* Prototyp – klientský portál (jen čtení). Sdílí data s technikem a manažerem. */
let db = Store.load();
const view = document.getElementById("view");
const layer = document.getElementById("layer");
const USER = { jmeno: "Petra Nová", email: "sprava@sbdjaro.cz", role: "Správkyně objektů", klienti: ["k4", "k3"] };
const ui = { scope: "vse", prov: "", rok: String(new Date().getFullYear()), q: "" };

/* ---------- co klient smí vidět ---------- */
const myClients = () => USER.klienti.map(klient).filter(Boolean);
const scopeIds = () => (ui.scope === "vse" ? USER.klienti : [ui.scope]);
const inScope = (p) => scopeIds().includes(p.klientId);
/* jen hotové a odeslané protokoly – rozpracované, plánované pokyny a ceny klient nevidí */
const visible = () => db.protokoly.filter((p) => inScope(p) && p.stav === "Hotový" && !p.cekaNaOdeslani).sort((a, b) => b.termin.localeCompare(a.termin));
const planned = () => db.protokoly.filter((p) => inScope(p) && p.stav === "Naplánovaný" && new Date(p.termin) >= new Date(new Date().toDateString())).sort((a, b) => a.termin.localeCompare(b.termin));
const myProvozovny = () => myClients().filter((k) => scopeIds().includes(k.id)).flatMap((k) => k.provozovny.map((pr) => ({ k, pr })));

/* ---------- výsledek zásahu ---------- */
const worst = (p) => p.nalezy.reduce((m, n) => Math.max(m, n.uroven ?? -1), -1);
function result(p) {
  const w = worst(p);
  if (w <= 0) return `<span class="lv lv0">Bez výskytu</span>`;
  const pests = p.nalezy.filter((n) => n.uroven === w).map((n) => n.skudce).join(", ");
  return `<span class="lv lv${w}">${esc(pests)}: ${CISELNIKY.urovne[w].toLowerCase()} výskyt</span>`;
}
const lastFor = (provId) => visible().find((p) => p.provozovnaId === provId);
const nextFor = (provId) => planned().find((p) => p.provozovnaId === provId);

let toastTimer;
function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = msg;
  t.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:24px;right:auto;width:max-content;max-width:90vw";
  document.body.appendChild(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3200);
}

/* ---------- rámec ---------- */
function renderChrome(active) {
  const items = [["prehled", "Přehled"], ["protokoly", "Protokoly"], ["provozovny", "Provozovny"], ["dokumenty", "Dokumenty"]];
  document.getElementById("nav").innerHTML = items.map(([id, l]) => `<a href="#/${id}" class="${active === id ? "active" : ""}">${l}</a>`).join("");
  const sc = document.getElementById("scope");
  sc.innerHTML = `<option value="vse">Všichni klienti (${USER.klienti.length})</option>` + myClients().map((k) => `<option value="${k.id}" ${ui.scope === k.id ? "selected" : ""}>${esc(k.nazev)}</option>`).join("");
  sc.value = ui.scope;
}

/* ---------- Přehled ---------- */
function pagePrehled() {
  const vis = visible(), next = planned()[0], last = vis[0];
  const year = vis.filter((p) => new Date(p.termin).getFullYear() === new Date().getFullYear());
  // otevřená doporučení = doporučení z posledního protokolu každé provozovny
  const lastPerProv = myProvozovny().map(({ pr }) => lastFor(pr.id)).filter(Boolean);
  const recos = lastPerProv.flatMap((p) => p.doporuceni.map((d) => ({ d, p })));
  const defects = lastPerProv.flatMap((p) => Object.entries(p.nedostatky).filter(([, v]) => v).map(([, v]) => ({ d: v, p })));
  const scopeName = ui.scope === "vse" ? myClients().map((k) => k.nazev).join(" a ") : klient(ui.scope).nazev;

  view.innerHTML = `<div class="p-hello"><div><h1>Dobrý den, ${esc(USER.jmeno)}</h1><div class="sub">${esc(scopeName)}</div></div></div>
    <div class="p-cards">
      <a class="p-card dark" ${last ? `href="#/protokol/${last.id}"` : ""}><div class="lbl">Poslední zásah</div><div class="big">${last ? dateLong(last.termin) : "—"}</div><div class="sub">${last ? `${esc(provozovna(last.provozovnaId).nazev)} · ${esc(last.typ)}` : "Zatím žádný"}</div></a>
      <div class="p-card"><div class="lbl">Příští plánovaný zásah</div><div class="big">${next ? dateLong(next.termin) : "—"}</div><div class="sub">${next ? `${esc(provozovna(next.provozovnaId).nazev)} · ${esc(next.typ)}` : "Termín domluvíme"}</div></div>
      <a class="p-card" href="#/protokoly"><div class="lbl">Protokoly letos</div><div class="big">${year.length}</div><div class="sub">ke stažení v PDF</div></a>
      <div class="p-card"><div class="lbl">Doporučení k řešení</div><div class="big">${recos.length + defects.length}</div><div class="sub">z posledních zásahů</div></div>
    </div>
    <div class="section-title" style="margin-top:26px">Provozovny</div>
    <div class="prov-grid">${myProvozovny().map(({ k, pr }) => provCard(k, pr)).join("")}</div>
    <div class="cols" style="margin-top:22px">
      <div class="panel"><div class="panel-h"><h3>Co od vás potřebujeme</h3><span class="small muted">nedostatky a doporučení z posledních zásahů</span></div><div class="panel-b">
        ${defects.map(({ d, p }) => `<div class="reco"><span class="ic" style="background:var(--warn-soft);color:var(--warn)">${icon("alert", 16)}</span><div><b>${esc(d)}</b><span>${esc(provozovna(p.provozovnaId).nazev)} · zjištěno ${dateLong(p.termin)} · <a href="#/protokol/${p.id}">protokol ${esc(p.cislo)}</a></span></div></div>`).join("")}
        ${recos.map(({ d, p }) => `<div class="reco"><span class="ic">${icon("check", 16)}</span><div><b>${esc(d)}</b><span>${esc(provozovna(p.provozovnaId).nazev)} · ${dateLong(p.termin)} · <a href="#/protokol/${p.id}">protokol ${esc(p.cislo)}</a></span></div></div>`).join("")}
        ${recos.length + defects.length ? "" : `<div class="small muted">Žádná doporučení – vše v pořádku.</div>`}
      </div></div>
      <div class="panel"><div class="panel-h"><h3>Potřebujete zásah?</h3></div><div class="panel-b">
        <div class="contact">
          <a href="tel:${esc((FIRMA.telefon || "").replace(/\s/g, ""))}">${icon("phone", 18)} ${esc(FIRMA.telefon || "")}</a>
          <a href="mailto:${esc(FIRMA.email)}?subject=${encodeURIComponent("Požadavek na zásah – " + scopeName)}">${icon("mail", 18)} ${esc(FIRMA.email)}</a>
        </div>
        <div class="readonly-note">${icon("clock", 15)}<span>Mimořádný zásah, změnu termínu nebo dotaz k protokolu vyřídíme telefonicky nebo e-mailem. Portál slouží k nahlížení.</span></div>
      </div></div>
    </div>`;
}
function provCard(k, pr) {
  const last = lastFor(pr.id), next = nextFor(pr.id);
  const w = last ? Math.max(0, worst(last)) : null;
  return `<a class="prov ${w != null ? "t" + w : ""}" href="#/provozovna/${pr.id}">
    <div><h3>${esc(pr.nazev)}</h3><div class="addr">${esc(k.nazev)} · ${esc(pr.adresa)}</div></div>
    <div>${last ? result(last) : `<span class="lv lvn">Bez kontroly</span>`}</div>
    <div class="facts"><div><span>Poslední kontrola</span>${last ? dateLong(last.termin) : "—"}</div><div><span>Příští zásah</span>${next ? dateLong(next.termin) : "—"}</div></div></a>`;
}

/* ---------- Protokoly ---------- */
function pageProtokoly() {
  const years = [...new Set(visible().map((p) => String(new Date(p.termin).getFullYear())))].sort().reverse();
  view.innerHTML = `<div class="p-hello"><div><h1>Protokoly</h1><div class="sub">Všechny protokoly o provedených zásazích ke stažení.</div></div><span class="spacer"></span>
      <button class="btn" data-a="audit">${icon("download", 18)} Přehled pro audit (CSV)</button></div>
    <div class="toolbar">
      <div class="search">${icon("search", 18)}<input class="input" placeholder="Hledat číslo, provozovnu, škůdce…" data-q value="${esc(ui.q)}"></div>
      <select class="input" data-f="prov"><option value="">Všechny provozovny</option>${myProvozovny().map(({ pr }) => `<option value="${pr.id}" ${ui.prov === pr.id ? "selected" : ""}>${esc(pr.nazev)}</option>`).join("")}</select>
      <select class="input" data-f="rok"><option value="">Všechny roky</option>${years.map((y) => `<option ${ui.rok === y ? "selected" : ""}>${y}</option>`).join("")}</select>
    </div><div class="tbl-wrap" id="list"></div>`;
  renderList();
}
function filtered() {
  const q = ui.q.trim().toLowerCase();
  return visible().filter((p) => (!ui.prov || p.provozovnaId === ui.prov) && (!ui.rok || String(new Date(p.termin).getFullYear()) === ui.rok)
    && (!q || `${p.cislo} ${provozovna(p.provozovnaId).nazev} ${p.typ} ${p.nalezy.map((n) => n.skudce).join(" ")}`.toLowerCase().includes(q)));
}
function renderList() {
  const items = filtered();
  document.getElementById("list").innerHTML = items.length ? `<table class="tbl"><thead><tr><th>Datum</th><th>Provozovna</th><th class="hide-sm">Práce</th><th>Výsledek</th><th class="num">Protokol</th></tr></thead><tbody>
    ${items.map((p) => `<tr class="click" data-href="#/protokol/${p.id}"><td>${dateLong(p.termin)}</td><td><b>${esc(provozovna(p.provozovnaId).nazev)}</b><div class="sub">${esc(klient(p.klientId).nazev)}</div></td>
      <td class="hide-sm">${esc(p.typ)}<div class="sub">${esc(p.podtyp)}</div></td><td>${result(p)}</td><td class="num"><a class="btn sm" href="#/protokol/${p.id}">${icon("file", 15)} ${esc(p.cislo)}</a></td></tr>`).join("")}
    </tbody></table>` : `<div class="empty">Žádný protokol neodpovídá filtru.</div>`;
}

function pageProtokol(id) {
  const p = protokol(id);
  if (!p || !inScope(p) || p.stav !== "Hotový") { ui.scope = "vse"; if (!p || !USER.klienti.includes(p.klientId) || p.stav !== "Hotový") return go("#/protokoly"); }
  const pr = provozovna(p.provozovnaId);
  view.innerHTML = `<div class="p-hello"><div><div class="p-crumb"><a href="#/protokoly">Protokoly</a> / <a href="#/provozovna/${pr.id}">${esc(pr.nazev)}</a></div><h1>Protokol ${esc(p.cislo)}</h1><div class="sub">${dateLong(p.termin)} · ${esc(p.typ)} · ${esc(p.podtyp)}</div></div>
      <span class="spacer"></span><button class="btn primary" data-a="print">${icon("download", 18)} Stáhnout PDF</button></div>
    <div class="cols side" style="margin-top:0">
      <div class="pdf-desktop">${pdfHtml(p)}</div>
      <div>
        <div class="panel"><div class="panel-h"><h3>Výsledek</h3></div><div class="panel-b">
          ${p.nalezy.length ? p.nalezy.map((n) => `<div class="row" style="padding:6px 0"><span class="grow">${esc(n.skudce)}</span><span class="lv lv${Math.max(0, n.uroven ?? 0)}">${CISELNIKY.urovne[n.uroven ?? 0]}</span></div>`).join("") : `<div class="small muted">Bez nálezu.</div>`}
        </div></div>
        ${p.doporuceni.length || Object.values(p.nedostatky).some(Boolean) ? `<div class="panel"><div class="panel-h"><h3>Co od vás potřebujeme</h3></div><div class="panel-b">
          ${Object.values(p.nedostatky).filter(Boolean).map((d) => `<div class="reco"><span class="ic" style="background:var(--warn-soft);color:var(--warn)">${icon("alert", 16)}</span><div><b>${esc(d)}</b></div></div>`).join("")}
          ${p.doporuceni.map((d) => `<div class="reco"><span class="ic">${icon("check", 16)}</span><div><b>${esc(d)}</b></div></div>`).join("")}</div></div>` : ""}
        <div class="panel"><div class="panel-b" style="padding-top:14px"><div class="readonly-note" style="margin:0">${icon("mail", 15)}<span>PDF jsme poslali e-mailem ${p.dokonceno ? dateLong(p.dokonceno) : ""} na ${esc(klient(p.klientId).email || "e-mail klienta")}.</span></div></div></div>
      </div></div>`;
}

/* ---------- Provozovny ---------- */
function pageProvozovny() {
  view.innerHTML = `<div class="p-hello"><div><h1>Provozovny</h1><div class="sub">Stav podle posledního zásahu na každém místě.</div></div></div>
    <div class="prov-grid">${myProvozovny().map(({ k, pr }) => provCard(k, pr)).join("")}</div>`;
}
function pageProvozovna(id) {
  const pr = provozovna(id); const k = db.klienti.find((x) => x.provozovny.includes(pr));
  if (!pr || !USER.klienti.includes(k.id)) return go("#/provozovny");
  const hist = db.protokoly.filter((p) => p.provozovnaId === id && p.stav === "Hotový" && !p.cekaNaOdeslani).sort((a, b) => a.termin.localeCompare(b.termin));
  const cols = hist.slice(-8);
  const pests = [...new Set(cols.flatMap((p) => p.nalezy.map((n) => n.skudce)))];
  const last = hist[hist.length - 1], next = nextFor(id) || db.protokoly.filter((p) => p.provozovnaId === id && p.stav === "Naplánovaný").sort((a, b) => a.termin.localeCompare(b.termin))[0];
  const docs = (db.dokumenty || []).filter((d) => d.provozovnaId === id);
  const inst = hist.slice().reverse().find((p) => p.instalace?.length)?.instalace || [];
  view.innerHTML = `<div class="p-hello"><div><div class="p-crumb"><a href="#/provozovny">Provozovny</a> / ${esc(k.nazev)}</div><h1>${esc(pr.nazev)}</h1><div class="sub">${esc(pr.adresa)}</div></div></div>
    <div class="p-cards three">
      <div class="p-card"><div class="lbl">Poslední kontrola</div><div class="big">${last ? dateLong(last.termin) : "—"}</div><div class="sub">${last ? result(last) : ""}</div></div>
      <div class="p-card"><div class="lbl">Příští zásah</div><div class="big">${next ? dateLong(next.termin) : "—"}</div><div class="sub">${next ? esc(next.typ) : "Termín domluvíme"}</div></div>
      <div class="p-card"><div class="lbl">Instalace na místě</div><div class="big">${inst.reduce((s, i) => s + Number(i.pocet || 0), 0)}</div><div class="sub">${inst.map((i) => `${esc(i.typ)} ${i.pocet}×`).join(", ") || "bez staničení"}</div></div>
    </div>
    <div class="panel" style="margin-top:18px"><div class="panel-h"><h3>Vývoj výskytu škůdců</h3><span class="small muted">posledních ${cols.length} zásahů · klikněte na sloupec pro protokol</span></div>
      <div class="panel-b" style="overflow-x:auto">${cols.length && pests.length ? `<table class="matrix"><thead><tr><th>Škůdce</th>${cols.map((p) => `<th><a href="#/protokol/${p.id}" style="color:inherit">${new Date(p.termin).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "2-digit" })}</a></th>`).join("")}</tr></thead>
        <tbody>${pests.map((s) => `<tr><td>${esc(s)}</td>${cols.map((p) => { const n = p.nalezy.find((x) => x.skudce === s); return n && n.uroven != null ? `<td><a class="cell lv${n.uroven}" href="#/protokol/${p.id}" title="${esc(CISELNIKY.urovne[n.uroven])}">${esc(CISELNIKY.urovne[n.uroven])}</a></td>` : `<td><span class="cell lvn">–</span></td>`; }).join("")}</tr>`).join("")}</tbody></table>
        <div class="readonly-note">${icon("file", 15)}<span>Přehled se hodí pro audity (IFS, BRC, hygiena) – stáhněte ho na stránce Protokoly.</span></div>`
        : `<div class="small muted">Zatím bez záznamu o výskytu.</div>`}</div></div>
    <div class="cols even">
      <div class="panel"><div class="panel-h"><h3>Protokoly</h3></div><div class="panel-b flush"><table class="tbl">${hist.slice().reverse().map((p) => `<tr class="click" data-href="#/protokol/${p.id}"><td>${dateLong(p.termin)}</td><td>${esc(p.typ)}</td><td>${result(p)}</td><td class="num"><span class="sub">${esc(p.cislo)}</span></td></tr>`).join("") || `<tr><td class="empty">Žádné protokoly.</td></tr>`}</table></div></div>
      <div class="panel"><div class="panel-h"><h3>Kontakt a dokumenty</h3></div><div class="panel-b">
        <dl class="kv-list"><dt>Kontaktní osoba</dt><dd>${esc(pr.kontakt || "—")}</dd><dt>Telefon</dt><dd>${esc(pr.telefon || "—")}</dd></dl>
        ${docs.length ? `<div class="section-title">Dokumenty</div>${docs.map(docRow).join("")}` : ""}
      </div></div>
    </div>`;
}

/* ---------- Dokumenty ---------- */
const docRow = (d) => `<div class="row" style="padding:9px 0;border-top:1px solid var(--line-2)"><span class="muted">${icon("file", 18)}</span><div class="grow"><b style="font-weight:600">${esc(d.nazev)}</b><div class="small muted">${d.pouzito ? `Použito u vás naposledy ${dateLong(d.pouzito)}` : `${esc(d.typ)} · ${dateLong(d.datum)}`}${d.provozovnaId ? " · " + esc(provozovna(d.provozovnaId).nazev) : ""}</div></div><button class="btn sm" data-a="doc" data-id="${d.id}">${icon("download", 15)} Stáhnout</button></div>`;
function pageDokumenty() {
  /* bezpečnostní listy jen přípravků, které se u klienta podle hotových protokolů použily */
  const lastUse = {};
  visible().forEach((p) => p.materialy.forEach((m) => { if (!lastUse[m.nazev] || p.termin > lastUse[m.nazev]) lastUse[m.nazev] = p.termin; }));
  const docs = (db.dokumenty || []).filter((d) => d.typ === "Bezpečnostní list" ? lastUse[d.material] : (!d.klientId || scopeIds().includes(d.klientId)))
    .map((d) => d.typ === "Bezpečnostní list" ? { ...d, pouzito: lastUse[d.material] } : d);
  const groups = ["Smlouva", "Plánek", "Jiný dokument", "Bezpečnostní list", "Certifikát"].map((t) => [t, docs.filter((d) => d.typ === t)]).filter(([, l]) => l.length);
  const names = { "Smlouva": "Smlouvy", "Plánek": "Plánky staničení", "Bezpečnostní list": "Bezpečnostní listy použitých přípravků", "Certifikát": "Certifikáty a oprávnění", "Jiný dokument": "Ostatní dokumenty" };
  view.innerHTML = `<div class="p-hello"><div><h1>Dokumenty</h1><div class="sub">Smlouvy, plánky, bezpečnostní listy a certifikáty – vše na jednom místě pro kontroly a audity.</div></div></div>
    <div class="cols even" style="margin-top:0">${groups.map(([t, l]) => `<div class="panel"><div class="panel-h"><h3>${names[t]}</h3><span class="small muted">${l.length}</span></div><div class="panel-b">${l.map(docRow).join("")}</div></div>`).join("")}</div>`;
}

function downloadCsv(name, rows) {
  const csv = "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- události ---------- */
function go(h) { if (location.hash === h) route(); else location.hash = h; }
document.addEventListener("click", (e) => {
  const menu = document.querySelector(".p-menu");
  if (menu && !e.target.closest(".p-user")) menu.remove();
  const row = e.target.closest("tr[data-href]");
  if (row && !e.target.closest("a,button")) { go(row.dataset.href); return; }
  if (e.target.closest("#user") && !e.target.closest(".p-menu")) {
    if (menu) { menu.remove(); return; }
    document.getElementById("user").insertAdjacentHTML("beforeend", `<div class="p-menu"><div class="who"><b>${esc(USER.jmeno)}</b>${esc(USER.role)}<br><span class="muted">${esc(USER.email)}</span></div>
      <button data-a="pwd">Změnit heslo</button><a href="index.html">Odhlásit</a></div>`); return;
  }
  const el = e.target.closest("[data-a]"); if (!el) return;
  switch (el.dataset.a) {
    case "print": window.print(); break;
    case "doc": toast(`${icon("download", 18)} V prototypu se dokument nestahuje.`); break;
    case "pwd": toast("Změna hesla – odkaz přijde e-mailem (v prototypu neaktivní)."); break;
    case "audit": downloadCsv("prehled-zasahu.csv", [["Datum", "Protokol", "Klient", "Provozovna", "Typ práce", "Druh", "Škůdci a výskyt", "Použitý materiál", "Doporučení"],
      ...filtered().map((p) => [dateLong(p.termin), p.cislo, klient(p.klientId).nazev, provozovna(p.provozovnaId).nazev, p.typ, p.podtyp,
        p.nalezy.map((n) => `${n.skudce}: ${CISELNIKY.urovne[n.uroven ?? 0]}`).join(", "), p.materialy.map((m) => `${m.nazev} ${m.mnozstvi} ${m.jednotka}`).join(", "), p.doporuceni.join(" ")])]); break;
  }
});
document.addEventListener("input", (e) => { if (e.target.dataset.q !== undefined) { ui.q = e.target.value; renderList(); } });
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "scope") { ui.scope = t.value; ui.prov = ""; route(); }
  if (t.dataset.f) { ui[t.dataset.f] = t.value; renderList(); }
});

function route() {
  const parts = (location.hash.slice(1) || "/prehled").split("/").filter(Boolean);
  const page = parts[0];
  renderChrome({ protokol: "protokoly", provozovna: "provozovny" }[page] || page || "prehled");
  window.scrollTo(0, 0);
  switch (page) {
    case "protokoly": return pageProtokoly();
    case "protokol": return pageProtokol(parts[1]);
    case "provozovny": return pageProvozovny();
    case "provozovna": return pageProvozovna(parts[1]);
    case "dokumenty": return pageDokumenty();
    default: renderChrome("prehled"); return pagePrehled();
  }
}
window.addEventListener("hashchange", route);
window.addEventListener("storage", (e) => { if (e.key === Store.key) { db = Store.load(); route(); } });
document.getElementById("brand-logo").innerHTML = logoTile();
document.getElementById("reset").addEventListener("click", () => { db = Store.reset(); go("#/prehled"); toast("Ukázková data obnovena."); });
route();
