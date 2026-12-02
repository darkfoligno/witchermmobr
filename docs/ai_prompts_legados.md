# Prompts de IA Legados (Pré-4A)

Extraídos de `src/routes/adminRoutes.js` (tag `pre4A`) para reaproveitamento no `src/services/aiAssistant.js` na Subfase 4E.

## POST /npcs/ai-generate (L553-L670)

```js
  router.post("/npcs/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um roteirista e designer de RPG Maker para The Witcher MMORPG.
O desenvolvedor quer criar um NPC completo com diálogos baseados nesta descrição: "${prompt}".
Retorne ESTRITAMENTE um JSON com esta estrutura (sem markdown, sem blocos \`\`\`json):
{
  "id": "slug_unico_sem_espacos",
  "name": "Nome do NPC",
  "title": "Título ou Profissão (ex: Mestre dos Espelhos, Boticário de Pomar Branco)",
  "role_type": "dialogue",
  "sprite": "gaunter",
  "scale": 0.24,
  "facing": "down",
  "interaction_radius": 96,
  "dialogue": [
    {
      "id": "p1",
      "name": "Saudação",
      "text": "Fala inicial rica com a personalidade e lore do universo The Witcher.",
      "options": [
        { "label": "O que você faz aqui?", "action": "page", "targetPage": "p2" },
        { "label": "Preciso partir.", "action": "close" }
      ]
    },
    {
      "id": "p2",
      "name": "Detalhes",
      "text": "Explicação mais aprofundada ou proposta de trabalho/conselho.",
      "options": [
        { "label": "Voltar", "action": "page", "targetPage": "p1" },
        { "label": "Adeus.", "action": "close" }
      ]
    }
  ]
}
role_type pode ser um de: dialogue, merchant, quest_giver, teleporter, blacksmith, guard.`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1500 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI NPC] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.name && Array.isArray(generated.dialogue)) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural
      const pLower = (prompt || "").toLowerCase();
      let role = "dialogue";
      if (pLower.includes("vendedor") || pLower.includes("loja") || pLower.includes("mercador")) role = "merchant";
      else if (pLower.includes("missão") || pLower.includes("quest") || pLower.includes("contrato")) role = "quest_giver";
      else if (pLower.includes("ferreiro") || pLower.includes("aríete")) role = "blacksmith";
      else if (pLower.includes("guarda") || pLower.includes("soldado")) role = "guard";

      const words = prompt.trim().split(/\s+/);
      const rawName = words.slice(0, 2).join(" ");
      const npcName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
      const fallbackId = "npc_" + npcName.toLowerCase().replace(/[^a-z0-9]/g, "_") + "_" + Math.floor(Math.random() * 1000);

      const fallback = {
        id: fallbackId,
        name: npcName || "Habitante Local",
        title: "Habitante de Pomar Branco",
        role_type: role,
        sprite: "gaunter",
        scale: 0.24,
        facing: "down",
        interaction_radius: 96,
        dialogue: [
          {
            id: "p1",
            name: "Saudação",
            text: `Saudações, forasteiro. O mundo está perigoso ultimamente... (${prompt})`,
            options: [
              { label: "Quem é você?", action: "page", targetPage: "p2" },
              { label: "Até logo.", action: "close" }
            ]
          },
          {
            id: "p2",
            name: "Detalhes",
            text: "Apenas tento sobreviver aos tempos difíceis da guerra e dos monstros.",
            options: [
              { label: "Voltar", action: "page", targetPage: "p1" },
              { label: "Entendido. Adeus.", action: "close" }
            ]
          }
        ]
      };

      res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
