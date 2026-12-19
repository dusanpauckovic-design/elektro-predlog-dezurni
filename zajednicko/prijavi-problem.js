// Prijavi problem: samostalan alat za prijavu grešaka u web projektima. Čist JavaScript, bez zavisnosti i bez build koraka.
// Uključuje se jednim <script type="module"> i jednim CSS fajlom (prijavi-problem.css). Uputstvo: README.md.
//
// Šta radi: dugme „Prijavi problem“ i taster (F8) otvaraju prozor „Šta ne valja?“. Korisnik opiše problem rečima ili izabere
// „Pokažite na ekranu“: stranica staje, klikom označava elemente ili crta krug, strelicu i tekst (do 6 oznaka), pored svake
// oznake napiše šta ne valja, pregleda sliku i pošalje. Tri koraka: pokažite, opišite, gotovo. Prijava je JSON fajl
// formata 1 (README.md, odeljak „Format prijave“). Podrazumevano se fajl samo preuzima na ovaj računar; NIŠTA se ne šalje
// nikuda dok domaćin sam ne zada funkciju `send`. Modul ne poziva mrežu, ne čita kolačiće i ne menja stilove stranice
// (sve je pod klasom .pp; dok je zamrznuto, <html> nosi klase pp-zamrznuto i pp-stoj, koje se skidaju pri odmrzavanju).
// Lokalno skladište pregledača dira samo ako domaćin zada `backupKey` (rezervna kopija poslednje prijave).

export const FORMAT = 1;
export const MAX_MARKS = 6;
export const SEVERITIES = Object.freeze(['blokira', 'smeta', 'kozmetika']);
export const KINDS = Object.freeze(['greska', 'slaba', 'nedostaje', 'izgled']);
const FIELD_ORDER = ['ocekivano', 'opis', 'koraci', 'ozbiljnost'];
const PHONE = 720; // do ove širine (px) važi raspored za telefon
const TOOLS = [['oznaci', 'M'], ['krug', 'K'], ['strelica', 'S'], ['tekst', 'T']];

// ===== Tekstovi (srpski latinicom je podrazumevan; `texts` u podešavanjima menja bilo koji) =====
const SR = {
  caps: 'Prijava problema', title: 'Šta ne valja?', lead: 'Pokažite na ekranu ili opišite rečima.',
  mark: 'Pokažite na ekranu', markHint: 'Kliknite na ono što ne valja, zaokružite ga ili nacrtajte strelicu. Slika se pravi sama.', or: 'ili opišite rečima',
  ocekivano: 'Šta ste očekivali', opis: 'Šta se desilo', koraci: 'Kako se to ponavlja', ozbiljnost: 'Koliko to smeta', vrsta: 'O čemu je reč',
  phOcekivano: 'Npr. „Da se zbir promeni.“', phOpis: 'Npr. „Dugme Sačuvaj ne radi ništa.“', phKoraci: '1. Otvorite stranicu …\n2. Kliknite na …',
  opisMarks: 'Želite li još nešto da dodate?', phOpisMarks: 'Ono što ste napisali uz oznake već je u prijavi.', optional: 'nije obavezno',
  severities: { blokira: ['Ne mogu dalje', 'Posao stoji, stranica puca ili su podaci nestali.'], smeta: ['Smeta', 'Može da se radi, ali nešto nije u redu.'], kozmetika: ['Sitnica', 'Izgled ili tekst, ne ometa rad.'] },
  kinds: { greska: ['Ne radi kako treba', 'Ne radi'], slaba: ['Radi, ali je nezgodno', 'Nezgodno'], nedostaje: ['Nešto nedostaje', 'Nedostaje'], izgled: ['Izgled ili tekst', 'Izgled'] },
  more: 'Dodajte detalje', less: 'Sakrijte detalje', cancel: 'Odustani', close: 'Zatvori',
  whatGoes: 'Šta ide uz prijavu', noteScreen: 'naziv stranice: {ekran}', noteVersion: 'verzija aplikacije', noteMarks: 'oznake i ono što ste napisali', noteSnapshot: 'sadržaj stranice (HTML)', notePicture: 'slika onoga što vidite na ekranu',
  noteLocal: 'Ništa se ne šalje: prijava se čuva kao fajl na ovom uređaju.', noteSend: 'Prijavu dobija samo onaj ko održava {projekat}.', noteSendPlain: 'Prijavu dobija samo onaj ko održava ovu stranicu.',
  draftBack: 'Tekst koji ste ranije počeli je i dalje tu.',
  save: 'Sačuvaj prijavu', saving: 'Čuvam', sendBtn: 'Pošalji prijavu', sending: 'Šaljem',
  saved: 'Prijava je sačuvana: {ime} ({gde}).', sent: 'Prijava je poslata ({gde}).', sentWhere: 'primljena',
  sendFailedSaved: 'Slanje nije uspelo ({razlog}), pa je fajl sačuvan na ovom uređaju.',
  notSaved: 'Prijava NIJE sačuvana: {razlog}.', keptText: 'Tekst je i dalje tu, pokušajte ponovo.', keptAll: 'Oznake i tekst su i dalje tu, pokušajte ponovo.',
  doneSent: 'Prijava je poslata', doneSentText: 'Hvala! Ne morate ništa više da radite.', doneSaved: 'Prijava je sačuvana', doneSavedText: 'Gde je fajl: {gde}. Pošaljite ga onome ko održava stranicu.',
  doneFile: 'Fajl sa prijavom je spreman', doneFileText: 'Ako pregledač pita gde da ga sačuva, potvrdite. Zatim ga pošaljite onome ko održava stranicu.',
  doneFailed: 'Prijava nije poslata', doneFailedText: 'Slanje nije uspelo ({razlog}), pa je prijava preuzeta kao fajl. Pošaljite ga onome ko održava stranicu.',
  doneBack: 'Nazad na stranicu', doneMore: 'Prijavi još nešto',
  downloads: 'folder Preuzimanja', chosenFolder: 'folder koji ste izabrali', cancelled: 'čuvanje je otkazano',
  unknownReason: 'nepoznat razlog', missing: 'Popunite još: {polja}.', pickerDesc: 'Prijava problema (JSON)', attachFailed: 'prilozi nisu dodati',
  button: 'Prijavi problem', buttonTitle: 'Prijavi problem ({taster})',
  frozenAria: 'Stranica je pauzirana. Označite šta ne valja.', steps: ['Pokažite', 'Opišite', 'Gotovo'], stepAria: 'Korak {n} od 3: {ime}',
  hints: {
    oznaci: ['Kliknite na ono što ne valja', 'Broj, dugme, sliku ili tekst. Stranica je pauzirana, pa se ništa neće promeniti.'],
    krug: ['Prevucite preko dela koji ne valja', 'Pritisnite, povucite i pustite: krug se crta dok vučete.'],
    strelica: ['Povucite strelicu do onoga što ne valja', 'Pritisnite sa strane, povucite do cilja i pustite.'],
    tekst: ['Kliknite gde želite da napišete', 'Tekst će se videti na slici.'],
  },
  hintMore: 'Označite još nešto ili kliknite „Dalje“', marked: 'Označeno: {n} od {max}', hintMax: 'Iskorišćeno je svih {max} oznaka', hintMaxSub: 'Kliknite „Dalje“ ili obrišite neku oznaku.',
  hintNote: 'Napišite šta tu ne valja', hintNoteSub: 'Zatim kliknite „Gotovo“ pored oznake.', hintPart: 'Strelica gore na tastaturi hvata veći deo.',
  scrollLocked: 'Stranica ne može da se pomera dok ima oznaka. Obrišite ih ako želite drugi deo stranice.',
  tools: { oznaci: 'Označi', krug: 'Zaokruži', strelica: 'Strelica', tekst: 'Tekst' }, toolsAria: 'Alati za označavanje',
  undo: 'Poništi', undoTitle: 'Obriši poslednju oznaku (Ctrl+Z)', flipDown: 'Premesti traku dole', flipUp: 'Premesti traku gore', next: 'Dalje', nextOff: 'Prvo označite nešto na ekranu',
  noteQ: 'Šta tu ne valja?', textQ: 'Šta da piše na slici?', notePh: 'Npr. „Zbir nije tačan.“', textPh: 'Npr. „Ovde nedostaje dugme.“', noteDone: 'Gotovo', del: 'Obriši', delAria: 'Obriši oznaku {n}', noteAria: 'Beleška uz oznaku {n}', openMark: 'Otvori oznaku {n}',
  kindOf: 'Vrsta oznake {n}: {vrsta}, klik menja', noData: 'bez podatka iza prikaza', column: 'kolona „{ime}“',
  reviewSend: 'Proverite i pošaljite', reviewSave: 'Proverite i sačuvajte', back: 'Nazad na oznake',
  autoMaking: 'Pravim sliku ekrana', autoShot: 'Ova slika ide uz prijavu.', autoFailed: 'Slika nije uspela. Prijava i bez nje ima oznake i sadržaj stranice.', autoOpen: 'Uvećaj', autoClose: 'Zatvori sliku (Esc)',
  shot: 'Slikaj tačno', shotDone: 'Slikano', shotTitle: 'Tačna slika ekrana; pregledač pita za dozvolu', shotAdded: 'Tačna slika je dodata prijavi.', shotDenied: 'Bez tačne slike: pregledač nije dozvolio. Automatska slika i dalje ide uz prijavu.',
  discardTitle: 'Odbaciti ovu prijavu?', discardText: 'Oznake i tekst će biti obrisani.', discardNo: 'Nastavi prijavu', discardYes: 'Odbaci',
  moreWords: '(+{n} reči)', cut: '[skraćeno]', textDefault: 'tekst',
  tagKinds: { TR: 'Red tabele', TD: 'Ćelija', TH: 'Naslov kolone', BUTTON: 'Dugme', A: 'Link', DD: 'Vrednost', DT: 'Natpis', H1: 'Naslov ekrana', H2: 'Naslov', H3: 'Naslov', INPUT: 'Polje', TEXTAREA: 'Polje', SELECT: 'Izbor', IMG: 'Slika', CANVAS: 'Platno', LI: 'Stavka liste', SVG: 'Crtež', other: 'Element', inCell: '{vrsta} u ćeliji' },
};
// Isti tekstovi na „ti“ (lang: 'sr-ti'), za alate koje koristi sopstveni tim
const SR_TI = {
  ...SR, lead: 'Pokaži na ekranu ili opiši rečima.', mark: 'Pokaži na ekranu', markHint: 'Klikni na ono što ne valja, zaokruži ga ili nacrtaj strelicu. Slika se pravi sama.', or: 'ili opiši rečima',
  ocekivano: 'Šta je trebalo da se desi', phKoraci: '1. Otvori stranicu …\n2. Klikni na …', opisMarks: 'Želiš li još nešto da dodaš?', phOpisMarks: 'Ono što piše uz oznake već je u prijavi.',
  more: 'Dodaj detalje', less: 'Sakrij detalje', noteMarks: 'oznake i beleške', notePicture: 'slika onoga što vidiš na ekranu', draftBack: 'Ranije započet tekst je i dalje tu.',
  keptText: 'Tekst je i dalje tu, pokušaj ponovo.', keptAll: 'Oznake i tekst su i dalje tu, pokušaj ponovo.', doneSentText: 'Hvala! Ne moraš ništa više da radiš.',
  doneSavedText: 'Gde je fajl: {gde}. Pošalji ga onome ko održava stranicu.', doneFileText: 'Ako pregledač pita gde da ga sačuva, potvrdi. Zatim ga pošalji onome ko održava stranicu.', doneFailedText: 'Slanje nije uspelo ({razlog}), pa je prijava preuzeta kao fajl. Pošalji ga onome ko održava stranicu.', chosenFolder: 'folder po tvom izboru', missing: 'Popuni još: {polja}.',
  frozenAria: 'Stranica je pauzirana. Označi šta ne valja.', steps: ['Pokaži', 'Opiši', 'Gotovo'],
  hints: {
    oznaci: ['Klikni na ono što ne valja', 'Broj, dugme, sliku ili tekst. Stranica je pauzirana, pa se ništa neće promeniti.'],
    krug: ['Prevuci preko dela koji ne valja', 'Pritisni, povuci i pusti: krug se crta dok vučeš.'],
    strelica: ['Povuci strelicu do onoga što ne valja', 'Pritisni sa strane, povuci do cilja i pusti.'],
    tekst: ['Klikni gde treba da piše tekst', 'Tekst će se videti na slici.'],
  },
  hintMore: 'Označi još nešto ili klikni „Dalje“', hintMaxSub: 'Klikni „Dalje“ ili obriši neku oznaku.', hintNote: 'Napiši šta tu ne valja', hintNoteSub: 'Zatim klikni „Gotovo“ pored oznake.',
  scrollLocked: 'Stranica ne može da se pomera dok ima oznaka. Obriši ih ako treba drugi deo stranice.', nextOff: 'Prvo označi nešto na ekranu', reviewSend: 'Proveri i pošalji', reviewSave: 'Proveri i sačuvaj',
};
const EN = {
  caps: 'Problem report', title: 'What went wrong?', lead: 'Show it on the screen or describe it in words.',
  mark: 'Show it on the screen', markHint: 'Click what is wrong, circle it or draw an arrow. The picture is made for you.', or: 'or describe it in words',
  ocekivano: 'What you expected', opis: 'What happened', koraci: 'How to repeat it', ozbiljnost: 'How much it bothers you', vrsta: 'What it is about',
  phOcekivano: 'E.g. "The total should change."', phOpis: 'E.g. "The Save button does nothing."', phKoraci: '1. Open the page …\n2. Click …',
  opisMarks: 'Anything else to add?', phOpisMarks: 'What you wrote on the marks is already in the report.', optional: 'optional',
  severities: { blokira: ['I am stuck', 'Work has stopped, the page crashes or data is gone.'], smeta: ['It bothers me', 'I can work, but something is not right.'], kozmetika: ['Small thing', 'Looks or wording, it does not block work.'] },
  kinds: { greska: ['Does not work properly', 'Broken'], slaba: ['Works, but is awkward', 'Awkward'], nedostaje: ['Something is missing', 'Missing'], izgled: ['Looks or wording', 'Looks'] },
  more: 'Add details', less: 'Hide details', cancel: 'Cancel', close: 'Close',
  whatGoes: 'What goes with the report', noteScreen: 'page name: {ekran}', noteVersion: 'app version', noteMarks: 'your marks and what you wrote', noteSnapshot: 'page content (HTML)', notePicture: 'a picture of what you see on the screen',
  noteLocal: 'Nothing is sent: the report is saved as a file on this device.', noteSend: 'Only the people who maintain {projekat} receive the report.', noteSendPlain: 'Only the people who maintain this page receive the report.',
  draftBack: 'The text you started earlier is still here.',
  save: 'Save report', saving: 'Saving', sendBtn: 'Send report', sending: 'Sending',
  saved: 'Report saved: {ime} ({gde}).', sent: 'Report sent ({gde}).', sentWhere: 'received',
  sendFailedSaved: 'Sending failed ({razlog}), so the file was saved on this device.',
  notSaved: 'Report NOT saved: {razlog}.', keptText: 'Your text is still here, try again.', keptAll: 'Your marks and text are still here, try again.',
  doneSent: 'Report sent', doneSentText: 'Thank you! There is nothing more you need to do.', doneSaved: 'Report saved', doneSavedText: 'Where the file is: {gde}. Send it to whoever maintains the page.',
  doneFile: 'The report file is ready', doneFileText: 'If the browser asks where to save it, confirm. Then send it to whoever maintains the page.',
  doneFailed: 'Report not sent', doneFailedText: 'Sending failed ({razlog}), so the report was downloaded as a file. Send it to whoever maintains the page.',
  doneBack: 'Back to the page', doneMore: 'Report something else',
  downloads: 'Downloads folder', chosenFolder: 'the folder you chose', cancelled: 'saving was cancelled',
  unknownReason: 'unknown reason', missing: 'Please fill in: {polja}.', pickerDesc: 'Problem report (JSON)', attachFailed: 'attachments were not added',
  button: 'Report a problem', buttonTitle: 'Report a problem ({taster})',
  frozenAria: 'The page is paused. Mark what is wrong.', steps: ['Show', 'Describe', 'Done'], stepAria: 'Step {n} of 3: {ime}',
  hints: {
    oznaci: ['Click what is wrong', 'A number, button, image or text. The page is paused, so nothing will change.'],
    krug: ['Drag over the part that is wrong', 'Press, drag and release: the circle is drawn as you drag.'],
    strelica: ['Drag an arrow to what is wrong', 'Press beside it, drag to the target and release.'],
    tekst: ['Click where you want to write', 'The text will appear in the picture.'],
  },
  hintMore: 'Mark something else or click "Next"', marked: 'Marked: {n} of {max}', hintMax: 'All {max} marks are used', hintMaxSub: 'Click "Next" or delete a mark.',
  hintNote: 'Write what is wrong there', hintNoteSub: 'Then click "Done" next to the mark.', hintPart: 'The up arrow key selects a larger part.',
  scrollLocked: 'The page cannot scroll while there are marks. Delete them to move to another part of the page.',
  tools: { oznaci: 'Mark', krug: 'Circle', strelica: 'Arrow', tekst: 'Text' }, toolsAria: 'Marking tools',
  undo: 'Undo', undoTitle: 'Delete the last mark (Ctrl+Z)', flipDown: 'Move the bar down', flipUp: 'Move the bar up', next: 'Next', nextOff: 'Mark something on the screen first',
  noteQ: 'What is wrong here?', textQ: 'What should it say in the picture?', notePh: 'E.g. "The total is not right."', textPh: 'E.g. "A button is missing here."', noteDone: 'Done', del: 'Delete', delAria: 'Delete mark {n}', noteAria: 'Note for mark {n}', openMark: 'Open mark {n}',
  kindOf: 'Kind of mark {n}: {vrsta}, click to change', noData: 'no data behind the display', column: 'column "{ime}"',
  reviewSend: 'Check and send', reviewSave: 'Check and save', back: 'Back to marks',
  autoMaking: 'Making a picture of the screen', autoShot: 'This picture goes with the report.', autoFailed: 'The picture could not be made. The report still has your marks and the page content.', autoOpen: 'Enlarge', autoClose: 'Close the picture (Esc)',
  shot: 'Exact capture', shotDone: 'Captured', shotTitle: 'Exact picture of the screen; the browser asks for permission', shotAdded: 'The exact picture was added to the report.', shotDenied: 'No exact picture: the browser did not allow it. The automatic picture still goes with the report.',
  discardTitle: 'Discard this report?', discardText: 'Your marks and text will be deleted.', discardNo: 'Keep going', discardYes: 'Discard',
  moreWords: '(+{n} words)', cut: '[cut]', textDefault: 'text',
  tagKinds: { TR: 'Table row', TD: 'Cell', TH: 'Column heading', BUTTON: 'Button', A: 'Link', DD: 'Value', DT: 'Label', H1: 'Page title', H2: 'Heading', H3: 'Heading', INPUT: 'Field', TEXTAREA: 'Field', SELECT: 'Select', IMG: 'Image', CANVAS: 'Canvas', LI: 'List item', SVG: 'Drawing', other: 'Element', inCell: '{vrsta} in a cell' },
};
export const TEXTS = Object.freeze({ sr: SR, 'sr-ti': SR_TI, en: EN });

