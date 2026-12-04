# Direcao Visual: Event Planner

> Nota de transparencia (antislop R-37): esta direcao visual inicial foi proposta pelo agente como base editorial funcional para o MVP, a partir da escolha do usuario. Ela pode ser ajustada a qualquer momento com suas preferencias de marca.

Reading this as: workspace operacional de planejamento de eventos para equipes e voluntarios, em linguagem visual editorial de folha de producao, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Dials

- **ENERGY: 2** (equilibrado: cabecalhos com presenca tipografica e selos de data emoldurados, sem exageros decorativos)
- **RHYTHM: 2** (ritmo consistente entre telas operacionais, com variacao intencional entre folha de resumo de evento, quadro Kanban e grades de calendario)
- **MOTION: 1** (transicoes funcionais discretas de hover, foco e abertura de dialogos; zero animacoes em loop)

## Paleta e Contraste (WCAG AA Verificado)

Regra R-29: 2 cores base (Floresta e Ardosia) + 1 acento unico (Terracota) + neutros quentes de papel e grafite.

### Tema Claro (Padrao)

- `--bg-canvas`: `#F7F4EE` (papel de producao quente, reduz fadiga visual em sessoes longas de planejamento)
- `--bg-surface`: `#FFFFFF` (superficie de cartoes, quadros e formularios)
- `--bg-subtle`: `#EFEAE0` (faixas secundarias e cabecalhos de coluna)
- `--text-primary`: `#1C1917` (contraste 15.93:1 sobre `#F7F4EE`)
- `--text-secondary`: `#524C44` (contraste 7.73:1 sobre `#F7F4EE` e 8.48:1 sobre `#FFFFFF`)
- `--border-subtle`: `#D8D1C5` (divisores estruturais entre blocos)
- `--border-control`: `#786F63` (bordas de inputs e controles com contraste >= 4.5:1 contra `#FFFFFF`)
- `--core-forest`: `#1E4D3B` (estrutura de navegacao e estado de marco confirmado; branco sobre `#1E4D3B` tem 9.63:1)
- `--core-slate`: `#2F3E46` (acoes secundarias e metadados tecnicos)
- `--accent`: `#B24320` (Terracota, usada apenas em CTA principal, item ativo de navegacao e alerta critico; branco sobre `#B24320` tem 5.65:1)
- Semanticos (sempre acompanhados de rotulo textual):
  - Concluido: texto `#165339` em fundo `#E6F4EC` (7.95:1)
  - Atencao / Aguardando validacao: texto `#7C3E0A` em fundo `#FDF1E2` (7.39:1)
  - Critico / Atrasado: texto `#8F2020` em fundo `#FCEAEA` (7.55:1)

### Tema Escuro (Alternancia Funcional)

- `--bg-canvas`: `#161513`
- `--bg-surface`: `#211F1C`
- `--bg-subtle`: `#2C2925`
- `--text-primary`: `#F5F2EB` (contraste 16.32:1 sobre `#161513`)
- `--text-secondary`: `#C2BBB0` (contraste 9.58:1 sobre `#161513` e 8.63:1 sobre `#211F1C`)
- `--border-subtle`: `#3B3731`
- `--border-control`: `#857D71` (contraste >= 4.0:1 para componentes nao textuais sobre `#211F1C`)
- `--core-forest`: `#6BC29B` (contraste 7.68:1 sobre `#211F1C`)
- `--accent`: `#E87A54` (texto `#161513` sobre `#E87A54` tem 6.38:1; `#E87A54` sobre `#211F1C` tem 5.75:1)
- Semanticos:
  - Concluido: texto `#86DFB7` em fundo `#153024` (8.95:1)
  - Atencao: texto `#F3BA78` em fundo `#352414` (8.56:1)
  - Critico: texto `#F59E9E` em fundo `#381A1A` (7.71:1)

## Tipografia (R-06)

- **Titulos e selos de data**: `Fraunces` (serifa editorial de alto contraste que da voz de caderno de producao ao planejamento comunitario e cultural, evitando a aparencia generica de SaaS tecnico).
- **Interface, formularios e tabelas**: `Plus Jakarta Sans` (legibilidade nitida em listas densas, colunas Kanban e controles moveis).
- **Numeros tabulares**: `font-variant-numeric: tabular-nums` em datas, prazos e contagens de marcos/atividades para alinhamento vertical preciso.

## Motivo de Identidade e Decisoes (R-31)

- **Selo de Data de Producao (`DateStamp`)**: bloco tipografico emoldurado com dia em destaque e mes abreviado, repetido nos cartoes de evento, nos marcos de check-in e nos destaques do calendario.
- **Navegacao adaptativa (R-03)**: trilho lateral fixo em desktop (>= 1024px) para leitura rapida de grandes quadros; cabecalho compacto + drawer em tablet (640px a 1023px); barra inferior fixa com 4 destinos e menu de modulos secundarios em mobile (< 640px) respeitando alvos de 44px e `safe-area-inset-bottom`.
- **Sem vidro, brilho ou sombras flutuantes (R-10, R-12, R-13)**: superficies assentadas com bordas solidas de 1px para manter legibilidade em ambientes de campo (celular sob luz forte ou projetor de reuniao).
- **Icones proprios (R-04)**: conjunto enxuto de icones SVG lineares sob medida (`strokeWidth={1.75}`), usados somente onde reforcam o significado da acao ou tipo de item.
