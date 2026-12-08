/* Prototyp – pohled technika (mobil, offline). Vanilla JS, data v localStorage. */
let db = Store.load();
const ME = "t1";
const phone = document.getElementById("phone");
const ui = { filtr: "vse", qProtokoly: "", qKlienti: "", saveFlash: null };

/* ---------- pomocné ---------- */
const mine = () => db.protokoly.filter((p) => p.technikId === ME);
const queuedCount = () => db.protokoly.filter((p) => p.cekaNaOdeslani).length;

function save() {
  if (!Store.save(db)) toast("Úložiště v prohlížeči je plné – smažte některé fotky.");
  const el = document.querySelector(".save-state");
  if (el) { el.classList.add("flash"); el.innerHTML = `${icon("check", 14)} Uloženo`; clearTimeout(ui.saveFlash); ui.saveFlash = setTimeout(() => el.classList.remove("flash"), 1200); }
}
/* ---------- rámec ---------- */
function appBar() {
  return `<header class="app-bar">${logoTile()}
    <div class="title"><b>Digitalizace protokolů</b><small>${esc(technik(ME).jmeno)} · technik</small></div>
    ${netPill(false)}
  </header>`;
}
function tabBar(active) {
  const q = queuedCount();
  const t = (id, href, ic, label, badge = "") => `<a href="${href}" class="${active === id ? "active" : ""}">${icon(ic, 22)}${label}${badge}</a>`;
  return `<nav class="tab-bar">${t("dnes", "#/dnes", "today", "Dnes")}${t("protokoly", "#/protokoly", "file", "Protokoly", q ? `<span class="badge">${q}</span>` : "")}${t("klienti", "#/klienti", "users", "Klienti")}</nav>`;
}
function netPill(compact) {
  const on = db.online;
  return `<button class="net-pill ${on ? "on" : "off"} ${compact ? "compact" : ""}" data-a="net" title="Simulace signálu – klikněte pro přepnutí"><span class="dot"></span>${on ? "Online" : "Offline"}</button>`;
}
function subBar(title, back, right = "") {
  return `<header class="sub-bar"><a class="icon-btn" href="${back}" aria-label="Zpět">${icon("back")}</a><h2>${esc(title)}</h2>${right}${netPill(true)}</header>`;
}
function mount(html, keepScroll = false) {
  const prev = phone.querySelector(".view");
  const top = keepScroll && prev ? prev.scrollTop : 0;
  phone.innerHTML = html;
  const v = phone.querySelector(".view");
  if (v) v.scrollTop = top;
  afterMount();
}
let afterMountHooks = [];
function afterMount() { afterMountHooks.forEach((f) => f()); afterMountHooks = []; }

/* ---------- obrazovky ---------- */
function screenDnes() {
  const today = mine().filter((p) => p.stav !== "Zrušený" && isToday(p.termin)).sort((a, b) => a.termin.localeCompare(b.termin));
  const tomorrow = mine().filter((p) => p.stav === "Naplánovaný" && isTomorrow(p.termin)).sort((a, b) => a.termin.localeCompare(b.termin));
  const next = today.find((p) => p.stav !== "Hotový");
  const done = today.filter((p) => p.stav === "Hotový").length;
  const q = queuedCount();
  const datum = new Date().toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

  let hero = "";
  if (next) {
    const k = klient(next.klientId), pr = provozovna(next.provozovnaId);
    const cont = next.stav === "Rozpracovaný";
    hero = `<div class="hero">
      <div class="eyebrow">${cont ? "Rozpracovaný protokol" : "Další zásah · " + time(next.termin)}</div>
      <h3>${esc(k.nazev)}</h3>
      <div class="addr">${esc(pr.nazev)} · ${esc(pr.adresa)}</div>
      <div class="meta"><span>${esc(next.typ || "Typ neurčen")}${next.podtyp ? " · " + esc(next.podtyp) : ""}</span><span>${icon("pin", 14)} ${km(pr.vzdalenost)}</span></div>
      <div class="actions">
        <a class="btn ghost-dark" href="${mapsUrl(pr.adresa)}" target="_blank" rel="noopener">${icon("nav", 18)} Navigovat</a>
        ${cont ? `<a class="btn primary" href="#/protokol/${next.id}/${next.krok || 1}">Pokračovat</a>` : `<a class="btn primary" href="#/zasah/${next.id}">Otevřít zásah</a>`}
      </div></div>`;
  } else if (today.length) {
    hero = `<div class="callout ok"><b>Hotovo na dnes</b>Všechny dnešní zásahy jsou dokončené. Díky!</div>`;
  } else {
    hero = `<div class="callout brand"><b>Dnes nemáte naplánovaný žádný zásah</b>Nový protokol založíte tlačítkem dole.</div>`;
  }

  const row = (p) => {
    const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
    const href = p.stav === "Hotový" ? `#/pdf/${p.id}` : p.stav === "Rozpracovaný" ? `#/protokol/${p.id}/${p.krok || 1}` : `#/zasah/${p.id}`;
    return `<a class="card visit ${p.stav === "Hotový" ? "done" : ""}" href="${href}">
      <div class="time">${time(p.termin)}</div>
      <div class="grow"><b class="ellipsis">${esc(k.nazev)}</b><div class="sub ellipsis">${esc(pr.nazev)} · ${esc(pr.adresa)}</div><div style="margin-top:6px">${chip(p)}</div></div>
      <span class="muted">${icon("chev")}</span></a>`;
  };

  mount(`${appBar()}
    <main class="view"><div class="view-pad">
      <div class="page-title">Dnes</div>
      <div class="page-sub">${datum} · ${plural(today.length, "zásah", "zásahy", "zásahů")}${today.length ? `, ${done} hotovo` : ""}</div>
      ${q ? `<div class="callout warn" style="margin-top:14px"><b>${plural(q, "protokol čeká", "protokoly čekají", "protokolů čeká")} na odeslání</b>Jsou uložené v telefonu a odešlou se automaticky, jakmile bude signál.</div>` : ""}
      <div style="margin-top:16px">${hero}</div>
      ${today.length ? `<div class="section-title">Plán dne</div>${today.map(row).join("")}` : ""}
      ${tomorrow.length ? `<div class="section-title">Zítra</div>${tomorrow.map(row).join("")}` : ""}
    </div></main>
    <button class="fab" data-a="new-open">${icon("plus", 22)} Nový protokol</button>
    ${tabBar("dnes")}`);
}

