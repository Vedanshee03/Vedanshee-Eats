/* Vedanshee eats — a multi-city Stars Hollow-style food diary */

const CATEGORY_STYLE = {
  "Restaurant":   { color: "#b5502a", emoji: "🍽️" },
  "Cafe":         { color: "#8c6239", emoji: "🥐" },
  "Coffee":       { color: "#5b3a1e", emoji: "☕" },
  "Bakery":       { color: "#d98136", emoji: "🥖" },
  "Bagels":       { color: "#c9a227", emoji: "🥯" },
  "Pizza":        { color: "#a3322b", emoji: "🍕" },
  "Diner":        { color: "#33506b", emoji: "🍳" },
  "Fast Casual":  { color: "#4f5d3f", emoji: "🥗" },
  "Bubble Tea":   { color: "#9a5ea7", emoji: "🧋" },
  "Dessert":      { color: "#c25b8a", emoji: "🍩" },
  "Market":       { color: "#6b7f5a", emoji: "🧺" },
  "Street Food":  { color: "#c77f2e", emoji: "🌯" },
  "Food Truck":   { color: "#d06b35", emoji: "🚚" },
  "Bar / Pub":    { color: "#54402d", emoji: "🍺" },
  "Wine Tasting": { color: "#7b3f61", emoji: "🍷" },
};

const QUOTES = [
  "\u201CI need coffee in an IV.\u201D \u2014 Lorelai Gilmore",
  "\u201CCoffee, coffee, coffee!\u201D \u2014 Lorelai Gilmore",
  "\u201CI'm attracted to pie. It doesn't mean I need to date pie.\u201D \u2014 Lorelai Gilmore",
  "\u201CEverything's magical when it snows.\u201D \u2014 Lorelai Gilmore",
  "\u201CLuke can waltz!\u201D \u2014 Lorelai Gilmore",
  "\u201CIf you're gonna throw your life away, he'd better have a motorcycle!\u201D \u2014 Lorelai Gilmore",
  "\u201CI live in two worlds. One is a world of books.\u201D \u2014 Rory Gilmore",
  "\u201CPeople are particularly stupid today.\u201D \u2014 Michel Gerard",
  "\u201CWho ate my pop-tart?\u201D \u2014 Lorelai Gilmore",
  "\u201COy with the poodles already!\u201D \u2014 Lorelai Gilmore",
];

const QUIPS = [
  "Lorelai would order two of everything here.",
  "Rory would bring a book. And a backup book.",
  "Sookie is somewhere in the kitchen, panicking beautifully.",
  "Luke would say it's too fancy. He'd still eat it.",
  "Approved by the Stars Hollow town meeting.",
  "Kirk has definitely worked here at some point.",
  "Emily Gilmore would request a different table. Twice.",
  "Perfect for a Friday night dinner (minus the drama).",
  "Michel would rate it: \u201Cadequate.\u201D High praise.",
  "Paris Geller efficiency rating: acceptable.",
  "Worth monologuing about at 90 words per minute.",
  "Taylor Doose would try to put it in a festival.",
];

const map = L.map("map", { zoomControl: true }).setView([40.745, -73.985], 12.5);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(map);

const state = { search: "", category: "All", region: "All" };
const markers = new Map();

function styleFor(cat) {
  return CATEGORY_STYLE[cat] || { color: "#b5502a", emoji: "🍽️" };
}

