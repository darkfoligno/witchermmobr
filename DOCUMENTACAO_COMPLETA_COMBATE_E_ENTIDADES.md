# DOCUMENTAÇÃO TÉCNICA COMPLETA — COMBATE, HERÓIS, MONSTROS & ARENA 3v3
> **The Witcher MMO 2D** — Gerada diretamente do código-fonte e de `database/local.db` em 2026-12-06T07:02:18.622Z.
> **Totais documentados:** **23 Heróis**, **184 Habilidades (Slots 1–8)**, **37 Monstros/Bosses** (**13 Bosses** + **24 Criaturas**) e **21 Status Effects**.

## 1. ARQUITETURA GERAL DO COMBATE & FLUXOGRAMAS

O motor de combate é **100% autoritativo no servidor** (tick loop de 20 Hz / 50ms em `src/game/GameEngine.js`), separando responsabilidades em: `CombatSystem.js` (habilidades, mira, fórmulas, efeitos e Arena friendly-fire), `Player.js` (curvas, posturas `[Z]`, esquiva, escudos, durabilidade/upgrade de armas e dano sofrido), `Monster.js` (máquina de estados `IDLE/CHASE/RETURNING/DEAD`, patrulha curta, separação, regras `special_behaviors` e fases de boss), `WitcherItemEffects.js` (passivas de itens/set) e `ArenaManager.js` (salas 3v3 de 10 min, Deck Builder e Bots IA).

### 1.1 Fluxograma — Ataque / Skill de Herói (`CombatSystem.handlePlayerSkillCast`)
```mermaid
flowchart TD
  A["Cliente envia use_skill (slot, targetId, facing, x, y)"] --> B["Validação: canCastSkill (vivo, energia, CD, silence, Gaunter)"]
  B --> C["Mira & Auto-Mira: lockedTarget válido OU inimigo mais próximo na direção/cursor"]
  C --> D["Consome Energia + Dispara Cooldown (Postura [Z], buff_atk_speed, Arena cdPct)"]
  D --> E["Durabilidade Arma (25% chance -1/-2; em 0 zera bônus ATK/MAT sem destruir)"]
  E --> F{"Tipo de Skill?"}
  F -- "Suporte/Buff/Cura/Escudo" --> G["Aplica buff/cura (aliados do mesmo partyId em AoE)"]
  F -- "Dano/CC/Mobilidade" --> H["Fórmula segura (evaluateFormula) * hitScale * lvlMult * postura * buffs * crítico"]
  H --> I["Balanceamento Ranged: Lambert ×0.62 + chance erro >200px (até 45%)"]
  I --> J["Monster.takeDamage: intangível -> force_field (-80% + quebra) -> imunidades -> DEF/MDEF -> HP"]
  J --> K{"HP <= 0?"}
  K -- "Sim (ou Fase seguinte)" --> L["Morte Definitiva (_deathHandled): handleMonsterDeath -> EXP, Loot, Quests, Bestiário, Respawn"]
  K -- "Não" --> M["Aggro imediato (CHASE + leash expandido) + Regras onHit + CCs/DoTs + VFX"]
```

### 1.2 Fluxograma — IA, Patrulha, Separação, Fases de Boss & Morte de Monstro (`Monster.js`)
```mermaid
flowchart TD
  S0["Monster.update (20 Hz)"] --> S1{"state === DEAD?"}
  S1 -- "Sim" --> S2{"now >= respawnAt?"}
  S2 -- "Sim" --> S3["respawn(): posição anti-macro (35-80px) + resetCombatState() + _deathHandled=false"]
  S1 -- "Não" --> S4["Regen + Force Field Regen + Intangibilidade + Tick de CCs e DoTs"]
  S4 --> S5{"Estado Atual"}
  S5 -- "IDLE" --> S6["Patrulha curta lenta (35-70px, 36% vel., pausas 2.8-6s) + Aggro passivo (cap 3 monstros/jogador)"]
  S5 -- "CHASE" --> S7["Verifica Leash (+320px sob fogo recente) -> pickReadySkill / attackRange -> moveWithSliding"]
  S5 -- "RETURNING" --> S8["Retorna ao spawn regenerando -> ao chegar (<10px): IDLE + resetCombatState()"]
  S6 --> S9["applySoftMonsterSeparation (minSep 30px em patrulha e combate) + checkAntiStuck"]
  S7 --> S9
  S8 --> S9
```

### 1.3 Fluxograma — Arena 3v3 Drakkar & Deck Builder (`ArenaManager.js`)
```mermaid
flowchart TD
  R1["Jogador/Grupo (1-3) aciona crach_drakkar_enter (vsBots ou PvP)"] --> R2["createOrJoinRoom(): aloca Time A/B + timer 10 min (600s)"]
  R2 --> R3["Se vsBots: _populateBots() preenche 3v3 com Bots IA"]
  R3 --> R4["offerDeckCards(): exibe 3 cartas aleatórias de buff/passiva"]
  R4 --> R5["Combate 3v3: Sem fogo amigo (isFriendlyTarget) + Sem troca de herói"]
  R5 --> R6{"Jogador morre e revive?"}
  R6 -- "Sim" --> R7["Placar inimigo +1 -> onPlayerRespawnInArena() -> nova escolha de 3 cartas acumulativas"]
  R5 --> R8{"600s encerrados ou 30 abates?"}
  R8 -- "Sim" --> R9["_finishRoom(): grava arena_wins/arena_losses em flags, limpa arenaBuffs e devolve stats"]
```

## 2. CATÁLOGO DE EFEITOS, STATUS, AÇÕES & MECÂNICAS DE COMBATE

### 2.1 Efeitos de Habilidades de Heróis (`effect_type`)
| `effect_type` | Descrição | Fluxo / Regra no Código |
| :--- | :--- | :--- |
| `armor_shred` | Reduz a defesa física efetiva do alvo em 45%. | `src/game/CombatSystem.js:723` |
| `bleed` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. | `src/game/CombatSystem.js:726` |
| `bleed_amp` | Causa +50% de dano amplificado se o alvo já estiver sob `bleed`. | `src/game/CombatSystem.js:803` |
| `blind` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). | `src/game/CombatSystem.js:737` |
| `blink` | Teleporte curto direcional com impacto no ponto de chegada. | `src/game/CombatSystem.js:37` |
| `blood_transfusion` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:25` |
| `buff_atk_speed` | Reduz o cooldown efetivo das habilidades em 22% (`×0.78`). | `src/game/CombatSystem.js:26` |
| `burn` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). | `src/game/CombatSystem.js:809` |
| `chain_lightning` | Causa dano e ricocheteia eletricamente para 1 alvo extra em até 240px. | `src/game/CombatSystem.js:623` |
| `chain_lightning_4` | Causa dano e ricocheteia eletricamente para até 3 alvos extras em 240px. | `src/game/CombatSystem.js:623` |
| `cleanse_and_atk_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:22` |
| `cleanse_and_energy` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:23` |
| `cleanse_and_heal` | Remove debuffs e cura imediatamente. | `src/game/CombatSystem.js:17` |
| `cleanse_and_shield` | Remove todos os debuffs ativos (`cleanseDebuffs`) e aplica escudo. | `src/game/CombatSystem.js:9` |
| `cleanse_heal_aoe` | Remove debuffs e cura aliados do mesmo grupo em área. | `src/game/CombatSystem.js:18` |
| `crit_bonus_poisoned` | Causa +35% de dano extra se o alvo estiver sob `poison` ou `bleed`. | `src/game/CombatSystem.js:726` |
| `crit_if_debuffed` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:722` |
| `crit_if_marked` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:723` |
| `damage` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. | `src/game/CombatSystem.js:87` |
| `damage_reduction` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:512` |
| `dash` | Avanço rápido atingindo inimigos no trajeto e ponto final. | `src/game/CombatSystem.js:38` |
| `dash_crit_ready` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:39` |
| `decoy_explosion` | Detona clone/isca causando dano em área amplificado pela postura. | `src/game/CombatSystem.js:644` |
| `detonate_traps` | Causa +55% de dano se o alvo estiver afetado por CC/DoT (`root`/`slow`/`burn`/`poison`). | `src/game/CombatSystem.js:809` |
| `drain` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:674` |
| `execute` | Causa +75% de dano contra alvos abaixo de `35%` de HP. | `src/game/CombatSystem.js:800` |
| `fear` | Causa pânico (`fear`), afastando/desorientando o alvo. | `src/game/CombatSystem.js:972` |
| `freeze` | Congela o alvo (`freeze`), imobilizando e interrompendo ações. | `src/game/CombatSystem.js:955` |
| `giant_slayer` | Causa +50% de dano contra Bosses ou inimigos com `maxHp >= 600`. | `src/game/CombatSystem.js:797` |
| `heal` | Cura o herói (e aliados do mesmo grupo em `ally` AoE). | `src/game/CombatSystem.js:14` |
| `heal_and_aoe_damage` | Híbrido: cura o conjurador + aliados do grupo e causa dano AoE em inimigos. | `src/game/CombatSystem.js:585` |
| `heal_and_atk_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:20` |
| `heal_and_cc_immune` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:21` |
| `heal_over_time` | Aplica regeneração contínua de HP ao longo do tempo. | `src/game/CombatSystem.js:16` |
| `invulnerable` | Torna o herói invulnerável a dano e CCs pela duração. | `src/game/CombatSystem.js:113` |
| `knockback` | Empurra o alvo para trás respeitando colisões de parede. | `src/game/CombatSystem.js:1019` |
| `knockback_and_party_def` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:525` |
| `knockback_and_retreat` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:43` |
| `leap_slow` | Salto até o alvo causando dano em área + `slow`. | `src/game/CombatSystem.js:40` |
| `lifesteal_aoe` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:675` |
| `lifesteal_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:24` |
| `lifesteal_party_aoe` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:679` |
| `magic_shred` | Reduz a defesa mágica efetiva do alvo em 45%. | `src/game/CombatSystem.js:944` |
| `magic_weapon_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:28` |
| `mass_heal_immunity` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:19` |
| `multi_blink_crit` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:572` |
| `multi_hit` | Executa 3 golpes rápidos sequenciais (`hitScale: 0.45` cada) sobre os alvos atingidos. | `src/game/CombatSystem.js:606` |
| `parry` | Reduz dano recebido em 80% e contra-ataca com `135%` do ATK. | `src/game/CombatSystem.js:11` |
| `pierce_crit` | Ignora defesa física/mágica do alvo (`ignoreDef: true`) com alto potencial de crítico. | `src/game/CombatSystem.js:718` |
| `poison` | Causa dano + aplica DoT `poison` contínuo por segundo. | `src/game/CombatSystem.js:726` |
| `poison_and_antiheal` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:1013` |
| `poison_and_slow` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:1007` |
| `poison_weapon_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:29` |
| `pull` | Puxa inimigos ao alcance para o ponto de impacto. | `src/game/CombatSystem.js:1026` |
| `reflect` | Reflete parte do dano sofrido de volta ao atacante e reduz dano recebido. | `src/game/CombatSystem.js:10` |
| `retreat_cleanse` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:42` |
| `retreat_slow` | Disparo com recuo tático para trás + `slow` no inimigo. | `src/game/CombatSystem.js:41` |
| `reveal_and_shred` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:712` |
| `root` | Enraíza o alvo (`root`), impedindo movimentação mas permitindo ataques ao alcance. | `src/game/CombatSystem.js:809` |
| `shield` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. | `src/game/CombatSystem.js:7` |
| `shield_and_stun` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:515` |
| `shield_cc_immune` | Aplica escudo + imunidade a controle de grupo (`cc_immune`). | `src/game/CombatSystem.js:8` |
| `silence` | Silencia o alvo (`silence`), bloqueando uso de habilidades especiais/regras. | `src/game/CombatSystem.js:969` |
| `slow` | Reduz a velocidade de movimento do alvo em 50%. | `src/game/CombatSystem.js:809` |
| `speed_buff` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:27` |
| `spin_cc_immune` | Efeito especializado tratado em `CombatSystem.js`. | `src/game/CombatSystem.js:509` |
| `stealth` | Furtividade: limpa aggro de monstros comuns e garante bônus de esquiva/abertura. | `src/game/CombatSystem.js:13` |
| `stun` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. | `src/game/CombatSystem.js:938` |
| `summon_minions` | Invoca aliados/armadilhas temporárias em combate. | `src/game/CombatSystem.js:644` |
| `taunt` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). | `src/game/CombatSystem.js:944` |
| `undying` | Impede morte enquanto ativo (HP nunca cai abaixo de 1) + buff de ATK. | `src/game/CombatSystem.js:12` |
| `vulnerability` | Aumenta todo o dano recebido pelo alvo em +30%. | `src/game/CombatSystem.js:723` |
| `weaken` | Reduz o dano causado pelo alvo. | `src/game/CombatSystem.js:978` |

