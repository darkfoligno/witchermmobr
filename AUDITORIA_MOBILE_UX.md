# AUDITORIA MOBILE UX & LAYOUT RESPONSIVO (`844x390` Paisagem & `390x844` Retrato)
> Inspeção visual + medição real de bounding boxes em `http://localhost:3000` (100% somente leitura; **zero alterações no código**).

## 1. Capturas Salvas (`D:\witchermmo\prints_mobile\`)
1. `01_selecao_mobile_retrato.png` — Tela de Seleção de Personagem (`390x844` Retrato).
2. `02_hud_jogo_paisagem.png` — Mapa/HUD em jogo com controles touch (`844x390` Paisagem).
3. `03_inventario_mapa_mobile.png` — Modal de Inventário `[I]` aberto no mobile.
4. `04_combate_missao_mobile.png` — Combate (skill ativada) + Rastreador de Missão (`844x390` Paisagem).

---

## 2. Sobreposições de HUD & Layout Quebrado
| Tela / Viewport | Problema Detectado | Medição Real | Gravidade |
| :--- | :--- | :--- | :---: |
| **Seleção (`390x844`)** | Título `SELEÇÃO DE PERSONAGEM` sobrepõe o botão `← Trocar Conta` | `h1` termina em `x:377px` e botão inicia em `x:265px` (~112px de sobreposição) | ❌ CRÍTICO |
| **Seleção (`390x844`)** | Painel de detalhes do herói (`ENTRAR NO CONTINENTE`) não empilha em coluna única e estoura largura da tela | Layout força largura desktop (`x:461, w:758px`) em tela de `390px` | ❌ CRÍTICO |
| **HUD Paisagem (`844x390`)** | `#btn-toggle-top-menu` (`▼ Mostrar Menus`) cortado na borda superior da tela | `y: -2px` (`78x13px`) | ⚠️ ALTO |
| **HUD Paisagem (`844x390`)** | `#tw3-skills-wheel` encosta/sobrepõe `#btn-toggle-hotbar` e envolve o botão central `#btn-sword-steel` | Roda `116x116px` em `(723,269)` encostando em `(771,258)` | ⚠️ MÉDIO |
| **HUD Retrato (`390x844`)** | Aviso `📱 Gire o aparelho para o modo paisagem...` sobrepõe a barra de HP, `#btn-switch-hero` e `#btn-toggle-top-menu` | `#btn-toggle-top-menu` `(179,6)` sobrepõe `#btn-switch-hero` `(195,18)` em `16x10px` | ❌ CRÍTICO |

---

## 3. Botões Pequenos Demais (`< 40px` — Abaixo do Mínimo Touch de `44px`)
Em `844x390` (Mobile Paisagem), **todos os 5 botões de HUD visíveis + todos os 8 slots da roda de skills** estão abaixo de `40px`:

| Elemento | Dimensão Medida (`844x390`) | Mínimo Recomendado | Diagnóstico |
| :--- | :---: | :---: | :--- |
| `#btn-switch-hero` (`🔄 Trocar`) | **`34×9px`** | `44×44px` | Praticamente inclicável no dedo |
| `#btn-toggle-hotbar` (`▼`) | **`20×11px`** | `44×44px` | Alvo minúsculo acima da roda de skills |
| `#btn-toggle-top-menu` (`▼ Mostrar Menus`) | **`78×13px`** | `44×44px` | Altura de 13px + cortado no topo (`y: -2`) |
| `#btn-sword-steel` (`⚔️ RÁPIDO`) | **`26×26px`** | `48×48px` | Botão principal de ataque básico pequeno demais |
| `#btn-mobile-chat-open` (`💬`) | **`32×32px`** | `44×44px` | Abaixo do mínimo touch |
| 8 Slots da Roda de Skills (`1`–`8`) | **`35×35px`** cada | `44×44px` | Risco alto de erro de toque (miss-click) em combate |
| Seleção (`ENTRAR NO CONTINENTE` / `← Trocar Conta`) | **`34px`** altura | `44px` altura | Encolhem quando o painel de detalhes estoura o grid |

---

## 4. Textos Cortados, Comprimidos & Overflow de Modais
- **Modal de Inventário (`[I]`) (`03_inventario_mapa_mobile.png`):** `#modal-inventory .modal-window.inventory-modal-w` usa dimensões fixas de **`720×559px`**, excedendo a altura de `390px` do Mobile Paisagem em **`+169px`** (força fallback de viewport desktop e expõe chat/botões de desktop atrás). Precisa de `max-width: 96vw; max-height: 92vh; overflow-y: auto;`.
- **Rastreador de Missão (`#quest-tracker`):** comprimido em **`101×137px`** (conteúdo interno `79×122px`), espremendo descrições longas em múltiplas linhas minúsculas ilegíveis no celular. Ideal: modo colapsado por padrão no mobile ou apenas título + progresso (`0/5`).
- **Nameplate de NPC (`VES`):** sobrepõe visualmente a borda inferior de `.player-hud-frame` quando próximo ao canto superior esquerdo.

---

## 5. Joystick Virtual, Roda de Skills & Performance no Celular
- **Canvas & Escala (`✅ OK`):** o canvas principal preenche exatamente `844×390px` (`0,0`) sem barra de rolagem indesejada no gameplay base; o minimapa radar fica em `46×46px` no canto superior direito.
- **Joystick Virtual (`⚠️ PEQUENO EM PAISAGEM`):** `#joystick-zone` mede **`65×65px`** (thumb `37×37px`) em `844x390` — confortável em Retrato (`90×90px`), mas pequeno demais para o polegar em Paisagem (recomendado `96–110px` com thumb `44–48px`).
- **Roda de Skills (`⚠️ APERTADA`):** `#tw3-skills-wheel` (`116×116px`) agrupa 8 botões de `35×35px` + ataque central de `26×26px` num raio apertado. Em Paisagem, aumentar o container para `156–170px` (com ataque básico `48×48px` e skills `42–44px`) elimina miss-clicks.
- **Performance no Celular (`⚠️ PONTOS DE ATENÇÃO`):**
  - Loop de rede do servidor a 20 Hz + renderização Canvas 2D inteira (`844×390`) é leve em resolução CSS 1x, mas em celulares com `devicePixelRatio` 3x (iPhone/Android OLED) o canvas pode consumir 9x mais pixels se não limitar `dpr <= 1.5` ou `2`.
  - Manter o aviso de modo retrato como overlay modal centralizado (em vez de banner flutuando sobre o HUD) evita sobreposição e reduz repaints.

---

## 6. Prioridades Recomendadas (Quando For Corrigir)
1. **P0 — Seleção de Personagem (`390x844`):** empilhar lista + detalhes em `flex-direction: column` no mobile e afastar `← Trocar Conta` do `<h1>`.
2. **P0 — Modais Responsivos (`#modal-inventory`, Mapa `[M]`):** substituir `720×559px` fixo por `max-width: 96vw; max-height: 90dvh; overflow-y: auto`.
3. **P0 — Alvos Touch (`>= 44px`):** ampliar `#joystick-zone` (`100px`), `#btn-sword-steel` (`48px`), slots de skill (`42–44px`), `#btn-switch-hero`, `#btn-toggle-top-menu` (`top: 6px`), `#btn-mobile-chat-open` e `#btn-toggle-hotbar`.
4. **P1 — `#quest-tracker` & Aviso Retrato:** colapsar `#quest-tracker` no mobile (exibindo apenas título + contador) e centralizar o aviso de rotação sem colidir com a barra de HP.
