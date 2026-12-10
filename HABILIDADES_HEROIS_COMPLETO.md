# Habilidades Completas dos 23 Heróis (184 Skills)

## Cerys an Craite (`cerys`) — Guerreira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Escudeira** — PRÓ: Parede de escudos em aliados + contra-ataque atordoante | CONTRA: -25% ATK Físico e +20% CD ofensivo.
- **Modo B:** **Modo Estrategista** — PRÓ: Marca alvo para buffar aliados e reduzir CDs | CONTRA: -30% armadura e +15% dano sem aliados.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `cerys_1` | **Talho de Kaer Trolde** | Golpe corpo a corpo de espada. Dano: (a.atk * 1.0) - (b.def * 0.4). | `(a.atk * 1.0) - (b.def * 0.4)` | ATK | 0% | 1000ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `cerys_2` | **Pancada de Escudo** | Impacto com o escudo que aplica 30% de lentidão por 2.5s. | `(a.atk * 1.3 + a.def * 0.5) - (b.def * 0.5)` | ATK+DEF | 9% | 5000ms | 65px | nearest / slow / slow / 3000ms | `anim_60FPS_FA01_03_Punch` |
| 3 | `cerys_3` | **Brado do Clã an Craite** | Aura de 140px que provoca inimigos por 3.0s e reduz a.atk em 15% no PvP. | `(a.atk * 1.1) - (b.def * 0.4)` | ATK | 12.5% | 10000ms | 0px | aoe_self / taunt / taunt / 3000ms | `anim_Howl` |
| 4 | `cerys_4` | **Parede de Escudos** | Aura de 140px que concede escudo absorvedor aos aliados por 5.0s. | `(hp_base * 0.12) + (a.def * 1.8)` | DEF | 16% | 12000ms | 0px | aoe_self / shield / shield / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 5 | `cerys_5` | **Investida de Ard Skellig** | Avança em linha reta até 160px causando dano físico e atordoando por 1.5s. | `(a.atk * 1.8) - (b.def * 0.6)` | ATK | 20% | 14000ms | 160px | line / dash_stun / stun / 1500ms | `anim_60FPS_FA01_02_Thrust` |
| 6 | `cerys_6` | **Postura da Rainha** | Postura defensiva que reflete 25% do dano recebido e concede +20% res. a debuffs por 4.0s. | `0` | ATTACK | 22.5% | 18000ms | 0px | self / reflect / reflect / 5000ms | `anim_60FPS_FA01_09_Barrier` |
| 7 | `cerys_7` | **Quebra-Elmo** | Golpe devastador (x1.35 contra Boss) que reduz a defesa do alvo em 25% por 5.0s. | `(a.atk * 2.4) - (b.def * 0.5)` | ATK | 26% | 20000ms | 65px | nearest / armor_shred / def_down / 5000ms | `anim_SlashSpecial1` |
| 8 | `cerys_8` | **Fúria dos Mares do Norte** | Ultimate em aura de 150px: dano maciço, 50% de lentidão por 3.0s e +25% res. física por 6.0s. | `(a.atk * 3.2 + a.def * 1.2) - (b.def * 0.8)` | ATK+DEF | 37.5% | 40000ms | 0px | aoe_self / slow / slow / 3000ms | `anim_Wind4` |

