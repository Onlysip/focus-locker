import mqtt from "mqtt";
import { SimFleet, PROTOCOL } from "./fleet.mjs";

// Multi-device MQTT simulator. Each device connects with its own credentials,
// subscribes to its own command topic, and delegates command handling to the
// shared SimFleet (per-device isolated state). Emits contract-compliant
// presence/heartbeat/ack/state messages on the device's own topic namespace.
//
// Configure via .env: MQTT_URL, MQTT_USERNAME, MQTT_PASSWORD, DEVICE_COUNT.

const count = Number(process.env.DEVICE_COUNT ?? 3);
const ids = Array.from({ length: count }, (_, i) => `sim-${String(i + 1).padStart(3, "0")}`);
const fleet = new SimFleet(ids);

for (const id of ids) {
  const client = mqtt.connect(process.env.MQTT_URL, {
    username: process.env.MQTT_USERNAME,
    password: process.env.MQTT_PASSWORD,
    clientId: `afl-${id}`,
  });
  const commandTopic = fleet.topicFor(id, "command");

  client.on("connect", () => {
    client.subscribe(commandTopic);
    client.publish(
      fleet.topicFor(id, "presence"),
      JSON.stringify(fleet.message(id, "PRESENCE", { online: true })),
      { retain: true },
    );
    setInterval(() => {
      client.publish(
        fleet.topicFor(id, "heartbeat"),
        JSON.stringify(fleet.message(id, "HEARTBEAT", {
          state: fleet.stateOf(id).state,
          rssi: -40 - Math.floor(Math.random() * 30),
        })),
      );
    }, 15000);
  });

  client.on("message", (_topic, payload) => {
    const command = JSON.parse(payload.toString());
    // SimFleet mutates only the target device and returns contract-compliant ACK/STATE.
    const { ack, state } = fleet.handleCommand(command);
    client.publish(fleet.topicFor(id, "ack"), JSON.stringify(ack), { qos: 1 });
    client.publish(fleet.topicFor(id, "state"), JSON.stringify(state), { retain: true });
  });
}

console.log(`[afl-simulator] ${ids.length} devices online: ${ids.join(", ")} (${PROTOCOL.topicPrefix}/...)`);
