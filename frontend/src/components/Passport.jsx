import { Award, Check, Compass, MapPinned, Stamp, Target, Ticket } from "lucide-react";
import { passportFor, progressFor } from "../services/travel";

export function PassportOverview({ history }) {
  const stats = passportFor(history);
  const milestones = [
    { label: "Primeiro passo", rule: "1 viagem planejada", done: stats.trips > 0, icon: Ticket },
    { label: "Explorador", rule: "3 destinos planejados", done: stats.destinations >= 3, icon: Compass },
    { label: "Colecionador de memórias", rule: "5 atrativos marcados", done: stats.experiences >= 5, icon: Stamp },
    { label: "Jornada completa", rule: "1 roteiro com todas as visitas", done: stats.completed > 0, icon: Award },
  ];
  return <section className="passport panel" id="passaporte" aria-labelledby="passport-title">
    <div className="passport-top"><span className="passport-emblem"><Stamp size={27}/></span><div><h2 id="passport-title">Seu passaporte de experiências</h2><p>Guarde suas descobertas, uma visita de cada vez.</p></div></div>
    <div className="passport-counts"><div><strong>{stats.trips}</strong><span>Roteiros salvos</span></div><div><strong>{stats.destinations}</strong><span>Destinos planejados</span></div><div><strong>{stats.experiences}</strong><span>Atrativos marcados</span></div></div>
    <div className="passport-milestones">{milestones.map(({label, rule, done, icon: Icon}) => <div key={label} className={"milestone " + (done ? "earned" : "")}><span className="stamp-circle"><Icon size={25}/></span><div><strong>{label}</strong><small>{rule}</small></div>{done && <Check size={18} aria-label="Concluído"/>}</div>)}</div>
    <p className="passport-note">O progresso é calculado a partir dos seus roteiros salvos e das visitas que você mesmo marca, não por GPS.</p>
  </section>;
}

export function TripChallenges({ trip, onVisit, visitBusy = false }) {
  const progress = progressFor(trip);
  const visits = new Set((trip.visitas || []).map(String));
  return <section className="panel challenges" aria-labelledby="challenge-heading">
    <div className="section-head compact"><div><span className="subheading"><Target size={17}/> Passaporte de viagem</span><h2 id="challenge-heading">Desafios do destino</h2><p>Marque as experiências que você já viveu.</p></div><div className="challenge-score"><strong>{progress.visited}/{progress.total}</strong><span>visitados</span></div></div>
    {progress.total > 0 ? <>
      <div className="progress-track" role="progressbar" aria-label="Progresso dos atrativos" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress.percentage}><span style={{ width: progress.percentage + "%" }}/></div>
      <div className="challenge-list">{trip.atrativos.map(a => <label key={a.id} className={"challenge-item " + (visits.has(String(a.id)) ? "checked" : "")}><span className="challenge-icon"><MapPinned size={21}/></span><span className="challenge-name"><strong>{a.nome}</strong><small>{visits.has(String(a.id)) ? "Visita marcada" : "A explorar"}</small></span><input type="checkbox" disabled={visitBusy} checked={visits.has(String(a.id))} onChange={() => onVisit(a.id)}/></label>)}</div>
      {progress.percentage === 100 && <div className="complete-message"><Award size={22}/><span>Jornada completa! Todas as experiências deste roteiro foram marcadas.</span></div>}
    </> : <div className="empty-inline">Este destino ainda não possui atrativos no catálogo. Você pode usar o guia e o mapa para planejar a viagem.</div>}
  </section>;
}
