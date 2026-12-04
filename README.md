# Event Planner

Plataforma colaborativa de planejamento de eventos para grupos, organizadores e voluntarios.

## Documentacao Base

- [Visao e Regras de Negocio](docs/VISAO-E-REGRAS-DE-NEGOCIO.md)
- [Arquitetura Tecnica e Modelo de Dados](docs/ARQUITETURA.md)
- [Direcao Visual e Sistema de Design](DESIGN.md)

## Stack do MVP

- **Front-end**: React 19, TypeScript, Vite 6, Tailwind CSS v4 (pronto para deploy na **Netlify**)
- **API Serverless**: Hono em Netlify Functions v2 (`netlify/functions/api.ts`)
- **Banco de Dados**: **NeonDB** (Lakebase Postgres) com Drizzle ORM (`@neondatabase/serverless`)

## Como Executar Localmente

1. Copie `.env.example` para `.env` e preencha `DATABASE_URL` e `DATABASE_URL_UNPOOLED`.
2. Instale as dependencias:
   ```bash
   npm install
   ```
3. Aplique as migrations e popule os dados iniciais de referencia:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Inicie o front-end e a API local simultaneamente:
   ```bash
   npm run dev
   ```
   - Interface web: `http://localhost:5173`
   - API local: `http://localhost:8888/api/health`

## Scripts Uteis

- `npm test`: executa os testes unitarios das regras de negocio (`vitest`)
- `npm run typecheck`: valida tipagem TypeScript
- `npm run build`: gera o bundle de producao em `dist/`
- `npm run db:generate`: gera novas migrations SQL a partir de `src/db/schema.ts`
- `npm run db:migrate`: aplica migrations no NeonDB usando `DATABASE_URL_UNPOOLED`
- `npm run db:seed`: executa o seed idempotente com o grupo `AVL Eventos`
