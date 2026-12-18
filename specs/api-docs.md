# API docs: OpenAPI spec and Swagger UI

ROADMAP task: "API docs". Status: done (2026-12-18).

Describe the 9 API endpoints in a hand-written OpenAPI 3.1.0 file, `docs/openapi.yaml`, and serve it as a Swagger UI page. The spec is a **mirror** of the current code: it documents what the server does today, not what it should do. Where the code and this spec disagree, stop and report; change neither the code nor a decision below on your own.

The packages are installed: `swagger-ui-express`, `yaml`, `@types/swagger-ui-express`. Add no other package.

## Decisions

### Serving

- `GET /docs`: answers 301 with `Location: /docs/`. `GET /docs/`: answers 200 with the Swagger UI HTML for `docs/openapi.yaml`, through `swagger-ui-express`. The redirect comes from the library and stays: its HTML loads assets by relative URLs (`./swagger-ui.css`), which resolve only under `/docs/`.
- `GET /openapi.yaml`: the file's exact text, with `Content-Type: application/yaml; charset=utf-8`.
- Both routes need no session and work under every `NODE_ENV`. Define them in `src/docs/docs.router.ts` and mount it in `src/app.ts` before `notFound`.
- Read the file once at startup. Parse it with `yaml` for Swagger UI; serve the raw text unchanged for `/openapi.yaml`.

### Spec scope

- `openapi: 3.1.0`, one server: `http://localhost:3000`.
- Exactly the 9 API endpoints below. `/docs` and `/openapi.yaml` stay out of the spec.
- Nullable fields use the 3.1 form: `type: [integer, "null"]`, `type: [string, "null"]`.
- Session auth: a `securitySchemes` entry of type `apiKey`, `in: cookie`, `name: session`. Applied to `GET /auth/me` and all `/media` endpoints. Register and login set the cookie; logout clears it. Swagger UI cannot set this cookie itself (the browser forbids it), so users log in through `POST /auth/login` and the browser sends the cookie on later requests.
- Take field constraints from the Zod schemas, which are the source of truth: `src/auth/auth.schema.ts`, `src/media/media.schema.ts`. Responses use the fields of `mediaSelect` in `src/media/media.service.ts`; the list response is the `MediaPage` type in the same file.

### Responses

Two shared schemas in `components.schemas`:

- `Error`: `{ message: string }`. Used for 401, 404, 409, 413, 415 and 500.
- `ValidationError`: `{ message: string, errors: { [field]: string[] } }`. Used for every 400. The 400 description covers field errors, unknown body fields (`"Unrecognized key"`), and malformed JSON (`errors.body`).

Per endpoint, document exactly these statuses:

| Endpoint              | Success | Errors        |
| --------------------- | ------- | ------------- |
| `POST /auth/register` | 201     | 400, 409      |
| `POST /auth/login`    | 200     | 400, 401      |
| `POST /auth/logout`   | 204     | —             |
| `GET /auth/me`        | 200     | 401           |
| `GET /media`          | 200     | 400, 401      |
| `POST /media`         | 201     | 400, 401      |
| `GET /media/{id}`     | 200     | 400, 401, 404 |
| `PATCH /media/{id}`   | 200     | 400, 401, 404 |
| `DELETE /media/{id}`  | 204     | 400, 401, 404 |

500, 413 and 415 are each defined once in `components.responses` with the `Error` schema, and no endpoint references them.

`info.description` carries this caveat: any request with a JSON body can get 400 (malformed JSON), 413 (body over the size limit) or 415 (unsupported charset or encoding). Write nothing about which of 400 and 401 comes first on `/media`.

### Unconfirmed behaviour

Five behaviours are open questions in `PRD.md`. Document each as the code does it, and end its `description` with this exact note:

> Current implementation, not confirmed by the product owner; may change.

| Behaviour                                             | Where the note goes                               |
| ----------------------------------------------------- | ------------------------------------------------- |
| `rating: null` is rejected with 400                   | `rating` in the create and update request schemas |
| Leaving `completed` clears `rating` and `completedAt` | `PATCH /media/{id}` description                   |
| A completed item may have no rating                   | `rating` in the media item response schema        |
| Duplicate titles are allowed, also with the same type | `title` in the create request schema              |
| Unknown query parameters are ignored                  | `GET /media` description                          |

`PRD.md` stays unchanged: these questions remain open.

### Out of scope

Sorting by rating and filtering by type (later ROADMAP tasks), client generation, a spec validator package, API versioning, more than one server, any change to API behaviour (including the 401/400 order and the 100 KB body limit), and any change to `PRD.md`.

## Steps

1. **Spec.** Write `docs/openapi.yaml` from the decisions above. Done when every row of both tables and every bullet under "Spec scope" and "Responses" maps to a place in the file.
2. **Serving.** Add the two routes. Done when the server starts with `node --env-file=.env src/server.ts` and both URLs answer as described under "Serving".
3. **Tests.** Add `src/docs/docs.router.test.ts` (Vitest, supertest). The tests themselves read and write no data, so the file needs no `prisma.user.deleteMany()`. Any Vitest run still executes the global setup in `vitest.global-setup.ts`, which deletes `test.db` and applies the migrations.
   1. Without a cookie: `GET /docs` gives 301 with `Location: /docs/`, and `GET /docs/` gives 200 with HTML that loads Swagger UI.
   2. `GET /openapi.yaml`: 200, `Content-Type` is `application/yaml; charset=utf-8`, body equals the text of `docs/openapi.yaml`.
   3. The method + path pairs in `docs/openapi.yaml` equal a fixed list of the 9 endpoints written in the test, as OpenAPI paths (`/media/{id}`). The test compares against this list, not against the Express router.

   Done when each test fails against a broken version of what it checks (route removed, wrong type, an endpoint added to or removed from the spec) and passes against the real one. Each of these runs needs the owner's yes, as in step 6.

4. **README.** Add a section `## API documentation` after `## Try it with curl` (and its `### Windows` subsection). Give `http://localhost:3000/docs` and `http://localhost:3000/openapi.yaml`. Say that after logging in with `POST /auth/login` in Swagger UI, the browser keeps the session cookie, so "Try it out" works for the other endpoints.
5. **CLAUDE.md.** In `## Docs`, add two lines:
   - `docs/openapi.yaml`: the OpenAPI spec of the API, served at `/docs`. Read it before you add or change an endpoint, a request field or a response.
   - When an endpoint, its input or its response changes, update `docs/openapi.yaml` in the same change as the code.
6. **Checks.** Run `npm run typecheck`, `npm run lint`, `npm run format:check`. Done when all three pass. Ask the owner before each `npm test` run, because its global setup deletes and recreates `test.db`; run it only after the owner says yes, and done when it passes. Then start the server, open `/docs`, log in as the demo user through `POST /auth/login`, and run `GET /media` with "Try it out": done when it returns the demo items.
