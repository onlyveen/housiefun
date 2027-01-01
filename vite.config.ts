import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Every build gets its own id, baked into the app and published as /version.json.
// Open apps compare the two to know when a newer version is out.
const build = Date.now().toString(36);
const version: Plugin = {
  name: "version",
  generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ build }) }); },
};
export default defineConfig({ plugins: [react(), version], define: { __BUILD__: JSON.stringify(build) } });
