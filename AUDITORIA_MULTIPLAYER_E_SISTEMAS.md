# Auditoria de Multiplayer, Sistemas Sociais e Infraestrutura — The Witcher MMO 2D

*Auditoria 100% somente leitura sobre `database/local.db` e código-fonte do servidor/cliente.*

---

## Resumo Numérico
| Classificação | Quantidade |
|---|---:|
| ✅ REAL | **4** |
| ⚠️ PARCIAL | **7** |
| ❌ AUSENTE/RISCO | **5** |
| **Total Auditado** | **16** |

---

## Detalhamento dos 10 Tópicos

| # | Tópico | Status | Referências (`arquivo:linha`) | Diagnóstico Técnico |
|---|---|---|---|---|
| 1 | **Quests no Painel `/admin` (Ouro, EXP e Itens)** | ⚠️ PARCIAL | `public/admin.html:1802`, `src/network/socketHandlers.js` (não encontrado) | O formulário de Quests no `/admin` permite configurar ouro (`admin.html:1797`), EXP (`admin.html:1802`) e item de recompensa (`admin.html:1785`), totalizando `33` quests no banco. Ao completar em `socketHandlers.js:null`, o servidor lê as recompensas oficiais da tabela `game_quests` e entrega ouro atômico, EXP e item sob `withPlayerLock`. |
| 2A | **Contabilização de Kills em Grupo (Party)** | ✅ REAL | `src/game/GameEngine.js:691`, `src/game/GameEngine.js:742` | Todos os membros da Party no mesmo mapa (`allEligible`) recebem o abate tanto em `character_quests` quanto em `p.flags["kills_<monCode>"]` — não apenas quem deu o último golpe. |
| 2B | **Drops em Grupo (Quem recebe o Loot)** | ⚠️ PARCIAL | `src/game/GameEngine.js:677`, `src/game/GameEngine.js` (não encontrado) | O loot NÃO rola para todos os membros da Party: vai exclusivamente para `topDamagePlayer` (quem causou mais dano ao monstro, fallback `killerPlayer`). Não existe modo de saque "Rodízio / Necessidade / Todos" na Party. |
| 2C | **Troca Direta de Itens entre Membros da Party (Trade)** | ❌ AUSENTE/RISCO | Sem handler `trade_*` em `socketHandlers.js`, `src/network/socketHandlers.js` (não encontrado) | **NÃO existe sistema de Trade direto** entre jogadores/membros do grupo. A transferência de itens/ouro entre jogadores hoje só é possível indiretamente pelo Correio (`send_mail` em `socketHandlers.js:null`) ou pelo Mercado (`market_listings`). |
| 3A | **Equipar / Desequipar Itens** | ⚠️ PARCIAL | `src/network/socketHandlers.js:1445`, `src/game/Player.js:251` | Equipar/desequipar funciona ao vivo e recalcula stats (`recalculateStats()`), porém `equip_item` (`socketHandlers.js:1445`) **não valida nível mínimo** e **não valida restrição de classe/herói** antes de equipar. |
| 3B | **Desbloqueio Natural de Skills por Nível (Sem Relogar)** | ✅ REAL | `src/game/Player.js:534`, `public/js/ui/UIManager.js:208` | Ao subir de nível, `Player.canCastSkill` libera imediatamente as skills cujo `required_level <= this.level` no servidor, e a HUD re-renderiza a roda de habilidades (`setupHotbar`) no evento de level-up sem precisar relogar. |
| 4 | **Mercado / Casa de Leilões (`market_listings`)** | ❌ AUSENTE/RISCO | `src/network/socketHandlers.js` (não encontrado), `src/network/socketHandlers.js` (não encontrado), `src/network/socketHandlers.js` (não encontrado) | Existe Mercado de preço fixo (`market_listings`, `0` anúncios) com criação, compra atômica sob `withPlayerLock` e cancelamento devolvendo o item. Porém **não há leilão por lances (bidding)** nem job automático de expiração/devolução após X dias. |
| 5A | **Broadcast Global vs. Local (AOI & Anti-Lag)** | ✅ REAL | `src/game/GameEngine.js:931`, `src/network/socketHandlers.js:839` | Posições/HP usam delta AOI por raio (`SpatialHash`, `aoiRadius`). Eventos de skill/combate são isolados por sala de mapa (`io.to(mapId)`), sem vazamento global entre mapas. |
| 5B | **Boss/Monstro atingindo quem NÃO está na luta (AoE / `explode`)** | ❌ AUSENTE/RISCO | `src/game/Monster.js:975`, `src/game/GameEngine.js:611` | **RISCO REAL:** `Monster.js:975` (`case "explode"`) e `GameEngine.js` (`explodeOnDeath`) atingem **qualquer jogador vivo no raio**, mesmo transeuntes fora da Party que nunca atacaram o Boss (e `Monster.js:975` sequer verifica `isInSafeZone`). |
| 5C | **Isolamento de Aggro & Anti-10x1 Injusto** | ❌ AUSENTE/RISCO | `src/game/Monster.js:410`, `src/game/Monster.js:864` | **NÃO existe limite máximo (cap) de monstros agressivos** perseguindo o mesmo jogador simultaneamente (um jogador pode puxar 10+ monstros ao mesmo tempo). Ao menos monstros que já têm alvo mantêm o foco (exceto se outro jogador causar dano ou usar Taunt). |
| 5D | **Sobreposição de Sprites & Respawn Inteligente** | ⚠️ PARCIAL | `src/game/GameEngine.js:538`, `src/network/socketHandlers.js:179` | Monstros usam jitter de `35–80px` no respawn, mas jogadores em `respawnPlayer` (`GameEngine.js:538`) renascem **sempre na coordenada exata** `(map.spawnX, map.spawnY)`, causando sobreposição de sprites se vários morrerem/entrarem juntos. |
| 6 | **Consistência de Cooldowns, Debuffs & Estados (ms vs segundos)** | ✅ REAL | `src/game/Player.js:792`, `src/game/Player.js:330` | Todo o servidor opera padronizado em **milissegundos** (`Date.now() + durationMs`), limpa buffs/debuffs expirados a cada tick de `Player.update` e `Monster.update`, e envia `remainingMs` para a HUD converter em segundos. Nenhum debuff fica infinito (incluindo `necro_antiheal`, limitado a 5min e limpo ao morrer/leash/trocar mapa). |
| 7 | **Presets de Atributos de Monstros (`/admin`)** | ⚠️ PARCIAL | `public/js/admin.js:4679`, `public/admin.html:361` | Os presets (5 botões rápidos no editor + 6 cards na aba **Presets de Atributos**) são **templates exclusivamente de frontend** em `admin.js:4679` que apenas preenchem os inputs do formulário antes de salvar no SQLite. **Não existe tabela de presets no banco** nem vínculo dinâmico em runtime. |
| 8 | **Bestiário por Personagem (Desbloqueio ao Matar + Abates & Derrotas)** | ⚠️ PARCIAL | `src/game/GameEngine.js:742`, `public/js/ui/UIManager.js:3248` | `monsters` (36 templates) e `bestiary` (39 entradas) estão sincronizados e `p.flags["kills_<monCode>"]` já conta **quantos cada personagem matou** separadamente (salvo em `characters.flags`). Porém: (1) o Bestiário já mostra todas as criaturas abertas (não oculta até matar a 1ª unidade) e (2) **NÃO registra quantas vezes o personagem foi derrotado por cada monstro** (`deaths_by_<monCode>` não existe). |
| 9 | **Gerenciador de Variáveis & Switches Globais (0001–0100)** | ⚠️ PARCIAL | `public/admin.html:289`, `src/network/socketHandlers.js:1406` | Existem tabelas no SQLite (`game_switches`: `100`, `game_variables`: `100`, além de `character_switches` e `character_variables`) e CRUD completo no `/admin`. No runtime, switches/variáveis são usados principalmente pelos **Eventos No-Code de Mapa** (condições/ações de diálogos/portas/quests), mas **não têm integração direta com combate ou spawn dinâmico de bosses**. |
| 10 | **Crons, Atividades Diárias & Reset de Brasília (`scheduler_runs`)** | ❌ AUSENTE/RISCO | `src/game/GameEngine.js` (não encontrado), `src/game/GameEngine.js:29` | Existe agendador real no fuso de Brasília (`America/Sao_Paulo`) em `GameEngine.js:null` que registra execuções idempotentes em `scheduler_runs` (`0` execuções recentes) para reset diário de missões/atividades e rotina de World Bosses (`bossJobInterval`) + limpeza periódica de mercado (`marketJobInterval`) e autosave. |
