# SDK Compatibility Rules

## Contract policy

- SDK payloads are backward compatible within major version `0` for schema version `1`.
- `schema_version` must be included in all outbound crash and replay payloads.
- Unknown fields should be ignored by backend readers.

## Endpoint policy

- Crash endpoint: `ingestion_endpoint`
- Replay endpoint: `replay_endpoint`

Both endpoints must support idempotent retries based on `event_id`.

## Queue persistence policy

- Queue file is versioned using `schema_version` per queue item.
- Unknown future queue schema entries are skipped, not processed.
- Corrupt queue files are renamed and reset automatically.