## Cirilla (Ciri) (`ciri`) — Assassina
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Andorinha** — PRÓ: Passo Espectral (+esquiva, blink corte, -1.5s CD mobilidade) | CONTRA: -25% DEF/MDEF, +20% custo, sem mitigação de escudo.
- **Modo B:** **Modo Sangue Ancestral** — PRÓ: Onda dimensional + Ruptura Arcana e -30% CD mágico no abate | CONTRA: Drena 3% HP por skill e -20% esquiva.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `ciri_1` | **Golpe da Andorinha** | Corte ágil híbrido de espada e energia ancestral. | `(a.atk * 0.85 + a.mat * 0.35) - (b.def * 0.35)` | ATK+MATK | 0% | 800ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `ciri_2` | **Piscar (Blink)** | Teleporta em linha reta até 160px golpeando inimigos no trajeto. | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.4)` | ATK+MATK | 9% | 5000ms | 160px | line / blink | `anim_SlashPhoton` |
| 3 | `ciri_3` | **Corte de Sangue Ancestral** | Corte profundo (+25% dano se mais veloz que o alvo) que aplica sangramento por 4.0s. | `(a.atk * 1.6 + a.mat * 0.6) - (b.def * 0.5)` | ATK+MATK | 12.5% | 8000ms | 65px | nearest / bleed / bleed / 5000ms | `anim_SlashSpecial2` |
| 4 | `ciri_4` | **Passos Espelhados** | Teletransporta para o alvo desferindo 3 golpes espelhados e ganhando reflexos evasivos. | `3 * ((a.atk * 0.65 + a.mat * 0.55) - (b.def * 0.25))` | ATK+MATK | 16% | 14000ms | 200px | area_target / evasion_up / evasion_up / 5000ms | `anim_60FPS_FA01_06_Shimmer` |
| 5 | `ciri_5` | **Ruptura de Lara Dorren** | Explosão de energia ao redor (110px) que causa dano mágico e empurra inimigos. | `(a.mat * 2.1 + a.atk * 0.8) - (b.mdf * 0.6)` | ATK+MATK | 20% | 14000ms | 0px | aoe_self / knockback / knockback / 600ms | `anim_Light3` |
| 6 | `ciri_6` | **Foco de Kaer Morhen** | Concede +15% chance crítica e reduz em 50% o cooldown do Piscar por 6.0s. | `0` | ATTACK | 22.5% | 18000ms | 0px | self / buff_crit_cd / crit_chance_up / 6000ms | `anim_60FPS_FA01_04_Buff` |
| 7 | `ciri_7` | **Grito da Fonte** | Onda sônica de 130px (dano x2 se HP < 40%) que atordoa inimigos por 2.0s. | `(a.mat * 2.2) - (b.mdf * 0.5)` | MATK | 26% | 22000ms | 0px | aoe_self / stun / stun / 2000ms | `anim_Sonic` |
| 8 | `ciri_8` | **Senhora do Tempo e Espaço** | Ultimate: 5 golpes em blink na área (130px) ignorando 30% da res. crítica em PvP. | `5 * ((a.atk * 0.75 + a.mat * 0.75) - (b.def * 0.2))` | ATK+MATK | 37.5% | 40000ms | 200px | area_target / multi_blink_crit / crit_chance_up / 20000ms | `anim_SlashSpecial3` |

## Dandelion (Jaskier) (`dandelion`) — Bardo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Aventureiro** — PRÓ: Cega alvos com debuff, restaura vigor e contra-ataca ao esquivar | CONTRA: -30% cura/escudo aliado e -50% alcance de auras.
- **Modo B:** **Modo Teatral** — PRÓ: Cura em onda, limpa 1 debuff a cada 6s e escudo sonoro | CONTRA: -35% dano pessoal e +20% dano sofrido.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `dandelion_1` | **Acorde Desafinado** | Nota musical ofensiva à distância (200px) causando dano mágico. | `(a.mat * 1.0) - (b.mdf * 0.35)` | MATK | 0% | 1100ms | 200px | single / damage | `anim_song` |
| 2 | `dandelion_2` | **Trova do Lobo Branco** | Aura de 150px que concede +15% vel. de combate e +10% ATK ao grupo por 6.0s. | `0` | ATTACK | 9% | 6000ms | 0px | aoe_self / buff_atk_speed / atk_speed_up / 6000ms | `anim_60FPS_FA01_04_Buff` |
| 3 | `dandelion_3` | **Sátira de Oxenfurt** | Verso mordaz que causa dano mágico e reduz DEF e MDEF do alvo em 20% por 5.0s. | `(a.mat * 1.4) - (b.mdf * 0.4)` | MATK | 12.5% | 9000ms | 200px | nearest / armor_shred / def_down / 5000ms | `anim_60FPS_FA01_05_Debuff` |
| 4 | `dandelion_4` | **Retirada Estratégica** | Recua em linha reta (140px) aplicando 40% de lentidão por 2.5s. | `(a.mat * 1.1) - (b.mdf * 0.4)` | MATK | 16% | 12000ms | 140px | line / retreat_slow / slow / 3000ms | `anim_Wind1` |
| 5 | `dandelion_5` | **Crescendo do Camaleão** | Onda sonora em área (110px) que causa dano mágico e empurra inimigos. | `(a.mat * 2.2) - (b.mdf * 0.6)` | MATK | 20% | 15000ms | 200px | area_target / knockback / knockback / 600ms | `anim_Sonic` |
| 6 | `dandelion_6` | **Canção da Taverna** | Aura de 150px que regenera HP/s e aumenta em +30% a regeneração de energia por 6.0s. | `(a.mat * 0.45) + 25` | MATK | 22.5% | 18000ms | 0px | aoe_self / heal_over_time / mp_regen / 6000ms | `anim_60FPS_FA01_07_Cure` |
| 7 | `dandelion_7` | **Punhal na Manga** | Estocada surpresa corpo a corpo com acerto crítico garantido em alvos com debuff. | `(a.atk * 1.8 + a.mat * 0.8) - (b.def * 0.4)` | ATK+MATK | 26% | 18000ms | 65px | nearest / crit_if_debuffed / crit_chance_up / 20000ms | `anim_60FPS_FA01_02_Thrust` |
| 8 | `dandelion_8` | **Balada Imortal** | Ultimate em aura de 180px: cura aliados (a.mat*2.8 + 150) + limpa 1 debuff e causa dano mágico aos inimigos. | `(a.mat * 3.0) - (b.mdf * 0.7)` | MATK | 37.5% | 45000ms | 0px | aoe_self / heal_and_aoe_damage | `anim_Recovery4` |

## Dettlaff van der Eretein (`dettlaff`) — Vampiro
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Vampiro** — PRÓ: Fica inatingível 0.7s ao esquivar/dash + drena sangue | CONTRA: -25% dano físico e -15% alcance.
- **Modo B:** **Modo Fera de Beauclair** — PRÓ: Hemorragia Letal + ataque duplo e lifesteal (<50% HP) | CONTRA: +25% dano mágico/fogo e sem cura externa.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `dettlaff_1` | **Garras Carmesim** | Golpe de garras que aplica sangramento acumulável até 3x por 3.0s. | `(a.atk * 0.95) - (b.def * 0.35)` | ATK | 0% | 900ms | 65px | single / bleed / bleed / 5000ms | `anim_Claw` |
| 2 | `dettlaff_2` | **Passo de Névoa** | Avança como névoa em linha reta até 160px rasgando inimigos no caminho. | `(a.atk * 1.5) - (b.def * 0.5)` | ATK | 9% | 6000ms | 160px | line / dash | `anim_Mist` |
| 3 | `dettlaff_3` | **Nuvem de Morcegos** | Enxame em área (100px) que causa dano híbrido e cega inimigos por 2.5s. | `(a.atk * 1.1 + a.mat * 1.1) - (b.mdf * 0.5)` | ATK+MATK | 12.5% | 10000ms | 200px | area_target / mark / mark / 3000ms | `anim_Darkness2` |
| 4 | `dettlaff_4` | **Prisão de Sangue** | Prende inimigos em área (90px) causando dano mágico e imobilizando por 2.0s. | `(a.mat * 1.8) - (b.mdf * 0.5)` | MATK | 16% | 12000ms | 200px | area_target / root / root / 3000ms | `anim_Darkness3` |
| 5 | `dettlaff_5` | **Mergulho da Besta** | Investida bestial ao redor (110px) com alto dano físico e empurrão. | `(a.atk * 2.4) - (b.def * 0.6)` | ATK | 20% | 14000ms | 0px | aoe_self / knockback / knockback / 600ms | `anim_ClawSpecial1` |
| 6 | `dettlaff_6` | **Sede do Ancião** | Golpe vampírico corpo a corpo que cura 60% do dano causado. | `(a.atk * 2.2) - (b.def * 0.5)` | ATK | 22.5% | 16000ms | 65px | nearest / drain | `anim_Absorb` |
| 7 | `dettlaff_7` | **Uivo de Beauclair** | Aura de 140px (x1.4 se alvo sangrando) que causa terror por 1.5s. | `(a.mat * 1.8 + a.atk * 0.8) - (b.mdf * 0.5)` | ATK+MATK | 26% | 20000ms | 0px | aoe_self / fear / fear / 3000ms | `anim_Howl` |
| 8 | `dettlaff_8` | **Forma Bestial de Beauclair** | Ultimate ao redor (160px): dano físico massivo com 35% de roubo de vida. | `(a.atk * 3.8) - (b.def * 0.8)` | ATK | 37.5% | 40000ms | 0px | self / transform / transform / 15000ms | `anim_ClawSpecial2` |

## Eskel (`eskel`) — Bruxo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Arcano** — PRÓ: Sinais imbuem espada por 5s e reduzem -1s CD de Sinais | CONTRA: -30% DEF Física e -40% absorção de guarda.
- **Modo B:** **Modo Tank** — PRÓ: 5 cargas de Postura de Ferro = Taunt AoE + Escudo | CONTRA: -15% Vel. Mov., sem crítico básico e +25% CD Sinais.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `eskel_1` | **Corte do Lobo** | Golpe sólido de espada da Escola do Lobo. | `(a.atk * 1.0) - (b.def * 0.4)` | ATK | 0% | 1000ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `eskel_2` | **Sinal Igni: Fagulha** | Jato de fogo em linha reta (140px) que aplica queimadura por 4.0s. | `(a.mat * 1.5 + a.atk * 0.4) - (b.mdf * 0.5)` | ATK+MATK | 9% | 8000ms | 140px | line / burn / burn / 5000ms | `anim_Fire2` |
| 3 | `eskel_3` | **Sinal Aard: Empurrão** | Onda telecinética em linha reta (140px) que empurra inimigos. | `(a.mat * 1.6) - (b.mdf * 0.5)` | MATK | 12.5% | 12000ms | 140px | line / knockback / knockback / 600ms | `anim_Wind2` |
| 4 | `eskel_4` | **Sinal Quen: Égide** | Escudo Quen protetor com +25% de resistência elemental por 5.0s. | `(a.mat * 1.6) + (hp_base * 0.10)` | MATK | 16% | 16000ms | 0px | self / shield / shield / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 5 | `eskel_5` | **Sinal Yrden: Armadilha** | Círculo mágico de 120px que reduz velocidade em 40% e esquiva em 20% por 5.0s. | `(a.mat * 1.8) - (b.mdf * 0.5)` | MATK | 20% | 18000ms | 0px | aoe_self / slow / slow / 5000ms | `anim_Magic2` |
| 6 | `eskel_6` | **Vigor do Grifo** | Respiração controlada da Escola do Lobo que regenera HP e fortalece a guarda. | `(hp_base * 0.03) + (a.mat * 0.3)` | MATK | 22.5% | 24000ms | 0px | self / heal_over_time / regen / 8000ms | `anim_Recovery2` |
| 7 | `eskel_7` | **Aparar de Mestre** | Anula 1 golpe (2.0s), contra-ataca e enfraquece o atacante (-20% ATK por 4.0s). | `(a.atk * 2.2) - (b.def * 0.4)` | ATK | 26% | 22000ms | 0px | self / parry / parry / 5000ms | `anim_SlashSpecial1` |
| 8 | `eskel_8` | **Sinal Axii: Domínio da Batalha** | Ultimate em aura de 150px: provoca monstros por 3.5s (stun 2.0s em PvP) e aumenta DEF. | `(a.mat * 2.5 + a.def * 1.0) - (b.mdf * 0.6)` | MATK+DEF | 37.5% | 45000ms | 0px | aoe_self / taunt / taunt / 3500ms | `anim_StateParalys` |

## Filippa Eilhart (`filippa`) — Feiticeira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Coruja** — PRÓ: Alta velocidade e polimorfia defensiva (1.5s) ao sofrer golpe forte | CONTRA: -30% dano mágico e sem ataque automático da Coruja.
- **Modo B:** **Modo Conjuradora** — PRÓ: Coruja dispara a cada skill (cega + +25% dano em cegos) | CONTRA: -20% Vel. Mov. e +25% custo de mana.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `filippa_1` | **Centelha de Megascópio** | Disparo arcano de longo alcance (240px). | `(a.mat * 1.05) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 240px | single / damage | `anim_Magic1` |
| 2 | `filippa_2` | **Chama de Montecalvo** | Labareda precisa a 240px que aplica queimadura por 3.0s. | `(a.mat * 1.55) - (b.mdf * 0.5)` | MATK | 9.9% | 5000ms | 240px | nearest / burn / burn / 5000ms | `anim_Fire1` |
| 3 | `filippa_3` | **Prisão de Cristal** | Aprisiona o alvo em cristal por 2.5s, imobilizando e zerando sua esquiva. | `(a.mat * 1.6) - (b.mdf * 0.5)` | MATK | 13.8% | 9000ms | 200px | nearest / root / root / 3000ms | `anim_Ice2` |
| 4 | `filippa_4` | **Forma de Coruja** | Avança em linha reta (160px) e ganha +30% velocidade por 2.5s. | `(a.mat * 1.3) - (b.mdf * 0.4)` | MATK | 17.6% | 12000ms | 160px | line / dash / 2500ms | `anim_Wind2` |
| 5 | `filippa_5` | **Conjurar Coruja Arcana** | Invoca um Familiar Coruja Arcana aliado por 25s. | `(a.mat * 2.2) - (b.mdf * 0.6)` | MATK | 22% | 15000ms | 0px | self / summon_ally / 25000ms | `anim_arcane` |
| 6 | `filippa_6` | **Proteção de Rubi** | Barreira de rubi com +20% resistência elemental por 4.5s. | `(a.mat * 1.8) + (hp_base * 0.08)` | MATK | 24.8% | 18000ms | 0px | self / evasion_up / evasion_up / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 7 | `filippa_7` | **Rasante Cegante** | Clarão arcano que cega por 2.0s e silencia por 1.5s em PvP. | `(a.mat * 2.4) - (b.mdf * 0.5)` | MATK | 28.6% | 20000ms | 200px | nearest / blind / blind / 3000ms | `anim_Flash` |
| 8 | `filippa_8` | **Ira da Loja das Feiticeiras** | Ultimate de longo alcance (240px, raio 130px): dano mágico massivo e silêncio por 2.5s. | `(a.mat * 3.8) - (b.mdf * 0.8)` | MATK | 41.3% | 42000ms | 240px | area_target / silence / silence / 3000ms | `anim_Explosion2` |

