# mediateka-api: product requirements

## Product

mediateka-api is a REST API for a personal media list: books, movies, series and games. A person keeps track of what they plan to read, watch or play, what they are on now, and what they have finished, with a rating for finished items.

- **Users:** each user is one person with their own list.
- **Clients:** there is no frontend. Clients call the API over HTTP, for example with `curl`.
- **Status:** an educational project. It runs locally only; no deployment is set up.

## Customer requirements

Confirmed by the product owner (2026-12-14, reconfirmed 2026-12-18):

1. Each user is one person with their own personal list. Users do not see each other's items.
2. A media item has a type: book, movie, series or game. No other types are needed.
3. A rating is an integer from 1 to 5.
4. A rating is allowed only on completed items.
5. There are no other business rules, limits or roles.

## Features

- Register, log in, log out, and get the current user. A session cookie keeps the user logged in.
- Create, read, update and delete media items in the user's own list.
- List the user's items with pagination, an optional status filter, an optional type filter, and optional sorting by rating.

## Planned work

These are homework tasks, not business rules:

1. API documentation with OpenAPI and Swagger UI.
2. Sort the list by rating.
3. Filter the list by type.

## Current code behaviour

This is what the code does today. Only the points that match a customer requirement above are confirmed; the rest is implementation, not a requirement.

- A new item without a status is `planned`. Statuses are `planned`, `in_progress` and `completed`.
- When an item becomes completed, `completedAt` is set to the current time. While it stays completed, `completedAt` is kept.
- A completed item may have no rating.
- A rating sent for an item that is not completed is rejected with 400.
- When an item leaves `completed`, its rating and `completedAt` are cleared. If it is completed again later, it gets a new `completedAt` and no rating unless a rating is sent with that change.
- A rating cannot be cleared while the item stays completed: the API does not accept `null` for `rating`.
- Titles are trimmed and must be 1 to 100 characters. Duplicate titles are allowed, also with the same type.
- Another user's item returns 404, the same as a missing item.
- The list is ordered newest first by default. With `sort=rating_desc` or `sort=rating_asc` it is ordered by rating; items without a rating come last, and items with the same rating stay newest first. A page past the end returns an empty list.
- With `type`, the list holds only items of that type: `book`, `movie`, `series` or `game`. `type` and `status` can be combined; an item must match both. The filters apply before sorting and pagination, and `totalItems` counts only the matching items. Any other `type` value is rejected with 400: an unknown value, a different case (`type=Book`), an empty value or a repeated parameter.
- Unknown fields in a request body are rejected with 400. Unknown query parameters are ignored.
- Emails are stored in lowercase and must be unique. Passwords have at least 8 characters at registration.
- Registration also logs the user in. A session lasts 7 days.

## Open questions

The product owner has not decided these. Do not answer them in code or docs without the owner.

1. Can a completed item's rating be cleared while the item stays completed?
2. What should happen to the rating and the completion date when an item leaves `completed`? The current behaviour is above.
3. Are two items with the same title and the same type allowed?
4. Can a completed item have no rating?
5. How should the API treat an unknown query parameter: ignore it or return 400?

## Business rules found in code

- Each item belongs to one user, and deleting a user deletes the user's items and sessions: `prisma/schema.prisma:37`, `prisma/schema.prisma:50`.
- Media types book, movie, series, game: `prisma/schema.prisma:11-16`, `src/media/media.schema.ts:4`.
- Statuses planned, in_progress, completed; default `planned`: `prisma/schema.prisma:18-22`, `prisma/schema.prisma:46`, `src/media/media.schema.ts:5`, `src/media/media.schema.ts:15`.
- All media routes require a logged-in user: `src/media/media.router.ts:14`.
- Every media query is limited to the user's own items, and another user's item is a 404: `src/media/media.service.ts:66`, `src/media/media.service.ts:86-95`, `src/media/media.service.ts:120-136`, `src/media/media.service.ts:139-146`.
- Responses do not include `userId`: `src/media/media.service.ts:15-24`.
- Rating is an integer from 1 to 5: `src/media/media.schema.ts:10`. The database column has no constraint: `prisma/schema.prisma:47`.
- Rating only on completed items, otherwise 400: `src/media/completion-rule.ts:22-31`.
- Leaving `completed` clears rating and `completedAt`: `src/media/completion-rule.ts:32`.
- Staying completed keeps `completedAt` and keeps the old rating unless a new one is sent: `src/media/completion-rule.ts:35-41`.
- Becoming completed sets `completedAt` to now; rating is optional: `src/media/completion-rule.ts:43`.
- The completion rule runs on create and update: `src/media/media.service.ts:102`, `src/media/media.service.ts:120-121`.
- Title is trimmed, 1 to 100 characters, with no uniqueness rule: `src/media/media.schema.ts:8`, `prisma/schema.prisma:44`.
- Request bodies are strict; an update needs at least one field: `src/media/media.schema.ts:12-17`, `src/media/media.schema.ts:19-30`.
- List query: optional status filter, optional type filter, optional `sort` (`rating_desc`, `rating_asc`), `page` from 1, `perPage` from 1 to 100 (default 20), not strict: `src/media/media.schema.ts:6`, `src/media/media.schema.ts:32-38`. The status and type filters apply together to the items and to `totalItems`, through one `where` shared by `findMany` and `count`: `src/media/media.service.ts:66-75`.
- List order: newest first, then by id; with `sort`, by rating with nulls last, then newest first, then by id: `src/media/media.service.ts:46-60`, `src/media/media.service.ts:71`.
- Email is lowercased and unique; a taken email is 409: `src/auth/auth.schema.ts:3`, `prisma/schema.prisma:26`, `src/auth/auth.service.ts:48-53`.
- Password: at least 8 characters to register: `src/auth/auth.schema.ts:7`.
- Login returns the same error for an unknown email and a wrong password: `src/auth/auth.service.ts:62-67`.
- Registration starts a session: `src/auth/auth.controller.ts:15-17`.
- A session lasts 7 days and an expired session is deleted when it is next used: `src/auth/auth.service.ts:9`, `src/auth/auth.service.ts:91-94`.
- Only a hash of the session token is stored: `src/auth/auth.service.ts:30`, `src/helpers/hash-token.ts:3-5`.
