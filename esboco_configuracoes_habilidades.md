# Esboço de Configuração de Habilidades (Padrão do Sistema)

Use este modelo para planejar cada habilidade **antes de vinculá-la a um herói** no seletor sincronizado do `/admin` (**Aba Habilidades → `+ Nova Skill`** com dono `generic`, ou diretamente nos **Slots do Herói** via dropdown **`📋 Usar Habilidade Pronta do Banco...`**).

---

## 1. Template Rápido (Copia e Cola por Habilidade)

```text
ID da Habilidade (id): sk_nome_da_skill
Nome (name): 
Vínculo Inicial (hero_id): generic (Catálogo Pronta — ou ID do herói)
Slot Sugerido (slot): 1 a 9 (1 = Ataque Básico sem custo de vigor)
Nível de Desbloqueio (required_level): 1
Custo de Vigor / Energia (energy_cost): 15
Recarga / Cooldown (cooldown_ms): 1800
Multiplicador de Dano Base (damage_multiplier): 1.5
Alcance em Pixels (range): 65
Modo de Alvo (target_mode): single_enemy
Efeito de Status / Debuff (effect_type): damage
Duração do Status em ms (duration_ms): 3000
Fórmula de Dano / Cura (formula): a.atk * 3.5 - b.def * 1.5
Animação VFX do Banco (animation_id): anim_slash
Pose do Conjurador (cast_anim): lunge
Ícone (icon_url): /assets/icons/sk_sword.png
Descrição (description): 
```

---

## 2. Valores Padrão, Limites e Opções do Motor

| Campo no Banco (`skills`) | Valor Padrão | Faixa / Opções Suportadas | Observação no Motor de Combate |
|---|---|---|---|
| `id` | `sk_custom_...` | Texto único | Ao vincular a um herói no Slot `N`, gera `<heroId>_<N>` sem apagar o template `generic` |
| `hero_id` | `generic` | `generic` ou qualquer um dos 23 heróis | `generic` aparece no topo do seletor **"Usar Habilidade Pronta do Banco"** |
| `slot` | `1` | `1` a `16` (`1` a `9` principais) | **Slot 1** é sempre Ataque Básico (custo `0` de vigor + arma LPC automática) |
| `required_level` | `1` | `1` a `99` | Padrão sugerido nos slots: `[1, 2, 4, 6, 8, 10, 12, 15, 18]` |
| `energy_cost` | `15` | `0` a `200` | Ignorado (`0`) apenas quando `slot === 1` |
| `cooldown_ms` | `1800` | `200` ms a `60000` ms | Tempo de recarga real validado no servidor |
| `damage_multiplier` | `1.5` | `0.0` a `10.0` | Usado como fallback caso `formula` fique em branco |
| `range` | `65` | `10` px a `800` px | Distância máxima ou raio de alcance da habilidade |
| `target_mode` | `single_enemy` | Ver tabela abaixo | Define seleção de alvo único, área, linha, aliado ou self |
| `effect_type` | `damage` | Ver tabela abaixo | Define tipo de dano, DoT, controle de grupo, escudo ou cura |
| `duration_ms` | `3000` | `0` ms a `60000` ms | Duração do buff/debuff/DoT aplicado |
| `animation_id` | `anim_slash` | Todas as **138 animações** da tabela `animations` | Sincronizado ao vivo nos seletores de Skill e de Herói |
| `cast_anim` | `lunge` | `lunge`, `cast`, `spin` | Movimento corporal do personagem ao conjurar |

---

## 3. Presets Padrão do Painel `/admin`

### 3.1 Presets de Alcance (`range`)
- **Melee / Curto:** `40` px
- **Padrão Corpo a Corpo:** `65` px
- **Estocada / Médio-Curto:** `80` px
- **AoE Circular no Conjurador:** `120` px
- **Médio / Sinais Mágicos:** `150` px
- **Longo / Arco, Besta e Projéteis:** `250` px (Lambert básico usa até `380` px)
- **Tela Inteira / Cataclismo:** `400` px

### 3.2 Modos de Alvo (`target_mode`)
- `single_enemy` — Inimigo Único (alvo selecionado ou à frente)
- `area_target` / `aoe_enemies` — Área de Impacto (AoE circular)
- `line` — Linha reta / perfurante na direção da mira
- `self` — Próprio Personagem (escudos, buffs, meditação)
- `ally` — Aliado Selecionado / Grupo (cura e suporte)

### 3.3 Tipos de Efeito e Status (`effect_type`)
- `damage` — Dano Direto Normal
- `burn` — Incineração / Fogo Contínuo (Igni)
- `bleed` — Sangramento / Corte Profundo (DoT físico)
- `poison` — Veneno Contínuo (DoT tóxico)
- `stun` — Atordoamento / Paralisia Total (Axii)
- `freeze` — Congelamento / Imobilização (Gelo)
- `slow` — Lentidão `-50%` de velocidade (Yrden)
- `knockback` — Repulsão / Empurrão (Aard)
- `shield` — Escudo Absorvedor (Quen)
- `heal` / `meditate` — Cura Instantânea ou Regeneração

---

## 4. Variáveis e Fórmulas Padrão (Parser Seguro do Servidor)

### Variáveis Disponíveis na Fórmula
- `a.atk` — Ataque Físico do conjurador
- `a.mat` — Poder Mágico / Intensidade de Sinal do conjurador
- `a.def` — Defesa Física do conjurador
- `a.mdf` — Defesa Mágica do conjurador
- `a.level` — Nível atual do conjurador
- `b.def` — Defesa Física do alvo
- `b.mdf` — Defesa Mágica do alvo

### As 6 Fórmulas Pré-Definidas Oficiais do Sistema
1. **⚔️ Ataque Básico Padrão (Slot 1):**
   ```text
   a.atk * 1.15 + a.mat * 0.35 - b.def * 0.2
   ```
2. **⚔️ Dano Físico Puro (Espada / Machado / Adaga):**
   ```text
   a.atk * 3.5 - b.def * 1.5
   ```
3. **✨ Dano Mágico Puro (Feitiços / Sinais):**
   ```text
   a.mat * 4.0 - b.mdf * 2.0
   ```
4. **🔮 Híbrido Espada + Sinal (Bruxos / Ciri):**
   ```text
   (a.atk * 2.0 - b.def) + (a.mat * 2.0 - b.mdf)
   ```
5. **🗡️ Golpe Perfurante (Ignora Defesa):**
   ```text
   a.atk * 2.5 + 40
   ```
6. **💚 Cura Mágica Restaurativa:**
   ```text
   a.mat * 2.5 + 80
   ```
7. **💥 Golpe Crítico / Ultimate Devastador:**
   ```text
   a.atk * 5.0 - b.def * 2.5
   ```