## Fringilla Vigo (`fringilla`) — Feiticeira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Ilusionista** — PRÓ: Clone ilusório absorve golpe, cega e dá invisibilidade (1.2s) | CONTRA: -30% dano mágico e AoE quebra ilusões.
- **Modo B:** **Modo DPS** — PRÓ: Projétil extra teleguiado + pen. mágica e dano crescente | CONTRA: Sem invisibilidade/clones e +20% dano físico.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `fringilla_1` | **Dardo Ilusório** | Projétil ilusório de longo alcance (240px). | `(a.mat * 1.0) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 240px | single / damage | `anim_Light1` |
| 2 | `fringilla_2` | **Chama Negra de Nilfgaard** | Fogo sombrio que queima por 3.0s e reduz regeneração de HP em 40%. | `(a.mat * 1.5) - (b.mdf * 0.5)` | MATK | 9.9% | 5000ms | 240px | nearest / burn / burn / 5000ms | `anim_Darkness1` |
| 3 | `fringilla_3` | **Miragem de Stygga** | Ilusão que cega o alvo por 2.0s e reduz sua chance crítica em 15%. | `(a.mat * 1.4) - (b.mdf * 0.4)` | MATK | 13.8% | 9000ms | 200px | nearest / blind / blind / 3000ms | `anim_StateChaos` |
| 4 | `fringilla_4` | **Véu da Ilusionista** | Furtividade por 2.5s, +25% esquiva e bônus de a.mat*1.2 no próximo golpe. | `0` | ATTACK | 17.6% | 13000ms | 0px | self / stealth / stealth / 5000ms | `anim_60FPS_FA01_06_Shimmer` |
| 5 | `fringilla_5` | **Estilhaços de Toussaint** | Chuva de fragmentos arcanos (100px) que aplicam 35% de lentidão por 2.5s. | `(a.mat * 2.1) - (b.mdf * 0.6)` | MATK | 22% | 14000ms | 200px | area_target / atk_down / atk_down / 3000ms | `anim_Light2` |
| 6 | `fringilla_6` | **Amuleto de Fringilla** | Aura de 140px que concede escudo aos aliados por 4.0s e limpa 1 debuff. | `(a.mat * 1.5) + 90` | MATK | 24.8% | 18000ms | 0px | aoe_self / cleanse_and_shield / shield / 5000ms | `anim_60FPS_FA01_09_Barrier` |
| 7 | `fringilla_7` | **Distorção Espacial** | Teleporte ofensivo em linha reta (160px) com dano x1.35 em stealth ou alvo com HP > 70%. | `(a.mat * 2.3) - (b.mdf * 0.5)` | MATK | 28.6% | 20000ms | 160px | line / blink | `anim_Magic2` |
| 8 | `fringilla_8` | **Labirinto de Espelhos** | Ultimate em área (130px): 4 impactos de espelho, 50% de lentidão e -25% MDEF por 4.0s. | `4 * ((a.mat * 0.95) - (b.mdf * 0.2))` | MATK | 41.3% | 40000ms | 220px | area_target / slow / slow / 4000ms | `anim_Light4` |

## Geralt de Rívia (`geralt`) — Bruxo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Caçador** — PRÓ: Ataque básico em arco + Óleo DoT e +8% HP/vigor por abate | CONTRA: -20% dano em alvo único/Boss.
- **Modo B:** **Modo 1VS1** — PRÓ: Duelo marcado (+crit/pen progressivos e aparar a cada 4 golpes) | CONTRA: Sem AoE e +20% dano de secundários.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `geralt_1` | **Corte do Lobo Branco** | Corte preciso de espada com leve toque de Sinal. | `(a.atk * 0.95 + a.mat * 0.25) - (b.def * 0.35)` | ATK+MATK | 0% | 900ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `geralt_2` | **Sinal Igni: Jato de Fogo** | Chamas em linha reta (140px) que queimam inimigos por 3.5s. | `(a.mat * 1.3 + a.atk * 0.5) - (b.mdf * 0.45)` | ATK+MATK | 9% | 5000ms | 140px | line / burn / burn / 5000ms | `anim_Fire1` |
| 3 | `geralt_3` | **Sinal Aard: Rajada** | Rajada telecinética em linha reta (140px) que empurra inimigos. | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | ATK+MATK | 12.5% | 8500ms | 140px | line / knockback / knockback / 600ms | `anim_Wind3` |
| 4 | `geralt_4` | **Sinal Quen: Escudo Explosivo** | Escudo Quen por 4.5s que explode em raio de 95px ao quebrar. | `(a.mat * 1.4) + (a.atk * 0.6) + 70` | ATK+MATK | 16% | 12000ms | 0px | self / shield / shield / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 5 | `geralt_5` | **Sinal Yrden: Círculo Arcano** | 3 cortes giratórios contínuos ao redor (105px). | `3 * ((a.atk * 0.75) - (b.def * 0.25))` | ATK | 20% | 14000ms | 180px | area_target / root / root / 3000ms | `anim_SlashSpecial1` |
| 6 | `geralt_6` | **Postura do Lobo Caçador** | Técnica de esgrima e foco de bruxo que restaura vigor e amplia o ataque. | `(hp_base * 0.025) + (a.mat * 0.35)` | MATK | 22.5% | 18000ms | 0px | self / heal_and_atk_buff / atk_up / 5000ms | `anim_Recovery1` |
| 7 | `geralt_7` | **Sinal Axii: Subjugação Mental** | Zona arcana (95px): atordoa por 1.5s (2.5s não-boss), aplica 40% slow e -20% ATK em Boss. | `(a.mat * 1.8 + a.atk * 0.6) - (b.mdf * 0.5)` | ATK+MATK | 26% | 20000ms | 190px | nearest / stun / stun / 2000ms | `anim_StateParalys` |
| 8 | `geralt_8` | **Dilacerar (Rend)** | Ultimate devastador: ignora 40% DEF, +30% crit (crítico garantido em alvos com slow/stun). | `(a.atk * 3.4 + a.mat * 0.8) - (b.def * 0.5)` | ATK+MATK | 37.5% | 38000ms | 75px | nearest / pierce_crit / crit_chance_up / 20000ms | `anim_SlashSpecial3` |

## Hjalmar an Craite (`hjalmar`) — Guerreiro
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Berseker** — PRÓ: +30% dano vs Bosses/gigantes + escudo em skills pesadas | CONTRA: -15% Vel. Ataque e -15% dano em alvos menores.
- **Modo B:** **Modo Frenesi** — PRÓ: Escala ataque/crit/lifesteal com HP perdido + imune CC (<35% HP) | CONTRA: -30% DEF/MDEF e +15% custo de vigor.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `hjalmar_1` | **Talho de Undvik** | Golpe pesado de lâmina nórdica. | `(a.atk * 1.05) - (b.def * 0.4)` | ATK | 0% | 1000ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `hjalmar_2` | **Quebra-Crânio** | Golpe brutal que aplica sangramento por 3.5s. | `(a.atk * 1.65) - (b.def * 0.5)` | ATK | 9% | 5000ms | 65px | nearest / bleed / bleed / 5000ms | `anim_Hit2` |
| 3 | `hjalmar_3` | **Arremesso de Machadinha** | Arremesso a 200px que provoca por 2.0s e aplica 35% de lentidão por 2.5s. | `(a.atk * 1.45) - (b.def * 0.45)` | ATK | 12.5% | 9000ms | 200px | nearest / taunt / taunt / 2000ms | `anim_60FPS_FA01_02_Thrust` |
| 4 | `hjalmar_4` | **Salto de Undvik** | Salto ofensivo de até 160px que impacta área de 95px e atordoa por 1.0s. | `(a.atk * 1.8) - (b.def * 0.55)` | ATK | 16% | 12000ms | 160px | line / leap_slow / slow / 3000ms | `anim_Earth2` |
| 5 | `hjalmar_5` | **Ciclone de Aço** | Giro de lâmina ao redor (105px) com imunidade a controle por 2.0s. | `(a.atk * 2.3) - (b.def * 0.6)` | ATK | 20% | 14000ms | 0px | aoe_self / spin_cc_immune / cc_immune / 5000ms | `anim_SlashSpecial2` |
| 6 | `hjalmar_6` | **Sangue de Skellige** | Purifica debuffs e concede 25% de roubo de vida e +20% vel. de combate por 5.0s. | `0` | ATTACK | 22.5% | 18000ms | 0px | self / lifesteal_buff / lifesteal / 5000ms | `anim_StateUp1` |
| 7 | `hjalmar_7` | **Ímpeto Temerário** | Golpe feroz corpo a corpo com dano x1.6 se Hjalmar estiver abaixo de 35% HP. | `(a.atk * 2.4) - (b.def * 0.5)` | ATK | 26% | 20000ms | 65px | nearest / fury / fury / 8000ms | `anim_HitSpecial2` |
| 8 | `hjalmar_8` | **Matador de Gigantes** | Ultimate: golpe colossal que escala com 12% do HP máximo do alvo e atordoa por 2.0s. | `(a.atk * 3.5) + (b.hp_base * 0.12) - (b.def * 0.7)` | ATK | 37.5% | 40000ms | 80px | nearest / giant_slayer / 2000ms | `anim_Earth4` |

## Keira Metz (`keira`) — Feiticeira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Suporte** — PRÓ: Curas/escudos ricocheteiam + regen e imune a slow/bleed | CONTRA: -35% dano ofensivo e +20% custo de mana.
- **Modo B:** **Modo Mística** — PRÓ: A cada 3 magias dispara raio automático (stun 0.8s + cadeia) | CONTRA: Sem cura aliada e -25% DEF Física.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `keira_1` | **Centelha de Velen** | Raio arcano rápido de longo alcance (240px). | `(a.mat * 1.0) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 240px | single / damage | `anim_Thunder1` |
| 2 | `keira_2` | **Descarga Arcana** | Descarga elétrica a 240px que salta em área de 90px. | `(a.mat * 1.55) - (b.mdf * 0.5)` | MATK | 9.9% | 5000ms | 240px | area_target / chain_lightning | `anim_Thunder2` |
| 3 | `keira_3` | **Luz da Lâmpada Mágica** | Revela inimigos ocultos em 110px e reduz sua MDEF em 25% por 4.0s. | `(a.mat * 1.4) - (b.mdf * 0.4)` | MATK | 13.8% | 9000ms | 200px | area_target / reveal_and_shred / revealed / 4000ms | `anim_Light3` |
| 4 | `keira_4` | **Esfera de Proteção** | Aura de 150px que protege aliados com escudo por 5.0s e limpa 1 debuff. | `(a.mat * 1.7) + 100` | MATK | 17.6% | 13000ms | 0px | aoe_self / cleanse_and_shield / shield / 5000ms | `anim_60FPS_FA01_09_Barrier` |
| 5 | `keira_5` | **Onda de Repulsão Arcana** | Relâmpago encadeado (até 4 alvos em 110px) que aplica 30% de lentidão por 2.0s. | `(a.mat * 2.2) - (b.mdf * 0.6)` | MATK | 22% | 15000ms | 0px | aoe_self / knockback / knockback / 600ms | `anim_Thunder3` |
| 6 | `keira_6` | **Bênção de Aretuza** | Onda de cura arcana em área que também regenera aliados próximos. | `(a.mat * 1.9) + 110` | MATK | 24.8% | 18000ms | 0px | aoe_self / heal / regen / 4000ms | `anim_Cure2` |
| 7 | `keira_7` | **Conjurar Aparição Aliada** | Conjura uma Aparição aliada por 25s para atacar inimigos próximos. | `(a.mat * 2.0) - (b.mdf * 0.5)` | MATK | 28.6% | 18000ms | 0px | self / summon_ally / 25000ms | `anim_60FPS_FA01_06_Shimmer` |
| 8 | `keira_8` | **Tempestade da Torre dos Ratos** | Ultimate elétrico (240px, raio 130px): dano massivo, atordoamento 2.0s e veneno 3.0s. | `(a.mat * 3.7) - (b.mdf * 0.8)` | MATK | 41.3% | 42000ms | 240px | area_target / stun / stun / 2000ms | `anim_Thunder5` |

