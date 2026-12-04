# Visao e Regras de Negocio: Event Planner

## 1. Visao Inicial do Produto

O **Event Planner** e uma plataforma de planejamento colaborativo para equipes, comunidades, ministerios e organizacoes que conduzem eventos que exigem preparacao ao longo de dias, semanas ou meses.

Diferente de uma simples lista de tarefas ou agenda isolada, o sistema conecta:
1. **Grupos de trabalho** (organizadores + voluntarios reais ou gerenciados pelo organizador);
2. **Tipos de Evento** (esqueletos reutilizaveis com prazos relativos e marcos);
3. **Eventos concretos** com horizonte longo de planejamento, marcos de check-in, atividades, requisitos, validacoes, exigencias e integracoes;
4. **Quadro Kanban** operacional por evento, frente de atuacao e voluntario;
5. **Calendario unificado** (Semanal, Mensal e Anual) com exportacao `.ics` e sincronizacao com Google Agenda;
6. **Replicacao inteligente** de eventos anteriores ja finalizados, ajustando automaticamente todas as datas para a nova edicao.

---

## 2. Regras de Negocio do MVP

### RN-01: Grupos como contexto de planejamento
- Todo planejamento pertence a um **Grupo** (`groups`), criado e administrado por um organizador.
- Cada grupo possui seu proprio conjunto de membros/voluntarios, tipos de evento, eventos, itens Kanban e configuracao de sincronizacao de calendario.

### RN-02: Usuarios reais e voluntarios gerenciados
- Um grupo comporta dois perfis de origem para seus integrantes (`member_kind`):
  - `real_user`: pessoa com conta/e-mail real que participa diretamente no sistema.
  - `managed_volunteer`: voluntario cadastrado apenas pelo nome, especialidade e contato opcional pelo organizador, sem exigir criacao previa de conta para que o organizador possa distribuir responsabilidades imediatamente.
- Ambos podem ser apontados como responsaveis por atividades, requisitos e validacoes.

### RN-03: Papeis dentro do grupo
- `organizer`: cria e edita o grupo, gerencia membros/voluntarios, cadastra tipos de evento, cria e replica eventos, define marcos e gerencia qualquer item.
- `volunteer`: visualiza eventos, marcos, calendario e quadro Kanban, podendo assumir e atualizar o andamento dos itens sob sua responsabilidade.

### RN-04: Planejamento previo extenso e Marcos de Check-in
- Eventos nao comecam no dia da realizacao. Cada evento possui:
  - `planning_start_date`: data de inicio da preparacao (dias, semanas ou meses antes);
  - `start_date` e `end_date`: datas de realizacao do evento.
- Durante o planejamento previo, o organizador define **Marcos de Check-in** (`event_milestones`), pontos de controle intermediarios (ex.: fechamento de tema, gravacao de video, divulgacao nos cultos, passagem de som) com status `pending`, `checked_in` ou `missed`.

### RN-05: Tipos de Evento (Esqueletos pre-fabricados)
- Organizadores cadastram **Tipos de Evento** (`event_types`) para padronizar formatos recorrentes (ex.: Culto Tematico, Conferencia, Retiro, Acao Social).
- Cada tipo define:
  - `lead_time_days`: quantos dias antes da data do evento o planejamento deve comecar;
  - `default_areas`: lista de frentes/areas padrao (ex.: Divulgacao, Louvor, After / Alimentacao, Decoracao);
  - `milestones`: marcos-modelo com `offset_days` relativo a data do evento (ex.: `-21`, `-14`, `-7`, `0`);
  - `items`: itens-modelo (atividades, requisitos, validacoes) com `offset_days`, frente e prioridade.

### RN-06: Criacao de evento a partir de um Tipo de Evento
- Ao criar um evento selecionando um Tipo de Evento e informando `start_date`:
  - `planning_start_date` e calculado automaticamente como `start_date - lead_time_days`;
  - Todos os marcos e itens-esqueleto sao instanciados no evento com `target_date` e `due_date` calculados por `start_date + offset_days`.
- O organizador tambem pode criar um evento livre (sem tipo pre-fabricado).

### RN-07: Replicacao de eventos anteriores
- Qualquer evento (especialmente eventos `completed`) pode ser replicado para acelerar a criacao de uma nova edicao similar.
- Regras da replicacao:
  - Calcula o deslocamento em dias: `delta = nova_start_date - evento_origem.start_date`;
  - Desloca `planning_start_date`, `end_date`, `target_date` de todos os marcos e `due_date` de todos os itens por `delta`;
  - Define o novo evento com `status = planning` e `source_event_id` apontando para o evento original;
  - Reinicia o status de todos os marcos para `pending` (limpando `checked_in_at`) e todos os itens para `todo` ou `backlog` (limpando `completed_at`);
  - Permite ao organizador escolher se deseja **manter os voluntarios responsaveis** da edicao anterior ou **iniciar sem atribuicoes**, alem de escolher se copia marcos e/ou itens.

