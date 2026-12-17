import { useState } from "react";
import { MapPin, ArrowUpRight, Search, Mountain, Waves, Landmark, Utensils, Users, Heart, Compass, ChevronRight } from "lucide-react";
import { filterDestinations, GROUPS, PROFILES } from "../services/travel";

const profileIcons = { landmark: Landmark, utensils: Utensils, mountain: Mountain, users: Users, heart: Heart };
const categoryIcons = { natureza: Mountain, litoral: Waves, cultura: Landmark, sabores: Utensils };
const categoryLabels = { natureza: "Natureza", litoral: "Sol e água", cultura: "Cultura", sabores: "Gastronomia" };

export function ProfilePicker({ value, onChange }) {
  return (
    <section className="profile-section" aria-labelledby="profile-title">
      <div className="section-head">
        <div><h2 id="profile-title">Qual é o seu jeito de viajar?</h2><p>Personalize as sugestões e o guia do seu roteiro.</p></div>
      </div>
      <div className="profile-grid">
        {PROFILES.map(profile => {
          const Icon = profileIcons[profile.icon];
          return <button type="button" key={profile.name} aria-pressed={value === profile.name} className={"profile-card" + (value === profile.name ? " active" : "")} onClick={() => onChange(profile.name)}><span className="profile-icon"><Icon size={23} strokeWidth={1.8}/></span><span><strong>{profile.label}</strong><small>{profile.description}</small></span><ChevronRight className="profile-chevron" size={16}/></button>;
        })}
      </div>
    </section>
  );
}

export default function ExploreCatalog({ destinations, profile, onChoose }) {
  const [category, setCategory] = useState("todos");
  const [query, setQuery] = useState("");
  const filtered = filterDestinations(destinations, category, query, profile);
  return (
    <section className="explore-section" id="explorar" aria-labelledby="explore-title">
      <div className="section-head">
        <div><h2 id="explore-title">Descubra seu próximo destino</h2><p>Uma seleção do catálogo, organizada pelo seu perfil de viagem.</p></div>
        <label className="catalog-search"><Search size={19} aria-hidden="true"/><input aria-label="Buscar destinos no catálogo" placeholder="Cidade, estado ou experiência" value={query} onChange={(event) => setQuery(event.target.value)}/></label>
      </div>
      <div className="filter-row" aria-label="Filtrar por experiência">
        {GROUPS.map(group => <button type="button" key={group.key} className={"filter-chip" + (category === group.key ? " active" : "")} aria-pressed={category === group.key} onClick={() => setCategory(group.key)}>{group.label}</button>)}
      </div>
      {filtered.length ? <>
        <div className="destination-grid">
          {filtered.map(d => {
            const CategoryIcon = categoryIcons[d.category] || Compass;
            return <article className="destination-card" key={d.cidade + "-" + d.uf}>
              <div className={"destination-image scene-" + d.category} aria-hidden="true"><span className="category-tag"><CategoryIcon size={14}/>{categoryLabels[d.category]}</span></div>
              <div className="destination-content">
                <div className="location-label"><MapPin size={14}/>{d.uf} · Brasil</div>
                <h3>{d.cidade}</h3>
                <p>{d.line}</p>
                {d.atrativos?.length > 0 && <div className="destination-attractions">{d.atrativos.slice(0, 2).join(" · ")}</div>}
                <button type="button" className="destination-action" onClick={() => onChoose(d)} aria-label={"Planejar viagem para " + d.cidade}>Explorar destino <ArrowUpRight size={17}/></button>
              </div>
            </article>;
          })}
        </div>
        <p className="image-note">Imagens ilustrativas por tipo de experiência. Atrativos e sabores do catálogo do Guia.</p>
      </> : <div className="empty-state"><Compass size={32}/><strong>{destinations?.length ? "Nenhum destino encontrado" : "Catálogo indisponível"}</strong><p>{destinations?.length ? "Experimente outro filtro ou termo de busca." : "Você ainda pode preencher o destino manualmente no planejador."}</p>{destinations?.length > 0 && <button className="secondary-button" onClick={() => { setCategory("todos"); setQuery(""); }}>Limpar filtros</button>}</div>}
    </section>
  );
}
