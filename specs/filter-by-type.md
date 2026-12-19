# Filter the media list by type

ROADMAP task: "Filter the media list by type." Status: implemented and mutation-tested (2026-12-19); all 9 mutations killed.

Add an optional `type` query parameter to `GET /media` that keeps only the user's items of one media type. Every decision below comes from the owner. Where the code and this spec disagree, stop and report; change neither the code nor a decision on your own.

Add no package. Change no database schema and add no index.

## Decisions

### Parameter

- One query parameter, `type`, with exactly one value per request: `book`, `movie`, `series` or `game`. Validate it with the existing `mediaTypeSchema`.
- Values are case-sensitive. Any other value is a 400 in the current validation format, `{ message, errors: { type: [...] } }`. This includes an unknown value (`type=anime`), a different case (`type=Book`), an empty value (`type=`), and a repeated parameter (`type=book&type=movie`, which Express passes as an array).
- Without `type`, the list contains items of every type, as today.
- Unknown query parameters stay ignored, including misspellings such as `types=book` or `Type=book`: `listMediaQuerySchema` stays non-strict. Open question 5 in `PRD.md` stays open.

### With the other parameters

- `type` and `status` combine with AND: `GET /media?type=book&status=completed` returns only completed books.
- Order of processing: first both filters, then the order (`sort`, or newest first without it), then `page` and `perPage` cut the page.
- `totalItems` and `totalPages` count only the items that pass both filters.
- The filter applies only to the user's own items: `userId` stays in `where`.
- Sorting stays exactly as in `specs/sort-by-rating.md`.
- The response format stays unchanged: `items`, `page`, `perPage`, `totalItems`, `totalPages`.
- A filter with no matching items returns 200 with `items: []`, `totalItems: 0` and `totalPages: 0`. A page past the end returns an empty list, as today.

### Out of scope

Filtering by several types, other new filters or a title search, any change to the completion rule, answers to the open questions in `PRD.md`, making the query schema strict, and marking the task done in `ROADMAP.md` (the owner decides that separately after the checks).

## Steps

1. **Schema.** In `src/media/media.schema.ts`, add `type: mediaTypeSchema.optional()` to `listMediaQuerySchema`. Done when `ListMediaQuery` has an optional `type` of the four media types and the schema stays non-strict.
2. **Controller and service.** In `src/media/media.controller.ts`, pass `type` from `res.locals.query` to `mediaService.list`. In `src/media/media.service.ts`, add `type` to `ListParams` and to the shared `where`, so `findMany` and `count` both use it. `orderBy` stays unchanged. Done when `npm run typecheck` passes.
3. **Tests.** In `src/media/media.router.test.ts`, add tests through `agent`. Put tests 1 to 4 and 6 in a new `describe("filtering by type")` inside `describe("GET /media")`, with a data set of several types and statuses, rated and unrated items, created in a known order. Put test 5 in `describe("another user's items")`, whose setup already gives the other user a `game`.
   1. `type=book` returns only the user's books, newest first; `totalItems` counts only books.
   2. `type=book&status=completed` returns only completed books; `totalItems` counts only them.
   3. `type` with `sort=rating_desc` and a small `perPage`: consecutive pages give the filtered items in the order from `specs/sort-by-rating.md`, with no repeats; `totalItems` and `totalPages` count only the filtered items.
   4. A type with no items returns 200 with `items: []`, `totalItems: 0` and `totalPages: 0`.
   5. `type=game` returns only the user's own games and leaves out the other user's game.
   6. 400 with `errors.type` for `type=anime`, `type=Book`, `type=` and `type=book&type=movie`.

   The existing tests for the default order, the status filter, pagination and sorting stay unchanged.

   Done when each new test fails against a broken version of what it checks (`type` left out of `where`, `type` only in `findMany` and not in `count`, `userId` left out of `where`, `type` accepted with any value) and passes against the real one. Each of these runs needs the owner's yes, as in step 4.

4. **Checks.** Run `npm run typecheck`, `npm run lint`, `npm run format:check`. Done when all three pass. Ask the owner before each `npm test` run, because its global setup deletes and recreates `test.db`; run it only after the owner says yes, and done when it passes. Then start the server with `node --env-file=.env src/server.ts`, log in as the demo user, and call `GET /media?type=book`, `GET /media?type=book&status=completed` and `GET /media?type=Book`: done when the first two return only the matching demo items and the third returns 400 with `errors.type`.
5. **PRD.** After the checks in step 4 pass, update exactly three sections of `PRD.md` to match the code: the list feature under `## Features` mentions the filter by type; `## Current code behaviour` describes the `type` filter, its AND with `status`, and its 400 cases; the list query entry under `## Business rules found in code` mentions `type`. `## Customer requirements`, `## Open questions` and every other section stay unchanged. Done when every bullet under "Parameter" and "With the other parameters" that changes behaviour has a matching line in those three sections.