## Lambert (`lambert`) — Bruxo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Ladino** — PRÓ: Crítico garantido + bleed em CC e invisibilidade (1.5s) no abate/CC | CONTRA: -25% DEF Física e +20% dano frontal.
- **Modo B:** **Modo Ranger** — PRÓ: +25% alcance e Yrden enraíza + dispara besta automático | CONTRA: -25% dano e lentidão de ataque se inimigo < 65px.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `lambert_1` | **Disparo de Besta** | Virote preciso a 200px que aplica sangramento por 2.5s. | `(a.atk * 0.95) - (b.def * 0.35)` | ATK | 0% | 1000ms | 240px | single / bleed / bleed / 5000ms | `anim_Gun1` |
| 2 | `lambert_2` | **Virote Explosivo de Besta** | Disparo especial de besta com ponta incendiária em área. | `(a.atk * 1.1 + a.mat * 0.7) - (b.def * 0.45)` | ATK+MATK | 9% | 5500ms | 200px | area_target / burn / burn / 5000ms | `anim_Explosion1` |
| 3 | `lambert_3` | **Sinal Aard: Recuo Tático** | Onda frontal (130px) que empurra inimigos enquanto Lambert recua. | `(a.mat * 1.4 + a.atk * 0.4) - (b.mdf * 0.45)` | ATK+MATK | 12.5% | 9000ms | 130px | line / knockback_and_retreat / knockback / 600ms | `anim_Wind2` |
| 4 | `lambert_4` | **Sinal Quen: Guarda Cínica** | Escudo Quen híbrido que concede +20% de velocidade por 4.0s. | `(a.atk * 1.0) + (a.mat * 1.0) + 70` | ATK+MATK | 16% | 12000ms | 0px | self / shield / accuracy_up / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 5 | `lambert_5` | **Sinal Yrden: Armadilha** | Armadilha mágica (100px) que imobiliza inimigos por 2.0s. | `(a.mat * 1.6 + a.atk * 0.5) - (b.mdf * 0.5)` | ATK+MATK | 20% | 14000ms | 170px | area_target / root / root / 2000ms | `anim_Magic1` |
| 6 | `lambert_6` | **Sinal Axii: Isca Mental** | Sinal estratégico de caçador que atordoa o alvo à distância. | `(a.atk * 1.8) - (b.def * 0.5)` | ATK | 22.5% | 16000ms | 230px | nearest / stun / stun / 2000ms | `anim_StatePoison` |
| 7 | `lambert_7` | **Sinal Igni: Estopim** | Detona área de 100px com dano x1.45 em alvos com poison, burn ou root. | `(a.mat * 2.0 + a.atk * 0.6) - (b.mdf * 0.5)` | ATK+MATK | 26% | 20000ms | 200px | area_target / detonate_traps | `anim_Fire3` |
| 8 | `lambert_8` | **Saraivada Glacial de Besta** | Rajada múltipla de virotes rúnicos que congela inimigos na área. | `(a.atk * 2.0 + a.mat * 1.8) - (b.mdf * 0.7)` | ATK+MATK | 37.5% | 40000ms | 220px | area_target / freeze / freeze / 2500ms | `anim_Ice4` |

