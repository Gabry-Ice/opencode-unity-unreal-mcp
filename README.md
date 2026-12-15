# opencode-unity-unreal-mcp

Plugin per [OpenCode](https://opencode.ai) che collega l'agente ai server **MCP** degli
editor **Unity** e **Unreal Engine**, così può ispezionare e modificare scene, asset,
blueprint e molto altro direttamente dagli strumenti dell'agente.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

| Editor | Server MCP | Trasporto |
| --- | --- | --- |
| **Unity 6** | server ufficiale `com.unity.ai.assistant` (relay) | locale **stdio**: `~/.unity/relay/relay_win.exe --mcp` |
| **Unreal 5.8+** | server ufficiale Epic `ModelContextProtocol` | **HTTP**: `http://localhost:8000/mcp` |

Il plugin registra i due server MCP tramite `ctx.mcp.transform`, quindi i loro strumenti
diventano automaticamente disponibili all'agente (sotto Code Mode: `tools.unity.*` e
`tools.unreal.*`). Il percorso del relay Unity viene **rilevato automaticamente** su
Windows, macOS e Linux.

## Requisiti

**Unity**
1. Unity 6 (6000.0+) con il pacchetto `com.unity.ai.assistant` installato nel progetto.
2. Aprire Unity una volta: il relay viene installato in `~/.unity/relay/` e la bridge parte
   da sola (**Edit > Project Settings > AI > Unity MCP** deve mostrare *Running*).
3. Alla prima connessione Unity mostra una **Pending Connection** da approvare (**Accept**).

**Unreal**
1. Unreal Editor 5.8+ con i plugin **ModelContextProtocol** e **AllToolsets** abilitati.
2. Avviare il server dalla console dell'editor: `ModelContextProtocol.StartServer`
   (porta predefinita `8000`, path `/mcp`). Opzionale: abilitare `bAutoStartServer`.

## Installazione

Con la CLI di OpenCode (consigliato):

```sh
opencode plugin add github:Gabry-Ice/opencode-unity-unreal-mcp
```

In alternativa, copia manualmente la cartella del plugin tra i plugin globali di OpenCode
(viene caricata automaticamente in tutti i progetti):

```text
~/.config/opencode/plugins/opencode-unity-unreal-mcp/
├── src/index.ts
└── ...
```

Oppure referenzia il repository direttamente nel config globale
`~/.config/opencode/opencode.json` (serve solo se vuoi passare delle opzioni):

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:Gabry-Ice/opencode-unity-unreal-mcp"]
}
```

## Utilizzo

Dalla CLI o dalla TUI di OpenCode:

```sh
opencode mcp list
```

I server devono risultare `connected`. In OpenCode puoi anche usare il comando `/mcps`.
Poi chiedi, ad esempio:

- *"Leggi la console di Unity e riassumi errori e warning"*
- *"Crea una sfera rossa al centro della scena in Unity"*
- *"Elenca gli attori nel livello corrente di Unreal"*

Il plugin aggiunge anche due comandi di comodo:

```text
/unity  <richiesta>   -> esegue il compito nell'editor Unity
/unreal <richiesta>   -> esegue il compito nell'editor Unreal
```

## Configurazione

Tutti i default funzionano senza configurazione. Per personalizzare, aggiungi il plugin in
forma di oggetto al config globale `~/.config/opencode/opencode.json`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "github:Gabry-Ice/opencode-unity-unreal-mcp",
      "options": {
        "unity": {
          "relayPath": "C:/Users/me/.unity/relay/relay_win.exe",
          "args": ["--mcp"],
          "protocol": "legacy"
        },
        "unreal": {
          "url": "http://localhost:8000/mcp",
          "protocol": "auto"
        },
        "commands": true
      }
    }
  ]
}
```

`unity` e `unreal` possono essere `false` (disattiva), `true` o un oggetto.

### `unity`

| Campo | Default | Descrizione |
| --- | --- | --- |
| `enabled` | `true` | `false` non registra il server. |
| `name` | `"unity"` | Nome del server MCP (determina i nomi degli strumenti). |
| `relayPath` | auto-rilevato | Percorso del relay. |
| `args` | `["--mcp"]` | Argomenti passati al relay. |
| `environment` | – | Variabili d'ambiente extra per il processo relay. |
| `codemode` | default OpenCode | `false` espone gli strumenti direttamente. |
| `protocol` | `"legacy"` | `legacy` evita il probe `server/discover` (più veloce). |
| `pool` | `false` | Condivide una connessione tra più directory. |

### `unreal`

| Campo | Default | Descrizione |
| --- | --- | --- |
| `enabled` | `true` | `false` non registra il server. |
| `name` | `"unreal"` | Nome del server MCP. |
| `url` | `http://localhost:8000/mcp` | Endpoint Streamable HTTP. |
| `token` | – | Inviato come header `X-MCP-Capability-Token`. |
| `headers` | – | Header HTTP aggiuntivi. |
| `oauth` | – | `false` per server che usano solo token/header. |
| `codemode` | default OpenCode | `false` espone gli strumenti direttamente. |
| `protocol` | `"auto"` | Negoziazione del protocollo MCP. |
| `pool` | default OpenCode | Condivide la connessione HTTP tra le directory. |

`commands: false` disattiva i comandi `/unity` e `/unreal`.

## Troubleshooting

- **Il server non compare in `opencode mcp list`**: se manca del tutto il server Unity, il
  relay potrebbe non esistere ancora. Apri Unity una volta e ricarica con `/reload`.
- **Unreal su una porta diversa**: avviando `ModelContextProtocol.StartServer 8123`, imposta
  `options.unreal.url` a `http://localhost:8123/mcp`.
- **Altri server Unreal**: è pensato per il server ufficiale Epic, ma puoi puntare
  `options.unreal.url` a qualunque endpoint MCP HTTP (es. EngineWire su
  `http://127.0.0.1:3000/mcp`) e passare il token via `token` o `headers`.
- **Sicurezza**: il server MCP di Unreal espone l'esecuzione di codice nell'editor.
  Trattalo come accesso privilegiato e usalo solo su macchine fidate.

## Licenza

[MIT](LICENSE) © Gabry-Ice