function screenZasah(id) {
  const p = protokol(id); if (!p) return go("#/dnes");
  const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  const last = lastDone(p.provozovnaId, p.id);
  const lastHtml = last ? `<div class="card">
      <div class="row"><div class="grow"><b>Minulý zásah · ${dateLong(last.termin)}</b><div class="small muted">${esc(last.typ)} · ${esc(technik(last.technikId).jmeno)} · č. ${esc(last.cislo)}</div></div>
      <a class="btn sm" href="#/pdf/${last.id}?z=${p.id}">PDF</a></div>
      ${last.nalezy.length ? `<div style="margin-top:10px" class="small">${last.nalezy.map((n) => `<span class="tag">${esc(n.skudce)}: ${CISELNIKY.urovne[n.uroven]}</span>`).join(" ")}</div>` : ""}
      ${last.instalace.length ? `<div class="small muted" style="margin-top:8px">Instalace: ${last.instalace.map((i) => `${esc(i.typ)} ${i.pocet}×`).join(", ")}</div>` : ""}
      ${last.doporuceni.length ? `<div class="small" style="margin-top:8px"><b>Doporučení:</b> ${last.doporuceni.map(esc).join(" ")}</div>` : ""}
    </div>` : `<div class="card small muted">Na této provozovně zatím není žádný protokol.</div>`;

  let action = "";
  if (p.stav === "Naplánovaný") action = `<button class="btn primary block" data-a="start" data-id="${p.id}">Zahájit zásah</button>`;
  else if (p.stav === "Rozpracovaný") action = `<a class="btn primary block" href="#/protokol/${p.id}/${p.krok || 1}">Pokračovat v protokolu</a>`;
  else if (p.stav === "Hotový") action = `<a class="btn dark block" href="#/pdf/${p.id}">Zobrazit protokol (PDF)</a>`;

  mount(`${subBar(p.stav === "Naplánovaný" ? "Naplánovaný zásah" : "Zásah", "#/dnes", chip(p))}
    <main class="view"><div class="view-pad stack">
      <div>
        <div class="page-sub">${dateShort(p.termin)} · ${time(p.termin)}</div>
        <div class="page-title" style="font-size:22px;margin-top:2px">${esc(k.nazev)}</div>
        <div class="muted" style="margin-top:4px">${esc(pr.nazev)}</div>
      </div>
      <div class="card">
        <div class="row"><span class="muted">${icon("pin")}</span><div class="grow">${esc(pr.adresa)}<div class="small muted">${km(pr.vzdalenost)} od vás</div></div></div>
        <div class="row" style="margin-top:12px"><span class="muted">${icon("users")}</span><div class="grow">${esc(pr.kontakt)}<div class="small muted">${esc(pr.telefon)}</div></div></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">
          <a class="btn" href="${mapsUrl(pr.adresa)}" target="_blank" rel="noopener">${icon("nav", 18)} Navigovat</a>
          <a class="btn" href="tel:${esc(pr.telefon.replace(/\s/g, ""))}">${icon("phone", 18)} Zavolat</a>
        </div>
      </div>
      <div class="card"><div class="row"><span class="tag">${esc(p.typ)}</span><span class="tag">${esc(p.podtyp)}</span></div>
        ${p.pokyn ? `<div class="callout brand" style="margin-top:12px"><b>Pokyn od manažera</b>${esc(p.pokyn)}</div>` : ""}</div>
      <div class="section-title">Historie provozovny</div>
      ${lastHtml}
      ${p.stav === "Zrušený" ? `<div class="callout warn"><b>Zásah zrušen</b>${esc(p.duvodZruseni || "")}</div>` : ""}
      <div style="padding-top:6px">${action}</div>
      ${p.stav === "Naplánovaný" || p.stav === "Rozpracovaný" ? `<button class="btn block danger" data-a="cancel-open" data-id="${p.id}">Zrušit zásah…</button>` : ""}
    </div></main>`);
}

const STEPS = ["Zásah", "Nálezy", "Materiál", "Doporučení", "Podpis"];

function screenWizard(id, step) {
  const p = protokol(id); if (!p) return go("#/dnes");
  if (p.stav !== "Rozpracovaný") return go(p.stav === "Hotový" ? `#/pdf/${p.id}` : `#/zasah/${p.id}`);
  step = Math.min(Math.max(step, 1), STEPS.length);
  if (p.krok !== step) { p.krok = step; save(); }
  const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  const steps = STEPS.map((s, i) => `<button data-a="step" data-n="${i + 1}" class="${i + 1 < step ? "done" : i + 1 === step ? "cur" : ""}"><div class="bar"></div><div class="lbl">${i + 1}. ${s}</div></button>`).join("");
  const body = [null, stepZasah, stepNalezy, stepMaterial, stepDoporuceni, stepPodpis][step](p, k, pr);
  const last = step === STEPS.length;
  mount(`${subBar(k.nazev, "#/dnes", `<span class="save-state" title="Vše se průběžně ukládá do telefonu">${icon("check", 14)} Uloženo</span>`)}
    <div class="wizard-steps">${steps}</div>
    <main class="view"><div class="view-pad" style="padding-bottom:28px">${body}</div></main>
    <footer class="wizard-foot">
      ${step > 1 ? `<button class="btn" data-a="step" data-n="${step - 1}">Zpět</button>` : `<a class="btn" href="#/zasah/${p.id}">Detail</a>`}
      ${last ? `<button class="btn primary" data-a="finish" id="finish-btn" ${canFinish(p) ? "" : "disabled"}>${db.online ? "Dokončit a odeslat" : "Dokončit (odešle se později)"}</button>`
             : `<button class="btn primary" data-a="step" data-n="${step + 1}">Další: ${STEPS[step]}</button>`}
    </footer>`, ui.wizKey === id + step);
  ui.wizKey = id + step;
}

