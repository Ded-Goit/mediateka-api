# Filter the media list by type

ROADMAP task: "Filter the media list by type." Status: implemented and mutation-tested (2026-12-19); all 9 mutations killed.

## Goal

Let a user see only their items of one media type through an optional `type` query parameter on `GET /media`. Every decision below comes from the owner.

## Behavior

Done when:

- `GET /media` accepts one optional query parameter, `type`, with exactly one value per request: `book`, `movie`, `series` or `game`. These are the same values as the `type` field of an item.
- `GET /media?type=book` returns only the user's books.
- Without `type`, the list contains items of every type, as before.
- `type` and `status` combine with AND: `GET /media?type=book&status=completed` returns only completed books.
- Order of processing: first both filters, then the order (`sort`, or newest first without it), then `page` and `perPage` cut the page.
- `totalItems` and `totalPages` count only the items that pass both filters.
- Sorting stays exactly as in `specs/sort-by-rating.md`.
- The response format stays unchanged: `items`, `page`, `perPage`, `totalItems`, `totalPages`.

## Edge cases

- Values are case-sensitive. Any other value is a 400 in the current validation format, `{ message, errors: { type: [...] } }`. This includes an unknown value (`type=anime`), a different case (`type=Book`), an empty value (`type=`) and a repeated parameter (`type=book&type=movie`).
- A type with no matching items returns 200 with `items: []`, `totalItems: 0` and `totalPages: 0`.
- A page past the end returns an empty list, as before.
- Another user's items never appear, also when they have the requested type: `type=game` returns only the user's own games.
- With `type` and `sort` and a small `perPage`, consecutive pages give the filtered items in the sorted order, with no repeats.
- Misspelled parameters such as `types=book` or `Type=book` are unknown parameters: they are ignored, and the list contains every type.

## Out of scope

- Filtering by several types at once.
- Other new filters or a title search.
- Any change to the database schema, including a new index.
- Any change to the completion rule.
- Making unknown query parameters an error.
- Marking the task done in `ROADMAP.md`: the owner decides that separately after the checks.

## Open questions

- Question 5 in `PRD.md`: how should the API treat an unknown query parameter? It stays open. Today unknown parameters are ignored, so a misspelled `type` returns the unfiltered list.
