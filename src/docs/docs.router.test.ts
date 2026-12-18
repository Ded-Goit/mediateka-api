import { readFileSync } from "node:fs";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { app } from "../app.ts";

// These tests use no database data, so they skip prisma.user.deleteMany().

const specText = readFileSync("docs/openapi.yaml", "utf8");

const HTTP_METHODS = new Set([
  "get",
  "put",
  "post",
  "delete",
  "options",
  "head",
  "patch",
  "trace",
]);

// The API endpoints the spec must describe: update this list together with
// the routers and docs/openapi.yaml.
const EXPECTED_ENDPOINTS = [
  "DELETE /media/{id}",
  "GET /auth/me",
  "GET /media",
  "GET /media/{id}",
  "PATCH /media/{id}",
  "POST /auth/login",
  "POST /auth/logout",
  "POST /auth/register",
  "POST /media",
];

describe("GET /docs", () => {
  it("redirects to /docs/", async () => {
    const res = await request(app).get("/docs");

    expect(res.status).toBe(301);
    expect(res.headers["location"]).toBe("/docs/");
  });

  it("serves the Swagger UI page without a session", async () => {
    const res = await request(app).get("/docs/");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/^text\/html/);
    expect(res.text).toContain('id="swagger-ui"');
    expect(res.text).toContain("swagger-ui-bundle.js");
  });
});

describe("GET /openapi.yaml", () => {
  it("serves the spec file as YAML without a session", async () => {
    const res = await request(app).get("/openapi.yaml");

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/yaml; charset=utf-8");
    expect(res.text).toBe(specText);
  });
});

describe("docs/openapi.yaml", () => {
  it("describes exactly the API endpoints", () => {
    const spec = parse(specText) as {
      paths: Record<string, Record<string, unknown>>;
    };

    const endpoints = Object.entries(spec.paths).flatMap(([path, item]) =>
      Object.keys(item)
        .filter((key) => HTTP_METHODS.has(key))
        .map((method) => `${method.toUpperCase()} ${path}`),
    );

    expect(endpoints.sort()).toEqual(EXPECTED_ENDPOINTS);
  });
});
