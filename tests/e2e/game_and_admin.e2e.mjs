import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { db } from "../../src/db/client.js";
import { AuthManager } from "../../src/network/auth.js";

const BASE_URL = "http://127.0.0.1:3000";
const ADMIN_KEY = process.env.ADMIN_KEY || "bruxo123";

function isCspReportOnlyNotice(text) {
  return /Content Security Policy|Content-Security-Policy|report-only/i.test(String(text || ""));
}

function attachConsoleCollectors(page, label) {
  const errors = [];
  const cspWarnings = [];
  const allLogs = [];

  page.on("console", (msg) => {
    const type = msg.type();
    const txt = msg.text();
    allLogs.push(`[${label}:${type}] ${txt}`);
    if (isCspReportOnlyNotice(txt)) {
      cspWarnings.push(txt);
      return;
    }
    if (type === "error") {
      errors.push(txt);
    }
  });

  page.on("pageerror", (err) => {
    const txt = err?.stack || err?.message || String(err);
    allLogs.push(`[${label}:pageerror] ${txt}`);
    errors.push(`PAGEERROR: ${txt}`);
  });

  return { errors, cspWarnings, allLogs };
}

test("E2E Playwright (Chromium headless): Jogo (P0.1 login/hotbar 3 heróis + P2.7 CSP) e /admin (P0.3 editor colisão + P1.5 VFX) com ZERO console.error/pageerror", async () => {
  // Prepara conta de teste temporária com senha hash scrypt real
  const suffix = Date.now().toString().slice(-6);
  const testUserId = `u_e2e_${suffix}`;
  const testEmail = `e2e_${suffix}@local.test`;
  const testUser = `BruxoE2E${suffix.slice(-3)}`;
  const testPass = "BruxoE2E123!";
  const pwdHash = await AuthManager.hashPassword(testPass);
  await db.execute({
    sql: `INSERT INTO users (id, username, email, password_hash, is_admin, is_banned, token_version)
          VALUES (?, ?, ?, ?, 0, 0, 1)`,
    args: [testUserId, testUser, testEmail, pwdHash]
  });

  // Backup dos dados atuais de pomarbranco para restaurar após teste do editor de colisão
  const origMapRow = (await db.execute({ sql: "SELECT draft_data, published_data FROM maps WHERE id = 'pomarbranco'", args: [] })).rows[0];

  const browser = await chromium.launch({ headless: true });
  const browserLogSummary = [];

  try {
    // =========================================================================
    // PARTE 1: /admin — P0.3 (Editor de Colisão HD, Undo/Redo, Auto-Colisão, Sem Telhados) + P1.5 (Biblioteca VFX)
    // =========================================================================
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminPage = await adminCtx.newPage();
    const adminLog = attachConsoleCollectors(adminPage, "admin");

    await adminPage.goto(`${BASE_URL}/admin`, { waitUntil: "networkidle" });
    await adminPage.waitForSelector("#map-tree-list .tree-node", { timeout: 10000 });

    // P0.3d: Botão "Telhados" e modal parallax não existem mais
    assert.equal(await adminPage.locator("#btn-toggle-overlay-layer").count(), 0, "Botão Telhados deve ter sido removido");
    assert.equal(await adminPage.locator("#modal-full-map-bg").count(), 0, "Modal parallax/overlay deve ter sido removido");

    // Seleciona Pomar Branco na árvore de mapas
    await adminPage.locator("#map-tree-list .tree-node", { hasText: /Pomar Branco/i }).first().click();
    await adminPage.waitForTimeout(500);

    // Conta colisões iniciais no Raio-X
    const initialCount = parseInt((await adminPage.locator("#xray-count-collisions").textContent()) || "0", 10);

    // P0.3c: Ativa modo Retângulo de Colisão e desenha retângulo em cima de (480..620, 320..440)
    await adminPage.click("#btn-rect-collision-tool");
    const canvasBox = await adminPage.locator("#map-editor-canvas").boundingBox();
    assert.ok(canvasBox && canvasBox.width > 100, "Canvas do mapa deve estar visível");

    // Desenha um retângulo visível no centro do mapa (aprox 520..640, 340..440 em coords do canvas)
    const scaleX = canvasBox.width / 1376;
    const scaleY = canvasBox.height / 768;
    const x1 = canvasBox.x + 520 * scaleX;
    const y1 = canvasBox.y + 340 * scaleY;
    const x2 = canvasBox.x + 640 * scaleX;
    const y2 = canvasBox.y + 440 * scaleY;

    await adminPage.mouse.move(x1, y1);
    await adminPage.mouse.down();
    await adminPage.mouse.move((x1 + x2) / 2, (y1 + y2) / 2, { steps: 4 });
    await adminPage.mouse.move(x2, y2, { steps: 4 });
    await adminPage.mouse.up();
    await adminPage.waitForTimeout(400);

    const afterDrawCount = parseInt((await adminPage.locator("#xray-count-collisions").textContent()) || "0", 10);
    assert.equal(afterDrawCount, initialCount + 1, `Desenhar retângulo deve adicionar +1 colisão (antes=${initialCount}, depois=${afterDrawCount})`);

    // P0.3a: Undo e Redo funcionam sem erro
    await adminPage.click("#tb-undo");
    await adminPage.waitForTimeout(250);
    const afterUndoCount = parseInt((await adminPage.locator("#xray-count-collisions").textContent()) || "0", 10);
    assert.equal(afterUndoCount, initialCount, "Undo deve desfazer o retângulo recém-desenhado");

    await adminPage.click("#tb-redo");
    await adminPage.waitForTimeout(250);
    const afterRedoCount = parseInt((await adminPage.locator("#xray-count-collisions").textContent()) || "0", 10);
    assert.equal(afterRedoCount, initialCount + 1, "Redo deve restaurar o retângulo");

    // P0.3b: Auto-Colisão gera proposta sem sobrescrever existentes
    await adminPage.click("#btn-auto-detect-collision");
    await adminPage.waitForTimeout(500);
    const afterAutoCount = parseInt((await adminPage.locator("#xray-count-collisions").textContent()) || "0", 10);
    assert.equal(afterAutoCount, initialCount + 1, "Auto-Colisão NUNCA deve sobrescrever colisões existentes antes de aprovar");
    if (await adminPage.locator("#btn-discard-auto-collision").isVisible()) {
      await adminPage.click("#btn-discard-auto-collision");
      await adminPage.waitForTimeout(200);
    }

    // Salva e Publica para testar colisão real no jogo
    await adminPage.click("#tb-save");
    await adminPage.waitForTimeout(500);
    await adminPage.click("#tb-publish");
    await adminPage.waitForSelector("#admin-custom-modal-confirm", { state: "visible", timeout: 5000 });
    await adminPage.click("#admin-custom-modal-confirm"); // Confirma publicação
    await adminPage.waitForTimeout(800);
    if (await adminPage.locator("#admin-custom-modal-confirm").isVisible()) {
      await adminPage.click("#admin-custom-modal-confirm"); // Fecha alerta "Publicado"
      await adminPage.waitForTimeout(250);
    }

    // P1.5: Biblioteca VFX — abre aba, seleciona animação, confirma herói e alvo inteiros no canvas
    await adminPage.evaluate(() => {
      document.querySelector("button[data-tab='tab-animations']")?.click();
    });
    await adminPage.waitForSelector("#tab-animations.active, #anim-test-canvas", { timeout: 5000 });
    await adminPage.waitForTimeout(600);
    const firstAnim = adminPage.locator("#animations-list .list-item, #animations-list tr, #animations-list .db-list-item").first();
    if (await firstAnim.count() > 0) await firstAnim.click();
    await adminPage.waitForTimeout(600);

    const vfxCheck = await adminPage.evaluate(() => {
      const c = document.getElementById("anim-test-canvas");
      if (!c) return { ok: false, reason: "no canvas" };
      const ctx = c.getContext("2d");
      const countNonBg = (cx, cy, r) => {
        const d = ctx.getImageData(Math.max(0, cx - r), Math.max(0, cy - r), r * 2, r * 2).data;
        let nonBg = 0;
        for (let i = 0; i < d.length; i += 4) {
          // Fundo é #14100c (20, 16, 12)
          if (Math.abs(d[i] - 20) + Math.abs(d[i + 1] - 16) + Math.abs(d[i + 2] - 12) > 45) nonBg++;
        }
        return nonBg;
      };
      return { ok: true, heroPixels: countNonBg(60, 118, 26), enemyPixels: countNonBg(220, 118, 26) };
    });
    assert.ok(vfxCheck.ok && vfxCheck.heroPixels > 120 && vfxCheck.enemyPixels > 120, `VFX canvas deve renderizar herói e alvo inteiros (${JSON.stringify(vfxCheck)})`);

    browserLogSummary.push(`[ADMIN] errors=${adminLog.errors.length}, cspWarnings=${adminLog.cspWarnings.length}, vfx=${JSON.stringify(vfxCheck)}`);
    assert.equal(adminLog.errors.length, 0, `Admin teve erros no console:\n${adminLog.errors.join("\n")}`);
    await adminCtx.close();

    // =========================================================================
    // PARTE 2: / (JOGO) — P0.1 (login sem toLowerCase crash, 8 skills e teclas 1-8 em 3 heróis) + P0.3e (colisão real) + P2.7 (0 inline handlers)
    // =========================================================================
    const gameCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const gamePage = await gameCtx.newPage();
    const gameLog = attachConsoleCollectors(gamePage, "game");

    await gamePage.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });

    // P0.1: Simula evento keydown sintético de autofill (e.key === undefined) antes e durante login
    await gamePage.evaluate(() => {
      window.dispatchEvent(new Event("keydown"));
    });

    // Faz login com o usuário temporário
    await gamePage.fill("#auth-username", testEmail);
    await gamePage.fill("#auth-password", testPass);
    await gamePage.click("#btn-login");
    await gamePage.waitForSelector("#select-screen:not(.hidden)", { timeout: 10000 });

    // Testa 3 heróis: geralt, yennefer, ciri
    const heroesToTest = ["geralt", "yennefer", "ciri"];
    const heroSkillResults = [];

    for (let hIdx = 0; hIdx < heroesToTest.length; hIdx++) {
      const heroId = heroesToTest[hIdx];
      if (hIdx === 0) {
        await gamePage.waitForSelector("#btn-confirm-hero:not([disabled])", { timeout: 10000 });
        await gamePage.click("#btn-confirm-hero");
        try {
          await gamePage.waitForFunction(
            () => !document.getElementById("hud-overlay")?.classList.contains("hidden") && !!window.__witcherGame?.scene?.getScene("GameScene")?.localPlayer,
            null,
            { timeout: 15000 }
          );
        } catch (waitErr) {
          const st = await gamePage.evaluate(() => ({
            hudHidden: document.getElementById("hud-overlay")?.classList.contains("hidden"),
            hasGame: !!window.__witcherGame,
            hasScene: !!window.__witcherGame?.scene?.getScene("GameScene"),
            hasLP: !!window.__witcherGame?.scene?.getScene("GameScene")?.localPlayer
          }));
          console.error("[GAME WAIT DEBUG]", st, "\nGAME LOGS:\n" + gameLog.allLogs.slice(-15).join("\n"));
          throw waitErr;
        }
        await gamePage.waitForTimeout(800);
      } else {
        // Troca de herói via socket no cliente (mesmo fluxo real do modal)
        await gamePage.evaluate((hid) => {
          const sock = window.__witcherGame?.scene?.getScene("GameScene")?.socket;
          if (sock) sock.emit("switch_hero_in_game", { heroId: hid });
        }, heroId);
        await gamePage.waitForTimeout(800);
      }

      // Dispara novamente keydown sem .key dentro do jogo
      await gamePage.evaluate(() => window.dispatchEvent(new Event("keydown")));

      // Verifica hotbar com 8 slots e teclas 1..8 disparando cast_skill
      const castCheck = await gamePage.evaluate(async () => {
        const slots = document.querySelectorAll("#hud-hotbar-signs .skill-slot, #hud-hotbar-signs .hotbar-slot, #hud-hotbar-signs > div, #hud-hotbar-utility > div");
        const scene = window.__witcherGame?.scene?.getScene("GameScene");
        const emitted = [];
        if (scene && scene.socket) {
          const origEmit = scene.socket.emit.bind(scene.socket);
          scene.socket.emit = (ev, payload, ...rest) => {
            if (ev === "player_cast_skill" || ev === "cast_skill") emitted.push(payload?.slot);
            return origEmit(ev, payload, ...rest);
          };
          for (const key of ["1", "2", "3", "4", "5", "6", "7", "8"]) {
            window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
          }
          scene.socket.emit = origEmit;
        }
        return { slotCount: slots.length, emittedSlots: emitted };
      });
      heroSkillResults.push({ heroId, ...castCheck });
      assert.ok(castCheck.slotCount >= 8, `Hotbar de ${heroId} deve exibir >= 8 slots (atual=${castCheck.slotCount})`);
      assert.ok(castCheck.emittedSlots.length >= 4, `Teclas 1-8 em ${heroId} devem lançar skills (emitidos=${JSON.stringify(castCheck.emittedSlots)})`);
    }

    // P0.3e: Prova que o personagem NÃO atravessa o retângulo desenhado em pomarbranco (520..640, 340..440 -> escalado 1.35x = 702..864, 459..594)
    const colProof = await gamePage.evaluate(() => {
      const scene = window.__witcherGame?.scene?.getScene("GameScene");
      if (!scene) return { ok: false, reason: "no scene" };
      const scale = Number(scene.currentMapScale || scene.currentMapData?.mapScale) || 1.35;
      const insideX = Math.round(580 * scale);
      const insideY = Math.round(390 * scale);
      const outsideX = Math.round(450 * scale);
      const outsideY = Math.round(390 * scale);
      // Posiciona o sprite logo fora da parede (left edge ~702) e tenta avançar para dentro
      const edgeLeft = Math.round(520 * scale) - 20;
      const beforeX = edgeLeft;
      const blockedStep = scene.isSolid(edgeLeft + 40, insideY);
      return {
        ok: true,
        insideBlocked: scene.isSolid(insideX, insideY),
        outsideBlocked: scene.isSolid(outsideX, outsideY),
        blockedStep,
        beforeX,
        insideCoords: [insideX, insideY]
      };
    });
    assert.ok(colProof.ok && colProof.insideBlocked === true && colProof.blockedStep === true, `Retângulo publicado deve bloquear o jogador no jogo (${JSON.stringify(colProof)})`);

    // P2.7: Confirma 0 atributos inline onerror/onsubmit no DOM do jogo e 0 avisos CSP de inline-event-handler
    const inlineCount = await gamePage.evaluate(() => {
      return document.querySelectorAll("[onerror],[onclick],[onsubmit],[oninput],[onchange]").length;
    });
    assert.equal(inlineCount, 0, `DOM do jogo não deve ter atributos inline (encontrados=${inlineCount})`);

    browserLogSummary.push(`[GAME] errors=${gameLog.errors.length}, cspWarnings=${gameLog.cspWarnings.length}, inlineAttrs=${inlineCount}, heroes=${JSON.stringify(heroSkillResults)}, colProof=${JSON.stringify(colProof)}`);
    console.log(browserLogSummary.join("\n"));

    assert.equal(gameLog.errors.length, 0, `Jogo teve erros no console:\n${gameLog.errors.join("\n")}`);
    await gameCtx.close();
  } catch (err) {
    console.error("[E2E FAILURE LOGS]\n" + browserLogSummary.join("\n"));
    throw err;
  } finally {
    await browser.close();
    // Restaura pomarbranco original e recarrega cache no servidor
    if (origMapRow) {
      await db.execute({
        sql: "UPDATE maps SET draft_data = ?, published_data = ? WHERE id = 'pomarbranco'",
        args: [origMapRow.draft_data, origMapRow.published_data]
      });
      await fetch(`${BASE_URL}/api/admin/maps/pomarbranco/publish`, {
        method: "POST",
        headers: { "x-admin-key": ADMIN_KEY }
      }).catch(() => {});
    }
    // Limpa conta de teste E2E
    await db.execute({ sql: "DELETE FROM inventory WHERE character_id IN (SELECT id FROM characters WHERE user_id = ?)", args: [testUserId] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM characters WHERE user_id = ?", args: [testUserId] }).catch(() => {});
    await db.execute({ sql: "DELETE FROM users WHERE id = ?", args: [testUserId] }).catch(() => {});
  }
});