## Letho de Gulet (`letho`) — Bruxo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Híbrido** — PRÓ: Alternar espada/Sinal detona venenos em AoE + Slow | CONTRA: -20% Dano Crítico.
- **Modo B:** **Modo Single DPS** — PRÓ: Veneno Paralítico + execução brutal (<40% HP) | CONTRA: Sem AoE e +20% dano se cercado (2+ inimigos).

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `letho_1` | **Corte da Víbora** | Golpe rápido da Escola da Víbora que aplica veneno por 2.5s. | `(a.atk * 0.95) - (b.def * 0.35)` | ATK | 0% | 900ms | 65px | single / poison / poison / 5000ms | `anim_60FPS_FA01_01_Slash` |
| 2 | `letho_2` | **Sinal Yrden: Sombra da Víbora** | Combo duplo venenoso que aplica veneno prolongado por 4.0s. | `(a.atk * 1.6) - (b.def * 0.5)` | ATK | 9% | 5500ms | 170px | area_target / root / root / 3000ms | `anim_StatePoison` |
| 3 | `letho_3` | **Sinal Aard: Onda Sísmica** | Onda de choque ao redor (105px) que empurra e aplica 30% slow por 2.0s. | `(a.mat * 1.3 + a.atk * 0.5) - (b.def * 0.45)` | ATK+MATK | 12.5% | 9000ms | 0px | aoe_self / knockback / knockback / 2000ms | `anim_Earth1` |
| 4 | `letho_4` | **Sinal Quen: Couraça de Obsidiana** | Escudo reforçado com imunidade a controle (CC) por 4.5s. | `(a.atk * 1.2) + (a.mat * 1.0) + 90` | ATK+MATK | 16% | 13000ms | 0px | self / shield_cc_immune / cc_immune / 5000ms | `anim_60FPS_FA01_09_Barrier` |
| 5 | `letho_5` | **Sinal Igni: Fogo de Nilfgaard** | Chamas em linha reta (140px) que derretem armaduras (-25% DEF por 4.0s). | `(a.mat * 1.5 + a.atk * 0.7) - (b.mdf * 0.5)` | ATK+MATK | 20% | 14500ms | 140px | line / armor_shred / def_down / 4000ms | `anim_Fire2` |
| 6 | `letho_6` | **Respiração da Víbora** | Técnica da Escola da Víbora que purifica efeitos negativos e recupera vida. | `(hp_base * 0.10) + (a.mat * 0.8)` | MATK | 22.5% | 18000ms | 0px | self / cleanse_and_heal / cleanse / 5000ms | `anim_Recovery2` |
| 7 | `letho_7` | **Sinal Axii: Domínio do Regicida** | Marca o alvo para receber +20% dano por 5.0s e reduz res. crítica em 25% (PvP/Boss). | `(a.mat * 1.5 + a.atk * 0.5) - (b.mdf * 0.4)` | ATK+MATK | 26% | 20000ms | 190px | nearest / stun / stun / 2000ms | `anim_Curse` |
| 8 | `letho_8` | **Execução do Regicida** | Ultimate letal: dano x1.6 se alvo < 35% HP e reduz o CD em 10s ao abater. | `(a.atk * 3.8) - (b.def * 0.6)` | ATK | 37.5% | 40000ms | 75px | nearest / execute | `anim_SlashSpecial3` |

## Morkvarg (`morkvarg`) — Predador
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Clérigo** — PRÓ: Converte dano em cura p/ aliados + alta regen de HP | CONTRA: -30% ATK Físico e -20% Vel. Ataque.
- **Modo B:** **Modo Amaldiçoado** — PRÓ: Bleed que cura + abate restaura 25% HP e reseta dash | CONTRA: Perde 1.5% HP/s ocioso em combate e +25% dano mágico.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `morkvarg_1` | **Garra de Hindarsfjall** | Rasgo de garra lupina que aplica sangramento por 3.0s. | `(a.atk * 1.0) - (b.def * 0.35)` | ATK | 0% | 900ms | 65px | single / bleed / bleed / 5000ms | `anim_Claw` |
| 2 | `morkvarg_2` | **Mordida Voraz** | Mordida feroz que cura 45% do dano causado. | `(a.atk * 1.65) - (b.def * 0.5)` | ATK | 9% | 5000ms | 65px | nearest / drain | `anim_Absorb` |
| 3 | `morkvarg_3` | **Uivo do Jardim de Freya** | Aura de 140px que reduz ATK/MAT inimigo em 20% (4.0s) e aplica 30% slow (2.5s). | `(a.mat * 1.2 + a.atk * 0.4) - (b.mdf * 0.4)` | ATK+MATK | 12.5% | 9500ms | 0px | aoe_self / mark / mark / 4000ms | `anim_Howl` |
| 4 | `morkvarg_4` | **Salto Predatório** | Salto rápido até 160px causando dano físico e atordoando por 1.0s. | `(a.atk * 1.7) - (b.def * 0.5)` | ATK | 16% | 12000ms | 160px | line / dash_stun / stun / 1000ms | `anim_Hit1` |
| 5 | `morkvarg_5` | **Dilaceração Selvagem** | Ataque circular ao redor (105px) que aplica sangramento por 3.5s. | `(a.atk * 2.2) - (b.def * 0.6)` | ATK | 20% | 14000ms | 0px | aoe_self / bleed / bleed / 5000ms | `anim_ClawSpecial1` |
| 6 | `morkvarg_6` | **Faro de Sangue** | Concede +35% velocidade de movimento e +25% velocidade de combate por 4.5s. | `0` | ATTACK | 22.5% | 17000ms | 0px | self / speed_buff / speed_up / 5000ms | `anim_StateUp2` |
| 7 | `morkvarg_7` | **Frenesi Amaldiçoado** | Golpe brutal com dano x1.5 e +30% crit se o alvo sangra ou Morkvarg tem HP < 50%. | `(a.atk * 2.4) - (b.def * 0.5)` | ATK | 26% | 19000ms | 70px | nearest / bleed_amp / bleed / 10000ms | `anim_ClawPhoton` |
| 8 | `morkvarg_8` | **Transformação: Lobisomem** | Ultimate em aura de 120px: +30% lifesteal e impede a morte (HP >= 1) por 5.0s. | `(a.atk * 2.5 + a.mat * 1.0) - (b.def * 0.6)` | ATK+MATK | 37.5% | 45000ms | 0px | self / transform / transform / 15000ms | `anim_Darkness4` |

## Olgierd von Everec (`olgierd`) — Espadachim
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Espadachim** — PRÓ: A cada 3º golpe corte dimensional (ignora DEF + bleed) | CONTRA: -25% Armadura e sem proteção imortal.
- **Modo B:** **Modo Imortal** — PRÓ: Sobrevive golpe letal (2s invuln), regen <50% HP e apara | CONTRA: -30% dano causado e -15% Vel. Ataque.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `olgierd_1` | **Corte de Sabre Redaniano** | Corte refinado de sabre redaniano. | `(a.atk * 1.0) - (b.def * 0.35)` | ATK | 0% | 900ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `olgierd_2` | **Estocada da Companhia Livre** | Estocada penetrante (75px) que reduz a defesa do alvo em 20% por 4.0s. | `(a.atk * 1.65) - (b.def * 0.45)` | ATK | 9% | 5000ms | 75px | nearest / armor_shred / def_down / 4000ms | `anim_60FPS_FA01_02_Thrust` |
| 3 | `olgierd_3` | **Corte Etéreo de Iris** | Golpe arcano perfurante em linha com sangramento profundo. | `(a.atk * 1.3) - (b.def * 0.4)` | ATK | 12.5% | 9000ms | 150px | line / bleed / bleed / 5000ms | `anim_StateDown2` |
| 4 | `olgierd_4` | **Passo de Fumaça** | Avanço sombrio até 160px concedendo +25% de esquiva por 2.0s. | `(a.atk * 1.2 + a.mat * 0.8) - (b.def * 0.45)` | ATK+MATK | 16% | 12000ms | 160px | line / dash / 2000ms | `anim_Mist` |
| 5 | `olgierd_5` | **Valso das Lâminas** | 3 cortes rápidos ao redor (110px). | `3 * ((a.atk * 0.8) - (b.def * 0.25))` | ATK | 20% | 14500ms | 0px | aoe_self / multi_hit | `anim_SlashSpecial1` |
| 6 | `olgierd_6` | **Aparar Imortal** | Bloqueia 1 golpe (1.8s), restaura 25% de energia e limpa 1 debuff. | `0` | ATTACK | 22.5% | 16000ms | 0px | self / parry / parry / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 7 | `olgierd_7` | **Coração de Pedra** | +25% res. física/elemental e até +20% de redução de dano conforme o HP perdido (5.0s). | `0` | ATTACK | 26% | 20000ms | 0px | self / def_up / def_up / 5000ms | `anim_Earth3` |
| 8 | `olgierd_8` | **Fúria da Iris** | Ultimate em linha reta (160px): ignora 50% da DEF e aplica sangramento por 4.0s. | `(a.atk * 3.0 + a.mat * 1.4) - (b.def * 0.4)` | ATK+MATK | 37.5% | 40000ms | 160px | line / pierce_crit / crit_chance_up / 5000ms | `anim_SlashFire` |