const isPlain = o => o && typeof o === 'object' && !Array.isArray(o);
/** Tekstovi za jezik sa izmenama domaćina preko njih (duboko spajanje; nizovi se zamenjuju celi). */
export function mergeTexts(lang = 'sr', over = null) {
  const merge = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b ?? {})) out[k] = isPlain(v) && isPlain(a?.[k]) ? merge(a[k], v) : v; return out; };
  return merge(TEXTS[lang] ?? SR, over);
}
/** „{ime}“ u tekstu se menja vrednošću iz `vars`. */
export const fmt = (text, vars = {}) => String(text).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

// ===== HTML sa escape-om (svaka umetnuta vrednost prolazi kroz escape; raw() samo za već gotov HTML iz ovog modula) =====
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeText = value => String(value).replace(/[&<>"']/g, c => ESC[c]);
class SafeHtml { constructor(text) { this.text = text; } toString() { return this.text; } }
const raw = value => (value instanceof SafeHtml ? value : new SafeHtml(String(value ?? '')));
const part = value => {
  if (value == null) return '';
  if (value instanceof SafeHtml) return value.text;
  if (Array.isArray(value)) return value.map(part).join('');
  return escapeText(value);
};
function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += part(values[i]) + strings[i + 1];
  return new SafeHtml(out);
}
function attrs(map) {
  let out = '';
  for (const [key, value] of Object.entries(map ?? {})) { if (value == null || value === false) continue; out += value === true ? ` ${key}` : ` ${key}="${escapeText(value)}"`; }
  return new SafeHtml(out);
}

const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const cut = (s, n = 200, mark = SR.cut) => { const t = clean(s); return t.length > n ? t.slice(0, n) + ' ' + mark : t; };
const words = (t, n, T) => { const w = clean(t).split(' ').filter(Boolean); return w.length > n ? `${w.slice(0, n).join(' ')} ${fmt(T.moreWords, { n: w.length - n })}` : w.join(' '); };
const plural = (n, forms) => forms[n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2];
const kindName = (T, id, short) => T.kinds[id]?.[short ? 1 : 0] ?? id;

// ===== Prijava (čiste funkcije, bez pregledača) =====

/** Ime fajla: prefiks + datum (iz projekta ili današnji) + vreme čuvanja, da se dve prijave nikad ne prepišu. */
export function reportFileName(prefix = 'prijava-problema', day = null, now = new Date()) {
  const p2 = n => String(n).padStart(2, '0');
  const safe = String(prefix || 'prijava-problema').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'prijava-problema';
  const date = /^[\w-]{1,32}$/.test(String(day ?? '')) ? String(day) : `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  return `${safe}-${date}-${p2(now.getHours())}${p2(now.getMinutes())}${p2(now.getSeconds())}.json`;
}

/** Šta nedostaje da bi prijava smela da se sačuva (prazan niz = sve je tu). Ozbiljnost je uvek obavezna;
 *  „Desilo se“ je obavezno kad nema nijedne oznake na ekranu; `required` dodaje još polja. */
export function validateReport({ polja = {}, oznake = [], required = [] } = {}) {
  const empty = k => !String(polja?.[k] ?? '').trim();
  const missing = new Set();
  if (empty('opis') && !oznake.length) missing.add('opis');
  for (const k of required) if (FIELD_ORDER.includes(k) && k !== 'ozbiljnost' && empty(k)) missing.add(k);
  if (!SEVERITIES.includes(polja?.ozbiljnost)) missing.add('ozbiljnost');
  return FIELD_ORDER.filter(k => missing.has(k));
}

const CORE_KEYS = ['vrsta', 'format', 'projekat', 'ekran', 'ocekivano', 'opis', 'koraci', 'ozbiljnost', 'vreme', 'verzija', 'prilozi', 'vrstaPrijave', 'p1b'];
/** Fajl prijave, format 1. `opis` znači „Desilo se“. Prilozi stoje pod `prilozi`; uz `attachmentsAtRoot` idu u koren
 *  (ne mogu da prepišu osnovna polja). `vrstaPrijave` i `p1b` (oznake i stanje ekrana) pišu se samo kad postoje. */
export function buildReport({ vrsta = 'prijava-problema', projekat = '', polja = {}, ekran = '', verzija = null, vreme = new Date().toISOString(), prilozi = null, attachmentsAtRoot = false, vrstaPrijave = null, p1b = null } = {}) {
  const text = k => String(polja?.[k] ?? '').trim();
  const core = { vrsta, format: FORMAT, projekat, ekran, ocekivano: text('ocekivano'), opis: text('opis'), koraci: text('koraci'), ozbiljnost: text('ozbiljnost'), vreme, verzija: verzija ?? null };
  const tail = { ...(vrstaPrijave ? { vrstaPrijave } : {}), ...(p1b ? { p1b } : {}) };
  if (attachmentsAtRoot && isPlain(prilozi)) return { ...core, ...Object.fromEntries(Object.entries(prilozi).filter(([k]) => !CORE_KEYS.includes(k))), ...tail };
  return { ...core, prilozi: prilozi ?? null, ...tail };
}

/** Poruka posle čuvanja: gde je fajl, ili zašto nije sačuvan (ništa se ne briše). */
export function savedMessage(r, { T = SR, onlyText = false } = {}) {
  if (r?.ok && r.sent) return fmt(T.sent, { gde: r.where ?? T.sentWhere });
  if (r?.ok) return fmt(T.saved, { ime: r.name, gde: r.where }) + (r.sendError ? ' ' + fmt(T.sendFailedSaved, { razlog: r.sendError }) : '');
  return fmt(T.notSaved, { razlog: r?.reason || T.unknownReason }) + ' ' + (onlyText ? T.keptText : T.keptAll);
}

// ===== Opis označenog elementa =====

/** Kratka putanja do elementa (do 5 nivoa): „table.lista > tbody > tr > td“. */
export function elementPath(el, depth = 5) {
  const parts = [];
  for (let e = el; e && parts.length < depth && e.tagName && e.tagName !== 'BODY' && e.tagName !== 'HTML'; e = e.parentElement) {
    const cls = typeof e.className === 'string' ? e.className : (e.className?.baseVal ?? '');
    const first = clean(cls).split(' ').filter(c => c && !/^(is-|has-)/.test(c))[0];
    parts.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (first ? '.' + first : ''));
  }
  return parts.join(' > ');
}

/** data-* atributi od elementa naviše (bliži pobeđuje), do 12 nivoa; duge vrednosti se skraćuju. */
export function dataChain(el, depth = 12) {
  const out = {};
  for (let e = el, i = 0; e && i < depth; e = e.parentElement, i++) {
    for (const [k, v] of Object.entries(e.dataset ?? {})) if (!(k in out)) { const s = String(v); out[k] = s.length > 300 ? s.slice(0, 300) : s; }
  }
  return out;
}

/** Isečak objekta za prilog: samo jednostavna polja (broj, tekst, da/ne) i kratki nizovi brojeva ili teksta. */
export function snapshot(o) {
  if (!o || typeof o !== 'object') return o ?? null;
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (v == null || ['string', 'number', 'boolean'].includes(typeof v)) out[k] = typeof v === 'string' ? cut(v, 120) : v;
    else if (Array.isArray(v) && v.length <= 8 && v.every(x => ['string', 'number'].includes(typeof x))) out[k] = v;
  }
  return out;
}

/** Opis elementa za oznaku. `describeElement(el, {data, screen})` je kuka domaćina: vraća {ref, kljuc, podatak, vrsta, mec}
 *  (npr. igrača iza reda tabele); bez nje se beleže vrsta, tekst, kolona, putanja, data-* i okvir. */
export function describeTarget(el, { screen = '', T = SR, describeElement = null } = {}) {
  const data = dataChain(el);
  const K = T.tagKinds;
  let vrsta = K[el?.tagName] ?? (el?.closest?.('svg') ? K.SVG : K.other), kolona = null;
  const td = el?.closest?.('td');
  if (td) {
    kolona = clean(td.closest('table')?.querySelectorAll('thead th')?.[td.cellIndex]?.textContent) || null;
    if (el.tagName !== 'TD' && el.tagName !== 'TR') vrsta = fmt(K.inCell, { vrsta: K[el.tagName] ?? K.other });
  }
  let extra = null;
  if (typeof describeElement === 'function') { try { extra = describeElement(el, { data, screen }); } catch { extra = null; } }
  const r = el?.getBoundingClientRect?.();
  return {
    ekran: screen, vrsta: extra?.vrsta ?? vrsta, kolona,
    tekst: cut(el?.innerText ?? el?.textContent ?? '', 200, T.cut) || clean(extra?.tekst ?? ''),
    oznaka: clean(el?.getAttribute?.('aria-label') ?? el?.getAttribute?.('title') ?? '') || null,
    element: elementPath(el), data,
    ref: extra?.ref ?? null, kljuc: extra?.kljuc ?? (data.src ? 'data-src=' + data.src : null), podatak: extra?.podatak ?? null, mec: extra?.mec ?? null,
    okvir: r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null,
  };
}

/** Sitan red ispod naslova oznake: kolona i podatak iza prikaza. */
export function markMeta(m, T = SR) {
  return [m.kolona && fmt(T.column, { ime: m.kolona }), m.ref, m.kljuc].filter(Boolean).join(' · ');
}

/** Oznaka za fajl prijave (p1b.oznake): n, tip, vrstaPrijave, ekran, element, kolona, tekst, ref, kljuc, podatak, okvir, mec,
 *  beleska, putanja, oznaka, data. Crtež (krug, strelica, tekst) nosi samo tačke i belešku. */
export function markRecord(m, kind) {
  const base = { n: m.n, tip: m.tip, vrstaPrijave: m.vrstaP ?? kind };
  if (m.tip !== 'element') return { ...base, tacke: m.t, beleska: m.beleska ?? '' };
  return {
    ...base, ekran: m.ekran, element: m.vrsta, kolona: m.kolona ?? null, tekst: m.tekst,
    ref: m.ref ?? null, kljuc: m.kljuc ?? null, podatak: m.podatak ?? null, okvir: m.okvir ?? null, mec: m.mec ?? null, beleska: m.beleska ?? '',
    putanja: m.element, oznaka: m.oznaka ?? null, data: m.data,
  };
}

/** Stanje ekrana bez biblioteke: HTML radnog dela (bez elemenata ovog alata), spisak stilova i slike canvas elemenata. */
export function domSnapshot(root, doc = globalThis.document) {
  const canvases = [...(root?.querySelectorAll?.('canvas') ?? [])].map((c, i) => { try { return { i, w: c.width, h: c.height, slika: c.toDataURL('image/webp', 0.8) }; } catch { return { i, w: c.width, h: c.height, slika: null }; } });
  let markup = '';
  try {
    const copy = doc?.implementation?.createHTMLDocument?.('').importNode(root, true) ?? root?.cloneNode?.(true);
    if (copy?.querySelectorAll) { for (const own of copy.querySelectorAll('.pp')) own.remove(); markup = copy.outerHTML ?? ''; } else markup = root?.outerHTML ?? '';
  } catch { markup = root?.outerHTML ?? ''; }
  return { html: markup, stilovi: [...(doc?.querySelectorAll?.('link[rel="stylesheet"]') ?? [])].map(l => l.getAttribute('href')), canvas: canvases };
}

// ===== Automatska slika ekrana (bez dozvole pregledača i bez mreže) =====
// Pregledač ne da stranici da sama slika ekran, pa se vidljivi deo stranice ponovo crta: kopija HTML-a i CSS-a ide u SVG
// (foreignObject), a on na platno. Preko toga se crtaju oznake, a beleške idu u traku ispod slike. Ograničenja: slike sa
// drugih sajtova, pozadinske slike iz CSS-a, fontovi sa mreže i sadržaj <iframe> ne ulaze. Kad crtanje ne uspe, vraća se null.
const SVG_NS = 'http://www.w3.org/2000/svg', XHTML_NS = 'http://www.w3.org/1999/xhtml'; // imena formata, ne adrese
const XML_NAME = /^[A-Za-z_][\w.-]*$/;

function pageCss(doc) {
  const read = sheet => {
    let rules; try { rules = sheet.cssRules; } catch { return ''; } // stil sa drugog sajta ne sme da se čita
    const text = [...(rules ?? [])].map(r => (r.styleSheet ? read(r.styleSheet) : /^@(font-face|import|charset)/.test(r.cssText) ? '' : r.cssText)).join('\n');
    return sheet.media?.mediaText ? `@media ${sheet.media.mediaText} {\n${text}\n}` : text;
  };
  return [...(doc.styleSheets ?? []), ...(doc.adoptedStyleSheets ?? [])].filter(s => !s.disabled).map(read).join('\n').replace(/:root\b/g, '.pp-koren');
}

/** SVG sa kopijom vidljivog dela stranice. Stranica se samo čita; kopija nastaje u praznom dokumentu koji ništa ne učitava. */
function screenSvg(doc, win, w, h) {
  const root = doc.documentElement, cs = (el, pseudo) => win.getComputedStyle(el, pseudo);
  const page = doc.implementation.createHTMLDocument(''), copy = page.importNode(root, true);
  const from = [root, ...root.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
  const style = (node, css) => node.setAttribute('style', (node.getAttribute('style') ?? '') + ';' + css);
  const bitmap = (el, bw, bh) => {
    try {
      const k = Math.min(1, 1600 / Math.max(bw, bh)), c = doc.createElement('canvas');
      c.width = Math.max(1, Math.round(bw * k)); c.height = Math.max(1, Math.round(bh * k));
      c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', 0.9);
    } catch { return null; } // slika sa drugog sajta
  };
  // animacije se u kopiji gase, pa svaka zadržava vrednost koju ima baš sada
  const moving = new Map();
  for (const a of doc.getAnimations?.() ?? []) {
    const t = a.effect?.target; if (!t || a.effect.pseudoElement) continue;
    const props = moving.get(t) ?? new Set(); moving.set(t, props);
    for (const frame of a.effect.getKeyframes()) for (const k of Object.keys(frame)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(k)) props.add(k.startsWith('--') ? k : k.replace(/[A-Z]/g, c => '-' + c.toLowerCase()));
  }
  const scrolled = new Set();
  from.forEach((el, i) => {
    const node = to[i], tag = el.tagName;
    if (el !== root && (!doc.body?.contains(el) || el.closest('.pp'))) return;
    const c = cs(el);
    for (const p of moving.get(el) ?? []) style(node, `${p}:${c.getPropertyValue(p)} !important`);
    if (el !== root && el !== doc.body && (el.scrollTop || el.scrollLeft)) { scrolled.add(el); for (const child of node.children) style(child, `translate:${-el.scrollLeft}px ${-el.scrollTop}px`); }
    if (c.position === 'sticky') { // zalepljeno zaglavlje: ostaje tamo gde se vidi
      let inside = !!(win.scrollX || win.scrollY); for (let p = el.parentElement; p && !inside; p = p.parentElement) inside = scrolled.has(p);
      if (inside) {
        const r = el.getBoundingClientRect(), p = el.parentElement.getBoundingClientRect(), table = /^(THEAD|TR|TH|TD)$/.test(tag), prev = table ? null : el.previousElementSibling?.getBoundingClientRect();
        const dy = c.top === 'auto' ? 0 : Math.max(0, r.top - (prev ? prev.bottom : p.top)), dx = c.left === 'auto' || tag === 'TH' || tag === 'TD' && el.cellIndex > 0 ? 0 : Math.max(0, r.left - p.left);
        style(node, `position:relative;top:${dy}px;left:${dx}px`);
      }
    }
    if (tag === 'DIALOG') {
      let modal = false; try { modal = el.matches(':modal'); } catch { /* stariji pregledač */ }
      if (modal) {
        const r = el.getBoundingClientRect(), back = page.createElement('div');
        style(node, `position:fixed;inset:auto;left:${r.left}px;top:${r.top}px;width:${Math.ceil(r.width) + 1}px;height:${Math.ceil(r.height)}px;max-width:none;max-height:none;margin:0;box-sizing:border-box;z-index:2147483646`);
        style(back, `position:fixed;inset:0;z-index:2147483645;background:${cs(el, '::backdrop').backgroundColor}`); node.before(back);
      }
    } else if (tag === 'CANVAS' || tag === 'VIDEO' || tag === 'IMG' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
      const url = tag === 'IMG' ? (el.complete && el.naturalWidth ? bitmap(el, el.naturalWidth, el.naturalHeight) : null) : tag === 'CANVAS' ? bitmap(el, el.width || 1, el.height || 1) : tag === 'VIDEO' && el.videoWidth ? bitmap(el, el.videoWidth, el.videoHeight) : null;
      for (const a of ['src', 'srcset', 'sizes', 'loading', 'srcdoc', 'data', 'poster']) node.removeAttribute(a);
      style(node, `width:${c.width};height:${c.height};display:${c.display === 'inline' ? 'inline-block' : c.display}`);
      if (url && tag === 'IMG') node.setAttribute('src', url);
      else if (url) style(node, `background-image:url(${url});background-size:100% 100%;background-origin:content-box;background-repeat:no-repeat`);
      else style(node, 'background-color:rgba(128,128,128,.25)');
    } else if (tag === 'INPUT') {
      if (el.type === 'checkbox' || el.type === 'radio') node.toggleAttribute('checked', el.checked);
      else if (el.type === 'password' || el.type === 'file') node.removeAttribute('value'); // lozinka nikad ne ulazi u sliku
      else node.setAttribute('value', el.value);
    } else if (tag === 'TEXTAREA') node.textContent = el.value;
    else if (tag === 'OPTION') node.toggleAttribute('selected', el.selected);
  });
  const ground = [root, doc.body].map(el => el && cs(el).backgroundColor).find(v => v && !/^(transparent|rgba\(.*, 0\))$/.test(v)) ?? '#ffffff';
  for (const n of copy.querySelectorAll('head, script, noscript, template, style, link, meta, .pp')) n.remove();
  const comments = page.createTreeWalker(copy, 128), drop = []; while (comments.nextNode()) drop.push(comments.currentNode); for (const n of drop) n.remove();
  for (const n of [copy, ...copy.querySelectorAll('*')]) for (const a of [...n.attributes]) if (/^on/i.test(a.name) || !(a.namespaceURI ? true : XML_NAME.test(a.name))) n.removeAttribute(a.name); // npr. @click i v-on:click nisu ispravan XML
  copy.classList.remove('pp-zamrznuto', 'pp-stoj'); copy.classList.add('pp-koren');
  style(copy, `position:absolute;left:${-(win.scrollX || 0)}px;top:${-(win.scrollY || 0)}px;width:${root.clientWidth || w}px;margin:0;overflow:visible`);
  const body = copy.querySelector('body'); if (body && cs(root).overflow === 'visible') style(body, 'overflow:visible');
  const css = pageCss(doc) + '\n*, *::before, *::after { animation: none !important; transition: none !important; }';
  const markup = new win.XMLSerializer().serializeToString(copy);
  return `<svg xmlns="${SVG_NS}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="font-size:${cs(root).fontSize}"><foreignObject x="0" y="0" width="${w}" height="${h}"><div xmlns="${XHTML_NS}" style="position:relative;width:${w}px;height:${h}px;overflow:hidden;background:${ground}"><style>${escapeText(css)}</style>${markup}</div></foreignObject></svg>`.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

/** Prelama tekst u redove koji staju u `max` (širinu meri `measure`). */
export function wrapLines(text, max, measure) {
  const lines = [];
  for (const row of String(text ?? '').split('\n')) {
    let line = '';
    for (const word of clean(row).split(' ')) { const next = line ? line + ' ' + word : word; if (line && measure(next) > max) { lines.push(line); line = word; } else line = next; }
    if (line) lines.push(line);
  }
  return lines;
}

/** Crta oznake preko slike, isto kao što stoje na ekranu: boja oznake sa belim obrisom, da se vidi na svakoj pozadini. */
function paintMarks(g, marks, color, font) {
  const on = (luminance(color) ?? 0) > 0.36 ? '#17181b' : '#ffffff';
  const badge = (n, x, y) => { g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = '#ffffff'; g.fill(); g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = color; g.fill(); g.fillStyle = on; g.font = `700 14px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, y + 0.5); };
  const twice = draw => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; draw(); g.strokeStyle = color; g.lineWidth = 3.5; draw(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const m of marks) {
    if (m.tip === 'element') { const o = m.okvir; if (!o) continue; twice(() => g.strokeRect(o.x - 2, o.y - 2, o.w + 4, o.h + 4)); badge(m.n, Math.max(15, o.x - 3), Math.max(15, o.y - 3)); continue; }
    const [x1, y1, x2, y2] = m.t;
    if (m.tip === 'krug') twice(() => { g.beginPath(); g.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, 7); g.stroke(); });
    else if (m.tip === 'strelica') {
      const a = Math.atan2(y2 - y1, x2 - x1), p = d => [x2 - 16 * Math.cos(a + d), y2 - 16 * Math.sin(a + d)];
      const head = () => { g.beginPath(); g.moveTo(x2, y2); g.lineTo(...p(-.45)); g.lineTo(...p(.45)); g.closePath(); };
      head(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.stroke();
      twice(() => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2 - 8 * Math.cos(a), y2 - 8 * Math.sin(a)); g.stroke(); });
      head(); g.fillStyle = color; g.fill();
    } else if (clean(m.beleska)) { g.font = `700 16px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = '#ffffff'; g.fillStyle = color; g.strokeText(clean(m.beleska), x1 + 20, y1); g.fillText(clean(m.beleska), x1 + 20, y1); }
    badge(m.n, x1, y1);
  }
}

/** Slika vidljivog dela stranice sa ucrtanim oznakama i beleškama, kao data URL; null kad pregledač to ne može. */
export async function screenImage({ doc = globalThis.document, win = globalThis.window, marks = [], color = '#d92d30', timeout = 3000, setTimer = (f, ms) => win.setTimeout(f, ms), clearTimer = id => win.clearTimeout(id) } = {}) {
  let timer = null;
  try {
    const w = win.innerWidth, h = win.innerHeight, font = '"Segoe UI", system-ui, sans-serif';
    const svg = screenSvg(doc, win, w, h), img = doc.createElement('img');
    await new Promise((ok, no) => { timer = setTimer(() => no(new Error('predugo')), timeout); img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.toWellFormed?.() ?? svg); });
    const c = doc.createElement('canvas'), k = Math.max(1, Math.min(2, win.devicePixelRatio || 1)); let g = c.getContext('2d');
    g.font = `500 15px ${font}`;
    const notes = marks.filter(m => m.tip !== 'tekst' && clean(m.beleska)).map(m => ({ n: m.n, lines: wrapLines(m.beleska, w - 60, t => g.measureText(t).width) }));
    const strip = notes.length ? 16 + notes.reduce((sum, x) => sum + Math.max(34, x.lines.length * 20 + 10), 0) : 0;
    c.width = Math.round(w * k); c.height = Math.round((h + strip) * k); g = c.getContext('2d'); g.scale(k, k);
    g.drawImage(img, 0, 0, w, h);
    paintMarks(g, marks, color, font);
    if (strip) {
      g.fillStyle = '#1f2024'; g.fillRect(0, h, w, strip); g.fillStyle = color; g.fillRect(0, h, w, 2);
      let y = h + 24;
      for (const x of notes) { paintMarks(g, [{ n: x.n, tip: 'tekst', t: [22, y] }], color, font); g.font = `500 15px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#f4f4f2'; x.lines.forEach((t, i) => g.fillText(t, 44, y + i * 20)); y += Math.max(34, x.lines.length * 20 + 10); }
    }
    return c.toDataURL('image/webp', 0.85);
  } catch { return null; } finally { if (timer != null) clearTimer(timer); }
}

// ===== Prikaz (HTML kao tekst; koristi ga alat, a testovi ga čitaju bez pregledača) =====

const icon = (paths, size = 18) => raw(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`);
const ICONS = {
  oznaci: '<path d="M5 3l5.5 15.5 2.3-6.2 6.2-2.3Z"/><path d="M13.5 13.5 20 20"/>', krug: '<ellipse cx="12" cy="12" rx="9" ry="6.5"/>',
  strelica: '<path d="M5 19 19 5"/><path d="M9 5h10v10"/>', tekst: '<path d="M5 7V5h14v2"/><path d="M12 5v14"/><path d="M9 19h6"/>',
  ponisti: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', gore: '<path d="M12 20V8"/><path d="m7 12 5-5 5 5"/><path d="M5 3h14"/>', dole: '<path d="M12 4v12"/><path d="m7 12 5 5 5-5"/><path d="M5 21h14"/>',
  zatvori: '<path d="M6 6l12 12M18 6 6 18"/>', desno: '<path d="m9 5 7 7-7 7"/>', levo: '<path d="m15 5-7 7 7 7"/>', kvacica: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  kanta: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', uvecaj: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8.5v5M8.5 11h5"/>', slikaj: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4Z"/><circle cx="12" cy="13" r="3.5"/>', paznja: '<path d="M12 7v6M12 17v.01"/><circle cx="12" cy="12" r="9"/>',
};
export const BUG_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0Z"/><path d="M12 9v9M9 6 7 4M15 6l2-2M8 11H4M16 11h4M8 15H5M16 15h3M9 18l-2 2M15 18l2 2"/></svg>';
const REPORT_ICON = icon('<path d="M4 5h16v11h-9l-5 4v-4H4Z"/><path d="M12 8v3.5M12 13.6v.01"/>');

const textArea = (T, k, v, rows, ph, label, hint) => html`<label class="pp-polje"><span>${label ?? T[k]}${hint ? html` <i>${hint}</i>` : ''}</span><textarea data-pp-polje="${k}" rows="${rows}" placeholder="${ph}">${v[k] ?? ''}</textarea></label>`;
const pills = (attr, name, label, items, chosen, extra = '') => html`<div class="pp-izbor" role="radiogroup" aria-label="${label}"><span class="pp-natpis">${label}</span><div class="pp-pilule">${items.map(([id, text]) => html`<label><input type="radio" name="${name}" value="${id}"${attrs({ [attr]: true, checked: chosen === id })}><span>${text}</span></label>`)}</div>${extra}</div>`;
const severityPills = (T, chosen, group) => pills('data-pp-oz', group, T.ozbiljnost, SEVERITIES.map(id => [id, T.severities[id][0]]), chosen, html`<small data-pp-oz-opis>${T.severities[chosen]?.[1] ?? ''}</small>`);
const kindPills = (T, chosen, group) => pills('data-pp-vrsta', group, T.vrsta, KINDS.map(id => [id, kindName(T, id)]), chosen);
const extraFields = (T, v) => html`<div class="pp-dva">${textArea(T, 'ocekivano', v, 2, T.phOcekivano, null, T.optional)}${textArea(T, 'koraci', v, 2, T.phKoraci, null, T.optional)}</div>`;
const moreLink = (T, vise, attr) => html`<button type="button" class="pp-veza"${attrs({ [attr]: attr === 'data-pp' ? 'vise' : true, 'aria-expanded': String(!!vise) })}>${vise ? T.less : T.more}</button>`;
/** „Šta ide uz prijavu“: spisak se otvara klikom, a rečenica o tome kome prijava ide uvek se vidi. `note` = {stavke, kome}. */
const noteBox = (T, note) => (note ? html`<div class="pp-napomena"><p>${note.kome}</p><details><summary>${T.whatGoes}</summary><ul>${note.stavke.map(x => html`<li>${x}</li>`)}</ul></details></div>` : '');

/** Koraci 1–2–3: gde je korisnik i šta još sledi. */
export function renderSteps(now, T = SR) {
  return html`<div class="pp-koraci" role="img" aria-label="${fmt(T.stepAria, { n: now, ime: T.steps[now - 1] })}">${T.steps.map((name, i) => html`<span class="${i + 1 === now ? 'pp-sad' : i + 1 < now ? 'pp-bilo' : ''}"><b>${i + 1 < now ? icon(ICONS.kvacica, 12) : i + 1}</b>${name}</span>`)}</div>`;
}

/** Prvi prozor: veliko dugme „Pokažite na ekranu“ ili opis rečima. `vise`: i Vrsta, Očekivano i Koraci. */
export function renderDialog({ T = SR, projekat = '', vrednosti = {}, vise = false, vrsta = 'greska', note = null, sendMode = false, canMark = true, draft = false } = {}) {
  const chosen = SEVERITIES.includes(vrednosti.ozbiljnost) ? vrednosti.ozbiljnost : null;
  return String(html`<form method="dialog" class="pp-f" novalidate><header class="pp-zag"><div><span class="pp-caps">${T.caps}${projekat ? ' · ' + projekat : ''}</span><h2 id="pp-naslov">${T.title}</h2><p>${T.lead}</p></div><button type="button" class="pp-ikona" data-pp="odustani" aria-label="${T.close}" title="${T.close}">${icon(ICONS.zatvori)}</button></header>
    <div class="pp-sadrzaj">${canMark ? html`<button type="button" class="pp-pokazi" data-pp="oznaci"><span class="pp-krugic">${icon(ICONS.oznaci, 22)}</span><span class="pp-opis"><b>${T.mark}</b><small>${T.markHint}</small></span>${icon(ICONS.desno)}</button><div class="pp-ili"><span>${T.or}</span></div>` : ''}
    ${draft ? html`<p class="pp-vraceno" role="status">${T.draftBack}</p>` : ''}${textArea(T, 'opis', vrednosti, 3, T.phOpis)}${severityPills(T, chosen, 'pp-oz')}${vise ? html`${kindPills(T, vrsta, 'pp-vr')}${extraFields(T, vrednosti)}` : ''}${moreLink(T, vise, 'data-pp')}${noteBox(T, note)}</div>
    <p class="pp-greska" data-pp-greska role="alert" hidden></p>
    <footer class="pp-dno"><button type="button" class="pp-btn pp-btn-ghost" data-pp="odustani">${T.cancel}</button><button type="button" class="pp-btn pp-btn-primary" data-pp="sacuvaj">${sendMode ? T.sendBtn : T.save}</button></footer></form>`);
}

/** Vrednosti iz formulara (prazno polje je ""; polje koje trenutno nije prikazano zadržava vrednost iz `before`). */
export function readFields(root, before = {}) {
  const v = k => root.querySelector(`[data-pp-polje="${k}"]`)?.value ?? before?.[k] ?? '';
  return { ocekivano: v('ocekivano'), opis: v('opis'), koraci: v('koraci'), ozbiljnost: root.querySelector('[data-pp-oz]:checked')?.value ?? '' };
}

/** Automatska slika: `auto` je null (isključeno), 'pravi', false (nije uspela) ili data URL. */
export function renderShot(auto, T = SR) {
  if (auto == null) return '';
  if (auto === 'pravi' || auto === false) return html`<div class="pp-bezslike"><p role="status">${auto ? T.autoMaking : T.autoFailed}</p></div>`;
  return html`<button type="button" class="pp-slicica" data-uvecaj><img src="${auto}" alt=""><span>${icon(ICONS.uvecaj, 16)}${T.autoOpen}</span></button><p>${T.autoShot}</p>`;
}

/** Gde stoji oblačić sa beleškom: ispod oznake, inače iznad, inače sa strane; nikad preko trake. Na telefonu je uz ivicu. */
export function bubblePlace(m, { width = 1440, height = 900, gore = false, w = 300, h = 206, bar = 142 } = {}) {
  const t = m.t ?? [0, 0], arrow = m.tip === 'strelica';
  // strelica: oblačić stoji kod repa, sa suprotne strane od vrha, da ne prekrije ono na šta pokazuje
  const a = m.okvir ?? (arrow ? { x: t[0] - 13, y: t[1] - 13, w: 26, h: 26 } : null) ?? { x: Math.min(t[0], t[2] ?? t[0]), y: Math.min(t[1], t[3] ?? t[1]), w: Math.abs((t[2] ?? t[0]) - t[0]), h: Math.abs((t[3] ?? t[1]) - t[1]) };
  if (width <= PHONE) return { telefon: true, gore: a.y + a.h / 2 > height / 2 };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const top = gore ? bar : 12, bottom = height - (gore ? 12 : bar);
  let x = clamp(a.x, 12, width - w - 12), y = a.y + a.h + 16;
  if (arrow && (y + h > bottom || t[3] > t[1])) {
    const right = a.x + a.w + 16, left = a.x - w - 16, fits = { right: right + w <= width - 12, left: left >= 12 }, want = t[2] < t[0] ? 'right' : 'left', side = fits[want] ? want : fits.right ? 'right' : fits.left ? 'left' : null;
    if (side) return { x: Math.round(side === 'right' ? right : left), y: Math.round(clamp(a.y, top, Math.max(top, bottom - h))) };
  }
  if (y + h > bottom) y = Math.min(a.y - h - 16, bottom - h);
  if (y < top) { y = clamp(a.y, top, Math.max(top, bottom - h)); x = a.x + a.w + 16 + w <= width - 12 ? a.x + a.w + 16 : a.x - w - 16 >= 12 ? a.x - w - 16 : x; }
  return { x: Math.round(x), y: Math.round(y) };
}

/** Oblačić pored oznake: jedno pitanje, „Obriši“ i „Gotovo“. `technical` dodaje podatak iza prikaza i vrstu po oznaci. */
export function renderBubble(S, { T = SR, width = 1440, height = 900, technical = false } = {}) {
  const m = S.stavke.find(x => x.n === S.akt); if (!m) return '';
  const p = bubblePlace(m, { width, height, gore: !!S.gore, h: technical ? 252 : 206 }), text = m.tip === 'tekst';
  const kind = m.vrstaP ?? S.vrsta;
  return html`<div class="${'pp-oblacic' + (p.telefon ? ' pp-tel' + (p.gore ? ' pp-gore' : '') : '')}"${attrs({ style: p.telefon ? null : `left:${p.x}px;top:${p.y}px` })} data-pp-ui data-st="${m.n}"><div class="pp-ob-zag"><span class="pp-br">${m.n}</span><b>${text ? T.textQ : T.noteQ}</b></div>${m.tip === 'element' && clean(m.tekst) ? html`<p class="pp-sta">${m.vrsta}: ${words(m.tekst, 6, T)}</p>` : ''}${technical
    ? html`<p class="pp-sta pp-teh"><button type="button" class="${'pp-vr' + (m.vrstaP ? ' pp-izm' : '')}" data-vr="${m.n}" aria-label="${fmt(T.kindOf, { n: m.n, vrsta: kindName(T, kind) })}">${kindName(T, kind, true)}</button>${m.tip === 'element' ? markMeta(m, T) || T.noData : ''}</p>` : ''}<textarea rows="3" data-bel="${m.n}" placeholder="${text ? T.textPh : T.notePh}" aria-label="${fmt(T.noteAria, { n: m.n })}">${m.beleska ?? ''}</textarea><div class="pp-ob-dno"><button type="button" class="pp-btn pp-btn-ghost pp-btn-sm" data-brisi="${m.n}" aria-label="${fmt(T.delAria, { n: m.n })}">${icon(ICONS.kanta, 16)}${T.del}</button><button type="button" class="pp-btn pp-btn-primary pp-btn-sm" data-gotovo>${icon(ICONS.kvacica, 16)}${T.noteDone}</button></div></div>`;
}

/** Traka: jedna rečenica koja kaže šta sada da se uradi, ispod nje alati, pa „Odustani“ i „Dalje“. */
export function renderToolbar(S, { T = SR, screenshot = false } = {}) {
  const n = S.stavke.length, full = n >= MAX_MARKS;
  const [title, sub] = S.akt ? [T.hintNote, T.hintNoteSub] : full ? [fmt(T.hintMax, { max: MAX_MARKS }), T.hintMaxSub]
    : n ? [S.alat === 'oznaci' ? T.hintMore : T.hints[S.alat][0], fmt(T.marked, { n, max: MAX_MARKS })] : T.hints[S.alat];
  const tools = TOOLS.map(([id, key]) => html`<button type="button" class="${'pp-alat' + (S.alat === id ? ' pp-on' : '')}" data-alat="${id}" aria-pressed="${String(S.alat === id)}" title="${T.tools[id]} (${key})"${attrs({ disabled: full })}>${icon(ICONS[id])}<span>${T.tools[id]}</span></button>`);
  return html`<div class="${'pp-traka' + (S.gore ? ' pp-gore' : '') + (S.akt ? ' pp-pise' : '')}" data-pp-ui><div class="pp-uputstvo"><div role="status"><b>${title}</b><small>${sub}</small></div>${renderSteps(1, T)}</div><div class="pp-red"><div class="pp-alati" role="group" aria-label="${T.toolsAria}">${tools}</div><span class="pp-sep"></span><button type="button" class="pp-alat pp-tiho" data-ponisti${attrs({ disabled: !n })} title="${T.undoTitle}">${icon(ICONS.ponisti)}<span>${T.undo}</span></button>${screenshot ? html`<button type="button" class="pp-alat pp-tiho" data-slikaj title="${T.shotTitle}">${icon(S.slika ? ICONS.kvacica : ICONS.slikaj)}<span>${S.slika ? T.shotDone : T.shot}</span></button>` : ''}<button type="button" class="pp-ikona" data-gore title="${S.gore ? T.flipDown : T.flipUp}" aria-label="${S.gore ? T.flipDown : T.flipUp}">${icon(S.gore ? ICONS.dole : ICONS.gore)}</button><span class="pp-razmak"></span><button type="button" class="pp-btn pp-btn-ghost" data-odmrzni>${T.cancel}</button><button type="button" class="pp-btn pp-btn-primary" data-dalje${attrs({ disabled: !n, title: n ? null : T.nextOff })}>${T.next}${icon(ICONS.desno, 16)}</button></div></div>`;
}

/** Korak 2: slika sa oznakama levo, kratka pitanja desno. `picture`: automatska slika je uključena. */
export function renderReview(S, { T = SR, note = null, sendMode = false, picture = true } = {}) {
  const v = S.polja ?? {}, chosen = SEVERITIES.includes(v.ozbiljnost) ? v.ozbiljnost : null;
  return html`<div class="pp-zastor" data-pp-ui></div><section class="${'pp-kartica' + (picture ? ' pp-siroka' : '')}" data-pp-ui role="dialog" aria-modal="true" aria-labelledby="pp-naslov2"><header class="pp-zag"><div><h2 id="pp-naslov2">${sendMode ? T.reviewSend : T.reviewSave}</h2></div>${renderSteps(2, T)}</header><div class="pp-sadrzaj pp-kolone">${picture ? html`<div class="pp-slika" data-pp-slika>${renderShot(S.auto ?? 'pravi', T)}</div>` : ''}<div class="pp-forma">${textArea(T, 'opis', v, 3, T.phOpisMarks, T.opisMarks, T.optional)}${severityPills(T, chosen, 'pp-oz-p')}${kindPills(T, S.vrsta, 'pp-vr-p')}${S.vise ? extraFields(T, v) : ''}${moreLink(T, S.vise, 'data-vise')}${noteBox(T, note)}</div></div>${S.greska ? html`<p class="pp-greska" role="alert">${S.greska}</p>` : ''}<footer class="pp-dno"><button type="button" class="pp-btn pp-btn-ghost" data-nazad>${icon(ICONS.levo, 16)}${T.back}</button><button type="button" class="pp-btn pp-btn-primary" data-sacuvaj${attrs({ disabled: !!S.cuvam })}>${S.cuvam ? (sendMode ? T.sending : T.saving) : (sendMode ? T.sendBtn : T.save)}</button></footer></section>`;
}

/** Kraj: jasno „poslato“, „fajl je spreman“ ili „nije poslato“, i šta dalje. `r` je ishod čuvanja. */
export function renderDone(r = {}, T = SR) {
  // preuzimanje: stranica ne može da zna da li je korisnik potvrdio „Sačuvaj kao“, pa se ne tvrdi da je fajl sačuvan
  const bad = !!r.sendError, file = !r.sent && r.where === T.downloads;
  const title = bad ? T.doneFailed : r.sent ? T.doneSent : file ? T.doneFile : T.doneSaved, text = bad ? fmt(T.doneFailedText, { razlog: r.sendError }) : r.sent ? T.doneSentText : file ? T.doneFileText : fmt(T.doneSavedText, { gde: r.where });
  return html`<div class="pp-gotovo">${renderSteps(3, T)}<span class="${'pp-znak' + (bad ? ' pp-pazi' : '')}">${icon(bad ? ICONS.paznja : ICONS.kvacica, 30)}</span><h2 id="pp-naslov">${title}</h2><p role="status">${text}</p>${r.sent ? '' : html`<code>${r.name}</code>`}<div class="pp-dno"><button type="button" class="pp-btn" data-pp="jos" data-jos>${T.doneMore}</button><button type="button" class="pp-btn pp-btn-primary" data-pp="kraj" data-kraj>${T.doneBack}</button></div></div>`;
}

/** Pitanje pre brisanja oznaka i teksta. */
export function renderDiscard(T = SR) {
  return html`<div class="pp-zastor pp-iznad" data-pp-ui></div><section class="pp-kartica pp-uska pp-iznad" data-pp-ui role="alertdialog" aria-modal="true" aria-labelledby="pp-naslov3"><div class="pp-sadrzaj"><h2 id="pp-naslov3">${T.discardTitle}</h2><p>${T.discardText}</p></div><footer class="pp-dno"><button type="button" class="pp-btn pp-btn-ghost" data-odbaci>${T.discardYes}</button><button type="button" class="pp-btn pp-btn-primary" data-nastavi>${T.discardNo}</button></footer></section>`;
}

/** Krugovi, strelice i tekst (SVG), okviri elemenata, brojevi (klik otvara oblačić, prevlačenje pomera crtež) i prelaz mišem. */
export function renderMarks(S, { T = SR, width = 1440, height = 900, technical = false } = {}) {
  const st = S.stavke;
  const badge = (m, x, y) => html`<button type="button" class="${'pp-br pp-znacka' + (S.akt === m.n ? ' pp-akt' : '')}" data-znak="${m.n}" aria-label="${fmt(T.openMark, { n: m.n })}" style="${`left:${Math.max(13, x)}px;top:${Math.max(13, y)}px`}">${m.n}</button>`;
  const boxes = st.map(m => (m.tip === 'element' && m.okvir
    ? html`<div class="${'pp-okv' + (S.akt === m.n ? ' pp-akt' : '')}" style="${`left:${m.okvir.x - 3}px;top:${m.okvir.y - 3}px;width:${m.okvir.w + 6}px;height:${m.okvir.h + 6}px`}"></div>${badge(m, m.okvir.x - 3, m.okvir.y - 3)}`
    : badge(m, m.t?.[0] ?? 0, m.t?.[1] ?? 0)));
  const shapes = st.filter(m => m.tip !== 'element').concat(S.crtam && S.crtam.tip !== 'tekst' ? [S.crtam] : []).map(m => {
    if (m.tip === 'krug') { const at = raw(`cx="${(m.t[0] + m.t[2]) / 2}" cy="${(m.t[1] + m.t[3]) / 2}" rx="${Math.abs(m.t[2] - m.t[0]) / 2}" ry="${Math.abs(m.t[3] - m.t[1]) / 2}"`); return html`<ellipse class="pp-obris" ${at}/><ellipse class="pp-lin" ${at}/>`; }
    if (m.tip === 'strelica') { const [x1, y1, x2, y2] = m.t, a = Math.atan2(y2 - y1, x2 - x1), h = 16, p = v => v.toFixed(1), at = raw(`x1="${x1}" y1="${y1}" x2="${p(x2 - 8 * Math.cos(a))}" y2="${p(y2 - 8 * Math.sin(a))}"`); return html`<line class="pp-obris" ${at}/><path class="pp-glava" d="${`M${x2} ${y2} L${p(x2 - h * Math.cos(a - .45))} ${p(y2 - h * Math.sin(a - .45))} L${p(x2 - h * Math.cos(a + .45))} ${p(y2 - h * Math.sin(a + .45))}Z`}"/><line class="pp-lin" ${at}/>`; }
    return html`<text class="pp-tx" x="${m.t[0] + 20}" y="${m.t[1] + 5}">${m.beleska || T.textDefault}</text>`;
  });
  const o = S.hover && S.alat === 'oznaci' && st.length < MAX_MARKS ? S.hover : null;
  const hover = o?.okvir ? html`<div class="pp-hover" style="${`left:${o.okvir.x - 3}px;top:${o.okvir.y - 3}px;width:${o.okvir.w + 6}px;height:${o.okvir.h + 6}px`}"></div>${technical
    ? html`<div class="pp-hover-tag" style="${`left:${Math.max(4, Math.min(o.okvir.x, width - 332))}px;top:${o.okvir.y + o.okvir.h + 56 > height ? Math.max(4, o.okvir.y - 56) : o.okvir.y + o.okvir.h + 8}px`}">${o.vrsta}: ${words(o.tekst, 8, T) || '—'}<small>${markMeta(o, T) || T.noData} · ${T.hintPart}</small></div>` : ''}` : '';
  return html`<div class="pp-okvir"></div><svg class="pp-crtez">${shapes}</svg>${boxes}${hover}`;
}

// ===== Boje =====
/** Relativna svetlina boje (0 crno, 1 belo) iz #hex ili rgb(); null kad boja nije čitljiva ili je providna. */
export function luminance(color) {
  const c = String(color ?? '').trim();
  let rgb = null;
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c)?.[1];
  if (hex) rgb = (hex.length === 3 ? [...hex].map(x => x + x) : hex.match(/../g)).map(x => parseInt(x, 16));
  else { const m = /^rgba?\(([^)]+)\)$/i.exec(c); if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat); if (p.length >= 3 && !(p[3] < 0.5)) rgb = p.slice(0, 3); } }
  if (!rgb || rgb.some(Number.isNaN)) return null;
  const [r, g, b] = rgb.map(v => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Da li je stranica svetla: prva neprovidna pozadina od <body>, <html> i onoga što je na sredini ekrana. */
function pageIsLight(doc, win) {
  try {
    const middle = (doc.elementsFromPoint?.(win.innerWidth / 2, win.innerHeight / 2) ?? []).filter(e => !e.closest?.('.pp'));
    for (const el of [doc.body, doc.documentElement, ...middle]) { const l = luminance(win.getComputedStyle(el).backgroundColor); if (l != null) return l > 0.36; }
  } catch { /* bez stilova: svetla */ }
  return true;
}

// ===== Alat =====
const SOFT_CLOCK = { freeze: () => true, thaw: () => true };
const FAB_SPOTS = ['pp-dd', 'pp-dl', 'pp-gl', 'pp-gd'];
const CLICKABLE = 'button, a[href], input, select, textarea, summary, [role="button"], [role="tab"], [role="menuitem"]';
const BLOCKED = ['click', 'dblclick', 'contextmenu', 'pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'mousemove', 'touchstart', 'wheel', 'keyup'];

/**
 * Pravi alat za prijavu na ovoj stranici. Podešavanja (sva su opciona):
 *  project, version, getScreen, getAttachments, attachmentsLabel, attachmentsAtRoot, reportType, filePrefix, getFileDate,
 *  lang, texts, send, downloadWithSend, saveAs, backupKey, onSaved, hotkey, button, trigger, form, defaultSeverity, required,
 *  snapshot, autoScreenshot, screenshot, technical, getRoot, describeElement, clock, onFreeze, onThaw, pauseAnimations, pauseMedia, theme.
 * Opis svakog je u README.md. Vraća { open, close, freeze, thaw, toggle, isFrozen, isOpen, submit, state, destroy }.
 */
export function createProblemReporter(options = {}) {
  const doc = options.doc ?? globalThis.document, win = options.win ?? globalThis.window;
  if (!doc || !win) throw new Error('prijavi-problem: potreban je pregledač (document i window).');
  const reportType = options.reportType ?? 'prijava-problema';
  const cfg = {
    project: doc.title || '', version: null, getScreen: () => doc.title || '', getAttachments: null, attachmentsLabel: '', attachmentsAtRoot: false,
    filePrefix: reportType, getFileDate: null, lang: 'sr', send: null, downloadWithSend: false, saveAs: false, backupKey: null, onSaved: null,
    hotkey: 'F8', button: true, trigger: '[data-prijavi-problem]', form: 'prosta', required: [], snapshot: true, screenshot: false, technical: false,
    getRoot: null, describeElement: null, clock: null, onFreeze: null, onThaw: null, pauseAnimations: true, pauseMedia: true, theme: 'auto',
    ...options, reportType,
  };
  cfg.defaultSeverity = 'defaultSeverity' in options ? options.defaultSeverity : (cfg.form === 'puna' ? null : 'smeta');
  cfg.autoScreenshot = options.autoScreenshot ?? cfg.snapshot; // ko isključi stanje ekrana, ne dobija ni sliku
  const T = mergeTexts(cfg.lang, options.texts);
  const clock = cfg.clock ?? SOFT_CLOCK;
  // UI tajmeri alata idu mimo virtuelnog sata (inače bi stajali dok je ekran zamrznut)
  const uiTimeout = (fn, ms) => (clock.realTimeout ? clock.realTimeout(fn, ms) : win.setTimeout(fn, ms));
  const uiClear = id => (clock.realClear ? clock.realClear(id) : win.clearTimeout(id));
  const safe = (fn, ...a) => { try { return typeof fn === 'function' ? fn(...a) : undefined; } catch { return undefined; } };
  const screenName = () => clean(safe(cfg.getScreen) ?? '');
  const rootEl = () => safe(cfg.getRoot) ?? doc.body;
  // Tema: 'auto' gleda pozadinu stranice; 'svetla' i 'tamna' je zadaju; objekat menja boje ({ accent: '#0a7d5a', tema: 'svetla' })
  const isLight = () => { const t = isPlain(cfg.theme) ? cfg.theme.tema : cfg.theme; return t === 'svetla' || (t !== 'tamna' && pageIsLight(doc, win)); };
  const rootClass = extra => 'pp' + (isLight() ? ' pp-svetla' : '') + (extra ? ' ' + extra : '');
  const themed = el => {
    if (!isPlain(cfg.theme)) return el;
    for (const [k, v] of Object.entries(cfg.theme)) if (k !== 'tema') el.style.setProperty('--pp-' + k, String(v));
    for (const k of ['accent', 'mark']) { const l = luminance(cfg.theme[k]); if (l != null && !('on-' + k in cfg.theme)) el.style.setProperty('--pp-on-' + k, l > 0.36 ? '#17181b' : '#ffffff'); } // natpis na boji projekta ostaje čitljiv
    return el;
  };
  /** Šta ide uz prijavu i kome: za prozor i za pregled pre slanja. */
  const noteInfo = marks => ({
    stavke: [...(cfg.autoScreenshot ? [T.notePicture] : []), ...(marks ? [T.noteMarks] : []), ...(cfg.snapshot ? [T.noteSnapshot] : []), ...(screenName() ? [fmt(T.noteScreen, { ekran: screenName() })] : []), ...(cfg.version ? [T.noteVersion] : []), ...(cfg.attachmentsLabel ? [cfg.attachmentsLabel] : [])],
    kome: !cfg.send ? T.noteLocal : cfg.project ? fmt(T.noteSend, { projekat: cfg.project }) : T.noteSendPlain,
  });
  const picture = (marks, from = null) => (cfg.autoScreenshot ? screenImage({ doc, win, marks, color: clean(from && win.getComputedStyle?.(from)?.getPropertyValue('--pp-mark')) || undefined, setTimer: uiTimeout, clearTimer: uiClear }) : Promise.resolve(null));
  const missingText = missing => fmt(T.missing, { polja: missing.map(k => T[k]).join(', ') });
  const offs = [];
  const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); offs.push(() => target.removeEventListener?.(type, fn, opts)); };
  let destroyed = false;

  // --- Ekran stoji dok je otvoren prozor ili sloj za označavanje (brojač, da prelaz iz prozora u sloj ne odmrzne) ---
  let holds = 0;
  const hold = () => { if (holds > 0) { holds++; return true; } if (clock.freeze() === false) return false; holds = 1; safe(cfg.onFreeze); return true; };
  const release = () => { if (holds > 0 && --holds === 0) { clock.thaw(); safe(cfg.onThaw); } };

  // --- Čuvanje: fajl na ovaj računar; slanje samo kad domaćin zada `send` ---
  function download(name, text) {
    try {
      const BlobC = win.Blob ?? globalThis.Blob, URLC = win.URL ?? globalThis.URL;
      const a = doc.createElement('a'), url = URLC.createObjectURL(new BlobC([text], { type: 'application/json' }));
      a.href = url; a.download = name; doc.body.append(a); a.click(); a.remove();
      uiTimeout(() => { try { URLC.revokeObjectURL(url); } catch { /* već oslobođen */ } }, 2000);
      return { ok: true, name, where: T.downloads };
    } catch (error) { return { ok: false, reason: error?.message || T.unknownReason }; }
  }
  async function deliver({ polja = {}, vrstaPrijave = null, p1b = null, oznake = [] } = {}) {
    const missing = validateReport({ polja, oznake, required: cfg.required });
    if (missing.length) return { ok: false, reason: missingText(missing), missing };
    const name = reportFileName(cfg.filePrefix, safe(cfg.getFileDate));
    let handle = null;
    if (!cfg.send && cfg.saveAs && typeof win.showSaveFilePicker === 'function') {
      try { handle = await win.showSaveFilePicker({ suggestedName: name, types: [{ description: T.pickerDesc, accept: { 'application/json': ['.json'] } }] }); }
      catch (error) { if (error?.name === 'AbortError') return { ok: false, reason: T.cancelled }; handle = null; }
    }
    const ekran = screenName();
    let verzija = null, prilozi = null;
    try { verzija = typeof cfg.version === 'function' ? await cfg.version() : cfg.version; } catch { verzija = null; }
    if (typeof cfg.getAttachments === 'function') { try { prilozi = await cfg.getAttachments(); } catch (error) { prilozi = { greska: T.attachFailed + (error?.message ? ': ' + error.message : '') }; } }
    let report = buildReport({ vrsta: cfg.reportType, projekat: cfg.project, polja, ekran, verzija, prilozi, attachmentsAtRoot: cfg.attachmentsAtRoot, vrstaPrijave, p1b }), text;
    try { text = JSON.stringify(report, null, 1); }
    catch (error) { // prilog koji ne može u JSON (kružna veza) ne sme da obori prijavu
      report = buildReport({ vrsta: cfg.reportType, projekat: cfg.project, polja, ekran, verzija: typeof verzija === 'string' ? verzija : null, prilozi: { greska: T.attachFailed + ': ' + (error?.message || T.unknownReason) }, vrstaPrijave, p1b });
      try { text = JSON.stringify(report, null, 1); } catch (e2) { return { ok: false, reason: e2?.message || T.unknownReason }; }
    }
    if (cfg.backupKey) { try { win.localStorage.setItem(cfg.backupKey, text); } catch { /* rezerva je dodatak; velika prijava može da ne stane */ } }
    let result;
    if (typeof cfg.send === 'function') {
      let sent;
      try { sent = await cfg.send(report, { fileName: name, text }); } catch (error) { sent = { ok: false, reason: error?.message || T.unknownReason }; }
      if (sent?.ok !== false) { if (cfg.downloadWithSend) download(name, text); result = { ok: true, sent: true, name, where: sent?.where ?? T.sentWhere }; }
      else { const d = download(name, text); result = d.ok ? { ...d, sent: false, sendError: sent.reason || T.unknownReason } : { ok: false, reason: sent.reason || d.reason }; }
    } else if (handle) {
      try { const w = await handle.createWritable(); await w.write(text); await w.close(); result = { ok: true, name: handle.name, where: T.chosenFolder }; }
      catch (error) { result = { ok: false, reason: error?.message || T.unknownReason }; }
    } else result = download(name, text);
    if (result.ok) { result.report = report; safe(cfg.onSaved, report, result); }
    return result;
  }

  // --- Prvi prozor i završni ekran ---
  let dialog = null, draft = null; // draft: tekst iz prozora koji je zatvoren bez čuvanja (samo u memoriji stranice)
  const hasText = v => ['ocekivano', 'opis', 'koraci'].some(k => clean(v?.[k]));
  function closeDialog(keep = true) {
    if (!dialog) return;
    const d = dialog; dialog = null;
    if (keep && d.ppPolja) { const v = d.ppPolja(); draft = hasText(v) ? v : null; }
    try { d.close(); } catch { /* nije otvoren */ } d.remove(); release();
  }
  function openDialog(prefill = null) {
    if (dialog || L || destroyed) return false;
    if (!hold()) return false;
    const d = doc.createElement('dialog'); d.className = rootClass('pp-prozor'); themed(d); d.setAttribute('aria-labelledby', 'pp-naslov');
    const D = { vise: cfg.form === 'puna', vrsta: 'greska', busy: false, polja: { ozbiljnost: cfg.defaultSeverity ?? '', ...(draft ?? {}), ...(isPlain(prefill) ? prefill : {}) }, draft: !!draft && !prefill };
    const read = () => (D.polja = readFields(d, D.polja));
    d.ppPolja = read;
    const paint = () => { d.innerHTML = renderDialog({ T, projekat: cfg.project, vrednosti: D.polja, vise: D.vise, vrsta: D.vrsta, note: noteInfo(false), sendMode: !!cfg.send, canMark: true, draft: D.draft }); };
    const fail = text => { const p = d.querySelector('[data-pp-greska]'); if (p) { p.hidden = false; p.textContent = text; } };
    const send = async () => {
      if (D.busy) return;
      const polja = read(), missing = validateReport({ polja, required: cfg.required });
      if (missing.length) { if (!D.vise && missing.some(k => k === 'ocekivano' || k === 'koraci')) { D.vise = true; paint(); } fail(missingText(missing)); d.querySelector(`[data-pp-polje="${missing[0]}"]`)?.focus(); return; }
      D.busy = true;
      const btn = d.querySelector('[data-pp="sacuvaj"]'); btn.disabled = true; btn.textContent = cfg.send ? T.sending : T.saving;
      const p1b = cfg.snapshot || cfg.autoScreenshot ? { verzija: 1, prozor: { w: win.innerWidth, h: win.innerHeight }, oznake: [], snimak: { ...(cfg.snapshot ? domSnapshot(rootEl(), doc) : { html: '', stilovi: [], canvas: [] }), slika: null, slikaOznake: await picture([]) } } : null;
      if (dialog !== d) return; // zatvoreno dok se slika pravila: odustao je
      const r = await deliver({ polja, vrstaPrijave: D.vrsta, p1b });
      D.busy = false;
      if (dialog !== d) { if (r.ok) draft = null; return; }
      if (r.ok) { draft = null; d.ppPolja = null; d.innerHTML = String(renderDone(r, T)); d.querySelector('[data-pp="kraj"]')?.focus(); return; }
      btn.disabled = false; btn.textContent = cfg.send ? T.sendBtn : T.save;
      fail(savedMessage(r, { T, onlyText: true }));
    };
    d.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && e.target.matches?.('textarea') && (e.ctrlKey || e.metaKey || (cfg.technical && !D.vise))) { e.preventDefault(); void send(); } });
    d.addEventListener('cancel', e => { e.preventDefault(); closeDialog(); });
    d.addEventListener('submit', e => e.preventDefault());
    d.addEventListener('change', e => {
      if (e.target.matches?.('[data-pp-vrsta]')) D.vrsta = e.target.value;
      if (e.target.matches?.('[data-pp-oz]')) { const s = d.querySelector('[data-pp-oz-opis]'); if (s) s.textContent = T.severities[e.target.value]?.[1] ?? ''; }
    });
    d.addEventListener('click', e => {
      const act = e.target.closest?.('[data-pp]')?.dataset.pp;
      if (act === 'odustani') closeDialog();
      else if (act === 'sacuvaj') void send();
      else if (act === 'vise') { read(); D.vise = !D.vise; paint(); d.querySelector('[data-pp="vise"]')?.focus(); }
      else if (act === 'oznaci') { const polja = read(), vrsta = D.vrsta, vise = D.vise; hold(); closeDialog(false); const ok = freeze(); release(); if (ok) { draft = null; Object.assign(S, { polja, vrsta, vise }); draw(); } }
      else if (act === 'kraj') closeDialog(false);
      else if (act === 'jos') { closeDialog(false); openDialog(); }
    });
    doc.body.append(d); dialog = d;
    paint();
    try { d.showModal(); } catch { d.setAttribute('open', ''); }
    // na telefonu se fokus ne stavlja u polje: tastatura bi prekrila dugme „Pokažite na ekranu“
    (win.innerWidth > PHONE || D.draft ? d.querySelector('[data-pp-polje="opis"]') : d.querySelector('[data-pp="oznaci"]'))?.focus();
    return true;
  }

  // --- Sloj za označavanje: korak 1 (oznake), korak 2 (pregled i kratka pitanja), korak 3 (gotovo) ---
  let L = null, paused = [], toastTimer = null;
  const fresh = () => ({ alat: 'oznaci', stavke: [], akt: null, korak: 1, nivo: 0, hover: null, crtam: null, pomeram: null, odbaci: false, toast: '', greska: '', slika: null, auto: null, velika: false, vise: cfg.form === 'puna', ishod: null, polja: { ozbiljnost: cfg.defaultSeverity ?? '' }, cuvam: false });
  const S = { ...fresh(), gore: false, vrsta: 'greska' };
  const under = (x, y) => doc.elementsFromPoint(x, y).find(e => !L?.contains(e) && e !== doc.documentElement && e !== doc.body && !e.closest?.('.pp'));
  const up = (el, n) => { const stop = rootEl(); let e = el; for (let i = 0; i < n && e?.parentElement && e.parentElement !== doc.body && e.parentElement !== stop; i++) e = e.parentElement; return e; };
  const describe = el => ({ ...describeTarget(el, { screen: screenName(), T, describeElement: cfg.describeElement }), el });
  const unsaved = () => S.korak !== 3 && (S.stavke.length > 0 || hasText(S.polja));

  // posle ponovnog crtanja fokus ostaje na istoj kontroli
  const kebab = k => 'data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase());
  const focusKey = el => { const entry = el && L?.contains(el) ? Object.entries(el.dataset ?? {})[0] : null; return entry ? `[${kebab(entry[0])}="${entry[1]}"]` + (el.type === 'radio' ? `[value="${el.value}"]` : '') : null; };
  const draw = () => {
    if (!L) return;
    const active = doc.activeElement, key = focusKey(active), sel = active?.selectionStart, size = { T, width: win.innerWidth, height: win.innerHeight, technical: cfg.technical };
    const body = S.korak === 3 ? html`<div class="pp-zastor" data-pp-ui></div><section class="pp-kartica pp-uska" data-pp-ui role="dialog" aria-modal="true" aria-labelledby="pp-naslov">${renderDone(S.ishod ?? {}, T)}</section>`
      : S.korak === 2 ? renderReview(S, { T, note: noteInfo(true), sendMode: !!cfg.send, picture: !!cfg.autoScreenshot })
      : html`${renderMarks(S, size)}${renderToolbar(S, { T, screenshot: cfg.screenshot })}${renderBubble(S, size)}`;
    L.innerHTML = String(html`${body}${S.toast ? html`<div class="${'pp-toast' + (S.gore ? ' pp-gore' : '')}" role="status">${S.toast}</div>` : ''}${S.velika && S.auto ? html`<button type="button" class="pp-velika" data-pp-ui data-smanji title="${T.autoClose}" aria-label="${T.autoClose}"><img src="${S.auto}" alt=""></button>` : ''}${S.odbaci ? renderDiscard(T) : ''}`);
    L.classList.toggle('pp-crta', S.korak === 1 && !S.odbaci);
    if (key) { const i = L.querySelector(key); if (i) { i.focus(); try { i.setSelectionRange(sel, sel); } catch { /* polje bez izbora */ } } }
  };
  const focusIn = selector => L?.querySelector(selector)?.focus();
  // Slika sa oznakama: pravi se kad se otvori korak 2; ista slika koju korisnik vidi ide u prijavu.
  let shotKey = null, shotJob = null;
  function autoShot() {
    if (!cfg.autoScreenshot || !L) return Promise.resolve(null);
    const key = JSON.stringify([win.innerWidth, win.innerHeight, S.stavke.map(m => [m.n, m.tip, m.t ?? m.okvir, m.beleska])]);
    if (key === shotKey) return shotJob;
    const layer = L, show = auto => { S.auto = auto; const box = L?.querySelector('[data-pp-slika]'); if (box) box.innerHTML = String(renderShot(S.auto, T)); };
    shotKey = key; show('pravi');
    const job = picture(S.stavke.map(m => ({ ...m })), layer).then(url => { if (shotJob === job && L === layer) show(url ?? false); return url; });
    shotJob = job;
    return job;
  }
  const forgetShot = () => { shotKey = null; shotJob = null; };
  const toast = (text, ms = 5000) => { S.toast = text; draw(); uiClear(toastTimer); toastTimer = uiTimeout(() => { S.toast = ''; draw(); }, ms); };
  const openMark = n => { S.akt = n; S.hover = null; draw(); focusIn(`[data-bel="${n}"]`); };
  const add = m => { if (S.stavke.length >= MAX_MARKS) return; m.n = S.stavke.length + 1; m.beleska = m.beleska ?? ''; S.stavke.push(m); openMark(m.n); };
  const removeMark = n => { S.stavke = S.stavke.filter(m => m.n !== n); S.stavke.forEach((m, i) => { m.n = i + 1; }); S.akt = null; };
  const goTo = korak => { Object.assign(S, { korak, akt: null, hover: null, crtam: null, greska: '', velika: false, toast: '' }); draw(); if (korak === 2) { void autoShot(); focusIn(win.innerWidth > PHONE ? '[data-pp-polje="opis"]' : '[data-sacuvaj]'); } else focusIn('[data-alat].pp-on'); };

  function freeze() {
    if (L || dialog || destroyed || !hold()) return false;
    Object.assign(S, fresh()); forgetShot();
    const layer = doc.createElement('div'); layer.className = rootClass('pp-sloj'); themed(layer);
    if (cfg.pauseAnimations) { paused = (doc.getAnimations?.() ?? []).filter(a => a.playState === 'running'); for (const a of paused) a.pause(); doc.documentElement.classList.add('pp-stoj'); }
    if (cfg.pauseMedia) for (const v of doc.querySelectorAll('video, audio')) if (!v.paused) { v.pause(); v.dataset.ppSvirao = '1'; }
    doc.documentElement.classList.add('pp-zamrznuto');
    L = layer; L.setAttribute('role', 'application'); L.setAttribute('aria-label', T.frozenAria);
    // u otvorenom modalu domaćina sloj ide u sam prozor (ostatak strane je tada neaktivan)
    const modal = [...doc.querySelectorAll('dialog[open]')].filter(d => { try { return d.matches(':modal'); } catch { return false; } }).at(-1);
    (modal ?? doc.body).append(L);
    for (const type of Object.keys(layerEvent)) L.addEventListener(type, layerEvent[type]);
    draw();
    return true;
  }
  /** Zatvara označavanje. Kad ima nesačuvanih oznaka ili teksta, prvo pita; drugi poziv ili `force` odbacuje. */
  function thaw(force = false) {
    if (!L) return false;
    if (unsaved() && !S.odbaci && !force) { S.odbaci = true; draw(); focusIn('[data-nastavi]'); return false; }
    uiClear(toastTimer);
    L.remove(); L = null;
    doc.documentElement.classList.remove('pp-zamrznuto', 'pp-stoj');
    for (const a of paused) { try { a.play(); } catch { /* animacija je uklonjena */ } }
    paused = [];
    if (cfg.pauseMedia) for (const v of doc.querySelectorAll('[data-pp-svirao]')) { delete v.dataset.ppSvirao; v.play?.()?.catch?.(() => {}); }
    release();
    return true;
  }
  const keepGoing = () => { S.odbaci = false; draw(); return false; };
  const toggle = () => (!L ? freeze() : S.odbaci ? keepGoing() : thaw());

  async function snap() {
    const layer = L;
    try {
      const stream = await win.navigator.mediaDevices.getDisplayMedia({ video: true, preferCurrentTab: true });
      const v = doc.createElement('video'); v.muted = true; v.srcObject = stream;
      layer.classList.add('pp-slikam'); // traka i oblačić se sklanjaju da ne uđu u sliku
      await v.play(); await new Promise(ok => uiTimeout(ok, 250));
      const c = doc.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
      stream.getTracks().forEach(t => t.stop());
      S.slika = c.toDataURL('image/webp', 0.85); toast(T.shotAdded);
    } catch { toast(T.shotDenied); } finally { layer?.classList.remove('pp-slikam'); }
  }
  // Oznake, slika i tekst se brišu TEK kad čuvanje potvrdi fajl; inače ostaju i poruka kaže zašto.
  async function saveMarks() {
    if (S.cuvam || !L) return;
    const form = L.querySelector('.pp-forma'); if (form) S.polja = readFields(form, S.polja);
    const polja = { ...S.polja };
    const missing = validateReport({ polja, oznake: S.stavke, required: cfg.required });
    if (missing.length) { if (missing.some(k => k === 'ocekivano' || k === 'koraci')) S.vise = true; S.greska = missingText(missing); draw(); focusIn(`[data-pp-polje="${missing[0]}"]`); return; }
    const snimak = cfg.snapshot ? domSnapshot(rootEl(), doc) : { html: '', stilovi: [], canvas: [] };
    const p1b = { verzija: 1, prozor: { w: win.innerWidth, h: win.innerHeight }, oznake: S.stavke.map(m => markRecord(m, S.vrsta)), snimak: { ...snimak, slika: S.slika ?? null } };
    S.cuvam = true; S.greska = ''; draw();
    const layer = L;
    p1b.snimak.slikaOznake = await autoShot();
    if (L !== layer) return; // zatvoreno dok se slika pravila: odustao je
    let r;
    try { r = await deliver({ polja, vrstaPrijave: S.vrsta, p1b, oznake: S.stavke }); } catch (e) { r = { ok: false, reason: e?.message || T.unknownReason }; }
    if (L !== layer) return;
    if (r?.ok) { Object.assign(S, fresh(), { korak: 3, ishod: r, vrsta: 'greska' }); forgetShot(); draw(); focusIn('[data-kraj]'); }
    else { S.cuvam = false; S.greska = savedMessage(r, { T }); draw(); }
  }

  const layerEvent = {
    pointermove(e) {
      e.stopPropagation();
      if (S.korak !== 1 || S.odbaci) return;
      if (S.pomeram) {
        const p = S.pomeram, dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.t || (!p.krenuo && Math.hypot(dx, dy) < 5)) return;
        p.krenuo = true; S.akt = null; const m = S.stavke.find(x => x.n === p.n); m.t = p.t.map((v, i) => v + (i % 2 ? dy : dx)); draw(); return;
      }
      if (S.crtam) { if (S.crtam.tip !== 'tekst') { S.crtam.t[2] = e.clientX; S.crtam.t[3] = e.clientY; if (S.crtam.klik && Math.hypot(S.crtam.t[2] - S.crtam.t[0], S.crtam.t[3] - S.crtam.t[1]) > 12) S.hover = null; draw(); } return; }
      if (e.target.closest('[data-pp-ui], [data-znak]')) { if (S.hover) { S.hover = null; draw(); } return; }
      if (S.alat !== 'oznaci' || S.akt || e.pointerType === 'touch') return;
      const t = under(e.clientX, e.clientY); if (!t) return;
      const el = up(t, S.nivo); if (S.hover?.el === el) return;
      S.hover = describe(el); draw();
    },
    pointerdown(e) {
      e.stopPropagation();
      if (S.korak !== 1 || S.odbaci || e.button > 0) return;
      const capture = () => { try { L.setPointerCapture?.(e.pointerId); } catch { /* pokazivač bez hvatanja */ } };
      const znak = e.target.closest('[data-znak]');
      if (znak) { const m = S.stavke.find(x => x.n === +znak.dataset.znak); S.pomeram = { n: m.n, x: e.clientX, y: e.clientY, t: m.t ? [...m.t] : null }; e.preventDefault(); capture(); return; }
      if (e.target.closest('[data-pp-ui]')) return;
      const zatvara = S.akt != null; S.akt = null; // klik pored otvorenog oblačića ga samo zatvara; prevlačenje i tada crta
      if (S.stavke.length >= MAX_MARKS) { draw(); return; }
      e.preventDefault();
      const at = [e.clientX, e.clientY, e.clientX, e.clientY];
      if (S.alat === 'oznaci') { const t = under(e.clientX, e.clientY), o = t ? describe(up(t, S.nivo)) : null; if (o) delete o.el; S.crtam = { tip: 'krug', t: at, klik: o ?? false, zatvara }; }
      else if (S.alat === 'tekst') S.crtam = { tip: 'tekst', t: at.slice(0, 2), zatvara }; // dodaje se na puštanje tastera, da fokus ostane u belešci
      else S.crtam = { tip: S.alat, t: at, zatvara };
      capture();
      if (zatvara) draw();
    },
    pointerup(e) {
      e.stopPropagation();
      if (S.pomeram) { const p = S.pomeram; S.pomeram = null; openMark(p.n); return; }
      if (!S.crtam) return;
      const { klik, zatvara, ...c } = S.crtam; S.crtam = null;
      const vuko = c.tip !== 'tekst' && Math.hypot(c.t[2] - c.t[0], c.t[3] - c.t[1]) > 12;
      if (vuko) { add(c); return; } // i alat „Označi“ prevlačenjem crta krug
      if (zatvara) { draw(); return; }
      if (c.tip === 'tekst') add(c);
      else if (klik) { S.nivo = 0; S.hover = null; add({ tip: 'element', ...klik }); }
      else draw(); // krug ili strelica bez prevlačenja: uputstvo u traci i dalje kaže šta treba
    },
    pointercancel() { S.crtam = null; S.pomeram = null; draw(); },
    // Dok nema oznaka, točkić pomera stranicu ispod sloja; sa oznakama stoji, jer bi oznake ostale na pogrešnom mestu.
    wheel(e) {
      e.stopPropagation();
      if (e.target.closest?.('[data-pp-ui]') && S.korak !== 1) return;
      e.preventDefault();
      if (S.korak !== 1 || S.odbaci || S.crtam) return;
      const canMove = el => (e.deltaY && el.scrollHeight > el.clientHeight + 1 && (e.deltaY > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0));
      let t = under(e.clientX, e.clientY);
      while (t && t !== doc.body && !(canMove(t) && /auto|scroll/.test(win.getComputedStyle(t).overflowY))) t = t.parentElement;
      if (!t || t === doc.body) t = doc.scrollingElement;
      if (!t || !canMove(t)) return;
      if (S.stavke.length) { if (S.toast !== T.scrollLocked) toast(T.scrollLocked); return; }
      t.scrollBy({ top: e.deltaY, behavior: 'instant' }); S.hover = null; draw();
    },
    click(e) {
      e.stopPropagation();
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset, form = L.querySelector('.pp-forma');
      if (form) S.polja = readFields(form, S.polja);
      if (d.alat) { S.alat = d.alat; S.hover = null; S.akt = null; }
      else if ('gotovo' in d) { S.akt = null; draw(); focusIn('[data-dalje]'); return; }
      else if ('ponisti' in d) removeMark(S.stavke.length);
      else if (d.brisi) removeMark(+d.brisi);
      else if (d.znak) { if (e.detail === 0) openMark(+d.znak); return; } // tastatura; miš ide kroz pointerup
      else if ('gore' in d) S.gore = !S.gore;
      else if ('odmrzni' in d) { thaw(); return; }
      else if ('odbaci' in d || 'kraj' in d) { thaw(true); return; }
      else if ('jos' in d) { thaw(true); openDialog(); return; }
      else if ('nastavi' in d) { keepGoing(); return; }
      else if ('dalje' in d) { goTo(2); return; }
      else if ('nazad' in d) { goTo(1); return; }
      else if ('vise' in d) S.vise = !S.vise;
      else if ('sacuvaj' in d) { void saveMarks(); return; }
      else if (d.vr) { const m = S.stavke.find(x => x.n === +d.vr), next = KINDS[(KINDS.indexOf(m.vrstaP ?? S.vrsta) + 1) % KINDS.length]; m.vrstaP = next === S.vrsta ? null : next; }
      else if ('slikaj' in d) { void snap(); return; }
      else if ('uvecaj' in d) S.velika = true;
      else if ('smanji' in d) S.velika = false;
      else return;
      draw();
    },
    input(e) {
      e.stopPropagation();
      const form = e.target.closest('.pp-forma'); if (form) { S.polja = readFields(form, S.polja); return; }
      const m = S.stavke.find(x => x.n === +e.target.dataset.bel); if (!m) return;
      m.beleska = e.target.value; if (m.tip === 'tekst') { const t = L.querySelectorAll('.pp-tx')[S.stavke.filter(x => x.tip === 'tekst').indexOf(m)]; if (t) t.textContent = m.beleska || T.textDefault; }
    },
    change(e) {
      e.stopPropagation();
      if (e.target.matches('[data-pp-vrsta]')) { S.vrsta = e.target.value; S.stavke.forEach(m => { if (m.vrstaP === S.vrsta) m.vrstaP = null; }); return; }
      const form = e.target.closest('.pp-forma');
      if (form) { S.polja = readFields(form, S.polja); const s = form.querySelector('[data-pp-oz-opis]'); if (s) s.textContent = T.severities[S.polja.ozbiljnost]?.[1] ?? ''; }
    },
  };

  // Tab kruži samo kroz kontrole alata (u prozoru preko ekrana samo kroz taj prozor), jer stranica ispod stoji
  function moveFocus(back) {
    const scope = (S.velika && L.querySelector('.pp-velika')?.parentNode) || L.querySelector('[role="alertdialog"]') || L.querySelector('.pp-kartica') || L;
    const all = [...scope.querySelectorAll('button, textarea, summary, input')].filter(x => !x.disabled && x.getClientRects().length && (x.type !== 'radio' || x.checked || !scope.querySelector(`input[name="${x.name}"]:checked`)));
    if (!all.length) return;
    const i = all.indexOf(doc.activeElement);
    all[i < 0 ? (back ? all.length - 1 : 0) : (i + (back ? -1 : 1) + all.length) % all.length].focus();
  }
  function escape(e) {
    if (S.velika) S.velika = false;
    else if (S.odbaci) S.odbaci = false;
    else if (S.korak === 3) { thaw(true); return; }
    else if (S.crtam || S.pomeram) Object.assign(S, { crtam: null, pomeram: null });
    else if (S.akt) S.akt = null;
    else if (S.korak === 2) { const form = L.querySelector('.pp-forma'); if (form) S.polja = readFields(form, S.polja); goTo(1); return; }
    else if (S.alat !== 'oznaci' || S.nivo) Object.assign(S, { alat: 'oznaci', nivo: 0, hover: null });
    else { thaw(); return; }
    draw();
  }

  // Dok je zamrznuto, stranica ne dobija ništa: svaki događaj van sloja staje u capture fazi na prozoru, pre slušalaca domaćina.
  // Izuzetak: klik na link za preuzimanje prijave (a[download]) mora da prođe, inače fajl nikad ne nastane.
  for (const type of BLOCKED) listen(win, type, e => { if (!L || L.contains(e.target) || e.target?.matches?.('a[download]')) return; e.stopPropagation(); e.preventDefault(); }, { capture: true, passive: false });
  listen(win, 'keydown', e => {
    if (cfg.hotkey && e.key === cfg.hotkey) { if (e.repeat) return; e.preventDefault(); e.stopPropagation(); if (L) toggle(); else if (dialog) closeDialog(); else openDialog(); return; }
    if (!L) return;
    e.stopPropagation();
    if (e.key === 'Tab') { e.preventDefault(); moveFocus(e.shiftKey); return; }
    if (e.key === 'Escape') { e.preventDefault(); escape(e); return; }
    const own = L.contains(e.target), inField = own && e.target.matches?.('input, textarea, select');
    if (inField) {
      if (e.key === 'Enter' && e.target.dataset.bel && !e.shiftKey) { e.preventDefault(); S.akt = null; draw(); focusIn('[data-dalje]'); }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && S.korak === 2) { e.preventDefault(); void saveMarks(); }
      return;
    }
    if (own && (e.key === 'Enter' || e.key === ' ') && e.target.matches?.('button, summary')) return;
    e.preventDefault();
    if (S.korak !== 1 || S.odbaci) return;
    const k = String(e.key).toLowerCase();
    if (k === 'arrowup' || k === 'arrowdown') { S.nivo = Math.max(0, S.nivo + (k === 'arrowup' ? 1 : -1)); S.hover = null; draw(); return; }
    if (((e.ctrlKey || e.metaKey) && k === 'z') || k === 'delete') { if (S.stavke.length) { removeMark(S.stavke.length); draw(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tool = TOOLS.find(t => t[1].toLowerCase() === k)?.[0];
    if (tool) { S.alat = tool; S.hover = null; draw(); return; }
    if (S.stavke.some(m => String(m.n) === k)) openMark(+k);
  }, { capture: true });

  // --- Dugme: svaki element sa `trigger` selektorom otvara prozor; gde vidljivog nema, plutajuće dugme ide u slobodan ugao ---
  const triggerSel = '[data-pp-buba]' + (cfg.trigger ? ', ' + cfg.trigger : '');
  listen(doc, 'click', e => { if (L || dialog) return; if (!e.target.closest?.(triggerSel)) return; e.preventDefault(); e.stopPropagation(); openDialog(); }, true);

  let fab = null, observer = null;
  if (cfg.button && typeof win.MutationObserver === 'function') {
    const isVisible = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest('[hidden], [inert]'); };
    const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const iconOnly = cfg.button === 'ikonica';
    fab = doc.createElement('button');
    fab.type = 'button'; fab.className = rootClass('pp-buba' + (iconOnly ? ' pp-mala' : '')); themed(fab); fab.dataset.ppBuba = '';
    fab.title = cfg.hotkey ? fmt(T.buttonTitle, { taster: cfg.hotkey }) : T.button; fab.setAttribute('aria-label', T.button);
    fab.innerHTML = iconOnly ? BUG_ICON : String(html`${REPORT_ICON}<span>${T.button}</span>`);
    let queued = false;
    const sync = () => {
      queued = false;
      if (destroyed) return;
      const modal = [...doc.querySelectorAll('dialog[open]')].filter(d => !d.classList.contains('pp')).filter(d => { try { return d.matches(':modal'); } catch { return false; } }).at(-1);
      const host = modal ?? doc.body;
      const own = cfg.trigger ? [...host.querySelectorAll(cfg.trigger)].filter(b => b !== fab) : [];
      if (own.some(isVisible)) { fab.remove(); return; }
      if (fab.parentNode !== host) host.append(fab);
      fab.classList.toggle('pp-u-prozoru', host !== doc.body);
      fab.classList.toggle('pp-svetla', isLight());
      // dugme nikad ne prekriva dugme domaćina: redom se probaju četiri ugla, uzima se prvi slobodan; ako nijedan nije, smanji se na ikonicu
      const place = () => FAB_SPOTS.some(spot => {
        for (const s of FAB_SPOTS) fab.classList.toggle(s, s === spot);
        const r = fab.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return true;
        return ![...host.querySelectorAll(CLICKABLE)].some(el => el !== fab && !el.closest('.pp') && isVisible(el) && overlaps(r, el.getBoundingClientRect()));
      });
      if (!iconOnly) { fab.classList.remove('pp-mala'); if (!place()) { fab.classList.add('pp-mala'); place(); } } else place();
    };
    const queue = () => { if (!queued) { queued = true; (win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : f => win.setTimeout(f, 16))(sync); } };
    const inOwn = node => !!(node?.nodeType === 1 ? node : node?.parentElement)?.closest?.('.pp');
    observer = new win.MutationObserver(records => { if (records.every(r => inOwn(r.target) || (r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].every(n => n.nodeType === 1 && n.classList?.contains('pp'))))) return; queue(); });
    observer.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'hidden', 'class', 'style'] });
    listen(win, 'resize', queue);
    sync();
  }

  /** Skida alat sa stranice: slušaoce, bubu, prozor i sloj; ako je zamrznuto, odmrzava. */
  function destroy() {
    if (destroyed) return;
    closeDialog(); thaw(true);
    destroyed = true;
    observer?.disconnect(); fab?.remove();
    for (const off of offs.splice(0)) off();
  }

  return {
    open: prefill => openDialog(prefill), close: closeDialog, isOpen: () => !!dialog,
    freeze, thaw, toggle, isFrozen: () => !!L, state: () => S,
    /** Čuva prijavu bez prozora: polja {ocekivano, opis, koraci, ozbiljnost} i, po želji, vrstaPrijave. Vraća {ok, name, where} ili {ok:false, reason}. */
    submit: (polja, { vrstaPrijave = 'greska' } = {}) => deliver({ polja, vrstaPrijave }),
    destroy, texts: T,
  };
}