### RN-08: Itens de planejamento, classificacao e responsabilidades
- Dentro de um evento sao criados itens (`event_items`) classificados por tipo (`kind`):
  - `activity` (Atividade pratica, ex.: producao de arte, captacao de video);
  - `requirement` (Requisito / recurso fisico ou estrutural, ex.: verificar spray, prancha antiga, varal de luz);
  - `validation` (Validacao / alinhamento, ex.: validar painel com Fabio, validar parceria com Bola cafe);
  - `demand` (Exigencia / direcionamento, ex.: repertorio focado nos anos 2000 com reggae e tempo estendido);
  - `integration` (Integracao externa / logistica).
- Cada item possui frente (`area`), prioridade (`low`, `medium`, `high`, `urgent`), prazo (`due_date`), contato externo opcional (`external_contact`, quando depende de terceiros fora da equipe) e atribuicao:
  - Um ou mais voluntarios especificos via `event_item_assignees`; ou
  - `assign_to_all = true` quando a acao envolve toda a equipe (ex.: envio de ideias de video e apoio na gravacao do fim de semana).

### RN-09: Quadro Kanban de atividades
- O fluxo Kanban possui 5 colunas ordenadas:
  1. `backlog` (A Planejar)
  2. `todo` (A Fazer)
  3. `in_progress` (Em Andamento)
  4. `waiting_validation` (Aguardando Validacao)
  5. `done` (Concluido)
- Ao mover um item para `done`, o sistema preenche `completed_at` com o timestamp atual. Ao mover um item de volta para outra coluna, `completed_at` e limpo (`null`).
- A movimentacao no quadro deve funcionar tanto por arrastar e soltar quanto por controles de teclado/seletor para acessibilidade.

### RN-10: Calendario unificado (Semanal, Mensal e Anual)
- O menu de calendario consolida em uma linha do tempo unica:
  - Datas dos **Eventos**;
  - Datas de **Marcos de check-in**;
  - Prazos de **Atividades / Requisitos / Validacoes**.
- O usuario pode alternar entre as visoes **Semanal**, **Mensal** e **Anual** e filtrar quais camadas deseja visualizar.

### RN-11: Sincronizacao com Google Agenda
- Cada grupo possui uma configuracao opcional de sincronizacao com Google Agenda (`google_calendar_connections`).
- Quando `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` estao configurados no ambiente (Netlify), o sistema gera a URL real de autorizacao OAuth 2.0, armazena os tokens no NeonDB e sincroniza eventos e marcos via Google Calendar API v3.
- Em qualquer ambiente (mesmo antes de configurar credenciais OAuth do Google Cloud), o MVP oferece:
  - **Exportacao `.ics` (RFC 5545)** em um clique para importar ou assinar no Google Agenda e Apple Calendar;
  - **Link direto de adicao ao Google Agenda** por evento.

---

## 3. Mapeamento do Exemplo Basico de Referencia (Culto 12/12 - AVL 2026)

A imagem de referencia enviada no inicio do projeto descreve um planejamento real via mensagem de texto. Abaixo esta como a modelagem do Event Planner transforma esse texto em estrutura rastreavel:

- **Grupo**: `AVL Eventos`
- **Evento**: `Culto dia 12/12 - Encerramento AVL 2026` | **Tema**: `Anos 2000` | **Data**: `2026-12-12` | **Inicio do planejamento**: `2026-11-15`
- **Voluntarios cadastrados**: `Lorena`, `Duda`, `Beatriz`, `Fusca`, `Vitao`, `Lidia` (plus `Organizador AVL`)
- **Itens estruturados**:
  - *Divulgacao*:
    - `Arte de divulgacao tema Anos 2000` -> `activity`, responsaveis: `Lorena`, `Duda`
    - `Captacao e publicacao de videos` -> `activity`, responsavel: `Beatriz`
    - `Ideias de videos e apoio na gravacao do fim de semana` -> `activity`, `assign_to_all = true` ("todos nos")
    - `Fala criativa de divulgacao nos cultos de domingo` -> `activity`, responsavel: `Fusca`
  - *Louvor*:
    - `Organizar repertorio focado nos anos 2000 incluindo reggae` -> `demand`, responsavel: `Vitao`, notas: "ver possibilidade de banda em baixo e tempo mais estendido de louvor"
  - *After / Alimentacao*:
    - `Validar uso e parceria com Bola cafe para bebidas` -> `validation`, responsavel: `Fusca`, contato externo: `Bola cafe`
    - `Planejar pedido de pizzas na hora para o after` -> `requirement`, responsavel: `Organizador AVL`
  - *Decoracao*:
    - `Validar com Fabio possibilidade de painel para fotos (graffiti)` -> `validation`, responsavel: `Lidia`, contato externo: `Fabio`
    - `Verificar disponibilidade de spray e estrutura da equipe eventos` -> `requirement`, responsaveis: `Lorena`, `Beatriz`
    - `Separar prancha antiga com suporte nas cadeiras e varal de luz em volta da banda` -> `requirement`, responsaveis: `Lidia`, `Lorena`
