/* Prototyp – pohled manažera (desktop). Sdílí data s technikem přes localStorage. */
let db = Store.load();
const view = document.getElementById("view");
const layer = document.getElementById("layer");
const now = new Date();
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const ui = { week: 0, pStav: "vse", pTech: "", pQ: "", pObdobi: "vse", kQ: "", cisTab: "typy", fakMesic: monthKey(now) };

/* ---------- pomocné ---------- */
const save = () => Store.save(db);
const initials = (name) => name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase();
const stavClass = (p) => ({ "Naplánovaný": "planned", "Rozpracovaný": "progress", "Hotový": "done", "Zrušený": "cancel" }[p.stav]);
const pad = (n) => String(n).padStart(2, "0");
const dateInput = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const timeInput = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const combine = (date, t) => new Date(`${date}T${t || "08:00"}`).toISOString();
const dateTime = (iso) => `${dateLong(iso)} ${time(iso)}`;
const klientOfProv = (pid) => db.klienti.find((k) => k.provozovny.some((p) => p.id === pid));
const activeTech = () => TECHNICI.filter((t) => t.aktivni !== false);
const sameMonth = (iso, key) => monthKey(new Date(iso)) === key;
function weekStart(offset) { const d = new Date(); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd + offset * 7); d.setHours(0, 0, 0, 0); return d; }
const inWeek = (iso, offset = 0) => { const s = weekStart(offset), e = new Date(s); e.setDate(e.getDate() + 7); const d = new Date(iso); return d >= s && d < e; };
function newProtokol(o) {
  return Object.assign({ id: "m" + Date.now() + Math.floor(Math.random() * 1000), stav: "Naplánovaný", pokyn: "", typ: "", podtyp: "", nalezy: [], instalace: [], materialy: [], nedostatky: {},
    doporuceni: [], fotky: [], dalsiZasah: null, podpisKlient: null, podpisKlientJmeno: "", podpisTechnik: null, prijemci: [], historie: [] }, o);
}

let toastTimer;
function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = msg;
  document.querySelector(".mgr").appendChild(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3400);
}
function closeLayer() { layer.innerHTML = ""; }
function openDrawer(html) { layer.innerHTML = `<div class="overlay" data-a="close"></div><aside class="drawer" role="dialog">${html}</aside>`; }
function openModal(html) { layer.innerHTML = `<div class="overlay"></div><div class="modal" role="dialog">${html}</div>`; }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLayer(); });

/* ---------- navigace ---------- */
const NAV = [
  ["prehled", "Přehled", "grid"], ["kalendar", "Kalendář", "calendar"], ["protokoly", "Protokoly", "file"],
  ["klienti", "Klienti", "building"], ["ciselniky", "Číselníky", "list"], ["fakturace", "Podklady k fakturaci", "receipt"], ["nastaveni", "Nastavení", "settings"],
];
function renderNav(active) {
  const unassigned = db.protokoly.filter((p) => p.stav === "Naplánovaný" && !p.technikId).length;
  const newClients = db.klienti.filter((k) => k.novy).length;
  const counts = { kalendar: unassigned, klienti: newClients };
  document.getElementById("nav").innerHTML = NAV.map(([id, l, ic]) =>
    `<a href="#/${id}" class="${active === id ? "active" : ""}" title="${l}">${icon(ic, 19)}<span class="lbl">${l}</span>${counts[id] ? `<span class="count">${counts[id]}</span>` : ""}</a>`).join("");
}
function setTop(title, actions = "", crumb = "") {
  document.getElementById("title").innerHTML = `${crumb ? `<span class="crumb">${crumb}</span>` : ""}${esc(title)}`;
  document.getElementById("top-actions").innerHTML = actions;
  document.title = `${title} – Manažer · Digitalizace protokolů`;
}

