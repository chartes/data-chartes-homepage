// data.chartes.psl.eu — catalogue « API et données »
// Charge resources.json, construit les facettes et filtre les cartes sans rechargement.
// Logique de filtrage : OU entre les options d'une même facette, ET entre les facettes,
// avec l'intervalle de dates et avec la recherche textuelle (tous les mots doivent être trouvés).

const DATA_URL = 'resources.json';
const SMALL_SCREEN = window.matchMedia('(max-width: 34em)');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

const els = {
  facets: document.getElementById('facets'),
  searchForm: document.getElementById('recherche'),
  searchInput: document.getElementById('search-input'),
  reset: document.getElementById('reset'),
  resetEmpty: document.getElementById('reset-empty'),
  count: document.getElementById('results-count'),
  cards: document.getElementById('cards'),
  empty: document.getElementById('empty-state'),
  error: document.getElementById('load-error'),
  backdrop: document.querySelector('.backdrop'),
  template: document.getElementById('card-template'),
};

let facets = [];       // facettes à cases à cocher
let range = null;      // facette « Dates extrêmes » : { facet, min, max, inputs, fill, outputs }
let items = [];        // { resource, element, haystack, period }

const asArray = (value) => (value == null ? [] : Array.isArray(value) ? value : [value]);

// Minuscules et sans diacritiques, pour une recherche tolérante (« donnees » trouve « données »).
const normalize = (text) =>
  String(text).normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const isHttpUrl = (value) => {
  if (typeof value !== 'string' || value === '') return false;
  try {
    const url = new URL(value, document.baseURI);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
};

// « 1326-1504 » → { start: 1326, end: 1504 } ; « 1450 » → { start: 1450, end: 1450 }
const parsePeriod = (value) => {
  const match = /^\s*(-?\d{1,4})\s*(?:[-–]\s*(-?\d{1,4}))?\s*$/.exec(String(value ?? ''));
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] === undefined ? start : Number(match[2]);
  return { start: Math.min(start, end), end: Math.max(start, end) };
};

const findOption = (facet, value) => facet.options.find((option) => option.value === value);

// Options (libellé, icône) correspondant aux valeurs d'une ressource pour une facette.
const optionsOf = (resource, facet) =>
  asArray(resource[facet.field])
    .map((value) => findOption(facet, value))
    .filter(Boolean);

function createElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

// Lien ouvert dans un nouvel onglet, signalé aux technologies d'assistance.
function externalLink(text, href, className) {
  const link = createElement('a', className, text);
  link.href = href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.append(createElement('span', 'visually-hidden', ' (nouvel onglet)'));
  return link;
}

/* ---------- Facettes ---------- */

function facetShell(label) {
  const details = createElement('details', 'facet');
  details.open = !SMALL_SCREEN.matches;

  const summary = createElement('summary', 'facet__summary');
  const toggle = createElement('span', 'facet__toggle');
  toggle.setAttribute('aria-hidden', 'true');
  summary.append(createElement('h3', 'facet__title', label), toggle);

  const fieldset = createElement('fieldset', 'facet__fieldset');
  fieldset.append(createElement('legend', 'visually-hidden', label));
  details.append(summary, fieldset);
  els.facets.append(details);
  return fieldset;
}

function renderCheckboxFacet(facet) {
  const fieldset = facetShell(facet.label);
  const list = createElement('ul', 'facet__options');

  for (const option of facet.options) {
    const label = createElement('label', 'option');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.name = facet.id;
    input.value = option.value;
    label.append(input);

    if (option.icon) {
      const icon = createElement('img', 'option__icon');
      icon.src = option.icon;
      icon.alt = '';
      label.append(icon);
    }

    label.append(createElement('span', 'option__label', option.label));
    const item = document.createElement('li');
    item.append(label);
    list.append(item);
  }

  fieldset.append(list);
}

