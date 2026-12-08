/* Ukázková data a úložiště prototypu (localStorage) – sdílí je všechny persony. */
const LOGO_URL = "https://webmiumtest.blob.core.windows.net/users/233/assets/a1b3fcfe31cca68906c02bc3adedb48a/logofb.jpg";
const FIRMA = { nazev: "Deratizace Růžička s.r.o.", email: "protokoly@deratizace-ruzicka.cz" };

const CISELNIKY = {
  typy: ["Deratizace", "Dezinsekce", "Dezinfekce"],
  podtypy: ["Pravidelná kontrola", "Monitoring", "Akutní zásah", "Preventivní ošetření", "Instalace staničení"],
  skudci: ["Potkan obecný", "Myš domácí", "Rus domácí", "Šváb obecný", "Mravenec faraon", "Mol potravinový", "Vosa obecná", "Štěnice domácí", "Moucha domácí"],
  materialy: [
    { nazev: "Rodenticid – pasta", jednotka: "g" },
    { nazev: "Rodenticid – granule", jednotka: "g" },
    { nazev: "Gelová nástraha", jednotka: "g" },
    { nazev: "Insekticid – postřik", jednotka: "ml" },
    { nazev: "Lepová deska", jednotka: "ks" },
    { nazev: "Dezinfekční přípravek", jednotka: "l" },
  ],
  instalace: ["Deratizační staniční box", "Sklapovací past", "Lepová past", "Feromonový lapač", "UV lapač hmyzu"],
  doporuceni: [
    "Utěsnit prostupy potrubí a kabelů ve skladu.",
    "Odstranit zbytky potravin z prostoru pod regály.",
    "Skladovat zboží alespoň 50 cm od stěn.",
    "Opravit poškozené síťky v oknech.",
    "Pravidelně vynášet odpad, nádoby držet uzavřené.",
    "Zajistit těsnění dveří do venkovního prostoru.",
  ],
  urovne: ["Bez výskytu", "Malý", "Střední", "Velký"],
};

const CISELNIKY_DEFAULT = JSON.parse(JSON.stringify(CISELNIKY));
const FIRMA_DEFAULT = { ...FIRMA, telefon: "+420 321 000 000" };

/* Živé seznamy – po načtení se přepíšou hodnotami z úložiště (manažer je může měnit) */
const TECHNICI = [];
const TECHNICI_DEFAULT = [
  { id: "t1", jmeno: "Tomáš Král", email: "tomas.kral@deratizace-ruzicka.cz", telefon: "+420 603 100 201", aktivni: true },
  { id: "t2", jmeno: "Pavel Beneš", email: "pavel.benes@deratizace-ruzicka.cz", telefon: "+420 603 100 202", aktivni: true },
  { id: "t3", jmeno: "Lukáš Holý", email: "lukas.holy@deratizace-ruzicka.cz", telefon: "+420 603 100 203", aktivni: true },
];

