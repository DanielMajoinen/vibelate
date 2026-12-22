# Home Assistant integration

The API publishes a Home Assistant device over MQTT discovery. Entities appear
automatically in Home Assistant; no custom integration is needed.

```text
api ──MQTT──> broker (Nexus) ──> Home Assistant MQTT integration
     discovery: homeassistant/<component>/<node_id>/<key>/config  (retained)
     state:     <node_id>/<key>/state                              (retained)
     available: <node_id>/availability  online | offline (last will)
```

- `packages/home-assistant` builds discovery payloads and re-announces on every
  (re)connect and whenever Home Assistant publishes `homeassistant/status online`.
- `packages/nestjs-home-assistant` starts it on application bootstrap and marks
  the device offline on shutdown. Without `MQTT_URL` it is a silent no-op, so
  local development and tests need no broker.
- `apps/api/src/home-assistant/home-assistant.module.ts` declares the entities and
  mirrors application state into them.

## Adding an entity

1. Add an `EntityDefinition` to `entities` with a new, stable `key`. Keys are
   part of the unique ID: never rename one after deploying.
2. Call `homeAssistant.setState(key, value)` whenever the value changes.
   `binary_sensor` values are booleans; sensors take strings or numbers.
3. Reference it in `integrations/home-assistant/*.yaml` as
   `sensor.app_template_<entity name in snake case>`.

## Configuration

| Variable                          | Default          | Meaning                                 |
| --------------------------------- | ---------------- | --------------------------------------- |
| `MQTT_URL`                        | unset (disabled) | Broker, for example `mqtt://nexus:1883` |
| `MQTT_USERNAME` / `MQTT_PASSWORD` | unset            | Broker credentials, if required         |
| `HA_NODE_ID`                      | `app_template`   | Device identifier and topic prefix      |
| `HA_DISCOVERY_PREFIX`             | `homeassistant`  | Must match HA's MQTT discovery prefix   |

The Nexus broker listener is anonymous: any tailnet/LAN client can read the
retained topics. Publish only monitoring data, never secrets or personal data.

## Local testing

`pnpm stack:up` starts a Mosquitto broker and points the API at it. Watch the
topics with:

```sh
docker compose exec mosquitto mosquitto_sub -v -t 'homeassistant/#' -t 'app_template/#'
```

## Deploying the package and card

`integrations/home-assistant/package.yaml` adds alerting around the discovered
entities; `dashboard-card.yaml` is a sections-view grid. This repository is their
source of truth; Home Assistant's configuration lives in docker-stacks.

1. Copy `package.yaml` to docker-stacks as
   `stacks/home-assistant/config/tracked/packages/app_template.yaml` and open a
   pull request there (`python3 scripts/stacks.py validate` must pass).
2. After it deploys, confirm the discovered entity IDs match the package.
3. Replace `<tailnet>` in the card, then add it through the dashboard's raw
   configuration editor or the HA tools.

Update the docker-stacks copy whenever `package.yaml` changes here.
