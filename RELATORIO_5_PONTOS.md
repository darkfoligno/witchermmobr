# Relatório Diagnóstico de 5 Pontos

## 1. Bug do Sprite ao Morrer ("Do Avesso" / Posição Fixa Invertida)
### Ocorrências com escala negativa / flipY / angle != 0:
```
GS:1140: this.tweens.add({ targets: ring, scaleX: 1.16, scaleY: 1.16, alpha: { from: 0.85, to: 0.4 }, duration: 700, yoyo: true, repeat: -1 });
GS:5507: animSprite.setRotation(rad);
GS:5509: animSprite.setAngle(Number(animMeta.rotation));
GS:6040: .setAngle(isVert ? (aimDeg + 90) : aimDeg);
GS:6044: .setAngle(aimDeg);
```
### Todas ocorrências em sprites de jogadores:
```
GS:175: if (this.localPlayerSprite && !this.isDead) this.localPlayerSprite.clearTint();
GS:402: "player_died", "player_respawned", "player_respawned_world", "player_protection_ended",
GS:476: onSock("player_died", (data) => {
GS:481: this.isDead = true;
GS:489: window.dispatchEvent(new CustomEvent("local_player_died", { detail: data }));
GS:520: this.isDead = false;
GS:526: this.localPlayer.isDead = false;
GS:634: npc.sprite.setScale(data.scale);
GS:1070: sprite.setAngle?.(0);
GS:1071: sprite.setRotation?.(0);
GS:1073: sprite.setFlipY?.(false);
GS:1177: sprite.setScale(scale);
GS:1199: sp.setScale(this.getNormalizedHumanScale(npc.data?.sprite || sKey, sKey));
GS:1562: sprite.setScale(scale);
GS:2535: const spr = this.add.sprite(nx, ny, npcTexReady ? spriteKey : "__placeholder_sprite", 0).setOrigin(0.5, 0.96).setScale(npcScale).setDepth(depth).setAlpha(1).setVisible(true);
GS:2620: spr.setScale(this.getNormalizedHumanScale(spriteKey));
GS:3823: if (!this.localPlayerSprite || this.isDead || this._isJumpingUnstuck) return;
GS:3888: if (this.isDead) return;
GS:4224: mSprite.hpBar.fillTriangle(mSprite.x - 5, barY - 1, mSprite.x + 5, barY - 1, mSprite.x, barY - 6);
GS:4535: this.handleMonsterDeath(m.instanceId, mSprite);
GS:4874: spriteObj = this.add.rectangle(0, 0, 28, 24, 0x8b5a2b).setStrokeStyle(2, 0xf6e05e);
GS:4990: handleMonsterDeath(monsterId, mSprite = null) {
GS:5024: const origScaleY = mSprite.scaleY;
GS:5036: mSprite.setScale(mSprite.scaleX, origScaleY);
GS:5067: this.targetSelectionSprite.fillTriangle(cx - 3, cy - distY - 5, cx + 3, cy - distY - 5, cx, cy - distY);
GS:5068: this.targetSelectionSprite.fillTriangle(cx - 3, cy + distY + 5, cx + 3, cy + distY + 5, cx, cy + distY);
GS:5069: this.targetSelectionSprite.fillTriangle(cx - distX - 5, cy - 3, cx - distX - 5, cy + 3, cx - distX, cy);
GS:5070: this.targetSelectionSprite.fillTriangle(cx + distX + 5, cy - 3, cx + distX + 5, cy + 3, cx + distX, cy);
GS:5143: if (!this.socket || this.isDead) return;
GS:5252: aimAngle = Math.atan2(aimY - this.localPlayerSprite.y, aimX - this.localPlayerSprite.x);
GS:5377: onComplete: () => { this.localPlayerSprite.angle = 0; }
GS:5391: this.localPlayerSprite.setScale(baseScale);
GS:5507: animSprite.setRotation(rad);
GS:5509: animSprite.setAngle(Number(animMeta.rotation));
GS:5528: animSprite.setScale(targetScale);
GS:5539: allySprite.setOrigin(0.5, 0.5).setDepth(allyDepth).setScale(targetScale * 0.85).setAlpha(0.8);
GS:5629: this.handleMonsterDeath(ev.targetId, mSprite);
GS:5662: if (tgt?.active && !this.isDead) tgt.clearTint?.();
GS:5677: if (tgt?.active && !this.isDead) tgt.clearTint?.();
GS:5697: targetSprite.setScale(scale);
GS:5748: const angle = Phaser.Math.Angle.Between(mSprite.x, mSprite.y, targetSprite.x, targetSprite.y);
GS:5751: x: mSprite.x + Math.cos(angle) * 14,
GS:5752: y: mSprite.y + Math.sin(angle) * 14,
GS:5777: const hitAnim = this.add.sprite(evt.x, evt.y - 24, "anim_hit").setOrigin(0.5, 0.5).setDepth((100 + Math.floor(evt.y)) + 5).setScale(0.65);
GS:5874: this.localPlayerSprite.angle = 0;
```

