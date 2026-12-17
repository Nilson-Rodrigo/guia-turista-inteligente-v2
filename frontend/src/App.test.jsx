// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "./App";
const mocks = vi.hoisted(() => ({ api: vi.fn(), streamGuia: vi.fn() }));
vi.mock("./services/api", () => mocks);
vi.mock("./components/MapaRota", () => ({
  default: () => <div>Mapa renderizado</div>,
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.clearAllMocks();
});
it("visitante preenche viagem e consulta mapa, custo e histórico", async () => {
  let trips = [];
  const trip = {
    id: "1",
    origem: "Recife - PE",
    destino: "Salvador - BA",
    origem_coordenadas: [-8, -35],
    destino_coordenadas: [-13, -38],
    clima: { temperatura: "28 °C", vento: "10 km/h" },
    dias_estadia: 2,
    estilo_viagem: "Cultural",
    atrativos: [{ id: "0", nome: "Pelourinho" }],
    gastronomia: ["Acarajé"],
    visitas: [],
  };
  mocks.api.mockImplementation(async (path) => {
    if (path.endsWith("/demo"))
      return {
        usuario: { id: "v", nome: "Visitante", visitante: true },
        access_token: "mock-jwt",
        expires_in: 7200,
      };
    if (path.endsWith("/destinos")) return [];
    if (path.endsWith("/planejar")) {
      trips = [trip];
      return {
        json: async () => trip,
        headers: new Headers({
          "X-Process-Time": "12ms",
          "X-Request-ID": "teste",
        }),
      };
    }
    if (path.endsWith("/mapa-rota"))
      return {
        distancia_km: 800,
        duracao_minutos: 600,
        geometria: [
          [-35, -8],
          [-38, -13],
        ],
        rotas_alternativas: [],
        paradas: [],
        altimetria: { disponivel: false },
      };
    if (path.endsWith("/custos"))
      return {
        custo_total: 400,
        custo_por_passageiro: 400,
        autonomia_por_carga: 600,
      };
    if (path.endsWith("/resumo"))
      return { roteiros_gerados: 1, circuitos: { weather: "closed" } };
    if (path.endsWith("/visitas")) {
      trips = [{...trip, visitas: ["0"]}];
      return trips[0];
    }
    if (path.endsWith("/roteiros")) return trips;
    return {};
  });
  render(<App />);
  fireEvent.click(screen.getByText("Entrar como visitante"));
  fireEvent.change(await screen.findByLabelText("Origem"), {
    target: { value: "Recife" },
  });
  fireEvent.change(screen.getByLabelText("Destino"), {
    target: { value: "Salvador" },
  });
  fireEvent.click(screen.getByText("Gerar roteiro"));
  expect(await screen.findByText("Mapa renderizado")).toBeTruthy();
  expect(await screen.findByText("Pelourinho")).toBeTruthy();
  expect((await screen.findAllByText(/400,00/)).length).toBe(2);
  expect(await screen.findByText("Abrir")).toBeTruthy();
  const planning = mocks.api.mock.calls.find(([path]) => path.endsWith("/planejar"));
  expect(planning[1].body.propulsao).toBeUndefined();
  expect(planning[1].user.accessToken).toBe("mock-jwt");
  fireEvent.click(screen.getByRole("checkbox", {name:/Pelourinho/}));
  expect(await screen.findByText(/Jornada completa!/)).toBeTruthy();
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
  const mark = mocks.api.mock.calls.find(([path]) => path.endsWith("/visitas"));
  expect(mark[1]).toMatchObject({method:"PATCH",body:{visitas:["0"]},user:{accessToken:"mock-jwt"}});
});


it("cadastra por email e guarda o JWT somente na sessão do navegador", async () => {
  mocks.api.mockImplementation(async (path) => {
    if (path.endsWith("/register")) return {usuario:{id:"u",nome:"Wesley",visitante:false},access_token:"jwt-registro",expires_in:1800};
    if (path.endsWith("/destinos") || path.endsWith("/roteiros")) return [];
    return {};
  });
  render(<App />);
  fireEvent.click(screen.getByRole("button",{name:"Criar conta"}));
  fireEvent.change(screen.getByLabelText("Nome"),{target:{value:"Wesley"}});
  fireEvent.change(screen.getByLabelText("E-mail"),{target:{value:"wesley@example.com"}});
  fireEvent.change(screen.getByLabelText("Senha"),{target:{value:"senha-de-teste"}});
  fireEvent.click(screen.getByRole("button",{name:"Cadastrar"}));
  expect(await screen.findByText("Wesley")).toBeTruthy();
  expect(JSON.parse(sessionStorage.getItem("guia_user")).accessToken).toBe("jwt-registro");
  expect(localStorage.getItem("guia_user")).toBeNull();
});

it("personaliza a descoberta e preenche cidade e UF pelo catálogo", async () => {
  mocks.api.mockImplementation(async path => {
    if (path.endsWith("/demo")) return { usuario:{id:"v",nome:"Visitante",visitante:true},access_token:"jwt-demo",expires_in:7200 };
    if (path.endsWith("/destinos")) return [
      {cidade:"Salvador",uf:"BA",atrativos:["Pelourinho"],gastronomia:["Acarajé"]},
      {cidade:"Parnaíba",uf:"PI",atrativos:["Delta"],gastronomia:["Peixada"]},
      {cidade:"Piripiri",uf:"PI",atrativos:["Sete Cidades"],gastronomia:[]},
    ];
    if (path.endsWith("/roteiros")) return [];
    return {};
  });
  render(<App/>);
  fireEvent.click(screen.getByText("Entrar como visitante"));
  await screen.findByRole("button",{name:"Planejar viagem para Parnaíba"});
  fireEvent.click(screen.getByRole("button",{name:/Aventura.*Trilhas/}));
  expect(screen.getByLabelText("Perfil").value).toBe("Ecoturismo / Aventura");
  fireEvent.change(screen.getByLabelText("Buscar destinos no catálogo"),{target:{value:"parnaiba"}});
  expect(screen.queryByRole("button",{name:"Planejar viagem para Salvador"})).toBeNull();
  fireEvent.click(screen.getByRole("button",{name:"Planejar viagem para Parnaíba"}));
  expect(screen.getByLabelText("Destino").value).toBe("Parnaíba");
  expect(screen.getByLabelText("UF do destino").value).toBe("PI");
});
