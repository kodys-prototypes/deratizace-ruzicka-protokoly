/* Sdílené pomocné funkce prototypu (technik, manažer, portál). Funkce pracují s globální proměnnou db. */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nowIso = () => new Date().toISOString();
const time = (iso) => new Date(iso).toLocaleTimeString("cs-CZ", { hour: "2-digit", minute: "2-digit" });
const dateShort = (iso) => new Date(iso).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
const dateLong = (iso) => new Date(iso).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" });
const dayKey = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const isToday = (iso) => dayKey(iso) === dayKey(nowIso());
const isTomorrow = (iso) => { const t = new Date(); t.setDate(t.getDate() + 1); return dayKey(iso) === dayKey(t.toISOString()); };
const klient = (id) => db.klienti.find((k) => k.id === id);
const provozovna = (id) => db.klienti.flatMap((k) => k.provozovny).find((p) => p.id === id);
const protokol = (id) => db.protokoly.find((p) => p.id === id);
const technik = (id) => TECHNICI.find((t) => t.id === id) || { id: null, jmeno: "Nepřiřazeno" };
const plural = (n, a, b, c) => `${n} ${n === 1 ? a : n >= 2 && n <= 4 ? b : c}`;
const km = (v) => `${Number(v).toLocaleString("cs-CZ")} km`;
const mapsUrl = (adresa) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresa)}`;
function lastDone(provozovnaId, exceptId) {
  return db.protokoly.filter((p) => p.provozovnaId === provozovnaId && p.stav === "Hotový" && p.id !== exceptId)
    .sort((a, b) => b.termin.localeCompare(a.termin))[0];
}

const ICONS = {
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  today: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 15h3"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  cloudOff: '<path d="m2 2 20 20"/><path d="M5.78 5.78A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.31-.2"/><path d="M21.53 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7 7 0 0 0 9.5 5.07"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  grid: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
};
const icon = (n, s = 20) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

function chip(p) {
  if (p.cekaNaOdeslani) return `<span class="chip queued">${icon("cloudOff", 13)} Čeká na odeslání</span>`;
  const map = { "Naplánovaný": "planned", "Rozpracovaný": "progress", "Hotový": "done", "Zrušený": "cancel" };
  return `<span class="chip ${map[p.stav]}">${p.stav}</span>`;
}

function pdfHtml(p) {
  const k = klient(p.klientId), pr = provozovna(p.provozovnaId);
  const draft = p.stav !== "Hotový";
  const nedLabels = { organizacni: "Organizační", stavebni: "Stavební", hygienicke: "Hygienické" };
  const ned = Object.entries(p.nedostatky).filter(([, v]) => v !== undefined);
  return `<article class="pdf">
      <header>${logoTile()}<div><h1>${esc(FIRMA.nazev)}</h1><div style="color:#666">Protokol o provedení DDD</div></div>
        <div class="no"><b>${draft ? "KONCEPT" : "č. " + esc(p.cislo)}</b>${dateLong(p.zahajeno || p.termin)}</div></header>
      <div class="kv">
        <div><span>Klient</span>${esc(k.nazev)}<br>IČO ${esc(k.ico)}</div>
        <div><span>Provozovna</span>${esc(pr.nazev)}<br>${esc(pr.adresa)}</div>
        <div><span>Typ práce</span>${esc(p.typ || "—")} · ${esc(p.podtyp || "—")}</div>
        <div><span>Čas zásahu</span>${p.zahajeno ? time(p.zahajeno) : "—"} – ${p.dokonceno ? time(p.dokonceno) : "—"}</div>
        <div><span>Technik</span>${esc(technik(p.technikId).jmeno)}</div>
        <div><span>Kontaktní osoba</span>${esc(p.kontaktOsoba || pr.kontakt)}</div>
      </div>
      <h4>Výskyt škůdců</h4>
      ${p.nalezy.length ? `<table><tr><th>Škůdce</th><th>Výskyt</th></tr>${p.nalezy.map((n) => `<tr><td>${esc(n.skudce)}</td><td>${n.uroven == null ? "neposouzeno" : CISELNIKY.urovne[n.uroven]}</td></tr>`).join("")}</table>` : "<div>Bez nálezu.</div>"}
      ${p.instalace.length ? `<h4>Instalace</h4><table><tr><th>Typ</th><th>Počet</th></tr>${p.instalace.map((i) => `<tr><td>${esc(i.typ)}</td><td>${i.pocet}</td></tr>`).join("")}</table>` : ""}
      ${p.materialy.length ? `<h4>Použitý materiál</h4><table><tr><th>Materiál</th><th>Množství</th></tr>${p.materialy.map((m) => `<tr><td>${esc(m.nazev)}</td><td>${esc(m.mnozstvi)} ${esc(m.jednotka)}</td></tr>`).join("")}</table>` : ""}
      ${ned.length ? `<h4>Zjištěné nedostatky</h4><ul>${ned.map(([key, v]) => `<li><b>${nedLabels[key]}:</b> ${esc(v || "—")}</li>`).join("")}</ul>` : ""}
      ${p.doporuceni.length ? `<h4>Doporučení</h4><ul>${p.doporuceni.map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : ""}
      ${p.fotky.length ? `<h4>Fotodokumentace</h4><div class="photos">${p.fotky.map((f) => `<div class="photo"><img src="${f}" alt=""></div>`).join("")}</div>` : ""}
      ${p.dalsiZasah ? `<h4>Další zásah</h4><div>Plánován přibližně za ${p.dalsiZasah} dní.</div>` : ""}
      <div class="sigs">
        <div>${p.podpisKlient ? `<img src="${p.podpisKlient}" alt="">` : `<div style="height:56px"></div>`}Za klienta: ${esc(p.podpisKlientJmeno || "")}</div>
        <div>${p.podpisTechnik ? `<img src="${p.podpisTechnik}" alt="">` : `<div style="height:56px"></div>`}Technik: ${esc(technik(p.technikId).jmeno)}</div>
      </div>
      <footer>${esc(FIRMA.nazev)} · ${esc(FIRMA.email)} · Protokol vytvořen v systému Digitalizace protokolů (prototyp).</footer>
    </article>`;
}