## Priscilla (`priscilla`) — Bardo
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Inspiradora** — PRÓ: Aura musical regenera HP/mana aliado e reduz CDs defensivos | CONTRA: Sem crítico e -35% dano direto.
- **Modo B:** **Modo Trovadora** — PRÓ: Dano sônico AoE + Silêncio (1.5s) e Slow | CONTRA: Sem curas aliadas e +20% dano físico sofrido.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `priscilla_1` | **Nota Cristalina** | Nota harmônica à distância (220px) causando dano mágico. | `(a.mat * 1.0) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 220px | single / damage | `anim_song` |
| 2 | `priscilla_2` | **A Tempestade do Lobo** | Aura de 150px que cura aliados continuamente por segundo durante 5.0s. | `(a.mat * 0.45) + 30` | MATK | 9% | 6000ms | 0px | aoe_self / heal_over_time / heal_over_time / 5000ms | `anim_Recovery1` |
| 3 | `priscilla_3` | **Acorde Dissonante** | Acorde em área (100px) que causa dano mágico e 35% de lentidão por 3.0s. | `(a.mat * 1.6) - (b.mdf * 0.5)` | MATK | 12.5% | 9000ms | 200px | area_target / slow / slow / 3000ms | `anim_Sonic` |
| 4 | `priscilla_4` | **Valsa do Palco** | Deslocamento elegante (140px) que aplica escudo protetor por 3.5s. | `(a.mat * 1.4) + 75` | MATK | 16% | 12000ms | 140px | line / dash_shield / shield / 5000ms | `anim_Wind1` |
| 5 | `priscilla_5` | **Eco Melancólico** | Área de 110px que causa dano mágico a inimigos e cura aliados (a.mat*1.1 + 50). | `(a.mat * 2.0) - (b.mdf * 0.5)` | MATK | 20% | 14500ms | 200px | area_target / heal_and_aoe_damage | `anim_Holy2` |
| 6 | `priscilla_6` | **Harmonia de Novigrad** | Aura de 150px que concede +25% vel. mov e +25% regen de energia aos aliados por 5.0s. | `0` | ATTACK | 22.5% | 18000ms | 0px | aoe_self / def_up / def_up / 5000ms | `anim_60FPS_FA01_04_Buff` |
| 7 | `priscilla_7` | **Silêncio do Teatro** | Silencia o alvo por 2.0s com dano x1.4 em PvP ou alvos de alta MAT. | `(a.mat * 2.1) - (b.mdf * 0.5)` | MATK | 26% | 20000ms | 220px | nearest / silence / silence / 3000ms | `anim_StateSilent` |
| 8 | `priscilla_8` | **Serenata Eterna** | Ultimate em aura de 180px: grande cura em área, purificação e +20% res. debuff por 6.0s. | `(a.mat * 3.2) + 180` | MATK | 33.8% | 42000ms | 0px | aoe_self / cleanse_heal_aoe / cleanse / 6000ms | `anim_Cure4` |

## Régis (`regis`) — Vampiro
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Versátil** — PRÓ: Cura/purifica aliados e aplica -20% ATK nos inimigos | CONTRA: Sem roubo de vida e -25% dano ofensivo.
- **Modo B:** **Modo Tesham Mutna** — PRÓ: Dano híbrido massivo, 22% lifesteal e estende bleed | CONTRA: Sem cura aliada e perde 2% HP/s ocioso (4s).

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `regis_1` | **Toque Corrosivo** | Golpe vampírico ácido que corrói a armadura do alvo. | `(a.mat * 1.0) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 200px | single / armor_shred / def_down / 2500ms | `anim_HitFire` |
| 2 | `regis_2` | **Garras do Ancião** | Golpe vampírico (70px) que drena 40% do dano causado como cura. | `(a.mat * 1.1 + a.atk * 0.7) - (b.mdf * 0.45)` | ATK+MATK | 9% | 5500ms | 70px | nearest / drain | `anim_Claw` |
| 3 | `regis_3` | **Fumaça Alquímica** | Nuvem densa (105px) que causa dano mágico e cega inimigos por 2.5s. | `(a.mat * 1.5) - (b.mdf * 0.45)` | MATK | 12.5% | 9500ms | 200px | area_target / blind / blind / 3000ms | `anim_Mist` |
| 4 | `regis_4` | **Forma Etérea** | Avança intangível em linha reta até 160px atravessando inimigos. | `(a.mat * 1.4) - (b.mdf * 0.45)` | MATK | 16% | 12000ms | 160px | line / dash | `anim_Darkness1` |
| 5 | `regis_5` | **Revoada de Morcegos** | Revoada em área (110px) que causa dano mágico e empurra inimigos. | `(a.mat * 2.2) - (b.mdf * 0.6)` | MATK | 20% | 14500ms | 220px | area_target / knockback / knockback / 600ms | `anim_Darkness2` |
| 6 | `regis_6` | **Transmutação Sanguínea** | Manipulação vampírica que purifica e restaura a vitalidade. | `(a.mat * 1.8) + 100` | MATK | 20.3% | 18000ms | 200px | nearest / cleanse_and_heal / cleanse / 5000ms | `anim_Cure2` |
| 7 | `regis_7` | **Transfusão Sanguínea** | Causa dano mágico (+45% se bleed/não-boss) e cura aliado próximo em 80% do dano. | `(a.mat * 2.0) - (b.mdf * 0.5)` | MATK | 26% | 20000ms | 180px | nearest / blood_transfusion / mark | `anim_Absorb` |
| 8 | `regis_8` | **Frenesi de Tesham Mutna** | Ultimate em aura de 160px: alto dano mágico e +25% lifesteal + 20% vel. combate ao grupo por 5.0s. | `(a.mat * 3.1) - (b.mdf * 0.7)` | MATK | 37.5% | 45000ms | 0px | aoe_self / lifesteal_party_aoe / lifesteal / 5000ms | `anim_Darkness5` |

## Shani (`shani`) — Médica
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Curandeira** — PRÓ: 2x cura + escudo em aliados <40% HP e -2s CD médico | CONTRA: -40% dano ofensivo e sem poison/bleed.
- **Modo B:** **Modo Herbalista** — PRÓ: Veneno + Bleed escalando com MATK + detonação dupla | CONTRA: Sem cura aliada e +20% custo de mana.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `shani_1` | **Incisão Venenosa** | Incisão cirúrgica precisa que aplica sangramento por 2.5s. | `(a.atk * 0.95 + a.mat * 0.35) - (b.def * 0.35)` | ATK+MATK | 0% | 900ms | 85px | single / poison / poison / 6000ms | `anim_60FPS_FA01_02_Thrust` |
| 2 | `shani_2` | **Curativo de Campo** | Cura imediata no alvo/aliado e remove sangramento e veneno. | `(a.mat * 2.25) + 145` | MATK | 8.1% | 5000ms | 220px | nearest / cleanse_and_heal / cleanse / 500ms | `anim_Cure1` |
| 3 | `shani_3` | **Golpe Arterial** | Área de 105px que aplica 40% lentidão e -15% velocidade de combate por 3.0s. | `(a.atk * 1.45 + a.mat * 0.65) - (b.def * 0.4)` | ATK+MATK | 12.5% | 9000ms | 85px | nearest / bleed / bleed / 6000ms | `anim_StateSleep` |
| 4 | `shani_4` | **Tenda de Socorros** | Salta para trás (140px), limpa slow/root e ganha +30% velocidade por 2.5s. | `(a.mat * 0.85) + 55` | MATK | 16% | 12000ms | 0px | aoe_self / heal_over_time / regen / 6000ms | `anim_Wind1` |
| 5 | `shani_5` | **Toxina de Oxenfurt** | Toxina em área (110px): aplica veneno e reduz cura recebida em 50% por 4.0s. | `(a.mat * 2.2) - (b.mdf * 0.5)` | MATK | 20% | 14500ms | 200px | area_target / poison / poison / 6000ms | `anim_StatePoison` |
| 6 | `shani_6` | **Sutura de Emergência** | Aura de 150px que regenera HP continuamente para aliados por 5.0s. | `(a.mat * 2.5) + 170` | MATK | 20.3% | 18000ms | 220px | nearest / shield / shield / 6000ms | `anim_Recovery3` |
| 7 | `shani_7` | **Adrenalina Cirúrgica** | +25% vel. combate e +20% crit por 5.0s (aplica escudo se alvo < 40% HP). | `0` | ATTACK | 26% | 20000ms | 200px | nearest / buff_atk_speed / atk_speed_up / 8000ms | `anim_60FPS_FA01_04_Buff` |
| 8 | `shani_8` | **Milagre de Brenna** | Ultimate em aura de 180px: cura massiva, purifica, imune a CC e -25% dano recebido por 4.0s. | `(a.mat * 3.8) + 260` | MATK | 33.8% | 45000ms | 0px | aoe_self / mass_heal_immunity / cc_immune / 5000ms | `anim_Holy4` |