// Double curseur : deux <input type="range"> superposés sur une même piste.
function renderRangeFacet(facet, min, max) {
  const fieldset = facetShell(facet.label);
  const slider = createElement('div', 'range');
  const track = createElement('div', 'range__track');
  const fill = createElement('div', 'range__fill');
  track.setAttribute('aria-hidden', 'true');
  track.append(fill);
  slider.append(track);

  const inputs = ['Année de début', 'Année de fin'].map((label, index) => {
    const input = document.createElement('input');
    input.type = 'range';
    input.className = `range__input range__input--${index ? 'max' : 'min'}`;
    input.id = `${facet.id}-${index ? 'max' : 'min'}`;
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = index ? max : min;
    input.setAttribute('aria-label', label);
    slider.append(input);
    return input;
  });

  const values = createElement('p', 'range__values');
  const outputs = [createElement('output', null, min), createElement('output', null, max)];
  outputs.forEach((output, index) => output.setAttribute('for', inputs[index].id));
  values.append(outputs[0], createElement('span', 'range__sep', '–'), outputs[1]);

  fieldset.append(slider, values);
  range = { facet, min, max, inputs, fill, outputs };
  syncRange();
}

// Empêche les curseurs de se croiser et met à jour la zone colorée et les valeurs.
function syncRange(changed) {
  if (!range) return;
  const [minInput, maxInput] = range.inputs;
  let from = Number(minInput.value);
  let to = Number(maxInput.value);
  if (from > to) {
    if (changed === minInput) from = to;
    else to = from;
    minInput.value = from;
    maxInput.value = to;
  }
  const span = range.max - range.min || 1;
  range.fill.style.left = `${((from - range.min) / span) * 100}%`;
  range.fill.style.right = `${((range.max - to) / span) * 100}%`;
  range.outputs[0].textContent = from;
  range.outputs[1].textContent = to;
  // Curseurs confondus : le curseur de début passe devant s'il est dans la moitié haute.
  minInput.style.zIndex = from > range.min + span / 2 ? 3 : 1;
}

function renderFacets(allFacets, resources) {
  for (const facet of allFacets) {
    if (facet.type === 'range') {
      const periods = resources.map((r) => parsePeriod(r[facet.field])).filter(Boolean);
      if (periods.length) {
        renderRangeFacet(
          facet,
          Math.min(...periods.map((p) => p.start)),
          Math.max(...periods.map((p) => p.end)),
        );
      }
    } else {
      renderCheckboxFacet(facet);
    }
  }
}

/* ---------- Cartes ---------- */

function buildCard(resource) {
  const card = els.template.content.firstElementChild.cloneNode(true);

  // Vignette : image patrimoniale recadrée, ou logo affiché en entier (fit: "logo").
  const media = card.querySelector('.card__media');
  const img = media.querySelector('img');
  if (resource.image && resource.image.src) {
    img.src = resource.image.src;
    if (resource.image.fit === 'logo') media.classList.add('card__media--logo');
    img.addEventListener('error', () => img.remove(), { once: true });
  } else {
    img.remove(); // la vignette garde un fond neutre
  }

  // Catégorie et dates extrêmes
  const meta = card.querySelector('.card__meta');
  const categoryFacet = facets.find((facet) => facet.field === 'category');
  const categories = categoryFacet ? optionsOf(resource, categoryFacet) : [];
  meta.querySelector('.card__category').textContent = categories.map((o) => o.label).join(' · ');
  if (resource.dates) {
    const dates = createElement('span', 'card__dates');
    dates.append(createElement('span', 'visually-hidden', 'Dates extrêmes : '), resource.dates.replace('-', '–'));
    meta.append(dates);
  }
  if (!meta.textContent.trim()) meta.remove();

  // Titre : lien principal (nouvel onglet), étendu à toute la carte en CSS
  const title = card.querySelector('.card__title');
  if (isHttpUrl(resource.url)) {
    title.append(externalLink(resource.title, resource.url));
    card.classList.add('card--link');
  } else {
    title.textContent = resource.title;
  }

  // Lien secondaire vers la documentation (outils) ; mention si la ressource n'a pas encore de lien
  const links = card.querySelector('.card__links');
  if (isHttpUrl(resource.docUrl)) {
    const doc = externalLink('Documentation', resource.docUrl, 'card__doc');
    doc.setAttribute('aria-label', `Documentation de ${resource.title} (nouvel onglet)`);
    links.append(doc);
  } else if (!isHttpUrl(resource.url)) {
    links.textContent = 'Lien à venir';
  } else {
    links.remove();
  }

  const description = card.querySelector('.card__description');
  if (resource.description) {
    description.textContent = resource.description;
  } else {
    description.remove();
  }

  // Pictogrammes (dépôt, protocole) : une icône partagée n'est affichée qu'une fois.
  const badges = card.querySelector('.card__badges');
  const byIcon = new Map();
  for (const facet of facets) {
    for (const option of optionsOf(resource, facet)) {
      if (!option.icon) continue;
      if (!byIcon.has(option.icon)) byIcon.set(option.icon, []);
      byIcon.get(option.icon).push(`${facet.label} : ${option.label}`);
    }
  }
  for (const [icon, labels] of byIcon) {
    const badge = document.createElement('img');
    badge.src = icon;
    badge.alt = labels.join(' ; ');
    badge.title = badge.alt;
    const item = createElement('li', 'card__badge');
    item.append(badge);
    badges.append(item);
  }
  for (const tag of asArray(resource.tags)) {
    badges.append(createElement('li', 'card__tag', tag));
  }
  if (!badges.children.length) badges.remove();

  return card;
}