### 2.2 Status Effects, Buffs & Debuffs (`status_effects` + `Player.js` / `Monster.js`)
| ID | Nome | Tipo | Duração Padrão | Multiplicadores / Mecânica Real |
| :--- | :--- | :---: | :---: | :--- |
| `bard_damage_boost` | Balada do Bardo | `buff` | 10000ms | ATK ×1.4 |
| `bleed` | Sangramento | `dot` | 5000ms | Hemorragia causada por lâminas. |
| `chaos_channeling` | Canalização do Caos | `buff` | 8000ms | ATK ×1.5 |
| `crit_boost` | Golpe Certeiro | `buff` | 4000ms | Garante acerto crítico no próximo golpe. |
| `death_prevention` | Último Suspiro | `buff` | 5000ms | Impede golpe fatal mantendo 1 HP. |
| `dwarf_frenzy` | Frenesi Anão | `buff` | 8000ms | ATK ×1.85 |
| `dwarf_fury` | Fúria Anã | `buff` | 6000ms | ATK ×1.35, SPD ×1.15 |
| `haste` | Aceleração | `buff` | 6000ms | SPD ×1.35 |
| `heal_over_time` | Regeneração Contínua | `buff` | 10000ms | Restaura vida continuamente ao longo do tempo. |
| `igni_burn` | Queimadura de Igni | `dot` | 4000ms | Causa dano de fogo contínuo a cada segundo. |
| `iron_skin` | Pele de Ferro | `buff` | 8000ms | +25 DEF |
| `poison` | Veneno | `dot` | 6000ms | SPD ×0.9 |
| `quen_reflect` | Reflexão de Quen | `buff` | 8000ms | Reflect 35% |
| `quen_shield` | Escudo Quen | `buff` | 10000ms | Reflect 35% |
| `regen` | Regeneração | `buff` | 6000ms | Restaura HP continuamente a cada segundo. |
| `shield` | Barreira Protetora | `buff` | 4500ms | Escudo que absorve dano recebido. |
| `slow` | Lentidão | `debuff` | 4000ms | SPD ×0.6 |
| `speed_boost` | Impulso de Velocidade | `buff` | 4000ms | SPD ×1.35 |
| `stun` | Atordoamento | `cc` | 2000ms | Impede movimento e ações temporariamente. |
| `tavern_luck` | Sorte de Taberna | `buff` | 6000ms | Dobra a chance de crítico e aumenta chance de drop em +80%. |
| `transformation` | Transformação Bestial | `buff` | 15000ms | ATK ×1.6, SPD ×1.15 |

### 2.3 Ações de Monstros & Bosses (`Monster.executeActions` — `src/game/Monster.js`)
#### `teleport` (`src/game/Monster.js:965`)
- **Descrição:** Teleporta o monstro para 45px de distância em ângulo aleatório ao redor do alvo.
```js
        case "teleport": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            const angle = Math.random() * Math.PI * 2;
            const offset = 45;
            this.x = tgt.x + Math.cos(angle) * offset;
            this.y = tgt.y + Math.sin(angle) * offset;
            this.teleported = true;
```
#### `teleport_center` (`src/game/Monster.js:976`)
- **Descrição:** Teleporta o boss de volta ao ponto central de spawn (usado por Nithral em 70%/35% HP).
```js
        case "teleport_center": {
          this.x = this.spawnX;
          this.y = this.spawnY;
          this.teleported = true;
          break;
        }
        case "force_field": {
          const dur = Number(act.durationMs) || 10000;
```
#### `force_field` (`src/game/Monster.js:982`)
- **Descrição:** Ativa barreira (`-80%` dano) + regeneração contínua por 10s, quebrável por dano acumulado (`breakDamage`).
```js
        case "force_field": {
          const dur = Number(act.durationMs) || 10000;
          this.forceFieldUntil = now + dur;
          this.forceFieldReductionPct = Number(act.damageReductionPct ?? 80);
          this.forceFieldRegenPctPerSec = Number(act.regenPctPerSec ?? 1.8);
          this.forceFieldBreakRemaining = Number(act.breakDamage ?? 1800);
          if (this.gameEngine?.io) {
            this.gameEngine.io.to(this.mapId).emit("combat_event", {
```
#### `intangible` (`src/game/Monster.js:1012`)
- **Descrição:** Intangibilidade real (`100%` imune a todo dano, inclusive DoT) com cura se abater jogador na janela (Liche).
```js
        case "intangible": {
          const dur = Number(act.durationMs) || 20000;
          this.intangibleUntil = now + dur;
          this.isInvisible = true;
          this.healOnKillPct = Number(act.healOnKillPct) || 0;
          break;
        }
        case "retreat_grids": {
```
#### `invisibility` (`src/game/Monster.js:1006`)
- **Descrição:** Oculta o monstro temporariamente em combate.
```js
        case "invisibility": {
          const dur = act.durationMs || 3000;
          this.isInvisible = true;
          this.lastInvisTime = now;
          break;
        }
        case "intangible": {
          const dur = Number(act.durationMs) || 20000;
```
#### `retreat_grids` (`src/game/Monster.js:1019`)
- **Descrição:** Recua N tiles (32px cada) para longe do jogador respeitando colisões.
```js
        case "retreat_grids": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt) {
            const grids = Number(act.grids) || 3;
            const fx = this.x - tgt.x;
            const fy = this.y - tgt.y;
            this.moveWithSliding(fx, fy, grids * 32);
          }
```
#### `explode` (`src/game/Monster.js:1061`)
- **Descrição:** Explosão AoE isolada (ignora Safe Zones, spawnProtection e transeuntes fora do combate).
```js
        case "explode": {
          const rad = act.radius || 100;
          const dmg = act.damage || 50;
          if (playersMap) {
            for (const p of playersMap.values()) {
              if (p.mapId !== this.mapId || p.isDead || p.hp <= 0) continue;
              if (p.spawnProtectionUntil && now < p.spawnProtectionUntil) continue;
              if (this.mapManager?.isInSafeZone(p.mapId, p.x, p.y)) continue;
```
#### `summon` (`src/game/Monster.js:1155`)
- **Descrição:** Invoca reforços temporários (ex.: Lobos do Liche, Cerberus do Nithral) respeitando `maxActive` e limpando no reset.
```js
        case "summon": {
          const eng = context?.engine || this.gameEngine;
          if (eng?.spawnTemporarySummon) {
            eng.spawnTemporarySummon(this, act);
          }
          break;
        }
        case "clone": {
```
#### `clone` (`src/game/Monster.js:1162`)
- **Descrição:** Cria clones ilusórios (ex.: Aparição Noturna); atacar clone errado cura o boss em 15%.
```js
        case "clone": {
          const eng = context?.engine || this.gameEngine;
          if (eng?.spawnBossClone) {
            eng.spawnBossClone(this, act);
          }
          break;
        }
      }
```
#### `increase_cooldown` (`src/game/Monster.js:1077`)
- **Descrição:** Aumenta ou dobra o tempo de recarga das habilidades do jogador.
```js
        case "increase_cooldown": {
          const tgt = player || this.resolveTargetPlayer(playersMap);
          if (tgt && typeof tgt.increaseSkillCooldowns === "function") {
            tgt.increaseSkillCooldowns(Number(act.seconds) || 4, Boolean(act.doubleOneSkill));
          }
          break;
        }
        case "force_hero_switch": {
```
#### `applyEffect / apply_status` (`src/game/Monster.js:999`)
- **Descrição:** Aplica CC/status diretamente ao agressor (ex.: 35% counter-freeze do Cerberus).
```js
        case "apply_status": {
          const st = act.status || act.effect;
          if (player && st && typeof player.applyCC === "function") {
            player.applyCC(st, Number(act.durationMs) || 2200);
          }
          break;
        }
        case "invisibility": {
```
#### `healPercent` (`src/game/Monster.js:1034`)
- **Descrição:** Recupera % do HP máximo do monstro (reduzido a 20% sob `antiheal`).
```js
        case "healPercent": {
          const antiHealMult = this.ccEffects.has("antiheal") ? 0.2 : 1.0;
          const pct = (act.minPct !== undefined && act.maxPct !== undefined)
            ? Math.floor(Number(act.minPct) + Math.random() * (Number(act.maxPct) - Number(act.minPct) + 1))
            : (Number(act.amount) || 10);
          const amt = ((this.maxHp * pct) / 100) * antiHealMult;
          this.hp = Math.min(this.maxHp, this.hp + amt);
          break;
```
#### `shout` (`src/game/Monster.js:1043`)
- **Descrição:** Exibe fala/alerta de boss sobre a cabeça do monstro para telegráfico de mecânica.
```js
        case "shout": {
          this.latestShout = { text: act.text || "...", time: now };
          break;
        }
        case "applyEffect": {
          if (player && act.effect && typeof player.applyCC === "function") {
            player.applyCC(act.effect, act.durationMs || 3000);
          }
```

### 2.4 Cartas do Deck Builder da Arena 3v3 (`src/game/ArenaManager.js`)
| Carta | Nome | Efeito Acumulativo na Partida |
| :--- | :--- | :--- |
| `card_atk` | ⚔️ Fúria de Skellige | +18% Dano de Ataque na partida (`atkPct: +18`) |
| `card_spd` | 💨 Vento do Drakkar | +18% Velocidade de Movimento (`speedPct: +18`) |
| `card_cd` | ⏳ Mente de Bruxo | -18% Tempo de Recarga das Skills (`cdPct: +18`) |
| `card_lifesteal` | 🩸 Sede Escarlate | +12% Roubo de Vida em ataques (`lifestealPct: +12`) |
| `card_hp` | ❤️ Vitalidade do Urso | +22% HP Máximo na partida (`hpPct: +22`) |
| `card_crit` | 🎯 Golpe Letal | +15% Chance de Crítico (`critPct: +15`) |
| `card_def` | 🛡️ Escudo de Ard Skellig | +20% Defesa Física e Mágica (`defPct: +20`) |
| `card_mat` | ✨ Sinal Amplificado | +20% Poder Mágico (`matPct: +20`) |

## 3. DOCUMENTAÇÃO INDIVIDUAL DOS 23 HERÓIS (STATS, POSTURAS `[Z]` & 184 SKILLS)