function makeIcon(place) {
  const s = styleFor(place.category);
  return L.divIcon({
    className: "",
    html: `<div class="gg-marker" style="background:${s.color}"><span>${s.emoji}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 28],
    popupAnchor: [0, -26],
  });
}

const MICHELIN_ROSETTE = `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor">${
  [0, 60, 120, 180, 240, 300].map((a) => `<circle cx="12" cy="5.6" r="4.4" transform="rotate(${a} 12 12)"/>`).join("")
}</g><path fill="#fff" d="M12 8.2l1.1 2.3 2.5.3-1.8 1.7.5 2.5-2.3-1.2-2.3 1.2.5-2.5-1.8-1.7 2.5-.3z"/></svg>`;

function michelinLabel(place) {
  return `${place.michelin} Michelin Star${place.michelin > 1 ? "s" : ""}`;
}

function michelinBadge(place) {
  if (!place.michelin) return "";
  const label = michelinLabel(place);
  return `<span class="michelin-badge" title="${label}" aria-label="${label}">${MICHELIN_ROSETTE.repeat(place.michelin)}</span>`;
}

function isCompactLayout() {
  return window.matchMedia("(max-width: 860px), (max-height: 520px)").matches;
}

function popupHtml(place) {
  const s = styleFor(place.category);
  const quip = QUIPS[place.id % QUIPS.length];
  const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.mapQuery || `${place.name}, ${place.location}`)}`;
  return `<div class="popup-inner">
    <div class="popup-cat">${s.emoji} ${place.category}</div>
    <h3>${place.name}${michelinBadge(place)}</h3>
    ${place.michelin ? `<div class="popup-michelin">${michelinLabel(place)}</div>` : ""}
    <div class="popup-cuisine">${place.cuisine}${place.approx ? " · pin location approximate" : ""}</div>
    <div class="popup-location">${place.location}</div>
    <div class="popup-quip">${quip}</div>
    <a class="popup-link" href="${gmaps}" target="_blank" rel="noopener">Open in Google Maps →</a>
    <button type="button" class="popup-back-list">↓ Back to list</button>
  </div>`;
}

let pendingReturnId = null;
let suppressReturnScroll = false;

function scrollMapIntoView() {
  document.querySelector(".map-wrap")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function scrollCardIntoView(id) {
  const card = listEl.querySelector(`[data-id="${id}"]`);
  if (!card) return;
  card.classList.add("active");
  card.scrollIntoView({ block: "center", behavior: "smooth" });
}

// On short phone maps, sit the pin below center so its popup fits above it
function flyTarget(latlng, zoom) {
  if (!isCompactLayout()) return latlng;
  return map.unproject(map.project(latlng, zoom).subtract([0, 90]), zoom);
}

function focusPlace(place, { fromList = false } = {}) {
  const marker = markers.get(place.id);
  if (!marker) return;

  pendingReturnId = place.id;
  highlightCard(place.id, { scroll: !isCompactLayout() });

  const showOnMap = () => {
    map.invalidateSize();
    map.flyTo(flyTarget(marker.getLatLng(), 16), 16, { duration: 0.8 });
    suppressReturnScroll = true;
    marker.openPopup();
    setTimeout(() => {
      suppressReturnScroll = false;
    }, 150);
  };

  if (isCompactLayout() && fromList) {
    scrollMapIntoView();
    setTimeout(showOnMap, 420);
  } else {
    showOnMap();
  }
}

PLACES.forEach((place) => {
  const marker = L.marker([place.lat, place.lng], { icon: makeIcon(place) })
    .bindPopup(popupHtml(place));
  marker.on("click", () => {
    pendingReturnId = place.id;
    highlightCard(place.id, { scroll: !isCompactLayout() });
  });
  markers.set(place.id, marker);
});

let lastPopupOpenAt = 0;
const mapWrapEl = document.querySelector(".map-wrap");
map.on("popupopen", () => {
  lastPopupOpenAt = Date.now();
  mapWrapEl.classList.add("popup-open");
});

map.on("popupclose", () => {
  mapWrapEl.classList.remove("popup-open");
  if (suppressReturnScroll || pendingReturnId == null || !isCompactLayout()) return;
  const id = pendingReturnId;
  const closedAt = Date.now();
  pendingReturnId = null;
  setTimeout(() => {
    // Another popup replaced this one, so stay on the map
    if (lastPopupOpenAt >= closedAt) return;
    scrollCardIntoView(id);
  }, 60);
});

map.getContainer().addEventListener("click", (e) => {
  const back = e.target.closest(".popup-back-list");
  if (!back) return;
  e.preventDefault();
  map.closePopup();
});

map.getContainer().addEventListener("click", (e) => {
  const link = e.target.closest(".popup-link");
  if (!link || !isCompactLayout() || pendingReturnId == null) return;
  const id = pendingReturnId;
  // After opening Google Maps, drop back to the list so browsing can continue
  setTimeout(() => {
    if (pendingReturnId === id) {
      pendingReturnId = null;
      map.closePopup();
      scrollCardIntoView(id);
    }
  }, 350);
});

/* — Theatre shows — */
const SHOW_KIND_EMOJI = { Musical: "🎭", Ballet: "🩰", Play: "📜", Spectacular: "✨" };
const theatreMarkers = new Map();

const theatreIcon = L.divIcon({
  className: "",
  html: `<div class="gg-marker theatre-marker"><span>🎭</span></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 28],
  popupAnchor: [0, -26],
});

function theatrePopupHtml(key) {
  const t = THEATRES[key];
  const seen = SHOWS.filter((show) => show.theatre === key);
  const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${t.name}, ${t.address}`)}`;
  return `<div class="popup-inner popup-theatre">
    <div class="popup-cat">🎭 Theatre</div>
    <h3>${t.name}</h3>
    <ul class="popup-shows">${seen.map((show) => `<li>${SHOW_KIND_EMOJI[show.kind]} ${show.title}</li>`).join("")}</ul>
    <div class="popup-location">${t.neighborhood}, New York City</div>
    <a class="popup-link" href="${gmaps}" target="_blank" rel="noopener">Open in Google Maps →</a>
    <button type="button" class="popup-back-shows">↑ Back to shows</button>
  </div>`;
}

Object.entries(THEATRES).forEach(([key, t]) => {
  const marker = L.marker([t.lat, t.lng], { icon: theatreIcon, zIndexOffset: 500 })
    .bindPopup(theatrePopupHtml(key))
    .addTo(map);
  marker.on("click", () => {
    pendingReturnId = null;
  });
  theatreMarkers.set(key, marker);
});

const showsToggle = document.getElementById("shows-toggle");
const showsPanel = document.getElementById("shows-panel");
const showsList = document.getElementById("shows-list");
document.getElementById("shows-count").textContent = SHOWS.length;

function setShowsPanel(open) {
  showsPanel.hidden = !open;
  showsToggle.classList.toggle("active", open);
  showsToggle.setAttribute("aria-expanded", String(open));
}

showsToggle.addEventListener("click", () => setShowsPanel(showsPanel.hidden));
document.getElementById("shows-close").addEventListener("click", () => setShowsPanel(false));

function focusTheatre(key) {
  const marker = theatreMarkers.get(key);
  if (!marker) return;
  pendingReturnId = null;
  if (isCompactLayout()) setShowsPanel(false);
  map.invalidateSize();
  map.flyTo(flyTarget(marker.getLatLng(), 16), 16, { duration: 0.8 });
  marker.openPopup();
}

SHOWS.forEach((show) => {
  const t = THEATRES[show.theatre];
  const li = document.createElement("li");
  li.className = "show-card";
  li.innerHTML = `<button type="button">
    <span class="show-title">${SHOW_KIND_EMOJI[show.kind]} ${show.title}</span>
    <span class="show-venue">${t.name} · ${t.neighborhood}</span>
  </button>`;
  li.querySelector("button").addEventListener("click", () => {
    showsList.querySelectorAll(".show-card").forEach((c) => c.classList.remove("active"));
    li.classList.add("active");
    focusTheatre(show.theatre);
  });
  showsList.appendChild(li);
});

map.getContainer().addEventListener("click", (e) => {
  if (!e.target.closest(".popup-back-shows")) return;
  e.preventDefault();
  map.closePopup();
  setShowsPanel(true);
});

/* — Museums — */
const museumMarkers = new Map();
const REGION_CITY = { dc: "Washington, DC", nyc: "New York City" };

const museumIcon = L.divIcon({
  className: "",
  html: `<div class="gg-marker museum-marker"><span>🏛️</span></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 28],
  popupAnchor: [0, -26],
});

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function museumPopupHtml(museum) {
  const gmaps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${museum.name}, ${museum.address}`)}`;
  return `<div class="popup-inner popup-museum">
    <div class="popup-cat">🏛️ Museum</div>
    <h3>${escapeHtml(museum.name)}</h3>
    <div class="popup-address">${escapeHtml(museum.address)}</div>
    <div class="popup-location">${escapeHtml(museum.neighborhood)}, ${REGION_CITY[museum.region]}</div>
    <a class="popup-link" href="${gmaps}" target="_blank" rel="noopener">Open in Google Maps →</a>
    <button type="button" class="popup-back-museums">↑ Back to museums</button>
  </div>`;
}

