import { db } from "../src/db/client.js";

async function setup() {
  console.log("Configurando suporte a Curvas RPG Maker na tabela hero_classes...");
  
  // 1. Tenta adicionar as colunas exp_curve e stat_curves
  try {
    await db.execute(`ALTER TABLE hero_classes ADD COLUMN exp_curve TEXT DEFAULT '{"base":30,"extra":20,"accA":30,"accB":30}'`);
    console.log("Coluna exp_curve adicionada com sucesso.");
  } catch (e) {
    console.log("Coluna exp_curve já existe ou erro ignorável:", e.message);
  }

  try {
    await db.execute(`ALTER TABLE hero_classes ADD COLUMN stat_curves TEXT DEFAULT '{}'`);
    console.log("Coluna stat_curves adicionada com sucesso.");
  } catch (e) {
    console.log("Coluna stat_curves já existe ou erro ignorável:", e.message);
  }

  // 2. Define curvas padrão RPG Maker para cada herói clássico
  const defaultCurves = {
    geralt: {
      exp: { base: 30, extra: 20, accA: 30, accB: 30 },
      stats: {
        hp: { val1: 520, val99: 5800, gamma: 1.05 },
        energy: { val1: 200, val99: 1800, gamma: 1.0 },
        physAtk: { val1: 52, val99: 510, gamma: 1.05 },
        magicAtk: { val1: 35, val99: 380, gamma: 1.1 },
        physDef: { val1: 24, val99: 260, gamma: 1.0 },
        magicDef: { val1: 20, val99: 230, gamma: 1.0 },
        speed: { val1: 125, val99: 185, gamma: 0.95 }
      }
    },
    ciri: {
      exp: { base: 28, extra: 18, accA: 32, accB: 28 },
      stats: {
        hp: { val1: 460, val99: 5100, gamma: 1.0 },
        energy: { val1: 220, val99: 2100, gamma: 1.0 },
        physAtk: { val1: 56, val99: 540, gamma: 1.1 },
        magicAtk: { val1: 42, val99: 460, gamma: 1.15 },
        physDef: { val1: 18, val99: 210, gamma: 0.95 },
        magicDef: { val1: 22, val99: 260, gamma: 1.05 },
        speed: { val1: 135, val99: 210, gamma: 1.0 }
      }
    },
    triss: {
      exp: { base: 26, extra: 22, accA: 28, accB: 32 },
      stats: {
        hp: { val1: 410, val99: 4300, gamma: 0.95 },
        energy: { val1: 260, val99: 2600, gamma: 1.1 },
        physAtk: { val1: 28, val99: 260, gamma: 0.9 },
        magicAtk: { val1: 62, val99: 640, gamma: 1.2 },
        physDef: { val1: 15, val99: 180, gamma: 0.9 },
        magicDef: { val1: 28, val99: 320, gamma: 1.15 },
        speed: { val1: 120, val99: 175, gamma: 0.95 }
      }
    },
    yennefer: {
      exp: { base: 28, extra: 24, accA: 30, accB: 30 },
      stats: {
        hp: { val1: 430, val99: 4500, gamma: 0.95 },
        energy: { val1: 280, val99: 2800, gamma: 1.15 },
        physAtk: { val1: 30, val99: 270, gamma: 0.9 },
        magicAtk: { val1: 65, val99: 680, gamma: 1.25 },
        physDef: { val1: 16, val99: 190, gamma: 0.9 },
        magicDef: { val1: 30, val99: 340, gamma: 1.2 },
        speed: { val1: 122, val99: 180, gamma: 0.95 }
      }
    },
    dandelion: {
      exp: { base: 25, extra: 15, accA: 25, accB: 25 },
      stats: {
        hp: { val1: 440, val99: 4600, gamma: 1.0 },
        energy: { val1: 240, val99: 2200, gamma: 1.05 },
        physAtk: { val1: 36, val99: 340, gamma: 1.0 },
        magicAtk: { val1: 45, val99: 480, gamma: 1.1 },
        physDef: { val1: 20, val99: 220, gamma: 1.0 },
        magicDef: { val1: 24, val99: 280, gamma: 1.05 },
        speed: { val1: 130, val99: 195, gamma: 1.0 }
      }
    },
    zoltan: {
      exp: { base: 32, extra: 22, accA: 30, accB: 30 },
      stats: {
        hp: { val1: 580, val99: 6600, gamma: 1.1 },
        energy: { val1: 180, val99: 1500, gamma: 0.95 },
        physAtk: { val1: 58, val99: 560, gamma: 1.1 },
        magicAtk: { val1: 20, val99: 200, gamma: 0.85 },
        physDef: { val1: 30, val99: 340, gamma: 1.15 },
        magicDef: { val1: 18, val99: 200, gamma: 0.9 },
        speed: { val1: 115, val99: 160, gamma: 0.9 }
      }
    },
    eskel: {
      exp: { base: 30, extra: 20, accA: 30, accB: 30 },
      stats: {
        hp: { val1: 540, val99: 6000, gamma: 1.05 },
        energy: { val1: 190, val99: 1700, gamma: 1.0 },
        physAtk: { val1: 50, val99: 490, gamma: 1.0 },
        magicAtk: { val1: 32, val99: 350, gamma: 1.05 },
        physDef: { val1: 26, val99: 290, gamma: 1.1 },
        magicDef: { val1: 22, val99: 240, gamma: 1.05 },
        speed: { val1: 122, val99: 180, gamma: 0.95 }
      }
    },
    lambert: {
      exp: { base: 30, extra: 20, accA: 30, accB: 30 },
      stats: {
        hp: { val1: 510, val99: 5600, gamma: 1.0 },
        energy: { val1: 210, val99: 1900, gamma: 1.05 },
        physAtk: { val1: 54, val99: 520, gamma: 1.05 },
        magicAtk: { val1: 36, val99: 390, gamma: 1.1 },
        physDef: { val1: 23, val99: 250, gamma: 1.0 },
        magicDef: { val1: 21, val99: 235, gamma: 1.0 },
        speed: { val1: 128, val99: 190, gamma: 1.0 }
      }
    },
    keira: {
      exp: { base: 27, extra: 20, accA: 29, accB: 31 },
      stats: {
        hp: { val1: 420, val99: 4400, gamma: 0.95 },
        energy: { val1: 270, val99: 2700, gamma: 1.15 },
        physAtk: { val1: 32, val99: 300, gamma: 0.95 },
        magicAtk: { val1: 60, val99: 620, gamma: 1.2 },
        physDef: { val1: 17, val99: 200, gamma: 0.95 },
        magicDef: { val1: 29, val99: 330, gamma: 1.15 },
        speed: { val1: 125, val99: 185, gamma: 1.0 }
      }
    }
  };

  for (const [heroId, curves] of Object.entries(defaultCurves)) {
    await db.execute({
      sql: `UPDATE hero_classes 
            SET exp_curve = ?, stat_curves = ? 
            WHERE id = ?`,
      args: [JSON.stringify(curves.exp), JSON.stringify(curves.stats), heroId]
    });
    console.log(`Curvas RPG Maker aplicadas ao herói: ${heroId}`);
  }

  console.log("Configuração de Curvas RPG Maker concluída!");
}

setup().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