```

## POST /events/ai-generate (L674-L855)

```js
  router.post("/events/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um arquiteto de sistemas e designer de eventos para The Witcher MMORPG.
O desenvolvedor deseja criar um Evento No-Code baseado nesta descrição: "${prompt}".
Retorne ESTRITAMENTE um JSON com esta estrutura (sem markdown, sem blocos \`\`\`json):
{
  "name": "Nome conciso do evento",
  "graphic": "canoleta", // ou geralt, vesemir, gaunter, triss, yennefer, canoleta, none
  "trigger": "PLAYER_INTERACT_E", // Opções: PLAYER_INTERACT_E, PLAYER_STEP, ATTACK, AUTO_SCHEDULE_TIME, AUTO_PARALLEL, MAP_ENTER, BOSS_DEFEATED
  "triggerConfig": {
    "scheduleTime": "00:00",
    "targetMonster": "afogador"
  },
  "conditions": [
    { "type": "level", "op": ">=", "value": 5 },
    { "type": "item", "itemId": "it_silver_sword", "qty": 1 },
    { "type": "gold", "qty": 50 },
    { "type": "switch", "switchId": 1, "state": "ON" },
    { "type": "time_of_day", "period": "night" }
  ],
  "thenActions": [
    { "type": "show_dialog", "speaker": "Guardião", "text": "Fala do evento.", "choices": ["Entrar", "Recuar"] },
    { "type": "teleport", "mapId": "ilhatarrafa", "x": 18, "y": 22 },
    { "type": "give_reward", "gold": 50, "exp": 100 },
    { "type": "give_item", "itemId": "it_silver_sword", "qty": 1 },
    { "type": "open_shop", "shopId": "shop_geral" },
    { "type": "spawn_monster", "monsterId": "afogador", "count": 1 },
    { "type": "play_fx", "animKey": "anim_heal", "sound": "magic" }
  ],
  "elseActions": [
    { "type": "show_dialog", "speaker": "Aviso", "text": "Você não cumpre os requisitos necessários." }
  ]
}
Apenas inclua condições e ações que façam sentido para a descrição fornecida.`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 1500 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI Event] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.name && generated.trigger) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente com extração de intenção em linguagem natural
      const pLower = (prompt || "").toLowerCase();
      let trigger = "PLAYER_INTERACT_E";
      let triggerConfig = {};
      if (pLower.includes("pisar") || pLower.includes("passar por cima") || pLower.includes("chão") || pLower.includes("step")) {
        trigger = "PLAYER_STEP";
      } else if (pLower.includes("atacar") || pLower.includes("bater") || pLower.includes("golpe")) {
        trigger = "ATTACK";
      } else if (pLower.includes("meia-noite") || pLower.includes("00:00") || pLower.includes("horário") || pLower.includes("horas")) {
        trigger = "AUTO_SCHEDULE_TIME";
        triggerConfig.scheduleTime = pLower.includes("meia-noite") ? "00:00" : "12:00";
      } else if (pLower.includes("entrar no mapa") || pLower.includes("on enter")) {
        trigger = "MAP_ENTER";
      } else if (pLower.includes("derrotar") || pLower.includes("boss") || pLower.includes("matar")) {
        trigger = "BOSS_DEFEATED";
        triggerConfig.targetMonster = "afogador";
      }

      const conditions = [];
      if (pLower.includes("nível") || pLower.includes("level") || pLower.includes("nv")) {
        const numMatch = pLower.match(/(?:nível|level|nv\.?)\s*(\d+)/);
        conditions.push({ type: "level", op: ">=", value: numMatch ? parseInt(numMatch[1], 10) : 5 });
      }
      if (pLower.includes("chave") || pLower.includes("item") || pLower.includes("prata")) {
        conditions.push({ type: "item", itemId: "it_silver_sword", qty: 1 });
      }
      if (pLower.includes("ouro") || pLower.includes("coroas")) {
        conditions.push({ type: "gold", qty: 50 });
      }
      if (pLower.includes("noite") || pLower.includes("madrugada")) {
        conditions.push({ type: "time_of_day", period: "night" });
      }

      const thenActions = [];
      const elseActions = [];

      if (pLower.includes("portal") || pLower.includes("teleport") || pLower.includes("tarrafa")) {
        thenActions.push({
          type: "show_dialog",
          speaker: "Portal Místico",
          text: "Uma névoa fria rodopia ao seu redor. O portal se abre para as águas escuras da Ilha Tarrafa..."
        });
        thenActions.push({
          type: "teleport",
          mapId: "ilhatarrafa",
          x: 20,
          y: 25
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_blink",
          sound: "portal_whoosh"
        });
        elseActions.push({
          type: "show_dialog",
          speaker: "Portal Inerte",
          text: "O arco de pedra permanece frio e silencioso. Os pré-requisitos ainda não foram cumpridos."
        });
      } else if (pLower.includes("baú") || pLower.includes("tesouro") || pLower.includes("recompensa")) {
        thenActions.push({
          type: "give_reward",
          gold: 100,
          exp: 150
        });
        thenActions.push({
          type: "show_dialog",
          speaker: "Baú de Tesouro",
          text: "Você abre o pesado baú reforçado de ferro e encontra 100 Coroas e valiosa experiência de combate!"
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_heal",
          sound: "chest_open"
        });
      } else {
        thenActions.push({
          type: "show_dialog",
          speaker: "Mestre Bruxo",
          text: `Ação executada com sucesso de acordo com a lore do continente: "${prompt}"`
        });
        thenActions.push({
          type: "play_fx",
          animKey: "anim_meditate",
          sound: "magic"
        });
      }

      const words = prompt.trim().split(/\s+/);
      const evName = "EV_" + words.slice(0, 3).join("_").replace(/[^a-zA-Z0-9_]/g, "");

      const fallback = {
        name: evName || "EV_Novo_Evento",
        graphic: "canoleta",
        trigger,
        triggerConfig,
        conditions,
        thenActions,
        elseActions
      };

      res.json({ ok: true, data: fallback, source: "procedural" });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 1. MONSTROS & BESTIÁRIO
  router.get("/monsters", checkAdminAuth, async (req, res) => {
    try {
      const result = await db.execute("SELECT * FROM monsters ORDER BY name ASC");
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message });
    }