function searchableText(resource) {
  const labels = facets.flatMap((facet) => optionsOf(resource, facet).map((option) => option.label));
  return normalize(
    [resource.title, resource.description, resource.dates, ...asArray(resource.tags), ...labels]
      .filter(Boolean)
      .join(' '),
  );
}

function renderCards(resources) {
  const fragment = document.createDocumentFragment();
  items = resources.map((resource) => {
    const element = buildCard(resource);
    fragment.append(element);
    return {
      resource,
      element,
      haystack: searchableText(resource),
      period: range ? parsePeriod(resource[range.facet.field]) : null,
    };
  });
  els.cards.append(fragment);
}

/* ---------- Filtrage ---------- */

function currentState() {
  const selected = facets.map((facet) => {
    const checked = els.facets.querySelectorAll(`input[name="${CSS.escape(facet.id)}"]:checked`);
    return { facet, values: new Set(Array.from(checked, (input) => input.value)) };
  });
  const terms = normalize(els.searchInput.value).split(/\s+/).filter(Boolean);

  let period = null;
  if (range) {
    const from = Number(range.inputs[0].value);
    const to = Number(range.inputs[1].value);
    if (from > range.min || to < range.max) period = { from, to };
  }
  return { selected, terms, period };
}

function matches(item, { selected, terms, period }) {
  for (const { facet, values } of selected) {
    if (!values.size) continue;
    if (!asArray(item.resource[facet.field]).some((value) => values.has(value))) return false;
  }
  // Intervalle restreint : la période de la ressource doit le chevaucher (ressources non datées exclues).
  if (period && (!item.period || item.period.start > period.to || item.period.end < period.from)) {
    return false;
  }
  return terms.every((term) => item.haystack.includes(term));
}

function update() {
  spotlight.deactivate(); // les cartes vont bouger : aucune ne reste mise en avant
  const state = currentState();
  let visible = 0;

  for (const item of items) {
    const shown = matches(item, state);
    item.element.hidden = !shown;
    if (shown) visible += 1;
  }

  const total = items.length;
  els.count.textContent =
    visible === 0
      ? 'Aucune ressource'
      : `${visible} ressource${visible > 1 ? 's' : ''}${visible < total ? ` sur ${total}` : ''}`;

  els.cards.hidden = visible === 0;
  els.empty.hidden = visible !== 0;

  const active =
    state.terms.length > 0 || state.period !== null || state.selected.some(({ values }) => values.size > 0);
  els.reset.disabled = !active;
}

function resetFilters() {
  els.facets.querySelectorAll('input[type="checkbox"]:checked').forEach((input) => {
    input.checked = false;
  });
  if (range) {
    range.inputs[0].value = range.min;
    range.inputs[1].value = range.max;
    syncRange();
  }
  els.searchInput.value = '';
  update();
  els.searchInput.focus();
}

/* ---------- Mise en avant d'une carte (grand écran : survol souris ou focus clavier) ----------
   La carte vient au centre de la partie visible de la liste, au premier plan ; un voile
   couvre le reste et l'image se place à gauche de la carte (voir styles.css).
   Des délais courts évitent les déclenchements involontaires quand le pointeur ne fait
   que traverser une carte. La mise en avant tient tant que le pointeur reste sur la carte
   ou sur son emplacement d'origine. */

