# Optional RFID Support

The current model is QR-first, but RFID can be added without replacing the movement system.

## Database Additions

Add nullable RFID identifiers:

```sql
ALTER TABLE toolboxes ADD COLUMN rfid_tag TEXT UNIQUE;
ALTER TABLE tools ADD COLUMN rfid_tag TEXT UNIQUE;
CREATE TABLE rfid_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reader_id TEXT NOT NULL,
  rfid_tag TEXT NOT NULL,
  signal_strength INTEGER,
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw_payload JSONB NOT NULL DEFAULT '{}'
);
```

## API Additions

- `POST /rfid/read`
- `GET /rfid/readers/:readerId/events`
- `POST /rfid/map` for assigning a tag to a toolbox or tool

## Processing Model

RFID readers should publish raw read events. A worker process can infer movement after confidence checks, then call the same inventory movement service used by QR, web, and mobile. This keeps audit history and low stock analytics consistent.

