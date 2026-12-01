# 🐺 The Witcher MMO 2D - Pixel Art

MMO 2D retrô ambientado no universo The Witcher, com suporte para até **100 jogadores simultâneos**, renderização nítida em pixel art (Phaser 3) e **loop de jogo autoritativo no servidor** (Node.js + Socket.io) integrado ao banco de dados **Turso** (`@libsql/client`).

---

## 🏛️ Arquitetura do Sistema

- **Frontend:** Phaser 3 (HTML/JS) com `pixelArt: true`, interpolação `nearest-neighbor` e câmera suave.
- **Backend:** Node.js, Express e Socket.io com loop autoritativo rodando a **20 Hz (50ms por tick)**.
  - Validação estrita de movimento e anti-speedhack no servidor.
  - Controle autoritativo de recargas (cooldowns) e energia.
  - Máquina de estados FSM para IA dos monstros (Idle, Chase, Attack, Returning, Dead).
  - Cálculo de dano, armadura, chance de acerto crítico e geração de drops no solo.
- **Banco de Dados:** **Turso (libSQL / SQLite na nuvem)** sem uso de Supabase ou Render.
  - Compatível nativamente com conexão local (`file:./database/local.db`) ou nuvem (`libsql://seu-banco.turso.io`).

---

## 🧙‍♂️ As 9 Classes / Heróis Canônicos

O jogo proíbe heróis genéricos e restringe a criação estritamente às 9 lendas do lore:

| Herói | Título / Arquétipo | Destaques de Habilidades |
|---|---|---|
| **Geralt** | *O Lobo Branco* (Bruxo Combatente) | Ataque de Prata, Sinal Aard (repulsão), Sinal Quen (escudo), Sinal Igni (fogo em leque) e **Meditar** (cura total fora de combate). |
| **Triss** | *A Décima Quarta da Colina* (Maga Piromante / Suporte) | Bola de Fogo de longo alcance, Chuva de Meteoros, Graça Curativa em área e Inferno Alquímico. |
| **Ciri** | *Senhora do Espaço e Tempo* (Assassina Glass Cannon) | Corte Zireael, **Lampejo (Blink)** instantâneo, Distorção Temporal (+50% vel / 100% crit) e Chacina Dimensional (5 golpes). |
| **Yennefer** | *A Feiticeira do Caos* (Arquimaga Elemental) | Raio de Alzur perfurante, Tempestade de Eletricidade, Escudo de Corvos do Caos e Portal do Caos. |
| **Keira** | *Conselheira Real* (Maga de Controle e Utilidade) | Dardo Sílfide, Prisão de Vinhas Místicas (enraizamento em área), Nuvem de Ilusão e Cataclismo de Luz. |
| **Dandelion** | *O Mestre Trovador* (Bardo de Buffs/Debuffs) | Balada Cortante, Inspiração do Lobo (+30% vel. ataque/movimento), Sátira Desconcertante (debuff) e Ópera da Vitória (cura moral). |
| **Lambert** | *O Bruxo Cínico* (Bruxo Ranged / Besta) | Disparo Perfurante de Besta, Chuva de Virotes Estilhaçantes, Sinal Yrden de Armadilha (lentidão 50%) e Bomba Vento do Norte (congelamento). |
| **Eskel** | *O Bruxo Alquimista* (Bruxo Tanque / Defensivo) | Golpe com Pomo, Elixir Andorinha & Pele de Ferro (alta regeneração + armadura), Heliotropo/Provocação e Sinal Axii em Massa (atordoamento). |
| **Zoltan** | *Veterano de Mahakam* (Guerreiro Anão Tanque) | Machadada Hendykiana (dano contundente), Grito de Guerra (lentidão), Sorte de Taberna (dobra chance de drop e crítico) e Redemoinho de Machado. |

---

## 📁 Estrutura de Pastas

```
D:\witchermmo\
├── .env                  # Variáveis de ambiente ativas
├── .env.example          # Exemplo de configuração
├── package.json          # Dependências do projeto
├── README.md             # Documentação completa
├── database/
│   ├── schema.sql        # Schema completo com 11 tabelas e índices
│   └── seed.js           # Script de migração e dados iniciais
├── src/
│   ├── server.js         # Entry point do servidor HTTP e WebSocket
│   ├── config/
│   │   └── config.js     # Configurações globais e limites
│   ├── db/
│   │   └── client.js     # Conexão com o Turso (@libsql/client)
│   ├── game/
│   │   ├── GameEngine.js # Loop de jogo autoritativo (20 Hz)
│   │   ├── Player.js     # Entidade do jogador com validação
│   │   ├── Monster.js    # FSM e IA dos monstros
│   │   ├── CombatSystem.js # Execução e cálculo de habilidades
│   │   ├── LootSystem.js   # Sistema de drops e coleta
│   │   ├── MapManager.js   # Gerenciamento de mapas e spawns
│   │   └── data/
│   │       ├── heroes.js   # Atributos e lore dos 9 heróis
│   │       ├── skills.js   # Dados das habilidades
│   │       ├── monsters.js # Bestiário de monstros
│   │       └── items.js    # Tabela de itens e consumíveis
│   └── network/
│       └── socketHandlers.js # Handlers de rede e validação
├── public/
│   ├── index.html        # Página principal e UI overlay
│   ├── css/
│   │   └── style.css     # Estilos medievais góticos
│   ├── js/
│   │   ├── main.js       # Inicialização do cliente
│   │   ├── config.js     # Configuração do Phaser 3 (pixel art)
│   │   ├── scenes/
│   │   │   ├── BootScene.js  # Pré-carregamento e animações 4x4
│   │   │   └── GameScene.js  # Renderização do mundo e interpolação
│   │   └── ui/
│   │       └── UIManager.js  # Gerenciamento de DOM, HUD e Chat
│   └── sprites_padronizados/ # Spritesheets 128x192 em 4x4 (32x48 por célula)
│       ├── geralt.png
│       ├── triss.png
│       ├── ciri.png
│       ├── yennefer.png
│       ├── keira.png
│       ├── dandelion.png
│       ├── lambert.png
│       ├── eskel.png
│       ├── zoltan.png
│       └── canoleta.png
```

---

## 🚀 Como Executar

### 1. Inicializar o Banco de Dados (Turso / libSQL)
Execute a migração com o script de seed:
```bash
npm run db:init
```

### 2. Iniciar o Servidor
```bash
npm start
```
Ou em modo de desenvolvimento com hot-reload:
```bash
npm run dev
```

### 3. Acessar o Jogo
Abra o navegador em:
```
http://localhost:3000
```
- Você pode criar uma conta nova ou usar a conta demo criada pelo seed:
  - **Usuário:** `bruxo`
  - **Senha:** `witcher123`
