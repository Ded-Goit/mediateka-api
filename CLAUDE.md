# mediateka-api

A REST API for a personal list of books, movies, series and games. Educational project. Node 24, Express 5, Prisma 7 with SQLite, Zod 4. ESM TypeScript that Node runs directly: there is no build step.

## Architecture

- Feature folders `src/auth/` and `src/media/`. Each request goes router → controller → service → Prisma:
  - `*.router.ts` attaches `validate` and `authenticate`.
  - `*.controller.ts` reads the validated input, calls the service and sends the response.
  - `*.service.ts` runs the Prisma queries and throws business errors with `createError(status, message)` from `http-errors`. There is no repository layer.
- `src/app.ts` mounts the routers, then `notFound`, then `errorHandler` last.
- Express 5 forwards errors thrown in async handlers and middleware to `errorHandler`. Throw the error; the handler formats the response.
- The Prisma client is generated into `generated/prisma/` (gitignored). Import Prisma types and enums from there, as `src/media/media.schema.ts` does.
- Write erasable TypeScript (`erasableSyntaxOnly` in `tsconfig.json`): unions and `as const` objects instead of `enum`, `namespace` or constructor parameter properties. Relative imports keep the `.ts` extension.

## Reuse before you add

- **Validation:** `validate({ body, query, params })` in `src/middleware/validate.ts`. The parsed body replaces `req.body`. Parsed query and params go to `res.locals.query` and `res.locals.params`; type them as `src/media/media.controller.ts:11-12` does.
- **Current user:** the `authenticate` middleware, then `getAuthUser(res)`, both in `src/middleware/authenticate.ts`.
- **Errors:** `errorHandler` in `src/middleware/error-handler.ts`. A `ZodError` becomes 400 `{ message, errors: { field: [messages] } }`. An http-error becomes `{ message }`.
- **Schemas:** extend the existing ones.
  - `src/media/media.schema.ts`: `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`.
  - `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema`.
- **Completion rule:** `applyCompletionRule` in `src/media/completion-rule.ts` is the single place that derives `status`, `rating` and `completedAt`. Every create and update goes through it.
- **Ownership:** every media query filters by `userId`. Another user's item is a 404. Responses use `mediaSelect` in `src/media/media.service.ts`, which leaves out `userId`.
- **Config:** read settings from `env` in `src/config/env.ts`.

## Commands

These pass (checked 2026-12-18):

- `npm run typecheck`
- `npm run lint`
- `npm run format:check`. It also checks Markdown, so docs must pass it.

Start the server: `node --env-file=.env src/server.ts`. It listens on `http://localhost:3000`. Demo login: `demo@example.com` / `password123`. `npm run dev` adds `--watch`. On the owner's Windows machine it has started and printed `Server listening on http://localhost:3000`, but on 2026-12-18 it kept restarting on `node_modules` changes and did not reach that line.

Setup is already done with `npm run setup` and `npm run db:reset`. `npm run db:reset` deletes all data in `dev.db` and reloads the seed: ask the user before you run it.

## Tests

- Vitest with supertest. Test files sit next to the code as `src/**/*.test.ts`.
- The tests use `test.db`. The global setup (`vitest.global-setup.ts`) deletes it and applies the migrations before every run.
- Test files run one at a time. Each HTTP test starts with `prisma.user.deleteMany()`, which cascades to sessions and items.
- Use `request.agent(app)` to keep the session cookie between requests, as `src/media/media.router.test.ts` does.

## Pitfalls

- Body schemas are strict: an unknown key is a 400. `listMediaQuerySchema` is not strict: unknown query parameters are ignored.
- `errorHandler` treats every http-error with status 400 as a malformed JSON body (`errors.body`). For a field error, throw a `ZodError` with a `path`, as `src/media/completion-rule.ts:24-30` does.
- The `rating` column has no database constraint. `ratingSchema` (integer 1–5) is the only guard.
- When an item leaves `completed`, its rating and completion date are cleared. This is current code behaviour, not a confirmed requirement: keep it unless the user decides otherwise.

## Docs

- `PRD.md`: product rules, customer requirements kept apart from current code behaviour, and open questions. Read it before you change business behaviour (status, rating, completion, ownership, validation) or when a requirement looks unspecified. Bring open questions to the user; leave the answer to them.
- `README.md`: setup steps and curl examples.
- `docs/openapi.yaml`: the OpenAPI spec of the API, served at `/docs`. Read it before you add or change an endpoint, a request field or a response.
- An endpoint change is done only when `docs/openapi.yaml` matches it: its parameters, request body fields, responses and status codes. Update `docs/openapi.yaml` in the same change as the code. The OpenAPI requirement applies even when it is not explicitly listed in a feature spec or implementation plan. The final report names the OpenAPI change.
- `ROADMAP.md`: planned tasks in priority order. Read it when you choose the next task, or before you change an endpoint, the media list, or the API docs.
