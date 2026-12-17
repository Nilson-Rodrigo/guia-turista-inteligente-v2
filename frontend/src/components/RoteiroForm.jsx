import { ArrowRight, CarFront, CalendarDays, Compass, LocateFixed, Route, Users, Wallet } from "lucide-react";
import { PROFILES } from "../services/travel";

export const initialForm = {
  origem_cidade: "", origem_uf: "PI", destino_cidade: "", destino_uf: "PI",
  dias_estadia: 2, estilo_viagem: "Cultural", propulsao: "combustao",
  consumo_medio: 12, capacidade_tanque: 50, preco_combustivel: 6,
  eficiencia_kwh: 6, capacidade_bateria: 60, preco_kwh: 1, pedagios: 0, passageiros: 1,
};

const states = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

export default function RoteiroForm({ form, setForm, loading, onSubmit, sugestoes = [], onGPS }) {
  const change = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const number = (key, label, min = 0.01, max = 10000) => (
    <label key={key}>{label}<input type="number" min={min} max={max}
      step={key === "passageiros" || key === "dias_estadia" ? 1 : 0.01}
      required value={form[key]} onChange={e => change(key, e.target.value === "" ? "" : Number(e.target.value))}/></label>
  );
  return (
    <form id="planejar" className="planner panel" onSubmit={onSubmit} onInvalidCapture={event => {
      const details = event.target.closest("details");
      if (details) details.open = true;
    }}>
      <div className="section-head compact"><div><span className="subheading"><Route size={18}/> Seu próximo caminho</span><h2>Planejar viagem</h2><p>Escolha a rota, o seu estilo e as condições da estrada.</p></div><span className="planner-symbol"><Compass size={31} strokeWidth={1.35}/></span></div>
      <div className="route-fields">
        {["origem","destino"].map((tipo) => <div className="city-fields" key={tipo}>
          <label>{tipo === "origem" ? "Origem" : "Destino"}<input list="cidades" placeholder={tipo === "origem" ? "De onde você sai?" : "Para onde vamos?"} required minLength={2} maxLength={80} value={form[tipo+"_cidade"]} onChange={e => {
            const match = sugestoes.find(d => d.cidade.toLowerCase() === e.target.value.toLowerCase());
            setForm(f => ({...f, [tipo+"_cidade"]:e.target.value, ...(match ? { [tipo+"_uf"]:match.uf } : {})}));
          }}/></label>
          <label>UF<select aria-label={tipo === "origem" ? "UF da origem" : "UF do destino"} value={form[tipo+"_uf"]} onChange={e => change(tipo+"_uf",e.target.value)}>{states.map(u=><option key={u}>{u}</option>)}</select></label>
        </div>)}
        <span className="route-divider"><ArrowRight size={21}/></span>
      </div>
      <datalist id="cidades">{sugestoes.map(d => <option key={d.cidade+d.uf} value={d.cidade}>{d.uf}</option>)}</datalist>
      <div className="form-grid journey-fields">
        <div className="field-wrap"><CalendarDays size={16}/>{number("dias_estadia","Dias de viagem",1,5)}</div>
        <div className="field-wrap"><Users size={16}/>{number("passageiros","Passageiros",1,8)}</div>
        <label>Perfil<select value={form.estilo_viagem} onChange={e=>change("estilo_viagem",e.target.value)}>{PROFILES.map(p=><option key={p.name}>{p.name}</option>)}</select></label>
        <label>Veículo<select value={form.propulsao} onChange={e=>change("propulsao",e.target.value)}><option value="combustao">Combustão</option><option value="eletrico">100% elétrico</option></select></label>
      </div>
      <details className="vehicle-details">
        <summary><span><CarFront size={19}/> Personalizar custos e veículo</span><span className="vehicle-summary">{form.propulsao === "combustao" ? "Combustão" : "Elétrico"}</span></summary>
        <div className="form-grid">
          {form.propulsao==="combustao" ? <>{number("consumo_medio","Consumo (km/l)")}{number("capacidade_tanque","Tanque (litros)")}{number("preco_combustivel","Preço por litro (R$)")}</> : <>{number("eficiencia_kwh","Eficiência (km/kWh)")}{number("capacidade_bateria","Bateria (kWh)")}{number("preco_kwh","Preço por kWh (R$)")}</>}
          {number("pedagios","Pedágios estimados (R$)",0)}
        </div><p className="muted"><Wallet size={15}/> Pedágios informados por você; os custos são estimativas.</p>
      </details>
      <div className="planner-actions"><button type="button" className="secondary-button gps-button" onClick={onGPS}><LocateFixed size={18}/> Usar GPS para sugerir destinos acima de 400 km</button>
        <button type="submit" className="primary-button" disabled={loading}>{loading ? <><span className="spinner"/> Planejando…</> : <>Gerar roteiro <ArrowRight size={19}/></>}</button></div>
    </form>
  );
}
