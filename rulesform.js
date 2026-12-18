// Formular für die Hausregeln – im lokalen Startbildschirm und in der Online-Lobby.
// Jede Regel ist eine Karte; die Karten liegen nebeneinander und lassen sich durchwischen
// (Finger, Maus ziehen, Mausrad oder Pfeile). Antippen schaltet eine Regel an/aus,
// bei Einstellungen (Startgeld, Zeitlimit …) wählt man einen Wert per Knopf.
import { DEFAULT_RULES, RULE_TOGGLES, START_MONEY_OPTIONS, TIME_LIMIT_OPTIONS, TURN_TIME_OPTIONS, AI_STYLE_OPTIONS, QUICK_DEAL_OPTIONS, rulesSummary } from './data.js';

const KEY = 'stadtbaron-rules';

export function loadRules() {
  try { return { ...DEFAULT_RULES, ...(JSON.parse(localStorage.getItem(KEY) || '{}')) }; } catch (e) { return { ...DEFAULT_RULES }; }
}
export function storeRules(r) { localStorage.setItem(KEY, JSON.stringify(r)); }

// Einstellungen mit mehreren Werten
const SETTINGS = [
  { key: 'startMoney', icon: '💶', title: 'Startgeld', desc: 'So viel Geld bekommt jeder zu Beginn.',
    opts: START_MONEY_OPTIONS.map((v) => [v, `${v} €`]) },
  { key: 'timeLimit', icon: '⏱', title: 'Zeitlimit', desc: 'Nach Ablauf gewinnt, wer das größte Vermögen hat (Bargeld + Grundstücke + Gebäude).',
    opts: TIME_LIMIT_OPTIONS.map((v) => [v, v ? `${v} Min.` : 'ohne']) },
  { key: 'turnTime', icon: '⏳', title: 'Zugzeit', desc: 'Ist sie um, spielt der Computer den Zug zu Ende. Antworten auf Handel und Gebote haben dieselbe Frist.',
    opts: TURN_TIME_OPTIONS.map((v) => [v, v ? `${v} s` : 'unbegrenzt']) },
  { key: 'aiStyle', icon: '🤖', title: 'Computer-Spielstil', desc: 'Vorsichtig: große Reserve, handelt selten. Aggressiv: kauft, baut und bietet viel, schlägt oft Tauschgeschäfte vor.',
    opts: AI_STYLE_OPTIONS.map(([v, l]) => [v, l]) },
  { key: 'quickDealPct', icon: '⚡', title: 'Schnellstart: Verteilen', desc: 'Wie viel Prozent der Grundstücke beim Schnellstart zu Beginn verteilt werden. Der Rest wird normal gekauft.',
    opts: QUICK_DEAL_OPTIONS.map((v) => [v, `${v} %`]), def: 100 },
];