function seedData() {
  const day = (offset, h, m) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const klienti = [
    { id: "k1", nazev: "Pekárna U Mlýna s.r.o.", ico: "25841236", email: "provoz@pekarna-umlyna.cz",
      provozovny: [{ id: "p1", nazev: "Výrobna Kolín", adresa: "Mlýnská 412, 280 02 Kolín", kontakt: "Ing. Jana Horáková", telefon: "+420 602 111 222", vzdalenost: 1.2 }] },
    { id: "k2", nazev: "Hotel Stará Pošta", ico: "61458712", email: "recepce@starapostahotel.cz",
      provozovny: [{ id: "p2", nazev: "Kuchyně a sklady", adresa: "Náměstí 3, 285 01 Čáslav", kontakt: "Martin Svoboda (šéfkuchař)", telefon: "+420 731 456 789", vzdalenost: 14.8 }] },
    { id: "k3", nazev: "Základní škola Komenského", ico: "70998123", email: "skola@zskomenskeho.cz", portal: { email: "sprava@sbdjaro.cz", pozvano: day(-200, 9, 0) },
      provozovny: [
        { id: "p3", nazev: "Školní jídelna", adresa: "Komenského 1550, 280 02 Kolín", kontakt: "Věra Malá (vedoucí jídelny)", telefon: "+420 321 712 300", vzdalenost: 2.6 },
        { id: "p4", nazev: "Tělocvična a sklep", adresa: "Komenského 1550, 280 02 Kolín", kontakt: "Josef Dvořák (školník)", telefon: "+420 604 222 818", vzdalenost: 2.6 }] },
    { id: "k4", nazev: "SBD Jaro", ico: "00041210", email: "sprava@sbdjaro.cz", portal: { email: "sprava@sbdjaro.cz", pozvano: day(-200, 9, 0) },
      provozovny: [{ id: "p5", nazev: "Bytový dům Lidická 12", adresa: "Lidická 12, 280 02 Kolín", kontakt: "Petra Nová (správce)", telefon: "+420 777 300 400", vzdalenost: 3.9 }] },
    { id: "k6", nazev: "Restaurace Na Rohu", ico: "", email: "", novy: true,
      provozovny: [{ id: "p7", nazev: "Hlavní provozovna", adresa: "Husova 21, 280 02 Kolín", kontakt: "p. Malý, 777 123 456", telefon: "", vzdalenost: 1.8 }] },
    { id: "k5", nazev: "Masna Dvořák", ico: "45120987", email: "masna.dvorak@email.cz",
      provozovny: [{ id: "p6", nazev: "Prodejna a bourárna", adresa: "Pražská 88, 281 63 Kostelec n. Č. l.", kontakt: "Karel Dvořák", telefon: "+420 608 909 101", vzdalenost: 21.5 }] },
  ];

  const base = { nalezy: [], instalace: [], materialy: [], nedostatky: {}, doporuceni: [], fotky: [], dalsiZasah: null,
    podpisKlient: null, podpisKlientJmeno: "", podpisTechnik: null, prijemci: [], historie: [] };
  const P = (o) => Object.assign(JSON.parse(JSON.stringify(base)), o);

  const protokoly = [
    // dnešek
    P({ id: "z1", stav: "Naplánovaný", klientId: "k1", provozovnaId: "p1", technikId: "t1", termin: day(0, 8, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        pokyn: "Minule zvýšený výskyt u rampy – zkontrolovat boxy B4–B7 a doplnit nástrahy." }),
    P({ id: "z2", stav: "Naplánovaný", klientId: "k3", provozovnaId: "p3", technikId: "t1", termin: day(0, 10, 30), typ: "Dezinsekce", podtyp: "Monitoring",
        pokyn: "Jídelna je v provozu do 14:00, vstup zadem přes sklad." }),
    P({ id: "z3", stav: "Naplánovaný", klientId: "k2", provozovnaId: "p2", technikId: "t1", termin: day(0, 13, 30), typ: "Dezinsekce", podtyp: "Akutní zásah",
        pokyn: "Klient hlásí šváby v kuchyni u myčky. Vzít gelové nástrahy." }),
    // zítra a dál
    P({ id: "z4", stav: "Naplánovaný", klientId: "k4", provozovnaId: "p5", technikId: "t1", termin: day(1, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola", pokyn: "" }),
    P({ id: "z5", stav: "Naplánovaný", klientId: "k5", provozovnaId: "p6", technikId: "t1", termin: day(2, 7, 30), typ: "Dezinfekce", podtyp: "Preventivní ošetření", pokyn: "Před otevřením prodejny." }),
    // ostatní technici a nepřiřazené
    P({ id: "z6", stav: "Rozpracovaný", klientId: "k3", provozovnaId: "p4", technikId: "t2", termin: day(0, 9, 0), zahajeno: day(0, 9, 5), typ: "Deratizace", podtyp: "Pravidelná kontrola", pokyn: "" }),
    P({ id: "z7", stav: "Naplánovaný", klientId: "k6", provozovnaId: "p7", technikId: "t2", termin: day(0, 13, 0), typ: "Dezinsekce", podtyp: "Akutní zásah", pokyn: "Nový klient – mravenci v kuchyni." }),
    P({ id: "z8", stav: "Naplánovaný", klientId: "k2", provozovnaId: "p2", technikId: "t2", termin: day(3, 8, 30), typ: "Deratizace", podtyp: "Monitoring", pokyn: "" }),
    P({ id: "z9", stav: "Naplánovaný", klientId: "k1", provozovnaId: "p1", technikId: "t3", termin: day(2, 10, 0), typ: "Dezinfekce", podtyp: "Preventivní ošetření", pokyn: "Linka stojí 10:00–12:00." }),
    P({ id: "z10", stav: "Naplánovaný", klientId: "k4", provozovnaId: "p5", technikId: "t3", termin: day(0, 14, 0), typ: "Dezinsekce", podtyp: "Akutní zásah", pokyn: "Štěnice ve 3. patře, byt 12." }),
    P({ id: "z11", stav: "Naplánovaný", klientId: "k3", provozovnaId: "p3", technikId: null, termin: day(3, 7, 0), typ: "Dezinfekce", podtyp: "Akutní zásah", pokyn: "Hygiena nařídila dezinfekci kuchyně – co nejdřív." }),
    P({ id: "z12", stav: "Naplánovaný", klientId: "k5", provozovnaId: "p6", technikId: null, termin: day(4, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola", pokyn: "" }),
    P({ id: "z13", stav: "Zrušený", klientId: "k2", provozovnaId: "p2", technikId: "t3", termin: day(-1, 11, 0), typ: "Dezinsekce", podtyp: "Pravidelná kontrola", duvodZruseni: "Klient zásah přesunul" }),
    P({ id: "h5", stav: "Hotový", cislo: "2026-0140", klientId: "k5", provozovnaId: "p6", technikId: "t2", termin: day(-1, 7, 30), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Karel Dvořák", zahajeno: day(-1, 7, 30), dokonceno: day(-1, 8, 15), odeslano: true,
        nalezy: [{ skudce: "Potkan obecný", uroven: 0 }, { skudce: "Myš domácí", uroven: 0 }], instalace: [{ typ: "Deratizační staniční box", pocet: 8 }],
        materialy: [{ nazev: "Rodenticid – pasta", mnozstvi: 200, jednotka: "g" }], podpisKlientJmeno: "Karel Dvořák" }),
    P({ id: "h6", stav: "Hotový", cislo: "2026-0138", klientId: "k4", provozovnaId: "p5", technikId: "t3", termin: day(-4, 9, 0), typ: "Dezinsekce", podtyp: "Akutní zásah",
        kontaktOsoba: "Petra Nová", zahajeno: day(-4, 9, 0), dokonceno: day(-4, 10, 20), odeslano: true,
        nalezy: [{ skudce: "Štěnice domácí", uroven: 2 }], materialy: [{ nazev: "Insekticid – postřik", mnozstvi: 750, jednotka: "ml" }],
        doporuceni: ["Prát ložní prádlo na 60 °C, opakovaný zásah za 14 dní."], dalsiZasah: 14, podpisKlientJmeno: "Petra Nová" }),
    // historie
    P({ id: "h7", stav: "Hotový", cislo: "2026-0061", klientId: "k4", provozovnaId: "p5", technikId: "t2", termin: day(-180, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Petra Nová", zahajeno: day(-180, 9, 0), dokonceno: day(-180, 9, 50), odeslano: true,
        nalezy: [{ skudce: "Myš domácí", uroven: 2 }, { skudce: "Potkan obecný", uroven: 1 }], instalace: [{ typ: "Deratizační staniční box", pocet: 6 }],
        materialy: [{ nazev: "Rodenticid – granule", mnozstvi: 450, jednotka: "g" }], nedostatky: { stavebni: "Otevřené větrací otvory do sklepa." },
        doporuceni: ["Opravit poškozené síťky v oknech."], podpisKlientJmeno: "Petra Nová" }),
    P({ id: "h8", stav: "Hotový", cislo: "2026-0097", klientId: "k4", provozovnaId: "p5", technikId: "t2", termin: day(-60, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Petra Nová", zahajeno: day(-60, 9, 0), dokonceno: day(-60, 9, 40), odeslano: true,
        nalezy: [{ skudce: "Myš domácí", uroven: 0 }, { skudce: "Potkan obecný", uroven: 0 }], instalace: [{ typ: "Deratizační staniční box", pocet: 6 }],
        materialy: [{ nazev: "Rodenticid – granule", mnozstvi: 150, jednotka: "g" }], podpisKlientJmeno: "Petra Nová" }),
    P({ id: "h9", stav: "Hotový", cislo: "2026-0121", klientId: "k4", provozovnaId: "p5", technikId: "t1", termin: day(-30, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Petra Nová", zahajeno: day(-30, 9, 0), dokonceno: day(-30, 9, 35), odeslano: true,
        nalezy: [{ skudce: "Myš domácí", uroven: 1 }, { skudce: "Potkan obecný", uroven: 0 }], instalace: [{ typ: "Deratizační staniční box", pocet: 6 }],
        materialy: [{ nazev: "Rodenticid – granule", mnozstvi: 200, jednotka: "g" }], doporuceni: ["Pravidelně vynášet odpad, nádoby držet uzavřené."], podpisKlientJmeno: "Petra Nová" }),
    P({ id: "h10", stav: "Hotový", cislo: "2026-0072", klientId: "k3", provozovnaId: "p3", technikId: "t1", termin: day(-125, 10, 0), typ: "Dezinsekce", podtyp: "Monitoring",
        kontaktOsoba: "Věra Malá", zahajeno: day(-125, 10, 0), dokonceno: day(-125, 10, 45), odeslano: true,
        nalezy: [{ skudce: "Rus domácí", uroven: 1 }, { skudce: "Šváb obecný", uroven: 1 }], instalace: [{ typ: "Lepová past", pocet: 8 }],
        materialy: [{ nazev: "Gelová nástraha", mnozstvi: 15, jednotka: "g" }], nedostatky: { hygienicke: "Zbytky jídla pod linkou výdeje." },
        doporuceni: ["Odstranit zbytky potravin z prostoru pod regály."], podpisKlientJmeno: "Věra Malá" }),
    P({ id: "h11", stav: "Hotový", cislo: "2026-0088", klientId: "k3", provozovnaId: "p3", technikId: "t1", termin: day(-95, 10, 0), typ: "Dezinsekce", podtyp: "Akutní zásah",
        kontaktOsoba: "Věra Malá", zahajeno: day(-95, 10, 0), dokonceno: day(-95, 11, 10), odeslano: true,
        nalezy: [{ skudce: "Rus domácí", uroven: 2 }, { skudce: "Šváb obecný", uroven: 0 }], instalace: [{ typ: "Lepová past", pocet: 8 }],
        materialy: [{ nazev: "Gelová nástraha", mnozstvi: 30, jednotka: "g" }, { nazev: "Insekticid – postřik", mnozstvi: 400, jednotka: "ml" }],
        doporuceni: ["Utěsnit prostupy potrubí a kabelů ve skladu."], podpisKlientJmeno: "Věra Malá" }),
    P({ id: "h12", stav: "Hotový", cislo: "2026-0103", klientId: "k3", provozovnaId: "p3", technikId: "t1", termin: day(-65, 10, 0), typ: "Dezinsekce", podtyp: "Monitoring",
        kontaktOsoba: "Věra Malá", zahajeno: day(-65, 10, 0), dokonceno: day(-65, 10, 40), odeslano: true,
        nalezy: [{ skudce: "Rus domácí", uroven: 1 }, { skudce: "Šváb obecný", uroven: 0 }], instalace: [{ typ: "Lepová past", pocet: 8 }],
        materialy: [{ nazev: "Gelová nástraha", mnozstvi: 10, jednotka: "g" }], podpisKlientJmeno: "Věra Malá" }),
    P({ id: "h13", stav: "Hotový", cislo: "2026-0124", klientId: "k3", provozovnaId: "p4", technikId: "t2", termin: day(-40, 8, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Josef Dvořák", zahajeno: day(-40, 8, 0), dokonceno: day(-40, 8, 40), odeslano: true,
        nalezy: [{ skudce: "Potkan obecný", uroven: 1 }, { skudce: "Myš domácí", uroven: 0 }], instalace: [{ typ: "Deratizační staniční box", pocet: 10 }],
        materialy: [{ nazev: "Rodenticid – pasta", mnozstvi: 300, jednotka: "g" }], nedostatky: { stavebni: "Poškozená mřížka kanalizační vpusti ve sklepě." },
        doporuceni: ["Utěsnit prostupy potrubí a kabelů ve skladu."], podpisKlientJmeno: "Josef Dvořák" }),
    P({ id: "h1", stav: "Hotový", cislo: "2026-0131", klientId: "k1", provozovnaId: "p1", technikId: "t1", termin: day(-28, 8, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Ing. Jana Horáková", zahajeno: day(-28, 8, 5), dokonceno: day(-28, 9, 10), odeslano: true,
        nalezy: [{ skudce: "Potkan obecný", uroven: 2 }, { skudce: "Myš domácí", uroven: 1 }],
        instalace: [{ typ: "Deratizační staniční box", pocet: 12 }, { typ: "Sklapovací past", pocet: 4 }],
        materialy: [{ nazev: "Rodenticid – pasta", mnozstvi: 600, jednotka: "g" }],
        nedostatky: { stavebni: "Mezera pod vraty na rampě (cca 2 cm)." },
        doporuceni: ["Zajistit těsnění dveří do venkovního prostoru.", "Skladovat zboží alespoň 50 cm od stěn."],
        podpisKlientJmeno: "Jana Horáková" }),
    P({ id: "h2", stav: "Hotový", cislo: "2026-0127", klientId: "k3", provozovnaId: "p3", technikId: "t1", termin: day(-35, 10, 0), typ: "Dezinsekce", podtyp: "Monitoring",
        kontaktOsoba: "Věra Malá", zahajeno: day(-35, 10, 0), dokonceno: day(-35, 10, 40), odeslano: true,
        nalezy: [{ skudce: "Rus domácí", uroven: 0 }], instalace: [{ typ: "Lepová past", pocet: 8 }],
        doporuceni: ["Odstranit zbytky potravin z prostoru pod regály."], podpisKlientJmeno: "Věra Malá" }),
    P({ id: "h3", stav: "Hotový", cislo: "2026-0118", klientId: "k2", provozovnaId: "p2", technikId: "t1", termin: day(-60, 13, 0), typ: "Dezinsekce", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Martin Svoboda", zahajeno: day(-60, 13, 0), dokonceno: day(-60, 13, 50), odeslano: true,
        nalezy: [{ skudce: "Šváb obecný", uroven: 1 }], instalace: [{ typ: "Lepová past", pocet: 6 }, { typ: "UV lapač hmyzu", pocet: 1 }],
        materialy: [{ nazev: "Gelová nástraha", mnozstvi: 20, jednotka: "g" }], podpisKlientJmeno: "Martin Svoboda" }),
    P({ id: "h4", stav: "Hotový", cislo: "2026-0109", klientId: "k4", provozovnaId: "p5", technikId: "t2", termin: day(-90, 9, 0), typ: "Deratizace", podtyp: "Pravidelná kontrola",
        kontaktOsoba: "Petra Nová", zahajeno: day(-90, 9, 0), dokonceno: day(-90, 9, 45), odeslano: true,
        nalezy: [{ skudce: "Myš domácí", uroven: 1 }], instalace: [{ typ: "Deratizační staniční box", pocet: 6 }],
        materialy: [{ nazev: "Rodenticid – granule", mnozstvi: 300, jednotka: "g" }], podpisKlientJmeno: "Petra Nová" }),
  ];
  const dokumenty = [
    { id: "d1", klientId: "k4", nazev: "Smlouva o provádění DDD 2026", typ: "Smlouva", datum: day(-340, 9, 0) },
    { id: "d2", klientId: "k4", provozovnaId: "p5", nazev: "Plánek staničení – Bytový dům Lidická 12", typ: "Plánek", datum: day(-180, 9, 0) },
    { id: "d3", klientId: "k3", nazev: "Smlouva o provádění DDD 2026", typ: "Smlouva", datum: day(-330, 9, 0) },
    { id: "d4", klientId: "k3", provozovnaId: "p3", nazev: "Plánek lepových pastí – Školní jídelna", typ: "Plánek", datum: day(-125, 9, 0) },
    { id: "d5", klientId: null, material: "Rodenticid – granule", nazev: "Bezpečnostní list – Rodenticid granule", typ: "Bezpečnostní list", datum: day(-300, 9, 0) },
    { id: "d6", klientId: null, material: "Gelová nástraha", nazev: "Bezpečnostní list – Gelová nástraha", typ: "Bezpečnostní list", datum: day(-300, 9, 0) },
    { id: "d7", klientId: null, material: "Insekticid – postřik", nazev: "Bezpečnostní list – Insekticid postřik", typ: "Bezpečnostní list", datum: day(-300, 9, 0) },
    { id: "d10", klientId: null, material: "Rodenticid – pasta", nazev: "Bezpečnostní list – Rodenticid pasta", typ: "Bezpečnostní list", datum: day(-280, 9, 0) },
    { id: "d11", klientId: null, material: "Dezinfekční přípravek", nazev: "Bezpečnostní list – Dezinfekční přípravek", typ: "Bezpečnostní list", datum: day(-120, 9, 0) },
    { id: "d8", klientId: null, nazev: "Osvědčení o odborné způsobilosti DDD", typ: "Certifikát", datum: day(-400, 9, 0) },
    { id: "d9", klientId: null, nazev: "Certifikát CEPA – EN 16636", typ: "Certifikát", datum: day(-250, 9, 0) },
  ];
  return { verze: 4, online: true, seq: 141, klienti, protokoly, dokumenty,
    ciselniky: JSON.parse(JSON.stringify(CISELNIKY_DEFAULT)), technici: JSON.parse(JSON.stringify(TECHNICI_DEFAULT)), firma: { ...FIRMA_DEFAULT } };
}

const Store = {
  key: "ddd-prototyp-v1",
  load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(this.key)); } catch (e) {}
    if (!d || d.verze !== 4) { d = seedData(); this.save(d); }
    // živé číselníky, technici a firma pro všechny pohledy
    Object.keys(CISELNIKY).forEach((k) => delete CISELNIKY[k]); Object.assign(CISELNIKY, d.ciselniky);
    TECHNICI.splice(0, TECHNICI.length, ...d.technici);
    Object.assign(FIRMA, d.firma);
    return d;
  },
  save(d) {
    try { localStorage.setItem(this.key, JSON.stringify(d)); return true; }
    catch (e) { console.warn("Úložiště je plné", e); return false; }
  },
  reset() { localStorage.removeItem(this.key); return this.load(); },
};

/* Logo klienta – při chybě načtení textová značka */
function logoTile(cls = "") {
  return `<div class="logo-tile ${cls}"><img src="${LOGO_URL}" alt="Deratizace Růžička" onerror="this.outerHTML='<div class=&quot;wordmark&quot;>DERATIZACE<br>RŮŽIČKA</div>'"></div>`;
}
