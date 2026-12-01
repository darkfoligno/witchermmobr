# Manual Técnico Oficial: Padronização de Assets & Diretrizes para IA (The Witcher MMORPG)

> [!IMPORTANT]
> Este documento consolida a arquitetura completa do cliente Phaser 3, rotas do servidor e banco de dados do MMORPG após a refatoração híbrida de mapas e suporte mobile. Todas as dimensões, proporções, ordens de animação, paletas de cores e gabaritos aqui especificados são os padrões nativos utilizados pelo jogo.

---

## 1. Arquitetura Híbrida de Mapas & Cenários

O motor possui suporte nativo a dois modos de renderização através do campo `renderMode`: `"parallax"` e `"tilemap"`.

```
Hierarquia de Profundidade (Phaser Depths):
+-------------------------------------------------------------+
|  Profundidade 60000 : Textos Flutuantes (Dano, Cura, Level) |
|  Profundidade 50000 : Camada Superior (Telhados, Copas)     |
|  Profundidade 100+Y : Entidades (Jogadores, Monstros, NPCs)  |
|  Profundidade (E+5) : Efeitos Visuais & Magias (VFX)        |
|  Profundidade 0..10 : Solo, Calçamento e Parallax de Fundo  |
+-------------------------------------------------------------+
```

### 1.1 Modo `"parallax"` (Padrão para Criação em IA / SD.Next / Flux / Midjourney)
Uma imagem completa é desenhada/pintada como solo, com camada superior opcional para telhados e copas de árvores.

- **Formato Recomendado**: **`.webp`** (lossless ou qualidade 92+). O cliente carrega `.webp` prioritariamente com fallback transparente para `.png`/`.jpeg`.
- **Grade de Colisão**: Estritamente em células de **`32 × 32 px`** (`0` = livre, `1` = colisão) via matriz JSON.
- **Proteção WebGL Mobile (Anti-Crash)**:
  - Dispositivos mobile frequentemente possuem `MAX_TEXTURE_SIZE = 2048`.
  - O motor do cliente Phaser 3 fatia dinamicamente texturas maiores que 2048px em blocos seguros de **`1024 × 1024 px`** via canvas, evitando *Context Lost* e vazamento de memória.
- **Resoluções Padronizadas para Mapas Parallax**:

| Tipo de Ambiente | Dimensões (Pixels) | Grade de Tiles ($32\text{px}$) | Chunks WebGL Mobile | Exemplo no Jogo |
| :--- | :--- | :--- | :--- | :--- |
| **Arena / Dungeon / Interior Pequeno** | `896 × 512 px` | $28 \times 16$ tiles | Textura única | Torre em Ruínas |
| **Interior / Taberna / Castelo** | `1024 × 1024 px` | $32 \times 32$ tiles | Textura única | Vizima Interior |
| **Vila / Acampamento / Posto Avançado** | `1280 × 960 px` | $40 \times 30$ tiles | Textura única | Kaer Morhen Pátio |
| **Região Aberta / Pântano / Bosque** | `2048 × 1536 px` | $64 \times 48$ tiles | Textura única ($2048\text{px}$) | Pomar Branco |
| **Capital Real / Fortaleza / Grande Mapa** | `2400 × 1792 px` | $75 \times 56$ tiles | Fatiado em $3 \times 2$ chunks de 1024px | Kaer Morhen 2400 |
| **Mundo Aberto Expandido** | `3072 × 2048 px` | $96 \times 64$ tiles | Fatiado em $3 \times 2$ chunks de 1024px | Grande Continente |

- **Estrutura de Camadas**:
  1. **Ground (`backgroundImage`)**: `depth: 0` a `10` — Solo, calçamento, terra batida, água, grama e penhascos.
  2. **Collision**: Matriz binária carregada no backend/cache JSON.
  3. **Overlay (`overlayImage`)**: `depth: 50000` — PNG/WEBP com fundo 100% transparente para telhados e copas (garante que entidades no chão nunca apareçam por cima do telhado).

### 1.2 Modo `"tilemap"` (Tiled JSON / LDtk)
- Camadas obrigatórias exportadas:
  - `Ground`: Camada base de chão (`depth: 1`).
  - `Decor`: Decorações e elementos de terreno (`depth: 3`).
  - `Collision`: Camada de blocos de colisão 32x32px.
  - `Overlay`: Telhados e copas (`depth: 50000`).
- Tilesets suportados: `bq_tiles` (32x32), `witcher_base` (32x32) e `vizima_base` (32x32).

### 1.3 Anti-Memory Leak ao Trocar de Mapa
- Ao transicionar entre mapas, o motor executa descarregamento automático via `this.textures.remove(...)` e destruição de camadas de imagens antigas, prevenindo acúmulo de texturas de alta resolução no WebGL.