## 2. Habilidades de Slot 1 (Single-Target)
- **Total de skills Slot 1:** 23
- **Anomalias (`target_mode != 'single'`, `radius > 0` ou `max_targets > 1`):** 23
| ID | Herói | Nome | target_mode | effect_type | radius | max_targets | range |
|---|---|---|---|---|---:|---:|---:|
| `cerys_1` | cerys | Talho de Kaer Trolde | `nearest` | `damage` | 0 | 1 | 65 |
| `ciri_1` | ciri | Golpe da Andorinha | `nearest` | `damage` | 0 | 1 | 65 |
| `dandelion_1` | dandelion | Acorde Desafinado | `nearest` | `damage` | 0 | 1 | 200 |
| `dettlaff_1` | dettlaff | Garras Carmesim | `nearest` | `bleed` | 0 | 1 | 65 |
| `dijkstra_1` | dijkstra | Golpe de Bengala | `nearest` | `slow` | 0 | 1 | 65 |
| `eskel_1` | eskel | Corte do Lobo | `nearest` | `damage` | 0 | 1 | 65 |
| `filippa_1` | filippa | Centelha de Megascópio | `nearest` | `damage` | 0 | 1 | 240 |
| `fringilla_1` | fringilla | Dardo Ilusório | `nearest` | `damage` | 0 | 1 | 240 |
| `geralt_1` | geralt | Corte do Lobo Branco | `nearest` | `damage` | 0 | 1 | 65 |
| `hjalmar_1` | hjalmar | Talho de Undvik | `nearest` | `damage` | 0 | 1 | 65 |
| `keira_1` | keira | Centelha de Velen | `nearest` | `damage` | 0 | 1 | 240 |
| `lambert_1` | lambert | Disparo de Besta | `nearest` | `bleed` | 0 | 1 | 200 |
| `letho_1` | letho | Corte da Víbora | `nearest` | `poison` | 0 | 1 | 65 |
| `morkvarg_1` | morkvarg | Garra de Hindarsfjall | `nearest` | `bleed` | 0 | 1 | 65 |
| `olgierd_1` | olgierd | Corte de Sabre Redaniano | `nearest` | `damage` | 0 | 1 | 65 |
| `priscilla_1` | priscilla | Nota Cristalina | `nearest` | `damage` | 0 | 1 | 220 |
| `regis_1` | regis | Frasco Corrosivo | `nearest` | `magic_shred` | 0 | 1 | 200 |
| `shani_1` | shani | Corte de Bisturi | `nearest` | `bleed` | 0 | 1 | 65 |
| `syanna_1` | syanna | Punhal de Beauclair | `nearest` | `bleed` | 0 | 1 | 65 |
| `triss_1` | triss | Centelha Ígnea | `nearest` | `damage` | 0 | 1 | 240 |
| `vlodimir_1` | vlodimir | Estocada Espectral | `nearest` | `damage` | 0 | 1 | 65 |
| `yennefer_1` | yennefer | Raio de Obsidiana | `nearest` | `damage` | 0 | 1 | 240 |
| `zoltan_1` | zoltan | Machadada de Mahakam | `nearest` | `damage` | 0 | 1 | 65 |

