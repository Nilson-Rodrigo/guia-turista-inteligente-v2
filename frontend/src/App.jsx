import { useEffect, useRef, useState } from "react";
import { api, streamGuia } from "./services/api";
import { getCurrentPosition, haversineKm } from "./services/geolocation";
import RoteiroForm, { initialForm } from "./components/RoteiroForm";
import { ArrowDown, ArrowRight, Compass, MapPin, Moon, Sun, ChevronDown, UserRound, LogOut, RefreshCw, Route, Globe2, Trash2, ArrowUpRight, AlertCircle, WifiOff, MapPinned, Stamp, CalendarDays, X } from "lucide-react";
import ExploreCatalog, { ProfilePicker } from "./components/ExploreCatalog";
import { PassportOverview } from "./components/Passport";
import TripDetails from "./components/TripDetails";
import { passportFor, progressFor } from "./services/travel";
import { useNetworkStatus } from "./hooks/useNetworkStatus";
const ROOT = "/api/v1/roteiros";
export default function App() {
  const [user, setUser] = useState(null),
    [form, setForm] = useState(initialForm),
    [history, setHistory] = useState([]),
    [selected, setSelected] = useState(null),
    [mapa, setMapa] = useState(null),
    [cost, setCost] = useState(null),
    [guia, setGuia] = useState(""),
    [loading, setLoading] = useState(false),
    [guideLoading, setGuideLoading] = useState(false),
    [error, setError] = useState(""),
    [destinos, setDestinos] = useState([]),
    [suggestions, setSuggestions] = useState([]),
    [tele, setTele] = useState(null),
    [dark, setDark] = useState(localStorage.getItem("theme") === "dark"),
    [saved, setSaved] = useState(null),
    [remaining, setRemaining] = useState(0);
  const [googleId, setGoogleId] = useState(import.meta.env.VITE_GOOGLE_CLIENT_ID || "");
  const [register, setRegister] = useState(false);
  const [credentials, setCredentials] = useState({ nome: "", email: "", senha: "" });
  const [authBusy, setAuthBusy] = useState(false);
  const [visitBusy, setVisitBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const googleButton = useRef(null),
    streamController = useRef(null),
    online = useNetworkStatus();
  const [routes, setRoutes] = useState([]),
    [routeIndex, setRouteIndex] = useState(0),
    [vehicle, setVehicle] = useState(initialForm);
  function clear() {
    streamController.current?.abort();
    setHistory([]);
    setSuggestions([]);
    setTele(null);
    setPendingDelete(null);
    setRoutes([]);
    setRouteIndex(0);
    setSelected(null);
    setMapa(null);
    setCost(null);
    setGuia("");
  }
  function activate(u) {
    clear();
    setUser(u);
    sessionStorage.setItem("guia_user", JSON.stringify(u));
  }
  async function loadHistory(u = user) {
    if (u) setHistory(await api(ROOT, { user: u }));
  }
  function sessionFrom(r) {
    return { ...r.usuario, accessToken: r.access_token, expiresAt: Date.now() + r.expires_in * 1000 };
  }
  function saveAccount(r) {
    const account = sessionFrom(r);
    sessionStorage.setItem("guia_account", JSON.stringify(account));
    setSaved(account);
    activate(account);
  }
  async function localLogin(event) {
    event.preventDefault();
    setAuthBusy(true);
    setError("");
    try {
      const { email, senha, nome } = credentials;
      const result = await api("/api/v1/auth/" + (register ? "register" : "login"), {
        method: "POST", body: register ? { nome, email, senha } : { email, senha },
      });
      saveAccount(result);
      setCredentials({ nome: "", email: "", senha: "" });
    } catch (e) {
      setError(e.message);
    } finally {
      setAuthBusy(false);
    }
  }
  async function visitor() {
    try {
      const r = await api("/api/v1/auth/demo", { method: "POST" });
      activate(sessionFrom(r));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    let cancelled = false;
    localStorage.removeItem("guia_user");
    localStorage.removeItem("guia_google");
    if (!googleId) api("/api/v1/auth/config").then(c => { if (!cancelled && c.google_client_id) setGoogleId(c.google_client_id); }).catch(() => {});
    try {
      const stored = JSON.parse(sessionStorage.getItem("guia_user") || "null");
      setSaved(JSON.parse(sessionStorage.getItem("guia_account") || "null"));
      if (stored)
        api("/api/v1/auth/me", { user: stored })
          .then(() => {
            if (!cancelled) setUser(stored);
          })
          .catch(() => sessionStorage.removeItem("guia_user"));
    } catch {
      sessionStorage.removeItem("guia_user");
    }
    return () => {
      cancelled = true;
      streamController.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!user) return;
    loadHistory(user).catch((e) => setError(e.message));
    api(ROOT + "/destinos", { user })
      .then(setDestinos)
      .catch((e) => setError(e.message));
  }, [user]);
  useEffect(() => {
    if (!user) return;
    const update = () => {
      const delta = (user.expiresAt || 0) - Date.now();
      setRemaining(Math.max(0, delta));
      if (delta <= 0) {
        clear();
        setUser(null);
        sessionStorage.removeItem("guia_user");
        setError("Sessão expirada. Entre novamente.");
      }
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [user]);
  useEffect(() => {
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const id = googleId;
    if (!id || user) return;
    let disposed = false;
    const setup = () => {
      if (disposed || !googleButton.current) return;
      window.google.accounts.id.initialize({
        client_id: id,
        callback: async ({ credential }) => {
          try {
            const r = await api("/api/v1/auth/google", {
              method: "POST",
              body: { credential },
            });
            saveAccount(r);
          } catch (e) {
            setError(e.message);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: "outline",
        size: "large",
      });
    };
    if (window.google?.accounts) setup();
    else {
      let script = document.getElementById("google-identity");
      if (!script) {
        script = document.createElement("script");
        script.id = "google-identity";
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", setup);
      return () => {
        disposed = true;
        script.removeEventListener("load", setup);
      };
    }
    return () => {
      disposed = true;
    };
  }, [user, googleId]);
  async function gps() {
    try {
      const position = await getCurrentPosition();
      const items = destinos
        .map((d) => ({ ...d, distance: haversineKm(position, d) }))
        .filter((d) => d.distance > 400)
        .sort((a, b) => a.distance - b.distance)
        .slice(0, 4);
      setSuggestions(items);
      if (items.length) requestAnimationFrame(() => document.getElementById("sugestoes-gps")?.scrollIntoView?.({behavior:"smooth",block:"start"}));
      if (!items.length)
        setError("Nenhum destino do catálogo atende ao filtro.");
    } catch (e) {
      setError(e.message);
    }
  }
  async function applyRoute(route, v) {
    if (route.altimetria?.pendente) {
      route = {
        ...route,
        altimetria: await api(ROOT + "/altimetria", {
          method: "POST",
          user,
          body: { geometria: route.geometria },
        }),
      };
    }
    setMapa(route);
    if (!route.distancia_km) {
      setCost(null);
      return;
    }
    const c = await api(ROOT + "/custos", {
      method: "POST",
      user,
      body: {
        ...v,
        distancia_km: route.distancia_km,
        penalizacao_percentual:
          route.altimetria?.penalizacao_consumo_percentual || 0,
      },
    });
    setCost(c);
    const interval = c.autonomia_por_carga * 0.82,
      paradas = [];
    for (let km = interval; Number.isFinite(interval) && interval > 0 && km < route.distancia_km; km += interval)
      paradas.push({ progresso_km: Math.round(km) });
    setMapa({ ...route, paradas });
  }
  async function showTrip(trip, v = vehicle) {
    streamController.current?.abort();
    setGuia("");
    setSelected(trip);
    setRoutes([]);
    setRouteIndex(0);
    setCost(null);
    setMapa(null);
    const data = await api(ROOT + "/mapa-rota", {
      method: "POST",
      user,
      body: {
        origem_latitude: trip.origem_coordenadas[0],
        origem_longitude: trip.origem_coordenadas[1],
        destino_latitude: trip.destino_coordenadas[0],
        destino_longitude: trip.destino_coordenadas[1],
        autonomia_km:
          v.propulsao === "eletrico"
            ? v.capacidade_bateria * v.eficiencia_kwh
            : v.capacidade_tanque * v.consumo_medio,
      },
    });
    const all = [
      data,
      ...data.rotas_alternativas.map((r) => ({
        ...r,
        altimetria: { disponivel: false, pendente: true },
        paradas: [],
      })),
    ];
    setRoutes(all);
    setRouteIndex(0);
    await applyRoute(data, v);
  }
  async function submit(e) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    const start = performance.now();
    try {
      setVehicle({ ...form });
      const response = await api(ROOT + "/planejar", {
        method: "POST",
        user,
        body: Object.fromEntries(["origem_cidade", "origem_uf", "destino_cidade", "destino_uf", "dias_estadia", "estilo_viagem"].map(key => [key, form[key]])),
        raw: true,
      });
      const trip = await response.json();
      await showTrip(trip, form);
      await loadHistory();
      requestAnimationFrame(() => document.getElementById("roteiro")?.scrollIntoView?.({behavior:"smooth",block:"start"}));
      const stats = await api("/api/v1/telemetria/resumo", { user });
      setTele({
        ...stats,
        latency: response.headers.get("X-Process-Time"),
        requestId: response.headers.get("X-Request-ID"),
        total: Math.round(performance.now() - start),
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  async function guide() {
    streamController.current?.abort();
    const controller = new AbortController();
    streamController.current = controller;
    setGuia("");
    setGuideLoading(true);
    try {
      await streamGuia(
        {
          destino: selected.destino,
          dias_estadia: selected.dias_estadia,
          estilo_viagem: selected.estilo_viagem,
          clima_info: selected.clima,
          atrativos: selected.atrativos,
          gastronomia: selected.gastronomia,
        },
        user,
        (c) => setGuia((t) => t + c),
        controller.signal,
      );
    } catch (e) {
      if (e.name !== "AbortError") setError(e.message);
    } finally {
      if (streamController.current === controller) setGuideLoading(false);
    }
  }
  async function visited(id) {
    if (visitBusy) return;
    setVisitBusy(true);
    try {
      const visits = selected.visitas.includes(id)
        ? selected.visitas.filter((v) => v !== id)
        : [...selected.visitas, id];
      const trip = await api(ROOT + "/" + selected.id + "/visitas", {
        method: "PATCH",
        user,
        body: { visitas: visits },
      });
      setSelected(trip);
      await loadHistory();
    } catch (e) {
      setError(e.message);
    } finally { setVisitBusy(false); }
  }
  async function gpx() {
    try {
      const r = await api(ROOT + "/exportar/gpx", {
        method: "POST",
        user,
        body: { ...selected, geometria: mapa.geometria },
        raw: true,
      });
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = "roteiro.gpx";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message);
    }
  }
  async function share() {
    try {
      const r = await api(ROOT + "/compartilhar", {
        method: "POST",
        user,
        body: { canal: "whatsapp", roteiro: selected },
      });
      window.open(r.link, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(e.message);
    }
  }
  async function restore() {
    try {
      await api("/api/v1/auth/me", { user: saved });
      activate(saved);
    } catch {
      setError("Entre novamente para restaurar a conta.");
    }
  }
  async function renew() {
    try {
      const result = await api("/api/v1/auth/refresh_token", { method: "POST", user });
      const renewed = sessionFrom(result);
      setUser(renewed);
      setSaved(renewed);
      sessionStorage.setItem("guia_user", JSON.stringify(renewed));
      sessionStorage.setItem("guia_account", JSON.stringify(renewed));
    } catch (e) {
      setError(e.message);
    }
  }
  async function logout() {
    try {
      await api("/api/v1/auth/logout", { method: "POST", user });

    } catch {}
    if (saved && saved.accessToken !== user.accessToken) {
      try { await api("/api/v1/auth/logout", { method: "POST", user: saved }); } catch {}
    }
    clear();
    setUser(null);
    setSaved(null);
    sessionStorage.removeItem("guia_user");
    sessionStorage.removeItem("guia_account");
  }
  function chooseDestination(d) {
    setForm(f => ({ ...f, destino_cidade: d.cidade, destino_uf: d.uf }));
    requestAnimationFrame(() => document.getElementById("planejar")?.scrollIntoView?.({behavior:"smooth",block:"start"}));
  }
  async function openSaved(trip) {
    setLoading(true);
    setError("");
    try {
      await showTrip(trip);
      requestAnimationFrame(() => document.getElementById("roteiro")?.scrollIntoView?.({behavior:"smooth",block:"start"}));
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }
  async function removeSaved(trip) {
    try {
      await api(ROOT+"/"+trip.id, {method:"DELETE", user});
      if (selected?.id === trip.id) { setSelected(null); streamController.current?.abort(); }
      await loadHistory();
    } catch (e) { setError(e.message); }
    finally { setPendingDelete(null); }
  }
  return (
    <div className={dark ? "app dark" : "app"}>
      <header className="site-header" id="inicio">
        <div className="topbar">
          <a className="brand" href="#inicio" aria-label="Guia do Turista, início"><span className="brand-mark"><Compass size={29} strokeWidth={1.9}/></span><span>Guia do <strong>Turista</strong></span></a>
          {user && <nav className="main-nav" aria-label="Navegação principal"><a href="#explorar">Explorar</a><a href="#planejar">Planejar</a><a href="#viagens">Minhas viagens</a><a href="#passaporte">Passaporte</a></nav>}
          <div className="header-actions">
            <button className="icon-button" onClick={() => setDark(!dark)} aria-label="Alternar tema" title={dark ? "Tema claro" : "Tema escuro"}>{dark ? <Sun size={20}/> : <Moon size={20}/>}</button>
            {user ? <details className="account-menu"><summary><span className="user-avatar"><UserRound size={18}/></span><span className="account-name">{user.nome}</span><ChevronDown size={16}/></summary>
              <div className="account-popover">
                <div className="account-info"><strong>{user.visitante ? "Sessão visitante" : "Minha conta"}</strong><small>{Math.ceil(remaining/60000)} min restantes</small></div>
                {!user.visitante && <><button onClick={renew}><RefreshCw size={17}/> Renovar sessão</button><button onClick={visitor}><UserRound size={17}/> Usar como visitante</button></>}
                {user.visitante && saved && <button onClick={restore}><UserRound size={17}/> Voltar para {saved.nome}</button>}
                <button onClick={logout}><LogOut size={17}/> Sair</button>
              </div></details> : <a className="header-login" href="#entrar">Entrar <ArrowRight size={17}/></a>}
          </div>
        </div>
      </header>
      <main className="content">
        {error && <div className="error" role="alert"><AlertCircle size={21}/><span>{error}</span><button className="icon-button" aria-label="Fechar mensagem" onClick={() => setError("")}><X size={18}/></button></div>}
        {!online && <div className="offline" role="status"><WifiOff size={18}/> Você está offline. Algumas informações podem ficar indisponíveis.</div>}
        {!user ? <>
          <section className="login-layout" id="entrar">
            <div className="login-hero visual-hero"><div className="login-hero-content">
              <span className="hero-kicker"><Compass size={18}/> Uma viagem de cada vez</span>
              <h1>O Brasil<br/> espera por <em>você.</em></h1>
              <p>Explore destinos, monte rotas, descubra atrativos e transforme cada parada em uma memória.</p>
              <div className="auth-benefits"><span><Route size={19}/> Roteiros personalizados</span><span><MapPinned size={19}/> Experiências locais</span><span><Stamp size={19}/> Passaporte de viagem</span></div>
            </div><span className="photo-credit">Paisagem ilustrativa inspirada no Nordeste brasileiro</span></div>
            <div className="auth-panel">
              <div className="auth-symbol"><Compass size={30}/></div>
              <h2>{register ? "Sua aventura começa aqui" : "Bem-vindo, viajante!"}</h2>
              <p>{register ? "Crie uma conta para guardar suas viagens." : "Entre para planejar, descobrir e registrar suas viagens."}</p>
              <form className="auth-form" onSubmit={localLogin} aria-label={register ? "Cadastro" : "Login"}>
                {register && <label>Nome<input required minLength={2} maxLength={120} autoComplete="name" placeholder="Seu nome" value={credentials.nome} onChange={e => setCredentials({...credentials,nome:e.target.value})}/></label>}
                <label>E-mail<input required type="email" autoComplete="email" placeholder="voce@email.com" value={credentials.email} onChange={e => setCredentials({...credentials,email:e.target.value})}/></label>
                <label>Senha<input required type="password" minLength={register?8:1} maxLength={128} autoComplete={register?"new-password":"current-password"} placeholder={register?"Mínimo de 8 caracteres":"Sua senha"} value={credentials.senha} onChange={e=>setCredentials({...credentials,senha:e.target.value})}/></label>
                <button className="primary-button auth-primary" disabled={authBusy} type="submit">{authBusy ? "Aguarde..." : register ? "Cadastrar" : "Entrar"} <ArrowRight size={19}/></button>
              </form>
              <p className="auth-toggle">{register ? "Já tem uma conta?" : "Ainda não tem conta?"} <button type="button" className="text-button" onClick={() => setRegister(!register)}>{register?"Já tenho conta":"Criar conta"}</button></p>
              <div className="divider"><span>ou explore sem cadastro</span></div>
              <button className="secondary-button visitor-button" onClick={visitor}><Globe2 size={20}/> Entrar como visitante <ArrowRight size={17}/></button>
              <div className="google-holder" ref={googleButton}/>
            </div>
          </section>
          <section className="login-highlights" aria-label="O que você pode explorar">
            <article><span className="login-highlight-image scene-natureza"/><div><h3>Natureza e aventura</h3><p>Encontre novos caminhos.</p></div></article>
            <article><span className="login-highlight-image scene-cultura"/><div><h3>Cultura e história</h3><p>Conheça a identidade de cada lugar.</p></div></article>
            <article><span className="login-highlight-image scene-sabores"/><div><h3>Sabores brasileiros</h3><p>Viaje também pela gastronomia.</p></div></article>
          </section>
        </> : <>
          <section className="hero visual-hero"><div className="hero-content">
            <span className="hero-kicker"><MapPin size={18}/> Explore o Brasil, do seu jeito</span>
            <h1>Sua próxima<br/> <em>aventura</em> começa aqui.</h1>
            <p>Descubra destinos que combinam com você. Planeje a estrada, viva experiências e registre suas descobertas.</p>
            <div className="hero-actions"><a className="hero-primary" href="#planejar">Planejar minha viagem <ArrowRight size={20}/></a><a className="hero-secondary" href="#explorar">Descobrir destinos <ArrowDown size={18}/></a></div>
          </div><span className="photo-credit">Paisagem ilustrativa inspirada no Nordeste brasileiro</span></section>
          <div className="quick-summary"><div><Route size={20}/><span><strong>{history.length}</strong> {history.length===1?"roteiro salvo":"roteiros salvos"}</span></div><div><Stamp size={20}/><span><strong>{passportFor(history).experiences}</strong> atrativos marcados</span></div><a href="#passaporte">Ver meu passaporte <ArrowUpRight size={17}/></a></div>
          <RoteiroForm form={form} setForm={setForm} loading={loading} onSubmit={submit} onGPS={gps} sugestoes={destinos}/>
          {suggestions.length > 0 && <section id="sugestoes-gps" className="panel gps-suggestions"><div className="section-head compact"><div><h2>Destinos a mais de 400 km</h2><p>Distâncias em linha reta, calculadas a partir do GPS.</p></div></div><div>{suggestions.map(d=><button className="secondary-button" key={d.cidade+d.uf} onClick={()=>chooseDestination(d)}><MapPin size={17}/>{d.cidade} / {d.uf} · {Math.round(d.distance)} km <ArrowRight size={16}/></button>)}</div></section>}
          {selected && <TripDetails trip={selected} mapa={mapa} cost={cost} routes={routes} routeIndex={routeIndex} onRouteChange={async index => {setRouteIndex(index);try{await applyRoute(routes[index],vehicle);}catch(err){setError(err.message);}}} guia={guia} guideLoading={guideLoading} onGuide={guide} onVisit={visited} visitBusy={visitBusy} onGpx={gpx} onShare={share}/>}
          <ProfilePicker value={form.estilo_viagem} onChange={value=>setForm(f=>({...f,estilo_viagem:value}))}/>
          <ExploreCatalog destinations={destinos} profile={form.estilo_viagem} onChoose={chooseDestination}/>
          <PassportOverview history={history}/>
          <section id="viagens" className="history-section" aria-labelledby="history-heading">
            <div className="section-head"><div><h2 id="history-heading">Minhas viagens</h2><p>Retome seus roteiros e continue explorando.</p></div><span className="saved-count">{history.length} {history.length===1?"roteiro":"roteiros"}</span></div>
            {history.length ? <div className="history-grid">{history.map(t=>{const progress=progressFor(t);return <article className="history-card" key={t.id}><div className="history-symbol"><Route size={25}/></div><div className="history-details"><h3>{t.destino}</h3><p>Saindo de {t.origem}</p><div className="history-meta"><span><CalendarDays size={15}/> {t.dias_estadia} dias</span><span><Stamp size={15}/> {progress.visited}/{progress.total} atrativos</span></div><div className="history-progress"><span style={{width:progress.percentage+"%"}}/></div></div><div className="history-actions"><button className="secondary-button" disabled={loading} onClick={()=>openSaved(t)}>Abrir <ArrowRight size={16}/></button>{pendingDelete===t.id ? <div className="delete-confirm"><span>Excluir roteiro?</span><button className="danger-button" onClick={()=>removeSaved(t)}>Confirmar</button><button className="text-button" onClick={()=>setPendingDelete(null)}>Cancelar</button></div> : <button className="icon-button delete-button" aria-label={"Excluir roteiro para "+t.destino} title="Excluir" onClick={()=>setPendingDelete(t.id)}><Trash2 size={18}/></button>}</div></article>;})}</div> : <div className="empty-state"><Route size={35}/><strong>Sua próxima aventura está esperando</strong><p>Nenhuma viagem salva. Crie seu primeiro roteiro.</p><a className="secondary-button" href="#planejar">Planejar uma viagem <ArrowRight size={16}/></a></div>}
          </section>
          {tele && <details className="technical-panel" aria-label="Telemetria"><summary>Informações técnicas da operação</summary><p>API: {tele.latency} · Total da operação: {tele.total} ms · Viagens salvas: {tele.roteiros_gerados} · Requisições ativas: {tele.conexoes_ativas}</p><p>ID: {tele.requestId}</p><p>{Object.entries(tele.circuitos || {}).map(([n,s])=>n+": "+s).join(" · ")}. Circuito fechado não confirma disponibilidade em tempo real.</p></details>}
        </>}
      </main>
      <footer className="site-footer"><div><span className="footer-brand"><Compass size={21}/> Guia do Turista</span><span>Projeto acadêmico · Dados e custos sujeitos a confirmação.</span></div><a href="#inicio">Voltar ao topo ↑</a></footer>
    </div>
  );
}