## Sigismund Dijkstra (`dijkstra`) — Estrategista
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Diplomata** — PRÓ: Marca (+18% dano aliado) + escudo e Coroas ao abater | CONTRA: -20% Vel. Mov. e -30% dano pessoal.
- **Modo B:** **Modo Anti-Magia** — PRÓ: -35% dano mágico recebido + Bloqueio Arcano (silencia) | CONTRA: -25% DEF Física e +20% custo de vigor.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `dijkstra_1` | **Golpe de Bengala** | Golpe firme de bengala que aplica 15% de lentidão por 1.5s. | `(a.atk * 1.05) - (b.def * 0.4)` | ATK | 0% | 1100ms | 65px | single / slow / slow / 3000ms | `anim_Stick` |
| 2 | `dijkstra_2` | **Marca da Inteligência** | Marca o alvo à distância fazendo-o receber +15% de dano por 6.0s. | `(a.atk * 1.2) - (b.def * 0.3)` | ATK | 9% | 6000ms | 200px | nearest / vulnerability / vulnerability / 6000ms | `anim_StateDown1` |
| 3 | `dijkstra_3` | **Pó Cegante de Novigrad** | Arremessa pó em linha reta (120px) causando dano e cegando por 2.5s. | `(a.atk * 1.3) - (b.def * 0.4)` | ATK | 12.5% | 9000ms | 120px | line / blind / blind / 3000ms | `anim_StateDark` |
| 4 | `dijkstra_4` | **Suborno Tático** | Distração tática que atordoa o alvo por 2.0s (3.0s em monstros não-boss). | `(a.atk * 1.4) - (b.def * 0.4)` | ATK | 16% | 14000ms | 180px | nearest / stun / stun / 2000ms | `anim_60FPS_FA01_05_Debuff` |
| 5 | `dijkstra_5` | **Armadilha da Casa de Banhos** | Aciona armadilha em área (100px) causando dano físico e sangramento por 4.0s. | `(a.atk * 2.2) - (b.def * 0.6)` | ATK | 20% | 14000ms | 180px | area_target / bleed / bleed / 5000ms | `anim_HitSpecial1` |
| 6 | `dijkstra_6` | **Concentração Tática** | Postura de concentração por 5s que aumenta em +50% o dano da próxima habilidade. | `0` | ATTACK | 22.5% | 18000ms | 0px | self / buff / fury / 5000ms | `anim_Mist` |
| 7 | `dijkstra_7` | **Pacto de Guarda-Costas** | Vincula um aliado próximo por 10s, redirecionando 40% do dano recebido por Dijkstra. | `(a.atk * 2.5) - (b.def * 0.5)` | ATK | 26% | 18000ms | 200px | ally / bodyguard_pact / shield / 10000ms | `anim_60FPS_FA01_02_Thrust` |
| 8 | `dijkstra_8` | **Xeque-Mate Redaniano** | Ultimate em área (130px): alto dano físico e reduz a defesa dos alvos em 30% por 6.0s. | `(a.atk * 3.6) - (b.def * 0.7)` | ATK | 37.5% | 40000ms | 200px | area_target / armor_shred / def_down / 6000ms | `anim_Special1` |

## Syanna (`syanna`) — Duelista
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Híbrida** — PRÓ: Alternar básico/skill aplica Poison + Bleed + pen. DEF | CONTRA: -20% armadura e sem invisibilidade auto.
- **Modo B:** **Modo Fantasia** — PRÓ: Invisibilidade (2s) em mobilidade ou <40% HP + esquiva/vel | CONTRA: -25% dano direto e AoE quebra invis.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `syanna_1` | **Punhal de Beauclair** | Golpe ágil de punhal que aplica sangramento por 2.5s. | `(a.atk * 0.95) - (b.def * 0.35)` | ATK | 0% | 900ms | 65px | single / bleed / bleed / 5000ms | `anim_60FPS_FA01_01_Slash` |
| 2 | `syanna_2` | **Lâmina Envenenada** | Aplica veneno por 4.0s e reduz a defesa do alvo em 15%. | `(a.atk * 1.6) - (b.def * 0.45)` | ATK | 9% | 5000ms | 65px | nearest / poison / poison / 5000ms | `anim_StatePoison` |
| 3 | `syanna_3` | **Virote Oculto** | Disparo oculto (200px) que imobiliza por 1.5s e aplica 30% slow por 2.5s. | `(a.atk * 1.5) - (b.def * 0.45)` | ATK | 12.5% | 9000ms | 200px | nearest / root / root / 3000ms | `anim_Gun2` |
| 4 | `syanna_4` | **Névoa das Mil Fábulas** | Entra em furtividade por 2.5s com +30% velocidade de movimento. | `0` | ATTACK | 16% | 13000ms | 0px | self / stealth / stealth / 5000ms | `anim_Mist` |
| 5 | `syanna_5` | **Chuva de Adagas** | Dispara adagas ao redor (105px) aplicando sangramento por 3.5s. | `(a.atk * 2.2) - (b.def * 0.6)` | ATK | 20% | 14500ms | 0px | aoe_self / bleed / bleed / 5000ms | `anim_SlashSpecial2` |
| 6 | `syanna_6` | **Fita Encantada** | Purifica debuffs, cria escudo protetor e concede +35% esquiva por 3.5s. | `(a.atk * 1.1) + 70` | ATK | 22.5% | 18000ms | 0px | self / cleanse_and_shield / mp_regen / 5000ms | `anim_60FPS_FA01_06_Shimmer` |
| 7 | `syanna_7` | **Golpe Traiçoeiro** | Avanço de 150px com crítico garantido e +30% dano crítico se stealth, poison ou bleed. | `(a.atk * 2.3) - (b.def * 0.5)` | ATK | 26% | 19000ms | 150px | line / dash_crit_ready / crit_dmg_up / 20000ms | `anim_60FPS_FA01_02_Thrust` |
| 8 | `syanna_8` | **Vingança do Sol Negro** | Ultimate em área (125px): +15% dano por debuff (máx +45%) e aplica veneno por 5.0s. | `(a.atk * 3.6) - (b.def * 0.7)` | ATK | 37.5% | 40000ms | 200px | area_target / crit_bonus_poisoned / poison / 5000ms | `anim_Darkness3` |

