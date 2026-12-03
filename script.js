// data.chartes.psl.eu — catalogue « API et données »
// Charge resources.json, construit les facettes et filtre les cartes sans rechargement.
// Logique de filtrage : OU entre les options d'une même facette, ET entre les facettes,
// avec l'intervalle de dates et avec la recherche textuelle (tous les mots doivent être trouvés).

const DATA_URL = 'resources.json';
const SMALL_SCREEN = window.matchMedia('(max-width: 34em)');
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const RANGE_RESET_DURATION = 450; // ms : retour des poignées du curseur à la réinitialisation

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
  scroller: document.querySelector('.results__scroll'),
  template: document.getElementById('card-template'),
};

let facets = [];       // facettes à cases à cocher
let range = null;      // facette « Dates extrêmes » : { facet, min, max, inputs, fill, outputs, frame }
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

// Petite icône « œil » vers la visionneuse IIIF (fiches Manifestes). Tracé construit
// avec le DOM, sans innerHTML ; l'intitulé reste lisible par les lecteurs d'écran.
const SVG_NS = 'http://www.w3.org/2000/svg';

function viewerLink(resource) {
  const link = externalLink('', resource.viewerUrl, 'card__viewer');
  link.title = 'Visionner dans la visionneuse IIIF';
  link.prepend(createElement('span', 'visually-hidden', `Visionner « ${resource.title} » dans la visionneuse IIIF`));

  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [name, value] of Object.entries({
    viewBox: '0 0 24 24', width: '16', height: '16', fill: 'none', stroke: 'currentColor',
    'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', focusable: 'false',
  })) svg.setAttribute(name, value);
  const eye = document.createElementNS(SVG_NS, 'path');
  eye.setAttribute('d', 'M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z');
  const pupil = document.createElementNS(SVG_NS, 'circle');
  for (const [name, value] of Object.entries({ cx: '12', cy: '12', r: '3' })) pupil.setAttribute(name, value);
  svg.append(eye, pupil);
  link.prepend(svg);
  return link;
}

/* ---------- Facettes ---------- */