## 3. Lista Completa de Curas, Buffs, Barreiras e AoE de Aliados
### 3.1 Skills de Heróis (46)
| ID | Dono | Slot | Nome | effect_type | target_mode | Alcance | Raio | Duração (ms) | max_targets |
|---|---|---:|---|---|---|---:|---:|---:|---:|
| `cerys_2` | cerys | 2 | Pancada de Escudo | `slow` | `nearest` | 65 | 0 | 2500 | 1 |
| `cerys_4` | cerys | 4 | Parede de Escudos | `shield` | `aoe_self` | 0 | 140 | 5000 | 4 |
| `cerys_6` | cerys | 6 | Postura da Rainha | `reflect` | `self` | 0 | 0 | 4000 | 1 |
| `ciri_6` | ciri | 6 | Foco de Kaer Morhen | `buff_crit_cd` | `self` | 0 | 0 | 6000 | 1 |
| `dandelion_2` | dandelion | 2 | Trova do Lobo Branco | `buff_atk_speed` | `aoe_self` | 0 | 150 | 6000 | 4 |
| `dandelion_6` | dandelion | 6 | Canção da Taverna | `heal_over_time` | `aoe_self` | 0 | 150 | 6000 | 4 |
| `dandelion_7` | dandelion | 7 | Punhal na Manga | `crit_if_debuffed` | `nearest` | 65 | 0 | 0 | 1 |
| `dandelion_8` | dandelion | 8 | Balada Imortal | `heal_and_aoe_damage` | `aoe_self` | 0 | 180 | 0 | 5 |
| `dijkstra_6` | dijkstra | 6 | Fumaça de Fuga | `retreat_cleanse` | `self` | 0 | 0 | 3500 | 1 |
| `eskel_4` | eskel | 4 | Sinal Quen: Égide | `shield` | `self` | 0 | 0 | 5000 | 1 |
| `eskel_6` | eskel | 6 | Decocção de Troll | `heal_over_time` | `self` | 0 | 0 | 8000 | 1 |
| `eskel_7` | eskel | 7 | Aparar de Mestre | `parry` | `self` | 0 | 0 | 2000 | 1 |
| `filippa_6` | filippa | 6 | Proteção de Rubi | `shield` | `self` | 0 | 0 | 4500 | 1 |
| `fringilla_6` | fringilla | 6 | Amuleto de Fringilla | `cleanse_and_shield` | `aoe_self` | 0 | 140 | 4000 | 4 |
| `geralt_4` | geralt | 4 | Sinal Quen: Escudo Explosivo | `shield` | `self` | 0 | 0 | 4500 | 1 |
| `geralt_6` | geralt | 6 | Andorinha e Trovoada | `heal_and_atk_buff` | `self` | 0 | 0 | 5000 | 1 |
| `hjalmar_5` | hjalmar | 5 | Ciclone de Aço | `spin_cc_immune` | `aoe_self` | 0 | 105 | 2000 | 4 |
| `hjalmar_6` | hjalmar | 6 | Sangue de Skellige | `lifesteal_buff` | `self` | 0 | 0 | 5000 | 1 |
| `keira_4` | keira | 4 | Esfera de Proteção | `cleanse_and_shield` | `aoe_self` | 0 | 150 | 5000 | 4 |
| `keira_6` | keira | 6 | Elixir Alquímico | `heal` | `aoe_self` | 0 | 140 | 4000 | 4 |
| `lambert_4` | lambert | 4 | Sinal Quen: Guarda Cínica | `shield` | `self` | 0 | 0 | 4000 | 1 |
| `lambert_6` | lambert | 6 | Óleo de Enforcado | `poison_and_antiheal` | `nearest` | 65 | 0 | 5000 | 1 |
| `letho_4` | letho | 4 | Sinal Quen: Couraça de Obsidiana | `shield_cc_immune` | `self` | 0 | 0 | 4500 | 1 |
| `letho_6` | letho | 6 | Elixir da Víbora | `cleanse_and_heal` | `self` | 0 | 0 | 5000 | 1 |
| `morkvarg_6` | morkvarg | 6 | Faro de Sangue | `speed_buff` | `self` | 0 | 0 | 4500 | 1 |
| `morkvarg_8` | morkvarg | 8 | Maldição Imortal | `undying` | `aoe_self` | 0 | 120 | 5000 | 5 |
| `olgierd_6` | olgierd | 6 | Aparar Imortal | `parry` | `self` | 0 | 0 | 1800 | 1 |
| `priscilla_2` | priscilla | 2 | A Tempestade do Lobo | `heal_over_time` | `aoe_self` | 0 | 150 | 5000 | 4 |
| `priscilla_4` | priscilla | 4 | Valsa do Palco | `dash_shield` | `line` | 140 | 0 | 3500 | 3 |
| `priscilla_5` | priscilla | 5 | Eco Melancólico | `heal_and_aoe_damage` | `area_target` | 200 | 110 | 0 | 4 |
| `priscilla_6` | priscilla | 6 | Harmonia de Novigrad | `speed_buff` | `aoe_self` | 0 | 150 | 5000 | 4 |
| `priscilla_8` | priscilla | 8 | Serenata Eterna | `cleanse_heal_aoe` | `aoe_self` | 0 | 180 | 6000 | 5 |
| `regis_6` | regis | 6 | Destilado de Mandrágora | `cleanse_and_heal` | `nearest` | 200 | 0 | 5000 | 1 |
| `shani_2` | shani | 2 | Curativo de Campo | `cleanse_and_heal` | `nearest` | 200 | 0 | 0 | 1 |
| `shani_4` | shani | 4 | Recuo de Triagem | `retreat_cleanse` | `line` | 140 | 0 | 2500 | 3 |
| `shani_5` | shani | 5 | Toxina de Oxenfurt | `poison_and_antiheal` | `area_target` | 200 | 110 | 4000 | 4 |
| `shani_6` | shani | 6 | Tenda de Socorros | `heal_over_time` | `aoe_self` | 0 | 150 | 5000 | 4 |
| `shani_7` | shani | 7 | Adrenalina Cirúrgica | `buff_atk_speed` | `nearest` | 200 | 0 | 5000 | 1 |
| `shani_8` | shani | 8 | Milagre de Brenna | `mass_heal_immunity` | `aoe_self` | 0 | 180 | 4000 | 5 |
| `syanna_6` | syanna | 6 | Fita Encantada | `cleanse_and_shield` | `self` | 0 | 0 | 3500 | 1 |
| `triss_4` | triss | 4 | Escudo de Brasas | `shield` | `self` | 0 | 0 | 4500 | 1 |
| `triss_6` | triss | 6 | Cauterização Arcana | `cleanse_and_heal` | `nearest` | 200 | 0 | 4500 | 1 |
| `vlodimir_6` | vlodimir | 6 | Brinde do Finado | `buff_atk_speed` | `aoe_self` | 0 | 140 | 5000 | 4 |
| `yennefer_6` | yennefer | 6 | Cúpula Arcana | `shield` | `aoe_self` | 0 | 140 | 4500 | 4 |
| `zoltan_2` | zoltan | 2 | Quebra-Escudos | `armor_shred` | `nearest` | 65 | 0 | 4500 | 1 |
| `zoltan_6` | zoltan | 6 | Aguardente de Mahakam | `heal_and_cc_immune` | `self` | 0 | 0 | 2500 | 1 |