/* ---------- Přehled ---------- */
function pagePrehled() {
  setTop("Přehled", `<button class="btn primary" data-a="plan-new">${icon("plus", 18)} Naplánovat zásah</button>`,
    now.toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  const today = db.protokoly.filter((p) => isToday(p.termin) && p.stav !== "Zrušený");
  const weekPlanned = db.protokoly.filter((p) => p.stav === "Naplánovaný" && inWeek(p.termin));
  const doneMonth = db.protokoly.filter((p) => p.stav === "Hotový" && sameMonth(p.dokonceno || p.termin, monthKey(now)));
  const toInvoice = doneMonth.filter((p) => !p.vyfakturovano);
  const unassigned = db.protokoly.filter((p) => p.stav === "Naplánovaný" && !p.technikId).sort((a, b) => a.termin.localeCompare(b.termin));
  const cancelled = db.protokoly.filter((p) => p.stav === "Zrušený" && (Date.now() - new Date(p.termin)) < 14 * 864e5);
  const novi = db.klienti.filter((k) => k.novy);

  const techRows = activeTech().map((t) => {
    const items = today.filter((p) => p.technikId === t.id).sort((a, b) => a.termin.localeCompare(b.termin));
    return `<div class="tech-day"><div class="who"><span class="avatar sm gray">${initials(t.jmeno)}</span>${esc(t.jmeno)}<span class="muted small" style="font-weight:500">· ${plural(items.length, "zásah", "zásahy", "zásahů")}</span></div>
      <div class="tl">${items.length ? items.map((p) => `<a class="${stavClass(p)}" href="#/protokol/${p.id}"><span class="muted">${time(p.termin)} · ${p.stav}</span><b>${esc(klient(p.klientId).nazev)}</b><span class="muted">${esc(p.typ)}</span></a>`).join("")
        : `<span class="small muted">Dnes bez zásahu.</span>`}</div></div>`;
  }).join("");

  const attn = [
    ...unassigned.map((p) => `<a class="attn" href="#/kalendar" data-a="open-ev" data-id="${p.id}"><span class="ic warn">${icon("alert", 17)}</span><div><b>Nepřiřazený zásah · ${dateShort(p.termin)}</b><span>${esc(klient(p.klientId).nazev)} – ${esc(p.typ)}${p.pokyn ? ` · ${esc(p.pokyn)}` : ""}</span></div></a>`),
    ...cancelled.map((p) => `<a class="attn" href="#/protokol/${p.id}"><span class="ic brand">${icon("x", 17)}</span><div><b>Zrušeno technikem · ${esc(klient(p.klientId).nazev)}</b><span>${dateShort(p.termin)} · ${esc(technik(p.technikId).jmeno)}: „${esc(p.duvodZruseni)}“ – naplánujte znovu</span></div></a>`),
    ...novi.map((k) => `<a class="attn" href="#/klient/${k.id}"><span class="ic info">${icon("building", 17)}</span><div><b>Nový klient od technika · ${esc(k.nazev)}</b><span>Doplňte IČO, e-maily a fakturační údaje.</span></div></a>`),
  ];

  const recent = db.protokoly.filter((p) => p.stav === "Hotový").sort((a, b) => (b.dokonceno || b.termin).localeCompare(a.dokonceno || a.termin)).slice(0, 6);

  view.innerHTML = `
    <div class="kpis">
      <a class="kpi accent" href="#/kalendar"><div class="lbl">Dnes v terénu</div><div class="val">${today.length}</div><div class="sub">${today.filter((p) => p.stav === "Hotový").length} hotovo · ${today.filter((p) => p.stav === "Rozpracovaný").length} rozpracováno</div></a>
      <a class="kpi" href="#/kalendar"><div class="lbl">Naplánováno na tento týden</div><div class="val">${weekPlanned.length}</div><div class="sub">${unassigned.length ? `${unassigned.length} bez technika` : "vše přiřazeno"}</div></a>
      <a class="kpi" href="#/protokoly"><div class="lbl">Hotové protokoly tento měsíc</div><div class="val">${doneMonth.length}</div><div class="sub">odeslané klientům</div></a>
      <a class="kpi" href="#/fakturace"><div class="lbl">K vyfakturování</div><div class="val">${toInvoice.length}</div><div class="sub">za tento měsíc</div></a>
    </div>
    <div class="cols">
      <div class="panel"><div class="panel-h"><h3>Dnes v terénu</h3><a class="btn sm" href="#/kalendar">Kalendář</a></div><div class="panel-b">${techRows}</div></div>
      <div>
        <div class="panel"><div class="panel-h"><h3>Vyžaduje pozornost</h3><span class="chip ${attn.length ? "queued" : "done"}">${attn.length || "vše v pořádku"}</span></div>
          <div class="panel-b">${attn.join("") || `<div class="small muted">Nic nečeká.</div>`}</div></div>
        <div class="panel"><div class="panel-h"><h3>Poslední protokoly</h3><a class="btn sm" href="#/protokoly">Vše</a></div>
          <div class="panel-b flush"><table class="tbl">${recent.map((p) => `<tr class="click" data-href="#/protokol/${p.id}"><td><b>${esc(klient(p.klientId).nazev)}</b><div class="sub">${dateShort(p.dokonceno || p.termin)} · ${esc(technik(p.technikId).jmeno)}</div></td><td class="num"><span class="sub">č. ${esc(p.cislo)}</span></td></tr>`).join("")}</table></div></div>
      </div>
    </div>`;
}

/* ---------- Kalendář ---------- */
function pageKalendar() {
  setTop("Kalendář zásahů", `<button class="btn primary" data-a="plan-new">${icon("plus", 18)} Naplánovat zásah</button>`);
  const start = weekStart(ui.week);
  const days = [...Array(6)].map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });
  const end = days[5];
  const rows = [...activeTech(), { id: null, jmeno: "Nepřiřazené" }];
  const todayKey = dayKey(now.toISOString());
  let html = `<div class="ch"></div>` + days.map((d) => `<div class="ch ${dayKey(d.toISOString()) === todayKey ? "today" : ""}">${d.toLocaleDateString("cs-CZ", { weekday: "long" })}<small>${d.getDate()}. ${d.getMonth() + 1}.</small></div>`).join("");
  rows.forEach((r) => {
    const weekItems = db.protokoly.filter((p) => (p.technikId || null) === r.id && inWeek(p.termin, ui.week));
    html += `<div class="rh ${r.id ? "" : "unassigned"}">${r.id ? `<span class="avatar sm gray">${initials(r.jmeno)}</span>` : icon("alert", 18)}<div>${esc(r.jmeno)}<small>${plural(weekItems.filter((p) => p.stav !== "Zrušený").length, "zásah", "zásahy", "zásahů")}</small></div></div>`;
    days.forEach((d) => {
      const key = dayKey(d.toISOString());
      const items = weekItems.filter((p) => dayKey(p.termin) === key).sort((a, b) => a.termin.localeCompare(b.termin));
      html += `<div class="cell ${key === todayKey ? "today" : ""}" data-drop data-tech="${r.id || ""}" data-day="${dateInput(d.toISOString())}">
        ${items.map((p) => `<button class="ev ${stavClass(p)}" data-a="open-ev" data-id="${p.id}" ${p.stav === "Naplánovaný" ? 'draggable="true"' : ""} title="${esc(p.stav)}">
          <span class="t">${time(p.termin)}</span> ${p.stav !== "Naplánovaný" ? `· ${esc(p.stav)}` : ""}<b>${esc(klient(p.klientId).nazev)}</b><div class="s">${esc(p.typ)} · ${esc(provozovna(p.provozovnaId).nazev)}</div></button>`).join("")}
        <button class="add" data-a="plan-new" data-tech="${r.id || ""}" data-day="${dateInput(d.toISOString())}">+ Naplánovat</button></div>`;
    });
  });
  view.innerHTML = `<div class="cal-head">
      <button class="btn sm" data-a="week" data-d="-1" aria-label="Předchozí týden">${icon("chevL", 16)}</button>
      <div class="range">${start.getDate()}. ${start.getMonth() + 1}. – ${end.getDate()}. ${end.getMonth() + 1}. ${end.getFullYear()}</div>
      <button class="btn sm" data-a="week" data-d="1" aria-label="Další týden">${icon("chev", 16)}</button>
      ${ui.week ? `<button class="btn sm" data-a="week" data-d="0">Tento týden</button>` : ""}
      <span class="small muted" style="margin-left:auto">Naplánované zásahy přetáhněte na jiný den nebo technika.</span>
    </div>
    <div class="cal-scroll"><div class="cal">${html}</div></div>
    <div class="cal-legend"><span style="--c:var(--info)">Naplánovaný</span><span style="--c:var(--brand)">Rozpracovaný</span><span style="--c:var(--ok)">Hotový</span><span style="--c:#A1A1AA">Zrušený</span></div>`;
}