// Rubrique repliable ; ouverte par défaut si resources.json l'indique (toujours repliée sur téléphone).
function facetShell({ label, open }) {
  const details = createElement('details', 'facet');
  details.open = open === true && !SMALL_SCREEN.matches;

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
  const fieldset = facetShell(facet);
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
  const fieldset = facetShell(facet);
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
  range = { facet, min, max, inputs, fill, outputs, frame: 0 };
  slider.addEventListener('pointerdown', stopRangeReset);
  slider.addEventListener('keydown', stopRangeReset);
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

// Interrompt le retour animé des poignées : elles restent où elles sont.
function stopRangeReset() {
  if (!range || !range.frame) return;
  cancelAnimationFrame(range.frame);
  range.frame = 0;
  update();
}

// Ramène progressivement les poignées aux bornes ; le filtre est levé dès le départ.
function resetRange() {
  if (!range) return;
  cancelAnimationFrame(range.frame);
  range.frame = 0;

  const [minInput, maxInput] = range.inputs;
  const from = Number(minInput.value);
  const to = Number(maxInput.value);
  if (REDUCED_MOTION.matches || (from === range.min && to === range.max)) {
    minInput.value = range.min;
    maxInput.value = range.max;
    syncRange();
    return;
  }

  let start = null;
  const step = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / RANGE_RESET_DURATION, 1);
    const eased = 1 - (1 - progress) ** 3;
    minInput.value = Math.round(from + (range.min - from) * eased);
    maxInput.value = Math.round(to + (range.max - to) * eased);
    syncRange();
    range.frame = progress < 1 ? requestAnimationFrame(step) : 0;
  };
  range.frame = requestAnimationFrame(step);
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
    img.addEventListener('error', () => {
      img.remove();
      card.classList.add('card--no-image');
    }, { once: true });
  } else {
    img.remove(); // la vignette garde un fond neutre
    card.classList.add('card--no-image');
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

  // Titre : bouton qui déplie la carte, étendu à toute sa surface en CSS
  const title = card.querySelector('.card__title');
  const opener = createElement('button', 'card__open', resource.title);
  opener.type = 'button';
  opener.setAttribute('aria-haspopup', 'dialog');
  title.id = `${resource.id}-title`;
  title.append(opener);

  // Accès à la ressource, visible une fois la carte dépliée
  const actions = card.querySelector('.card__actions');
  if (isHttpUrl(resource.url)) {
    actions.append(externalLink('Accéder à la ressource', resource.url, 'card__access'));
  } else {
    actions.remove();
  }

  // Liens secondaires : visionneuse IIIF (manifestes), documentation (outils) ;
  // mention si la ressource n'a pas encore de lien
  const links = card.querySelector('.card__links');
  if (isHttpUrl(resource.viewerUrl)) links.append(viewerLink(resource));
  if (isHttpUrl(resource.docUrl)) {
    const doc = externalLink('Documentation', resource.docUrl, 'card__doc');
    doc.setAttribute('aria-label', `Documentation de ${resource.title} (nouvel onglet)`);
    links.append(doc);
  } else if (!isHttpUrl(resource.url)) {
    links.append('Lien à venir');
  }
  if (!links.hasChildNodes()) links.remove();

  const description = card.querySelector('.card__description');
  if (resource.description) {
    description.textContent = resource.description;
  } else {
    description.remove();
    card.querySelector('.card__more').remove();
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
    if (!range.frame && (from > range.min || to < range.max)) period = { from, to };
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
  els.scroller.scrollTop = 0; // sans effet quand la page défile d'un bloc (une colonne)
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
  resetRange();
  els.searchInput.value = '';
  update();
  els.searchInput.focus();
}

/* ---------- Carte dépliée ----------
   Au clic, la carte vient au centre de la partie visible de la liste, au premier plan ;
   un voile couvre le reste et l'image se place à gauche de la carte (voir styles.css).
   Le reste de la page devient inerte le temps de la consultation : le focus reste dans
   la carte, et la croix, Échap ou un clic à l'extérieur la referment. */

const FIXED_LAYOUT = window.matchMedia('(min-width: 54.0625em)');
const CLOSE_DURATION = 500; // ms : un peu plus que les transitions de styles.css

function setupCardDialog(scroller) {
  const veil = scroller.querySelector('.cards-veil');
  const background = ['.skip-link', '.site-header', '.search', '.facets', '.site-footer']
    .map((selector) => document.querySelector(selector));
  let active = null;

  const parts = (card) => ({
    inner: card.querySelector('.card__inner'),
    body: card.querySelector('.card__body'),
    media: card.querySelector('.card__media'),
    description: card.querySelector('.card__description'),
    more: card.querySelector('.card__more'),
    opener: card.querySelector('.card__open'),
    close: card.querySelector('.card__close'),
  });

  const spotGap = (card) => parseFloat(getComputedStyle(card).getPropertyValue('--spot-gap')) || 16;

  // Le texte complet compte-t-il plus de lignes que la troncature n'en affiche ?
  const isTruncated = (description) => {
    const styles = getComputedStyle(description);
    const lines = parseInt(styles.getPropertyValue('--description-lines'), 10);
    const lineHeight = parseFloat(styles.lineHeight);
    description.classList.add('is-expanded');
    const fullLines = Math.round(description.offsetHeight / lineHeight);
    description.classList.remove('is-expanded');
    return fullLines > lines;
  };

  // Zone où centrer la carte : la liste sur grand écran, la fenêtre sinon.
  const viewport = () => {
    if (!FIXED_LAYOUT.matches) {
      return { left: 0, top: 0, width: document.documentElement.clientWidth, height: window.innerHeight };
    }
    const { left, top } = scroller.getBoundingClientRect();
    return { left, top, width: scroller.clientWidth, height: scroller.clientHeight };
  };

  // Mesure le groupe « image + carte », le centre, et anime sa hauteur depuis fromHeight.
  const place = (card, fromHeight) => {
    const { inner, body, media } = parts(card);
    const view = viewport();
    const stacked = card.classList.contains('is-stacked');
    const hasImage = !card.classList.contains('card--no-image');

    card.classList.remove('needs-scroll');
    inner.style.removeProperty('--open-height');
    const natural = inner.offsetHeight;

    // Dimensions de mise en page, dans le repère de la carte (insensibles aux transformations).
    // Sans image, seul le corps de la carte est centré.
    let left = 0;
    if (!stacked) left = hasImage ? body.offsetLeft - spotGap(card) - media.offsetWidth : body.offsetLeft;
    const width = card.offsetWidth - left;
    const top = stacked ? 0 : body.offsetTop;
    const groupHeight = stacked ? natural : body.offsetHeight;

    const maxHeight = view.height * 0.9;
    const scale = Math.max(0.85, Math.min(1.12, (view.width * 0.92) / width, maxHeight / groupHeight));
    const visibleHeight = Math.min(groupHeight, maxHeight / scale);
    card.classList.toggle('needs-scroll', visibleHeight < groupHeight);

    const slot = card.getBoundingClientRect();
    const x = view.left + view.width / 2 - slot.left - scale * (left + width / 2);
    const y = view.top + view.height / 2 - slot.top - scale * (top + visibleHeight / 2);
    inner.style.setProperty('--spot-x', `${x}px`);
    inner.style.setProperty('--spot-y', `${y}px`);
    inner.style.setProperty('--spot-scale', scale.toFixed(3));

    if (fromHeight !== undefined) {
      inner.style.setProperty('--open-height', `${fromHeight}px`);
      void inner.offsetHeight; // point de départ de la transition de hauteur
    }
    inner.style.setProperty('--open-height', `${natural - (groupHeight - visibleHeight)}px`);
  };

  const open = (card) => {
    if (active || card.hidden) return;
    const { inner, body, media, description, more, opener, close: closeButton } = parts(card);

    document.documentElement.classList.add('is-scroll-locked');
    inner.style.removeProperty('--open-height'); // efface la hauteur de l'ouverture précédente
    card.style.height = `${card.offsetHeight}px`; // l'emplacement reste réservé dans la grille
    const fromHeight = inner.offsetHeight;
    const fitsSideBySide = media.offsetWidth + spotGap(card) + body.offsetWidth <= viewport().width * 0.96;

    card.classList.toggle('is-stacked', !fitsSideBySide && !card.classList.contains('card--no-image'));
    card.classList.add('is-open');
    scroller.classList.add('has-open-card');
    if (more) more.hidden = !isTruncated(description);

    if (FIXED_LAYOUT.matches) {
      veil.style.top = `${scroller.scrollTop}px`;
      veil.style.height = `${scroller.clientHeight}px`;
    } else {
      veil.style.removeProperty('top');
      veil.style.removeProperty('height');
    }
    place(card, fromHeight);

    inner.setAttribute('role', 'dialog');
    inner.setAttribute('aria-modal', 'true');
    inner.setAttribute('aria-labelledby', card.querySelector('.card__title').id);
    background.forEach((element) => { element.inert = true; });
    Array.from(els.cards.children, (other) => { if (other !== card) other.inert = true; });
    scroller.tabIndex = -1;
    opener.tabIndex = -1;
    active = card;
    closeButton.focus({ preventScroll: true });
  };

  const close = () => {
    if (!active) return;
    const card = active;
    active = null;
    const { inner, description, more, opener } = parts(card);

    card.classList.remove('is-open', 'is-stacked', 'needs-scroll');
    scroller.classList.remove('has-open-card');
    document.documentElement.classList.remove('is-scroll-locked');
    if (more) setExpanded(description, more, false);

    inner.removeAttribute('role');
    inner.removeAttribute('aria-modal');
    inner.removeAttribute('aria-labelledby');
    background.forEach((element) => { element.inert = false; });
    Array.from(els.cards.children, (other) => { other.inert = false; });
    scroller.tabIndex = 0;
    opener.removeAttribute('tabindex');
    opener.focus({ preventScroll: true });

    // L'emplacement n'est libéré qu'une fois la carte revenue (sauf si elle a été rouverte).
    setTimeout(() => { if (active !== card) card.style.height = ''; }, CLOSE_DURATION);
  };

  const setExpanded = (description, more, expanded) => {
    description.classList.toggle('is-expanded', expanded);
    more.textContent = expanded ? 'Voir moins' : 'Voir plus';
    more.setAttribute('aria-expanded', String(expanded));
  };

  const toggleDescription = () => {
    const { inner, description, more } = parts(active);
    const fromHeight = inner.offsetHeight;
    setExpanded(description, more, !description.classList.contains('is-expanded'));
    place(active, fromHeight);
  };

  els.cards.addEventListener('click', (event) => {
    if (event.target.closest('.card__close')) close();
    else if (event.target.closest('.card__more')) toggleDescription();
    else if (event.target.closest('.card__open')) open(event.target.closest('.card'));
  });

  // Les éléments inertes ne reçoivent pas le clic : il remonte jusqu'au document.
  document.addEventListener('click', (event) => {
    if (active && !parts(active).inner.contains(event.target)) close();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });
  window.addEventListener('resize', () => {
    if (active) place(active);
  });
  FIXED_LAYOUT.addEventListener('change', close);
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
  setupCardDialog(els.scroller);

  update();
  startBackdrop(els.backdrop);
}

/* ---------- Bandeau ---------- */

// Logos du bandeau, du plus grand au plus petit (tailles fixes).
const HEADER_LOGO_VARIANTS = ['', 'site-header--compact'];

// Position (bord gauche, en px dans la fenêtre) où le titre doit commencer :
// - colonne de contenu, tant que facettes et résultats sont côte à côte ;
// - sinon bord gauche du champ de recherche,
//   tant que celui-ci reste à droite du libellé « Recherche » ;
// - sinon null : le titre suit simplement le logo.
function headerTitleTarget(title) {
  const results = document.querySelector('.results');
  const facets = document.querySelector('.facets');
  const label = document.querySelector('.search__label');
  const input = document.querySelector('.search__input');
  if (results && facets && facets.getBoundingClientRect().right <= results.getBoundingClientRect().left) {
    return results.getBoundingClientRect().left;
  }
  if (label && input && input.getBoundingClientRect().left >= label.getBoundingClientRect().right) {
    return input.getBoundingClientRect().left;
  }
  return null;
}

function setupHeaderLogo() {
  const header = document.querySelector('.site-header');
  const inner = header && header.querySelector('.site-header__inner');
  const logo = header && header.querySelector('.site-header__logo');
  const title = header && header.querySelector('.site-header__title');
  if (!inner || !logo || !title) return;

  // Pour chaque logo, l'espace à sa droite descend de 80px jusqu'à 24px (titre
  // aligné sur sa cible, ou simplement à la suite du logo) ; en dessous, on passe
  // au logo suivant. Le logo compact est le dernier recours.
  const fit = () => {
    const rootStyle = getComputedStyle(document.documentElement);
    const preferredGap = parseFloat(rootStyle.getPropertyValue('--header-logo-margin'));
    const target = headerTitleTarget(title);
    const titleWidth = title.scrollWidth + 1; // scrollWidth est arrondi : 1px de sécurité

    for (const [index, variant] of HEADER_LOGO_VARIANTS.entries()) {
      header.classList.remove(...HEADER_LOGO_VARIANTS.filter(Boolean));
      if (variant) header.classList.add(variant);
      title.style.marginLeft = '';

      // Mesures après bascule : la largeur du logo compact suit la hauteur du bandeau.
      const style = getComputedStyle(inner);
      const minGap = parseFloat(style.columnGap);
      const logoRight = logo.getBoundingClientRect().right;
      const end = inner.getBoundingClientRect().right - parseFloat(style.paddingRight);
      const aligned = target !== null && target + titleWidth <= end;
      const gap = aligned ? target - logoRight : Math.min(preferredGap, end - titleWidth - logoRight);

      if (gap >= minGap) {
        title.style.marginLeft = `${gap - minGap}px`;
        return;
      }
      if (index === HEADER_LOGO_VARIANTS.length - 1) return; // titre tronqué au besoin
    }
  };

  const observer = new ResizeObserver(fit);
  [inner, ...document.querySelectorAll('.results, .search__input')].forEach((el) => observer.observe(el));
  if (document.fonts) document.fonts.ready.then(fit);
}

setupHeaderLogo();
if (els.cards) init(); // les autres pages (mentions légales) n'utilisent que le bandeau
