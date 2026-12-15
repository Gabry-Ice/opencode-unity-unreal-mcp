import { Plugin } from "@opencode/plugin"
import { existsSync } from "node:fs"

/**
 * opencode-unity-unreal-mcp
 *
 * Collega OpenCode ai server MCP degli editor di videogiochi:
 *
 *  - Unity  -> server MCP ufficiale (`com.unity.ai.assistant`), avviato in locale
 *              tramite il relay `~/.unity/relay/relay_win.exe --mcp` (stdio).
 *  - Unreal -> server MCP ufficiale di Epic (`ModelContextProtocol` plugin),
 *              raggiunto via HTTP su `http://localhost:8000/mcp`.
 *
 * Il plugin registra i due server MCP con `ctx.mcp.transform`, aggiunge i comandi
 * di comodo `/unity` e `/unreal`, e ogni valore e' sovrascrivibile dalle opzioni
 * del plugin (vedi README).
 */

// --- Tipi delle opzioni (tutte opzionali) ---------------------------------

type Protocol = "legacy" | "auto" | "2026-07-28"

interface UnityConfig {
  /** false disattiva del tutto il server Unity. */
  enabled?: boolean
  /** Nome del server MCP (default "unity"). Determina i nomi degli strumenti. */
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
  /** Condivide la connessione tra piu' directory (default: false). */
  pool?: boolean
}

interface UnrealConfig {
  /** false disattiva del tutto il server Unreal. */
  enabled?: boolean
  /** Nome del server MCP (default "unreal"). */
  name?: string
  /** Endpoint Streamable HTTP (default "http://localhost:8000/mcp"). */
  url?: string
  /** Token di capacita'/autenticazione inviato come header X-MCP-Capability-Token. */
  token?: string
  /** Header HTTP aggiuntivi. */
  headers?: Record<string, string>
  /** false espone gli strumenti fuori da Code Mode. */
  codemode?: boolean
  /** false disattiva OAuth (utile per server solo-token). */
  oauth?: false
  /** Negoziazione del protocollo MCP (default "auto"). */
  protocol?: Protocol
  /** Condivide la connessione tra le directory (default: true lato OpenCode). */
  pool?: boolean
}

interface Options {
  unity?: boolean | UnityConfig
  unreal?: boolean | UnrealConfig
  /** false disattiva i comandi `/unity` e `/unreal` (default: attivi). */
  commands?: boolean
}

const PLUGIN_ID = "unity-unreal-mcp"
const IS_WINDOWS = process.platform === "win32"

// --- Rilevamento del relay Unity ------------------------------------------

function homeDir(): string | undefined {
  return process.env.USERPROFILE ?? process.env.HOME ?? undefined
}

function defaultUnityRelayPath(): string | undefined {
  const home = homeDir()
  if (!home) return undefined
  if (IS_WINDOWS) return `${home}\\.unity\\relay\\relay_win.exe`
  if (process.platform === "darwin") {
    const app = process.arch === "arm64" ? "relay_mac_arm64" : "relay_mac_x64"
    return `${home}/.unity/relay/${app}.app/Contents/MacOS/${app}`
  }
  return `${home}/.unity/relay/relay_linux`
}

function normalize<T extends object>(value: boolean | T | undefined): { enabled: boolean; config: T } {
  if (value === false) return { enabled: false, config: {} as T }
  if (value === true || value === undefined) return { enabled: true, config: {} as T }
  return { enabled: value.enabled !== false, config: value }
}

export default Plugin.define({
  id: PLUGIN_ID,
  async setup(ctx) {
    const options = (ctx.options ?? {}) as unknown as Options

    const unity = normalize<UnityConfig>(options.unity)
    const unreal = normalize<UnrealConfig>(options.unreal)

    // ---- Unity: server locale stdio ----
    const unityName = unity.config.name ?? "unity"
    let unityCommand: string[] | undefined

    if (unity.enabled) {
      const detected = unity.config.relayPath ?? defaultUnityRelayPath()
      if (detected && existsSync(detected)) {
        unityCommand = [detected, ...(unity.config.args ?? ["--mcp"])]
      } else {
        console.warn(
          `[${PLUGIN_ID}] Relay Unity non trovato` +
            (detected ? ` (${detected})` : "") +
            ". Apri l'editor Unity una volta per installare il relay, oppure imposta " +
            "options.unity.relayPath. Il server MCP Unity non e' stato registrato.",
        )
      }
    }

    // ---- Unreal: server remoto HTTP ----
    const unrealName = unreal.config.name ?? "unreal"
    const unrealUrl = unreal.config.url ?? "http://localhost:8000/mcp"
    const unrealHeaders: Record<string, string> = { ...(unreal.config.headers ?? {}) }
    if (unreal.config.token) unrealHeaders["X-MCP-Capability-Token"] = unreal.config.token

    await ctx.mcp.transform((editor) => {
      if (unityCommand) {
        editor.set(unityName, {
          type: "local",
          command: unityCommand,
          protocol: unity.config.protocol ?? "legacy",
          ...(unity.config.environment ? { environment: unity.config.environment } : {}),
          ...(unity.config.codemode === undefined ? {} : { codemode: unity.config.codemode }),
          ...(unity.config.pool === undefined ? {} : { pool: unity.config.pool }),
        })
      }

      if (unreal.enabled) {
        editor.set(unrealName, {
          type: "remote",
          url: unrealUrl,
          protocol: unreal.config.protocol ?? "auto",
          ...(Object.keys(unrealHeaders).length > 0 ? { headers: unrealHeaders } : {}),
          ...(unreal.config.oauth === false ? { oauth: false as const } : {}),
          ...(unreal.config.codemode === undefined ? {} : { codemode: unreal.config.codemode }),
          ...(unreal.config.pool === undefined ? {} : { pool: unreal.config.pool }),
        })
      }
    })

    const configured = [
      unityCommand ? `unity "${unityName}" -> ${unityCommand[0]}` : null,
      unreal.enabled ? `unreal "${unrealName}" -> ${unrealUrl}` : null,
    ].filter(Boolean)

    if (configured.length > 0) {
      console.log(`[${PLUGIN_ID}] server MCP configurati: ${configured.join(" | ")}`)
    } else {
      console.warn(`[${PLUGIN_ID}] nessun server MCP configurato`)
    }

    // ---- Comandi di comodo ----
    if (options.commands !== false && ctx.command?.transform) {
      const names = { unity: unityName, unreal: unrealName }
      await ctx.command.transform((editor) => {
        if (unityCommand) {
          editor.add({
            name: "unity",
            description: "Esegui un compito nell'editor Unity tramite il server MCP",
            execute: async ({ sessionID, prompt, delivery }) => {
              await ctx.session.prompt({
                ...prompt,
                sessionID,
                text:
                  `Usa gli strumenti MCP del server "${names.unity}" (Unity Editor) per completare ` +
                  `questa richiesta. Controlla prima lo stato dell'editor/connessione e poi agisci.\n\n` +
                  prompt.text,
                delivery,
              })
            },
          })
        }
        if (unreal.enabled) {
          editor.add({
            name: "unreal",
            description: "Esegui un compito nell'editor Unreal tramite il server MCP",
            execute: async ({ sessionID, prompt, delivery }) => {
              await ctx.session.prompt({
                ...prompt,
                sessionID,
                text:
                  `Usa gli strumenti MCP del server "${names.unreal}" (Unreal Editor) per completare ` +
                  `questa richiesta.\n\n` +
                  prompt.text,
                delivery,
              })
            },
          })
        }
      })
    }

    return () => {
      console.log(`[${PLUGIN_ID}] plugin scaricato`)
    }
  },
})
