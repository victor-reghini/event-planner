# Arquitetura Tecnica: Event Planner (MVP)

## 1. Visao Geral da Stack

- **Front-end (Netlify Static + CDN)**: React 19, TypeScript, Vite 6 e Tailwind CSS v4.
- **API Serverless (Netlify Functions v2)**: Hono (`src/server/app.ts`) exposto em `/api/*` via `netlify/functions/api.ts` (com redirect em `netlify.toml`) e em desenvolvimento local via `src/server/dev.ts` (`@hono/node-server` na porta `8888`, proxied pelo Vite).
- **Banco de Dados (NeonDB / Lakebase Postgres)**: `@neondatabase/serverless` (transporte HTTP stateless) + Drizzle ORM (`drizzle-orm/neon-http`) + Drizzle Kit para migrations via `DATABASE_URL_UNPOOLED`.
- **Validacao e Testes**: Zod para contratos de entrada (`src/shared/schemas.ts`) e Vitest para regras de negocio puras (`src/domain/planning.test.ts`).

## 2. Diagrama Entidade-Relacionamento (NeonDB)

```mermaid
erDiagram
    groups ||--o{ group_members : possui
    groups ||--o{ event_types : define
    groups ||--o{ events : planeja
    groups ||--o| google_calendar_connections : sincroniza

    event_types ||--o{ event_type_milestones : contem
    event_types ||--o{ event_type_items : contem
    event_types ||--o{ events : origina

    events ||--o{ event_milestones : acompanha
    events ||--o{ event_items : contem
    events ||--o| events : replica_de

    event_items ||--o{ event_item_assignees : atribui
    group_members ||--o{ event_item_assignees : assume

    groups {
        uuid id PK
        text name
        text slug UK
        text description
        timestamptz created_at
    }

    group_members {
        uuid id PK
        uuid group_id FK
        text name
        text email
        text role
        text member_kind
        text specialty
        text phone
        boolean is_active
    }

    event_types {
        uuid id PK
        uuid group_id FK
        text name
        text description
        int lead_time_days
        jsonb default_areas
    }

    events {
        uuid id PK
        uuid group_id FK
        uuid event_type_id FK
        uuid source_event_id FK
        text title
        text theme
        text location
        text status
        date planning_start_date
        date start_date
        date end_date
        text google_event_id
    }

    event_milestones {
        uuid id PK
        uuid event_id FK
        text title
        date target_date
        text status
        timestamptz checked_in_at
    }

    event_items {
        uuid id PK
        uuid event_id FK
        text title
        text kind
        text area
        text status
        text priority
        date due_date
        text external_contact
        boolean assign_to_all
        int position
        timestamptz completed_at
    }

    event_item_assignees {
        uuid item_id FK
        uuid member_id FK
    }

    google_calendar_connections {
        uuid id PK
        uuid group_id FK
        text calendar_id
        text calendar_name
        text access_token
        text refresh_token
        timestamptz expires_at
        timestamptz last_synced_at
    }
```

## 3. Contratos da API (`/api`)

| Rota | Metodo | Finalidade |
|---|---|---|
| `/api/health` | `GET` | Verifica saude da API e conectividade com NeonDB |
| `/api/groups` | `GET`, `POST` | Lista e cria grupos de organizacao |
| `/api/groups/:groupId` | `PATCH` | Atualiza nome/descricao do grupo |
| `/api/groups/:groupId/members` | `GET`, `POST` | Lista e adiciona usuarios reais ou voluntarios gerenciados |
| `/api/members/:memberId` | `PATCH`, `DELETE` | Atualiza papel/dados ou remove membro |
| `/api/groups/:groupId/event-types` | `GET`, `POST` | Lista e cria tipos de evento com marcos e itens-esqueleto |
| `/api/event-types/:typeId` | `PATCH`, `DELETE` | Edita ou exclui tipo de evento |
| `/api/groups/:groupId/events` | `GET`, `POST` | Lista eventos com contadores e cria evento (livre ou por tipo) |
| `/api/events/:eventId` | `GET`, `PATCH`, `DELETE` | Detalha, edita ou exclui evento |
| `/api/events/:eventId/replicate` | `POST` | Replica evento recalculando datas e reiniciando status |
| `/api/events/:eventId/milestones` | `POST` | Cria marco de check-in no evento |
| `/api/milestones/:milestoneId` | `PATCH`, `DELETE` | Atualiza status/check-in ou remove marco |
| `/api/groups/:groupId/items` | `GET` | Lista itens do grupo com filtros de evento, frente, voluntario e tipo |
| `/api/events/:eventId/items` | `POST` | Cria atividade, requisito, validacao ou exigencia |
| `/api/items/:itemId` | `PATCH`, `DELETE` | Move coluna Kanban, atualiza responsaveis/dados ou remove item |
| `/api/groups/:groupId/calendar` | `GET` | Retorna entradas unificadas de calendario e status Google |
| `/api/groups/:groupId/calendar/export.ics` | `GET` | Gera arquivo `.ics` (RFC 5545) do grupo |
| `/api/groups/:groupId/calendar/google/status` | `GET` | Informa status de configuracao OAuth e ultima sincronizacao |
| `/api/groups/:groupId/calendar/google/auth-url` | `POST` | Gera URL OAuth 2.0 quando credenciais estao configuradas |
| `/api/calendar/google/callback` | `GET` | Recebe callback OAuth 2.0 do Google e grava tokens no NeonDB |
| `/api/groups/:groupId/calendar/google/sync` | `POST` | Envia/atualiza eventos e marcos no Google Agenda conectado |

## 4. Deploy na Netlify e Variaveis de Ambiente

1. Conectar o repositorio na Netlify (build command `npm run build`, publish `dist`, functions `netlify/functions`).
2. Definir nas variaveis de ambiente da Netlify:
   - `DATABASE_URL` (string pooled `-pooler` do NeonDB)
   - Opcional para OAuth Google Agenda: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` (ex.: `https://seu-site.netlify.app/api/calendar/google/callback`).
3. Executar migrations antes do deploy usando a string direta `DATABASE_URL_UNPOOLED` (`npm run db:migrate`).