MUSEUMS.forEach((museum) => {
  const marker = L.marker([museum.lat, museum.lng], { icon: museumIcon, zIndexOffset: 500 })
    .bindPopup(museumPopupHtml(museum));
  marker.on("click", () => {
    pendingReturnId = null;
  });
  museumMarkers.set(museum.id, marker);
});

const museumsToggle = document.getElementById("museums-toggle");
const museumsPanel = document.getElementById("museums-panel");
const museumsList = document.getElementById("museums-list");
const museumsCount = document.getElementById("museums-count");
const museumsPanelSub = document.getElementById("museums-panel-sub");

function museumsForRegion(region = state.region) {
  if (region === "All") return MUSEUMS;
  return MUSEUMS.filter((museum) => museum.region === region);
}

function setMuseumsPanel(open) {
  museumsPanel.hidden = !open;
  museumsToggle.classList.toggle("active", open);
  museumsToggle.setAttribute("aria-expanded", String(open));
}

museumsToggle.addEventListener("click", () => {
  const opening = museumsPanel.hidden;
  if (opening) setShowsPanel(false);
  setMuseumsPanel(opening);
});
document.getElementById("museums-close").addEventListener("click", () => setMuseumsPanel(false));

showsToggle.addEventListener("click", () => {
  if (!showsPanel.hidden) setMuseumsPanel(false);
});