const SPOTLIGHT_SCREEN = window.matchMedia('(min-width: 54.0625em)');
const ENTER_DELAY = 120;   // ms avant la première mise en avant
const SWITCH_DELAY = 260;  // ms avant de passer à une autre carte
const LEAVE_DELAY = 220;   // ms avant de tout relâcher (pointeur sur un espace vide)

let spotlight = { activate() {}, deactivate() {} };

function setupSpotlight(scroller) {
  const veil = scroller.querySelector('.cards-veil');
  let active = null;
  let pending;          // carte visée (ou null pour « relâcher ») en attente de délai
  let timer = 0;
  let quietUntil = 0;   // ignore les défilements provoqués par la mise au point

  const cancel = () => {
    clearTimeout(timer);
    timer = 0;
    pending = undefined;
  };

  const deactivate = () => {
    cancel();
    if (!active) return;
    active.classList.remove('is-spotlit');
    scroller.classList.remove('has-spotlight');
    active = null;
  };

  const activate = (card) => {
    cancel();
    if (!card || card === active || card.hidden) return;
    if (active) active.classList.remove('is-spotlit');

    const inner = card.querySelector('.card__inner');
    const body = card.querySelector('.card__body');
    const media = card.querySelector('.card__media');
    const gap = parseFloat(getComputedStyle(card).getPropertyValue('--spot-gap')) || 16;

    // Groupe final « image + carte » dans le repère de la carte (dimensions de mise en page,
    // insensibles aux transformations en cours).
    const left = body.offsetLeft - gap - media.offsetWidth;
    const width = card.offsetWidth - left;
    const height = body.offsetHeight;
    const originX = left + width / 2;
    const originY = body.offsetTop + height / 2;

    const slot = card.getBoundingClientRect();
    const view = scroller.getBoundingClientRect();
    const scale = Math.max(0.75, Math.min(1.12, (view.width * 0.9) / width, (view.height * 0.82) / height));

    inner.style.setProperty('--spot-origin', `${originX}px ${originY}px`);
    inner.style.setProperty('--spot-x', `${view.left + view.width / 2 - (slot.left + originX)}px`);
    inner.style.setProperty('--spot-y', `${view.top + view.height / 2 - (slot.top + originY)}px`);
    inner.style.setProperty('--spot-scale', scale.toFixed(3));

    veil.style.top = `${scroller.scrollTop}px`;
    veil.style.height = `${scroller.clientHeight}px`;

    card.classList.add('is-spotlit');
    scroller.classList.add('has-spotlight');
    active = card;
    quietUntil = performance.now() + 400;
  };

  // Lance l'action après un délai, sans relancer le délai si la cible ne change pas.
  const schedule = (target, delay) => {
    if (timer && pending === target) return;
    cancel();
    pending = target;
    timer = setTimeout(() => {
      timer = 0;
      if (target) activate(target);
      else deactivate();
    }, delay);
  };

  scroller.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !SPOTLIGHT_SCREEN.matches) return;
    const card = event.target.closest('.card');
    if (card && card === active) cancel();
    else if (card) schedule(card, active ? SWITCH_DELAY : ENTER_DELAY);
    else if (active) schedule(null, LEAVE_DELAY);
    else cancel();
  });

  scroller.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') schedule(null, 150);
  });

  // Clavier : la carte qui reçoit le focus est mise en avant, une fois que le navigateur
  // l'a ramenée dans la partie visible (ce défilement suit l'événement focusin).
  scroller.addEventListener('focusin', (event) => {
    const card = event.target.closest('.card');
    if (card && SPOTLIGHT_SCREEN.matches) setTimeout(() => activate(card), 0);
  });

  scroller.addEventListener('focusout', (event) => {
    if (!scroller.contains(event.relatedTarget)) deactivate();
  });

  // Défilement, redimensionnement, Échap : la carte regagne sa place.
  scroller.addEventListener('scroll', () => {
    if (performance.now() > quietUntil) deactivate();
  }, { passive: true });
  window.addEventListener('resize', deactivate);
  SPOTLIGHT_SCREEN.addEventListener('change', deactivate);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') deactivate();
  });

  return { activate, deactivate };
}