### 3.1 Cerys an Craite (`cerys`) — *Bruxo Combatente*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `560 → 5900` | Vigor `220 → 1760` | ATK `55 → 440` | MATK `24 → 192` | DEF `26 → 275` | MDEF `20 → 160` | Velocidade `135 px/s`.
- **Esquiva & Resistências:** Esquiva Base `10%` | Attack Speed `720ms` | Res. Debuff `25%` | Res. Crítico `20%` | EXP Nv 1→2: `117`.
- **Set Inicial:** Machado de Guerra de Mahakam (`wpn_mahakam_waraxe`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Escudo de Skellige** — +20% redução de dano recebido e bloqueio elevado. (`{"damageTakenMult":0.8,"defMult":1.15}`)
- **Postura `[Z]` — Modo B:** **Modo Fúria de An Craite** — +15% velocidade de ataque e +18% dano corpo a corpo. (`{"dmgMult":1.18,"cdMult":0.85}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Golpe de Escudo** | `stun` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 70px | `anim_30FPS_FA01_03_Punch` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **2** | **Corte do Clã** | `slow` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 5000ms / 110px | `anim_60FPS_FA01_01_Slash` | Reduz a velocidade de movimento do alvo em 50%. |
| **3** | **Muralha de Kaer Trolde** | `shield` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 140px | `anim_30FPS_FA01_09_Barrier` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **4** | **Investida da Rainha** | `stun` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 240px | `anim_30FPS_FA01_02_Thrust` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **5** | **Grito de Skellige** | `taunt` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 200px | `anim_Howl` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). |
| **6** | **Julgamento de An Craite** | `armor_shred` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 22000ms / 140px | `anim_Earth3` | Reduz a defesa física efetiva do alvo em 45%. |
| **7** | **Postura Inabalável** | `reflect` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px | `anim_60FPS_FA01_08_Shield` | Reflete parte do dano sofrido de volta ao atacante e reduz dano recebido. |
| **8** | **Tempestade do Mar do Norte** | `damage` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 16000ms / 120px | `anim_SlashSpecial2` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |

### 3.2 Cirilla (Ciri) (`ciri`) — *Assassina Glass Cannon*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `400 → 4200` | Vigor `220 → 2100` | ATK `56 → 540` | MATK `42 → 460` | DEF `14 → 155` | MDEF `22 → 260` | Velocidade `145 px/s`.
- **Esquiva & Resistências:** Esquiva Base `18%` | Attack Speed `600ms` | Res. Debuff `20%` | Res. Crítico `18%` | EXP Nv 1→2: `124`.
- **Set Inicial:** Lâmina Rúnica Lunar (`item_silver_sword`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Zireael** — +20% chance de acerto crítico com a lâmina élfica. (`{"critBonus":0.2,"dmgMult":1.1}`)
- **Postura `[Z]` — Modo B:** **Modo Sangue Ancestral** — -25% recarga em dashes/blinks e rastro esmeralda dimensional. (`{"mobilityCdMult":0.75,"speedMult":1.15,"greenTrail":true}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Passo Relâmpago** | `blink` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1100ms / 210px | `anim_SlashPhoton` | Teleporte curto direcional com impacto no ponto de chegada. |
| **2** | **Dança da Andorinha** | `bleed` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5000ms / 90px | `anim_60FPS_FA01_01_Slash` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **3** | **Fuga Dimensional** | `invulnerable` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8000ms / 180px | `anim_Wind3` | Torna o herói invulnerável a dano e CCs pela duração. |
| **4** | **Investida do Tempo** | `dash` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 310px | `anim_SlashSpecial1` | Avanço rápido atingindo inimigos no trajeto e ponto final. |
| **5** | **Ruptura de Lara Dorren** | `knockback` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 180px | `anim_60FPS_FA01_10_Burst` | Empurra o alvo para trás respeitando colisões de parede. |
| **6** | **Fúria do Espaço-Tempo** | `multi_blink_crit` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 23000ms / 250px | `anim_Special3` | Salta entre dimensões golpeando múltiplos alvos na área com acertos críticos garantidos. |
| **7** | **Lâmina da Senhora do Tempo** | `magic_weapon_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px | `anim_StateUp2` | Imbui Zireael com energia planar esmeralda, amplificando o dano híbrido nos próximos golpes. |
| **8** | **Grito da Fonte** | `stun` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 17000ms / 280px | `anim_Sonic` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |

### 3.3 Dandelion (Jaskier) (`dandelion`) — *Bardo de Buffs / Suporte*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `440 → 4600` | Vigor `240 → 2200` | ATK `36 → 340` | MATK `45 → 480` | DEF `20 → 220` | MDEF `24 → 280` | Velocidade `130 px/s`.
- **Esquiva & Resistências:** Esquiva Base `9%` | Attack Speed `780ms` | Res. Debuff `15%` | Res. Crítico `12%` | EXP Nv 1→2: `111`.
- **Set Inicial:** Alaúde de Oxenfurt (`wpn_oxenfurt_lute`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Balada Inspiradora** — +25% potência de curas, escudos e buffs em aliados. (`{"healMult":1.25,"buffDurationMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Sátira Cortante** — +20% dano sônico e +25% duração de debuffs. (`{"dmgMult":1.2,"debuffDurationMult":1.25}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Acorde Afiado** | `damage` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 300px | `anim_song` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Balada do Lobo Branco** | `buff_atk_speed` | `a.mat * 2.5 + 80` | 15 Vig / 6000ms / 240px | `anim_30FPS_FA01_04_Buff` | Reduz o cooldown efetivo das habilidades em 22% (`×0.78`). |
| **3** | **Insulto Poético** | `armor_shred` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8000ms / 270px | `anim_30FPS_FA01_05_Debuff` | Reduz a defesa física efetiva do alvo em 45%. |
| **4** | **Passo de Salão** | `retreat_slow` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 10000ms / 170px | `anim_Pollen` | Disparo com recuo tático para trás + `slow` no inimigo. |
| **5** | **Crescendo de Oxenfurt** | `knockback` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13000ms / 270px | `anim_Sonic` | Empurra o alvo para trás respeitando colisões de parede. |
| **6** | **Obra-Prima do Bardo** | `heal_and_aoe_damage` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 22000ms / 310px | `anim_Holy4` | Híbrido: cura o conjurador + aliados do grupo e causa dano AoE em inimigos. |
| **7** | **Saque de Adaga Oculta** | `crit_if_debuffed` | `a.atk * 2.5 + 40` | 25 Vig / 10000ms / 70px | `anim_60FPS_FA01_02_Thrust` | Golpe surpresa à queima-roupa que desfere crítico garantido contra alvos sob debuff. |
| **8** | **Canção da Taverna** | `heal_over_time` | `a.mat * 2.5 + 80` | 30 Vig / 15000ms / 270px | `anim_Recovery3` | Aplica regeneração contínua de HP ao longo do tempo. |

### 3.4 Dettlaff van der Eretein (`dettlaff`) — *Vampiro Superior*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `570 → 5800` | Vigor `260 → 2080` | ATK `70 → 560` | MATK `40 → 320` | DEF `24 → 192` | MDEF `26 → 208` | Velocidade `142 px/s`.
- **Esquiva & Resistências:** Esquiva Base `14%` | Attack Speed `650ms` | Res. Debuff `30%` | Res. Crítico `25%` | EXP Nv 1→2: `128`.
- **Set Inicial:** Lâmina Rúnica Lunar (`item_silver_sword`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Nobre Sombrio** — +20% velocidade de movimento e +25% dano de sangramento. (`{"speedMult":1.2,"bleedDmgMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Besta de Beauclair** — +25% dano em área (AoE) e +12% roubo de vida. (`{"aoeDmgMult":1.25,"dmgMult":1.15,"lifestealPct":0.12}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Garras Carmesim** | `bleed` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 95px | `anim_ClawSpecial1` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **2** | **Passo de Névoa** | `dash` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 5500ms / 240px | `anim_Mist` | Avanço rápido atingindo inimigos no trajeto e ponto final. |
| **3** | **Enxame de Morcegos** | `blind` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 330px | `anim_Darkness4` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |
| **4** | **Prisão de Sangue** | `root` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 240px | `anim_Curse` | Enraíza o alvo (`root`), impedindo movimentação mas permitindo ataques ao alcance. |
| **5** | **Mergulho da Besta** | `knockback` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 300px | `anim_Darkness5` | Empurra o alvo para trás respeitando colisões de parede. |
| **6** | **Noite das Presas Longas** | `lifesteal_aoe` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 24000ms / 210px | `anim_ClawSpecial2` | Massacre vampírico em área que drena grande parte do dano causado como vida para Dettlaff. |
| **7** | **Sede de Sangue** | `drain` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 11000ms / 70px | `anim_Absorb` | Mordida letal à queima-roupa que suga diretamente a força vital do alvo. |
| **8** | **Grito Vampírico** | `fear` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 16000ms / 240px | `anim_Howl` | Causa pânico (`fear`), afastando/desorientando o alvo. |

### 3.5 Sigismund Dijkstra (`dijkstra`) — *Estrategista e Sabotador*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `570 → 5700` | Vigor `220 → 1760` | ATK `46 → 368` | MATK `25 → 200` | DEF `28 → 224` | MDEF `22 → 176` | Velocidade `115 px/s`.
- **Esquiva & Resistências:** Esquiva Base `5%` | Attack Speed `850ms` | Res. Debuff `25%` | Res. Crítico `20%` | EXP Nv 1→2: `118`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Rede de Novigrad** — +25% dano de capangas/armadilhas e +25% duração de debuffs. (`{"trapMinionDmgMult":1.25,"debuffDurationMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Golpe Sujo** — +25% dano corpo a corpo e +30% duração de atordoamentos. (`{"dmgMult":1.25,"stunDurationMult":1.3}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Golpe de Bengala** | `slow` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1050ms / 85px | `anim_StickSpecial1` | Reduz a velocidade de movimento do alvo em 50%. |
| **2** | **Marca do Espião** | `vulnerability` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 360px | `anim_30FPS_FA01_05_Debuff` | Aumenta todo o dano recebido pelo alvo em +30%. |
| **3** | **Capangas da Casa de Banhos** | `summon_minions` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 11000ms / 270px | `anim_Darkness1` | Invoca aliados/armadilhas temporárias em combate. |
| **4** | **Pó Cegante** | `blind` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 10000ms / 140px | `anim_Mist` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |
| **5** | **Armadilha de Novigrad** | `bleed` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13000ms / 240px | `anim_Earth1` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **6** | **Xeque-Mate da Inteligência** | `armor_shred` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 340px | `anim_Gun3` | Reduz a defesa física efetiva do alvo em 45%. |
| **7** | **Suborno Tático** | `stun` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 12000ms / 240px | `anim_Flash` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **8** | **Adaga na Manga** | `crit_if_marked` | `a.atk * 2.5 + 40` | 30 Vig / 13000ms / 70px | `anim_60FPS_FA01_02_Thrust` | Estocada traiçoeira que ignora armadura e causa crítico garantido em alvos marcados/vulneráveis. |

### 3.6 Eskel (`eskel`) — *Bruxo Tanque / Defensivo*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `580 → 6400` | Vigor `190 → 1700` | ATK `50 → 490` | MATK `32 → 350` | DEF `26 → 290` | MDEF `22 → 240` | Velocidade `122 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `840ms` | Res. Debuff `35%` | Res. Crítico `30%` | EXP Nv 1→2: `123`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Guarda de Kaer Morhen** — +25% defesa total e contra-ataque automático ao bloquear. (`{"defMult":1.25,"counterHitPct":0.3}`)
- **Postura `[Z]` — Modo B:** **Modo Sinais Potencializados** — +20% alcance, dano e duração dos Sinais de Bruxo. (`{"rangeMult":1.2,"magicDmgMult":1.2,"debuffDurationMult":1.2}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Quen: Égide do Lobo** | `shield` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1200ms / 65px | `anim_30FPS_FA01_08_Shield` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **2** | **Corte Pesado do Lobo** | `weaken` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5000ms / 95px | `anim_SlashSpecial1` | Reduz o dano causado pelo alvo. |
| **3** | **Aard: Onda de Choque** | `knockback` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 175px | `anim_Wind4` | Empurra o alvo para trás respeitando colisões de parede. |
| **4** | **Yrden: Círculo de Contenção** | `slow` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 175px | `anim_arcane` | Reduz a velocidade de movimento do alvo em 50%. |
| **5** | **Igni: Chama de Ferro** | `burn` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 175px | `anim_Fire2` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **6** | **Axii: Presença Inabalável** | `taunt` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 21000ms / 210px | `anim_Magic2` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). |
| **7** | **Aparar de Mestre** | `parry` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 65px | `anim_Flash` | Reduz dano recebido em 80% e contra-ataca com `135%` do ATK. |
| **8** | **Decocção de Troll** | `heal_over_time` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 16000ms / 40px | `anim_Recovery2` | Aplica regeneração contínua de HP ao longo do tempo. |

### 3.7 Filippa Eilhart (`filippa`) — *Feiticeira de Controle*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `390 → 3900` | Vigor `370 → 2960` | ATK `22 → 176` | MATK `72 → 576` | DEF `14 → 112` | MDEF `36 → 288` | Velocidade `120 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `950ms` | Res. Debuff `25%` | Res. Crítico `15%` | EXP Nv 1→2: `119`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Arquimaga** — +20% dano mágico e +15% alcance de feitiços. (`{"magicDmgMult":1.2,"dmgMult":1.2,"rangeMult":1.15}`)
- **Postura `[Z]` — Modo B:** **Modo Coruja** — +35% velocidade de movimento e +20% chance de esquiva. (`{"speedMult":1.35,"dodgeChance":0.2}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Raio de Megascópio** | `damage` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 380px | `anim_Laser1` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Voo da Coruja** | `dash` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 300px | `anim_Wind2` | Avanço rápido atingindo inimigos no trajeto e ponto final. |
| **3** | **Prisão de Cristal** | `root` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 9000ms / 340px | `anim_Ice3` | Enraíza o alvo (`root`), impedindo movimentação mas permitindo ataques ao alcance. |
| **4** | **Bola de Fogo da Loja** | `burn` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 360px | `anim_Fire3` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **5** | **Vórtice Arcano** | `pull` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 340px | `anim_Darkness2` | Puxa inimigos ao alcance para o ponto de impacto. |
| **6** | **Tempestade da Loja** | `silence` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 340px | `anim_Thunder5` | Silencia o alvo (`silence`), bloqueando uso de habilidades especiais/regras. |
| **7** | **Escudo de Rubi** | `shield` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 40px | `anim_60FPS_FA01_09_Barrier` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **8** | **Rasante de Garras** | `blind` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 15000ms / 270px | `anim_ClawPhoton` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |

### 3.8 Fringilla Vigo (`fringilla`) — *Feiticeira de Encantamentos*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `400 → 4000` | Vigor `360 → 2880` | ATK `22 → 176` | MATK `70 → 560` | DEF `16 → 128` | MDEF `35 → 280` | Velocidade `122 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `920ms` | Res. Debuff `22%` | Res. Crítico `14%` | EXP Nv 1→2: `120`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Véu de Ilusão** — +20% esquiva e +25% dano de clones e espelhos ilusórios. (`{"dodgeChance":0.2,"cloneDmgMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Fogo de Toussaint** — +22% dano arcano e de fogo em área. (`{"dmgMult":1.22,"aoeDmgMult":1.22}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Seta Ilusória** | `blind` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 360px | `anim_Magic1` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |
| **2** | **Espelho de Toussaint** | `decoy_explosion` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 140px | `anim_30FPS_FA01_06_Shimmer` | Detona clone/isca causando dano em área amplificado pela postura. |
| **3** | **Véu de Sombras** | `stealth` | `a.mat * 2.5 + 80` | 20 Vig / 9000ms / 40px | `anim_Mist` | Furtividade: limpa aggro de monstros comuns e garante bônus de esquiva/abertura. |
| **4** | **Chama de Nilfgaard** | `burn` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 340px | `anim_Fire1` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **5** | **Amuleto de Fringilla** | `cleanse_and_shield` | `a.mat * 2.5 + 80` | 30 Vig / 13000ms / 210px | `anim_Cure3` | Remove todos os debuffs ativos (`cleanseDebuffs`) e aplica escudo. |
| **6** | **Labirinto de Ilusões** | `slow` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 22000ms / 240px | `anim_StateChaos` | Reduz a velocidade de movimento do alvo em 50%. |
| **7** | **Explosão de Cristal** | `damage` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 12000ms / 270px | `anim_60FPS_FA01_10_Burst` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **8** | **Portal Tático** | `blink` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 15000ms / 270px | `anim_Special2` | Teleporte curto direcional com impacto no ponto de chegada. |

### 3.9 Geralt de Rívia (`geralt`) — *Bruxo Combatente*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `520 → 5800` | Vigor `200 → 1800` | ATK `52 → 510` | MATK `35 → 380` | DEF `24 → 235` | MDEF `20 → 230` | Velocidade `125 px/s`.
- **Esquiva & Resistências:** Esquiva Base `10%` | Attack Speed `720ms` | Res. Debuff `28%` | Res. Crítico `22%` | EXP Nv 1→2: `123`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Estilo Rápido** — +20% velocidade de ataque e aplica sangramento nos golpes. (`{"cdMult":0.82,"onHitBleedChance":0.45,"dmgMult":1.1}`)
- **Postura `[Z]` — Modo B:** **Modo Estilo Forte / Sinais** — +20% dano pesado e -20% tempo de recarga nos Sinais. (`{"dmgMult":1.2,"signCdMult":0.8}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Redemoinho** | `damage` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 105px | `anim_60FPS_FA01_01_Slash` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Igni: Sopro do Dragão** | `burn` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5500ms / 210px | `anim_Fire2` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **3** | **Aard: Rajada Telecinética** | `knockback` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8000ms / 210px | `anim_Wind3` | Empurra o alvo para trás respeitando colisões de parede. |
| **4** | **Quen: Escudo Explosivo** | `shield` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 65px | `anim_30FPS_FA01_08_Shield` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **5** | **Yrden: Armadilha Mágica** | `slow` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 140px | `anim_arcane` | Reduz a velocidade de movimento do alvo em 50%. |
| **6** | **Dilacerar / Rend** | `pierce_crit` | `a.atk * 4.6 + 85` | 45 Vig / 21000ms / 105px | `anim_SlashSpecial3` | Ignora defesa física/mágica do alvo (`ignoreDef: true`) com alto potencial de crítico. |
| **7** | **Axii: Marionete** | `stun` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 12000ms / 240px | `anim_Magic2` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **8** | **Poção Andorinha & Trovoada** | `heal_and_atk_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 16000ms / 40px | `anim_30FPS_FA01_04_Buff` | Ingere elixires alquímicos que curam vitalidade e aumentam o poder de ataque por 6 segundos. |

### 3.10 Hjalmar an Craite (`hjalmar`) — *Guerreiro Berserker*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `660 → 6600` | Vigor `180 → 1440` | ATK `64 → 512` | MATK `16 → 128` | DEF `28 → 265` | MDEF `20 → 160` | Velocidade `120 px/s`.
- **Esquiva & Resistências:** Esquiva Base `4%` | Attack Speed `800ms` | Res. Debuff `30%` | Res. Crítico `25%` | EXP Nv 1→2: `122`.
- **Set Inicial:** Machado de Guerra de Mahakam (`wpn_mahakam_waraxe`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Caçador de Gigantes** — +25% dano brutal direto (+35% contra chefes e elites). (`{"dmgMult":1.25,"bossDmgMult":1.35}`)
- **Postura `[Z]` — Modo B:** **Modo Frenesi de Undvik** — Até +30% velocidade de ataque e dano conforme perde vida. (`{"missingHpScaleMax":0.35}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Talho Brutal** | `damage` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1100ms / 115px | `anim_30FPS_FA01_01_Slash` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Salto de Undvik** | `leap_slow` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 240px | `anim_Earth2` | Salto até o alvo causando dano em área + `slow`. |
| **3** | **Rugido do Jarl** | `cleanse_and_atk_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 175px | `anim_Howl` | Grito destemido que remove lentidões/debuffs e eleva o dano físico de Hjalmar. |
| **4** | **Quebra-Crânio** | `stun` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 95px | `anim_Earth4` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **5** | **Ciclone de Ferro** | `spin_cc_immune` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 120px | `anim_SlashSpecial2` | Gira furiosamente com o machado, imune a controle de grupo enquanto tritura inimigos ao redor. |
| **6** | **Matador de Gigantes** | `giant_slayer` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 130px | `anim_Special1` | Causa +50% de dano contra Bosses ou inimigos com `maxHp >= 600`. |
| **7** | **Sangue de Skellige** | `lifesteal_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px | `anim_StateUp1` | Desperta o ardor guerreiro ilhéu, convertendo parte do dano causado em cura por 5 segundos. |
| **8** | **Arremesso de Machadinha** | `taunt` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 300px | `anim_60FPS_FA01_01_Slash` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). |

### 3.11 Keira Metz (`keira`) — *Feiticeira do Conselho / Estada das Feiticeiras*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `420 → 4400` | Vigor `270 → 2700` | ATK `32 → 300` | MATK `60 → 620` | DEF `17 → 200` | MDEF `29 → 330` | Velocidade `125 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `880ms` | Res. Debuff `22%` | Res. Crítico `14%` | EXP Nv 1→2: `114`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Relâmpago da Loja** — Feitiços ricocheteiam para +1 inimigo próximo causando 35% do dano. (`{"extraChainBounce":1,"dmgMult":1.12}`)
- **Postura `[Z]` — Modo B:** **Modo Lâmpada Mágica** — Revela inimigos invisíveis e concede escudo de 12% do HP máximo ao conjurar. (`{"revealStealth":true,"castShieldPct":0.12}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Faísca de Velen** | `chain_lightning` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 360px | `anim_HitThunder` | Causa dano e ricocheteia eletricamente para 1 alvo extra em até 240px. |
| **2** | **Esfera de Proteção** | `shield` | `a.mat * 2.5 + 80` | 15 Vig / 6000ms / 140px | `anim_60FPS_FA01_08_Shield` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **3** | **Luz da Lâmpada Mágica** | `reveal_and_shred` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 270px | `anim_Light3` | Clarão espectral da lâmpada élfica que revela inimigos furtivos e reduz suas defesas. |
| **4** | **Cadeia de Relâmpagos** | `chain_lightning_4` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 340px | `anim_Thunder3` | Causa dano e ricocheteia eletricamente para até 3 alvos extras em 240px. |
| **5** | **Névoa da Torre dos Ratos** | `poison_and_slow` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 300px | `anim_StatePoison` | Conjura miasma pestilento na área alvo que envenena e desacelera todos os inimigos. |
| **6** | **Tempestade Elétrica** | `stun` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 360px | `anim_Thunder5` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **7** | **Poção de Cura Alquímica** | `heal` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 270px | `anim_Cure2` | Cura o herói (e aliados do mesmo grupo em `ally` AoE). |
| **8** | **Teleporte Elegante** | `blink` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 210px | `anim_lightning` | Teleporte curto direcional com impacto no ponto de chegada. |

### 3.12 Lambert (`lambert`) — *Bruxo Ranged / Armadilheiro*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `510 → 5600` | Vigor `210 → 1900` | ATK `54 → 520` | MATK `36 → 390` | DEF `22 → 225` | MDEF `21 → 235` | Velocidade `128 px/s`.
- **Esquiva & Resistências:** Esquiva Base `12%` | Attack Speed `740ms` | Res. Debuff `24%` | Res. Crítico `20%` | EXP Nv 1→2: `118`.
- **Set Inicial:** Besta de Caçador de Velen (`wpn_velen_crossbow`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Besta e Bombas** — +20% alcance e +22% dano em disparos de besta e bombas. (`{"rangeMult":1.2,"dmgMult":1.22}`)
- **Postura `[Z]` — Modo B:** **Modo Espada Ágil** — +20% velocidade corpo a corpo e aplica veneno nos ataques. (`{"cdMult":0.82,"onHitPoisonChance":0.5,"speedMult":1.12}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Disparo de Besta Rápido** | `bleed` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 380px | `anim_60FPS_FA01_02_Thrust` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **2** | **Bomba Metralha** | `burn` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 6000ms / 300px | `anim_Explosion1` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **3** | **Aard: Recuo Explosivo** | `knockback_and_retreat` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 150px | `anim_Wind2` | Dispara Aard à queima-roupa empurrando inimigos para frente enquanto Lambert salta para trás. |
| **4** | **Yrden: Armadilha de Caçador** | `root` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11000ms / 110px | `anim_arcane` | Enraíza o alvo (`root`), impedindo movimentação mas permitindo ataques ao alcance. |
| **5** | **Igni: Estopim** | `detonate_traps` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13000ms / 270px | `anim_Fire1` | Causa +55% de dano se o alvo estiver afetado por CC/DoT (`root`/`slow`/`burn`/`poison`). |
| **6** | **Quen & Axii: Emboscada Fria** | `shield_and_stun` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 21000ms / 380px | `anim_Magic2` | Ativa escudo Quen tático enquanto dispara um virote encantado com Axii que atordoa o alvo. |
| **7** | **Bomba Vento do Norte** | `freeze` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 13000ms / 300px | `anim_Ice4` | Congela o alvo (`freeze`), imobilizando e interrompendo ações. |
| **8** | **Estocada Venenosa** | `poison` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 95px | `anim_StatePoison` | Causa dano + aplica DoT `poison` contínuo por segundo. |

### 3.13 Letho de Gulet (`letho`) — *Tanque e Destruidor*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `710 → 7100` | Vigor `170 → 1360` | ATK `56 → 448` | MATK `24 → 192` | DEF `38 → 304` | MDEF `26 → 208` | Velocidade `114 px/s`.
- **Esquiva & Resistências:** Esquiva Base `15%` | Attack Speed `820ms` | Res. Debuff `35%` | Res. Crítico `30%` | EXP Nv 1→2: `127`.
- **Set Inicial:** Lâmina Rúnica Lunar (`item_silver_sword`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Regicida** — +25% dano contra alvo único e toxinas letais amplificadas. (`{"singleTargetDmgMult":1.25,"poisonDmgMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Colosso da Víbora** — Imune a empurrões, +20% defesa e +20% redução de dano. (`{"knockbackImmune":true,"defMult":1.2,"damageTakenMult":0.82}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Adagas da Víbora** | `poison` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 270px | `anim_30FPS_FA01_02_Thrust` | Causa dano + aplica DoT `poison` contínuo por segundo. |
| **2** | **Quen: Armadura de Obsidiana** | `shield_cc_immune` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 15 Vig / 6500ms / 65px | `anim_60FPS_FA01_08_Shield` | Aplica escudo + imunidade a controle de grupo (`cc_immune`). |
| **3** | **Aard: Impacto Sísmico** | `knockback` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 9000ms / 175px | `anim_Earth3` | Empurra o alvo para trás respeitando colisões de parede. |
| **4** | **Igni: Chama de Nilfgaard** | `armor_shred` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 140px | `anim_Fire3` | Reduz a defesa física efetiva do alvo em 45%. |
| **5** | **Yrden & Axii: Marca do Regicida** | `vulnerability` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13500ms / 240px | `anim_Curse` | Aumenta todo o dano recebido pelo alvo em +30%. |
| **6** | **Execução do Regicida** | `execute` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 130px | `anim_SlashSpecial3` | Causa +75% de dano contra alvos abaixo de `35%` de HP. |
| **7** | **Bomba Vento do Norte Pesada** | `freeze` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 25 Vig / 13000ms / 300px | `anim_Ice5` | Congela o alvo (`freeze`), imobilizando e interrompendo ações. |
| **8** | **Força Bruta** | `stun` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 15000ms / 210px | `anim_30FPS_FA01_03_Punch` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |

### 3.14 Morkvarg (`morkvarg`) — *Predador Amaldiçoado*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `600 → 6100` | Vigor `210 → 1680` | ATK `62 → 496` | MATK `20 → 160` | DEF `26 → 208` | MDEF `22 → 176` | Velocidade `130 px/s`.
- **Esquiva & Resistências:** Esquiva Base `4%` | Attack Speed `720ms` | Res. Debuff `30%` | Res. Crítico `25%` | EXP Nv 1→2: `122`.
- **Set Inicial:** Lâmina Rúnica Lunar (`item_silver_sword`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Fome Eterna** — Regenera 2% da vida máxima por segundo mesmo em combate. (`{"combatRegenPctPerSec":0.02}`)
- **Postura `[Z]` — Modo B:** **Modo Fera de Freya** — +25% velocidade de ataque e +25% dano de sangramento. (`{"cdMult":0.78,"dmgMult":1.2,"bleedDmgMult":1.25}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Rasgo Lupino** | `bleed` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 85px | `anim_Claw` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **2** | **Salto Predatório** | `stun` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 240px | `anim_ClawSpecial1` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **3** | **Uivo do Jardim de Freya** | `weaken` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 9000ms / 210px | `anim_Howl` | Reduz o dano causado pelo alvo. |
| **4** | **Mordida Voraz** | `drain` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 70px | `anim_Absorb` | Arranca um pedaço da presa para saciar a fome eterna, curando Morkvarg. |
| **5** | **Frenesi Amaldiçoado** | `bleed_amp` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13000ms / 95px | `anim_ClawSpecial2` | Causa +50% de dano amplificado se o alvo já estiver sob `bleed`. |
| **6** | **Maldição Imortal** | `undying` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 45 Vig / 25000ms / 40px | `anim_StateDark` | Impede morte enquanto ativo (HP nunca cai abaixo de 1) + buff de ATK. |
| **7** | **Corrida Selvagem** | `speed_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 11000ms / 40px | `anim_Wind1` | Corre sobre quatro patas com velocidade lupina sobrenatural para caçar presas. |
| **8** | **Explosão de Sangue** | `bleed` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 15000ms / 140px | `anim_60FPS_FA01_10_Burst` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |

### 3.15 Olgierd von Everec (`olgierd`) — *Espadachim Implacável*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `590 → 5900` | Vigor `210 → 1680` | ATK `60 → 480` | MATK `30 → 240` | DEF `26 → 208` | MDEF `22 → 176` | Velocidade `128 px/s`.
- **Esquiva & Resistências:** Esquiva Base `9%` | Attack Speed `730ms` | Res. Debuff `30%` | Res. Crítico `25%` | EXP Nv 1→2: `123`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Nobre de Redânia** — +20% chance crítica e contra-ataque ao aparar golpes. (`{"critBonus":0.2,"counterHitPct":0.25}`)
- **Postura `[Z]` — Modo B:** **Modo Coração de Pedra** — Imune a sangramento/veneno e +18% dano sombrio e redução de dano. (`{"bleedPoisonImmune":true,"dmgMult":1.18,"damageTakenMult":0.88}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Corte de Sabre** | `damage` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 95px | `anim_SlashFire` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Passo de Fumaça** | `blink` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 15 Vig / 5500ms / 210px | `anim_Mist` | Teleporte curto direcional com impacto no ponto de chegada. |
| **3** | **Aparar Imortal** | `parry` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 8500ms / 65px | `anim_Flash` | Reduz dano recebido em 80% e contra-ataca com `135%` do ATK. |
| **4** | **Fúria da Iris** | `pierce_crit` | `a.atk * 2.5 + 40` | 25 Vig / 11500ms / 270px | `anim_SlashSpecial3` | Ignora defesa física/mágica do alvo (`ignoreDef: true`) com alto potencial de crítico. |
| **5** | **Dança das Sombras** | `multi_hit` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 14000ms / 240px | `anim_Darkness3` | Executa 3 golpes rápidos sequenciais (`hitScale: 0.45` cada) sobre os alvos atingidos. |
| **6** | **Coração de Pedra** | `damage_reduction` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 23000ms / 210px | `anim_Explosion2` | Libera o pacto sombrio em explosão devastadora e endurece o corpo reduzindo o dano sofrido. |
| **7** | **Estocada Redaniana** | `armor_shred` | `a.atk * 3.5 - b.def * 1.5` | 25 Vig / 11000ms / 175px | `anim_60FPS_FA01_02_Thrust` | Reduz a defesa física efetiva do alvo em 45%. |
| **8** | **Gargalhada da Morte** | `cleanse_and_energy` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 15000ms / 40px | `anim_30FPS_FA01_07_Cure` | Ri na face do perigo, purificando penalidades e recuperando vigor imediatamente. |

### 3.16 Priscilla (`priscilla`) — *Trovadora de Suporte*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `410 → 4100` | Vigor `320 → 2560` | ATK `32 → 256` | MATK `48 → 384` | DEF `16 → 128` | MDEF `28 → 224` | Velocidade `132 px/s`.
- **Esquiva & Resistências:** Esquiva Base `8%` | Attack Speed `820ms` | Res. Debuff `18%` | Res. Crítico `12%` | EXP Nv 1→2: `110`.
- **Set Inicial:** Alaúde de Oxenfurt (`wpn_oxenfurt_lute`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Canção do Lobo** — Habilidades curam aliados próximos e restauram +8 de energia. (`{"castAllyHealPct":0.06,"castEnergyRefund":8,"healMult":1.2}`)
- **Postura `[Z]` — Modo B:** **Modo Acorde Dissonante** — +22% dano sônico e aplica 25% de lentidão aos inimigos atingidos. (`{"dmgMult":1.22,"onHitSlowMs":2200}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Nota Cristalina** | `damage` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 340px | `anim_song` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **A Tempestade do Lobo** | `heal_over_time` | `a.mat * 2.5 + 80` | 15 Vig / 6500ms / 270px | `anim_Cure1` | Aplica regeneração contínua de HP ao longo do tempo. |
| **3** | **Acorde Quebrado** | `slow` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 240px | `anim_Sonic` | Reduz a velocidade de movimento do alvo em 50%. |
| **4** | **Harmonia de Novigrad** | `shield` | `a.mat * 2.5 + 80` | 25 Vig / 11000ms / 340px | `anim_60FPS_FA01_08_Shield` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **5** | **Eco Melancólico** | `heal_and_aoe_damage` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 300px | `anim_Light2` | Híbrido: cura o conjurador + aliados do grupo e causa dano AoE em inimigos. |
| **6** | **Serenata Eterna** | `cleanse_heal_aoe` | `a.mat * 3.8 + 140` | 45 Vig / 23000ms / 340px | `anim_Holy5` | Remove debuffs e cura aliados do mesmo grupo em área. |
| **7** | **Valsa Evasiva** | `dash` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 10000ms / 175px | `anim_30FPS_FA01_06_Shimmer` | Avanço rápido atingindo inimigos no trajeto e ponto final. |
| **8** | **Silêncio do Palco** | `silence` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 270px | `anim_StateSilent` | Silencia o alvo (`silence`), bloqueando uso de habilidades especiais/regras. |

### 3.17 Régis (`regis`) — *Vampiro Superior e Alquimista*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `570 → 5700` | Vigor `290 → 2320` | ATK `56 → 448` | MATK `46 → 368` | DEF `26 → 208` | MDEF `32 → 256` | Velocidade `136 px/s`.
- **Esquiva & Resistências:** Esquiva Base `10%` | Attack Speed `740ms` | Res. Debuff `30%` | Res. Crítico `25%` | EXP Nv 1→2: `123`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Cirurgião-Barbeiro** — +25% cura/purificação e +25% duração de controle de grupo. (`{"healMult":1.25,"debuffDurationMult":1.25}`)
- **Postura `[Z]` — Modo B:** **Modo Sede de Sangue** — +20% dano de garras e +15% roubo de vida vampírico. (`{"dmgMult":1.2,"lifestealPct":0.15}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Frasco Corrosivo** | `armor_shred` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 300px | `anim_StatePoison` | Reduz a defesa física efetiva do alvo em 45%. |
| **2** | **Névoa Vampírica** | `dash` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 240px | `anim_Mist` | Avanço rápido atingindo inimigos no trajeto e ponto final. |
| **3** | **Elixir de Mandrágora** | `cleanse_and_heal` | `a.mat * 2.5 + 80` | 20 Vig / 8500ms / 300px | `anim_Cure2` | Remove debuffs e cura imediatamente. |
| **4** | **Garras do Ancião** | `drain` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 10500ms / 95px | `anim_ClawSpecial1` | Revela a natureza de vampiro superior num golpe veloz que drena a vitalidade do alvo. |
| **5** | **Sopro de Morcegos** | `knockback` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 270px | `anim_Darkness4` | Empurra o alvo para trás respeitando colisões de parede. |
| **6** | **Frenesi de Tesham Mutna** | `lifesteal_party_aoe` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 23000ms / 240px | `anim_ClawSpecial2` | Desperta a fúria ancestral drenando vida dos inimigos em área e curando também os aliados próximos. |
| **7** | **Bomba de Fumaça Alquímica** | `blind` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 12000ms / 175px | `anim_Mist` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |
| **8** | **Transfusão Sanguínea** | `blood_transfusion` | `a.mat * 2.5 + 80` | 30 Vig / 15000ms / 270px | `anim_Absorb` | Canaliza essência vital vampírica para restaurar profundamente a vida dos aliados próximos. |

### 3.18 Shani (`shani`) — *Médica de Campo / Suporte*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `420 → 4200` | Vigor `340 → 2720` | ATK `26 → 208` | MATK `55 → 440` | DEF `18 → 144` | MDEF `30 → 240` | Velocidade `125 px/s`.
- **Esquiva & Resistências:** Esquiva Base `6%` | Attack Speed `880ms` | Res. Debuff `22%` | Res. Crítico `14%` | EXP Nv 1→2: `116`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Triagem de Guerra** — +25% potência de cura e -15% tempo de recarga em habilidades. (`{"healMult":1.25,"cdMult":0.85}`)
- **Postura `[Z]` — Modo B:** **Modo Bisturi e Toxinas** — +25% dano de adaga e toxinas alquímicas. (`{"dmgMult":1.25,"poisonDmgMult":1.25,"onHitPoisonChance":0.45}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Corte Preciso** | `bleed` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 85px | `anim_60FPS_FA01_02_Thrust` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **2** | **Curativo de Campo** | `cleanse_and_heal` | `a.mat * 2.5 + 80` | 15 Vig / 5500ms / 300px | `anim_30FPS_FA01_07_Cure` | Remove debuffs e cura imediatamente. |
| **3** | **Frasco de Éter** | `slow` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 8500ms / 300px | `anim_Water3` | Reduz a velocidade de movimento do alvo em 50%. |
| **4** | **Círculo de Socorros** | `heal_over_time` | `a.mat * 2.5 + 80` | 25 Vig / 11500ms / 210px | `anim_Recovery4` | Aplica regeneração contínua de HP ao longo do tempo. |
| **5** | **Toxina de Oxenfurt** | `poison_and_antiheal` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 210px | `anim_StatePoison` | Composto químico letal que envenena inimigos em área e inibe sua regeneração de vida. |
| **6** | **Milagre de Brenna** | `mass_heal_immunity` | `a.mat * 3.8 + 140` | 45 Vig / 23000ms / 340px | `anim_Holy3` | Heroísmo lendário da Batalha de Brenna: cura massiva em área e escudo de proteção contra efeitos. |
| **7** | **Salto Tático** | `retreat_cleanse` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 10000ms / 175px | `anim_Wind1` | Recua agilmente para posição segura enquanto remove lentidões e imobilizações. |
| **8** | **Adrenalina Alquímica** | `buff_atk_speed` | `a.mat * 2.5 + 80` | 30 Vig / 14000ms / 270px | `anim_60FPS_FA01_04_Buff` | Reduz o cooldown efetivo das habilidades em 22% (`×0.78`). |

### 3.19 Syanna (`syanna`) — *Duelista Ardilosa*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `440 → 4400` | Vigor `230 → 1840` | ATK `66 → 528` | MATK `20 → 160` | DEF `18 → 144` | MDEF `20 → 160` | Velocidade `148 px/s`.
- **Esquiva & Resistências:** Esquiva Base `16%` | Attack Speed `630ms` | Res. Debuff `20%` | Res. Crítico `18%` | EXP Nv 1→2: `114`.
- **Set Inicial:** Lâmina Rúnica Lunar (`item_silver_sword`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Intriga da Corte** — +20% esquiva e +20% dano de adagas e venenos. (`{"dodgeChance":0.2,"dmgMult":1.2,"poisonDmgMult":1.2}`)
- **Postura `[Z]` — Modo B:** **Modo Terra das Mil Fábulas** — +25% chance crítica e +30% multiplicador de dano crítico. (`{"critBonus":0.25,"critDmgAdd":0.3}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Facas de Arremesso** | `bleed` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1000ms / 300px | `anim_30FPS_FA01_02_Thrust` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **2** | **Salto Acrobático** | `dash_crit_ready` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 210px | `anim_Wind1` | Salta por cima da guarda adversária garantindo acerto crítico no próximo golpe. |
| **3** | **Veneno da Fita** | `poison_weapon_buff` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 20 Vig / 9000ms / 40px | `anim_StatePoison` | Reveste suas lâminas com veneno cortesão, fazendo cada golpe envenenar por 5 segundos. |
| **4** | **Emboscada de Beauclair** | `root` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11000ms / 210px | `anim_SlashSpecial1` | Enraíza o alvo (`root`), impedindo movimentação mas permitindo ataques ao alcance. |
| **5** | **Névoa da Fábula** | `stealth` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 30 Vig / 13000ms / 40px | `anim_Mist` | Furtividade: limpa aggro de monstros comuns e garante bônus de esquiva/abertura. |
| **6** | **Vingança do Sol Negro** | `crit_bonus_poisoned` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 22000ms / 175px | `anim_SlashSpecial3` | Causa +35% de dano extra se o alvo estiver sob `poison` ou `bleed`. |
| **7** | **Disparo de Besta Oculta** | `stun` | `a.atk * 2.5 + 40` | 25 Vig / 11000ms / 340px | `anim_Gun1` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **8** | **Dança Cortante** | `poison` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 105px | `anim_60FPS_FA01_01_Slash` | Causa dano + aplica DoT `poison` contínuo por segundo. |

### 3.20 Triss Merigold (`triss`) — *Maga Piromante / Suporte*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `410 → 4300` | Vigor `260 → 2600` | ATK `28 → 260` | MATK `62 → 640` | DEF `15 → 180` | MDEF `28 → 320` | Velocidade `120 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `880ms` | Res. Debuff `20%` | Res. Crítico `14%` | EXP Nv 1→2: `112`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Chama de Sodden** — +30% dano e duração de queimaduras contínuas. (`{"burnDmgMult":1.3,"debuffDurationMult":1.3,"dmgMult":1.12}`)
- **Postura `[Z]` — Modo B:** **Modo Meteoro Arcano** — +25% dano explosivo instantâneo de fogo. (`{"dmgMult":1.25,"critBonus":0.1}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Bola de Fogo** | `burn` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1050ms / 380px | `anim_Fire2` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **2** | **Muralha de Chamas** | `burn` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6500ms / 300px | `anim_Fire3` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **3** | **Escudo de Brasas** | `shield` | `a.mat * 2.5 + 80` | 20 Vig / 9000ms / 40px | `anim_HitFire` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **4** | **Onda Incendiária** | `knockback` | `a.mat * 2.8 - b.mdf * 1.3` | 25 Vig / 11000ms / 270px | `anim_Fire2` | Empurra o alvo para trás respeitando colisões de parede. |
| **5** | **Explosão de Sodden** | `stun` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 360px | `anim_Explosion2` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **6** | **Chuva de Meteoros** | `burn` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 24000ms / 380px | `anim_Meteor` | Causa dano de fogo + aplica DoT `burn` (ativa explosão instantânea em Necrosos). |
| **7** | **Passo de Cinzas** | `blink` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 11000ms / 210px | `anim_HitFire` | Teleporte curto direcional com impacto no ponto de chegada. |
| **8** | **Cauterizar Feridas** | `cleanse_and_heal` | `a.mat * 2.5 + 80` | 30 Vig / 14000ms / 300px | `anim_Holy2` | Remove debuffs e cura imediatamente. |

### 3.21 Vlodimir von Everec (`vlodimir`) — *Duelista Aristocrático*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `480 → 4800` | Vigor `240 → 1920` | ATK `55 → 440` | MATK `26 → 208` | DEF `22 → 176` | MDEF `22 → 176` | Velocidade `138 px/s`.
- **Esquiva & Resistências:** Esquiva Base `5%` | Attack Speed `700ms` | Res. Debuff `25%` | Res. Crítico `20%` | EXP Nv 1→2: `113`.
- **Set Inicial:** Espada de Aço de Novigrad (`wpn_novigrad_steel`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Galanteador** — +20% esquiva e +15% velocidade de movimento. (`{"dodgeChance":0.2,"speedMult":1.15}`)
- **Postura `[Z]` — Modo B:** **Modo Lâmina Fantasma** — Ignora 35% da armadura inimiga e +15% dano espectral. (`{"armorPenPct":0.35,"dmgMult":1.15}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Estocada Fantasma** | `pierce_crit` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 950ms / 115px | `anim_SlashIce` | Ignora defesa física/mágica do alvo (`ignoreDef: true`) com alto potencial de crítico. |
| **2** | **Brinde do Finado** | `buff_atk_speed` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 15 Vig / 6000ms / 240px | `anim_60FPS_FA01_04_Buff` | Reduz o cooldown efetivo das habilidades em 22% (`×0.78`). |
| **3** | **Atravessar Corpos** | `slow` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 20 Vig / 8500ms / 240px | `anim_Ice2` | Reduz a velocidade de movimento do alvo em 50%. |
| **4** | **Provocação Aristocrática** | `taunt` | `(a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)` | 25 Vig / 11500ms / 175px | `anim_30FPS_FA01_06_Shimmer` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). |
| **5** | **Dança do Casamento** | `multi_hit` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 13500ms / 140px | `anim_SlashPhoton` | Executa 3 golpes rápidos sequenciais (`hitScale: 0.45` cada) sobre os alvos atingidos. |
| **6** | **Fúria dos Von Everec** | `fear` | `(a.atk * 3.0 - b.def * 1.2) + (a.mat * 3.0 - b.mdf * 1.2)` | 45 Vig / 22000ms / 270px | `anim_SlashSpecial3` | Causa pânico (`fear`), afastando/desorientando o alvo. |
| **7** | **Aparar Fantasmagórico** | `invulnerable` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px | `anim_Mist` | Torna o herói invulnerável a dano e CCs pela duração. |
| **8** | **Sopro do Além** | `weaken` | `(a.atk * 2.8 - b.def) + (a.mat * 2.8 - b.mdf)` | 30 Vig / 14000ms / 210px | `anim_Breath` | Reduz o dano causado pelo alvo. |

### 3.22 Yennefer de Vengerberg (`yennefer`) — *Arquimaga Canônica*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `430 → 4500` | Vigor `280 → 2800` | ATK `30 → 270` | MATK `65 → 680` | DEF `16 → 190` | MDEF `30 → 340` | Velocidade `122 px/s`.
- **Esquiva & Resistências:** Esquiva Base `7%` | Attack Speed `900ms` | Res. Debuff `28%` | Res. Crítico `16%` | EXP Nv 1→2: `118`.
- **Set Inicial:** Cajado de Aprendiz de Ban Ard (`wpn_ban_ard_staff`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Tempestade de Aretuza** — +20% dano elétrico e arcano em área. (`{"dmgMult":1.2,"aoeDmgMult":1.2}`)
- **Postura `[Z]` — Modo B:** **Modo Artes Proibidas** — +15% vampirismo mágico e enfraquece os alvos atingidos. (`{"lifestealPct":0.15,"onHitWeakenMs":3000,"dmgMult":1.1}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Raio de Obsidiana** | `damage` | `a.mat * 1.25 + a.atk * 0.25 - b.mdf * 0.2` | 0 Vig / 1000ms / 380px | `anim_Thunder2` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Corvo de Cristal** | `blind` | `a.mat * 2.8 - b.mdf * 1.3` | 15 Vig / 6000ms / 380px | `anim_Darkness2` | Cega o alvo (`blind`), fazendo ataques falharem (`blind_miss`). |
| **3** | **Portal de Vengerberg** | `blink` | `a.mat * 2.8 - b.mdf * 1.3` | 20 Vig / 9000ms / 300px | `anim_Special2` | Teleporte curto direcional com impacto no ponto de chegada. |
| **4** | **Cúpula de Kaer Morhen** | `shield` | `a.mat * 2.5 + 80` | 25 Vig / 12000ms / 175px | `anim_60FPS_FA01_09_Barrier` | Aplica escudo absorvedor de dano (`buffs.set('shield')`) baseado no poder de suporte. |
| **5** | **Dreno Necromântico** | `drain` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 13500ms / 300px | `anim_Absorb` | Magia proibida do jardim de Freya que arranca vida do inimigo para curar Yennefer. |
| **6** | **Fúria de Aretuza** | `stun` | `a.mat * 5.2 - b.mdf * 2.2` | 45 Vig / 24000ms / 360px | `anim_Thunder5` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **7** | **Onda de Repulsão** | `knockback` | `a.mat * 4.0 - b.mdf * 2.0` | 25 Vig / 11000ms / 175px | `anim_60FPS_FA01_10_Burst` | Empurra o alvo para trás respeitando colisões de parede. |
| **8** | **Maldição de Skjall** | `magic_shred` | `a.mat * 4.0 - b.mdf * 2.0` | 30 Vig / 14000ms / 340px | `anim_Curse` | Reduz a defesa mágica efetiva do alvo em 45%. |

### 3.23 Zoltan Chivay (`zoltan`) — *Guerreiro Anão Tanque*
- **Atributos Reais Nv. 1 → Nv. 99:** HP `580 → 6600` | Vigor `180 → 1500` | ATK `58 → 560` | MATK `20 → 200` | DEF `30 → 340` | MDEF `18 → 200` | Velocidade `115 px/s`.
- **Esquiva & Resistências:** Esquiva Base `2%` | Attack Speed `880ms` | Res. Debuff `34%` | Res. Crítico `28%` | EXP Nv 1→2: `127`.
- **Set Inicial:** Machado de Guerra de Mahakam (`wpn_mahakam_waraxe`), Gibão de Couro de Caçador (`arm_hunter_leather`), Diadema Místico de Ametista (`item_leather_helm`).
- **Postura `[Z]` — Modo A:** **Modo Muralha de Mahakam** — +25% defesa e geração elevada de ameaça (Taunt). (`{"defMult":1.25,"damageTakenMult":0.82}`)
- **Postura `[Z]` — Modo B:** **Modo Machado Sihil** — +20% dano em área e reduz 15% da armadura inimiga. (`{"dmgMult":1.2,"armorPenPct":0.15,"onHitArmorShredMs":3500}`)

| Slot | Habilidade | `effect_type` | Fórmula | Custo / CD / Alcance | VFX (`animation_id`) | Fluxo & Comportamento |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| **1** | **Machadada Anã** | `damage` | `a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2` | 0 Vig / 1050ms / 95px | `anim_30FPS_FA01_01_Slash` | Causa dano direto (físico ou mágico) usando a fórmula da skill e multiplicadores de postura/crítico. |
| **2** | **Grito de Mahakam** | `taunt` | `a.atk * 2.6 - b.def * 1.2` | 15 Vig / 6000ms / 210px | `anim_Howl` | Força monstros próximos a focarem o conjurador (`tauntedByPlayerId`). |
| **3** | **Quebra-Escudos** | `armor_shred` | `a.atk * 2.6 - b.def * 1.2` | 20 Vig / 8500ms / 85px | `anim_Earth2` | Reduz a defesa física efetiva do alvo em 45%. |
| **4** | **Investida do Barril** | `stun` | `a.atk * 2.6 - b.def * 1.2` | 25 Vig / 11500ms / 240px | `anim_30FPS_FA01_03_Punch` | Atordoa o alvo (`stun`), impedindo movimento e ataques pela duração. |
| **5** | **Giro de Aço de Mahakam** | `bleed` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 13500ms / 120px | `anim_SlashSpecial2` | Causa dano + aplica DoT de sangramento (`bleed`) com dano contínuo por segundo. |
| **6** | **Fúria da Companhia Livre** | `knockback_and_party_def` | `a.atk * 5.0 - b.def * 2.5` | 45 Vig / 23000ms / 210px | `anim_Earth5` | Terremoto devastador que repele inimigos e fortifica a defesa de todos os aliados próximos. |
| **7** | **Cerveja Anã** | `heal_and_cc_immune` | `a.atk * 1.5 + a.mat * 1.5 + 80` | 25 Vig / 12000ms / 40px | `anim_Recovery1` | Vira um caneco de cerveja forte de Mahakam, recuperando vida e ficando imune a CCs. |
| **8** | **Arremesso de Machado** | `slow` | `a.atk * 3.5 - b.def * 1.5` | 30 Vig / 14000ms / 270px | `anim_60FPS_FA01_01_Slash` | Reduz a velocidade de movimento do alvo em 50%. |

## 4. DOCUMENTAÇÃO INDIVIDUAL DE TODOS OS 37 MONSTROS & BOSSES

### 👑 BOSS Grifo (Boss) (`grifo` — Nv. 7)
- **Status:** Tipo `hybrid` | Comportamento `passive` | HP `1350` | ATK `56` | MATK `20` | DEF `22` | MDEF `18` | Speed `98` | Aggro `210px` | Alcance `48px` | CD Ataque `1500ms` | Respawn `180s` | EXP `190`.
- **skill1 — Golpe Físico Perfurante:** Fórmula `a.atk * 2.2 - b.def * 0.3` | CD `6000ms` | Alcance `64px` | VFX `anim_SlashSpecial1` | Status `bleed`.
- **Mecânica / Passiva:** BOSS 1: Híbrido veloz com esquiva elevada e investida perfurante que ignora parte da defesa.

### 👑 BOSS Dama da Peste (Boss) (`damadapeste` — Nv. 13)
- **Status:** Tipo `boss` | Comportamento `passive` | HP `2150` | ATK `46` | MATK `78` | DEF `36` | MDEF `40` | Speed `82` | Aggro `210px` | Alcance `52px` | CD Ataque `1550ms` | Respawn `240s` | EXP `310`.
- **skill1 — Maldição Pestilenta:** Fórmula `a.mat * 1.7 - b.mdf * 0.5` | CD `4500ms` | Alcance `85px` | VFX `anim_Curse` | Status `none`.
- **skill2 — Nuvem de Veneno:** Fórmula `a.mat * 2.1 - b.mdf * 0.4` | CD `11000ms` | Alcance `130px` | VFX `anim_StatePoison` | Status `poison`.
- **Mecânica / Passiva:** BOSS 2: 40% de bloquear dano físico e libera Nuvem de Veneno em área por 8s.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 11000ms): `applyEffect(effect=poison, durationMs=8000) → explode(radius=130, damage=75)`

### 👑 BOSS Jenny dos Bosques (Boss) (`jenny_dos_bosques` — Nv. 20)
- **Status:** Tipo `Espectros` | Comportamento `passive` | HP `3100` | ATK `60` | MATK `96` | DEF `34` | MDEF `50` | Speed `92` | Aggro `220px` | Alcance `52px` | CD Ataque `1450ms` | Respawn `300s` | EXP `460`.
- **skill1 — Lamento Paralisante:** Fórmula `a.mat * 1.7 - b.mdf * 0.5` | CD `4500ms` | Alcance `90px` | VFX `anim_Magic2` | Status `stun`.
- **skill2 — Duplicação Espectral:** Fórmula `a.mat * 1.4 - b.mdf * 0.5` | CD `22000ms` | Alcance `120px` | VFX `anim_Mist` | Status `none`.
- **Mecânica / Passiva:** BOSS 3: 35% de paralisar no ataque mágico, duplica-se dividindo HP e fica intangível por 10s abaixo de 30% de vida.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (35%): `applyEffect(effect=stun, durationMs=2000)`
  - Gatilho `onTimer` (a cada 22000ms): `clone(splitHp=true, durationSec=25)`
  - Gatilho `onHpBelow` (<=30% HP): `shout(text=Não pode tocar o que já morreu!) → invisibility(durationMs=10000)`

### 👑 BOSS Cocatriz (Boss) (`cocatriz` — Nv. 28)
- **Status:** Tipo `Draconídeos` | Comportamento `passive` | HP `4600` | ATK `126` | MATK `52` | DEF `46` | MDEF `38` | Speed `102` | Aggro `220px` | Alcance `52px` | CD Ataque `1450ms` | Respawn `360s` | EXP `680`.
- **skill1 — Investida Perfurante:** Fórmula `a.atk * 2.3 - b.def * 0.25` | CD `6500ms` | Alcance `75px` | VFX `anim_SlashSpecial2` | Status `bleed`.
- **skill2 — Golpe de Asa e Cauda:** Fórmula `a.atk * 1.9 - b.def * 0.45` | CD `10000ms` | Alcance `110px` | VFX `anim_Wind4` | Status `stun`.
- **Mecânica / Passiva:** BOSS 4: Draconídeo ágil com investida perfurante, golpe de asa com knockback e 45% de stun (2s).
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 10000ms): `knockback()`
  - Gatilho `onAttack` (45%): `applyEffect(effect=stun, durationMs=2000)`

### 👑 BOSS Bruxa Sepulcral (Boss) (`bruxasepulcral` — Nv. 37)
- **Status:** Tipo `necrophage` | Comportamento `passive` | HP `6800` | ATK `155` | MATK `118` | DEF `58` | MDEF `54` | Speed `96` | Aggro `230px` | Alcance `52px` | CD Ataque `1400ms` | Respawn `420s` | EXP `1150`.
- **skill1 — Golpe Duplo:** Fórmula `a.atk * 2.1 - b.def * 0.45` | CD `5500ms` | Alcance `64px` | VFX `anim_ClawSpecial2` | Status `bleed`.
- **skill2 — Língua Venenosa:** Fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `10000ms` | Alcance `95px` | VFX `anim_StatePoison` | Status `poison`.
- **Mecânica / Passiva:** BOSS 5: Golpe Duplo, Língua Venenosa (poison 6s + chance stun 2s) e dobra dano se enfrentar >1 oponente e algum já morreu na luta.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 10000ms): `applyEffect(effect=poison, durationMs=6000) → applyEffect(effect=stun, durationMs=2000)`

### 👑 BOSS Aracna Quitinosa (Mini-Boss) (`aracnaquintinosa` — Nv. 44)
- **Status:** Tipo `insectoid` | Comportamento `passive` | HP `6200` | ATK `168` | MATK `74` | DEF `82` | MDEF `58` | Speed `96` | Aggro `220px` | Alcance `54px` | CD Ataque `1450ms` | Respawn `180s` | EXP `1180`.
- **skill1 — Teia Paralisante:** Fórmula `a.atk * 1.3 - b.def * 0.4` | CD `7000ms` | Alcance `210px` | VFX `anim_StateParalys` | Status `stun`.
- **skill2 — Golpe Oportunista:** Fórmula `a.atk * 2.1 - b.def * 0.4` | CD `6000ms` | Alcance `64px` | VFX `anim_HitSpecial1` | Status `poison`.
- **Mecânica / Passiva:** MINI-BOSS: Teia à distância que paralisa, bônus de dano contra alvos com debuff, 40% contra-veneno e avança em alvos paralisados.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `counterPoisonChance: 40%`
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 7000ms): `applyEffect(effect=paralyze, durationMs=2500)`

### 👑 BOSS Aracna Venenosa (Mini-Boss) (`arachna` — Nv. 45)
- **Status:** Tipo `insectoid` | Comportamento `passive` | HP `6500` | ATK `164` | MATK `120` | DEF `74` | MDEF `64` | Speed `96` | Aggro `230px` | Alcance `58px` | CD Ataque `1450ms` | Respawn `180s` | EXP `1260`.
- **skill1 — Jato de Ácido:** Fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `7000ms` | Alcance `220px` | VFX `anim_Water4` | Status `poison`.
- **skill2 — Névoa Tóxica:** Fórmula `a.mat * 1.7 - b.mdf * 0.4` | CD `11000ms` | Alcance `120px` | VFX `anim_StatePoison` | Status `poison`.
- **Mecânica / Passiva:** MINI-BOSS: Jato de Ácido em linha, Névoa Tóxica com veneno longo e teia que puxa inimigos fugindo.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 11000ms): `applyEffect(effect=poison, durationMs=7000) → explode(radius=120, damage=110)`

### 👑 BOSS Ekkimu (Boss) (`ekkimu` — Nv. 45)
- **Status:** Tipo `vampire` | Comportamento `passive` | HP `9400` | ATK `185` | MATK `110` | DEF `72` | MDEF `64` | Speed `112` | Aggro `230px` | Alcance `52px` | CD Ataque `1300ms` | Respawn `480s` | EXP `1680`.
- **skill1 — Garra Sangrenta:** Fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `60px` | VFX `anim_ClawSpecial1` | Status `bleed`.
- **skill2 — Investida Sônica:** Fórmula `a.atk * 2.2 - b.def * 0.4` | CD `9000ms` | Alcance `110px` | VFX `anim_SlashSpecial2` | Status `bleed`.
- **Mecânica / Passiva:** BOSS 6: Bleed, dano bônus por velocidade do alvo e a cada 40s abre barra de 30s exigindo acerto crítico ou cura 100%.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (45%): `applyEffect(effect=bleed, durationMs=5000)`

### 👑 BOSS Harrisi (Boss) (`harrisi` — Nv. 47)
- **Status:** Tipo `insectoid` | Comportamento `passive` | HP `11200` | ATK `196` | MATK `138` | DEF `88` | MDEF `74` | Speed `100` | Aggro `240px` | Alcance `60px` | CD Ataque `1380ms` | Respawn `540s` | EXP `2100`.
- **skill1 — Teia & Jato Ácido:** Fórmula `a.atk * 2.0 - b.def * 0.35` | CD `7500ms` | Alcance `220px` | VFX `anim_StateParalys` | Status `poison`.
- **skill2 — Combustão Venenosa:** Fórmula `a.mat * 2.4 - b.mdf * 0.35` | CD `12000ms` | Alcance `150px` | VFX `anim_Explosion1` | Status `poison`.
- **Mecânica / Passiva:** BOSS 7: Combina todas as habilidades das Aracnas + Combustão Venenosa (<40% HP por 15s causando 3x dano).
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `counterPoisonChance: 40%`
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 8500ms): `applyEffect(effect=paralyze, durationMs=2200) → applyEffect(effect=poison, durationMs=6500)`
  - Gatilho `onHpBelow` (<=40% HP): `shout(text=COMBUSTÃO VENENOSA!) → explode(radius=150, damage=180)`

### 👑 BOSS Liche Ancestral (Boss) (`liche` — Nv. 55)
- **Status:** Tipo `relict` | Comportamento `passive` | HP `15800` | ATK `168` | MATK `248` | DEF `86` | MDEF `112` | Speed `88` | Aggro `250px` | Alcance `72px` | CD Ataque `1450ms` | Respawn `660s` | EXP `3200`.
- **skill1 — Raízes Emergentes:** Fórmula `a.mat * 2.0 - b.mdf * 0.4` | CD `9000ms` | Alcance `180px` | VFX `anim_Earth4` | Status `root`.
- **skill2 — Sombra da Floresta Antiga:** Fórmula `a.mat * 2.3 - b.mdf * 0.35` | CD `22000ms` | Alcance `200px` | VFX `anim_Mist` | Status `none`.
- **Mecânica / Passiva:** BOSS 8: +5% ATK/magia; 100-70% Raízes (40% dobra CD); 69-35% invoca 6 Lobos + TP; <34% intangível real 20s + TP + cura 50% se abater jogador nessa janela.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `magicHitStackAtkPct: +5%/hit`
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 9000ms) (40%): `increase_cooldown(doubleOneSkill=true) → explode(radius=180, damage=170)`
  - Gatilho `onHpBelow` (<=69% HP): `shout(text=A floresta responde ao meu chamado!) → summon(templateId=lobo, count=6, maxActive=6, durationSec=35) → teleport()`
  - Gatilho `onHpBelow` (<=34% HP): `shout(text=Torne-se adubo das raízes antigas!) → intangible(durationMs=20000, healOnKillPct=50) → teleport()`

### 👑 BOSS Demônio — Fiend (Boss) (`fiend` — Nv. 60)
- **Status:** Tipo `relict` | Comportamento `passive` | HP `19500` | ATK `265` | MATK `190` | DEF `112` | MDEF `95` | Speed `96` | Aggro `260px` | Alcance `62px` | CD Ataque `1500ms` | Respawn `780s` | EXP `4100`.
- **skill1 — Hipnose Mágica:** Fórmula `a.mat * 1.5 - b.mdf * 0.4` | CD `9000ms` | Alcance `200px` | VFX `anim_StateChaos` | Status `none`.
- **skill2 — Impacto Brutal:** Fórmula `a.atk * 2.5 - b.def * 0.35` | CD `10000ms` | Alcance `75px` | VFX `anim_Earth5` | Status `stun`.
- **Mecânica / Passiva:** BOSS 9: Imune a debuffs (100%). Ciclo sequencial estrito 1->2->3 (8s): Hipnose (troca forçada + dobra CD) -> Regeneração 5%-20% -> Impacto Brutal (55% stun 20s).

### 👑 BOSS Fetulho (Boss) (`fetulho` — Nv. 66)
- **Status:** Tipo `cursed` | Comportamento `passive` | HP `24000` | ATK `280` | MATK `290` | DEF `120` | MDEF `120` | Speed `94` | Aggro `280px` | Alcance `68px` | CD Ataque `1450ms` | Respawn `900s` | EXP `6500`.
- **skill1 — Maldição do Fetulho:** Fórmula `a.mat * 2.2 - b.mdf * 0.35` | CD `8000ms` | Alcance `160px` | VFX `anim_StateDeath` | Status `none`.
- **skill2 — Invocação Abissal / Dreno Vital:** Fórmula `a.mat * 2.5 - b.mdf * 0.35` | CD `12000ms` | Alcance `200px` | VFX `anim_Absorb` | Status `slow`.
- **Mecânica / Passiva:** BOSS 10 (FINAL): 3 barras de fase (pula direto p/ Fase 3 se mapa limpo). Fase 1: reflete 35% + necro_antiheal; Fase 2: recua 3 grids + confusão/slow + invoca boss 30s (máx 2); Fase 3: dreno 5%–20%.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `phaseBars: 3` · `reflectDamagePercent: 35%`
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 8000ms): `necro_antiheal()`
  - Gatilho `onTimer` (a cada 8000ms): `retreat_grids(grids=3) → applyEffect(effect=confusion_slow, durationMs=5000)`
  - Gatilho `onTimer` (a cada 25000ms): `summon(durationSec=30, maxActive=2)`
  - Gatilho `onTimer` (a cada 7000ms): `lifesteal_rng(minPct=5, maxPct=20)`

### 👑 BOSS Nithral — Guerreiro da Caçada (Boss) (`nithral` — Nv. 72)
- **Status:** Tipo `boss` | Comportamento `passive` | HP `42000` | ATK `320` | MATK `160` | DEF `145` | MDEF `135` | Speed `96` | Aggro `260px` | Alcance `64px` | CD Ataque `1900ms` | Respawn `900s` | EXP `9800`.
- **skill1 — Esmagamento da Caçada:** Fórmula `a.atk * 1.95 - b.def * 0.45` | CD `6500ms` | Alcance `95px` | VFX `anim_SlashSpecial3` | Status `vulnerability` | Knockback `75px`.
- **skill2 — Impacto Abissal:** Fórmula `a.atk * 2.2 - b.def * 0.4` | CD `11000ms` | Alcance `135px` | VFX `anim_Earth5` | Status `knockback`.
- **Mecânica / Passiva:** BOSS NITHRAL (LV 72): Golpes pesados 2M com knockback/vulnerability; aos 70% e 35% HP teleporta ao centro, ativa Campo de Força (-80% dano) e regenera por 10s (quebrável por dano acumulado); abre portais (24s) invocando 2-3 Cães da Caçada Selvagem (máx 3).
- **Regras (`evaluateRules`):**
  - Gatilho `onHpBelow` (<=70% HP): `teleport_center() → force_field(durationMs=10000, damageReductionPct=80, regenPctPerSec=1.8, breakDamage=1800, vfx=anim_30FPS_FA01_09_Barrier) → shout(text=A Geada Branca me restaura! Quebrem minha barreira se puderem!)`
  - Gatilho `onHpBelow` (<=35% HP): `teleport_center() → force_field(durationMs=10000, damageReductionPct=80, regenPctPerSec=2, breakDamage=2200, vfx=anim_30FPS_FA01_09_Barrier) → shout(text=A Caçada Selvagem não cai diante de mortais!)`
  - Gatilho `onTimer` (a cada 24000ms): `shout(text=Portais do Gelo! Venham, cães da Caçada!) → summon(templateId=cerberus_cacada, count=2, maxActive=3, durationSec=65, vfx=anim_Darkness5)`

### ⚔️ COMUM Ovelha (`ovelha` — Nv. 1)
- **Status:** Tipo `beast` | Comportamento `passive` | HP `110` | ATK `0` | MATK `15` | DEF `2` | MDEF `8` | Speed `40` | Aggro `0px` | Alcance `35px` | CD Ataque `3000ms` | Respawn `25s` | EXP `8`.
- **Skills:** Ataque básico corpo-a-corpo (`GameEngine.handleMonsterAttack`).

### ⚔️ COMUM Porco (`porco` — Nv. 1)
- **Status:** Tipo `beast` | Comportamento `passive` | HP `130` | ATK `0` | MATK `15` | DEF `3` | MDEF `8` | Speed `40` | Aggro `0px` | Alcance `35px` | CD Ataque `3000ms` | Respawn `25s` | EXP `8`.
- **Skills:** Ataque básico corpo-a-corpo (`GameEngine.handleMonsterAttack`).

### ⚔️ COMUM Vaca (`vaca` — Nv. 1)
- **Status:** Tipo `beast` | Comportamento `passive` | HP `200` | ATK `0` | MATK `15` | DEF `5` | MDEF `8` | Speed `35` | Aggro `0px` | Alcance `35px` | CD Ataque `3000ms` | Respawn `30s` | EXP `10`.
- **Skills:** Ataque básico corpo-a-corpo (`GameEngine.handleMonsterAttack`).

### ⚔️ COMUM Lobo Selvagem (`lobo` — Nv. 2)
- **Status:** Tipo `beast` | Comportamento `aggressive` | HP `340` | ATK `28` | MATK `8` | DEF `6` | MDEF `6` | Speed `105` | Aggro `190px` | Alcance `36px` | CD Ataque `1200ms` | Respawn `32s` | EXP `22`.
- **skill1 — Mordida:** Fórmula `a.atk * 1.5 - b.def * 0.6` | CD `4000ms` | Alcance `44px` | VFX `anim_Claw` | Status `none`.
- **Mecânica / Passiva:** Canhão de vidro: HP baixo, ataque e chance crítica elevados com boa esquiva.

### ⚔️ COMUM Rato (`rato` — Nv. 2)
- **Status:** Tipo `beast` | Comportamento `aggressive` | HP `160` | ATK `14` | MATK `5` | DEF `3` | MDEF `4` | Speed `92` | Aggro `150px` | Alcance `30px` | CD Ataque `1300ms` | Respawn `30s` | EXP `12`.
- **skill1 — Mordida Séptica:** Fórmula `a.atk * 1.2 - b.def * 0.5` | CD `4000ms` | Alcance `35px` | VFX `anim_Hit1` | Status `poison`.
- **Mecânica / Passiva:** Praga frágil de ataque rápido com 20% de chance de aplicar veneno.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (20%): `applyEffect(effect=poison, durationMs=4000)`

### ⚔️ COMUM Urso (`urso` — Nv. 5)
- **Status:** Tipo `beast` | Comportamento `passive` | HP `720` | ATK `38` | MATK `10` | DEF `26` | MDEF `16` | Speed `72` | Aggro `150px` | Alcance `42px` | CD Ataque `1700ms` | Respawn `40s` | EXP `48`.
- **skill1 — Golpe Físico Pesado:** Fórmula `a.atk * 1.7 - b.def * 0.5` | CD `5000ms` | Alcance `50px` | VFX `anim_30FPS_FA01_03_Punch` | Status `none`.
- **Mecânica / Passiva:** Fera territorial robusta de HP e defesa elevados. Fica parado no spawn até ser provocado.

### ⚔️ COMUM Afogador (`afogador` — Nv. 6)
- **Status:** Tipo `necrophage` | Comportamento `aggressive` | HP `360` | ATK `36` | MATK `16` | DEF `14` | MDEF `12` | Speed `88` | Aggro `180px` | Alcance `38px` | CD Ataque `1400ms` | Respawn `38s` | EXP `62`.
- **skill1 — Garras de Lodo:** Fórmula `a.atk * 1.5 - b.def * 0.6` | CD `4500ms` | Alcance `45px` | VFX `anim_Claw` | Status `bleed`.
- **Mecânica / Passiva:** Necrófago aquático que aplica sangramento e causa o dobro de dano em terreno de água.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (30%): `applyEffect(effect=bleed, durationMs=4000)`

### ⚔️ COMUM Aparição (`aparicao` — Nv. 9)
- **Status:** Tipo `specter` | Comportamento `passive` | HP `520` | ATK `34` | MATK `52` | DEF `38` | MDEF `26` | Speed `86` | Aggro `180px` | Alcance `44px` | CD Ataque `1500ms` | Respawn `45s` | EXP `95`.
- **skill1 — Toque Maldito:** Fórmula `a.mat * 1.6 - b.mdf * 0.5` | CD `5500ms` | Alcance `60px` | VFX `anim_Darkness2` | Status `none`.
- **Mecânica / Passiva:** Espectro de defesa alta: 40% de bloquear dano físico/arma e aumenta em +3s a recarga das skills do alvo.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 5500ms): `increase_cooldown(seconds=3)`

### ⚔️ COMUM Barghest (`barghest` — Nv. 15)
- **Status:** Tipo `Espectros` | Comportamento `passive` | HP `760` | ATK `48` | MATK `68` | DEF `24` | MDEF `36` | Speed `108` | Aggro `200px` | Alcance `42px` | CD Ataque `1300ms` | Respawn `48s` | EXP `150`.
- **skill1 — Chama Espectral:** Fórmula `a.mat * 1.6 - b.mdf * 0.5` | CD `5000ms` | Alcance `65px` | VFX `anim_Darkness3` | Status `slow`.
- **Mecânica / Passiva:** Cão espectral ágil: -20% dano mágico recebido, aplica slow + reduz regeneração por 5s e chama outro Barghest ao morrer.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 5000ms): `applyEffect(effect=slow, durationMs=5000)`

### ⚔️ COMUM Harpia (`harpia` — Nv. 17)
- **Status:** Tipo `Híbridos` | Comportamento `passive` | HP `680` | ATK `78` | MATK `22` | DEF `20` | MDEF `20` | Speed `112` | Aggro `210px` | Alcance `44px` | CD Ataque `1250ms` | Respawn `50s` | EXP `175`.
- **skill1 — Rasante Inevitável:** Fórmula `a.atk * 1.65 - b.def * 0.5` | CD `4500ms` | Alcance `60px` | VFX `anim_ClawPhoton` | Status `bleed`.
- **Mecânica / Passiva:** Híbrido alado de HP baixo, altíssima velocidade/esquiva e golpe físico inevitável (ignora esquiva) com sangramento.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (40%): `applyEffect(effect=bleed, durationMs=4000)`

### ⚔️ COMUM Carniçal (`carnical` — Nv. 20)
- **Status:** Tipo `Necrófagos` | Comportamento `passive` | HP `1250` | ATK `82` | MATK `24` | DEF `32` | MDEF `24` | Speed `92` | Aggro `190px` | Alcance `40px` | CD Ataque `1350ms` | Respawn `52s` | EXP `210`.
- **skill1 — Garras Vorazes:** Fórmula `a.atk * 1.6 - b.def * 0.55` | CD `4500ms` | Alcance `48px` | VFX `anim_Claw` | Status `bleed`.
- **Mecânica / Passiva:** Necrófago feroz que aplica sangramento e regenera 25% do dano causado.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `lifestealPercent: 25%`
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (35%): `applyEffect(effect=bleed, durationMs=4000)`

### ⚔️ COMUM Barroso (Mucknixer) (`barroso` — Nv. 25)
- **Status:** Tipo `necrophage` | Comportamento `aggressive` | HP `1180` | ATK `102` | MATK `25` | DEF `26` | MDEF `22` | Speed `110` | Aggro `210px` | Alcance `40px` | CD Ataque `1250ms` | Respawn `55s` | EXP `310`.
- **skill1 — Corte Lamacento:** Fórmula `a.atk * 1.55 - b.def * 0.5` | CD `4000ms` | Alcance `46px` | VFX `anim_Hit2` | Status `bleed`.
- **Mecânica / Passiva:** Rápido e agressivo; causa sangramento e +30% de dano contra alvos sangrando.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (45%): `applyEffect(effect=bleed, durationMs=4500)`

### ⚔️ COMUM Carniçal Atroz (`carnical_atroz` — Nv. 30)
- **Status:** Tipo `necrophage` | Comportamento `passive` | HP `2100` | ATK `112` | MATK `30` | DEF `64` | MDEF `36` | Speed `92` | Aggro `190px` | Alcance `42px` | CD Ataque `1400ms` | Respawn `60s` | EXP `390`.
- **skill1 — Garra Atroz:** Fórmula `a.atk * 1.6 - b.def * 0.5` | CD `4500ms` | Alcance `50px` | VFX `anim_ClawSpecial1` | Status `bleed`.
- **Mecânica / Passiva:** Defesa alta, aplica sangramento e reflete 30% do dano físico recebido.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `reflectDamagePercent: 30%`
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (40%): `applyEffect(effect=bleed, durationMs=4500)`

### ⚔️ COMUM Gárgula (`gargula` — Nv. 33)
- **Status:** Tipo `construct` | Comportamento `passive` | HP `2950` | ATK `88` | MATK `54` | DEF `96` | MDEF `78` | Speed `58` | Aggro `180px` | Alcance `46px` | CD Ataque `1800ms` | Respawn `65s` | EXP `490`.
- **skill1 — Esmagar Armadura:** Fórmula `a.atk * 1.5 + b.def * 0.8` | CD `5500ms` | Alcance `60px` | VFX `anim_Earth2` | Status `none`.
- **Mecânica / Passiva:** DEF e resistências muito altas; dano escala com a DEF do alvo e cura 100% se não for abatida em 160s.

### ⚔️ COMUM Nekker (`nekker` — Nv. 38)
- **Status:** Tipo `ogroid` | Comportamento `aggressive` | HP `2150` | ATK `140` | MATK `30` | DEF `50` | MDEF `36` | Speed `108` | Aggro `220px` | Alcance `40px` | CD Ataque `1250ms` | Respawn `62s` | EXP `560`.
- **skill1 — Emboscada de Bando:** Fórmula `a.atk * 1.6 - b.def * 0.5` | CD `4000ms` | Alcance `48px` | VFX `anim_Claw` | Status `none`.
- **Mecânica / Passiva:** +40% dano em alvos com HP cheio, 30% de bloqueio físico e chama outro Nekker próximo ao entrar em combate.

### ⚔️ COMUM Cão da Caçada Selvagem (`cerberus_cacada` — Nv. 40)
- **Status:** Tipo `elementa` | Comportamento `passive` | HP `3400` | ATK `165` | MATK `95` | DEF `68` | MDEF `64` | Speed `106` | Aggro `210px` | Alcance `42px` | CD Ataque `1350ms` | Respawn `75s` | EXP `780`.
- **skill1 — Garra Gélida:** Fórmula `a.atk * 1.45 - b.def * 0.6` | CD `4500ms` | Alcance `55px` | VFX `anim_Claw` | Status `nenhum`.
- **skill2 — Sopro Gélido da Caçada:** Fórmula `a.atk * 1.6 - b.mdef * 0.5` | CD `9500ms` | Alcance `130px` | VFX `anim_Ice3` | Status `freeze`.
- **Mecânica / Passiva:** Cão da Caçada Selvagem: 35% de chance ao sofrer ataque de contra-atacar com rajada gélida aplicando Congelamento (freeze).
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `counterFreezeChance: 35%`
- **Regras (`evaluateRules`):**
  - Gatilho `onHit` (35%): `apply_status(status=freeze, durationMs=2200) → shout(text=*Uivo gélido da Caçada!*)`

### ⚔️ COMUM Golem (`golem` — Nv. 40)
- **Status:** Tipo `construct` | Comportamento `passive` | HP `4200` | ATK `92` | MATK `145` | DEF `110` | MDEF `72` | Speed `52` | Aggro `170px` | Alcance `48px` | CD Ataque `1950ms` | Respawn `75s` | EXP `690`.
- **skill1 — Abalo Rúnico:** Fórmula `a.mat * 1.8 - b.mdf * 0.45` | CD `6000ms` | Alcance `85px` | VFX `anim_Earth3` | Status `stun`.
- **Mecânica / Passiva:** DEF altíssima, velocidade baixa, ataque mágico com stun e recebe metade (50%) de todo dano não-crítico.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 6000ms): `applyEffect(effect=stun, durationMs=2000)`

### ⚔️ COMUM Pantera Negra (`pantera` — Nv. 40)
- **Status:** Tipo `beast` | Comportamento `passive` | HP `2250` | ATK `162` | MATK `30` | DEF `48` | MDEF `40` | Speed `118` | Aggro `210px` | Alcance `42px` | CD Ataque `1100ms` | Respawn `68s` | EXP `640`.
- **skill1 — Salto Felino:** Fórmula `a.atk * 1.65 - b.def * 0.5` | CD `3500ms` | Alcance `52px` | VFX `anim_Claw` | Status `bleed`.
- **Mecânica / Passiva:** Predador furtivo ultrarrápido com 50% de chance de esquivar de golpes físicos.

### ⚔️ COMUM Súcubo (`sucubo` — Nv. 47)
- **Status:** Tipo `relict` | Comportamento `passive` | HP `3650` | ATK `164` | MATK `168` | DEF `60` | MDEF `82` | Speed `118` | Aggro `220px` | Alcance `52px` | CD Ataque `1250ms` | Respawn `78s` | EXP `940`.
- **skill1 — Toque Sonífero:** Fórmula `a.atk * 1.7 - b.def * 0.45` | CD `6000ms` | Alcance `58px` | VFX `anim_StateSleep` | Status `none`.
- **skill2 — Encanto Mágico:** Fórmula `a.mat * 1.6 - b.mdf * 0.4` | CD `14000ms` | Alcance `160px` | VFX `anim_StateChaos` | Status `none`.
- **Mecânica / Passiva:** Imune a críticos e debuffs (100%); 30% chance de sleep (4s) e encanta alvo por 10s para atacar aliados se >1 oponente.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (30%): `applyEffect(effect=sleep, durationMs=4000)`
  - Gatilho `onTimer` (a cada 14000ms): `charm_ally_attack(durationMs=10000)`

### ⚔️ COMUM Endriúga (`endriuga` — Nv. 48)
- **Status:** Tipo `insectoid` | Comportamento `passive` | HP `3450` | ATK `175` | MATK `48` | DEF `76` | MDEF `54` | Speed `98` | Aggro `200px` | Alcance `44px` | CD Ataque `1350ms` | Respawn `72s` | EXP `960`.
- **skill1 — Ferrão Venenoso:** Fórmula `a.atk * 1.65 - b.def * 0.5` | CD `4500ms` | Alcance `52px` | VFX `anim_StatePoison` | Status `poison`.
- **Mecânica / Passiva:** Insectoide de carapaça dura com 55% de chance de aplicar veneno nos ataques.
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (55%): `applyEffect(effect=poison, durationMs=5000)`

### ⚔️ COMUM Bruxa Aquática (`bruxaquatica` — Nv. 51)
- **Status:** Tipo `necrophage` | Comportamento `aggressive` | HP `4100` | ATK `178` | MATK `160` | DEF `68` | MDEF `78` | Speed `96` | Aggro `320px` | Alcance `52px` | CD Ataque `1350ms` | Respawn `82s` | EXP `1120`.
- **skill1 — Bola de Lama:** Fórmula `a.mat * 1.8 - b.mdf * 0.4` | CD `7500ms` | Alcance `260px` | VFX `anim_Earth1` | Status `none`.
- **Mecânica / Passiva:** Imune a debuffs (100%), aggro longo (320px) e arremessa Bola de Lama causando cegueira (50% MISS por 20s).
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 7500ms): `applyEffect(effect=blind, durationMs=20000)`

### ⚔️ COMUM Guerreiro Endriúga (`guerreiroendriuga` — Nv. 51)
- **Status:** Tipo `insectoid` | Comportamento `passive` | HP `4350` | ATK `192` | MATK `52` | DEF `90` | MDEF `62` | Speed `96` | Aggro `210px` | Alcance `48px` | CD Ataque `1350ms` | Respawn `84s` | EXP `1180`.
- **skill1 — Pinça Debilitante:** Fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `56px` | VFX `anim_SlashSpecial1` | Status `poison`.
- **Mecânica / Passiva:** Aplica veneno e reduz dano físico do alvo por 5s; dobra chance crítica quando perto de morrer.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 5000ms): `applyEffect(effect=poison, durationMs=5000)`

### ⚔️ COMUM Necroso (`necroso` — Nv. 56)
- **Status:** Tipo `necrophage` | Comportamento `passive` | HP `4600` | ATK `210` | MATK `110` | DEF `80` | MDEF `68` | Speed `88` | Aggro `210px` | Alcance `48px` | CD Ataque `1450ms` | Respawn `86s` | EXP `1380`.
- **skill1 — Miasma Necrótico:** Fórmula `a.atk * 1.8 - b.def * 0.45` | CD `5000ms` | Alcance `58px` | VFX `anim_StatePoison` | Status `poison`.
- **Mecânica / Passiva:** Aplica bleed, poison e reduz dano do alvo por 5s; explode ao morrer tirando 15% do HP atual do assassino e leva IK + explosão de fogo.
- **Flags Especiais (`Monster.js` / `GameEngine.js`):** `fireInstantKillExplode: true`
- **Regras (`evaluateRules`):**
  - Gatilho `onAttack` (50%): `applyEffect(effect=bleed, durationMs=5000) → applyEffect(effect=poison, durationMs=5000)`

### ⚔️ COMUM Aparição Noturna (`aparicaonoturna` — Nv. 58)
- **Status:** Tipo `specter` | Comportamento `passive` | HP `5100` | ATK `165` | MATK `235` | DEF `84` | MDEF `110` | Speed `104` | Aggro `230px` | Alcance `64px` | CD Ataque `1350ms` | Respawn `90s` | EXP `1560`.
- **skill1 — Distorção Noturna:** Fórmula `a.mat * 1.9 - b.mdf * 0.4` | CD `5500ms` | Alcance `110px` | VFX `anim_Darkness4` | Status `none`.
- **skill2 — Miragem Lunar:** Fórmula `a.mat * 1.6 - b.mdf * 0.4` | CD `16000ms` | Alcance `120px` | VFX `anim_Mist` | Status `none`.
- **Mecânica / Passiva:** 30% bloqueio físico; aumenta cooldown das skills atingidas e cria clone onde atacar o errado cura a Aparição Noturna.
- **Regras (`evaluateRules`):**
  - Gatilho `onTimer` (a cada 5500ms): `increase_cooldown(seconds=3)`
  - Gatilho `onTimer` (a cada 16000ms): `clone(wrongCloneHeals=true, durationSec=22)`