function stepZasah(p, k, pr) {
  const choice = (key, val) => `<button class="choice ${p[key] === val ? "on" : ""}" data-a="set" data-k="${key}" data-v="${esc(val)}">${esc(val)}</button>`;
  return `<div class="page-sub">${esc(pr.nazev)} · ${esc(pr.adresa)}</div>
    <div class="section-title" style="margin-top:14px">Typ práce</div><div class="choice-row">${CISELNIKY.typy.map((t) => choice("typ", t)).join("")}</div>
    <div class="section-title">Druh zásahu</div><div class="choice-row">${CISELNIKY.podtypy.map((t) => choice("podtyp", t)).join("")}</div>
    <div class="section-title">Na místě</div>
    <label class="field"><span>Kontaktní osoba klienta</span><input class="input" data-bind="kontaktOsoba" value="${esc(p.kontaktOsoba ?? pr.kontakt)}"></label>
    <div class="row small muted">${icon("clock", 16)} Zahájeno ${p.zahajeno ? time(p.zahajeno) : "–"}</div>
    ${p.pokyn ? `<div class="callout brand" style="margin-top:14px"><b>Pokyn od manažera</b>${esc(p.pokyn)}</div>` : ""}`;
}

function stepNalezy(p) {
  const prevzato = p.prevzatoZ ? `<div class="callout brand small" style="margin-bottom:6px">${icon("history", 14)} Škůdci a instalace jsou převzaté z minulého protokolu – stačí potvrdit nebo upravit.</div>` : "";
  const nalezy = p.nalezy.map((n, i) => `<div class="list-row" style="display:block">
      <div class="row" style="margin-bottom:8px"><b class="grow">${esc(n.skudce)}</b><button class="icon-btn" style="width:32px;height:32px" data-a="del" data-arr="nalezy" data-i="${i}" aria-label="Odebrat">${icon("x", 16)}</button></div>
      <div class="seg">${CISELNIKY.urovne.map((u, j) => `<button class="${n.uroven === j ? "on l" + (j + 1) : ""}" data-a="lvl" data-i="${i}" data-v="${j}">${u === "Bez výskytu" ? "Žádný" : u}</button>`).join("")}</div>
    </div>`).join("");
  const unused = CISELNIKY.skudci.filter((s) => !p.nalezy.some((n) => n.skudce === s));
  const inst = p.instalace.map((x, i) => `<div class="list-row"><div class="grow">${esc(x.typ)}</div>
      <div class="stepper"><button data-a="inc" data-arr="instalace" data-f="pocet" data-i="${i}" data-d="-1">−</button><input inputmode="numeric" data-num="instalace" data-f="pocet" data-i="${i}" value="${x.pocet}"><button data-a="inc" data-arr="instalace" data-f="pocet" data-i="${i}" data-d="1">+</button></div></div>`).join("");
  const unusedI = CISELNIKY.instalace.filter((s) => !p.instalace.some((n) => n.typ === s));
  return `${prevzato}
    <div class="section-title" style="margin-top:6px">Výskyt škůdců</div>
    <div class="card">${nalezy || `<div class="small muted">Zatím žádný škůdce. Přidejte ho níže.</div>`}
      <select class="input" style="margin-top:12px" data-add="nalezy"><option value="">+ Přidat škůdce…</option>${unused.map((s) => `<option>${esc(s)}</option>`).join("")}</select></div>
    <div class="section-title">Instalace na místě</div>
    <div class="card">${inst || `<div class="small muted">Žádné instalace.</div>`}
      <select class="input" style="margin-top:12px" data-add="instalace"><option value="">+ Přidat instalaci…</option>${unusedI.map((s) => `<option>${esc(s)}</option>`).join("")}</select></div>`;
}

function stepMaterial(p) {
  const rows = p.materialy.map((m, i) => `<div class="list-row"><div class="grow">${esc(m.nazev)}</div>
      <div class="stepper"><input inputmode="decimal" style="width:84px" data-num="materialy" data-f="mnozstvi" data-i="${i}" value="${m.mnozstvi}"></div>
      <span class="muted" style="width:22px">${esc(m.jednotka)}</span>
      <button class="icon-btn" style="width:32px;height:32px" data-a="del" data-arr="materialy" data-i="${i}" aria-label="Odebrat">${icon("x", 16)}</button></div>`).join("");
  const unused = CISELNIKY.materialy.filter((m) => !p.materialy.some((x) => x.nazev === m.nazev));
  return `<div class="section-title" style="margin-top:6px">Použitý materiál</div>
    <div class="card">${rows || `<div class="small muted">Zatím žádný materiál.</div>`}</div>
    <div class="section-title">Přidat</div>
    <div class="choice-row">${unused.map((m) => `<button class="choice add" data-a="mat-add" data-v="${esc(m.nazev)}">+ ${esc(m.nazev)}</button>`).join("")}</div>`;
}

