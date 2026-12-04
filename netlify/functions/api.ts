import { app } from "../../src/server/app.ts";

export default async function handler(req: Request): Promise<Response> {
  return app.fetch(req);
}
