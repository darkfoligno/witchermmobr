# Pendências Não-Bloqueantes — Pós-Fase 4

Itens observados durante a execução da Fase 4 que **não quebram o jogo nem o `/admin`** e podem ser endereçados em ciclos futuros:

1. **4A-2 (Modularização complementar de `public/js/admin.js`):**
   - Já extraídos 10 módulos ES sob `public/js/admin/` (`ui.js`, `switchesVarsTab.js`, `spriteManagerTab.js`, `animationsTab.js`, `worldBossesUsersTab.js`, `bestiaryQuestsTab.js`, `npcsTab.js`, `gmTab.js`, `statesTab.js`, `aiAssistantTab.js`).
   - O editor de mapas/tilesets/monstros/itens/heróis (~8.9k linhas) permanece no entrypoint `public/js/admin.js`; pode ser fatiado em `mapEditor.js`, `monstersTab.js`, `itemsSkillsTab.js` e `heroesTab.js` oportunamente sem pressa.
   - Os 62 warnings residuais de `no-unused-vars` do ESLint (0 erros) são em sua maioria variáveis de estado interno do editor de mapas.

2. **4C (Expansão de Estados em Skills/Monstros):**
   - `status_effects` já é carregado em `GameData.statusEffects` e consumido por `Player.takeDamage` (`iron_skin`, `dwarf_fury`), com CRUD completo no `/admin`.
   - Próximo passo opcional: migrar DoTs/CCs de monstros (`Monster.js`) e skills individuais para ler `tick_ms`/`dot_damage`/`speed_mult` direto de `gameData.getStatusEffect(id)` quando novas skills forem criadas.

3. **4E (Integração opcional com provedor LLM externo):**
   - O serviço `src/services/aiAssistant.js` respeita `AI_ENABLED=false` por padrão e opera com rascunhos estruturados validados por Zod + Aplicar + Desfazer 100% offline/localhost.
   - Quando o projeto ativar `AI_ENABLED=true` com `GEMINI_API_KEY`, conectar a chamada HTTP ao modelo Gemini reutilizando os prompts salvos em `docs/ai_prompts_legados.md`.

4. **4D (Overlay F9 em movimento contínuo):**
   - A tecla `F9` (exclusiva `isAdmin`) desenha a grade de colisão HD e o círculo do jogador sob demanda; opcionalmente pode atualizar o texto de coordenadas a cada frame dentro de `GameScene.update()`.

5. **Limpeza HD (Etapa 6 — Campos ainda não lidos pelo motor):**
   - `hero_classes.initial_equipment`: salvo no banco e editável no `/admin`, mas ainda não equipado automaticamente na criação de personagem.
   - `items.stat_bonus` (`magic_atk`, `magic_def`, `res_debuff`, `res_crit`): gravados no JSON `stat_bonus`, mas `Player.js` atualmente soma apenas `attack`, `defense`, `hp` e `energy`.
   - Handler de `#modal-upload-hd-map`: ainda reside em `public/js/admin/npcsTab.js:775-846` (funcional; mover para módulo de mapas quando fatiar `admin.js`).
   - `#modal-full-map-bg` / `POST /maps/upload-parallax`: mantido opcionalmente para eventual uso futuro de `overlayImage` (0 dos 3 mapas atuais usam `overlayImage`).