```

## POST /monsters/ai-behavior (L859-L985)

```js
  router.post("/monsters/ai-behavior", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, monsterName, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um game designer sênior de sistemas de combate MMORPG para The Witcher MMO.
O desenvolvedor quer criar passivas e regras dinâmicas de comportamento para o monstro "${monsterName || 'Inimigo'}" baseado nesta descrição: "${prompt}".

O motor do jogo suporta um sistema avançado de regras dinâmicas ("rules") e passivas globais:
Passivas globais:
- "immunities": array com: "magic", "physical", "silver", "steel" (vazio se nenhum).
- "regenPerSec": regeneração de HP por segundo em combate (0 = desativado, ex: 15).
- "reflectDamagePercent": % de dano sofrido que é refletido (0 = desativado, ex: 20).
- "lifestealPercent": % de cura ao causar dano (0 = desativado, ex: 15).
- Legados compatíveis: "fleeBelowHpPercent", "teleportCooldownMs", "invisibilityDurationMs", "invisibilityCooldownMs".

Regras Dinâmicas ("rules"): array de objetos com:
- "trigger": "onSpawn" | "onHit" | "onAttack" | "onHpBelow" | "onTimer" | "onDeath" | "onTargetDistance"
- "threshold": número (para onHpBelow, ex: 30)
- "intervalMs": número (para onTimer, ex: 10000)
- "chance": número 0.0 a 1.0 (para onHit e onAttack)
- "condition": objeto opcional (ex: {"distanceAbove": 140, "chance": 0.5})
- "once": true se a regra só dispara uma vez na batalha (ex: ao ficar com pouco HP)
- "actions": array de ações executadas quando o gatilho dispara:
  * {"type": "teleport", "target": "behindTarget"}
  * {"type": "invisibility", "durationMs": 3000}
  * {"type": "flee", "durationMs": 4000}
  * {"type": "healPercent", "amount": 20}
  * {"type": "shout", "text": "Frase imersiva em português dita pelo monstro"}
  * {"type": "applyEffect", "effect": "poison" | "burn" | "slow" | "stun", "durationMs": 4000, "damage": 15}
  * {"type": "explode", "radius": 120, "damage": 75}
- "description": explicação detalhada e imersiva de todas as mecânicas em português.

Retorne ESTRITAMENTE um objeto JSON válido (sem tags markdown, sem blocos \`\`\`json):
{
  "immunities": ["magic"],
  "regenPerSec": 15,
  "reflectDamagePercent": 20,
  "lifestealPercent": 15,
  "fleeBelowHpPercent": 30,
  "teleportCooldownMs": 10000,
  "invisibilityDurationMs": 3000,
  "invisibilityCooldownMs": 15000,
  "rules": [
    {
      "trigger": "onHpBelow",
      "threshold": 30,
      "once": true,
      "actions": [
        { "type": "invisibility", "durationMs": 4000 },
        { "type": "flee", "durationMs": 3000 },
        { "type": "shout", "text": "As sombras me protegem!" }
      ]
    },
    {
      "trigger": "onTimer",
      "intervalMs": 10000,
      "actions": [
        { "type": "teleport" },
        { "type": "shout", "text": "Você não pode fugir de mim!" }
      ]
    }
  ],
  "description": "Texto descritivo em português..."
}`;

        const gRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.6, maxOutputTokens: 1000 }
          })
        });

        if (gRes.ok) {
          const gData = await gRes.json();
          const rawText = gData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI Monster Behavior] Gemini falhou, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && typeof generated === "object") {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente baseado em análise de palavras-chave
      const p = prompt.toLowerCase();
      const immunities = [];
      if (p.includes("imune a magia") || p.includes("mágic") || p.includes("feitiço")) immunities.push("magic");
      if (p.includes("imune a dano físico") || p.includes("físic") || p.includes("armadura impenetrável")) immunities.push("physical");
      if (p.includes("aço") || p.includes("espada de aço")) immunities.push("steel");
      if (p.includes("prata") || p.includes("espada de prata")) immunities.push("silver");

      let fleeBelowHpPercent = 0;
      const fleeMatch = p.match(/foge|recua|fuga.*?(?:com|abaixo|menos de)?\s*(\d+)%/);
      if (fleeMatch) fleeBelowHpPercent = parseInt(fleeMatch[1], 10) || 30;
      else if (p.includes("foge") || p.includes("fuga") || p.includes("covarde")) fleeBelowHpPercent = 30;

      let teleportCooldownMs = 0;
      if (p.includes("teletransporte") || p.includes("teletransporta") || p.includes("teleporte") || p.includes("teleporta") || p.includes("salta nas sombras") || p.includes("piscar")) {
        const tpSecMatch = p.match(/teletransport[ae].*?(\d+)\s*(?:s|seg|segundos)?/) || p.match(/teleport[ae].*?(\d+)\s*(?:s|seg|segundos)?/);
        teleportCooldownMs = tpSecMatch ? parseInt(tpSecMatch[1], 10) * 1000 : 10000;
      }

      let invisibilityDurationMs = 0;
      let invisibilityCooldownMs = 0;
      if (p.includes("invis") || p.includes("camufla") || p.includes("desaparece") || p.includes("oculto")) {
        invisibilityDurationMs = 3000;
        invisibilityCooldownMs = 15000;
      }

      let regenPerSec = 0;
      if (p.includes("regen") || p.includes("cura") || p.includes("recupera vida")) {
        const regenMatch = p.match(/regen.*?(\d+)/);
        regenPerSec = regenMatch ? parseInt(regenMatch[1], 10) : 15;
      }
```

## POST /items/generate-script-ai (L1291-L1380)

```js
  router.post("/items/generate-script-ai", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, itemName, itemType, apiKey } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      if (!prompt) {
        return res.status(400).json({ ok: false, error: "Prompt não fornecido para a IA." });
      }

      let generated = null;

      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${effectiveApiKey}`;
        const sysPrompt = `Você é um arquiteto especialista em RPG Maker e MMORPG The Witcher.
O desenvolvedor quer criar um script/efeito mecânico para o item "${itemName || 'Item'}" (Tipo: ${itemType || 'consumable'}).
Instrução do usuário: "${prompt}"

Retorne ESTRITAMENTE um JSON válido com a seguinte estrutura (sem markdown, sem blocos de código adicionais):
{
  "preset_name": "Nome curto do efeito",
  "switch_id": 0,
  "switch_action": "none",
  "variable_id": 0,
  "variable_op": "none",
  "variable_val": 0,
  "condition_type": "none",
  "condition_param": "",
  "custom_script": "// Código JavaScript executável\\nplayer.showNotice('Efeito ativado!', '#ecc94b');",
  "description": "Explicação em 1 linha do que o script faz"
}`;

        const apiRes = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: sysPrompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1000 }
          })
        });

        if (apiRes.ok) {
          const apiData = await apiRes.json();
          const rawText = apiData?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          generated = JSON.parse(cleanJson);
        }
      } catch (geminiErr) {
        console.warn("[Admin AI] Gemini API call falhou ou offline, usando sintetizador procedural:", geminiErr.message);
      }

      if (generated && generated.custom_script) {
        return res.json({ ok: true, data: generated, source: "gemini" });
      }

      // Fallback procedural inteligente com base nas palavras-chave do prompt
      const pLower = (prompt || "").toLowerCase();
      let fallback = {
        preset_name: "Script Customizado Witcher",
        switch_id: 0,
        switch_action: "none",
        variable_id: 0,
        variable_op: "none",
        variable_val: 0,
        condition_type: "none",
        condition_param: "",
        custom_script: "// Script Procedural Witcher MMO\nplayer.showNotice('Item utilizado com sucesso!', '#ecc94b');",
        description: "Script customizado gerado automaticamente."
      };

      if (pLower.includes("teleport") || pLower.includes("portal") || pLower.includes("retorn") || pLower.includes("spawn")) {
        fallback.preset_name = "Teleporte ao Ponto de Spawn";
        fallback.switch_id = 12;
        fallback.switch_action = "on";
        fallback.custom_script = `// Teleporte ao Ponto de Spawn Seguro\nplayer.teleportToSpawn();\nplayer.restoreHpPercent(50);\nplayer.showNotice('🌀 Você foi transportado pelas energias do Éter!', '#63b3ed');\nswitches.set(12, true);`;
        fallback.description = "Teleporta o herói para o ponto seguro e restaura 50% de HP.";
      } else if (pLower.includes("cur") || pLower.includes("vida") || pLower.includes("hp")) {
        fallback.preset_name = "Elixir de Restauração";
        fallback.custom_script = `// Restauração de Vitalidade\nplayer.addHp(350);\nplayer.removeDebuffs(['poison', 'bleed', 'burn']);\nplayer.showNotice('💚 Vitalidade purificada e regenerada (+350 HP)!', '#48bb78');`;
        fallback.description = "Cura 350 HP e limpa todos os efeitos negativos.";
      } else if (pLower.includes("buff") || pLower.includes("forç") || pLower.includes("dano") || pLower.includes("vigor")) {
        fallback.preset_name = "Bênção de Batalha";
        fallback.custom_script = `// Buff temporário de combate\nplayer.addBuff('witcher_might', 60000, { attack_bonus: 25, crit_chance: 15 });\nplayer.showNotice('⚔️ Frenesi de Combate ativado (+25 ATK, +15% CRIT por 60s)!', '#ecc94b');`;
        fallback.description = "Concede bônus de dano e crítico por 60 segundos.";
      } else if (pLower.includes("switch") || pLower.includes("port") || pLower.includes("segred") || pLower.includes("alavanca")) {
        fallback.preset_name = "Ativador de Mecanismo";
        fallback.switch_id = 7;
        fallback.switch_action = "toggle";
        fallback.custom_script = `// Ativação de Mecanismo / Switch RPG Maker\nconst st = switches.toggle(7);\nplayer.showNotice(st ? '🔓 Mecanismo antigo ativado! A passagem se abriu.' : '🔒 Mecanismo trancado novamente.', '#ecc94b');`;
        fallback.description = "Alterna o estado do interruptor do mapa (Switch #0007).";
      } else if (pLower.includes("exp") || pLower.includes("xp") || pLower.includes("conhecimento")) {
```

## POST /maps/repair-ai & /maps/:id/repair-ai (L3353-L3440)

```js
  router.post("/maps/repair-ai", checkAdminAuth, async (req, res) => {
    try {
      const { mapData, id } = req.body;
      let targetData = mapData;
      let mapId = id;

      if (!targetData && mapId) {
        const dbRes = await db.execute({ sql: "SELECT id, draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
        if (dbRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });
        targetData = JSON.parse(dbRes.rows[0].draft_data || dbRes.rows[0].published_data);
      }

      if (!targetData) {
        return res.status(400).json({ ok: false, error: "Nenhum dado de mapa fornecido para reparo." });
      }

      const repairResult = repairMapDataWithAI(targetData);

      // Salva rascunho e publicação sincronizados no banco de dados e recarrega MapManager
      if (mapId) {
        const updatedStr = JSON.stringify(repairResult.map);
        const wPx = repairResult.map.width > 200 ? repairResult.map.width : repairResult.map.width * 32;
        const hPx = repairResult.map.height > 200 ? repairResult.map.height : repairResult.map.height * 32;
        await db.execute({
          sql: `UPDATE maps 
                SET draft_data = ?, 
                    published_data = ?, 
                    width = ?, 
                    height = ?, 
                    spawn_x = ?, 
                    spawn_y = ?, 
                    updated_at = CURRENT_TIMESTAMP 
                WHERE id = ?`,
          args: [updatedStr, updatedStr, wPx, hPx, repairResult.map.playerSpawn.x, repairResult.map.playerSpawn.y, mapId]
        });
        await gameEngine.mapManager.loadAllMaps();
      }

      res.json({
        ok: true,
        repairedMap: repairResult.map,
        stats: repairResult.stats,
        message: `🩺 Mapa corrigido com sucesso! (${repairResult.stats.roofsFixed} telhados em cobertura, ${repairResult.stats.wallsFixed} paredes em decor, ${repairResult.stats.bridgesCleaned || 0} pontes limpas, colisões 100% calibradas para MMO).`
      });
    } catch (err) {
      console.error("[Map Repair Error]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  router.post("/maps/:id/repair-ai", checkAdminAuth, async (req, res) => {
    try {
      const mapId = req.params.id;
      const dbRes = await db.execute({ sql: "SELECT id, draft_data, published_data FROM maps WHERE id = ? LIMIT 1", args: [mapId] });
      if (dbRes.rows.length === 0) return res.status(404).json({ ok: false, error: "Mapa não encontrado." });

      const targetData = JSON.parse(dbRes.rows[0].draft_data || dbRes.rows[0].published_data);
      const repairResult = repairMapDataWithAI(targetData);

      const updatedStr = JSON.stringify(repairResult.map);
      const wPx = repairResult.map.width > 200 ? repairResult.map.width : repairResult.map.width * 32;
      const hPx = repairResult.map.height > 200 ? repairResult.map.height : repairResult.map.height * 32;
      await db.execute({
        sql: `UPDATE maps 
              SET draft_data = ?, 
                  published_data = ?, 
                  width = ?, 
                  height = ?, 
                  spawn_x = ?, 
                  spawn_y = ?, 
                  updated_at = CURRENT_TIMESTAMP 
              WHERE id = ?`,
        args: [updatedStr, updatedStr, wPx, hPx, repairResult.map.playerSpawn.x, repairResult.map.playerSpawn.y, mapId]
      });
      await gameEngine.mapManager.loadAllMaps();

      res.json({
        ok: true,
        repairedMap: repairResult.map,
        stats: repairResult.stats,
        message: `🩺 Mapa corrigido com sucesso! (${repairResult.stats.roofsFixed} telhados em cobertura, ${repairResult.stats.wallsFixed} paredes em decor, ${repairResult.stats.bridgesCleaned || 0} pontes limpas, colisões 100% calibradas para MMO).`
      });
    } catch (err) {
      console.error("[Map Repair Error]", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

```

## POST /maps/ai-generate (L3931-L4020)

```js
  router.post("/maps/ai-generate", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, theme, name, width, height, apiKey, mode } = req.body;
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY;

      const themeKey = theme && WITCHER_LORE_THEMES[theme] ? theme : "velen_crookback_bog";
      const loreTheme = WITCHER_LORE_THEMES[themeKey] || WITCHER_LORE_THEMES.velen_crookback_bog;

      const userText = (prompt && prompt.trim()) || `${loreTheme.name}, dark medieval fantasy battle arena with ruins, stone path and atmospheric fog`;
      const technicalPrompt = `Top-down 2D RPG battle map in 16-bit/32-bit pixel art style, RPG Maker VX Ace aesthetic, strictly orthographic overhead view, NO grid lines, NO UI, NO characters, NO text, rich medieval dark fantasy details: ${userText}`;

      let imgBuffer = null;
      let usedModel = "procedural_pixelart";
      let lastApiError = null;

      // Se o usuário selecionou explicitamente modo procedural
      if (mode === "procedural") {
        const targetW = Math.max(1280, (parseInt(width, 10) || 50) * 32);
        const targetH = Math.max(960, (parseInt(height, 10) || 40) * 32);
        imgBuffer = generateProceduralMapPng(targetW, targetH, themeKey, userText);
        usedModel = "procedural_pixelart";
      } else {
        // Tenta gerar via Imagen 3 no Google Generative Language API
        if (effectiveApiKey) {
          try {
            const imagenUrl = `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${effectiveApiKey}`;
            const imRes = await fetch(imagenUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: AbortSignal.timeout(12000),
              body: JSON.stringify({
                instances: [{ prompt: technicalPrompt }],
                parameters: { sampleCount: 1, aspectRatio: "4:3", outputMimeType: "image/png" }
              })
            });

            if (imRes.ok) {
              const imData = await imRes.json();
              const b64 = imData.predictions?.[0]?.bytesBase64Encoded;
              if (b64) {
                imgBuffer = Buffer.from(b64, "base64");
                usedModel = "imagen-3.0-generate-002";
              }
            } else {
              const errBody = await imRes.json().catch(() => ({}));
              lastApiError = errBody.error?.message || `HTTP ${imRes.status} ${imRes.statusText}`;
            }
          } catch (err) {
            lastApiError = err.message;
          }

          // Tenta modelos multimodais de imagem Gemini caso Imagen não tenha gerado
          if (!imgBuffer) {
            const imageModels = ["gemini-2.5-flash-image", "gemini-3.1-flash-image", "gemini-2.0-flash-exp"];
            for (const m of imageModels) {
              try {
                const gemUrl = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${effectiveApiKey}`;
                const gRes = await fetch(gemUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  signal: AbortSignal.timeout(10000),
                  body: JSON.stringify({
                    contents: [{ parts: [{ text: technicalPrompt }] }],
                    generationConfig: { responseModalities: ["IMAGE"] }
                  })
                });
                if (gRes.ok) {
                  const gData = await gRes.json();
                  const candidate = gData.candidates?.[0]?.content?.parts?.[0];
                  const inlineB64 = candidate?.inlineData?.data;
                  if (inlineB64) {
                    imgBuffer = Buffer.from(inlineB64, "base64");
                    usedModel = m;
                    break;
                  }
                } else {
                  const gErr = await gRes.json().catch(() => ({}));
                  lastApiError = gErr.error?.message || `HTTP ${gRes.status} ${gRes.statusText}`;
                }
              } catch (e) {
                lastApiError = e.message;
              }
            }
          }
        } else {
          lastApiError = "Nenhuma Chave de API Gemini informada para a geração por IA.";
        }

        // Se a IA falhou e o usuário solicitou IA, reporta o erro real da API
        if (!imgBuffer) {
```

## POST /sprites/generate-ai (L4921-L5015)

```js
  router.post("/sprites/generate-ai", checkAdminAuth, async (req, res) => {
    try {
      const { prompt, category, targetKey, refImage, apiKey } = req.body;
      const key = (targetKey || `ai_${category || "monster"}_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const effectiveApiKey = apiKey || process.env.GEMINI_API_KEY || "AQ.Ab8RN6IZYE2vTp37lBnMKp5wIxUtEzaIvEiFqzMiMvfMicOUzg";

      const tmpDir = path.join(rootDir, "scratch");
      if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

      let inputImagePath = "";
      if (refImage && refImage.startsWith("data:image")) {
        const b64 = refImage.replace(/^data:image\/\w+;base64,/, "");
        inputImagePath = path.join(tmpDir, `ref_${Date.now()}.png`);
        fs.writeFileSync(inputImagePath, Buffer.from(b64, "base64"));
      }

      // 1. Tenta analisar com Gemini 3.8 Flash para enriquecer os detalhes
      let aiDescription = "";
      try {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${effectiveApiKey}`;
        const parts = [{ text: `Você é um diretor de arte de The Witcher MMORPG 2D Pixel Art. Crie orientações concisas de pixel art em 2 frases para uma criatura/herói: "${prompt || "Monstro de Teméria"}".` }];
        
        const gRes = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }] })
        });
        if (gRes.ok) {
          const gData = await gRes.json();
          aiDescription = gData.candidates?.[0]?.content?.parts?.[0]?.text || "";
        }
      } catch (gErr) {
        console.warn("[Gemini AI] Aviso ao consultar Gemini:", gErr.message);
      }

      // 2. Se nenhuma imagem foi enviada, usa um template base procedural ou existente para sintetizar
      if (!inputImagePath) {
        const fallbackSource = category === "hero" 
          ? path.join(rootDir, "public", "sprites_padronizados", "geralt.png")
          : path.join(rootDir, "public", "sprites_padronizados", "endriuga.png");
        inputImagePath = fallbackSource;
      }

      const outDir = path.join(rootDir, "public", "sprites_padronizados");
      if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
      const outputPath = path.join(outDir, `${key}.png`);

      // 3. Executa o processador Python de Pixel Art em fila de concorrência 1 com timeout (Item 2.11)
      const scriptPath = path.join(rootDir, "src", "tools", "ai_sprite_processor.py");
      await runHeavyTask(() => execFileAsync("python", [scriptPath, inputImagePath, outputPath, category || "monster"], { timeout: 45000 }));

      const generatedBuffer = fs.readFileSync(outputPath);
      const base64Out = `data:image/png;base64,${generatedBuffer.toString("base64")}`;

      // Fase 2 (Item 2.10): Não grava mais na tabela `assets`; envia para R2 (ou local) e registra em media_manifest
      const uploaded = await saveUploadedMedia({
        subdir: "sprites",
        filename: `${key}.png`,
        buffer: generatedBuffer,
        contentType: "image/png"
      });
      const finalUrl = uploaded.storage === "r2" ? uploaded.url : `/sprites_padronizados/${key}.png`;
      await upsertMediaManifest({
        key,
        category: "spritesheet",
        url: finalUrl,
        storage: uploaded.storage,
        width: 128,
        height: 192
      });

      res.json({
        ok: true,
        key,
        url: finalUrl,
        storage: uploaded.storage,
        warning: uploaded.warning || null,
        base64Data: base64Out,
        aiDescription,
        message: `Sprite '${key}' gerado e padronizado com sucesso com IA!`
      });
    } catch (err) {
      console.error("[Gemini AI] Erro ao gerar sprite:", err);
      res.status(500).json({ ok: false, error: err.message });
    }
  });

  // 11.6 EXCLUIR SPRITE (DELETE /sprites/:key) — Blindado contra path traversal
  router.delete("/sprites/:key", checkAdminAuth, async (req, res) => {
    try {
      const rawKey = req.params.key;
      if (!rawKey || rawKey.includes("..") || rawKey.includes("/") || rawKey.includes("\\")) {
        return res.status(400).json({ ok: false, error: "Chave de sprite inválida." });
      }
      const cleanKey = sanitizeSafeKey(rawKey, "");
```