function stepDoporuceni(p) {
  const ned = [["organizacni", "Organizační"], ["stavebni", "Stavební"], ["hygienicke", "Hygienické"]].map(([key, label]) => {
    const on = p.nedostatky[key] !== undefined;
    return `<div><label class="switch-row"><span class="grow"><b>${label} nedostatky</b></span><input type="checkbox" class="toggle" data-a="ned" data-k="${key}" ${on ? "checked" : ""}></label>
      ${on ? `<textarea class="input" data-ned="${key}" placeholder="Popište nedostatek…">${esc(p.nedostatky[key])}</textarea>` : ""}</div>`;
  }).join("");
  const fotky = p.fotky.map((f, i) => `<div class="photo"><img src="${f}" alt="Fotka ${i + 1}"><button data-a="del" data-arr="fotky" data-i="${i}" aria-label="Smazat fotku">${icon("x", 14)}</button></div>`).join("");
  const dop = p.doporuceni.map((d, i) => `<div class="row" style="align-items:flex-start;margin-bottom:8px"><textarea class="input" style="min-height:60px" data-dop="${i}">${esc(d)}</textarea>
      <button class="icon-btn" data-a="del" data-arr="doporuceni" data-i="${i}" aria-label="Odebrat">${icon("x", 16)}</button></div>`).join("");
  const unused = CISELNIKY.doporuceni.filter((d) => !p.doporuceni.includes(d));
  const dalsi = [[null, "Bez dalšího"], [14, "Za 14 dní"], [30, "Za měsíc"], [90, "Za 3 měsíce"]];
  return `<div class="section-title" style="margin-top:6px">Nedostatky u klienta</div>
    <div class="card">${ned}</div>
    <div class="section-title">Fotky <span>${p.fotky.length}/20</span></div>
    <div class="photos">${fotky}${p.fotky.length < 20 ? `<label class="photo-add">${icon("camera", 22)}<span>Vyfotit</span><input type="file" accept="image/*" capture="environment" multiple hidden data-photo></label>` : ""}</div>
    <div class="section-title">Doporučení pro klienta</div>
    ${dop}
    <div class="choice-row">${unused.map((d) => `<button class="choice add" style="text-align:left;min-height:40px;font-weight:500" data-a="dop-add" data-v="${esc(d)}">+ ${esc(d)}</button>`).join("")}
      <button class="choice add" data-a="dop-add" data-v="">+ Vlastní text</button></div>
    <div class="section-title">Další zásah</div>
    <div class="choice-row">${dalsi.map(([v, l]) => `<button class="choice ${p.dalsiZasah === v ? "on" : ""}" data-a="dalsi" data-v="${v ?? ""}">${l}</button>`).join("")}</div>
    ${p.dalsiZasah ? `<div class="small muted" style="margin-top:8px">Po odeslání se naplánuje zásah na ${dateLong(new Date(Date.now() + p.dalsiZasah * 864e5).toISOString())}.</div>` : ""}`;
}

const unassessed = (p) => p.nalezy.filter((n) => n.uroven == null).map((n) => n.skudce);
function canFinish(p) { return !!(p.podpisKlient && p.podpisTechnik && (p.podpisKlientJmeno || "").trim() && p.typ && !unassessed(p).length); }
function finishHint(p) {
  const miss = [];
  if (!p.typ) miss.push("typ práce (krok 1)");
  if (unassessed(p).length) miss.push(`výskyt u: ${unassessed(p).join(", ")} (krok 2)`);
  if (!(p.podpisKlientJmeno || "").trim()) miss.push("jméno podepisujícího");
  if (!p.podpisKlient) miss.push("podpis klienta");
  if (!p.podpisTechnik) miss.push("podpis technika");
  return miss.length ? `Chybí: ${miss.join(", ")}.` : "";
}

function stepPodpis(p, k) {
  if (!p.podpisKlientJmeno && p.kontaktOsoba) { p.podpisKlientJmeno = p.kontaktOsoba; Store.save(db); }
  const ned = Object.values(p.nedostatky).length;
  const sig = (who, label) => `<div class="sig-wrap"><canvas data-sig="${who}"></canvas>
      ${p[who] ? `<span class="sig-done">${icon("check", 12)} Podepsáno</span>` : ""}
      <div class="sig-hint">${label}</div><button class="btn sm sig-clear" data-a="sig-clear" data-k="${who}">Smazat</button></div>`;
  afterMountHooks.push(() => phone.querySelectorAll("canvas[data-sig]").forEach(initSignature));
  return `<div class="section-title" style="margin-top:6px">Shrnutí</div>
    <div class="card">
      <div class="row" style="margin-bottom:12px"><span class="tag">${esc(p.typ || "—")}</span><span class="tag">${esc(p.podtyp || "—")}</span></div>
      <div class="summary-grid">
        <div><b>${p.nalezy.filter((n) => n.uroven > 0).length}</b><small>škůdci s výskytem</small></div>
        <div><b>${p.materialy.length}</b><small>materiály</small></div>
        <div><b>${p.fotky.length}</b><small>fotky</small></div>
        <div><b>${p.instalace.reduce((s, i) => s + Number(i.pocet || 0), 0)}</b><small>instalací</small></div>
        <div><b>${ned}</b><small>nedostatky</small></div>
        <div><b>${p.doporuceni.length}</b><small>doporučení</small></div>
      </div>
      <a class="btn sm block" style="margin-top:12px" href="#/pdf/${p.id}?z=wizard">Náhled PDF před podpisem</a>
    </div>
    <div class="section-title">Podpis klienta</div>
    <label class="field"><span>Jméno podepisujícího</span><input class="input" data-bind="podpisKlientJmeno" value="${esc(p.podpisKlientJmeno || p.kontaktOsoba || "")}" placeholder="Jméno a příjmení"></label>
    ${sig("podpisKlient", "Podpis klienta prstem")}
    <div class="section-title">Podpis technika</div>
    ${sig("podpisTechnik", esc(technik(ME).jmeno))}
    <div class="section-title">Komu poslat PDF</div>
    <div class="card">
      <label class="switch-row"><input type="checkbox" class="check" data-prijemce="${esc(k.email)}" ${p.prijemci.includes(k.email) ? "checked" : ""}><span class="grow">${esc(k.email)}<div class="small muted">E-mail klienta pro protokoly</div></span></label>
      <label class="field" style="margin:10px 0 0"><span>Další e-mail (nepovinné)</span><input class="input" type="email" data-bind="prijemceDalsi" value="${esc(p.prijemceDalsi || "")}" placeholder="např. vedoucí provozovny"></label>
      <div class="small muted" style="margin-top:8px">Kopie jde vždy firmě (${esc(FIRMA.email)}).</div>
    </div>
    <div class="small" id="finish-hint" style="margin-top:12px;color:var(--warn)">${finishHint(p)}</div>`;
}

