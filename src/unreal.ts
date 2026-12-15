import { normalize, type Options, type ServerSpec, type UnrealConfig } from "./shared"

/**
 * Modulo MCP Unreal — server remoto HTTP (server MCP ufficiale Epic
 * `ModelContextProtocol`, default `http://localhost:8000/mcp`).
 *
 * `forceEnabled` permette di forzare lo stato (toggle a runtime) ignorando l'opzione `enabled`.
 */
export function resolveUnreal(options: Options, forceEnabled?: boolean): ServerSpec | undefined {
  const { enabled, config } = normalize<UnrealConfig>(options.unreal)
  const on = forceEnabled ?? enabled
  if (!on) return undefined

  const name = config.name ?? "unreal"
  const url = config.url ?? "http://localhost:8000/mcp"
  const headers: Record<string, string> = { ...(config.headers ?? {}) }
  if (config.token) headers["X-MCP-Capability-Token"] = config.token

  const cfg: Record<string, unknown> = {
    type: "remote",
    url,
    protocol: config.protocol ?? "auto",
  }
  if (Object.keys(headers).length > 0) cfg.headers = headers
  if (config.oauth === false) cfg.oauth = false
  if (config.codemode !== undefined) cfg.codemode = config.codemode
  if (config.pool !== undefined) cfg.pool = config.pool

  return { kind: "unreal", name, config: cfg, label: `unreal "${name}" -> ${url}` }
}
