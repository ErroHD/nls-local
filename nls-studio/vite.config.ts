/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { fileURLToPath, URL } from "node:url"

// NLS Local (VITE_LOCAL=1, `npm run local`) never loads the team code (team logins, the closer's WhatsApp messages):
// the public customer repo does not contain these files, so their imports resolve to inert stand-ins here.
const TEAM_ONLY: Record<string, string> = {
  "shared/teamLogin.js": `export const TEAM_DOMAIN = ""
export const nameSlug = (n) => String(n || "")
export const loginEmail = (v) => String(v || "").trim().toLowerCase()
export const isTeamLogin = () => false
export const loginLabel = (e) => String(e || "")`,
  "shared/benya.js": `export const benyaMessage = () => ""
export const cancelMessage = () => ""
export const callLine = () => ""`,
  // the team's group cockpit (lazy route in App.tsx): not in the public repo, never shown in NLS Local
  "features/cockpit/CockpitPage": `export function CockpitPage() { return null }`,
}
const STUB = "\0nls-local-stub:"

function localStubs(): Plugin {
  return {
    name: "nls-local-stubs",
    enforce: "pre",
    resolveId(source) {
      const key = Object.keys(TEAM_ONLY).find((k) => source.replace(/\\/g, "/").endsWith(k))
      return key ? STUB + key : null
    },
    load(id) {
      return id.startsWith(STUB) ? TEAM_ONLY[id.slice(STUB.length)] : null
    },
  }
}

export default defineConfig({
  plugins: [...(process.env.VITE_LOCAL === "1" ? [localStubs()] : []), react(), tailwindcss()],
  // renders and ffmpeg probes in some tests take longer than 5 s on a busy disk (customers' local:check)
  test: { testTimeout: 30_000 },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
})
