import { ArrowRight, CalendarDays, CarFront, Clock3, CloudSun, Download, Fuel, MapPinned, Mountain, Navigation, Sparkles, Thermometer, Users, Utensils, Wallet, Wind } from "lucide-react";
import MapaRota from "./MapaRota";
import { TripChallenges } from "./Passport";
import { minutesLabel } from "../services/travel";
import ReactMarkdown from "react-markdown";
import { Children } from "react";

const money = n => Number(n).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });

export default function TripDetails({ trip, mapa, cost, routes, routeIndex, onRouteChange, guia, guideLoading, onGuide, onVisit, visitBusy, onGpx, onShare }) {
  const climate = trip.clima || {};
  const routeAvailable = !!mapa?.geometria?.length;
  return <section className="trip-section" id="roteiro" aria-label="Seu roteiro de viagem">
    <div className="trip-header">
      <div><span className="subheading"><MapPinned size={18}/> Seu roteiro personalizado</span><h2>{trip.destino}</h2><div className="trip-route-name"><span>{trip.origem}</span><ArrowRight size={18}/><span>{trip.destino}</span></div>
        <div className="trip-tags"><span><CalendarDays size={15}/>{trip.dias_estadia} {trip.dias_estadia === 1 ? "dia" : "dias"}</span><span><CarFront size={15}/> Viagem de carro</span><span>{trip.estilo_viagem}</span></div>
      </div><button className="secondary-button" onClick={onShare}>Compartilhar WhatsApp <ArrowRight size={16}/></button>
    </div>
    <div className="trip-layout">
      <section className="panel map-panel" aria-label="Mapa e navegação">
        <div className="section-head compact"><div><h3>O caminho até lá</h3><p>Confira o percurso e as alternativas disponíveis.</p></div><Navigation size={24} className="accent-icon"/></div>
        {routes.length > 1 && <label className="route-select">Rota<select value={routeIndex} onChange={e => onRouteChange(Number(e.target.value))}>{routes.map((r,i)=><option key={i} value={i}>Sugestão {i+1}: {r.distancia_km} km · {r.duracao_minutos} min</option>)}</select></label>}
        {mapa ? <MapaRota rota={mapa}/> : <div className="map-loading" role="status"><span className="spinner"/> Carregando percurso...</div>}
        {!routeAvailable && mapa && <p className="muted">A geometria não foi disponibilizada pelo serviço de rotas.</p>}
        <div className="route-summary"><div><Navigation size={18}/><span>Distância<strong>{mapa?.distancia_km > 0 ? mapa.distancia_km.toLocaleString("pt-BR", {maximumFractionDigits:1}) + " km" : trip.percurso?.distancia || "—"}</strong></span></div><div><Clock3 size={18}/><span>Tempo de direção<strong>{mapa?.duracao_minutos > 0 ? minutesLabel(mapa.duracao_minutos) : trip.percurso?.tempo || "—"}</strong></span></div><div><Fuel size={18}/><span>Paradas estimadas<strong>{mapa?.paradas?.length ?? "—"}</strong></span></div></div>
        <p className="disclaimer">Paradas projetadas com reserva de 18%; não representam postos verificados. Confirme as condições antes de viajar.</p>
        <div className="actions"><a className="secondary-button" target="_blank" rel="noreferrer" href={"https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(trip.origem)+"&destination="+encodeURIComponent(trip.destino)+"&travelmode=driving"}>Abrir no Google Maps <Navigation size={16}/></a><button className="secondary-button" disabled={!routeAvailable} onClick={onGpx}><Download size={16}/> Baixar GPX</button></div>
        <details className="topography"><summary><Mountain size={18}/> Topografia e relevo</summary>
          {mapa?.altimetria?.disponivel ? <><p>Subidas: {mapa.altimetria.ganho_subida_m} m · Descidas: {mapa.altimetria.perda_descida_m} m · Máxima: {mapa.altimetria.altitude_maxima_m} m · Desnível líquido: {mapa.altimetria.desnivel_liquido_m} m</p><p>Ajuste estimado no consumo: +{mapa.altimetria.penalizacao_consumo_percentual}%</p><svg className="elevation-profile" viewBox="0 0 500 100" role="img" aria-label="Perfil de elevação"><polyline fill="none" stroke="currentColor" strokeWidth="3" points={(mapa.altimetria.elevacoes_m || []).map((v,i,a)=>((i*500)/Math.max(1,a.length-1))+","+(95-((v-Math.min(...a))*85)/Math.max(1,Math.max(...a)-Math.min(...a)))).join(" ")}/></svg></> : <p>Dados indisponíveis; cálculo sem ajuste de relevo.</p>}
        </details>
      </section>
      <aside className="trip-aside">
        <section className="panel weather-card"><span className="subheading"><CloudSun size={19}/> Clima no destino</span><strong className="temperature">{climate.temperatura || "N/D"}</strong><div className="weather-detail"><Thermometer size={16}/> Sensação {climate.sensacao || "N/D"}</div><div className="weather-detail"><Wind size={16}/> Vento {climate.vento || "N/D"}</div><p className="disclaimer">Condições fornecidas pelo serviço de clima.</p></section>
        <section className="panel budget-card"><span className="subheading"><Wallet size={18}/> Orçamento da estrada</span>{cost ? <><strong className="budget-value">{money(cost.custo_total)}</strong><span className="muted">Custo total estimado da rota</span><div className="budget-row"><span><Users size={16}/> Por pessoa</span><strong>{money(cost.custo_por_passageiro)}</strong></div><div className="budget-row"><span><Fuel size={16}/> Autonomia</span><strong>{cost.autonomia_por_carga} km</strong></div><p className="disclaimer">Combustível/energia e pedágios informados; não inclui hospedagem e atrações.</p></> : <p>O cálculo aparece quando a distância da rota estiver disponível.</p>}</section>
      </aside>
    </div>
    <div className="experiences-layout">
      <TripChallenges trip={trip} onVisit={onVisit} visitBusy={visitBusy}/>
      <section className="panel food-card">
        <div className="food-image scene-sabores" aria-hidden="true"/>
        <div><span className="subheading"><Utensils size={17}/> Gastronomia</span><h2>Sabores para descobrir</h2><div className="food-list">{(trip.gastronomia || []).map(item => <span key={item}>{item}</span>)}</div>{!trip.gastronomia?.length && <p>Sem sugestões gastronômicas no catálogo deste destino.</p>}<p className="disclaimer">Sugestões do catálogo local · imagem ilustrativa.</p></div>
      </section>
    </div>
    <section className="panel guide-section"><div className="guide-heading"><span className="guide-icon"><Sparkles size={27}/></span><div><h2>Guia inteligente para sua viagem</h2><p>Receba sugestões conforme o destino, os dias de estadia e o seu perfil.</p></div><button className="primary-button" disabled={guideLoading} onClick={onGuide}>{guideLoading ? <><span className="spinner"/> Gerando…</> : <>Gerar guia com IA <Sparkles size={17}/></>}</button></div>
      <article className="guide-panel" aria-live="polite">
  <ReactMarkdown
    skipHtml
    disallowedElements={["img"]}
    components={{
      a: ({ href, children }) => {
        const nome = Children.toArray(children)
          .filter(item => typeof item === "string")
          .join("")
          .trim();

        if (href !== "mapa" || !nome) {
          return <span>{children}</span>;
        }

        const local = `${nome}, ${trip.destino}, Brasil`;

        const url =
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(local);

        return (
          <a
            className="guide-location-link"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MapPinned size={16} />
            {children}
            <ArrowRight size={14} />
          </a>
        );
      }
    }}
  >
    {guia}
  </ReactMarkdown>
</article><p className="disclaimer">Conteúdo gerado por IA quando configurada. Confira as informações locais antes da viagem.</p>
    </section>
  </section>;
}
