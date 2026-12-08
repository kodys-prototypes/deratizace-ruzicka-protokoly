# Digitalizace protokolů – klikací prototyp

Prototyp systému pro digitální protokoly deratizace, dezinsekce a dezinfekce pro Deratizace Růžička s.r.o.
Ukazuje hlavní funkce za tři persony:

| Persona | Soubor | Co ukazuje |
|---|---|---|
| Technik | `technik.html` | Mobil v terénu: dnešní plán, protokol v pěti krocích, podpis klienta, PDF, práce bez signálu |
| Manažer | `manazer.html` | Kalendář techniků s přetahováním, protokoly, klienti a provozovny, číselníky, podklady k fakturaci, nastavení |
| Klient | `portal.html` | Portál jen pro čtení: stav provozoven, vývoj výskytu škůdců, protokoly v PDF, dokumenty |

Rozcestník je `index.html`.

## Spuštění

Statické HTML + JavaScript bez buildu a bez závislostí. Stačí servírovat složku libovolným webovým serverem, např.:

```
python -m http.server 8000
```

a otevřít `http://localhost:8000/`. Funguje i přes GitHub Pages.

## Data

- Všechna data jsou **smyšlená** (klienti, osoby, IČO, kontakty) a slouží jen k ukázce.
- Ukládají se do `localStorage` prohlížeče a všechny persony je sdílejí – změna u technika se hned ukáže manažerovi i v portálu (i v jiné záložce).
- Tlačítko „Obnovit ukázková data“ vrátí výchozí stav.
- Logo se načítá z webu klienta.
