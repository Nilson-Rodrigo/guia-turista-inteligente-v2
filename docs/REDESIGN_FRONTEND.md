# Guia do Turista — Experiência 2.2

## Referências e oportunidade de design

A pesquisa foi orientada por produtos públicos de descoberta e planejamento, não pela reprodução de interfaces.

| Referência | O que observamos | Aplicação original no Guia |
|---|---|---|
| [Visit Brasil — Experiences](https://www.visitbrasil.com/experiences/) | A descoberta do país também pode partir de tipos de experiência. | Curadoria de natureza, sol e água, cultura e gastronomia, usando as cidades do catálogo existente. |
| [Roadtrippers](https://roadtrippers.com/) | Planejamento de viagem rodoviária, descoberta de pontos ao longo do trajeto e personalização por interesses. | Formulário de origem/destino, rota, veículo, custos e paradas estimadas, conectados ao perfil do turista. |
| [Wanderlog](https://wanderlog.com/) | Reúne mapa, roteiro e orçamento num planejamento de viagem. | Detalhes do roteiro em uma visão integrada com gastos, clima, exportação e histórico. |
| [Atlas Obscura](https://www.atlasobscura.com/) | Incentiva a descoberta e a organização/registro de locais para explorar. | Passaporte com desafios baseados em atrativos reais do catálogo, marcados pelo próprio viajante. |

O diferencial proposto para este projeto acadêmico é integrar **descoberta regional, personalização, logística rodoviária e memória das experiências** numa única jornada. Não se afirma que essas funções são inéditas entre os concorrentes; a identidade visual, a composição e o passaporte são uma implementação própria.

## Jornada do usuário

1. Entre com sua conta ou como visitante.
2. Escolha o perfil: cultura, sabores, aventura, família ou a dois/econômico.
3. Explore as localidades do catálogo, filtre por experiência, busque cidade/UF/atrativo/sabor. Os resultados são ordenados conforme o perfil.
4. Selecione uma cidade para preencher o destino do planejador. Informe a origem e ajuste a estadia, veículo e passageiros; configure custos avançados se desejar.
5. Gere um roteiro. Consulte mapa, rotas alternativas, orçamento da estrada, clima, gastronomia e guia inteligente.
6. Marque individualmente as visitas realizadas. A API recebe as visitas pelo PATCH já existente e o histórico é atualizado.
7. Acompanhe o passaporte e suas conquistas. Reabra ou exclua roteiros em Minhas viagens.

## Regras de progresso

- Primeiro passo: pelo menos um roteiro salvo.
- Explorador: três destinos planejados distintos.
- Colecionador de memórias: cinco atrativos marcados distintos (identidade calculada por destino + nome do atrativo).
- Jornada completa: ao menos um roteiro não vazio com todos os atrativos marcados.

O progresso é calculado com registros de roteiro do usuário. Não há pontos artificiais, rastreamento GPS para comprovar visitas ou classificação pública. A marcação é autodeclarada. Excluir um roteiro pode alterar as conquistas, pois elas são calculadas dinamicamente.

## Identidade visual e recursos

- Paleta de verdes naturais, creme e dourado; tipografia editorial e ícones Lucide.
- Interface responsiva, tema claro/escuro, navegação por seções, indicadores de progresso, estados vazios, foco de teclado e preferência de movimento reduzido.
- Imagens originais sintéticas de caráter ilustrativo, não fotografias documentais de pontos turísticos específicos. Estão hospedadas no próprio frontend e em WebP.
- `frontend/public/images/estrada-brasil.webp`: paisagem panorâmica de estrada, vegetação de cerrado e chapadas inspiradas no Nordeste brasileiro, luz dourada, fotografia editorial de viagem sem textos; usada nos heróis de login e descoberta.
- `frontend/public/images/experiencias-brasil.webp`: atlas de quatro quadros com paisagem natural, litoral, arquitetura histórica e comida regional brasileira, estilo fotografia editorial sem textos. Os quadros são recortados via CSS e representam categorias, não cidades.
- Google Fonts possui fallback para Arial/Georgia quando indisponível. A experiência visual não depende de baixar fotografias externas.

## Arquitetura preservada

React/Vite, componentes e serviços de frontend já existentes; autenticação Bearer/JWT, autorização, persistência via API no PostgreSQL, schemas, models, documentação OpenAPI e infraestrutura Docker **não foram alterados** nesta versão. A integração com serviços externos continua com as limitações e configurações da entrega 2.1. O catálogo contém as oito localidades fornecidas pelo backend, e outras cidades ainda podem ser digitadas no planejador.

Novos módulos: `ExploreCatalog.jsx`, `Passport.jsx`, `TripDetails.jsx`, `services/travel.js`. As alterações foram realizadas em frontend e documentação, sem criar novos endpoints ou dependências.

## Validação

No frontend, executar:

```bash
cd frontend
npm ci
npm test
npm run lint
npm run build
```

Resultado nesta entrega: 5 arquivos de teste, 15 testes aprovados; lint sem avisos de código, build de produção aprovado. Inclui testes unitários de descoberta e passaporte, interação de seleção de destino e marcação persistida por meio da API simulada, além dos testes pré-existentes de autenticação, custos, formulário e geolocalização.

Limites da validação: não foi possível executar o navegador Chromium local neste ambiente (binário ausente); os breakpoints responsivos foram implementados, mas o layout não pôde ser inspecionado em um navegador real. Testes do frontend utilizam respostas simuladas, não comprovam funcionamento dos serviços externos de mapa/clima/IA em produção. O backend da entrega anterior não foi modificado nem submetido a nova validação nesta etapa.

## Uso com o backend

Use o Compose já fornecido na entrega (veja README). O frontend de produção é construído pelo Dockerfile e usa a API da própria origem. Para usar em desenvolvimento com o backend ativo, instale as dependências no diretório frontend e rode `npm run dev`; o endereço padrão da API em desenvolvimento é `http://localhost:8001`, podendo ser configurado via `VITE_API_URL`.

O deploy na Guará Cloud continua sendo o da entrega anterior; é necessário executar e verificar no ambiente real com o PostgreSQL e demais variáveis de configuração.
