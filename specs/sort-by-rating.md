# Sort the media list by rating

ROADMAP task: "Sort the media list by rating." Status: implemented and verified (2026-12-18).

## Goal

Let a user order their media list by rating through an optional `sort` query parameter on `GET /media`. Every decision below comes from the owner.

## Behavior

Done when:

- `GET /media` accepts one optional query parameter, `sort`, with exactly two values:
  - `rating_desc`: highest rating first (5 to 1).
  - `rating_asc`: lowest rating first (1 to 5).
- Items with `rating: null` come last in both directions. They stay in the list, and `totalItems` counts them.
- Items with the same rating, and the items without a rating among themselves, are ordered by `createdAt` descending, then `id` descending. This tie-break is the same for both directions.
- Without `sort`, the order stays as before: `createdAt` descending, then `id` descending.
- `status` filters first, then the filtered set is sorted. Example: `GET /media?status=completed&sort=rating_desc` returns only completed items, sorted.
- The whole filtered set is sorted first, then `page` and `perPage` cut the page.
- The response format stays unchanged: `items`, `page`, `perPage`, `totalItems`, `totalPages`. `totalItems` and `totalPages` do not depend on `sort`.
- The API docs at `/docs` describe `sort`: both values, nulls last and the tie-break. The `GET /media` description says "newest first by default" and keeps the note on unknown query parameters.

## Edge cases

- Values are case-sensitive. Any other value is a 400 in the current validation format, `{ message, errors: { sort: [...] } }`. This includes an unknown value (`sort=rating`), an empty value (`sort=`), a different case (`sort=RATING_DESC`) and a repeated parameter (`sort=rating_asc&sort=rating_desc`).
- Items without a rating are all `planned` and `in_progress` items and completed items without a rating. With `status=completed`, the completed items without a rating come last.
- Equal ratings across a page boundary: the tie-break makes the order deterministic for an unchanged set of items. While no item is created, changed or deleted, consecutive pages neither repeat nor skip an item.
- There is no value for the default order (no `created_desc`).
- Unknown query parameters stay ignored.

## Out of scope

- Sorting by any other field.
- A value for the default order.
- Filtering by type (the next ROADMAP task).
- A database index on `rating`.
- Any change to the completion rule.
- Making unknown query parameters an error.

## Open questions

These open questions in `PRD.md` touch this feature. They stay open; this feature keeps the current behaviour.

- Question 4: can a completed item have no rating? Today it can, and such items sort with the unrated items, last.
- Question 5: how should the API treat an unknown query parameter? Today it is ignored.