---

## 2. Spritesheets de Personagens e Monstros (Characters & Creatures)

### 2.1 Padrão PixelLab Oficial dos Heróis: 4×4 Spritesheet (`48 × 48 px` por Frame)
Este é o formato nativo gerado no PixelLab dos 9 heróis canônicos (Geralt, Ciri, Yennefer, Triss, Keira, Lambert, Eskel, Zoltan, Dandelion) localizados em `/sprites_padronizados/`:

- **Dimensão Total da Imagem**: **`192 × 192 px`**
- **Colunas e Linhas**: **4 Colunas $\times$ 4 Linhas**
- **Dimensão de Cada Frame**: **`48 px` de largura $\times$ `48 px` de altura**
- **Distribuição de Direções (por Linha)**:
  - **Linha 0** ($Y: 0 \to 48$): **Baixo / Frente (Sul / `south.png`)**
  - **Linha 1** ($Y: 48 \to 96$): **Esquerda (Oeste / `west.png`)**
  - **Linha 2** ($Y: 96 \to 144$): **Direita (Leste / `east.png`)**
  - **Linha 3** ($Y: 144 \to 192$): **Cima / Costas (Norte / `north.png`)**
- **Ciclo de Animação de Passos (Walk & Idle)**:
  - Colunas 0 $\to$ 1 $\to$ 2 $\to$ 3: Preenchidas com o frame da direção correspondente para manter transições suaves até a inclusão dos ciclos completos de passos.
- **Ponto de Ancoragem (Origin)** no Phaser: `setOrigin(0.5, 1.0)` (centro horizontal, base nos pés do personagem no chão).
- **Y-Sorting Dinâmico**: A profundidade de renderização da entidade é calculada a cada frame como:
  $$\text{depth} = 100 + \lfloor y \rfloor$$
  As barras de HP e rótulos de nome usam $\text{depth} + 1$.

```
+-------------------+-------------------+-------------------+-------------------+
|  Down - Frame 0   |  Down - Frame 1   |  Down - Frame 2   |  Down - Frame 3   | (Linha 0: 48x48)
+-------------------+-------------------+-------------------+-------------------+
|  Left - Frame 0   |  Left - Frame 1   |  Left - Frame 2   |  Left - Frame 3   | (Linha 1: 48x48)
+-------------------+-------------------+-------------------+-------------------+
|  Right - Frame 0  |  Right - Frame 1  |  Right - Frame 2  |  Right - Frame 3  | (Linha 2: 48x48)
+-------------------+-------------------+-------------------+-------------------+
|   Up - Frame 0    |   Up - Frame 1    |   Up - Frame 2    |   Up - Frame 3    | (Linha 3: 48x48)
+-------------------+-------------------+-------------------+-------------------+
<-------------------------------- 192 px --------------------------------------->
```

### 2.2 Padrão Secundário para Monstros: 4×4 Spritesheet (`32 × 48 px`) ou 3×4 RPG Maker
Monstros e criaturas menores usam `128 × 192 px` (4x4 de 32x48) ou `96 × 128 px` (3x4):
- Tamanhos Suportados:
  - `96 × 128 px`: 3 colunas $\times$ 4 linhas de **`32 × 32 px`**
  - `96 × 192 px`: 3 colunas $\times$ 4 linhas de **`32 × 48 px`**
  - `144 × 192 px`: 3 colunas $\times$ 4 linhas de **`48 × 48 px`**
  - `384 × 256 px`: Folha com 8 personagens ($12 \times 8$ frames de $32 \times 32$)
- **Animação Ping-Pong**: Colunas `[0, 1, 2, 1]` — Frame parado na **Coluna 1 (Meio)**.

### 2.3 Monstros Gigantes e Chefes (Bosses / World Bosses)
Para criaturas volumosas (Golens, Grifos, Leshens, Dragões), use a grade $4 \times 4$ expandida proporcionalmente:
- **`64 × 64 px` por frame**: Tamanho total da imagem = **`256 × 256 px`**
- **`64 × 96 px` por frame**: Tamanho total da imagem = **`256 × 384 px`**
- **`96 × 96 px` por frame**: Tamanho total da imagem = **`384 × 384 px`**

---

## 3. Efeitos Visuais de Magias e Habilidades (VFX Animations)

As animações de combate (Sinais de Aard, Quen, Igni, Yrden, Axii, cortes de espada e magias arcanas) seguem a padronização:

- **Largura Fixa da Imagem**: **`960 px`**
- **Colunas**: **5 colunas fixas**
- **Tamanho de Cada Frame**: **`192 × 192 px`**
- **Altura Total da Folha (conforme número de frames)**:
  - 5 frames (1 linha): `960 × 192 px`
  - 10 frames (2 linhas): `960 × 384 px` *(padrão da maioria das habilidades)*
  - 15 frames (3 linhas): `960 × 576 px`
  - 20 frames (4 linhas): `960 × 768 px`
  - 25 frames (5 linhas): `960 × 960 px`
  - 30 frames (6 linhas): `960 × 1152 px`
- **Profundidade Dinâmica (Depth)**: $(\text{alvo.depth}) + 5$.
- **Fundo**: 100% transparente (RGBA).

---

## 4. Diretrizes e Responsividade Mobile

### 4.1 Viewport e Bloqueio de Gestos
- Meta tag: `<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">`.
- Bloqueio estrito de gestos indesejados no canvas:
  ```css
  touch-action: none !important;
  overscroll-behavior: none !important;
  user-select: none !important;
  -webkit-user-select: none !important;
  -webkit-touch-callout: none !important;
  -webkit-tap-highlight-color: transparent !important;
  ```

### 4.2 Controles Touch Ergonômicos
- **Joystick Virtual**:
  - Zona morta (*deadzone*) de `8px` para evitar desvios involuntários ao apoiar o polegar.
  - *Throttling* de emissão a cada `60ms` para otimizar a taxa de pacotes no Socket.io sem perda de responsividade.
- **Botões de Ação**:
  - Alvos de toque com no mínimo `44 × 44 px` a `48 × 48 px`.
  - Botão de Ataque Básico centralizado no medalhão (48x48px).
  - 5 botões de habilidades nos vértices do pentágono.
  - Botão rápido de Poção (`🧪`) e Interagir (`✋` / Espaço).
- **Tap-to-Target (Toque no Monstro)**:
  - Tocar diretamente em um monstro ou NPC seleciona o alvo prioritariamente, desenhando o anel rúnico sem emitir clique de movimento no chão.
- **Zoom Dinâmico Mobile**:
  - Em telas móveis, o zoom inicial da câmera ajusta-se automaticamente para `1.6x` ou `1.8x` para garantir legibilidade dos sprites `32x48`.
- **Aviso de Orientação**:
  - Banner discreto orientando a virar o aparelho para modo paisagem (horizontal) quando detectada orientação retrato.

---

## 5. Molduras de Interface (HUD & Wheel)

- **Moldura Principal da HUD (`hud_witcher_v2.png`)**:
  - Resolução Nativa: **`3168 × 1344 px`** (Aspect ratio $\approx 2.357:1$).
  - Centro do Medalhão: `(cx=580.5, cy=570.8)`.
  - Arco Curvo de Mana/Vigor: `M 85 887 A 588 588 0 0 0 934 1040` (`stroke-width: 96px`).
- **Roda de Habilidades / Sinais (`Roda HUD Fantasia Medieval.png`)**:
  - Resolução Nativa: **`480 × 480 px`** (circular, com 6 compartimentos radiais a cada $60^\circ$).

---

## 6. Paleta de Cores Oficial (The Witcher 3 Dark Aesthetic)

```
[#0d0c0b]  Obsidiana Escura (Fundo dos Modais / Carvão Translúcido)
[#1a1614]  Couro Rústico / Slots Inativos do Alforje
[#3d2a14]  Bronze Envelhecido / Divisórias
[#8c734b]  Ouro Envelhecido (Borda Fina dos Modais e Slots)
[#c89b3c]  Ouro Nobre / Títulos em Fonte Cinzel
[#ffd700]  Ouro Puro / Destaque de Seleção / Itens Lendários
[#f0e6d2]  Pergaminho Claro / Texto Principal
[#a89f91]  Prata Oxidada / Textos Secundários e Tooltips
```

### Cores de Recursos, Magias e Estados:

| Função / Elemento | Código Hexadecimal | Aplicação |
| :--- | :--- | :--- |
| **Vida (HP / Sangue)** | `#c51414` / `#7a0606` / `#ff4d4d` | Barra de HP, Sangramento e Fúria |
| **Vigor / Energia (Bruxo)** | `#ffd700` / `#d69e2e` / `#744210` | Barra de Vigor e Sinais de Bruxo |
| **Caos / Mana (Feiticeiras)** | `#c084fc` / `#8a2be2` / `#581c87` | Barra de Mana da Yennefer / Triss |
| **Veneno / Toxicidade** | `#4ade80` / `#16a34a` / `#14532d` | Alquimia e Poções |
| **Gelo / Arcano** | `#2dd4bf` / `#0d9488` / `#134e4a` | Efeitos de Congelamento e Magia Branca |