function focusMuseum(id) {
  const marker = museumMarkers.get(id);
  if (!marker) return;
  pendingReturnId = null;
  if (isCompactLayout()) setMuseumsPanel(false);
  map.invalidateSize();
  map.flyTo(flyTarget(marker.getLatLng(), 16), 16, { duration: 0.8 });
  marker.openPopup();
}

function renderMuseumsList() {
  const visible = museumsForRegion();
  museumsCount.textContent = visible.length;
  museumsPanelSub.textContent =
    state.region === "dc" ? "A day among the monuments in DC"
    : state.region === "nyc" ? "Galleries, ice cream, and city stories"
    : "Galleries and exhibits in DC and NYC";
  museumsList.innerHTML = "";
  visible.forEach((museum) => {
    const li = document.createElement("li");
    li.className = "museum-card";
    li.innerHTML = `<button type="button">
      <span class="museum-title">🏛️ ${escapeHtml(museum.name)}</span>
      <span class="museum-venue">${escapeHtml(museum.neighborhood)} · ${REGION_CITY[museum.region]}</span>
    </button>`;
    li.querySelector("button").addEventListener("click", () => {
      museumsList.querySelectorAll(".museum-card").forEach((c) => c.classList.remove("active"));
      li.classList.add("active");
      focusMuseum(museum.id);
    });
    museumsList.appendChild(li);
  });
}

function syncMuseumLayer() {
  const visible = museumsForRegion();
  const visibleIds = new Set(visible.map((museum) => museum.id));
  const showMuseums = visible.length > 0;
  museumsToggle.hidden = !showMuseums;
  mapWrapEl.classList.toggle("no-museums", !showMuseums);
  if (!showMuseums) setMuseumsPanel(false);

  museumMarkers.forEach((marker, id) => {
    const shouldShow = visibleIds.has(id);
    const onMap = map.hasLayer(marker);
    if (shouldShow && !onMap) marker.addTo(map);
    if (!shouldShow && onMap) {
      if (marker.isPopupOpen()) map.closePopup();
      map.removeLayer(marker);
    }
  });
  renderMuseumsList();
}

map.getContainer().addEventListener("click", (e) => {
  if (!e.target.closest(".popup-back-museums")) return;
  e.preventDefault();
  map.closePopup();
  setMuseumsPanel(true);
});

/* — Filters — */
const regions = [
  { id: "All", label: "Everywhere", emoji: "🗺️" },
  { id: "nyc", label: "New York City", emoji: "🗽" },
  { id: "mcminnville", label: "McMinnville", emoji: "🌲" },
  { id: "sf", label: "San Francisco Bay Area", emoji: "🌉" },
  { id: "la", label: "Los Angeles Area", emoji: "🌴" },
  { id: "sd", label: "San Diego Area", emoji: "☀️" },
  { id: "dc", label: "Washington, DC", emoji: "🏛️" },
  { id: "tampa", label: "Tampa", emoji: "🍊" },
  { id: "indiana", label: "Indiana", emoji: "🌽" },
  { id: "texas", label: "Texas", emoji: "🤠" },
];
const locationFiltersEl = document.getElementById("location-filters");

regions.forEach((region) => {
  const count = region.id === "All"
    ? PLACES.length
    : PLACES.filter((place) => place.region === region.id).length;
  const btn = document.createElement("button");
  btn.className = "location-chip" + (region.id === "All" ? " active" : "");
  btn.textContent = `${region.emoji} ${region.label} (${count})`;
  btn.addEventListener("click", () => {
    state.region = region.id;
    state.category = "All";
    locationFiltersEl.querySelectorAll(".location-chip").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    filtersEl.querySelectorAll(".filter-chip").forEach((b) => b.classList.remove("active"));
    filtersEl.querySelector(".filter-chip")?.classList.add("active");
    render();
    fitVisiblePlaces();
    syncMuseumLayer();
  });
  locationFiltersEl.appendChild(btn);
});

