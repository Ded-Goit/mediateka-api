# API docs: OpenAPI spec and Swagger UI

ROADMAP task: "API docs". Status: done (2026-12-18).

## Goal

Describe the 9 API endpoints in a hand-written OpenAPI 3.1.0 document, `docs/openapi.yaml`, and serve it as a Swagger UI page. The document is a **mirror** of the current API: it describes what the server does today, not what it should do.

## Behavior

Done when:

### Serving

- `GET /docs/` answers 200 with the Swagger UI page for `docs/openapi.yaml`.
- `GET /docs` answers 301 with `Location: /docs/`. The redirect stays: the Swagger UI page loads its assets by relative URLs (`./swagger-ui.css`), which resolve only under `/docs/`.
- `GET /openapi.yaml` answers 200 with the exact text of `docs/openapi.yaml` and `Content-Type: application/yaml; charset=utf-8`.
- Both URLs work without a session and under every `NODE_ENV`.
- In Swagger UI, after a login as the demo user through `POST /auth/login`, "Try it out" on `GET /media` returns the demo items.

### Content of the OpenAPI document

- `openapi: 3.1.0`, one server: `http://localhost:3000`.
- Exactly the 9 API endpoints in the table below.
- Nullable fields use the 3.1 form: `type: [integer, "null"]`, `type: [string, "null"]`.
- Session auth is a security scheme of type `apiKey`, `in: cookie`, `name: session`. It applies to `GET /auth/me` and to all `/media` endpoints. Register and login set the cookie; logout clears it.
- Field constraints, required fields and response fields match what the API validates and returns today. The list response has the fields `items`, `page`, `perPage`, `totalItems`, `totalPages`. Media item responses leave out `userId`.
- Two shared schemas:
  - `Error`: `{ message: string }`. Used for 401, 404, 409, 413, 415 and 500.
  - `ValidationError`: `{ message: string, errors: { [field]: string[] } }`. Used for every 400. The 400 description covers field errors, unknown body fields (`"Unrecognized key"`) and malformed JSON (`errors.body`).
- Each endpoint documents exactly these statuses:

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

- The API description (`info.description`) says that any request with a JSON body can get 400 (malformed JSON), 413 (body over the size limit) or 415 (unsupported charset or encoding).

### Behaviours not confirmed by the product owner

Five behaviours are open questions in `PRD.md` (`## Open questions`) at product level. Decision for this feature: keep the current behaviour. The OpenAPI document describes each as the API does it today, and ends its `description` with this exact note:

> Current implementation, not confirmed by the product owner; may change.

| Behaviour (PRD question)                                  | Where the note goes                               |
| --------------------------------------------------------- | ------------------------------------------------- |
| `rating: null` is rejected with 400 (1)                   | `rating` in the create and update request schemas |
| Leaving `completed` clears `rating` and `completedAt` (2) | `PATCH /media/{id}` description                   |
| Duplicate titles are allowed, also with the same type (3) | `title` in the create request schema              |
| A completed item may have no rating (4)                   | `rating` in the media item response schema        |
| Unknown query parameters are ignored (5)                  | `GET /media` description                          |

### Docs for people and agents

- `README.md` has a section `## API documentation` after `## Try it with curl` and its `### Windows` subsection. It gives `http://localhost:3000/docs` and `http://localhost:3000/openapi.yaml`, and says that after a login with `POST /auth/login` in Swagger UI the browser keeps the session cookie, so "Try it out" works for the other endpoints.
- `CLAUDE.md` names `docs/openapi.yaml` under `## Docs`: read it before an endpoint, a request field or a response changes, and update it in the same change as the code.

## Edge cases

- `/docs` without the trailing slash: the 301 redirect above, not a 404.
- Swagger UI cannot set the session cookie itself, because the browser forbids it. Users log in through `POST /auth/login`, and the browser sends the cookie on later requests.
- 500, 413 and 415 are each defined once as shared responses with the `Error` schema, and no endpoint references them. The `info.description` caveat covers 400, 413 and 415.
- The document says nothing about which of 400 and 401 comes first on `/media`.
- `/docs` and `/openapi.yaml` themselves are not in the OpenAPI document.

## Out of scope

- Sorting by rating and filtering by type (later ROADMAP tasks).
- Client generation, a spec validator, API versioning, more than one server.
- Any change to API behaviour, including the 401/400 order and the 100 KB body limit.
- Any change to `PRD.md`.

## Open questions

None