let dragId = null;
view.addEventListener("dragstart", (e) => { const ev = e.target.closest(".ev"); if (!ev) return; dragId = ev.dataset.id; ev.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", dragId); });
view.addEventListener("dragend", () => { dragId = null; view.querySelectorAll(".dragging,.over").forEach((x) => x.classList.remove("dragging", "over")); });
view.addEventListener("dragover", (e) => { const c = e.target.closest("[data-drop]"); if (!c || !dragId) return; e.preventDefault(); view.querySelectorAll(".over").forEach((x) => x !== c && x.classList.remove("over")); c.classList.add("over"); });
view.addEventListener("drop", (e) => {
  const c = e.target.closest("[data-drop]"); if (!c || !dragId) return; e.preventDefault();
  const p = protokol(dragId); const oldTech = technik(p.technikId).jmeno, oldDay = dateShort(p.termin);
  p.termin = combine(c.dataset.day, timeInput(p.termin)); p.technikId = c.dataset.tech || null;
  p.historie.push({ kdy: new Date().toISOString(), co: `Přeplánováno: ${oldDay} ${oldTech} → ${dateShort(p.termin)} ${technik(p.technikId).jmeno}` });
  save(); dragId = null; route();
  toast(`${icon("check", 18)} ${esc(klient(p.klientId).nazev)} → ${dateShort(p.termin)}, ${esc(technik(p.technikId).jmeno)}`);
});

function planForm(p, opts = {}) {
  const kId = p.klientId || opts.klientId || db.klienti[0].id;
  const k = klient(kId);
  const d = p.termin || combine(opts.day || dateInput(new Date().toISOString()), "08:00");
  return `<div class="grid2">
      <label class="field"><span>Klient</span><select class="input" id="f-klient">${db.klienti.map((x) => `<option value="${x.id}" ${x.id === kId ? "selected" : ""}>${esc(x.nazev)}</option>`).join("")}</select></label>
      <label class="field"><span>Provozovna</span><select class="input" id="f-prov">${k.provozovny.map((x) => `<option value="${x.id}" ${x.id === p.provozovnaId ? "selected" : ""}>${esc(x.nazev)}</option>`).join("")}</select></label>
      <label class="field"><span>Datum</span><input class="input" type="date" id="f-date" value="${dateInput(d)}"></label>
      <label class="field"><span>Čas</span><input class="input" type="time" id="f-time" value="${p.termin ? timeInput(d) : "08:00"}"></label>
      <label class="field"><span>Technik</span><select class="input" id="f-tech"><option value="">Nepřiřazeno</option>${activeTech().map((t) => `<option value="${t.id}" ${t.id === (p.technikId ?? opts.tech) ? "selected" : ""}>${esc(t.jmeno)}</option>`).join("")}</select></label>
      <label class="field"><span>Typ práce</span><select class="input" id="f-typ">${CISELNIKY.typy.map((x) => `<option ${x === p.typ ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
    </div>
    <label class="field"><span>Druh zásahu</span><select class="input" id="f-podtyp">${CISELNIKY.podtypy.map((x) => `<option ${x === p.podtyp ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
    <label class="field"><span>Pokyn pro technika <span class="muted" style="font-weight:500">(klient ho neuvidí)</span></span><textarea class="input" id="f-pokyn" placeholder="např. vstup zadem, vzít gelové nástrahy…">${esc(p.pokyn || "")}</textarea></label>`;
}
function readPlanForm() {
  const v = (id) => document.getElementById(id).value;
  return { klientId: v("f-klient"), provozovnaId: v("f-prov"), termin: combine(v("f-date"), v("f-time")), technikId: v("f-tech") || null, typ: v("f-typ"), podtyp: v("f-podtyp"), pokyn: v("f-pokyn").trim() };
}
function modalPlan(opts = {}) {
  openModal(`<div class="drawer-h"><div><span class="eyebrow">Nový zásah</span><h3>Naplánovat zásah</h3></div><button class="icon-btn" data-a="close" aria-label="Zavřít">${icon("x")}</button></div>
    <div class="drawer-b">${planForm({}, opts)}</div>
    <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="plan-save">Naplánovat</button></div>`);
}
function drawerEv(id) {
  const p = protokol(id); const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  const editable = p.stav === "Naplánovaný";
  openDrawer(`<div class="drawer-h"><div><span class="eyebrow">${p.stav === "Naplánovaný" ? "Naplánovaný zásah" : "Zásah"} · ${dateShort(p.termin)} ${time(p.termin)}</span><h3>${esc(k.nazev)}</h3><div class="small muted">${esc(pr.nazev)} · ${esc(pr.adresa)}</div></div><button class="icon-btn" data-a="close" aria-label="Zavřít">${icon("x")}</button></div>
    <div class="drawer-b">
      ${editable ? planForm(p) : `<dl class="kv-list"><dt>Stav</dt><dd>${chip(p)}</dd><dt>Technik</dt><dd>${esc(technik(p.technikId).jmeno)}</dd><dt>Typ</dt><dd>${esc(p.typ)} · ${esc(p.podtyp)}</dd>${p.cislo ? `<dt>Číslo</dt><dd>${esc(p.cislo)}</dd>` : ""}${p.duvodZruseni ? `<dt>Důvod zrušení</dt><dd>${esc(p.duvodZruseni)}</dd>` : ""}</dl>`}
      ${p.historie.length ? `<div class="section-title">Historie</div><div class="hist">${p.historie.map((h) => `<div><time>${dateTime(h.kdy)}</time><span>${esc(h.co)}</span></div>`).join("")}</div>` : ""}
    </div>
    <div class="drawer-f">${editable ? `<button class="btn danger left" data-a="ev-cancel" data-id="${p.id}">Zrušit zásah</button><button class="btn" data-a="close">Zavřít</button><button class="btn primary" data-a="ev-save" data-id="${p.id}">Uložit změny</button>`
      : `<button class="btn" data-a="close">Zavřít</button><a class="btn dark" href="#/protokol/${p.id}" data-a="close-nav">Otevřít protokol</a>${p.stav === "Zrušený" ? `<button class="btn primary" data-a="replan" data-id="${p.id}">Naplánovat znovu</button>` : ""}`}</div>`);
}

/* ---------- Protokoly ---------- */
function pageProtokoly() {
  setTop("Protokoly", `<button class="btn" data-a="export-csv">${icon("download", 18)} Export</button>`);
  const stavy = [["vse", "Vše"], ["Naplánovaný", "Naplánované"], ["Rozpracovaný", "Rozpracované"], ["Hotový", "Hotové"], ["Zrušený", "Zrušené"]];
  view.innerHTML = `<div class="toolbar">
      <div class="search">${icon("search", 18)}<input class="input" placeholder="Hledat klienta, provozovnu, číslo…" data-q="pQ" value="${esc(ui.pQ)}"></div>
      <div class="filter-chips">${stavy.map(([v, l]) => `<button class="${ui.pStav === v ? "on" : ""}" data-a="pstav" data-v="${v}">${l}</button>`).join("")}</div>
      <span class="spacer"></span>
      <select class="input" data-f="pTech"><option value="">Všichni technici</option>${TECHNICI.map((t) => `<option value="${t.id}" ${ui.pTech === t.id ? "selected" : ""}>${esc(t.jmeno)}</option>`).join("")}</select>
      <select class="input" data-f="pObdobi"><option value="vse">Celé období</option><option value="tyden" ${ui.pObdobi === "tyden" ? "selected" : ""}>Tento týden</option><option value="mesic" ${ui.pObdobi === "mesic" ? "selected" : ""}>Tento měsíc</option></select>
    </div><div class="tbl-wrap" id="list"></div>`;
  renderProtokolyTable();
}
function filteredProtokoly() {
  const q = ui.pQ.trim().toLowerCase();
  return db.protokoly.filter((p) => (ui.pStav === "vse" || p.stav === ui.pStav) && (!ui.pTech || p.technikId === ui.pTech)
      && (ui.pObdobi === "vse" || (ui.pObdobi === "tyden" ? inWeek(p.termin) : sameMonth(p.termin, monthKey(now))))
      && (!q || `${klient(p.klientId).nazev} ${provozovna(p.provozovnaId).nazev} ${p.cislo || ""}`.toLowerCase().includes(q)))
    .sort((a, b) => b.termin.localeCompare(a.termin));
}
function renderProtokolyTable() {
  const items = filteredProtokoly();
  document.getElementById("list").innerHTML = items.length ? `<table class="tbl"><thead><tr><th>Datum</th><th>Klient / provozovna</th><th>Typ práce</th><th>Technik</th><th>Stav</th><th class="num">Číslo</th></tr></thead><tbody>
    ${items.map((p) => `<tr class="click" data-href="#/protokol/${p.id}"><td>${dateShort(p.termin)}<div class="sub">${time(p.termin)}</div></td>
      <td><b>${esc(klient(p.klientId).nazev)}</b><div class="sub">${esc(provozovna(p.provozovnaId).nazev)}</div></td>
      <td>${esc(p.typ || "—")}<div class="sub">${esc(p.podtyp || "")}</div></td><td>${esc(technik(p.technikId).jmeno)}</td><td>${chip(p)}</td><td class="num">${esc(p.cislo || "—")}</td></tr>`).join("")}
    </tbody></table>` : `<div class="empty">Žádný protokol neodpovídá filtru.</div>`;
}

function pageProtokol(id) {
  const p = protokol(id); if (!p) return go("#/protokoly");
  const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  setTop(p.cislo ? `Protokol ${p.cislo}` : `${p.stav} zásah`,
    `${p.stav === "Hotový" ? `<button class="btn" data-a="resend" data-id="${p.id}">${icon("mail", 18)} Poslat znovu klientovi</button><button class="btn" data-a="print">${icon("print", 18)} Tisk / PDF</button>` : ""}
     ${p.stav === "Naplánovaný" ? `<button class="btn primary" data-a="open-ev" data-id="${p.id}">${icon("edit", 18)} Upravit termín</button>` : ""}
     ${p.stav === "Zrušený" ? `<button class="btn primary" data-a="replan" data-id="${p.id}">Naplánovat znovu</button>` : ""}`,
    `<a href="#/protokoly">Protokoly</a> / ${esc(k.nazev)}`);
  view.innerHTML = `<div class="cols side" style="margin-top:0">
      <div>${p.stav === "Naplánovaný" ? `<div class="panel"><div class="panel-b" style="padding-top:16px"><div class="callout brand"><b>Zásah zatím neproběhl</b>Protokol vyplní technik v terénu. ${p.pokyn ? `Pokyn: ${esc(p.pokyn)}` : ""}</div></div></div>`
        : p.stav === "Zrušený" ? `<div class="panel"><div class="panel-b" style="padding-top:16px"><div class="callout warn"><b>Zásah zrušen technikem</b>${esc(p.duvodZruseni || "")}</div></div></div>`
        : `<div class="pdf-desktop">${pdfHtml(p)}</div>`}</div>
      <div>
        <div class="panel"><div class="panel-h"><h3>Údaje</h3>${chip(p)}</div><div class="panel-b"><dl class="kv-list">
          <dt>Klient</dt><dd><a href="#/klient/${k.id}">${esc(k.nazev)}</a></dd><dt>Provozovna</dt><dd>${esc(pr.nazev)}<div class="small muted">${esc(pr.adresa)}</div></dd>
          <dt>Termín</dt><dd>${dateTime(p.termin)}</dd><dt>Technik</dt><dd>${esc(technik(p.technikId).jmeno)}</dd>
          <dt>Typ</dt><dd>${esc(p.typ || "—")} · ${esc(p.podtyp || "—")}</dd>
          ${p.stav === "Hotový" ? `<dt>Odesláno</dt><dd>${p.cekaNaOdeslani ? "čeká na signál technika" : esc([...(p.prijemci || []), p.prijemceDalsi].filter(Boolean).join(", ") || k.email || "—")}</dd><dt>Fakturace</dt><dd>${p.vyfakturovano ? `<span class="chip done">Vyfakturováno</span>` : `<span class="chip planned">K vyfakturování</span>`}</dd>` : ""}
        </dl></div></div>
        <div class="panel"><div class="panel-h"><h3>Historie</h3></div><div class="panel-b"><div class="hist">${p.historie.length ? p.historie.map((h) => `<div><time>${dateTime(h.kdy)}</time><span>${esc(h.co)}</span></div>`).join("") : `<div class="muted">Bez záznamu.</div>`}</div></div></div>
      </div></div>`;
}

/* ---------- Klienti ---------- */
function pageKlienti() {
  setTop("Klienti", `<button class="btn primary" data-a="klient-new">${icon("plus", 18)} Nový klient</button>`);
  view.innerHTML = `<div class="toolbar"><div class="search">${icon("search", 18)}<input class="input" placeholder="Hledat klienta, IČO, adresu…" data-q="kQ" value="${esc(ui.kQ)}"></div></div><div class="tbl-wrap" id="list"></div>`;
  renderKlientiTable();
}
function renderKlientiTable() {
  const q = ui.kQ.trim().toLowerCase();
  const rows = db.klienti.filter((k) => !q || `${k.nazev} ${k.ico} ${k.provozovny.map((p) => p.adresa).join(" ")}`.toLowerCase().includes(q))
    .sort((a, b) => (b.novy ? 1 : 0) - (a.novy ? 1 : 0) || a.nazev.localeCompare(b.nazev, "cs"));
  document.getElementById("list").innerHTML = `<table class="tbl"><thead><tr><th>Klient</th><th>IČO</th><th>Provozovny</th><th>Poslední zásah</th><th>Příští zásah</th><th>Portál</th></tr></thead><tbody>
    ${rows.map((k) => {
      const ps = db.protokoly.filter((p) => p.klientId === k.id);
      const last = ps.filter((p) => p.stav === "Hotový").sort((a, b) => b.termin.localeCompare(a.termin))[0];
      const next = ps.filter((p) => p.stav === "Naplánovaný").sort((a, b) => a.termin.localeCompare(b.termin))[0];
      return `<tr class="click" data-href="#/klient/${k.id}"><td><b>${esc(k.nazev)}</b> ${k.novy ? `<span class="chip progress">Nový – doplnit</span>` : ""}<div class="sub">${esc(k.email || "bez e-mailu")}</div></td>
        <td>${esc(k.ico || "—")}</td><td>${k.provozovny.length}<div class="sub">${esc(k.provozovny[0].adresa)}</div></td>
        <td>${last ? dateShort(last.termin) : "—"}</td><td>${next ? `${dateShort(next.termin)}<div class="sub">${esc(technik(next.technikId).jmeno)}</div>` : "—"}</td>
        <td>${k.portal ? `<span class="chip done">Pozván</span>` : `<span class="chip cancel">Ne</span>`}</td></tr>`;
    }).join("")}</tbody></table>`;
}

function pageKlient(id) {
  const k = klient(id); if (!k) return go("#/klienti");
  setTop(k.nazev, `<button class="btn" data-a="portal" data-id="${k.id}">${icon("mail", 18)} ${k.portal ? "Znovu poslat pozvánku" : "Pozvat do portálu"}</button><button class="btn primary" data-a="plan-new" data-klient="${k.id}">${icon("plus", 18)} Naplánovat zásah</button>`,
    `<a href="#/klienti">Klienti</a>`);
  const ps = db.protokoly.filter((p) => p.klientId === k.id).sort((a, b) => b.termin.localeCompare(a.termin));
  const f = (key, label, ph = "", type = "text") => `<label class="field"><span>${label}</span><input class="input" type="${type}" data-kf="${key}" value="${esc(k[key] || "")}" placeholder="${ph}"></label>`;
  view.innerHTML = `${k.novy ? `<div class="callout brand" style="margin-bottom:16px"><b>Klienta založil technik v terénu</b>Doplňte IČO a e-maily, pak klienta označte jako zkontrolovaného. <button class="btn sm" style="margin-left:8px" data-a="klient-ok" data-id="${k.id}">Označit jako zkontrolovaný</button></div>` : ""}
    <div class="cols even" style="margin-top:0">
      <div class="panel"><div class="panel-h"><h3>Údaje klienta</h3><span class="small muted" id="kf-state">Změny se ukládají automaticky</span></div><div class="panel-b">
        ${f("nazev", "Název")}
        <div class="grid2">${f("ico", "IČO")}${f("dic", "DIČ", "CZ…")}</div>
        <div class="grid2">${f("email", "E-mail pro protokoly", "", "email")}${f("emailFaktury", "E-mail pro faktury", "", "email")}</div>
        <label class="field" style="margin:0"><span>Interní poznámka</span><textarea class="input" data-kf="poznamka" placeholder="Klient ji neuvidí">${esc(k.poznamka || "")}</textarea></label>
      </div></div>
      <div>
        <div class="panel"><div class="panel-h"><h3>Provozovny</h3><button class="btn sm" data-a="prov-new" data-id="${k.id}">${icon("plus", 16)} Přidat</button></div><div class="panel-b">
          ${k.provozovny.map((pr) => `<div class="prov-card"><span class="muted">${icon("pin", 18)}</span><div class="grow"><b>${esc(pr.nazev)}</b><div class="small">${esc(pr.adresa)}</div><div class="small muted">${esc(pr.kontakt || "")}${pr.telefon ? " · " + esc(pr.telefon) : ""}</div></div>
            <button class="icon-btn" data-a="prov-edit" data-id="${pr.id}" title="Upravit provozovnu ${esc(pr.nazev)}">${icon("edit", 17)}</button></div>`).join("")}
        </div></div>
        <div class="panel"><div class="panel-h"><h3>Portál klienta</h3></div><div class="panel-b small">
          ${k.portal ? `Pozvánka odeslána ${dateLong(k.portal.pozvano)} na <b>${esc(k.portal.email)}</b>. Klient vidí hotové protokoly, PDF a dokumenty – ne ceny ani pokyny pro techniky.`
            : `Klient zatím do portálu přístup nemá. Pozvánkou mu přijde odkaz pro nastavení hesla.`}
        </div></div>
        <div class="panel"><div class="panel-h"><h3>Dokumenty v portálu</h3><button class="btn sm" data-a="doc-new" data-k="${k.id}">${icon("plus", 16)} Nahrát</button></div><div class="panel-b">
          ${docList((db.dokumenty || []).filter((d) => d.klientId === k.id), "Zatím žádné dokumenty. Nahrajte smlouvu nebo plánek staničení.")}
          <div class="small muted" style="margin-top:10px">Navíc klient vidí <a href="#/nastaveni">společné dokumenty</a> (${(db.dokumenty || []).filter((d) => !d.klientId && d.typ !== BL).length}) a <a href="#/ciselniky" data-a="cis-mat">bezpečnostní listy</a> přípravků, které se u něj použily (${blForKlient(k.id).length}).</div>
        </div></div>
      </div>
    </div>
    <div class="panel" style="margin-top:18px"><div class="panel-h"><h3>Zásahy a protokoly</h3><span class="small muted">${ps.length}</span></div>
      <div class="panel-b flush">${ps.length ? `<table class="tbl">${ps.map((p) => `<tr class="click" data-href="#/protokol/${p.id}"><td>${dateShort(p.termin)}</td><td>${esc(provozovna(p.provozovnaId).nazev)}</td><td>${esc(p.typ)}</td><td>${esc(technik(p.technikId).jmeno)}</td><td>${chip(p)}</td><td class="num">${esc(p.cislo || "")}</td></tr>`).join("")}</table>` : `<div class="empty">Zatím žádný zásah.</div>`}</div></div>`;
}
function modalProvozovna(klientId, provId) {
  const pr = provId ? provozovna(provId) : { nazev: "", adresa: "", kontakt: "", telefon: "" };
  openModal(`<div class="drawer-h"><div><span class="eyebrow">${esc(klient(klientId).nazev)}</span><h3>${provId ? "Upravit provozovnu" : "Nová provozovna"}</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
    <div class="drawer-b">
      <label class="field"><span>Název provozovny</span><input class="input" id="pv-nazev" value="${esc(pr.nazev)}" placeholder="např. Sklad Kolín"></label>
      <label class="field"><span>Adresa</span><input class="input" id="pv-adresa" value="${esc(pr.adresa)}"></label>
      <div class="grid2"><label class="field"><span>Kontaktní osoba</span><input class="input" id="pv-kontakt" value="${esc(pr.kontakt)}"></label>
      <label class="field"><span>Telefon</span><input class="input" id="pv-telefon" value="${esc(pr.telefon)}"></label></div>
    </div>
    <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="prov-save" data-k="${klientId}" data-id="${provId || ""}">Uložit</button></div>`);
}

/* ---------- Dokumenty v portálu ---------- */
const DOC_TYPES_KLIENT = ["Smlouva", "Plánek", "Jiný dokument"];
const DOC_TYPES_SPOLECNE = ["Certifikát", "Jiný dokument"];
const BL = "Bezpečnostní list";
const blFor = (mat) => (db.dokumenty || []).find((d) => d.typ === BL && d.material === mat);
/* bezpečnostní listy, které klient vidí = přípravky použité v jeho hotových protokolech */
const usedMaterials = (klientId) => new Set(db.protokoly.filter((p) => p.klientId === klientId && p.stav === "Hotový").flatMap((p) => p.materialy.map((m) => m.nazev)));
const blForKlient = (klientId) => { const u = usedMaterials(klientId); return (db.dokumenty || []).filter((d) => d.typ === BL && u.has(d.material)); };
function modalBL(i) {
  const m = CISELNIKY.materialy[i], d = blFor(m.nazev);
  openModal(`<div class="drawer-h"><div><span class="eyebrow">${esc(m.nazev)}</span><h3>Bezpečnostní list</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
    <div class="drawer-b">
      ${d ? `<div class="prov-card" style="margin-bottom:14px"><span class="muted">${icon("file", 18)}</span><div class="grow"><b>${esc(d.nazev)}</b><div class="small muted">Nahráno ${dateLong(d.datum)}</div></div></div>` : ""}
      <label class="field"><span>${d ? "Nahradit novou verzí" : "Soubor"}</span><input class="input" type="file" id="dc-file"></label>
      <div class="note-box">Klient v portálu uvidí bezpečnostní list jen tehdy, když se u něj přípravek podle protokolů použil. Při auditu se kontroluje právě to.</div>
    </div>
    <div class="drawer-f">${d ? `<button class="btn danger left" data-a="doc-del" data-id="${d.id}">${icon("trash", 16)} Smazat</button>` : ""}<button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="bl-save" data-i="${i}">${d ? "Nahradit" : "Nahrát"}</button></div>`);
}
function docList(docs, empty) {
  return docs.length ? docs.sort((a, b) => b.datum.localeCompare(a.datum)).map((d) => `<div class="prov-card"><span class="muted">${icon("file", 18)}</span><div class="grow"><b>${esc(d.nazev)}</b>
    <div class="small muted">${esc(d.typ)} · ${dateLong(d.datum)}${d.provozovnaId ? " · " + esc(provozovna(d.provozovnaId).nazev) : ""}</div></div>
    <button class="icon-btn" data-a="doc-del" data-id="${d.id}" title="Smazat dokument ${esc(d.nazev)}">${icon("trash", 17)}</button></div>`).join("")
    : `<div class="small muted">${empty}</div>`;
}
function modalDokument(klientId) {
  const k = klientId ? klient(klientId) : null;
  const types = k ? DOC_TYPES_KLIENT : DOC_TYPES_SPOLECNE;
  openModal(`<div class="drawer-h"><div><span class="eyebrow">${k ? esc(k.nazev) : "Společné pro všechny klienty"}</span><h3>Nahrát dokument</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
    <div class="drawer-b">
      <label class="field"><span>Soubor</span><input class="input" type="file" id="dc-file"></label>
      <label class="field"><span>Název v portálu</span><input class="input" id="dc-nazev" placeholder="${k ? "např. Smlouva o provádění DDD 2027" : "např. Osvědčení o odborné způsobilosti"}"></label>
      <div class="grid2"><label class="field"><span>Typ</span><select class="input" id="dc-typ">${types.map((t) => `<option>${t}</option>`).join("")}</select></label>
      ${k ? `<label class="field"><span>Provozovna</span><select class="input" id="dc-prov"><option value="">Celý klient</option>${k.provozovny.map((pr) => `<option value="${pr.id}">${esc(pr.nazev)}</option>`).join("")}</select></label>` : ""}</div>
      <div class="note-box">${k ? "Dokument se hned ukáže v portálu tohoto klienta." : "Dokument uvidí v portálu všichni klienti – např. certifikáty a oprávnění firmy."}</div>
    </div>
    <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="doc-save" data-k="${klientId || ""}">Nahrát</button></div>`);
}

/* ---------- Číselníky ---------- */
const CIS_TABS = [["typy", "Typy prací"], ["podtypy", "Druhy zásahu"], ["skudci", "Škůdci"], ["materialy", "Materiály"], ["instalace", "Instalace"], ["doporuceni", "Doporučení"]];
function blButton(m, i) {
  const d = blFor(m.nazev);
  return `<button class="btn sm ${d ? "" : "bl-missing"}" style="white-space:nowrap" data-a="bl" data-i="${i}" title="${d ? "Bezpečnostní list: " + esc(d.nazev) : "Bezpečnostní list chybí"}">${icon(d ? "file" : "alert", 15)} ${d ? "List z " + dateLong(d.datum) : "Nahrát list"}</button>`;
}
function pageCiselniky() {
  setTop("Číselníky", "");
  const list = CISELNIKY[ui.cisTab];
  const isMat = ui.cisTab === "materialy";
  view.innerHTML = `<div class="tabs">${CIS_TABS.map(([k, l]) => `<button class="${ui.cisTab === k ? "on" : ""}" data-a="cis-tab" data-v="${k}">${l}<span class="n">${CISELNIKY[k].length}</span></button>`).join("")}</div>
    <div class="cols side" style="margin-top:0"><div class="panel"><div class="panel-b" style="padding-top:12px">
      ${list.map((x, i) => `<div class="edit-row">${isMat ? `<input class="input" data-cis="${i}" data-f="nazev" value="${esc(x.nazev)}"><input class="input unit" data-cis="${i}" data-f="jednotka" value="${esc(x.jednotka)}" title="Jednotka">${blButton(x, i)}`
        : `<input class="input" data-cis="${i}" value="${esc(x)}">`}<button class="icon-btn" data-a="cis-del" data-i="${i}" title="Odebrat ${esc(isMat ? x.nazev : x)}">${icon("trash", 17)}</button></div>`).join("")}
      <div class="edit-row" style="margin-top:8px"><input class="input" id="cis-new" placeholder="Nová položka…">${isMat ? `<input class="input unit" id="cis-unit" placeholder="jedn.">` : ""}<button class="btn sm" data-a="cis-add">${icon("plus", 16)} Přidat</button></div>
    </div></div>
    <div class="panel"><div class="panel-b note-box" style="padding-top:16px">Změny se hned projeví technikům v aplikaci – nabídnou se při vyplňování protokolu.<br><br>${isMat ? "Ke každému přípravku nahrajte bezpečnostní list. Klient ho uvidí v portálu, jakmile se u něj přípravek použije.<br><br>" : ""}Odebraná položka zůstane v už odeslaných protokolech beze změny.${ui.cisTab === "doporuceni" ? "<br><br>Doporučení jsou šablony textu – technik je může v protokolu upravit." : ""}</div></div></div>`;
}

/* ---------- Podklady k fakturaci ---------- */
function pageFakturace() {
  const months = [...Array(6)].map((_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); return [monthKey(d), d.toLocaleDateString("cs-CZ", { month: "long", year: "numeric" })]; });
  setTop("Podklady k fakturaci", `<select class="input" style="min-height:42px;width:auto" data-f="fakMesic">${months.map(([k, l]) => `<option value="${k}" ${k === ui.fakMesic ? "selected" : ""}>${l}</option>`).join("")}</select>
    <button class="btn" data-a="fak-all">${icon("check", 18)} Označit vše jako vyfakturované</button><button class="btn primary" data-a="fak-csv">${icon("download", 18)} Export pro účetnictví</button>`);
  const items = fakItems();
  const groups = db.klienti.map((k) => ({ k, ps: items.filter((p) => p.klientId === k.id) })).filter((g) => g.ps.length);
  const open = items.filter((p) => !p.vyfakturovano).length;
  view.innerHTML = `<div class="callout brand" style="margin-bottom:16px"><b>Faktury vystavuje účetní program</b>Tady je přehled hotových zásahů za měsíc po klientech. Export předáte účetní, nebo ho později pošleme přímo do Pohody / Money – ověříme, co firma používá.</div>
    <div class="kpis" style="grid-template-columns:repeat(3,1fr);margin-bottom:18px">
      <div class="kpi"><div class="lbl">Hotové zásahy</div><div class="val">${items.length}</div><div class="sub">${groups.length} klientů</div></div>
      <div class="kpi"><div class="lbl">K vyfakturování</div><div class="val">${open}</div><div class="sub">čeká na předání</div></div>
      <div class="kpi"><div class="lbl">Vyfakturováno</div><div class="val">${items.length - open}</div><div class="sub">označeno ručně</div></div>
    </div>
    ${groups.length ? groups.map(({ k, ps }) => `<div class="panel"><div class="panel-h"><h3>${esc(k.nazev)}</h3><span class="small muted">IČO ${esc(k.ico || "chybí")} · ${esc(k.emailFaktury || k.email || "bez e-mailu")}</span></div>
      <div class="panel-b flush"><table class="tbl"><thead><tr><th>Datum</th><th>Číslo</th><th>Provozovna</th><th>Práce</th><th>Materiál</th><th class="num">Vyfakturováno</th></tr></thead><tbody>
      ${ps.map((p) => `<tr><td>${dateShort(p.termin)}</td><td><a href="#/protokol/${p.id}">${esc(p.cislo)}</a></td><td>${esc(provozovna(p.provozovnaId).nazev)}</td><td>${esc(p.typ)}<div class="sub">${esc(p.podtyp)}</div></td>
        <td class="small">${p.materialy.map((m) => `${esc(m.nazev)} ${esc(m.mnozstvi)} ${esc(m.jednotka)}`).join("<br>") || "—"}</td>
        <td class="num"><input type="checkbox" class="check" data-fak="${p.id}" ${p.vyfakturovano ? "checked" : ""} aria-label="Vyfakturováno ${esc(p.cislo)}"></td></tr>`).join("")}
      </tbody></table></div></div>`).join("") : `<div class="panel"><div class="empty">V tomto měsíci nejsou žádné hotové zásahy.</div></div>`}`;
}
const fakItems = () => db.protokoly.filter((p) => p.stav === "Hotový" && sameMonth(p.dokonceno || p.termin, ui.fakMesic)).sort((a, b) => a.termin.localeCompare(b.termin));
function downloadCsv(name, rows) {
  const csv = "﻿" + rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Nastavení ---------- */
function pageNastaveni() {
  setTop("Nastavení", "");
  view.innerHTML = `<div class="cols even" style="margin-top:0">
    <div class="panel"><div class="panel-h"><h3>Firma</h3><span class="small muted">Údaje v hlavičce PDF a v e-mailech</span></div><div class="panel-b">
      <label class="field"><span>Název firmy</span><input class="input" data-firma="nazev" value="${esc(FIRMA.nazev)}"></label>
      <div class="grid2"><label class="field"><span>E-mail odesílatele protokolů</span><input class="input" data-firma="email" value="${esc(FIRMA.email)}"></label>
      <label class="field"><span>Telefon</span><input class="input" data-firma="telefon" value="${esc(FIRMA.telefon || "")}"></label></div>
      <div class="note-box">Logo a razítko se nahrají sem. Klient v portálu nikdy nevidí ceny ani interní pokyny pro techniky.</div>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>Technici</h3><button class="btn sm" data-a="tech-new">${icon("plus", 16)} Přidat technika</button></div><div class="panel-b flush">
      <table class="tbl"><thead><tr><th>Jméno</th><th>Kontakt</th><th class="num">Aktivní</th></tr></thead><tbody>
      ${TECHNICI.map((t) => `<tr><td><div class="row"><span class="avatar sm gray">${initials(t.jmeno)}</span><b>${esc(t.jmeno)}</b></div></td><td>${esc(t.email || "")}<div class="sub">${esc(t.telefon || "")}</div></td>
        <td class="num"><input type="checkbox" class="toggle" data-tech-active="${t.id}" ${t.aktivni !== false ? "checked" : ""} aria-label="Aktivní ${esc(t.jmeno)}"></td></tr>`).join("")}
      </tbody></table>
      <div class="note-box" style="padding:10px 18px 8px">Neaktivní technik se nezobrazuje v kalendáři a nejde mu přiřadit zásah. Přihlášení přes e-mail (nebo firemní Microsoft účet – ověříme).</div>
    </div></div></div>
    <div class="panel" style="margin-top:18px"><div class="panel-h"><h3>Společné dokumenty v portálu</h3><span class="small muted">vidí je všichni klienti</span><button class="btn sm" style="margin-left:auto" data-a="doc-new" data-k="">${icon("plus", 16)} Nahrát</button></div><div class="panel-b">
      ${docList((db.dokumenty || []).filter((d) => !d.klientId && d.typ !== BL), "Zatím žádné společné dokumenty.")}
      <div class="small muted" style="margin-top:10px">Smlouvy a plánky se nahrávají u konkrétního klienta, bezpečnostní listy u materiálu v <a href="#/ciselniky" data-a="cis-mat">Číselnících</a>.</div>
    </div></div>`;
}

/* ---------- události ---------- */
function go(h) { if (location.hash === h) route(); else location.hash = h; }

document.addEventListener("click", (e) => {
  const row = e.target.closest("tr[data-href]");
  if (row && !e.target.closest("a,button,input")) { go(row.dataset.href); return; }
  const el = e.target.closest("[data-a]"); if (!el) return;
  const a = el.dataset.a;
  switch (a) {
    case "close": closeLayer(); break;
    case "close-nav": closeLayer(); break;
    case "week": ui.week = el.dataset.d === "0" ? 0 : ui.week + Number(el.dataset.d); route(); break;
    case "plan-new": e.preventDefault(); modalPlan({ tech: el.dataset.tech || null, day: el.dataset.day, klientId: el.dataset.klient }); break;
    case "plan-save": {
      const f = readPlanForm();
      const p = newProtokol({ ...f, historie: [{ kdy: new Date().toISOString(), co: "Naplánováno manažerem" }] });
      db.protokoly.push(p); save(); closeLayer(); route();
      toast(`${icon("check", 18)} Naplánováno: ${esc(klient(p.klientId).nazev)}, ${dateShort(p.termin)} ${time(p.termin)} – ${esc(technik(p.technikId).jmeno)}`); break;
    }
    case "open-ev": e.preventDefault(); drawerEv(el.dataset.id); break;
    case "ev-save": {
      const p = protokol(el.dataset.id); const f = readPlanForm();
      Object.assign(p, f); p.historie.push({ kdy: new Date().toISOString(), co: "Upraveno manažerem" });
      save(); closeLayer(); route(); toast(`${icon("check", 18)} Změny uloženy – technik je uvidí v aplikaci.`); break;
    }
    case "ev-cancel": {
      const p = protokol(el.dataset.id); p.stav = "Zrušený"; p.duvodZruseni = "Zrušeno manažerem"; p.historie.push({ kdy: new Date().toISOString(), co: "Zrušeno manažerem" });
      save(); closeLayer(); route(); toast("Zásah zrušen."); break;
    }
    case "replan": {
      const p = protokol(el.dataset.id); closeLayer();
      openModal(`<div class="drawer-h"><div><span class="eyebrow">Náhradní termín</span><h3>Naplánovat znovu</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
        <div class="drawer-b">${planForm({ ...p, termin: null, pokyn: p.pokyn })}</div>
        <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="plan-save">Naplánovat</button></div>`); break;
    }
    case "pstav": ui.pStav = el.dataset.v; el.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === el)); renderProtokolyTable(); break;
    case "export-csv": downloadCsv("protokoly.csv", [["Datum", "Číslo", "Klient", "Provozovna", "Typ", "Druh", "Technik", "Stav"],
      ...filteredProtokoly().map((p) => [dateLong(p.termin), p.cislo, klient(p.klientId).nazev, provozovna(p.provozovnaId).nazev, p.typ, p.podtyp, technik(p.technikId).jmeno, p.stav])]); break;
    case "resend": toast(`${icon("mail", 18)} PDF znovu odesláno na ${esc(klient(protokol(el.dataset.id).klientId).email)}.`); break;
    case "print": window.print(); break;
    case "klient-new": {
      const id = "k" + Date.now();
      db.klienti.push({ id, nazev: "Nový klient", ico: "", email: "", provozovny: [{ id: "p" + Date.now(), nazev: "Hlavní provozovna", adresa: "", kontakt: "", telefon: "", vzdalenost: 5 }] });
      save(); go(`#/klient/${id}`); setTimeout(() => { const i = document.querySelector('[data-kf="nazev"]'); i?.select(); }, 50); break;
    }
    case "klient-ok": { const k = klient(el.dataset.id); delete k.novy; save(); route(); renderNav("klienti"); toast("Klient zkontrolován."); break; }
    case "portal": {
      const k = klient(el.dataset.id);
      openModal(`<div class="drawer-h"><div><span class="eyebrow">${esc(k.nazev)}</span><h3>Pozvat do portálu</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
        <div class="drawer-b"><label class="field"><span>E-mail osoby u klienta</span><input class="input" id="portal-email" type="email" value="${esc(k.email || "")}"></label>
        <div class="note-box">Přijde jí odkaz pro nastavení hesla. V portálu uvidí hotové protokoly a PDF všech provozoven klienta a dokumenty. Jeden účet může mít přístup k více klientům.</div></div>
        <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="portal-send" data-id="${k.id}">Poslat pozvánku</button></div>`); break;
    }
    case "portal-send": {
      const k = klient(el.dataset.id); const email = document.getElementById("portal-email").value.trim();
      if (!email) { toast("Zadejte e-mail."); break; }
      k.portal = { email, pozvano: new Date().toISOString() }; save(); closeLayer(); route(); toast(`${icon("mail", 18)} Pozvánka odeslána na ${esc(email)}.`); break;
    }
    case "prov-new": modalProvozovna(el.dataset.id, null); break;
    case "prov-edit": modalProvozovna(klientOfProv(el.dataset.id).id, el.dataset.id); break;
    case "prov-save": {
      const k = klient(el.dataset.k); const v = (id) => document.getElementById(id).value.trim();
      const data = { nazev: v("pv-nazev") || "Provozovna", adresa: v("pv-adresa"), kontakt: v("pv-kontakt"), telefon: v("pv-telefon") };
      if (el.dataset.id) Object.assign(provozovna(el.dataset.id), data); else k.provozovny.push({ id: "p" + Date.now(), vzdalenost: 5, ...data });
      save(); closeLayer(); route(); break;
    }
    case "doc-new": modalDokument(el.dataset.k || null); break;
    case "bl": modalBL(Number(el.dataset.i)); break;
    case "cis-mat": ui.cisTab = "materialy"; break;
    case "bl-save": {
      const m = CISELNIKY.materialy[Number(el.dataset.i)], old = blFor(m.nazev);
      if (!document.getElementById("dc-file").files[0]) { toast("Vyberte soubor s bezpečnostním listem."); break; }
      db.dokumenty = (db.dokumenty || []).filter((d) => d !== old);
      db.dokumenty.push({ id: "d" + Date.now(), klientId: null, material: m.nazev, nazev: "Bezpečnostní list – " + m.nazev.replace(" – ", " "), typ: BL, datum: nowIso() });
      save(); closeLayer(); route(); toast(`${icon("check", 18)} Bezpečnostní list uložen.`); break;
    }
    case "doc-save": {
      const v = (id) => document.getElementById(id)?.value.trim() || "";
      const file = document.getElementById("dc-file").files[0];
      const nazev = v("dc-nazev") || (file ? file.name.replace(/\.[^.]+$/, "") : "");
      if (!nazev) { toast("Vyberte soubor nebo vyplňte název."); break; }
      db.dokumenty = db.dokumenty || [];
      db.dokumenty.push({ id: "d" + Date.now(), klientId: el.dataset.k || null, provozovnaId: v("dc-prov") || undefined, nazev, typ: v("dc-typ"), datum: nowIso() });
      save(); closeLayer(); route(); toast(`${icon("check", 18)} Dokument je v portálu klienta.`); break;
    }
    case "doc-del": {
      const d = db.dokumenty.find((x) => x.id === el.dataset.id);
      openModal(`<div class="drawer-h"><div><h3>Smazat dokument</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
        <div class="drawer-b">Opravdu chcete smazat dokument <b>${esc(d.nazev)}</b>? ${d.klientId ? "Klient" : "Žádný klient"} ho pak v portálu neuvidí.</div>
        <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn danger" data-a="doc-del-ok" data-id="${d.id}">Smazat</button></div>`); break;
    }
    case "doc-del-ok": db.dokumenty = db.dokumenty.filter((x) => x.id !== el.dataset.id); save(); closeLayer(); route(); toast("Dokument smazán."); break;
    case "cis-tab": ui.cisTab = el.dataset.v; route(); break;
    case "cis-del": CISELNIKY[ui.cisTab].splice(Number(el.dataset.i), 1); save(); route(); break;
    case "cis-add": {
      const v = document.getElementById("cis-new").value.trim(); if (!v) break;
      CISELNIKY[ui.cisTab].push(ui.cisTab === "materialy" ? { nazev: v, jednotka: document.getElementById("cis-unit").value.trim() || "ks" } : v);
      save(); route(); document.getElementById("cis-new")?.focus(); break;
    }
    case "fak-all": fakItems().forEach((p) => (p.vyfakturovano = true)); save(); route(); toast("Vše za měsíc označeno jako vyfakturované."); break;
    case "fak-csv": downloadCsv(`podklady-fakturace-${ui.fakMesic}.csv`, [["Klient", "IČO", "E-mail pro faktury", "Datum", "Číslo protokolu", "Provozovna", "Typ práce", "Druh", "Materiál"],
      ...fakItems().map((p) => { const k = klient(p.klientId); return [k.nazev, k.ico, k.emailFaktury || k.email, dateLong(p.termin), p.cislo, provozovna(p.provozovnaId).nazev, p.typ, p.podtyp,
        p.materialy.map((m) => `${m.nazev} ${m.mnozstvi} ${m.jednotka}`).join(", ")]; })]); break;
    case "tech-new":
      openModal(`<div class="drawer-h"><div><span class="eyebrow">Uživatelé</span><h3>Nový technik</h3></div><button class="icon-btn" data-a="close">${icon("x")}</button></div>
        <div class="drawer-b"><label class="field"><span>Jméno a příjmení</span><input class="input" id="t-jmeno"></label>
        <div class="grid2"><label class="field"><span>E-mail</span><input class="input" id="t-email" type="email"></label><label class="field"><span>Telefon</span><input class="input" id="t-tel"></label></div>
        <div class="note-box">Na e-mail přijde pozvánka k instalaci aplikace do mobilu.</div></div>
        <div class="drawer-f"><button class="btn" data-a="close">Zrušit</button><button class="btn primary" data-a="tech-save">Přidat a pozvat</button></div>`); break;
    case "tech-save": {
      const jm = document.getElementById("t-jmeno").value.trim(); if (!jm) { toast("Zadejte jméno."); break; }
      const t = { id: "t" + Date.now(), jmeno: jm, email: document.getElementById("t-email").value.trim(), telefon: document.getElementById("t-tel").value.trim(), aktivni: true };
      db.technici.push(t); TECHNICI.push(t); save(); closeLayer(); route(); toast(`Technik ${esc(jm)} přidán.`); break;
    }
  }
});

document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.q) { ui[t.dataset.q] = t.value; t.dataset.q === "pQ" ? renderProtokolyTable() : renderKlientiTable(); return; }
  if (t.dataset.kf) {
    const k = klient(location.hash.split("/")[2]); k[t.dataset.kf] = t.value.trim(); save();
    const s = document.getElementById("kf-state"); if (s) { s.innerHTML = `${icon("check", 14)} Uloženo`; s.style.color = "var(--ok)"; }
    if (t.dataset.kf === "nazev") document.getElementById("title").lastChild.textContent = t.value;
    return;
  }
  if (t.dataset.cis !== undefined) { const list = CISELNIKY[ui.cisTab], i = Number(t.dataset.cis); if (t.dataset.f === "nazev") (db.dokumenty || []).forEach((d) => { if (d.typ === "Bezpečnostní list" && d.material === list[i].nazev) d.material = t.value; }); if (t.dataset.f) list[i][t.dataset.f] = t.value; else list[i] = t.value; save(); return; }
  if (t.dataset.firma) { FIRMA[t.dataset.firma] = t.value; db.firma[t.dataset.firma] = t.value; save(); }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "f-klient") { const k = klient(t.value); document.getElementById("f-prov").innerHTML = k.provozovny.map((x) => `<option value="${x.id}">${esc(x.nazev)}</option>`).join(""); }
  if (t.dataset.f && !t.dataset.cis) { ui[t.dataset.f] = t.value; t.dataset.f === "fakMesic" ? route() : renderProtokolyTable(); }
  if (t.dataset.fak) { protokol(t.dataset.fak).vyfakturovano = t.checked; save(); route(); }
  if (t.dataset.techActive) { const tech = TECHNICI.find((x) => x.id === t.dataset.techActive); tech.aktivni = t.checked; save(); }
});

/* ---------- směrování ---------- */
function route() {
  db = db || Store.load();
  const parts = (location.hash.slice(1) || "/prehled").split("/").filter(Boolean);
  const page = parts[0];
  const navKey = { protokol: "protokoly", klient: "klienti" }[page] || page;
  renderNav(navKey);
  view.scrollTop = 0;
  switch (page) {
    case "kalendar": return pageKalendar();
    case "protokoly": return pageProtokoly();
    case "protokol": return pageProtokol(parts[1]);
    case "klienti": return pageKlienti();
    case "klient": return pageKlient(parts[1]);
    case "ciselniky": return pageCiselniky();
    case "fakturace": return pageFakturace();
    case "nastaveni": return pageNastaveni();
    default: renderNav("prehled"); return pagePrehled();
  }
}
window.addEventListener("hashchange", () => { closeLayer(); route(); });
/* změny z jiné karty (např. technik v druhém okně) */
window.addEventListener("storage", (e) => { if (e.key === Store.key) { db = Store.load(); route(); } });
document.getElementById("brand-logo").innerHTML = logoTile();
document.getElementById("reset").addEventListener("click", () => { db = Store.reset(); ui.week = 0; go("#/prehled"); toast("Ukázková data obnovena."); });
route();