/* ---------- Fond animé : des signaux parcourent une grille de points ---------- */

function startBackdrop(canvas) {
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;

  const GAP = 24;                       // doit correspondre à background-size dans styles.css
  const TRAIL = 6 * GAP;                // longueur de la traîne lumineuse
  const COLORS = ['189, 18, 42', '27, 44, 57']; // rouge ENC, bleu DoTS
  let width = 0;
  let height = 0;
  let pulses = [];
  let frame = 0;
  let last = 0;

  // Un signal part d'un bord (ou, au démarrage, d'un point quelconque de sa ligne).
  const spawn = (anywhere = false) => {
    const horizontal = Math.random() < 0.6;
    const span = horizontal ? height : width;
    const length = horizontal ? width : height;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const line = GAP * (1 + Math.floor(Math.random() * Math.max(Math.floor(span / GAP) - 1, 1)));
    const edge = dir > 0 ? -Math.random() * TRAIL * 3 : length + Math.random() * TRAIL * 3;
    return {
      horizontal,
      line,
      dir,
      length,
      pos: anywhere ? Math.random() * length : edge,
      speed: 45 + Math.random() * 55,
      color: COLORS[Math.random() < 0.65 ? 0 : 1],
    };
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.max(4, Math.min(18, Math.round((width * height) / 45000)));
    pulses = Array.from({ length: count }, () => spawn(true));
  };

  const point = (p, at) => (p.horizontal ? [at, p.line] : [p.line, at]);

  const draw = (now) => {
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    ctx.clearRect(0, 0, width, height);

    pulses = pulses.map((p) => {
      p.pos += p.dir * p.speed * dt;
      const tail = p.pos - p.dir * TRAIL;
      if ((p.dir > 0 && tail > p.length) || (p.dir < 0 && tail < 0)) return spawn();

      const [x1, y1] = point(p, tail);
      const [x2, y2] = point(p, p.pos);
      const gradient = ctx.createLinearGradient(x1, y1, x2, y2);
      gradient.addColorStop(0, `rgba(${p.color}, 0)`);
      gradient.addColorStop(1, `rgba(${p.color}, 0.45)`);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      // Les points de la grille traversés s'allument puis s'éteignent.
      for (let k = 0; k <= TRAIL / GAP; k += 1) {
        const at = Math.round((p.pos - p.dir * k * GAP) / GAP) * GAP;
        const strength = 1 - Math.abs(p.pos - at) / TRAIL;
        if (strength <= 0) continue;
        const [x, y] = point(p, at);
        ctx.fillStyle = `rgba(${p.color}, ${(0.6 * strength).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.6 + strength, 0, Math.PI * 2);
        ctx.fill();
      }
      return p;
    });

    frame = requestAnimationFrame(draw);
  };

  const start = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (REDUCED_MOTION.matches) {
      ctx.clearRect(0, 0, width, height); // grille statique seule (CSS)
      return;
    }
    frame = requestAnimationFrame(draw);
  };

  new ResizeObserver(() => {
    resize();
    start();
  }).observe(canvas);
  REDUCED_MOTION.addEventListener('change', start);
}

/* ---------- Initialisation ---------- */

async function init() {
  let data;
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    console.error('Chargement du catalogue impossible :', error);
    els.error.hidden = false;
    els.reset.hidden = true;
    return;
  }

  const allFacets = Array.isArray(data.facets) ? data.facets : [];
  const resources = Array.isArray(data.resources) ? data.resources : [];
  facets = allFacets.filter((facet) => facet.type !== 'range');

  renderFacets(allFacets, resources);
  renderCards(resources);

  els.facets.addEventListener('change', update);
  els.facets.addEventListener('input', (event) => {
    if (event.target.type !== 'range') return;
    syncRange(event.target);
    update();
  });
  els.searchInput.addEventListener('input', update);
  els.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    update();
  });
  els.reset.addEventListener('click', resetFilters);
  els.resetEmpty.addEventListener('click', resetFilters);
  spotlight = setupSpotlight(document.querySelector('.results__scroll'));

  update();
  startBackdrop(els.backdrop);
}

init();