function screenHotovo(id) {
  const p = protokol(id); if (!p) return go("#/dnes");
  const k = klient(p.klientId);
  const next = p.navazujiciId ? protokol(p.navazujiciId) : null;
  const komu = [...p.prijemci, p.prijemceDalsi].filter(Boolean).join(", ") || "firmě";
  const queued = p.cekaNaOdeslani;
  mount(`${subBar("Protokol dokončen", "#/dnes")}
    <main class="view"><div class="view-pad">
      <div class="result">
        <div class="big-icon ${queued ? "queued" : "ok"}">${icon(queued ? "cloudOff" : "check", 38)}</div>
        <h2>${queued ? "Uloženo v telefonu" : "Protokol odeslán"}</h2>
        <p>Protokol <b>${esc(p.cislo)}</b> · ${esc(k.nazev)}</p>
        <p class="small muted">${queued ? "Jste offline. PDF se vytvoří a odešle automaticky, jakmile bude signál." : `PDF odešlo na ${esc(komu)}.`}</p>
        ${next ? `<div class="callout brand" style="margin:18px 0 0;text-align:left"><b>Další zásah naplánován</b>${dateLong(next.termin)} · ${esc(next.typ)} – manažer ho uvidí v kalendáři.</div>` : ""}
      </div>
      <div class="stack" style="margin-top:10px">
        <a class="btn dark block" href="#/pdf/${p.id}">${icon("file", 18)} Náhled PDF</a>
        <a class="btn primary block" href="#/dnes">Zpět na dnešní plán</a>
      </div>
    </div></main>`);
}

function screenPdf(id, from) {
  const p = protokol(id); if (!p) return go("#/dnes");
  const back = from === "wizard" ? `#/protokol/${p.id}/5` : from ? `#/zasah/${from}` : p.stav === "Hotový" ? "#/protokoly" : `#/zasah/${p.id}`;
  const draft = p.stav !== "Hotový";
  mount(`${subBar(draft ? "Náhled protokolu" : `Protokol ${p.cislo}`, back, `<button class="icon-btn" data-a="print" title="Tisk / uložit jako PDF">${icon("print")}</button>`)}
    <main class="view"><div class="pdf-wrap">${pdfHtml(p)}</div></main>`);
}

function screenProtokoly() {
  const filters = [["vse", "Vše"], ["rozpracovane", "Rozpracované"], ["cekaji", "Čeká na odeslání"], ["hotove", "Hotové"], ["planovane", "Naplánované"]];
  mount(`${appBar()}
    <main class="view"><div class="view-pad">
      <div class="page-title">Protokoly</div>
      <div class="search" style="margin:14px 0 10px">${icon("search", 18)}<input class="input" placeholder="Hledat klienta nebo číslo…" data-search="protokoly" value="${esc(ui.qProtokoly)}"></div>
      <div class="filter-chips">${filters.map(([v, l]) => `<button class="${ui.filtr === v ? "on" : ""}" data-a="filtr" data-v="${v}">${l}</button>`).join("")}</div>
      <div id="list"></div>
    </div></main>
    ${tabBar("protokoly")}`);
  renderProtokolyList();
}
function renderProtokolyList() {
  const q = ui.qProtokoly.trim().toLowerCase();
  const f = { vse: () => true, rozpracovane: (p) => p.stav === "Rozpracovaný", cekaji: (p) => p.cekaNaOdeslani, hotove: (p) => p.stav === "Hotový", planovane: (p) => p.stav === "Naplánovaný" }[ui.filtr];
  const items = mine().filter(f).filter((p) => !q || klient(p.klientId).nazev.toLowerCase().includes(q) || (p.cislo || "").includes(q) || provozovna(p.provozovnaId).nazev.toLowerCase().includes(q))
    .sort((a, b) => b.termin.localeCompare(a.termin));
  const el = document.getElementById("list"); if (!el) return;
  el.innerHTML = items.length ? items.map((p) => {
    const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
    const href = p.stav === "Hotový" ? `#/pdf/${p.id}` : p.stav === "Rozpracovaný" ? `#/protokol/${p.id}/${p.krok || 1}` : `#/zasah/${p.id}`;
    return `<a class="card visit" href="${href}" style="grid-template-columns:1fr auto;margin-top:10px">
      <div class="grow"><div class="row"><b class="grow ellipsis">${esc(k.nazev)}</b>${chip(p)}</div>
        <div class="sub ellipsis">${esc(pr.nazev)}</div>
        <div class="sub">${dateShort(p.termin)} · ${esc(p.typ || "—")}${p.cislo ? ` · č. ${esc(p.cislo)}` : ""}</div></div>
      <span class="muted">${icon("chev")}</span></a>`;
  }).join("") : `<div class="card small muted" style="margin-top:12px">Nic nenalezeno.</div>`;
}

