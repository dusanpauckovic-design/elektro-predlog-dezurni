// Zajednička logika za sva tri prototipa: vodič „Šta se desilo?“, poruka za Viber/WhatsApp/SMS,
// pretraga cenovnika, provera naselja i oznaka „radimo sada“. Radi sa oznakama koje pravi izrada/deo.mjs.
(() => {
  const el = document.getElementById('elektro-podaci'); if (!el) return;
  const P = JSON.parse(el.textContent);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'dj').replace(/\s+/g, ' ').trim();
  const din = n => Math.round(n / 1000) * 1000;
  const fmt = n => n.toLocaleString('sr-Latn-RS').replace(/,/g, '.') + ' din';
  const BROJ = P.BROJ, broj = BROJ ? BROJ.replace(/[^\d+]/g, '') : '';

  // ---------- veze za poziv i poruke ----------
  const veze = tekst => {
    const t = encodeURIComponent(tekst);
    return {
      tel: 'tel:' + broj,
      viber: broj ? 'viber://chat?number=' + encodeURIComponent(broj) : 'viber://forward?text=' + t,
      whatsapp: 'https://wa.me/' + broj.replace('+', '') + '?text=' + t,
      sms: 'sms:' + broj + '?&body=' + t,
    };
  };
  $$('[data-pozovi]').forEach(a => { a.href = 'tel:' + broj; });
  $$('[data-viber-direkt]').forEach(a => { a.href = broj ? 'viber://chat?number=' + encodeURIComponent(broj) : 'viber://forward?text=' + encodeURIComponent('Zdravo, treba mi električar.'); });

  async function kopiraj(tekst) {
    try { await navigator.clipboard.writeText(tekst); return true; } catch (e) {
      const ta = Object.assign(document.createElement('textarea'), { value: tekst }); ta.style.cssText = 'position:fixed;opacity:0';
      document.body.append(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {} ta.remove(); return ok;
    }
  }

  // ---------- naselje → opština ----------
  const naselja = Object.entries(P.naselja).map(([n, o]) => [norm(n), n, o]);
  const sveOpstine = [...P.opstine.gradske.map(o => [o, 'gradska']), ...P.opstine.prigradske.map(o => [o, 'prigradska'])];
  function nadji(unos) {
    const u = norm(unos); if (u.length < 2) return null;
    let o = sveOpstine.find(([op]) => norm(op) === u);
    if (o) return { naselje: o[0], opstina: o[0], zona: o[1] };
    let n = naselja.find(([k]) => k === u) || naselja.find(([k]) => k.startsWith(u)) || (u.length > 3 && naselja.find(([k]) => k.includes(u)));
    if (!n) { o = sveOpstine.find(([op]) => norm(op).startsWith(u)); return o ? { naselje: o[0], opstina: o[0], zona: o[1] } : { nepoznato: unos.trim() }; }
    return { naselje: n[1], opstina: n[2], zona: P.opstine.prigradske.includes(n[2]) ? 'prigradska' : 'gradska' };
  }
  const opisPokrivenosti = r => !r ? '' : r.nepoznato
    ? `„${r.nepoznato}“ nemamo na spisku. Napišite nam gde ste, verovatno se dogovorimo.`
    : r.zona === 'gradska'
      ? `Dolazimo. ${r.naselje === r.opstina ? r.opstina + ' je gradska opština' : r.naselje + ' je u opštini ' + r.opstina}. Izlazak: 2.000 din, ne plaća se posebno ako odmah radimo.`
      : `Dolazimo i u opštinu ${r.opstina}, uz doplatu 1.000 din za put.${r.naselje !== r.opstina ? ' ' + r.naselje + ' je u toj opštini.' : ''}`;

  // ---------- radimo sada? (po beogradskom vremenu) ----------
  (() => {
    const d = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Belgrade', hour: 'numeric', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date());
    const sat = +d.find(x => x.type === 'hour').value, dan = d.find(x => x.type === 'weekday').value;
    const otvoreno = dan !== 'Sun' && sat >= P.radnoVreme.od && sat < P.radnoVreme.do;
    $$('[data-sada]').forEach(s => {
      s.dataset.stanje = otvoreno ? 'otvoreno' : 'hitno';
      s.querySelector('span').textContent = otvoreno ? `Radimo sada, do ${P.radnoVreme.do} h` : 'Sada samo hitni izlasci';
    });
  })();

  // ---------- vodič ----------
  const dg = $('[data-dijagnoza]');
  if (dg) {
    const ekrani = $$('[data-ekran]', dg), kraj = $('[data-zavrsetak]', dg), nazad = $('[data-nazad]', dg);
    const stanje = { put: ['start'], odgovori: [], m2: null };
    const pre = $('[data-poruka]', dg), status = $('[data-status]', dg), pokrPolje = $('[data-pf-naselje]', dg), pokrTekst = $('[data-pf-pokr]', dg);
    const klizac = $('[data-klizac]', dg);
    const procena = m2 => `Okvirno ${fmt(din(m2 * P.M2[0])).replace(' din', '')}–${fmt(din(m2 * P.M2[1]))} za ${m2} m², rad i materijal. Tačnu cenu dajemo pisano, posle pregleda.`;

    function korak(id) { return id === 'start' ? 1 : id.startsWith('r-') ? 3 : 2; }
    function prikazi(id, fokus = true) {
      ekrani.forEach(e => { e.hidden = e.dataset.ekran !== id; });
      const ekran = ekrani.find(e => e.dataset.ekran === id);
      const k = korak(id);
      $$('.dg-napredak li', dg).forEach(li => { li.toggleAttribute('aria-current', +li.dataset.k === k); if (+li.dataset.k < k) li.dataset.gotovo = ''; else delete li.dataset.gotovo; });
      dg.dataset.korak = k; dg.dataset.ekran = id;
      dg.dataset.hitnost = ekran?.dataset.hitnost || '';
      nazad.hidden = stanje.put.length < 2;
      $$('[data-kontekst]', ekran).forEach(p => { p.textContent = stanje.odgovori.map(o => o[1]).join(' · '); });
      const ishod = id.startsWith('r-');
      kraj.hidden = !ishod;
      if (ishod) {
        const h = ekran.dataset.hitnost, kada = P.hitnost[h];
        const r = $(`[name=pf-kada][value="${kada}"]`, dg); if (r && !dg.dataset.kadaRucno) r.checked = true;
        const pr = $('[data-procena-ishod]', ekran); if (pr && stanje.m2) pr.textContent = procena(stanje.m2);
        osvezi();
      }
      if (fokus) {
        const n = $('.dg-pitanje', ekran); n?.focus({ preventScroll: true });
        const vrh = dg.getBoundingClientRect().top;
        if (vrh < 0 || vrh > innerHeight * .6) dg.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    }
    dg.addEventListener('click', e => {
      const b = e.target.closest('[data-ide]'); if (!b) return;
      const sa = stanje.put[stanje.put.length - 1];
      let tekst = b.dataset.odgovor, poruka = b.dataset.porukaTekst || b.dataset.odgovor;
      if (b.hasAttribute('data-odgovor-klizac')) { stanje.m2 = +klizac.value; tekst = stanje.m2 + ' m²'; poruka = 'površina ' + tekst; }
      stanje.odgovori.push([sa, tekst, poruka]); stanje.put.push(b.dataset.ide);
      prikazi(b.dataset.ide);
      if (b.dataset.kvar) history.replaceState(null, '', '#kvar-' + b.dataset.kvar);
    });
    nazad.addEventListener('click', () => { if (stanje.put.length < 2) return; stanje.put.pop(); stanje.odgovori.pop(); prikazi(stanje.put[stanje.put.length - 1]); });
    $('[data-ispocetka]', dg).addEventListener('click', () => { stanje.put = ['start']; stanje.odgovori = []; stanje.m2 = null; delete dg.dataset.kadaRucno; history.replaceState(null, '', location.pathname + location.search); prikazi('start'); });
    if (klizac) { const o = $('[data-m2]', dg), p = $('[data-procena]', dg); const k = () => { o.textContent = klizac.value; p.textContent = procena(+klizac.value); }; klizac.addEventListener('input', k); k(); }

    // poruka
    function tekstPoruke() {
      const [prvi, ...ostali] = stanje.odgovori.map(o => o[2]);
      const ekran = ekrani.find(e => !e.hidden);
      const kada = $('[name=pf-kada]:checked', dg)?.value || '';
      const r = nadji(pokrPolje.value);
      const mesto = !pokrPolje.value.trim() ? '' : r && !r.nepoznato ? (r.naselje === r.opstina ? r.opstina : `${r.naselje} (${r.opstina})`) : pokrPolje.value.trim();
      const nap = $('[data-pf-napomena]', dg).value.trim();
      return ['Zdravo, treba mi električar.',
        prvi && `Problem: ${prvi}${ostali.length ? ' (' + ostali.join(', ') + ')' : ''}`,
        ekran?.dataset.hitnost === 'odmah' && 'HITNO: varniči ili miriše na paljevinu. Struja je isključena.',
        mesto && `Gde: ${mesto}`,
        kada && `Kada: ${kada.toLowerCase()}`,
        nap && `Napomena: ${nap}`,
      ].filter(Boolean).join('\n');
    }
    function osvezi() {
      const t = tekstPoruke(); pre.textContent = t;
      const v = veze(t);
      $('[data-viber]', dg).href = v.viber; $('[data-whatsapp]', dg).href = v.whatsapp; $('[data-sms]', dg).href = v.sms;
      const r = nadji(pokrPolje.value); pokrTekst.textContent = opisPokrivenosti(r);
    }
    dg.addEventListener('input', e => { if (e.target.name === 'pf-kada') dg.dataset.kadaRucno = '1'; if (e.target.closest('[data-zavrsetak]')) osvezi(); });
    dg.addEventListener('change', e => { if (e.target.name === 'pf-kada') { dg.dataset.kadaRucno = '1'; osvezi(); } });
    $('[data-kopiraj]', dg).addEventListener('click', async () => { status.textContent = (await kopiraj(tekstPoruke())) ? 'Tekst je kopiran. Nalepite ga u poruku.' : 'Kopiranje nije uspelo. Označite tekst iznad i kopirajte ga.'; });
    $('[data-viber]', dg).addEventListener('click', async () => {
      // Viber ne ume da primi gotov tekst kad se otvara razgovor sa brojem, zato ga i kopiramo
      const ok = await kopiraj(tekstPoruke());
      status.textContent = ok ? 'Tekst je kopiran. Ako se Viber otvori bez njega, samo ga nalepite. Sliku dodajte posle teksta.' : 'Otvaramo Viber. Ako tekst ne stigne, prepišite ga iz okvira iznad.';
    });

    // sa drugih delova strane: dugmad i veze koje vode u vodič, i #kvar-nestalo u adresi
    const idiNa = kvar => { const b = $(`[data-kvar="${kvar}"]`, dg); if (b) { prikazi('start', false); stanje.put = ['start']; stanje.odgovori = []; b.click(); } };
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-u-vodic]'); if (!a) return; e.preventDefault(); idiNa(a.dataset.uVodic);
    });
    prikazi('start', false);
    const h = location.hash.match(/^#kvar-([\w-]+)/); if (h) idiNa(h[1]);
  }

  // dugme „Šta se desilo?“ na traci: ako je vodič već otvoren negde dole, samo skrolujemo
  $$('[data-na-dijagnozu]').forEach(a => a.addEventListener('click', e => {
    const d = $('[data-dijagnoza]'); if (!d) return; e.preventDefault();
    d.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => $('.dg-ekran:not([hidden]) .dg-pitanje', d)?.focus({ preventScroll: true }), 500);
  }));

  // ---------- cenovnik ----------
  $$('[data-cenovnik]').forEach(c => {
    const unos = $('[data-cene-pretraga]', c), prazno = $('[data-cene-prazno]', c);
    unos?.addEventListener('input', () => {
      const u = norm(unos.value); let ima = 0;
      $$('[data-cen-grupa]', c).forEach(g => {
        let uGrupi = 0;
        $$('[data-cena-red]', g).forEach(r => { const vidi = !u || norm(r.textContent).includes(u) || norm(g.querySelector('h2,h3,h4').textContent).includes(u); r.hidden = !vidi; uGrupi += vidi; });
        g.hidden = !uGrupi; ima += uGrupi;
      });
      prazno.hidden = !!ima;
    });
  });

  // ---------- gde dolazimo ----------
  $$('[data-pokrivenost]').forEach(p => {
    const unos = $('[data-pokr-unos]', p), rez = $('[data-pokr-rezultat]', p), pocetni = rez.textContent;
    unos.addEventListener('input', () => {
      const r = nadji(unos.value);
      rez.textContent = r ? opisPokrivenosti(r) : pocetni;
      p.dataset.rezultat = !r ? '' : r.nepoznato ? 'nepoznato' : r.zona;
      $$('[data-opstina]', p).forEach(li => li.toggleAttribute('data-izabrana', !!r && li.dataset.opstina === r.opstina));
      // isto naselje upiši i u formu vodiča, da ne kucaju dvaput
      const f = $('[data-pf-naselje]'); if (f && r && !r.nepoznato && !f.dataset.rucno) { f.value = r.naselje; f.dispatchEvent(new Event('input', { bubbles: true })); }
    });
  });
  $('[data-pf-naselje]')?.addEventListener('keydown', e => { e.target.dataset.rucno = '1'; });
})();
