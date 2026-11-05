// data.chartes.psl.eu — catalogue « API et données »
// Charge resources.json, construit les facettes et filtre les cartes sans rechargement.
// Logique de filtrage : OU entre les options d'une même facette, ET entre les facettes
// et avec la recherche textuelle (tous les mots saisis doivent être trouvés).

const DATA_URL = 'resources.json';
const SMALL_SCREEN = window.matchMedia('(max-width: 34em)');

const els = {
  facets: document.getElementById('facets'),
  searchForm: document.getElementById('recherche'),
  searchInput: document.getElementById('search-input'),
  reset: document.getElementById('reset'),
  resetEmpty: document.getElementById('reset-empty'),
  count: document.getElementById('results-count'),
  notice: document.getElementById('catalogue-notice'),
  cards: document.getElementById('cards'),
  empty: document.getElementById('empty-state'),
  error: document.getElementById('load-error'),
  credits: document.getElementById('credits-list'),
  template: document.getElementById('card-template'),
};

let facets = [];
let items = []; // { resource, element, haystack }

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

/* ---------- Facettes ---------- */

function renderFacets() {
  const collapsed = SMALL_SCREEN.matches;

  for (const facet of facets) {
    const details = createElement('details', 'facet');
    details.open = !collapsed;

    const summary = createElement('summary', 'facet__summary');
    const toggle = createElement('span', 'facet__toggle');
    toggle.setAttribute('aria-hidden', 'true');
    summary.append(createElement('h3', 'facet__title', facet.label), toggle);

    const fieldset = createElement('fieldset', 'facet__fieldset');
    const legend = createElement('legend', 'visually-hidden', facet.label);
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
        icon.width = 26;
        icon.height = 26;
        label.append(icon);
      }

      label.append(createElement('span', 'option__label', option.label));
      const item = document.createElement('li');
      item.append(label);
      list.append(item);
    }

    fieldset.append(legend, list);
    details.append(summary, fieldset);
    els.facets.append(details);
  }
}

/* ---------- Cartes ---------- */

function buildCard(resource) {
  const card = els.template.content.firstElementChild.cloneNode(true);

  const img = card.querySelector('.card__media img');
  if (resource.image && resource.image.src) {
    img.src = resource.image.src;
    img.addEventListener('error', () => img.remove(), { once: true });
  } else {
    img.remove(); // la vignette garde un fond neutre
  }

  const categoryFacet = facets.find((facet) => facet.field === 'category');
  const categories = categoryFacet ? optionsOf(resource, categoryFacet) : [];
  const category = card.querySelector('.card__category');
  if (categories.length) {
    category.textContent = categories.map((option) => option.label).join(' · ');
  } else {
    category.remove();
  }

  const title = card.querySelector('.card__title');
  const status = card.querySelector('.card__status');
  if (isHttpUrl(resource.url)) {
    const link = createElement('a', null, resource.title);
    link.href = resource.url;
    title.append(link);
    card.classList.add('card--link');
    status.textContent = new URL(resource.url, document.baseURI).host;
  } else {
    title.textContent = resource.title;
    status.textContent = 'Lien à venir';
  }

  const description = card.querySelector('.card__description');
  if (resource.description) {
    description.textContent = resource.description;
  } else {
    description.remove();
  }

  // Pictogrammes : valeurs des facettes dont les options ont une icône (dépôt, protocole).
  const badges = card.querySelector('.card__badges');
  for (const facet of facets) {
    for (const option of optionsOf(resource, facet)) {
      if (!option.icon) continue;
      const badge = document.createElement('img');
      badge.src = option.icon;
      badge.alt = `${facet.label} : ${option.label}`;
      badge.title = badge.alt;
      badge.loading = 'lazy';
      const item = document.createElement('li');
      item.append(badge);
      badges.append(item);
    }
  }
  if (!badges.children.length) badges.remove();

  return card;
}

function searchableText(resource) {
  const labels = facets.flatMap((facet) => optionsOf(resource, facet).map((option) => option.label));
  return normalize([resource.title, resource.description, ...labels].filter(Boolean).join(' '));
}

function renderCards(resources) {
  const fragment = document.createDocumentFragment();
  items = resources.map((resource) => {
    const element = buildCard(resource);
    fragment.append(element);
    return { resource, element, haystack: searchableText(resource) };
  });
  els.cards.append(fragment);
}

/* ---------- Crédits des images ---------- */

function renderCredits(resources) {
  const seen = new Set();
  for (const { image } of resources) {
    if (!image || !image.src || seen.has(image.src)) continue;
    seen.add(image.src);

    const item = document.createElement('li');
    item.append([image.caption, image.credit].filter(Boolean).join(' — ') + '. ');
    if (isHttpUrl(image.sourceUrl)) {
      const link = createElement('a', null, 'Fichier source');
      link.href = image.sourceUrl;
      item.append(link);
    }
    els.credits.append(item);
  }
  if (!seen.size) els.credits.closest('details').hidden = true;
}

/* ---------- Filtrage ---------- */

function currentState() {
  const selected = facets.map((facet) => {
    const checked = els.facets.querySelectorAll(`input[name="${CSS.escape(facet.id)}"]:checked`);
    return { facet, values: new Set(Array.from(checked, (input) => input.value)) };
  });
  const terms = normalize(els.searchInput.value).split(/\s+/).filter(Boolean);
  return { selected, terms };
}

function matches(item, { selected, terms }) {
  for (const { facet, values } of selected) {
    if (!values.size) continue;
    if (!asArray(item.resource[facet.field]).some((value) => values.has(value))) return false;
  }
  return terms.every((term) => item.haystack.includes(term));
}

function update() {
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

  const active = state.terms.length > 0 || state.selected.some(({ values }) => values.size > 0);
  els.reset.disabled = !active;
}

function resetFilters() {
  els.facets.querySelectorAll('input:checked').forEach((input) => {
    input.checked = false;
  });
  els.searchInput.value = '';
  update();
  els.searchInput.focus();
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

  facets = Array.isArray(data.facets) ? data.facets : [];
  const resources = Array.isArray(data.resources) ? data.resources : [];

  if (data.notice) {
    els.notice.textContent = data.notice;
    els.notice.hidden = false;
  }

  renderFacets();
  renderCards(resources);
  renderCredits(resources);

  els.facets.addEventListener('change', update);
  els.searchInput.addEventListener('input', update);
  els.searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    update();
  });
  els.reset.addEventListener('click', resetFilters);
  els.resetEmpty.addEventListener('click', resetFilters);

  update();
}

init();
