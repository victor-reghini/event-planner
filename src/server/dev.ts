import "dotenv/config";
import { serve } from "@hono/node-server";
import { app } from "./app.ts";

const port = Number(process.env.PORT || 8888);

serve(
  {
    fetch: app.fetch,
    port,
  },
  (info) => {
    console.log(`API Event Planner ativa em http://localhost:${info.port}/api/health`);
  }
);