function screenKlienti() {
  mount(`${appBar()}
    <main class="view"><div class="view-pad">
      <div class="row"><div class="page-title grow">Klienti</div><button class="btn sm" data-a="klient-new-open">${icon("plus", 16)} Nový klient</button></div>
      <div class="search" style="margin:14px 0 4px">${icon("search", 18)}<input class="input" placeholder="Hledat klienta nebo adresu…" data-search="klienti" value="${esc(ui.qKlienti)}"></div>
      <div class="small muted" style="margin:6px 2px 0">${icon("pin", 13)} Řazeno podle vzdálenosti od vás</div>
      <div id="list"></div>
    </div></main>
    ${tabBar("klienti")}`);
  renderKlientiList();
}
function renderKlientiList() {
  const q = ui.qKlienti.trim().toLowerCase();
  const rows = db.klienti.flatMap((k) => k.provozovny.map((pr) => ({ k, pr })))
    .filter(({ k, pr }) => !q || (k.nazev + " " + pr.nazev + " " + pr.adresa).toLowerCase().includes(q))
    .sort((a, b) => a.pr.vzdalenost - b.pr.vzdalenost);
  const el = document.getElementById("list"); if (!el) return;
  el.innerHTML = rows.length ? rows.map(({ k, pr }) => `<button class="card visit" data-a="prov-open" data-id="${pr.id}" style="width:100%;border:0;text-align:left;grid-template-columns:1fr auto;margin-top:10px;cursor:pointer">
      <div class="grow"><b class="ellipsis">${esc(k.nazev)}</b><div class="sub ellipsis">${esc(pr.nazev)} · ${esc(pr.adresa)}</div>${k.novy ? `<span class="chip progress" style="margin-top:6px">Nový – doplní manažer</span>` : ""}</div>
      <span class="small muted" style="white-space:nowrap">${km(pr.vzdalenost)}</span></button>`).join("")
    : `<div class="card small muted" style="margin-top:12px">Nic nenalezeno.</div>`;
}

