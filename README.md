# unity-unreal-mcp (plugin OpenCode)

Plugin **modulare** che collega OpenCode ai server **MCP** di **Unity** e **Unreal Engine**.
Ogni modulo si può **abilitare/disabilitare separatamente**.

| Modulo | File | Server MCP | Trasporto |
| --- | --- | --- | --- |
| `unity` | `unity.ts` | ufficiale `com.unity.ai.assistant` (relay) | locale **stdio**: `~/.unity/relay/relay_win.exe --mcp` |
| `unreal` | `unreal.ts` | ufficiale Epic `ModelContextProtocol` | **HTTP**: `http://localhost:8000/mcp` |

```
unity-unreal-mcp/
├── shared.ts     ← tipi e utilità comuni
├── unity.ts      ← modulo Unity
├── unreal.ts     ← modulo Unreal
├── index.ts      ← core: registra i moduli + comandi
└── README.md
```

## Abilitare / disabilitare separatamente

**1. Da config** (all'avvio):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "./plugins/unity-unreal-mcp",
      "options": {
        "unity": true,      // oppure false, o un oggetto { ... }
        "unreal": false
      }
    }
  ]
}
```

**2. A runtime** (a caldo, dall'agente): comando `/mcp`.

```text
/mcp status            → mostra lo stato dei due moduli
/mcp unity off         → disabilita il modulo Unity
/mcp unity on          → riabilita il modulo Unity
/mcp unreal off        → disabilita il modulo Unreal
/mcp all on            → abilita entrambi
/mcp unity toggle      → inverte lo stato
```

Lo stato scelto viene **salvato** (storage del plugin) e ricaricato alle aperture successive;
le opzioni di config valgono come default iniziali.

Effetto immediato: il server MCP viene registrato/rimosso e riconnesso. Verifica con
`opencode mcp list` o `/mcps`.

## Prerequisiti

**Unity** — Unity 6 con il pacchetto `com.unity.ai.assistant`; apri l'editor una volta
(installa il relay in `~/.unity/relay/`) e approva la *Pending Connection*.

**Unreal** — Unreal 5.8+ con i plugin `ModelContextProtocol` e `AllToolsets`; nella console
dell'editor: `ModelContextProtocol.StartServer` (porta `8000`).

## Comandi aggiunti

```text
/unity  <richiesta>   → esegue il compito nell'editor Unity (se il modulo è attivo)
/unreal <richiesta>   → esegue il compito nell'editor Unreal (se il modulo è attivo)
/mcp    <...>         → gestisce i moduli
```

## Opzioni

`unity` / `unreal` possono essere `false` (disattiva), `true` o un oggetto.

### unity

| Campo | Default | Descrizione |
| --- | --- | --- |
| `enabled` | `true` | `false` non registra il modulo. |
| `name` | `"unity"` | Nome del server MCP. |
| `relayPath` | auto-rilevato | Percorso del relay. |
| `args` | `["--mcp"]` | Argomenti del relay. |
| `environment` | – | Variabili d'ambiente extra. |
| `codemode` | OpenCode default | `false` espone gli strumenti direttamente. |
| `protocol` | `"legacy"` | `legacy` evita il probe `server/discover`. |
| `pool` | `false` | Condivide la connessione tra directory. |

### unreal

| Campo | Default | Descrizione |
| --- | --- | --- |
| `enabled` | `true` | `false` non registra il modulo. |
| `name` | `"unreal"` | Nome del server MCP. |
| `url` | `http://localhost:8000/mcp` | Endpoint Streamable HTTP. |
| `token` | – | Header `X-MCP-Capability-Token`. |
| `headers` | – | Header HTTP aggiuntivi. |
| `oauth` | – | `false` per server solo-token. |
| `codemode` | OpenCode default | `false` espone gli strumenti direttamente. |
| `protocol` | `"auto"` | Negoziazione del protocollo MCP. |
| `pool` | OpenCode default | Condivide la connessione HTTP tra directory. |

`commands: false` disattiva `/unity`, `/unreal` e `/mcp`.

## Note

- Il modulo Unity non si registra se il relay non esiste ancora (apri Unity una volta).
- Il modulo Unreal richiede l'editor con il server MCP attivo; altrimenti risulta `failed`
  finché non lo avvii (il modulo resta configurato).
