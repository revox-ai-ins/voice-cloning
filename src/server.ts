import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createElevenLabsProvider } from "./elevenlabs.js";

const config = loadConfig();
const app = createApp(config, createElevenLabsProvider(config.ELEVENLABS_API_KEY));

app.listen(config.PORT, "0.0.0.0", () => {
  console.log(`Revox voice clone API listening on port ${config.PORT}`);
});