/* ---------- spodní panely ---------- */
function sheet(html) {
  closeSheet();
  const b = document.createElement("div");
  b.className = "sheet-backdrop"; b.id = "sheet";
  b.innerHTML = `<div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  b.addEventListener("click", (e) => { if (e.target === b) closeSheet(); });
  phone.appendChild(b);
}
function closeSheet() { document.getElementById("sheet")?.remove(); }

function sheetNew() {
  const near = db.klienti.flatMap((k) => k.provozovny.map((pr) => ({ k, pr }))).sort((a, b) => a.pr.vzdalenost - b.pr.vzdalenost).slice(0, 4);
  sheet(`<h3>Nový protokol</h3><div class="small muted" style="margin:-6px 0 12px">${icon("pin", 13)} Nejbližší provozovny podle GPS</div>
    ${near.map(({ k, pr }) => `<button class="sheet-option" data-a="new-at" data-id="${pr.id}"><div class="grow"><b>${esc(k.nazev)}</b><div class="small muted">${esc(pr.nazev)} · ${km(pr.vzdalenost)}</div></div>${icon("chev")}</button>`).join("")}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
      <a class="btn" href="#/klienti" data-a="sheet-close">${icon("search", 18)} Hledat</a>
      <button class="btn" data-a="klient-new-open">${icon("plus", 18)} Nový klient</button></div>`);
}
function sheetProvozovna(id) {
  const pr = provozovna(id); const k = db.klienti.find((x) => x.provozovny.includes(pr));
  const hist = db.protokoly.filter((p) => p.provozovnaId === id && p.stav === "Hotový").sort((a, b) => b.termin.localeCompare(a.termin)).slice(0, 3);
  sheet(`<h3>${esc(k.nazev)}</h3><div class="small muted" style="margin:-6px 0 14px">${esc(pr.nazev)} · ${esc(pr.adresa)}<br>${esc(pr.kontakt)} · ${esc(pr.telefon)}</div>
    <button class="btn primary block" data-a="new-at" data-id="${pr.id}">Nový protokol zde</button>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
      <a class="btn" href="${mapsUrl(pr.adresa)}" target="_blank" rel="noopener">${icon("nav", 18)} Navigovat</a>
      <a class="btn" href="tel:${esc(pr.telefon.replace(/\s/g, ""))}">${icon("phone", 18)} Zavolat</a></div>
    ${hist.length ? `<div class="section-title">Poslední protokoly</div>${hist.map((p) => `<a class="sheet-option" href="#/pdf/${p.id}" data-a="sheet-close"><div class="grow"><b>${dateLong(p.termin)} · ${esc(p.typ)}</b><div class="small muted">č. ${esc(p.cislo)} · ${esc(technik(p.technikId).jmeno)}</div></div>${icon("file")}</a>`).join("")}` : ""}`);
}
function sheetNovyKlient() {
  sheet(`<h3>Nový klient</h3>
    <div class="small muted" style="margin:-6px 0 14px">Stačí základ – fakturační údaje doplní manažer.</div>
    <label class="field"><span>Název klienta *</span><input class="input" id="nk-nazev" placeholder="Firma nebo jméno"></label>
    <label class="field"><span>Adresa provozovny *</span><input class="input" id="nk-adresa" placeholder="Ulice, číslo, obec"></label>
    <label class="field"><span>Kontaktní osoba a telefon</span><input class="input" id="nk-kontakt" placeholder="Jméno, telefon"></label>
    <label class="field"><span>E-mail pro protokoly</span><input class="input" id="nk-email" type="email" placeholder="kam poslat PDF"></label>
    <button class="btn primary block" data-a="klient-new-save">Uložit a založit protokol</button>`);
}
function sheetCancel(id) {
  const reasons = ["Klient nebyl k zastižení", "Klient zásah přesunul", "Nebyl přístup do objektu"];
  sheet(`<h3>Zrušit zásah</h3><div class="small muted" style="margin:-6px 0 12px">Důvod uvidí manažer.</div>
    <div class="choice-row" style="margin-bottom:12px">${reasons.map((r) => `<button class="choice" data-a="cancel-reason" data-v="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    <textarea class="input" id="cancel-text" placeholder="Důvod zrušení…"></textarea>
    <button class="btn block" style="margin-top:12px;color:var(--danger)" data-a="cancel-confirm" data-id="${id}">Zrušit zásah</button>`);
}

let toastTimer;
function toast(msg) {
  document.querySelector(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.innerHTML = msg;
  phone.appendChild(t); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.remove(), 3200);
}

/* ---------- akce ---------- */
function go(h) { if (location.hash === h) route(); else location.hash = h; }

function startProtocol(p) {
  p.stav = "Rozpracovaný"; p.zahajeno = nowIso(); p.krok = 1;
  const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  p.kontaktOsoba = p.kontaktOsoba || pr.kontakt;
  if (!p.prijemci.length && k.email) p.prijemci = [k.email];
  const last = lastDone(p.provozovnaId, p.id);
  if (last && !p.nalezy.length && !p.instalace.length) {
    p.nalezy = last.nalezy.map((n) => ({ skudce: n.skudce, uroven: null }));
    p.instalace = last.instalace.map((i) => ({ ...i }));
    p.prevzatoZ = last.id;
  }
  p.historie.push({ kdy: nowIso(), co: "Zahájeno technikem" });
  save();
}
function newAt(provId) {
  const k = db.klienti.find((x) => x.provozovny.some((p) => p.id === provId));
  const p = { id: "n" + Date.now(), stav: "Naplánovaný", klientId: k.id, provozovnaId: provId, technikId: ME, termin: nowIso(), typ: "", podtyp: "", pokyn: "",
    nalezy: [], instalace: [], materialy: [], nedostatky: {}, doporuceni: [], fotky: [], dalsiZasah: null, podpisKlient: null, podpisKlientJmeno: "", podpisTechnik: null, prijemci: [], historie: [] };
  db.protokoly.push(p); startProtocol(p); closeSheet(); go(`#/protokol/${p.id}/1`);
}
function finish(p) {
  if (!canFinish(p)) return;
  p.stav = "Hotový"; p.dokonceno = nowIso(); p.krok = undefined;
  p.cislo = `${new Date().getFullYear()}-${String(++db.seq).padStart(4, "0")}`;
  if (db.online) { p.odeslano = true; p.cekaNaOdeslani = false; } else { p.cekaNaOdeslani = true; }
  p.historie.push({ kdy: nowIso(), co: db.online ? "Dokončeno a odesláno" : "Dokončeno offline – čeká na odeslání" });
  if (p.dalsiZasah) {
    const d = new Date(Date.now() + p.dalsiZasah * 864e5); d.setHours(8, 0, 0, 0);
    const n = { id: "n" + Date.now(), stav: "Naplánovaný", klientId: p.klientId, provozovnaId: p.provozovnaId, technikId: ME, termin: d.toISOString(), typ: p.typ, podtyp: "Pravidelná kontrola",
      pokyn: `Navazuje na protokol ${p.cislo}.`, nalezy: [], instalace: [], materialy: [], nedostatky: {}, doporuceni: [], fotky: [], dalsiZasah: null, podpisKlient: null, podpisKlientJmeno: "", podpisTechnik: null, prijemci: [], historie: [] };
    db.protokoly.push(n); p.navazujiciId = n.id;
  }
  save(); go(`#/hotovo/${p.id}`);
}
function toggleNet() {
  db.online = !db.online;
  if (db.online) {
    const q = db.protokoly.filter((p) => p.cekaNaOdeslani);
    q.forEach((p) => { p.cekaNaOdeslani = false; p.odeslano = true; p.historie.push({ kdy: nowIso(), co: "Odesláno po obnovení signálu" }); });
    save(); route();
    toast(q.length ? `${icon("cloud", 18)} Signál je zpět – ${plural(q.length, "protokol odeslán", "protokoly odeslány", "protokolů odesláno")}.` : `${icon("cloud", 18)} Jste online.`);
  } else {
    save(); route();
    toast(`${icon("cloudOff", 18)} Offline – vše se ukládá do telefonu.`);
  }
}

function currentWizardProtocol() { const m = location.hash.match(/^#\/protokol\/([^/]+)/); return m ? protokol(m[1]) : null; }

phone.addEventListener("click", (e) => {
  const el = e.target.closest("[data-a]"); if (!el) return;
  const a = el.dataset.a, p = currentWizardProtocol();
  const rerender = () => route(true);
  switch (a) {
    case "net": toggleNet(); break;
    case "new-open": sheetNew(); break;
    case "new-at": newAt(el.dataset.id); break;
    case "prov-open": sheetProvozovna(el.dataset.id); break;
    case "sheet-close": closeSheet(); break;
    case "klient-new-open": sheetNovyKlient(); break;
    case "klient-new-save": {
      const nazev = document.getElementById("nk-nazev").value.trim(), adresa = document.getElementById("nk-adresa").value.trim();
      if (!nazev || !adresa) { toast("Vyplňte název klienta a adresu."); break; }
      const id = "k" + Date.now(), pid = "p" + Date.now();
      db.klienti.push({ id, nazev, ico: "", email: document.getElementById("nk-email").value.trim(), novy: true,
        provozovny: [{ id: pid, nazev: "Hlavní provozovna", adresa, kontakt: document.getElementById("nk-kontakt").value.trim(), telefon: "", vzdalenost: 0.1 }] });
      save(); newAt(pid); break;
    }
    case "start": { const z = protokol(el.dataset.id); startProtocol(z); go(`#/protokol/${z.id}/1`); break; }
    case "cancel-open": sheetCancel(el.dataset.id); break;
    case "cancel-reason": document.getElementById("cancel-text").value = el.dataset.v; break;
    case "cancel-confirm": {
      const reason = document.getElementById("cancel-text").value.trim();
      if (!reason) { toast("Napište důvod zrušení."); break; }
      const z = protokol(el.dataset.id); z.stav = "Zrušený"; z.duvodZruseni = reason; z.historie.push({ kdy: nowIso(), co: "Zrušeno: " + reason });
      save(); closeSheet(); go("#/dnes"); toast("Zásah zrušen, manažer uvidí důvod."); break;
    }
    case "step": if (p) go(`#/protokol/${p.id}/${el.dataset.n}`); break;
    case "set": p[el.dataset.k] = el.dataset.v; save(); rerender(); break;
    case "lvl": p.nalezy[+el.dataset.i].uroven = +el.dataset.v; save(); rerender(); break;
    case "del": p[el.dataset.arr].splice(+el.dataset.i, 1); save(); rerender(); break;
    case "inc": { const it = p[el.dataset.arr][+el.dataset.i]; it[el.dataset.f] = Math.max(0, Number(it[el.dataset.f] || 0) + Number(el.dataset.d)); save(); rerender(); break; }
    case "mat-add": { const m = CISELNIKY.materialy.find((x) => x.nazev === el.dataset.v); p.materialy.push({ nazev: m.nazev, mnozstvi: "", jednotka: m.jednotka }); save(); rerender();
      setTimeout(() => { const ins = phone.querySelectorAll('[data-num="materialy"]'); ins[ins.length - 1]?.focus(); }, 0); break; }
    case "ned": { const k = el.dataset.k; if (p.nedostatky[k] !== undefined) delete p.nedostatky[k]; else p.nedostatky[k] = ""; save(); rerender(); break; }
    case "dop-add": p.doporuceni.push(el.dataset.v); save(); rerender();
      if (!el.dataset.v) setTimeout(() => { const t = phone.querySelectorAll("[data-dop]"); t[t.length - 1]?.focus(); }, 0); break;
    case "dalsi": p.dalsiZasah = el.dataset.v ? Number(el.dataset.v) : null; save(); rerender(); break;
    case "sig-clear": p[el.dataset.k] = null; save(); rerender(); break;
    case "finish": finish(p); break;
    case "filtr": ui.filtr = el.dataset.v; phone.querySelectorAll(".filter-chips button").forEach((b) => b.classList.toggle("on", b === el)); renderProtokolyList(); break;
    case "print": window.print(); break;
  }
});

phone.addEventListener("input", (e) => {
  const t = e.target, p = currentWizardProtocol();
  if (t.dataset.search) { ui[t.dataset.search === "klienti" ? "qKlienti" : "qProtokoly"] = t.value; t.dataset.search === "klienti" ? renderKlientiList() : renderProtokolyList(); return; }
  if (!p) return;
  if (t.dataset.bind) { p[t.dataset.bind] = t.value; save(); if (t.dataset.bind === "podpisKlientJmeno") updateFinish(p); }
  else if (t.dataset.ned) { p.nedostatky[t.dataset.ned] = t.value; save(); }
  else if (t.dataset.dop !== undefined) { p.doporuceni[+t.dataset.dop] = t.value; save(); }
  else if (t.dataset.num) { p[t.dataset.num][+t.dataset.i][t.dataset.f] = t.value.replace(",", "."); save(); }
});

phone.addEventListener("change", async (e) => {
  const t = e.target, p = currentWizardProtocol(); if (!p) return;
  if (t.dataset.add === "nalezy" && t.value) { p.nalezy.push({ skudce: t.value, uroven: null }); save(); route(true); }
  if (t.dataset.add === "instalace" && t.value) { p.instalace.push({ typ: t.value, pocet: 1 }); save(); route(true); }
  if (t.dataset.prijemce !== undefined) { const m = t.dataset.prijemce; p.prijemci = t.checked ? [...new Set([...p.prijemci, m])] : p.prijemci.filter((x) => x !== m); save(); }
  if (t.dataset.photo !== undefined) {
    for (const f of [...t.files].slice(0, 20 - p.fotky.length)) p.fotky.push(await shrink(f));
    save(); route(true);
  }
});

function shrink(file) {
  return new Promise((res) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.7));
    };
    img.src = url;
  });
}

