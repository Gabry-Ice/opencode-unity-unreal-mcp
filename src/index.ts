import { Plugin } from "@opencode/plugin"
import { PLUGIN_ID, STORAGE_KEY, type Options } from "./shared"
import { resolveUnity } from "./unity"
import { resolveUnreal } from "./unreal"

/**
 * unity-unreal-mcp
 *
 * Collega OpenCode ai server MCP degli editor, in modo **modulare**:
 *  - modulo `unity`  -> `unity.ts`  (relay ufficiale, stdio)
 *  - modulo `unreal` -> `unreal.ts` (server ufficiale Epic, HTTP)
 *
 * Ogni modulo si può abilitare/disabilitare separatamente:
 *  - da config: `unity: false` / `unreal: false`
 *  - a runtime: comando `/mcp unity on|off`, `/mcp unreal on|off`, `/mcp status`
 *    (lo stato viene salvato e ricaricato alle prossime aperture).
 */

interface EnabledState {
  unity: boolean
  unreal: boolean
}

function defaultEnabled(value: boolean | object | undefined): boolean {
  if (value === false) return false
  if (value && typeof value === "object" && (value as { enabled?: boolean }).enabled === false) return false
  return true
}

function serverList(servers: unknown): Array<{ name?: string; status?: unknown }> {
  if (Array.isArray(servers)) return servers as Array<{ name?: string; status?: unknown }>
  const obj = servers as { servers?: unknown[]; data?: unknown[] } | undefined
  const value = obj?.servers ?? obj?.data
  return Array.isArray(value) ? (value as Array<{ name?: string; status?: unknown }>) : []
}

function serverStatus(servers: unknown, name: string): string {
  const found = serverList(servers).find((s) => s && s.name === name)
  if (!found) return "non configurato"
  const status = found.status
  if (typeof status === "string") return status
  if (status && typeof status === "object" && "status" in status) return String((status as { status: unknown }).status)
  return "sconosciuto"
}

export default Plugin.define({
  id: PLUGIN_ID,
  async setup(ctx) {
    const options = (ctx.options ?? {}) as unknown as Options
    const commandsEnabled = options.commands !== false

    // Stato iniziale: opzioni di config, sovrascritte dalle preferenze salvate (toggle a runtime).
    const stored = (await ctx.storage.get(STORAGE_KEY)) as Partial<EnabledState> | undefined
    const state: EnabledState = {
      unity: stored?.unity ?? defaultEnabled(options.unity),
      unreal: stored?.unreal ?? defaultEnabled(options.unreal),
    }

    // La transform viene ri-eseguita (e i server riconciliati) a ogni `ctx.mcp.reload()`.
    const registration = await ctx.mcp.transform((editor) => {
      const unity = resolveUnity(options, state.unity)
      if (unity) editor.set(unity.name, unity.config)

      const unreal = resolveUnreal(options, state.unreal)
      if (unreal) editor.set(unreal.name, unreal.config)
    })

    async function persist(): Promise<void> {
      await ctx.storage.set(STORAGE_KEY, { ...state })
    }

    async function apply(): Promise<void> {
      await ctx.mcp.reload()
      if (ctx.command?.reload) await ctx.command.reload()
    }

    function activeSpecs(): { unity?: string; unreal?: string } {
      const specs: { unity?: string; unreal?: string } = {}
      const unity = resolveUnity(options, state.unity)
      if (unity) specs.unity = unity.name
      const unreal = resolveUnreal(options, state.unreal)
      if (unreal) specs.unreal = unreal.name
      return specs
    }

    if (commandsEnabled && ctx.command?.transform) {
      await ctx.command.transform((editor) => {
        const specs = activeSpecs()

        editor.add({
          name: "mcp",
          description: "Abilita/disabilita i server MCP Unity/Unreal (es. 'unity off', 'all on', 'status')",
          execute: async ({ sessionID, prompt }) => {
            const args = String(prompt?.text ?? "")
              .trim()
              .toLowerCase()
              .split(/[\s=:,]+/)
              .filter(Boolean)

            const say = async (text: string): Promise<void> => {
              await ctx.session.synthetic({ sessionID, text })
            }

            if (args.length === 0 || args[0] === "status") {
              const servers = await ctx.mcp.list().catch(() => undefined)
              await say(
                "Server MCP (moduli):\n" +
                  `- Unity: ${state.unity ? "abilitato" : "disabilitato"} — ${serverStatus(servers, specs.unity ?? "unity")}\n` +
                  `- Unreal: ${state.unreal ? "abilitato" : "disabilitato"} — ${serverStatus(servers, specs.unreal ?? "unreal")}`,
              )
              return
            }

            const who = args[0]
            const action = args[1] ?? "toggle"
            const targets: ("unity" | "unreal")[] =
              who === "unity" ? ["unity"] : who === "unreal" ? ["unreal"] : who === "all" ? ["unity", "unreal"] : []

            if (targets.length === 0) {
              await say("Uso: /mcp [unity|unreal|all] [on|off|toggle|status] — oppure /mcp status")
              return
            }

            if (action === "status") {
              await say(targets.map((t) => `${t}: ${state[t] ? "abilitato" : "disabilitato"}`).join("\n"))
              return
            }

            if (!["on", "off", "toggle"].includes(action)) {
              await say("Azione non valida. Usa on, off o toggle.")
              return
            }

            for (const t of targets) {
              if (action === "on") state[t] = true
              else if (action === "off") state[t] = false
              else state[t] = !state[t]
            }

            await persist()
            await apply()

            await say(targets.map((t) => `${t}: ${state[t] ? "abilitato" : "disabilitato"}`).join("\n"))
          },
        })

        if (specs.unity) {
          editor.add({
            name: "unity",
            description: "Esegui un compito nell'editor Unity tramite il server MCP",
            execute: async ({ sessionID, prompt, delivery }) => {
              await ctx.session.prompt({
                ...prompt,
                sessionID,
                text:
                  `Usa gli strumenti MCP del server "${specs.unity}" (Unity Editor) per completare questa richiesta. ` +
                  `Controlla prima lo stato dell'editor/connessione e poi agisci.\n\n` +
                  prompt.text,
                delivery,
              })
            },
          })
        }

        if (specs.unreal) {
          editor.add({
            name: "unreal",
            description: "Esegui un compito nell'editor Unreal tramite il server MCP",
            execute: async ({ sessionID, prompt, delivery }) => {
              await ctx.session.prompt({
                ...prompt,
                sessionID,
                text:
                  `Usa gli strumenti MCP del server "${specs.unreal}" (Unreal Editor) per completare questa richiesta.\n\n` +
                  prompt.text,
                delivery,
              })
            },
          })
        }
      })
    }

    console.log(`[${PLUGIN_ID}] moduli: unity=${state.unity ? "on" : "off"} unreal=${state.unreal ? "on" : "off"}`)

    return () => {
      void registration.dispose()
    }
  },
})
