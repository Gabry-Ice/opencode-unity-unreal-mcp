/**
 * Tipi e utilità condivisi dai moduli MCP (unity / unreal).
 */

export type Protocol = "legacy" | "auto" | "2026-07-28"

export interface UnityConfig {
  /** false disattiva il modulo Unity. */
  enabled?: boolean
  /** Nome del server MCP (default "unity"). */
  name?: string
  /** Percorso del relay. Se assente viene rilevato automaticamente. */
  relayPath?: string
  /** Argomenti passati al relay (default `["--mcp"]`). */
  args?: string[]
  /** Variabili d'ambiente aggiuntive per il processo relay. */
  environment?: Record<string, string>
  /** false espone gli strumenti fuori da Code Mode. */
  codemode?: boolean
  /** Negoziazione del protocollo MCP (default "legacy"). */
  protocol?: Protocol
  /** Condivide la connessione tra più directory. */
  pool?: boolean
}

export interface UnrealConfig {
  /** false disattiva il modulo Unreal. */
  enabled?: boolean
  /** Nome del server MCP (default "unreal"). */
  name?: string
  /** Endpoint Streamable HTTP (default "http://localhost:8000/mcp"). */
  url?: string
  /** Token inviato come header X-MCP-Capability-Token. */
  token?: string
  /** Header HTTP aggiuntivi. */
  headers?: Record<string, string>
  /** false espone gli strumenti fuori da Code Mode. */
  codemode?: boolean
  /** false disattiva OAuth (server solo-token). */
  oauth?: false
  /** Negoziazione del protocollo MCP (default "auto"). */
  protocol?: Protocol
  /** Condivide la connessione tra le directory. */
  pool?: boolean
}

export interface Options {
  unity?: boolean | UnityConfig
  unreal?: boolean | UnrealConfig
  /** false disattiva i comandi `/unity`, `/unreal` e `/mcp`. */
  commands?: boolean
}

/** Un server MCP pronto per `editor.set(name, config)`. */
export interface ServerSpec {
  kind: "unity" | "unreal"
  name: string
  config: Record<string, unknown>
  label: string
}

export const PLUGIN_ID = "unity-unreal-mcp"
export const STORAGE_KEY = "modules-enabled"

export const IS_WINDOWS = process.platform === "win32"

/** Normalizza un'opzione `boolean | oggetto` in `{ enabled, config }`. */
export function normalize<T extends object>(value: boolean | T | undefined): { enabled: boolean; config: T } {
  if (value === false) return { enabled: false, config: {} as T }
  if (value === true || value === undefined) return { enabled: true, config: {} as T }
  return { enabled: value.enabled !== false, config: value }
}

function homeDir(): string | undefined {
  return process.env.USERPROFILE ?? process.env.HOME ?? undefined
}

/** Rileva il percorso del relay MCP ufficiale di Unity per la piattaforma corrente. */
export function defaultUnityRelayPath(): string | undefined {
  const home = homeDir()
  if (!home) return undefined
  if (IS_WINDOWS) return `${home}\\.unity\\relay\\relay_win.exe`
  if (process.platform === "darwin") {
    const app = process.arch === "arm64" ? "relay_mac_arm64" : "relay_mac_x64"
    return `${home}/.unity/relay/${app}.app/Contents/MacOS/${app}`
  }
  return `${home}/.unity/relay/relay_linux`
}
