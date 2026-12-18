# Sort the media list by rating

ROADMAP task: "Sort the media list by rating." Status: spec agreed with the owner (2026-12-18), not implemented.

Add an optional `sort` query parameter to `GET /media` that orders the user's items by rating. Every decision below comes from the owner. Where the code and this spec disagree, stop and report; change neither the code nor a decision on your own.

Add no package.

## Decisions

### Parameter

- One query parameter, `sort`, with exactly two values:
  - `rating_desc`: highest rating first (5 to 1).
  - `rating_asc`: lowest rating first (1 to 5).
- Values are case-sensitive. Any other value is a 400 in the current validation format, `{ message, errors: { sort: [...] } }`. This includes an empty value (`sort=`), a different case (`sort=RATING_DESC`), and a repeated parameter (`sort=rating_asc&sort=rating_desc`, which Express passes as an array).
- Without `sort`, the order stays as it is today: `createdAt` descending, then `id` descending. There is no value for this default order (no `created_desc`).
- Unknown query parameters stay ignored: `listMediaQuerySchema` stays non-strict.

### Order

- Items with `rating: null` always come last, in both directions. They stay in the list, and `totalItems` counts them. These are all `planned` and `in_progress` items and completed items without a rating.
- Items with the same rating, and the items without a rating among themselves, keep the current order: `createdAt` descending, then `id` descending. This tie-break is the same for both directions. It makes the order deterministic for an unchanged set of items, so pagination is stable: while no item is created, changed or deleted, consecutive pages neither repeat nor skip an item.
- Prisma form: `[{ rating: { sort: "desc" | "asc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }]`. The generated client for SQLite accepts `nulls` on `rating` (`Prisma.SortOrderInput`); the tests confirm it at runtime.

### With the other parameters

- `status` filters first, then the filtered set is sorted. Example: `GET /media?status=completed&sort=rating_desc`.
- The whole filtered set is sorted first, then `page` and `perPage` cut the page.
- The response format stays unchanged: `items`, `page`, `perPage`, `totalItems`, `totalPages`. `totalItems` does not depend on `sort`.

### Out of scope

Sorting by any other field, a value for the default order, filtering by type (the next ROADMAP task), a database index on `rating`, any change to the completion rule or to the open questions in `PRD.md`, and making the query schema strict.

## Steps

1. **Schema.** In `src/media/media.schema.ts`, add `sort` to `listMediaQuerySchema` as an optional enum of `rating_desc` and `rating_asc`. Done when `ListMediaQuery` has `sort?: "rating_desc" | "rating_asc"` and the schema stays non-strict.
2. **Controller and service.** In `src/media/media.controller.ts`, pass `sort` from `res.locals.query` to `mediaService.list`. In `src/media/media.service.ts`, add `sort` to `ListParams` and build `orderBy` from it as under "Order"; without `sort`, `orderBy` is the current one. `where` and `count` stay unchanged. Done when `npm run typecheck` passes.
3. **Tests.** In `src/media/media.router.test.ts`, inside `describe("GET /media")`, add tests through `agent`. Use a data set with several items of the same rating, completed items without a rating, and `planned` items, created in a known order:
   1. `sort=rating_desc`: rated items 5 to 1; same rating newest first; all items without a rating last, newest first.
   2. `sort=rating_asc`: rated items 1 to 5; same rating newest first; items without a rating last.
   3. `status=completed&sort=rating_desc`: only completed items, sorted, completed items without a rating last; `totalItems` counts only completed items.
   4. Pagination with `sort`: consecutive pages with a small `perPage`, split inside a group of equal ratings, together give the full sorted list with no repeats; `totalItems` and `totalPages` equal the values without `sort`.
   5. 400 with `errors.sort` for `sort=rating`, `sort=RATING_DESC`, `sort=` and `sort=rating_asc&sort=rating_desc`.

   The existing test "lists the newest items first by default" covers the order without `sort`; keep it unchanged.

   Done when each new test fails against a broken version of what it checks (nulls placed first, tie-break reversed, `sort` ignored, `sort` accepted with any value) and passes against the real one. Each of these runs needs the owner's yes, as in step 6.

4. **OpenAPI.** In `docs/openapi.yaml`, on `GET /media`: add the `sort` query parameter (`schema: { type: string, enum: [rating_desc, rating_asc] }`) with a description of both values, nulls last, and the tie-break. Change the endpoint description from "newest first" to "newest first by default; see `sort`". Keep the existing note on unknown query parameters. Done when every bullet under "Parameter", "Order" and "With the other parameters" maps to a place in the file.
5. **PRD.** In `PRD.md`, update exactly three sections to match the code: the list feature under `## Features` mentions sorting by rating; the list order under `## Current code behaviour` says newest first by default and describes `sort`; the list query and list order entries under `## Business rules found in code` mention `sort`. `## Customer requirements` and `## Open questions` stay unchanged. Done when no line in `PRD.md` says the list has only one order.
6. **Checks.** Run `npm run typecheck`, `npm run lint`, `npm run format:check`. Done when all three pass. Ask the owner before each `npm test` run, because its global setup deletes and recreates `test.db`; run it only after the owner says yes, and done when it passes. Then start the server with `node --env-file=.env src/server.ts`, log in as the demo user, and call `GET /media?sort=rating_desc` and `GET /media?sort=rating_asc`: done when the demo items come back in the order described under "Order".