const categories = ["All", ...Object.keys(CATEGORY_STYLE).filter((c) => PLACES.some((p) => p.category === c))];
const filtersEl = document.getElementById("filters");

categories.forEach((cat) => {
  const btn = document.createElement("button");
  btn.className = "filter-chip" + (cat === "All" ? " active" : "");
  btn.textContent = cat === "All" ? "All the food" : `${styleFor(cat).emoji} ${cat}`;
  btn.addEventListener("click", () => {
    state.category = cat;
    filtersEl.querySelectorAll(".filter-chip").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    render();
    fitVisiblePlaces();
  });
  filtersEl.appendChild(btn);
});

document.getElementById("search").addEventListener("input", (e) => {
  state.search = e.target.value.trim().toLowerCase();
  render();
});

/* — List rendering — */
const listEl = document.getElementById("place-list");
const countEl = document.getElementById("results-count");

function visiblePlaces() {
  return PLACES.filter((p) => {
    const matchesRegion = state.region === "All" || p.region === state.region;
    const matchesCat = state.category === "All" || p.category === state.category;
    const matchesSearch =
      !state.search ||
      p.name.toLowerCase().includes(state.search) ||
      p.cuisine.toLowerCase().includes(state.search) ||
      p.location.toLowerCase().includes(state.search);
    return matchesRegion && matchesCat && matchesSearch;
  });
}

function render() {
  const visible = visiblePlaces();
  const visibleIds = new Set(visible.map((p) => p.id));

  markers.forEach((marker, id) => {
    const shouldShow = visibleIds.has(id);
    const onMap = map.hasLayer(marker);
    if (shouldShow && !onMap) marker.addTo(map);
    if (!shouldShow && onMap) map.removeLayer(marker);
  });

  const regionPlaces = state.region === "All"
    ? PLACES
    : PLACES.filter((place) => place.region === state.region);
  const regionLabel = regions.find((region) => region.id === state.region)?.label || "Everywhere";
  const regionPhrase = state.region === "All" ? "across the map" : `in ${regionLabel}`;
  countEl.textContent =
    visible.length === regionPlaces.length && state.category === "All" && !state.search
      ? `All ${visible.length} stops ${regionPhrase}`
      : `${visible.length} of ${regionPlaces.length} places ${regionPhrase}`;

  listEl.innerHTML = "";
  visible.forEach((place) => {
    const s = styleFor(place.category);
    const li = document.createElement("li");
    li.className = "place-card";
    li.dataset.id = place.id;
    li.innerHTML = `
      <div class="place-num">No. ${place.id}</div>
      <h3>${place.name}${michelinBadge(place)}</h3>
      <div class="place-meta"><span class="cat-dot" style="background:${s.color}"></span>${s.emoji} ${place.cuisine}</div>
      <div class="place-location">${place.location}</div>`;
    li.addEventListener("click", () => focusPlace(place, { fromList: true }));
    listEl.appendChild(li);
  });
}

function fitVisiblePlaces() {
  const visible = visiblePlaces();
  if (!visible.length) return;
  if (visible.length === 1) {
    map.flyTo([visible[0].lat, visible[0].lng], 15, { duration: 0.8 });
    return;
  }
  map.fitBounds(
    L.latLngBounds(visible.map((place) => [place.lat, place.lng])).pad(0.08),
    { animate: true }
  );
}

function highlightCard(id, { scroll = true } = {}) {
  listEl.querySelectorAll(".place-card").forEach((c) => c.classList.remove("active"));
  const card = listEl.querySelector(`[data-id="${id}"]`);
  if (!card) return;
  card.classList.add("active");
  if (scroll) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* — Rotating quotes — */
const quoteEl = document.getElementById("quote");
let quoteIdx = 0;
setInterval(() => {
  quoteIdx = (quoteIdx + 1) % QUOTES.length;
  quoteEl.style.opacity = 0;
  setTimeout(() => {
    quoteEl.innerHTML = QUOTES[quoteIdx];
    quoteEl.style.opacity = 1;
  }, 400);
}, 6000);

render();
fitVisiblePlaces();
syncMuseumLayer();
