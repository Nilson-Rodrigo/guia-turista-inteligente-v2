/** Curadoria visual local. Os atrativos, sabores e coordenadas vêm da API. */
export const PROFILES = [
  { name: "Cultural", label: "Cultura", group: "cultura", icon: "landmark", description: "Histórias, arquitetura e tradições." },
  { name: "Gastronômico", label: "Sabores", group: "sabores", icon: "utensils", description: "Conheça os sabores de cada lugar." },
  { name: "Ecoturismo / Aventura", label: "Aventura", group: "natureza", icon: "mountain", description: "Trilhas, paisagens e natureza." },
  { name: "Família", label: "Família", group: "litoral", icon: "users", description: "Momentos para compartilhar." },
  { name: "Romântico / Econômico", label: "A dois / econômico", group: "cultura", icon: "heart", description: "Descobertas no seu ritmo." },
];

export const GROUPS = [
  { key: "todos", label: "Todos" },
  { key: "natureza", label: "Natureza" },
  { key: "litoral", label: "Sol e água" },
  { key: "cultura", label: "Cultura" },
  { key: "sabores", label: "Gastronomia" },
];

export const normalize = (value = "") =>
  String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const editorial = {
  piripiri: { category: "natureza", tags: ["natureza", "sabores"], line: "Paisagens, história natural e sabores do Piauí." },
  teresina: { category: "sabores", tags: ["sabores", "cultura"], line: "Encontre rios, cultura urbana e comida regional." },
  parnaiba: { category: "litoral", tags: ["litoral", "natureza", "sabores"], line: "Explore a região do delta e os sabores da costa." },
  fortaleza: { category: "litoral", tags: ["litoral", "cultura", "sabores"], line: "Dias de sol, cultura e sabores cearenses." },
  "sao luis": { category: "cultura", tags: ["cultura", "litoral", "sabores"], line: "Arquitetura histórica, tradições e sabores do Maranhão." },
  recife: { category: "cultura", tags: ["cultura", "litoral", "sabores"], line: "Uma viagem entre arte, história e gastronomia." },
  salvador: { category: "cultura", tags: ["cultura", "litoral", "sabores"], line: "Descubra história, cultura e sabores da Bahia." },
  brasilia: { category: "cultura", tags: ["cultura", "sabores"], line: "Arquitetura e cultura no coração do Brasil." },
};

export function destinationInfo(destination) {
  const key = normalize(destination?.cidade);
  if (editorial[key]) return editorial[key];
  return {
    category: "natureza",
    tags: ["natureza", ...(destination?.gastronomia?.length ? ["sabores"] : [])],
    line: "Descubra os atrativos disponíveis no catálogo.",
  };
}

export function filterDestinations(destinations, category, query, profileName) {
  const preference = PROFILES.find((profile) => profile.name === profileName)?.group;
  const queryValue = normalize(query);
  const ranked = (destinations || []).map((destination) => {
    const info = destinationInfo(destination);
    return { ...destination, ...info, matching: info.category === preference ? 2 : info.tags.includes(preference) ? 1 : 0 };
  });
  return ranked.filter((d) =>
    (category === "todos" || d.tags.includes(category)) &&
    (!queryValue || normalize([d.cidade, d.uf, ...(d.atrativos || []), ...(d.gastronomia || [])].join(" ")).includes(queryValue))
  ).sort((a, b) => b.matching - a.matching);
}

export function progressFor(trip) {
  const attractions = new Set((trip?.atrativos || []).map((attraction) => String(attraction.id)));
  const visited = new Set((trip?.visitas || []).map(String).filter((id) => attractions.has(id)));
  const total = attractions.size;
  return { total, visited: visited.size, percentage: total ? Math.round(visited.size * 100 / total) : 0 };
}

export function passportFor(history) {
  const trips = history || [];
  const cities = new Set(trips.map((trip) => normalize(trip.destino)).filter(Boolean));
  const experiences = new Set();
  for (const trip of trips) {
    const ids = new Set((trip.visitas || []).map(String));
    for (const attraction of trip.atrativos || []) {
      if (ids.has(String(attraction.id))) experiences.add(normalize(trip.destino) + ":" + normalize(attraction.nome));
    }
  }
  return {
    trips: trips.length,
    destinations: cities.size,
    experiences: experiences.size,
    completed: trips.filter((trip) => {
      const progress = progressFor(trip);
      return progress.total > 0 && progress.visited === progress.total;
    }).length,
  };
}

export function minutesLabel(value) {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return value >= 60 ? Math.floor(value / 60) + "h " + value % 60 + "min" : value + " min";
}
