import { describe, expect, it } from "vitest";
import { filterDestinations, passportFor, progressFor } from "./travel";
const destinations = [
  {cidade:"Salvador", uf:"BA", atrativos:["Pelourinho"], gastronomia:["Acarajé"]},
  {cidade:"Parnaíba",uf:"PI",atrativos:["Porto das Barcas"],gastronomia:["Peixada"]},
  {cidade:"Piripiri",uf:"PI",atrativos:["Sete Cidades"],gastronomia:[]},
];
describe("descoberta personalizada", () => {
  it("prioriza categoria principal e mantém os demais resultados", () => {
    expect(filterDestinations(destinations,"todos","","Ecoturismo / Aventura").map(d=>d.cidade)).toEqual(["Piripiri","Parnaíba","Salvador"]);
  });
  it("busca sem acentos por cidade, atrativo e gastronomia, com filtro", () => {
    expect(filterDestinations(destinations,"litoral","parnaiba","Cultural").map(d=>d.cidade)).toEqual(["Parnaíba"]);
    expect(filterDestinations(destinations,"todos","acaraje","Cultural").map(d=>d.cidade)).toEqual(["Salvador"]);
    expect(filterDestinations(destinations,"todos","sete cidades","Cultural").map(d=>d.cidade)).toEqual(["Piripiri"]);
    expect(filterDestinations(destinations,"natureza","acaraje","Cultural")).toEqual([]);
  });
});
describe("passaporte", () => {
  const trip = {destino:"Parnaíba - PI",atrativos:[{id:"a",nome:"Delta"},{id:"b",nome:"Porto"}],visitas:["a","a","inexistente"]};
  it("contabiliza apenas visitas de atrativos existentes, sem duplicar", () => {
    expect(progressFor(trip)).toEqual({total:2,visited:1,percentage:50});
    expect(progressFor({visitas:["a"]})).toEqual({total:0,visited:0,percentage:0});
  });
  it("deduplica destinos e experiências e não premia roteiros vazios", () => {
    expect(passportFor([trip,{...trip,visitas:["a","b"]},{destino:"Brasília - DF",atrativos:[],visitas:[]}])).toEqual({trips:3,destinations:2,experiences:2,completed:1});
  });
});
