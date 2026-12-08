# Security Specification — Salvando animalitos del acecho de cazadores furtivos

## 1. Data Invariants
1. **Zero PII Storage**: Neither `/visits/{visitorId}` nor `/stats/visits` stores emails, IP addresses, user agents, or personal names. Only an anonymous client UUID (`8..80` alphanumeric/underscore/hyphen characters), a bounded country label (`1..60` chars), and server timestamps are persisted.
2. **Idempotent Atomic Counting**: A `/visits/{visitorId}` document CANNOT be created unless `/stats/visits` is atomically created or updated in the exact same transaction with `lastVisitorId == visitorId` and `totalExternalVisits` incremented by exactly `1`.
3. **Atomic Self-Exclusion**: Deleting `/visits/{visitorId}` (when creator mode excludes a browser) CANNOT occur unless `/stats/visits` is atomically updated in the exact same transaction with `lastVisitorId == visitorId` and `totalExternalVisits` decremented by exactly `1` (never below `0`).
4. **No Collection Scraping (`list` Forbidden)**: `allow list` is unconditionally `false` across `/visits`, `/stats`, and `/test`. Only single-document `get` on `/visits/{visitorId}`, `/stats/visits`, and `/test/connection` is permitted.
5. **Strict Server Timestamps & Bounded Keys**: All writes require exact `request.time` timestamps (`createdAt == request.time`, `updatedAt == request.time`), strict `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, and bounded string/map sizes.

## 2. The "Dirty Dozen" Attack Payloads (Expected: `PERMISSION_DENIED`)
1. **Collection List Scraping (`LIST /visits`)**: Attempt to list `/visits` to enumerate all visitor IDs.
2. **Collection List Scraping (`LIST /stats`)**: Attempt to list `/stats`.
3. **Oversized Visitor ID Poisoning (`CREATE /visits/{1500_char_id}`)**: Attempt to create `/visits/` with an ID exceeding 80 chars or invalid characters (`$bad/id`).
4. **Shadow Field Injection (`CREATE /visits/{visitorId}`)**: Include ghost field `{ country: "Argentina", createdAt: request.time, isAdmin: true }`.
5. **Orphaned Visit Without Stats Sync (`CREATE /visits/{visitorId}`)**: Create `/visits/{visitorId}` standalone without atomically updating `/stats/visits`.
6. **Spoofed Client Timestamp (`CREATE /visits/{visitorId}`)**: Set `createdAt` to a backdated/future client timestamp instead of `request.time`.
7. **Arbitrary Counter Inflation (`UPDATE /stats/visits`)**: Attempt to jump `totalExternalVisits` by `+500` instead of `+1`.
8. **Duplicate Visitor Replay in Stats (`UPDATE /stats/visits`)**: Attempt to increment `totalExternalVisits` referencing an already existing `/visits/{visitorId}` without creating a new visit document.
9. **Negative Counter Underflow (`UPDATE /stats/visits`)**: Attempt to decrement `totalExternalVisits` below `0` or without atomically deleting the referenced `/visits/{visitorId}`.
10. **Non-Singleton Stats Document (`CREATE /stats/evil_doc`)**: Attempt to write a document in `/stats/` with `statId != 'visits'`.
11. **Oversized Country / Map Exhaustion (`CREATE /visits/{visitorId}`)**: Send a 2KB `country` string or >200 map keys in `countries`.
12. **Visit Immutability Tampering (`UPDATE /visits/{visitorId}`)**: Attempt to update an existing `/visits/{visitorId}` record.