## Triss Merigold (`triss`) — Feiticeira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Piromante** — PRÓ: 3 acúmulos de queimadura explodem em AoE | CONTRA: Superaquecimento após 4 skills e -20% DEF/MDEF.
- **Modo B:** **Modo Suporte** — PRÓ: Fogo cura aliados, limpa poison/bleed e gera escudo de brasas | CONTRA: -35% dano direto e sem queimadura.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `triss_1` | **Centelha Ígnea** | Projétil de fogo de longo alcance (240px). | `(a.mat * 1.05) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 240px | single / damage | `anim_Fire1` |
| 2 | `triss_2` | **Labareda de Teméria** | Chama intensa a 240px que aplica queimadura por 3.5s. | `(a.mat * 1.6) - (b.mdf * 0.5)` | MATK | 9.9% | 5000ms | 240px | nearest / burn / burn / 5000ms | `anim_Fire2` |
| 3 | `triss_3` | **Onda Incendiária** | Onda de fogo em linha reta (150px) que empurra e aplica 30% slow por 2.0s. | `(a.mat * 1.55) - (b.mdf * 0.45)` | MATK | 13.8% | 9000ms | 150px | line / knockback / knockback / 2000ms | `anim_Fire3` |
| 4 | `triss_4` | **Escudo de Brasas** | Escudo flamejante por 4.5s que queima atacantes (a.mat * 0.4). | `(a.mat * 1.7) + 85` | MATK | 17.6% | 12500ms | 0px | self / shield / shield / 5000ms | `anim_60FPS_FA01_08_Shield` |
| 5 | `triss_5` | **Explosão de Sodden** | Detonação flamejante (110px) que atordoa inimigos por 1.0s. | `(a.mat * 2.3) - (b.mdf * 0.6)` | MATK | 22% | 14500ms | 220px | area_target / stun / stun / 1000ms | `anim_Explosion1` |
| 6 | `triss_6` | **Cauterização Arcana** | Cura alvo/si mesmo, limpa bleed/poison e concede +15% ATK/MAT por 4.5s. | `(a.mat * 1.75) + 95` | MATK | 24.8% | 18000ms | 200px | nearest / cleanse_and_heal / cleanse / 4500ms | `anim_Cure3` |
| 7 | `triss_7` | **Passo de Cinzas** | Teleporte ígneo (160px, raio 95px); reduz em 50% o CD do Escudo se atingir 2+ alvos ou Boss. | `(a.mat * 2.1) - (b.mdf * 0.5)` | MATK | 28.6% | 20000ms | 160px | line / blink | `anim_HitFire` |
| 8 | `triss_8` | **Granizo de Merigold** | Ultimate em área (240px, raio 135px): chuva devastadora com burn 4.0s e 45% slow 3.0s. | `(a.mat * 3.9) - (b.mdf * 0.8)` | MATK | 41.3% | 42000ms | 240px | area_target / burn / burn / 5000ms | `anim_Meteor` |

## Vlodimir von Everec (`vlodimir`) — Duelista
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Fantasma** — PRÓ: +25% esquiva, imune a root/slow e regen rápida de energia | CONTRA: -30% dano físico e mágico causado.
- **Modo B:** **Modo Poltergeist** — PRÓ: Dano espectral AoE + Medo (1.5s) e +25% em alvos com medo | CONTRA: +25% dano sofrido e sem imunidade a CC.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `vlodimir_1` | **Estocada Espectral** | Golpe híbrido físico e espectral. | `(a.atk * 0.85 + a.mat * 0.4) - (b.def * 0.35)` | ATK+MATK | 0% | 900ms | 65px | single / damage | `anim_60FPS_FA01_02_Thrust` |
| 2 | `vlodimir_2` | **Atravessar Corpos** | Avanço fantasmagórico (150px) que aplica 30% de lentidão por 2.5s. | `(a.atk * 1.1 + a.mat * 0.7) - (b.mdf * 0.45)` | ATK+MATK | 9% | 5000ms | 150px | line / dash / 2500ms | `anim_SlashPhoton` |
| 3 | `vlodimir_3` | **Galanteio Provocador** | Aura de 140px que provoca monstros por 2.5s e reduz a defesa em 20%. | `(a.mat * 1.3 + a.atk * 0.4) - (b.mdf * 0.4)` | ATK+MATK | 12.5% | 9000ms | 0px | aoe_self / taunt / taunt / 2500ms | `anim_StateDown1` |
| 4 | `vlodimir_4` | **Forma Espectral** | Concede invisibilidade (5s), intangibilidade física (3s) e regeneração de energia. | `0` | ATTACK | 16% | 13000ms | 0px | self / spectral_form / invisibility / 5000ms | `anim_60FPS_FA01_06_Shimmer` |
| 5 | `vlodimir_5` | **Dança das Bodas** | 3 golpes giratórios híbridos ao redor (110px). | `3 * ((a.atk * 0.65 + a.mat * 0.4) - (b.def * 0.25))` | ATK+MATK | 20% | 14500ms | 0px | aoe_self / multi_hit | `anim_SlashSpecial1` |
| 6 | `vlodimir_6` | **Brinde do Finado** | Aura de 140px que concede +20% vel. combate e +15% crit ao grupo por 5.0s. | `0` | ATTACK | 22.5% | 17000ms | 0px | aoe_self / buff_atk_speed / atk_speed_up / 8000ms | `anim_60FPS_FA01_04_Buff` |
| 7 | `vlodimir_7` | **Sopro do Além** | Sopro gélido (95px) que reduz ATK/MAT em 25% por 4.0s e drena 20% energia em PvP. | `(a.mat * 2.1) - (b.mdf * 0.5)` | MATK | 26% | 20000ms | 180px | area_target / weaken / weakness / 4000ms | `anim_Ice3` |
| 8 | `vlodimir_8` | **Assombração dos Von Everec** | Ultimate em aura de 150px: alto dano híbrido, terror 2.0s e +35% esquiva por 5.0s. | `(a.atk * 2.2 + a.mat * 2.0) - (b.mdf * 0.7)` | ATK+MATK | 37.5% | 40000ms | 0px | aoe_self / fear / fear / 3000ms | `anim_StateDeath` |

## Yennefer de Vengerberg (`yennefer`) — Feiticeira
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo Aretuza** — PRÓ: Drena mana, dá dispel ao acertar e +1.2s controle/silêncio | CONTRA: Sem crítico mágico e +15% cooldown.
- **Modo B:** **Modo Caos** — PRÓ: A cada 3 skills dispara eco 50% grátis com pen. total | CONTRA: +30% dano sofrido e sem regen de HP.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `yennefer_1` | **Raio de Obsidiana** | Raio preciso de longo alcance (240px). | `(a.mat * 1.05) - (b.mdf * 0.35)` | MATK | 0% | 1000ms | 240px | single / damage | `anim_Thunder1` |
| 2 | `yennefer_2` | **Corvo de Obsidiana** | Corvo sombrio a 240px que cega o alvo por 1.5s. | `(a.mat * 1.65) - (b.mdf * 0.5)` | MATK | 9.9% | 5500ms | 240px | nearest / blind / blind / 3000ms | `anim_Darkness2` |
| 3 | `yennefer_3` | **Maldição de Vengerberg** | Reduz MDEF em 25% e resistência elemental em 20% por 5.0s. | `(a.mat * 1.45) - (b.mdf * 0.4)` | MATK | 13.8% | 9000ms | 200px | nearest / dispel / dispel / 5000ms | `anim_Curse` |
| 4 | `yennefer_4` | **Portal de Aretuza** | Teleporte por portal até 160px causando dano arcano em raio de 90px. | `(a.mat * 1.4) - (b.mdf * 0.45)` | MATK | 17.6% | 12500ms | 160px | line / blink | `anim_Magic2` |
| 5 | `yennefer_5` | **Onda Telecinética** | Onda ao redor (115px) que empurra inimigos e aplica 35% slow por 2.5s. | `(a.mat * 2.2) - (b.mdf * 0.6)` | MATK | 22% | 14500ms | 0px | aoe_self / knockback / knockback / 2500ms | `anim_Wind3` |
| 6 | `yennefer_6` | **Cúpula Arcana** | Aura de 140px que concede escudo e +15% resistência elemental aos aliados por 4.5s. | `(a.mat * 1.65) + 95` | MATK | 24.8% | 18000ms | 0px | aoe_self / shield / crit_dmg_up / 5000ms | `anim_60FPS_FA01_09_Barrier` |
| 7 | `yennefer_7` | **Rito Necromântico** | Drena vida (cura 50% do dano; 100% se HP < 45% ou alvo com debuff). | `(a.mat * 2.3) - (b.mdf * 0.5)` | MATK | 28.6% | 20000ms | 200px | nearest / drain | `anim_Absorb` |
| 8 | `yennefer_8` | **Fúria da Estrela de Obsidiana** | Ultimate de longo alcance (240px, raio 135px): dano massivo, stun 2.0s e zera CD do Portal de Aretuza. | `(a.mat * 3.9) - (b.mdf * 0.8)` | MATK | 41.3% | 42000ms | 240px | area_target / stun / stun / 2000ms | `anim_lightning` |

## Zoltan Chivay (`zoltan`) — Guerreiro
- **Passiva:** **Nenhuma** — Sem descrição.
- **Modo A:** **Modo DPS** — PRÓ: Rasga até 20% DEF + Sangramento Pesado + vel. ataque | CONTRA: -25% DEF Física e -20% res. a CC.
- **Modo B:** **Modo Tank** — PRÓ: Imune a CC leve, escudo a cada 3 golpes e reflete 25% | CONTRA: -20% Vel. Mov. e -25% dano causado.

| Slot | ID | Nome | Descrição | Fórmula / Mult | Escalamento | Custo (% Energia) | Cooldown | Alcance | Mecânica / Efeito / Duração | VFX Vinculado |
|---:|---|---|---|---|---|---:|---:|---:|---|---|
| 1 | `zoltan_1` | **Machadada de Mahakam** | Golpe pesado de machado anão. | `(a.atk * 1.05) - (b.def * 0.4)` | ATK | 0% | 1000ms | 65px | single / damage | `anim_60FPS_FA01_01_Slash` |
| 2 | `zoltan_2` | **Quebra-Escudos** | Destrói escudos ativos e reduz a defesa do alvo em 25% por 4.5s. | `(a.atk * 1.65) - (b.def * 0.45)` | ATK | 9% | 5000ms | 65px | nearest / armor_shred / def_down / 4500ms | `anim_Hit2` |
| 3 | `zoltan_3` | **Brado de Mahakam** | Aura de 140px que provoca monstros por 3.0s e aplica 30% slow por 2.5s. | `(a.atk * 1.25) - (b.def * 0.4)` | ATK | 12.5% | 9000ms | 0px | aoe_self / taunt / taunt / 3000ms | `anim_Howl` |
| 4 | `zoltan_4` | **Investida Anã** | Avanço robusto (150px) que atordoa inimigos no caminho por 1.5s. | `(a.atk * 1.7) - (b.def * 0.5)` | ATK | 16% | 12500ms | 150px | line / dash_stun / stun / 1500ms | `anim_60FPS_FA01_03_Punch` |
| 5 | `zoltan_5` | **Giro da Sihil** | Giro cortante ao redor (105px) que aplica sangramento por 3.5s. | `(a.atk * 2.25) - (b.def * 0.6)` | ATK | 20% | 14500ms | 0px | aoe_self / bleed / bleed / 5000ms | `anim_SlashSpecial1` |
| 6 | `zoltan_6` | **Juramento de Mahakam** | Grito de guerra anão que concede Frenesi Anão e imunidade a controle. | `(hp_base * 0.14) + (a.def * 1.2)` | DEF | 22.5% | 18000ms | 0px | self / heal_and_cc_immune / dwarf_frenzy / 5000ms | `anim_Recovery2` |
| 7 | `zoltan_7` | **Arremesso de Machadinha** | Arremesso a 200px com 40% slow (3.0s); +root 1.5s e +35% dano em PvP ou alvos mais rápidos. | `(a.atk * 2.1) - (b.def * 0.5)` | ATK | 26% | 20000ms | 200px | nearest / slow / slow / 3000ms | `anim_60FPS_FA01_02_Thrust` |
| 8 | `zoltan_8` | **Linha de Frente da Companhia Livre** | Ultimate em aura de 160px: dano + empurrão e concede escudo + 30% res. fis/elem aos aliados por 5.0s. | `(a.atk * 3.0 + a.def * 1.0) - (b.def * 0.7)` | ATK+DEF | 37.5% | 40000ms | 0px | aoe_self / knockback_and_party_def / knockback / 5000ms | `anim_Earth4` |