function updateFinish(p) {
  const b = document.getElementById("finish-btn"); if (b) b.disabled = !canFinish(p);
  const h = document.getElementById("finish-hint"); if (h) h.textContent = finishHint(p);
}

function initSignature(canvas) {
  const p = currentWizardProtocol(); const who = canvas.dataset.sig;
  const dpr = window.devicePixelRatio || 1; const r = canvas.getBoundingClientRect();
  canvas.width = r.width * dpr; canvas.height = r.height * dpr;
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#111";
  if (p[who]) { const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, r.width, r.height); img.src = p[who]; }
  let drawing = false, last = null;
  const pos = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener("pointerdown", (e) => { drawing = true; last = pos(e); canvas.setPointerCapture(e.pointerId); ctx.beginPath(); ctx.arc(last[0], last[1], 1.1, 0, 7); ctx.fillStyle = "#111"; ctx.fill(); });
  canvas.addEventListener("pointermove", (e) => { if (!drawing) return; const pt = pos(e); ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...pt); ctx.stroke(); last = pt; });
  const end = () => {
    if (!drawing) return; drawing = false;
    p[who] = canvas.toDataURL("image/png"); save(); updateFinish(p);
    const wrap = canvas.parentElement;
    if (!wrap.querySelector(".sig-done")) wrap.insertAdjacentHTML("beforeend", `<span class="sig-done">${icon("check", 12)} Podepsáno</span>`);
  };
  canvas.addEventListener("pointerup", end); canvas.addEventListener("pointercancel", end);
}

/* ---------- směrování ---------- */
function route(keep) {
  closeSheet();
  const [path, query] = (location.hash.slice(1) || "/dnes").split("?");
  const parts = path.split("/").filter(Boolean);
  const qs = new URLSearchParams(query || "");
  switch (parts[0]) {
    case "zasah": return screenZasah(parts[1]);
    case "protokol": return screenWizard(parts[1], Number(parts[2] || 1));
    case "hotovo": return screenHotovo(parts[1]);
    case "pdf": return screenPdf(parts[1], qs.get("z"));
    case "protokoly": return screenProtokoly();
    case "klienti": return screenKlienti();
    default: return screenDnes();
  }
}
window.addEventListener("hashchange", () => route());
/* změny z jiné karty (manažer v druhém okně) – v rozpracovaném protokolu nepřekreslujeme */
window.addEventListener("storage", (e) => {
  if (e.key !== Store.key) return;
  db = Store.load();
  if (!location.hash.startsWith("#/protokol/")) route();
});

document.getElementById("stage-logo").innerHTML = logoTile();
document.getElementById("reset").addEventListener("click", () => { db = Store.reset(); ui.filtr = "vse"; ui.qKlienti = ui.qProtokoly = ""; go("#/dnes"); });
route();