// „⚡ Schnellstart“ → ['⚡', 'Schnellstart']
function splitLabel(label) {
  const i = label.indexOf(' ');
  return i > 0 ? [label.slice(0, i), label.slice(i + 1)] : ['', label];
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const summaryText = (r) => { const s = rulesSummary(r); return s.length ? s.join(' · ') : 'keine – klassische Regeln'; };

// editable = false: nur anzeigen (Mitspieler in der Lobby)
export function rulesFormHTML(r, editable = true, open = false) {
  const dis = editable ? '' : 'disabled';
  const toggles = RULE_TOGGLES.map((t) => {
    const [icon, title] = splitLabel(t.label);
    const on = !!r[t.key];
    return `<button type="button" class="hr-card toggle${on ? ' on' : ''}" data-toggle="${t.key}" aria-pressed="${on}" ${dis}>
      <span class="hr-ic">${icon}</span><b>${esc(title)}</b><small>${esc(t.desc)}</small>
      <span class="hr-state">${on ? '✔ An' : 'Aus'}</span></button>`;
  }).join('');
  const settings = SETTINGS.map((s) => {
    const cur = r[s.key] ?? s.def;
    return `<div class="hr-card setting" data-setting="${s.key}">
      <span class="hr-ic">${s.icon}</span><b>${esc(s.title)}</b><small>${esc(s.desc)}</small>
      <span class="hr-chips">${s.opts.map(([v, l]) => `<button type="button" class="hr-chip${cur === v ? ' on' : ''}" data-set="${s.key}" data-val="${esc(v)}" ${dis}>${esc(l)}</button>`).join('')}</span></div>`;
  }).join('');
  return `<details class="house-rules" ${open ? 'open' : ''}>
    <summary>📜 Hausregeln <small>${esc(summaryText(r))}</small></summary>
    <div class="hr-body">
      <div class="hr-nav"><span class="hr-hint">${editable ? 'Wischen zum Blättern · Karte antippen schaltet an/aus' : 'Der Gastgeber legt die Hausregeln fest'}</span>
        <button type="button" class="hr-arrow" data-dir="-1" aria-label="Zurück">‹</button><button type="button" class="hr-arrow" data-dir="1" aria-label="Weiter">›</button></div>
      <div class="hr-cards">${toggles}${settings}</div>
    </div>
  </details>`;
}

let lastScroll = 0; // Wischposition merken (die Lobby wird oft neu gezeichnet)

export function bindRulesForm(root, r, onChange) {
  const box = root.querySelector('.house-rules');
  if (!box) return;
  const track = box.querySelector('.hr-cards');
  bindSwipe(box, track);
  const changed = () => {
    storeRules(r);
    box.querySelector('summary small').textContent = summaryText(r);
    if (onChange) onChange(r);
  };
  const setToggle = (key, on) => {
    r[key] = on;
    const el = box.querySelector(`[data-toggle="${key}"]`);
    if (!el) return;
    el.classList.toggle('on', on);
    el.setAttribute('aria-pressed', on);
    el.querySelector('.hr-state').textContent = on ? '✔ An' : 'Aus';
  };
  box.querySelectorAll('[data-toggle]').forEach((el) => {
    el.onclick = () => {
      if (track.dataset.dragged === '1') return; // war ein Wischen, kein Antippen
      const k = el.dataset.toggle;
      setToggle(k, !r[k]);
      // Sich ausschließende Regeln (z. B. „Keine Versteigerungen“ und „Immer versteigern“)
      const t = RULE_TOGGLES.find((x) => x.key === k);
      if (t && t.off && r[k]) setToggle(t.off, false);
      changed();
    };
  });
  box.querySelectorAll('[data-set]').forEach((el) => {
    el.onclick = () => {
      if (track.dataset.dragged === '1') return;
      const k = el.dataset.set;
      const v = el.dataset.val;
      r[k] = isNaN(+v) ? v : +v;
      box.querySelectorAll(`[data-set="${k}"]`).forEach((c) => c.classList.toggle('on', c === el));
      changed();
    };
  });
}

// Wischen mit Maus/Finger, Mausrad und Pfeile; Lesezeichen für die Position
function bindSwipe(box, track) {
  if (!track) return;
  requestAnimationFrame(() => { track.scrollLeft = lastScroll; });
  track.addEventListener('scroll', () => { lastScroll = track.scrollLeft; }, { passive: true });
  const step = () => (track.querySelector('.hr-card')?.offsetWidth || 220) + 12;
  box.querySelectorAll('.hr-arrow').forEach((b) => {
    b.onclick = () => track.scrollBy({ left: +b.dataset.dir * step() * 2, behavior: 'smooth' });
  });
  // Mausrad (senkrecht) blättert waagerecht
  track.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { track.scrollLeft += e.deltaY; e.preventDefault(); }
  }, { passive: false });
  // Mit der Maus ziehen (Touch wischt nativ). Erst ab ein paar Pixeln Bewegung wird gezogen –
  // dann geht der Klick ans Kartenband statt an die Karte, und nichts wird versehentlich umgeschaltet.
  let drag = null;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, moved: false, id: e.pointerId };
    track.dataset.dragged = '0';
  });
  track.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      track.classList.add('dragging');
      try { track.setPointerCapture(drag.id); } catch (err) { /* ignorieren */ }
    }
    if (drag.moved) track.scrollLeft = drag.left - dx;
  });
  const end = () => {
    if (!drag) return;
    track.dataset.dragged = drag.moved ? '1' : '0';
    track.classList.remove('dragging');
    drag = null;
    setTimeout(() => { track.dataset.dragged = '0'; }, 0);
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
}