### 3.2 NPCs (8)
- `vesemir` (Vesemir, `quest_giver`): behavior=`static`
- `vernonroche` (Vernon Roche, `quest_giver`): behavior=`static`
- `tomira` (Tomira, `shop`): behavior=`static`
- `arminho` (Arminho, `dialogue`): behavior=`static`
- `trololo` (Trololo, `dialogue`): behavior=`static`
- `damadolago` (Dama do Lago, `dialogue`): behavior=`static`
- `sarah` (Sarah, `dialogue`): behavior=`static`
- `johnny` (Johnny, `dialogue`): behavior=`static`

### 3.3 Monstros (15)
- `barghest` (Barghest Nv.15): skills/behaviors com cura/buff/escudo
- `carnical` (Carniçal Nv.20): skills/behaviors com cura/buff/escudo
- `jenny_dos_bosques` (Jenny dos Bosques (Boss) Nv.20): skills/behaviors com cura/buff/escudo
- `carnical_atroz` (Carniçal Atroz Nv.30): skills/behaviors com cura/buff/escudo
- `gargula` (Gárgula Nv.33): skills/behaviors com cura/buff/escudo
- `aracnaquintinosa` (Aracna Quitinosa (Mini-Boss) Nv.44): skills/behaviors com cura/buff/escudo
- `ekkimu` (Ekkimu (Boss) Nv.45): skills/behaviors com cura/buff/escudo
- `harrisi` (Harrisi (Boss) Nv.47): skills/behaviors com cura/buff/escudo
- `sucubo` (Súcubo Nv.47): skills/behaviors com cura/buff/escudo
- `bruxaquatica` (Bruxa Aquática Nv.51): skills/behaviors com cura/buff/escudo
- `liche` (Liche  (Boss) Nv.55): skills/behaviors com cura/buff/escudo
- `aparicaonoturna` (Aparição Noturna Nv.58): skills/behaviors com cura/buff/escudo
- `fiend` (Demônio — Fiend (Boss) Nv.60): skills/behaviors com cura/buff/escudo
- `fetulho` (Fetulho (Boss) Nv.66): skills/behaviors com cura/buff/escudo
- `nithral` (Nithral — Guerreiro da Caçada (Boss) Nv.72): skills/behaviors com cura/buff/escudo

