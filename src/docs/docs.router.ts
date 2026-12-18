import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Router } from "express";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";

const SPEC_PATH = join(import.meta.dirname, "../../docs/openapi.yaml");

// Read once at startup: a change to the file needs a server restart.
const specText = readFileSync(SPEC_PATH, "utf8");

function parseSpec(text: string): Record<string, unknown> {
  const spec: unknown = parse(text);
  if (typeof spec !== "object" || spec === null || Array.isArray(spec)) {
    throw new Error(`${SPEC_PATH} is not an OpenAPI document`);
  }
  return spec as Record<string, unknown>;
}

export const docsRouter = Router();

docsRouter.get("/openapi.yaml", (_req, res) => {
  res.set("Content-Type", "application/yaml; charset=utf-8").send(specText);
});

// swagger-ui-express redirects /docs to /docs/: its page loads assets by
// relative URLs.
docsRouter.use("/docs", swaggerUi.serve, swaggerUi.setup(parseSpec(specText)));
