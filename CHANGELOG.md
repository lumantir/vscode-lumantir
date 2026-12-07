# Changelog

## 0.1.1

- Calls the Lumantir tools by their English names (`world_state`, `wars`, `markets`, `forecasts`, `events`, `tension`, `air_traffic`, `vessels`, `what_if`, `track_record`) with English arguments (`language`, `limit`, `region`, `query`...). The server still accepts the old Portuguese names, so earlier versions keep working.

## 0.1.0

- Status bar: risk from 1 to 5 plus one live number that rotates every 8 seconds, refreshed every 30 minutes.
- Commands: Ask the world (Now, Watch a region, Should I worry about…, What if…, Briefing), Show briefing, Set API key, Get a key.
- Key stored in the editor's secret storage.
