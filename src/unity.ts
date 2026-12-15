import { existsSync } from "node:fs"
import { PLUGIN_ID, defaultUnityRelayPath, normalize, type Options, type ServerSpec, type UnityConfig } from "./shared"

/**
 * Modulo MCP Unity — server locale (stdio) tramite il relay ufficiale
 * `~/.unity/relay/relay_win.exe --mcp`.
 *
 * `forceEnabled` permette di forzare lo stato (toggle a runtime) ignorando l'opzione `enabled`.
 */
export function resolveUnity(options: Options, forceEnabled?: boolean): ServerSpec | undefined {
  const { enabled, config } = normalize<UnityConfig>(options.unity)
  const on = forceEnabled ?? enabled
  if (!on) return undefined

  const relay = config.relayPath ?? defaultUnityRelayPath()
  if (!relay || !existsSync(relay)) {
    console.warn(
      `[${PLUGIN_ID}] relay Unity non trovato` +
        (relay ? ` (${relay})` : "") +
        ". Apri l'editor Unity una volta per installare il relay, oppure imposta options.unity.relayPath.",
    )
    return undefined
  }

  const name = config.name ?? "unity"
  const cfg: Record<string, unknown> = {
    type: "local",
    command: [relay, ...(config.args ?? ["--mcp"])],
    protocol: config.protocol ?? "legacy",
  }
  if (config.environment) cfg.environment = config.environment
  if (config.codemode !== undefined) cfg.codemode = config.codemode
  if (config.pool !== undefined) cfg.pool = config.pool

  return { kind: "unity", name, config: cfg, label: `unity "${name}" -> ${relay}` }
}