## 4. Sistema de Debuffs / Estados (HUD + Chat)
```json
{
  "playerApplyCC": true,
  "playerApplyDot": false,
  "playerToSelfStatsHasBuffsOrDebuffs": {
    "hasBuffs": false,
    "hasDebuffs": false,
    "hasStatusEffects": false
  },
  "htmlDebuffContainers": [
    "id=\"region-intel-status\""
  ],
  "uiHandlesDebuffApplied": false,
  "uiHandlesSystemEvent": true,
  "uiSelfStatsBuffRender": [
    "Buffs",
    "Debuff",
    "buffs",
    "buffs",
    "buffs",
    "buffs",
    "buffs",
    "buffs",
    "buffs",
    "Debuff",
    "Debuff",
    "Debuff",
    "Debuff",
    "Debuff",
    "buffs"
  ],
  "geEmitsDebuffChat": false
}
```

## 5. Simulação 1 Herói vs 2 Monstros Comuns (Mesmo Nível)
| Herói | Vitórias (de 6) | HP Restante Médio | Detalhes por Nível |
|---|---:|---:|---|
| `geralt` | 3/6 | 25% | Nv2:84%, Nv9:MORREU, Nv15:MORREU, Nv25:4%, Nv40:MORREU, Nv51:62% |
| `triss` | 2/6 | 22% | Nv2:81%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:51% |
| `ciri` | 4/6 | 59% | Nv2:76%, Nv9:MORREU, Nv15:100%, Nv25:86%, Nv40:MORREU, Nv51:91% |
| `yennefer` | 2/6 | 21% | Nv2:79%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:48% |
| `keira` | 2/6 | 17% | Nv2:85%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:17% |
| `dandelion` | 2/6 | 13% | Nv2:65%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:11% |
| `lambert` | 2/6 | 23% | Nv2:91%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:44% |
| `eskel` | 2/6 | 44% | Nv2:98%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:96% |
| `zoltan` | 4/6 | 29% | Nv2:79%, Nv9:MORREU, Nv15:6%, Nv25:19%, Nv40:MORREU, Nv51:68% |
| `cerys` | 4/6 | 42% | Nv2:87%, Nv9:MORREU, Nv15:30%, Nv25:56%, Nv40:MORREU, Nv51:78% |
| `filippa` | 2/6 | 25% | Nv2:87%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:61% |
| `priscilla` | 2/6 | 23% | Nv2:59%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:76% |
| `shani` | 3/6 | 36% | Nv2:91%, Nv9:52%, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:74% |
| `syanna` | 2/6 | 26% | Nv2:87%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:69% |
| `fringilla` | 2/6 | 21% | Nv2:77%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:51% |
| `olgierd` | 5/6 | 60% | Nv2:93%, Nv9:36%, Nv15:52%, Nv25:63%, Nv40:MORREU, Nv51:94% |
| `dijkstra` | 1/6 | 10% | Nv2:62%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:MORREU |
| `dettlaff` | 2/6 | 27% | Nv2:82%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:78% |
| `hjalmar` | 2/6 | 25% | Nv2:66%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:83% |
| `letho` | 2/6 | 26% | Nv2:84%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:70% |
| `morkvarg` | 2/6 | 9% | Nv2:51%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:0% |
| `regis` | 1/6 | 14% | Nv2:82%, Nv9:MORREU, Nv15:MORREU, Nv25:MORREU, Nv40:MORREU, Nv51:MORREU |
| `vlodimir` | 4/6 | 62% | Nv2:90%, Nv9:MORREU, Nv15:100%, Nv25:88%, Nv40:MORREU, Nv51:96% |
