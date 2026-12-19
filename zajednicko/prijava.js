// Dugme „Greška na sajtu?“: pokreće alat prijavi-problem.js i šalje prijavu u privatno sanduče vlasnika.
// Na stranici: <script type="module" src="prijava.js" data-prijava="konoba-most" data-projekat="…" data-boja="#9c4a24"></script>
const oznaka = document.querySelector('script[data-prijava]'), { prijava: sajt, projekat, boja, napomena } = oznaka.dataset;
// Adresa sandučeta. Dok je prazna, dugme se na internetu ne pojavljuje.
const SANDUCE = 'https://prijave-sa-sajtova.dusanpauckovic.workers.dev';
const PRIJEMNIK = location.hostname === '127.0.0.1' ? 'http://127.0.0.1:4391/prijava' : SANDUCE && SANDUCE + '/prijava';
const VERZIJA = '2026-12-17', NAJVECA_SLIKA = 850_000;

/** Slika ekrana mora da stane u bazu: po potrebi se smanji, a ako ni to ne uspe, prijava ide bez nje. */
async function smanji(url) {
  if (!url?.startsWith('data:image/')) return null;
  if (url.length <= NAJVECA_SLIKA) return url;
  try {
    const slika = new Image(); slika.src = url; await slika.decode();
    for (const [sirina, kvalitet] of [[1400, .72], [1100, .6], [800, .5]]) {
      const k = Math.min(1, sirina / slika.naturalWidth), c = document.createElement('canvas');
      c.width = Math.round(slika.naturalWidth * k); c.height = Math.round(slika.naturalHeight * k);
      c.getContext('2d').drawImage(slika, 0, 0, c.width, c.height);
      const manja = c.toDataURL('image/webp', kvalitet); if (manja.length <= NAJVECA_SLIKA) return manja;
    }
  } catch { /* bez slike */ }
  return null;
}

async function send(p) {
  const p1b = p.p1b ?? {};
  const telo = {
    sajt, opis: p.opis, ocekivano: p.ocekivano, koraci: p.koraci, ozbiljnost: p.ozbiljnost, vrstaPrijave: p.vrstaPrijave, ekran: p.ekran, verzija: p.verzija,
    adresa: location.origin + location.pathname + location.hash, prozor: p1b.prozor ?? { w: innerWidth, h: innerHeight }, pregledac: navigator.userAgent,
    oznake: (p1b.oznake ?? []).map(({ vrstaPrijave, beleska, tekst, element, vrsta, tip, putanja }) => ({ vrstaPrijave, beleska, tekst, element, vrsta: vrsta ?? tip, putanja })),
    slika: await smanji(p1b.snimak?.slikaOznake),
  };
  try {
    const r = await fetch(PRIJEMNIK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(telo), signal: AbortSignal.timeout(25_000) });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.ok ? { ok: true, where: `broj ${j.broj}` } : { ok: false, reason: j.razlog ?? 'prijemnik ne odgovara' };
  } catch { return { ok: false, reason: 'nema veze sa internetom ili prijemnik ne odgovara' }; }
}

// Na telefonu sajtovi imaju traku na dnu i meni na vrhu: dugme staje iznad trake, a nikad u vrh ekrana.
const DODATAK = `
html .pp.pp-buba:not(.pp-u-prozoru) { bottom: calc(16px + var(--prijava-dno, 0px)); }
html .pp.pp-buba:not(.pp-u-prozoru):is(.pp-gl, .pp-gd) { top: auto; bottom: calc(72px + var(--prijava-dno, 0px)); }
html .pp summary::before, html .pp summary::after { content: none; }
@media print { .pp { display: none !important; } }`;
function izmeriDno() {
  let visina = 0;
  for (const e of document.elementsFromPoint(innerWidth / 2, innerHeight - 3)) {
    for (let x = e; x && x !== document.body && !x.closest('.pp'); x = x.parentElement) {
      const o = x.getBoundingClientRect(); // traka, a ne ceo ekran (otvoren meni, galerija)
      if (getComputedStyle(x).position === 'fixed' && o.height < innerHeight / 3) visina = Math.max(visina, Math.round(innerHeight - o.top));
    }
  }
  const v = visina + 'px', k = document.documentElement;
  if (k.style.getPropertyValue('--prijava-dno') !== v) k.style.setProperty('--prijava-dno', v);
}

async function pokreni() {
  const stil = document.createElement('link'); stil.rel = 'stylesheet'; stil.href = new URL('prijavi-problem.css', import.meta.url);
  const gotov = new Promise(ok => { stil.onload = stil.onerror = ok; }); document.head.append(stil);
  const [{ createProblemReporter }] = await Promise.all([import('./prijavi-problem.js'), gotov]);
  const dodatak = document.createElement('style'); dodatak.textContent = DODATAK; document.head.append(dodatak);
  izmeriDno(); addEventListener('resize', izmeriDno); addEventListener('scrollend', izmeriDno, { passive: true });
  createProblemReporter({
    project: projekat, version: VERZIJA, reportType: 'prijava-sa-sajta', filePrefix: `greska-${sajt}`, send,
    snapshot: false, autoScreenshot: true, // šalje se slika, ne i HTML stranice
    button: innerWidth <= 720 ? 'ikonica' : true, theme: boja ? { accent: boja } : 'auto',
    texts: { caps: 'Greška na sajtu', button: 'Greška na sajtu?', buttonTitle: 'Prijavite grešku na sajtu ({taster})', noteSend: 'Prijavu dobija samo tim koji pravi ovaj sajt.', ...(napomena ? { lead: napomena } : {}) },
  });
}
// Tek kad je stranica gotova, da alat ne usporava prvi prikaz.
const kasnije = () => PRIJEMNIK && (window.requestIdleCallback ? requestIdleCallback(() => void pokreni(), { timeout: 3000 }) : setTimeout(() => void pokreni(), 600));
if (document.readyState === 'complete') kasnije(); else addEventListener('load', kasnije, { once: true });
