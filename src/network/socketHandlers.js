import { AuthManager, isValidDisplayName } from "./auth.js";
import { db } from "../db/client.js";
import { Player } from "../game/Player.js";
import { withPlayerLock } from "../game/playerLock.js";
import { gameData } from "../game/GameData.js";
import { PersistenceManager } from "../db/persistence.js";
import { CONFIG } from "../config/config.js";
import { UseEffectSchema, validateWithSchema } from "../security/schemas.js";
import WitcherItemEffects from "../game/WitcherItemEffects.js";
import { getHeroStanceConfig } from "../game/data/HeroStances.js";

// 1.4 Extração do IP real atrás de proxy reverso (respeitando TRUST_PROXY)
export function getSocketClientIp(socket) {
  const trustProxy = process.env.TRUST_PROXY !== "false";
  const xff = socket?.handshake?.headers?.["x-forwarded-for"];
  if (trustProxy && typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0].trim();
  }
  return socket?.handshake?.address || "unknown";
}

// 1.5 Rate-limiter por IP e por Socket com janela deslizante
const ipRateBuckets = new Map();
function checkRateLimit(bucketMap, key, maxHits, windowMs) {
  const now = Date.now();
  let rec = bucketMap.get(key);
  if (!rec || now >= rec.resetAt) {
    rec = { count: 1, resetAt: now + windowMs };
    bucketMap.set(key, rec);
    return true;
  }
  rec.count += 1;
  return rec.count <= maxHits;
}

// Limpeza periódica de buckets expirados (evita crescimento infinito em 512MB RAM)
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of ipRateBuckets.entries()) {
    if (now >= v.resetAt) ipRateBuckets.delete(k);
  }
}, 60000).unref();

// Proteção contra força bruta em logins
const loginAttempts = new Map(); // key -> { attempts: number, lockUntil: number }

export function registerSocketHandlers(io, gameEngine) {
  io.on("connection", (socket) => {
    let currentPlayer = null;
    let authenticatedUser = null;
    const clientIp = getSocketClientIp(socket);
    const socketRateBuckets = new Map();

    // 1.10 Wrapper seguro para handlers de socket (try/catch + limite de tamanho de payload)
    const rawOn = socket.on.bind(socket);
    socket.on = (eventName, handler) => {
      return rawOn(eventName, async (...args) => {
      try {
          if (args.length > 0 && args[0] !== undefined && args[0] !== null) {
            const payloadStr = typeof args[0] === "string" ? args[0] : JSON.stringify(args[0]);
            if (payloadStr && payloadStr.length > 16384) {
              return socket.emit("system_event", { category: "system", text: "Payload excedeu o tamanho máximo permitido." });
            }
          }
          await handler(...args);
        } catch (err) {
          console.error(`[Socket:${eventName}] Erro isolado (ip=${clientIp}):`, err.message);
        }
      });
    };

    const enforceLimit = (action, maxPerSocket, maxPerIp, windowMs, errorEvent = "system_event") => {
      const okSock = checkRateLimit(socketRateBuckets, action, maxPerSocket, windowMs);
      const okIp = checkRateLimit(ipRateBuckets, `${action}:${clientIp}`, maxPerIp, windowMs);
      if (!okSock || !okIp) {
        if (errorEvent === "auth_error") {
          socket.emit("auth_error", "Muitas requisições em pouco tempo. Aguarde alguns segundos.");
        } else {
          socket.emit("system_event", { category: "system", text: "Muitas ações em pouco tempo. Aguarde um instante." });
        }
        return false;
      }
      return true;
    };

    // 0. Verificação de Token de Handshake (checa token_version e banimento no banco)
    const handshakeToken = socket.handshake.auth?.token;
    if (handshakeToken) {
      AuthManager.verifySession(handshakeToken).then((session) => {
        if (session) {
          authenticatedUser = session;
          socket.data.userId = session.userId;
        }
      }).catch(() => {});
    }

    // 1. Obter Lista dos Heróis de The Witcher
    socket.on("get_heroes", () => {
      if (!enforceLimit("get_heroes", 10, 30, 10000)) return;
      const heroesList = Array.from(gameData.heroes.values()).map((h) => ({
        ...h,
        skills: gameData.getSkillsForHero(h.id)
      }));
      socket.emit("heroes_list", heroesList);
    });

    // 2. Login com Proteção contra Força Bruta (IP real + rate-limit)
    socket.on("auth_login", async (payload = {}) => {
      if (!enforceLimit("auth_login", 10, 30, 60000, "auth_error")) return;
      const { username, password } = payload;
      const rateKey = `${clientIp}_${String(username || "").toLowerCase().trim()}`;
      const record = loginAttempts.get(rateKey);

      if (record && record.lockUntil > Date.now()) {
        const remainingSec = Math.ceil((record.lockUntil - Date.now()) / 1000);
        return socket.emit("auth_error", `Muitas tentativas incorretas. Conta bloqueada temporariamente. Aguarde ${remainingSec}s.`);
      }

      const res = await AuthManager.login(username, password);
      if (!res.success) {
        const prev = record || { attempts: 0, lockUntil: 0 };
        prev.attempts += 1;
        if (prev.attempts >= 5) {
          prev.lockUntil = Date.now() + 5 * 60 * 1000;
        }
        loginAttempts.set(rateKey, prev);
        PersistenceManager.logSecurityViolation(null, null, "LOGIN_FAILED", `Falha de login para '${String(username || "").slice(0, 40)}'`, clientIp);
        return socket.emit("auth_error", res.reason);
      }

      loginAttempts.delete(rateKey);
      authenticatedUser = { userId: res.user.id, username: res.user.username, isAdmin: res.user.isAdmin, tokenVersion: res.user.tokenVersion };
      socket.data.userId = res.user.id;
      socket.emit("auth_success", {
        token: res.token,
        userId: res.user.id,
        username: res.user.username,
        isAdmin: res.user.isAdmin,
        characters: res.characters
      });
    });

    // 3. Registro com E-mail (rate-limited)
    socket.on("auth_register", async (payload = {}) => {
      if (!enforceLimit("auth_register", 5, 10, 60000, "auth_error")) return;
      const { username, password, email } = payload;
      const res = await AuthManager.register(username, password, email);
      if (!res.success) {
        return socket.emit("auth_error", res.reason);
      }
      socket.emit("register_success", res.message);
    });

    // 3.1. Recuperar Senha (Esqueceu a Senha — token hash + expiração + resposta neutra)
    socket.on("auth_forgot_password", async (payload = {}) => {
      if (!enforceLimit("auth_forgot_password", 5, 10, 60000, "auth_error")) return;
      const { identifier, newPassword, resetToken } = payload;
      const res = await AuthManager.resetPassword(identifier, newPassword, resetToken || null);
      if (!res.success) {
        return socket.emit("forgot_password_error", res.reason);
      }
      if (res.userId) {
        gameEngine.disconnectUser(res.userId, "Sua senha foi redefinida. Faça login novamente.");
      }
      socket.emit("forgot_password_success", res.message);
    });

    // 3.2. Confirmar E-mail
    socket.on("auth_confirm_email", async ({ identifier, code }) => {
      const res = await AuthManager.confirmEmail(identifier, code);
      if (!res.success) {
        socket.emit("email_confirmed_error", res.reason);
        return socket.emit("auth_error", res.reason);
      }
      socket.emit("email_confirmed_success", res.message);
    });

    // 4. Entrar no Jogo (Anti-Spoofing Estrito: Nunca aceita userId arbitrário do cliente)
    // Fase 3.5 (Item G): Regex de nome NÃO bloqueia join_game de personagens já existentes (apenas criação/rename)
    socket.on("join_game", async (payload = {}) => {
      try {
        const { token, heroId, charName } = payload;
        // Identificação estritamente autoritativa via sessão verificada no banco (JWT + token_version + !is_banned)
        let authPayload = token ? await AuthManager.verifySession(token) : null;
        if (!authPayload && authenticatedUser?.userId) {
          const checkRes = await db.execute({
            sql: "SELECT id, username, is_admin, is_banned, token_version FROM users WHERE id = ? LIMIT 1",
            args: [authenticatedUser.userId]
          });
          const u = checkRes.rows[0];
          if (u && !u.is_banned && Number(u.token_version || 1) === Number(authenticatedUser.tokenVersion || 1)) {
            authPayload = { userId: u.id, username: u.username, isAdmin: !!u.is_admin, tokenVersion: Number(u.token_version || 1) };
          }
        }
        if (!authPayload || !authPayload.userId) {
          return socket.emit("join_error", "Sessão inválida, revogada ou conta banida. Faça login novamente.");
        }
        authenticatedUser = authPayload;
        socket.data.userId = authPayload.userId;

        const hero = gameData.heroes.get(heroId);
        if (!hero) {
          return socket.emit("join_error", "Herói inválido! Selecione uma das 9 lendas do universo The Witcher.");
        }

        const finalUserId = authPayload.userId;
        const charId = `char_${finalUserId}_${heroId}`;

        const defaultMap = gameEngine.mapManager.getDefaultMap ? gameEngine.mapManager.getDefaultMap() : gameEngine.mapManager.getMap("pomarbranco");
        const defaultMapId = defaultMap?.id || "pomarbranco";
        // Fase 3.6 (Item C): Carrega personagem + inventário em 1 único db.batch (1 round-trip)
        const loadedBundle = await AuthManager.loadCharacterWithInventory(charId, finalUserId);
        let charRow = loadedBundle.charRow;
        let preloadedInventory = loadedBundle.inventory;
        let targetMapId = (charRow && charRow.map_id && !charRow.map_id.startsWith("map_parallax") && gameEngine.mapManager.maps.has(charRow.map_id)) ? charRow.map_id : defaultMapId;

        // 1.6 Teleporte rápido via ?testMap=ID_DO_MAPA restrito estritamente a administradores
        const allowTestMap = Boolean(payload.testMap && authPayload.isAdmin && gameEngine.mapManager.getMap(payload.testMap));
        if (allowTestMap) {
          targetMapId = gameEngine.mapManager.getMap(payload.testMap).id;
        }

        const mapInfo = gameEngine.mapManager.getMap(targetMapId);

        // Ponto de spawn inicial: fonte única da verdade (mapInfo.spawnX/Y já calculados de playerSpawn/spawn_x * mapScale)
        let startPosX = mapInfo.spawnX;
        let startPosY = mapInfo.spawnY;

        if (allowTestMap && mapInfo) {
          if (mapInfo.spawnX && mapInfo.spawnY) {
            startPosX = mapInfo.spawnX;
            startPosY = mapInfo.spawnY;
          } else {
            const w = (mapInfo.data && mapInfo.data.width) || Math.ceil((mapInfo.width || 1600) / 32);
            const h = (mapInfo.data && mapInfo.data.height) || Math.ceil((mapInfo.height || 1280) / 32);
            const cols = (mapInfo.data && mapInfo.data.layers && mapInfo.data.layers.collision) || [];
            
            let centerTx = Math.floor(w / 2);
            let centerTy = Math.floor(h / 2);
            let foundFree = false;

            if (cols.length > 0) {
              for (let r = 0; r < Math.max(w, h); r++) {
                for (let dy = -r; dy <= r; dy++) {
                  for (let dx = -r; dx <= r; dx++) {
                    const tx = centerTx + dx;
                    const ty = centerTy + dy;
                    if (tx >= 0 && tx < w && ty >= 0 && ty < h) {
                      const idx = ty * w + tx;
                      if (cols[idx] !== 1) {
                        centerTx = tx;
                        centerTy = ty;
                        foundFree = true;
                        break;
                      }
                    }
                  }
                  if (foundFree) break;
                }
                if (foundFree) break;
              }
            }
            startPosX = centerTx * 32 + 16;
            startPosY = centerTy * 32 + 16;
          }

          // Se o personagem já existe no banco, atualiza imediatamente para o mapa de teste
          if (charRow) {
            charRow.map_id = targetMapId;
            charRow.pos_x = startPosX;
            charRow.pos_y = startPosY;
            await db.execute({
              sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
              args: [targetMapId, startPosX, startPosY, charId]
            }).catch(console.error);
          }
        }

        if (!charRow) {
          if (charName !== undefined && charName !== null && String(charName).trim() !== "" && !isValidDisplayName(charName)) {
            return socket.emit("join_error", "Nome de personagem inválido! Use de 3 a 30 caracteres (apenas letras, números, acentos e espaços).");
          }
          const initialCharName = (charName && isValidDisplayName(charName)) ? String(charName).trim() : (authPayload.username || hero.name);
          await db.execute({
            sql: `INSERT INTO characters 
                  (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                  VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
            args: [charId, finalUserId, heroId, initialCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, startPosX, startPosY, targetMapId]
          });
          await PersistenceManager.grantInitialEquipment(charId, hero);

          charRow = {
            id: charId,
            user_id: finalUserId,
            hero_id: heroId,
            name: authPayload.username || hero.name,
            level: 1,
            experience: 0,
            current_hp: hero.base_hp,
            max_hp: hero.base_hp,
            current_energy: hero.base_energy,
            max_energy: hero.base_energy,
            pos_x: startPosX,
            pos_y: startPosY,
            map_id: targetMapId,
            gold: 50
          };
        }

        const mapMaxW = (mapInfo.width && mapInfo.width > 200) ? mapInfo.width : ((mapInfo.data?.width || 32) * 32);
        const mapMaxH = (mapInfo.height && mapInfo.height > 200) ? mapInfo.height : ((mapInfo.data?.height || 24) * 32);

        let finalPosX = Number(charRow.pos_x);
        let finalPosY = Number(charRow.pos_y);
        if (!finalPosX || !finalPosY || finalPosX < 16 || finalPosX >= mapMaxW - 16 || finalPosY < 16 || finalPosY >= mapMaxH - 16) {
          finalPosX = mapInfo.spawnX || Math.floor(mapMaxW / 2);
          finalPosY = mapInfo.spawnY || Math.floor(mapMaxH / 2);
          charRow.pos_x = finalPosX;
          charRow.pos_y = finalPosY;
          db.execute({
            sql: "UPDATE characters SET pos_x = ?, pos_y = ? WHERE id = ?",
            args: [finalPosX, finalPosY, charRow.id]
          }).catch(console.error);
        }

        // Fase 2 (Item 2.4): Segundo login da mesma conta derruba a sessão anterior com aviso
        for (const [existingSid, existingPlayer] of Array.from(gameEngine.players.entries())) {
          if (existingPlayer.userId === finalUserId && existingSid !== socket.id) {
            if (existingPlayer.combatLogTimer) {
              clearTimeout(existingPlayer.combatLogTimer);
              existingPlayer.combatLogTimer = null;
            }
            await PersistenceManager.savePlayer(existingPlayer, { force: true });
            const oldSock = io.sockets.sockets.get(existingSid);
            if (oldSock) {
              const dupMsg = "⚠️ Sua conta foi conectada em outro dispositivo.";
              oldSock.emit("auth_error", dupMsg);
              oldSock.emit("force_disconnect", { reason: dupMsg });
              oldSock.emit("system_event", { category: "system", text: dupMsg });
              setTimeout(() => {
      try { oldSock.disconnect(true); } catch {}
              }, 150);
            }
            gameEngine.removePlayer(existingSid);
          }
        }

        // Fase 2 (Item 2.8): Fallback seguro se characters.map_id não existir mais
        if (!gameEngine.mapManager.getMap(charRow.map_id)) {
          const fallbackMapId = gameEngine.defaultStartMapId || "pomarbranco";
          const fbMap = gameEngine.mapManager.getMap(fallbackMapId);
          charRow.map_id = fallbackMapId;
          charRow.pos_x = fbMap?.spawnX || 400;
          charRow.pos_y = fbMap?.spawnY || 400;
          await db.execute({
            sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
            args: [charRow.map_id, charRow.pos_x, charRow.pos_y, charRow.id]
          }).catch(() => {});
        }

        // Fase 5 (5.12): Reconexão dentro de combat_log_seconds restaura o personagem vivo sem duplicar
        let existingCombatLogEntry = null;
        for (const [oldSid, existingP] of gameEngine.players.entries()) {
          if (existingP.id === charRow.id) {
            existingCombatLogEntry = { oldSid, player: existingP };
            break;
          }
        }
        if (existingCombatLogEntry && existingCombatLogEntry.player.isCombatLogging) {
          const restored = existingCombatLogEntry.player;
          if (restored.combatLogTimer) {
            clearTimeout(restored.combatLogTimer);
            restored.combatLogTimer = null;
          }
          restored.isCombatLogging = false;
          gameEngine.players.delete(existingCombatLogEntry.oldSid);
          restored.socketId = socket.id;
          restored.isAdmin = !!authPayload.isAdmin;
          gameEngine.addPlayer(socket.id, restored);
          currentPlayer = restored;
          socket.join(restored.mapId);
          const restoredMap = gameEngine.mapManager.getMap(restored.mapId) || mapInfo;
          const heroSkills = gameData.getSkillsForHero(restored.heroId || heroId);
          return socket.emit("join_success", {
            reconnected: true,
            player: restored.toSnapshot(),
            movementConfig: {
              baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
              moveSpeed: restored.moveSpeed,
              speed: Math.round(restored.baseSpeed)
            },
            skills: heroSkills,
            inventory: restored.inventory || preloadedInventory || [],
            map: {
              id: restoredMap.id,
              name: restoredMap.name,
              version: restoredMap.version,
              nativeWidth: restoredMap.nativeWidth,
              nativeHeight: restoredMap.nativeHeight,
              mapScale: restoredMap.mapScale,
              map_scale: restoredMap.mapScale,
              ...restoredMap.data
            }
          });
        }

        const player = new Player({
          id: charRow.id,
          socketId: socket.id,
          userId: finalUserId,
          name: charRow.name,
          heroId: heroId,
          x: finalPosX,
          y: finalPosY,
          mapId: charRow.map_id,
          hp: charRow.current_hp,
          energy: charRow.current_energy,
          level: charRow.level,
          exp: charRow.experience,
          gold: charRow.gold || 50,
          flags: charRow.flags || "{}",
          gameEngine: gameEngine
        });
        player.gameEngine = gameEngine;
        player.isAdmin = !!authPayload.isAdmin;
        player.spawnProtectionUntil = Date.now() + 5000;
        // Não bloqueia o retorno do join_success com round-trip extra de is_online
        PersistenceManager.setCharacterOnline(player.id, true).catch(() => {});

        if (currentPlayer) {
          socket.leave(currentPlayer.mapId);
          gameEngine.removePlayer(socket.id);
          currentPlayer = null;
        }

        player.inventory = preloadedInventory || [];
        currentPlayer = player;
        gameEngine.addPlayer(socket.id, player);
        socket.join(player.mapId);

        const heroSkills = gameData.getSkillsForHero(heroId);

        socket.emit("join_success", {
          player: player.toSnapshot(),
          movementConfig: {
            baseSpeedScale: Number(gameData.settings?.get("base_speed_scale")) || CONFIG.MOVEMENT?.BASE_SPEED_SCALE || 1.1,
            moveSpeed: player.moveSpeed,
            speed: Math.round(player.baseSpeed)
          },
          skills: heroSkills,
          inventory: player.inventory,
          map: {
            id: mapInfo.id,
            name: mapInfo.name,
            version: mapInfo.version,
            nativeWidth: mapInfo.nativeWidth,
            nativeHeight: mapInfo.nativeHeight,
            mapScale: mapInfo.mapScale,
            map_scale: mapInfo.mapScale,
            imageUrl: mapInfo.imageUrl,
            imageVersion: mapInfo.imageVersion,
            ...mapInfo.data
          }
        });
      } catch (err) {
        console.error("[Join] Erro ao entrar no jogo:", err);
        socket.emit("join_error", "Erro ao carregar personagem no banco.");
      }
    });

    // 5. Movimentação Autoritativa (Token Bucket + Sliding X/Y + Reconciliação imediata sem rubberband)
    socket.on("player_move_input", (targetPos) => {
      if (!currentPlayer || currentPlayer.hp <= 0) return;

      const res = currentPlayer.validateAndMove(targetPos.x, targetPos.y);
      if (!res.valid && (res.speedViolation || res.collision)) {
        // Reconcilia imediatamente para a última posição válida adjacente (evita drift e snap de volta ao spawn)
        socket.emit("correct_position", { x: currentPlayer.x, y: currentPlayer.y });
        if (res.speedViolation && res.attemptedDist > (CONFIG.ANTI_CHEAT.TELEPORT_THRESHOLD || 180)) {
          PersistenceManager.logSecurityViolation(
            currentPlayer.userId,
            currentPlayer.id,
            "SPEED_VIOLATION",
            `Deslocamento inválido: ${res.attemptedDist.toFixed(1)}px (Orçamento: ${res.maxAllowed.toFixed(1)}px)`,
            clientIp
          );
        }
      }
    });

    // Salto de emergência para destravar colisão (cooldown 2s)
    socket.on("player_unstuck_jump", ({ x, y } = {}) => {
      if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
      const now = Date.now();
      if (currentPlayer._lastUnstuckJump && now - currentPlayer._lastUnstuckJump < 1800) return;
      const nx = Number(x);
      const ny = Number(y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
      if (Math.hypot(nx - currentPlayer.x, ny - currentPlayer.y) > 220) return;
      if (gameEngine.mapManager?.isBlocked(currentPlayer.mapId, nx, ny)) return;
      currentPlayer._lastUnstuckJump = now;
      currentPlayer.x = nx;
      currentPlayer.y = ny;
      currentPlayer.lastMoveTime = now;
      socket.emit("correct_position", { x: nx, y: ny });
    });

    // 5.1 Viagem Rápida pelo Mapa do Continente (Fast Travel)
    const getCombatLockRemainingSec = (player) => {
      if (!player) return 0;
      const now = Date.now();
      // Se algum monstro vivo no mesmo mapa estiver com aggro ativo no jogador, renova lastCombatTime
      for (const mon of gameEngine.monsters.values()) {
        if (mon.mapId === player.mapId && mon.state !== "DEAD" && mon.targetPlayerId === player.id) {
          player.lastCombatTime = now;
          break;
        }
      }
      const elapsed = now - (player.lastCombatTime || 0);
      if (elapsed < 8000) {
        return Math.max(1, Math.ceil((8000 - elapsed) / 1000));
      }
      return 0;
    };

    const doFastTravel = async (targetMapId, { bypassCombatCheck = false } = {}) => {
      if (!currentPlayer) return;
      if (currentPlayer.hp <= 0 || currentPlayer.isDead) {
        socket.emit("fast_travel_error", "💀 Você não pode viajar enquanto estiver derrotado!");
        return;
      }

      if (!bypassCombatCheck) {
        const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
        if (combatRemainingSec > 0) {
          const msg = `⚔️ Você não pode viajar durante o combate! Aguarde ${combatRemainingSec}s.`;
          socket.emit("fast_travel_error", msg);
          socket.emit("system_event", { category: "combat", text: msg });
          return;
        }
      }

      const targetMap = gameEngine.mapManager.getMap(targetMapId);
      if (!targetMap) {
        socket.emit("fast_travel_error", "Mapa de destino não encontrado no Continente.");
        return;
      }
      // 1.6 Mapas de teste (is_test_only) só podem ser acessados por administradores
      if (targetMap.isTestOnly && !authenticatedUser?.isAdmin) {
        socket.emit("fast_travel_error", "Este mapa é restrito à área de testes da administração.");
        return;
      }

      const w = (targetMap.data && targetMap.data.width) || Math.ceil((targetMap.width || 1600) / 32);
      const h = (targetMap.data && targetMap.data.height) || Math.ceil((targetMap.height || 1280) / 32);
      const cols = (targetMap.data && targetMap.data.layers && targetMap.data.layers.collision) || [];

      let centerTx = Math.floor(w / 2);
      let centerTy = Math.floor(h / 2);

      let foundX = centerTx;
      let foundY = centerTy;
      let found = false;
      for (let r = 0; r < Math.max(w, h); r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            const tx = centerTx + dx;
            const ty = centerTy + dy;
            if (tx >= 1 && tx < w - 1 && ty >= 1 && ty < h - 1) {
              const idx = ty * w + tx;
              if (cols[idx] === 0 || cols[idx] === undefined) {
                foundX = tx;
                foundY = ty;
                found = true;
                break;
              }
            }
          }
          if (found) break;
        }
        if (found) break;
      }

      const maxMapW = (targetMap.width && targetMap.width > 200) ? targetMap.width : (w * 32);
      const maxMapH = (targetMap.height && targetMap.height > 200) ? targetMap.height : (h * 32);
      const spawnX = (targetMap.spawnX && targetMap.spawnX >= 16 && targetMap.spawnX < maxMapW) ? targetMap.spawnX : (foundX * 32 + 16);
      const spawnY = (targetMap.spawnY && targetMap.spawnY >= 16 && targetMap.spawnY < maxMapH) ? targetMap.spawnY : (foundY * 32 + 16);

      const oldMapId = currentPlayer.mapId;
      socket.leave(oldMapId);
      io.to(oldMapId).emit("player_left", currentPlayer.id);

      currentPlayer.mapId = targetMap.id;
      currentPlayer.x = spawnX;
      currentPlayer.y = spawnY;
      currentPlayer.spawnProtectionUntil = Date.now() + 5000;

      try {
        const { db } = await import("../db/client.js");
        await db.execute({
          sql: "UPDATE characters SET map_id = ?, pos_x = ?, pos_y = ? WHERE id = ?",
          args: [targetMap.id, spawnX, spawnY, currentPlayer.id]
        });
      } catch (err) {
        console.error("[FastTravel] Erro ao persistir mapa:", err);
      }

      socket.join(targetMap.id);

      socket.emit("fast_travel_success", {
        player: currentPlayer.toSnapshot(),
        map: {
          id: targetMap.id,
          name: targetMap.name,
          version: targetMap.version,
          nativeWidth: targetMap.nativeWidth,
          nativeHeight: targetMap.nativeHeight,
          mapScale: targetMap.mapScale,
          map_scale: targetMap.mapScale,
          imageUrl: targetMap.imageUrl,
          imageVersion: targetMap.imageVersion,
          ...targetMap.data
        }
      });

      // Dispara eventos autoritativos de entrada no mapa (MAP_ENTER)
      if (targetMap.data?.events) {
        for (const ev of targetMap.data.events) {
          if (ev.trigger === "MAP_ENTER" || ev.trigger === "ON_MAP_ENTER") {
            handleAuthoritativeEvent(ev, "map_enter");
          }
        }
      }
    };

    socket.on("fast_travel_to_map", async ({ targetMapId }) => {
      await doFastTravel(targetMapId);
    });

    // 5.2 Obter Personagens e Níveis do Jogador para Troca Rápida In-Game
    socket.on("get_player_characters", async () => {
      try {
        const uid = currentPlayer?.userId || authenticatedUser?.userId;
        if (!uid) return socket.emit("player_characters_error", "Usuário não autenticado.");

        const charsRes = await db.execute({
          sql: `SELECT c.id, c.hero_id, MAX(c.level) as level, c.current_hp, c.max_hp, c.experience,
                       h.id as h_id, h.name as hero_name, h.archetype, h.sprite_key, h.portrait_url, h.description
                FROM hero_classes h
                LEFT JOIN characters c ON c.hero_id = h.id AND c.user_id = ?
                GROUP BY h.id
                ORDER BY h.id ASC`,
          args: [uid]
        });

        const characters = charsRes.rows.map(row => {
          const heroId = row.h_id || row.hero_id;
          return {
            heroId: heroId,
            heroName: row.hero_name,
            archetype: row.archetype,
            spriteKey: row.sprite_key,
            portraitUrl: row.portrait_url,
            description: row.description,
            level: row.level ? Number(row.level) : 1,
            hp: row.current_hp ? Number(row.current_hp) : null,
            maxHp: row.max_hp ? Number(row.max_hp) : null,
            isActive: currentPlayer?.heroId === heroId
          };
        });

        const now = Date.now();
        const lastSwitch = currentPlayer?.lastHeroSwitch || 0;
        const cooldownRemainingMs = Math.max(0, 10000 - (now - lastSwitch));

        socket.emit("player_characters_list", {
          characters,
          currentHeroId: currentPlayer?.heroId,
          cooldownRemainingMs
        });
      } catch (err) {
        console.error("[get_player_characters] Erro:", err);
        socket.emit("player_characters_error", "Erro ao buscar heróis do jogador.");
      }
    });

    // 5.3 Trocar de Herói In-Game com Cooldown de 10 Segundos
    socket.on("switch_hero_in_game", async ({ heroId }) => {
      // Bloqueia troca para herói em treinamento offline com Crach an Craite
      const tr = currentPlayer.flags?.crach_training;
      if (tr && tr.heroId === heroId && Date.now() < Number(tr.endsAt || 0)) {
        return socket.emit("switch_hero_error", `Este herói está em treinamento com Crach an Craite! Resgate-o ao término.`);
      }

      try {
        if (!currentPlayer || currentPlayer.hp <= 0) {
          return socket.emit("switch_hero_error", "Você precisa estar vivo e conectado para trocar de herói.");
        }

        // 1.6 Respeitar bloqueio de combate ao trocar de herói in-game
        const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
        if (combatRemainingSec > 0) {
          return socket.emit("switch_hero_error", `⚔️ Você não pode trocar de herói durante o combate! Aguarde ${combatRemainingSec}s.`);
        }

        if (currentPlayer.heroId === heroId) {
          return socket.emit("switch_hero_error", "Você já está em batalha com este herói!");
        }

        const now = Date.now();
        if (currentPlayer.lastHeroSwitch && (now - currentPlayer.lastHeroSwitch < 10000)) {
          const remaining = Math.ceil((10000 - (now - currentPlayer.lastHeroSwitch)) / 1000);
          return socket.emit("switch_hero_error", `Aguarde ${remaining}s de recarga para trocar de herói novamente!`);
        }

        const hero = gameData.heroes.get(heroId);
        if (!hero) {
          return socket.emit("switch_hero_error", "Herói inválido!");
        }

        // 1. Salva o progresso do herói que está saindo
        await PersistenceManager.savePlayer(currentPlayer);
        const oldCharId = currentPlayer.id;

        // 2. Carrega ou cria o novo herói
        const userId = currentPlayer.userId;
        const charId = `char_${userId}_${heroId}`;
        let charRow = await AuthManager.loadCharacter(charId, userId);

        if (!charRow) {
          let safeHeroCharName = String(hero.name || heroId).trim();
          if (!isValidDisplayName(safeHeroCharName)) {
            safeHeroCharName = safeHeroCharName
              .replace(/[^\p{L}\p{N} ]+/gu, "")
              .replace(/\s+/g, " ")
              .trim()
              .slice(0, 20)
              .trim();
            if (!isValidDisplayName(safeHeroCharName)) {
              safeHeroCharName = "Bruxo";
            }
          }
          await db.execute({
            sql: `INSERT INTO characters 
                  (id, user_id, hero_id, name, level, experience, current_hp, max_hp, current_energy, max_energy, pos_x, pos_y, map_id, gold)
                  VALUES (?, ?, ?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, 50)`,
            args: [charId, userId, heroId, safeHeroCharName, hero.base_hp, hero.base_hp, hero.base_energy, hero.base_energy, currentPlayer.x, currentPlayer.y, currentPlayer.mapId]
          });
          await PersistenceManager.grantInitialEquipment(charId, hero);
          charRow = {
            id: charId,
            user_id: userId,
            hero_id: heroId,
            name: safeHeroCharName,
            level: 1,
            experience: 0,
            current_hp: hero.base_hp,
            max_hp: hero.base_hp,
            current_energy: hero.base_energy,
            max_energy: hero.base_energy,
            pos_x: currentPlayer.x,
            pos_y: currentPlayer.y,
            map_id: currentPlayer.mapId,
            gold: 50
          };
        }

        // 3. Aplica os atributos do novo herói mantendo a posição atual no mapa
        currentPlayer.id = charRow.id;
        currentPlayer.name = charRow.name || hero.name;
        currentPlayer.switchHero(heroId, charRow);

        // 4. Carrega inventário do novo herói e recalcula atributos com equipamentos
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
        currentPlayer.recalculateStats();

        // 5. Obtém as habilidades exatas do novo herói
        const heroSkills = gameData.getSkillsForHero(heroId);

        // 6. Notifica o jogador local
        socket.emit("switch_hero_success", {
          player: currentPlayer.toSnapshot(),
          skills: heroSkills,
          inventory: currentPlayer.inventory,
          cooldownMs: 10000
        });

        // 7. Notifica todos no mapa para atualizar a renderização do sprite do jogador
        io.to(currentPlayer.mapId).emit("player_hero_switched", {
          id: currentPlayer.id,
          oldId: oldCharId,
          socketId: socket.id,
          userId: currentPlayer.userId,
          heroId: currentPlayer.heroId,
          heroName: currentPlayer.hero?.name || hero.name,
          spriteKey: hero.sprite_key || heroId,
          name: currentPlayer.name,
          level: currentPlayer.level,
          x: currentPlayer.x,
          y: currentPlayer.y,
          facing: currentPlayer.facing
        });
      } catch (err) {
        console.error("[switch_hero_in_game] Erro:", err);
        socket.emit("switch_hero_error", "Erro ao alternar de herói.");
      }
    });

    // 6. Lançamento de Habilidades (1 a 8)
    socket.on("player_cast_skill", ({ slot, targetData }) => {
      if (!currentPlayer || currentPlayer.hp <= 0) return;

      // Quebra proteção de renascimento ao atacar ou lançar habilidade
      if (currentPlayer.spawnProtectionUntil && Date.now() < currentPlayer.spawnProtectionUntil) {
        currentPlayer.spawnProtectionUntil = 0;
        io.to(currentPlayer.mapId).emit("player_protection_ended", { playerId: currentPlayer.id });
      }

      const fromX = currentPlayer.x;
      const fromY = currentPlayer.y;
      const result = gameEngine.combat.handlePlayerSkillCast(currentPlayer, slot, targetData);

      if (result.success && currentPlayer._inBaraoDuel && Number(slot) > 1) {
        currentPlayer._baraoCheated = true;
      }

      if (!result.success) {
        socket.emit("skill_cast_failed", { slot, reason: result.reason });
      } else {
        if (result.movedPlayer) {
          currentPlayer.resetMovementBudget();
        }
        io.to(currentPlayer.mapId).emit("skill_executed", {
          playerId: currentPlayer.id,
          slot,
          skillId: result.skillId,
          skillName: result.skillName,
          animationId: result.animationId,
          castAnim: result.castAnim,
          cooldownMs: result.cooldownMs,
          fromX: result.fromX ?? fromX,
          fromY: result.fromY ?? fromY,
          x: currentPlayer.x,
          y: currentPlayer.y,
          movedPlayer: Boolean(result.movedPlayer),
          targetX: result.targetX,
          targetY: result.targetY,
          angle: result.angle,
          facing: result.facing || currentPlayer.facing,
          targetId: result.targetId,
          events: result.events
        });
      }
    });

    // 6.1 Alternância de Postura / Modo Exclusivo do Herói ([Z])
    socket.on("player_toggle_stance", ({ stance } = {}) => {
      if (!currentPlayer || currentPlayer.hp <= 0 || currentPlayer.isDead) return;
      const now = Date.now();
      if (currentPlayer.lastStanceToggle && now - currentPlayer.lastStanceToggle < 1400) {
        return;
      }
      const nextStance = (stance === "mode_b" || stance === "silver" || stance === "strong") ? "mode_b" : "mode_a";
      currentPlayer.setStance(nextStance);
      const cfg = getHeroStanceConfig(currentPlayer.heroId, nextStance);
      io.to(currentPlayer.mapId).emit("player_stance_changed", {
        playerId: currentPlayer.id,
        heroId: currentPlayer.heroId,
        stance: nextStance,
        stanceName: cfg.name,
        tint: cfg.tint,
        color: cfg.color,
        icon: cfg.icon
      });
    });

    // 7. Chat com Abas e Canais (Geral, Grupo, Guilda, Sussurro) + Rate-Limit + Escape HTML no servidor (#23)
    const escapeHtmlServer = (str) => String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

    socket.on("send_chat", async ({ text, channel = "general", to } = {}) => {
      if (!currentPlayer || typeof text !== "string" || text.trim().length === 0) return;
      if (!enforceLimit("send_chat", 5, 15, 5000)) return;
      const rawTrimmed = text.trim().slice(0, 120);

      if (rawTrimmed.startsWith("/map ")) {
        const dest = rawTrimmed.replace("/map ", "").trim();
        await doFastTravel(dest);
        return;
      }

      const cleanText = escapeHtmlServer(rawTrimmed);

      if (channel === "whisper" && to) {
        for (const p of gameEngine.players.values()) {
          if (p.name.toLowerCase() === to.toLowerCase()) {
            const whisperPayload = {
              channel: "whisper",
              sender: currentPlayer.name,
              senderId: currentPlayer.id,
              heroTitle: currentPlayer.hero.title,
              text: cleanText,
              ts: Date.now()
            };
            io.to(p.socketId).emit("chat_broadcast", whisperPayload);
            socket.emit("chat_broadcast", whisperPayload);
            return;
          }
        }
        return socket.emit("system_event", { category: "system", text: `Jogador "${to}" não está online.` });
      }

      if (channel === "party" && currentPlayer.partyId) {
        const party = gameEngine.parties.get(currentPlayer.partyId);
        if (party) {
          for (const memberId of party.members) {
            for (const p of gameEngine.players.values()) {
              if (p.id === memberId) {
                io.to(p.socketId).emit("chat_broadcast", {
                  channel: "party",
                  sender: currentPlayer.name,
                  senderId: currentPlayer.id,
                  heroTitle: currentPlayer.hero.title,
                  text: cleanText,
                  ts: Date.now()
                });
              }
            }
          }
          return;
        }
      }

      // Canal Geral
      io.to(currentPlayer.mapId).emit("chat_broadcast", {
        channel: "general",
        sender: currentPlayer.name,
        senderId: currentPlayer.id,
        heroTitle: currentPlayer.hero.title,
        text: cleanText,
        ts: Date.now()
      });
    });

    // 7.5 SISTEMA DE GRUPO (PARTY) E AMIGOS ONLINE
    socket.on("party_invite", ({ targetName }) => {
      if (!currentPlayer) return;
      const targetClean = (targetName || "").trim().toLowerCase();
      let targetPlayer = null;
      for (const p of gameEngine.players.values()) {
        if (p.name.toLowerCase() === targetClean && p.id !== currentPlayer.id) {
          targetPlayer = p;
          break;
        }
      }

      if (!targetPlayer) {
        return socket.emit("system_event", { category: "system", text: `Jogador "${targetName}" não foi encontrado online no Continente.` });
      }

      if (targetPlayer.partyId) {
        return socket.emit("system_event", { category: "system", text: `"${targetPlayer.name}" já pertence a outro grupo de caça.` });
      }

      io.to(targetPlayer.socketId).emit("party_invite_received", {
        fromName: currentPlayer.name,
        fromHero: currentPlayer.hero?.name || "Bruxo",
        fromLevel: currentPlayer.level,
        fromId: currentPlayer.id
      });

      socket.emit("system_event", { category: "system", text: `Convite de grupo enviado para "${targetPlayer.name}".` });
    });

    socket.on("party_accept", ({ fromId }) => {
      if (!currentPlayer) return;
      let leaderPlayer = null;
      for (const p of gameEngine.players.values()) {
        if (p.id === fromId) {
          leaderPlayer = p;
          break;
        }
      }

      if (!leaderPlayer) {
        return socket.emit("system_event", { category: "system", text: "O líder do grupo não está mais online." });
      }

      let partyId = leaderPlayer.partyId;
      if (!partyId || !gameEngine.parties.has(partyId)) {
        partyId = `party_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        leaderPlayer.partyId = partyId;
        gameEngine.parties.set(partyId, {
          id: partyId,
          leaderId: leaderPlayer.id,
          members: new Set([leaderPlayer.id])
        });
      }

      const party = gameEngine.parties.get(partyId);
      if (party.members.size >= 4) {
        return socket.emit("system_event", { category: "system", text: "Este grupo já atingiu a capacidade máxima de 4 membros." });
      }

      party.members.add(currentPlayer.id);
      currentPlayer.partyId = partyId;

      // Sincroniza estado da party para todos os membros
      const memberSnapshots = [];
      for (const memId of party.members) {
        for (const p of gameEngine.players.values()) {
          if (p.id === memId) {
            memberSnapshots.push({
              id: p.id,
              name: p.name,
              hero: p.hero?.name || "Herói",
              level: p.level,
              hp: p.hp,
              maxHp: p.maxHp,
              energy: p.energy,
              maxEnergy: p.maxEnergy,
              isLeader: memId === party.leaderId
            });
          }
        }
      }

      for (const memId of party.members) {
        for (const p of gameEngine.players.values()) {
          if (p.id === memId) {
            io.to(p.socketId).emit("party_update", memberSnapshots);
            io.to(p.socketId).emit("system_event", { category: "system", text: `${currentPlayer.name} entrou para o grupo de caça!` });
          }
        }
      }
    });

    socket.on("party_leave", () => {
      if (!currentPlayer || !currentPlayer.partyId) return;
      const partyId = currentPlayer.partyId;
      const party = gameEngine.parties.get(partyId);
      if (party) {
        party.members.delete(currentPlayer.id);
        currentPlayer.partyId = null;

        if (party.members.size <= 1) {
          // Desfaz a party se sobrou apenas 1 ou nenhum
          for (const remainingId of party.members) {
            for (const p of gameEngine.players.values()) {
              if (p.id === remainingId) {
                p.partyId = null;
                io.to(p.socketId).emit("party_update", []);
                io.to(p.socketId).emit("system_event", { category: "system", text: "O grupo foi desfeito." });
              }
            }
          }
          gameEngine.parties.delete(partyId);
        } else {
          // Se o líder saiu, passa liderança
          if (party.leaderId === currentPlayer.id) {
            party.leaderId = Array.from(party.members)[0];
          }
          const memberSnapshots = [];
          for (const memId of party.members) {
            for (const p of gameEngine.players.values()) {
              if (p.id === memId) {
                memberSnapshots.push({
                  id: p.id,
                  name: p.name,
                  hero: p.hero?.name || "Herói",
                  level: p.level,
                  hp: p.hp,
                  maxHp: p.maxHp,
                  energy: p.energy,
                  maxEnergy: p.maxEnergy,
                  isLeader: memId === party.leaderId
                });
              }
            }
          }
          for (const memId of party.members) {
            for (const p of gameEngine.players.values()) {
              if (p.id === memId) {
                io.to(p.socketId).emit("party_update", memberSnapshots);
                io.to(p.socketId).emit("system_event", { category: "system", text: `${currentPlayer.name} abandonou o grupo.` });
              }
            }
          }
        }
      }
      socket.emit("party_update", []);
      socket.emit("system_event", { category: "system", text: "Você abandonou o grupo de caça." });
    });

    // Transferência direta de itens entre membros do mesmo grupo
    socket.on("party_transfer_item", async ({ inventoryId, targetPlayerId }) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      return withPlayerLock(currentPlayer.id, async () => {
        if (!currentPlayer.partyId || !gameEngine.parties.has(currentPlayer.partyId)) {
          return socket.emit("system_event", { category: "system", text: "Você precisa pertencer a um grupo para transferir itens." });
        }

        const party = gameEngine.parties.get(currentPlayer.partyId);
        if (!party.members.has(targetPlayerId)) {
          return socket.emit("system_event", { category: "system", text: "O destinatário não faz parte do seu grupo." });
        }

        let targetPlayer = null;
        for (const p of gameEngine.players.values()) {
          if (p.id === targetPlayerId) {
            targetPlayer = p;
            break;
          }
        }

        if (!targetPlayer) {
          return socket.emit("system_event", { category: "system", text: "O aliado do grupo está offline no momento." });
        }

      try {
          const itemRow = (currentPlayer.inventory || []).find(i => i.id === inventoryId);
          if (!itemRow) {
            return socket.emit("system_event", { category: "system", text: "Item não encontrado no seu inventário." });
          }
          if (itemRow.equipped === 1) {
            return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de enviá-lo para um aliado." });
          }

          const itemName = itemRow.name || itemRow.code || "Item";

          if (itemRow.quantity > 1) {
            const decRes = await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 1 WHERE id = ? AND character_id = ? AND quantity >= 1", args: [itemRow.id, currentPlayer.id] });
            if (decRes.rowsAffected === 0) return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
            itemRow.quantity -= 1;
          } else {
            const delRes = await db.execute({ sql: "DELETE FROM inventory WHERE id = ? AND character_id = ?", args: [itemRow.id, currentPlayer.id] });
            if (delRes.rowsAffected === 0) return socket.emit("system_event", { category: "system", text: "Item já transferido ou indisponível." });
            currentPlayer.inventory = currentPlayer.inventory.filter(i => i.id !== itemRow.id);
          }

          await PersistenceManager.addItemToInventory(targetPlayer.id, itemRow.item_id || itemRow.code, 1);
          targetPlayer.inventory = await PersistenceManager.getInventory(targetPlayer.id);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          io.to(targetPlayer.socketId).emit("inventory_data", { items: targetPlayer.inventory, gold: targetPlayer.gold });

          socket.emit("system_event", { category: "system", text: `🎁 Você enviou [${itemName}] para seu aliado ${targetPlayer.name}!` });
          io.to(targetPlayer.socketId).emit("system_event", { category: "system", text: `🎁 ${currentPlayer.name} enviou [${itemName}] para o seu inventário!` });
        } catch (err) {
          console.error("[Party] Erro na transferência de item:", err.message);
          socket.emit("system_event", { category: "system", text: "Erro ao transferir item para o aliado." });
        }
      });
    });

    // Teletransporte rápido até membro do grupo
    socket.on("party_teleport_to", async ({ targetId }) => {
      if (!currentPlayer || currentPlayer.isDead) {
        return socket.emit("system_event", { category: "system", text: "Você não pode se teletransportar enquanto estiver derrotado." });
      }
      const combatRemainingSec = getCombatLockRemainingSec(currentPlayer);
      if (combatRemainingSec > 0) {
        const msg = `⚔️ Você não pode viajar durante o combate! Aguarde ${combatRemainingSec}s.`;
        socket.emit("fast_travel_error", msg);
        return socket.emit("system_event", { category: "combat", text: msg });
      }
      if (!currentPlayer.partyId || !gameEngine.parties.has(currentPlayer.partyId)) {
        return socket.emit("system_event", { category: "system", text: "Você precisa pertencer a um grupo para se teletransportar até um aliado." });
      }

      const party = gameEngine.parties.get(currentPlayer.partyId);
      if (!party.members.has(targetId)) {
        return socket.emit("system_event", { category: "system", text: "Este jogador não pertence ao seu grupo." });
      }

      let targetPlayer = null;
      for (const p of gameEngine.players.values()) {
        if (p.id === targetId) {
          targetPlayer = p;
          break;
        }
      }

      if (!targetPlayer) {
        return socket.emit("system_event", { category: "system", text: "O aliado do grupo não está online no momento." });
      }

      const destX = targetPlayer.x + 28;
      const destY = targetPlayer.y + 28;

      if (currentPlayer.mapId !== targetPlayer.mapId) {
        socket.leave(currentPlayer.mapId);
        currentPlayer.mapId = targetPlayer.mapId;
        currentPlayer.x = destX;
        currentPlayer.y = destY;
        socket.join(currentPlayer.mapId);
        socket.emit("change_map", {
          mapId: targetPlayer.mapId,
          spawnX: destX,
          spawnY: destY
        });
      } else {
        currentPlayer.x = destX;
        currentPlayer.y = destY;
        socket.emit("correct_position", { x: destX, y: destY });
      }

      currentPlayer.spawnProtectionUntil = Date.now() + 2000;
      PersistenceManager.savePlayer(currentPlayer);

      socket.emit("system_event", { category: "system", text: `🌀 Você se teletransportou para próximo de ${targetPlayer.name}!` });
      io.to(targetPlayer.socketId).emit("system_event", { category: "system", text: `🌀 ${currentPlayer.name} se teletransportou para junto de você!` });
      io.to(currentPlayer.mapId).emit("player_respawned_world", {
        playerId: currentPlayer.id,
        x: currentPlayer.x,
        y: currentPlayer.y,
        spawnProtectionUntil: currentPlayer.spawnProtectionUntil
      });
    });

    // AMIGOS ONLINE (usa coluna real character_id da tabela friends para armazenar userId)
    socket.on("friends_list", async () => {
      if (!currentPlayer) return;
      try {
        const res = await db.execute({
          sql: "SELECT f.*, u.username as friend_name FROM friends f JOIN users u ON f.friend_id = u.id WHERE f.character_id = ? AND f.status = 'accepted'",
          args: [currentPlayer.userId]
        });
        const pendingRes = await db.execute({
          sql: "SELECT f.*, u.username as sender_name FROM friends f JOIN users u ON f.character_id = u.id WHERE f.friend_id = ? AND f.status = 'pending'",
          args: [currentPlayer.userId]
        });

        const list = res.rows.map(r => {
          let isOnline = false;
          let currentHero = null;
          let level = 1;
          for (const p of gameEngine.players.values()) {
            if (p.userId === r.friend_id || p.name.toLowerCase() === (r.friend_name || "").toLowerCase()) {
              isOnline = true;
              currentHero = p.hero?.name;
              level = p.level;
              break;
            }
          }
          return {
            id: r.id,
            friendId: r.friend_id,
            name: r.friend_name || "Companheiro",
            status: "accepted",
            incoming: false,
            isOnline,
            hero: currentHero,
            level
          };
        });
        for (const pr of pendingRes.rows) {
          list.unshift({
            id: pr.id,
            friendId: pr.character_id,
            name: pr.sender_name || "Bruxo",
            status: "pending",
            incoming: true,
            isOnline: false,
            hero: null,
            level: 1
          });
        }

        socket.emit("friends_data", list);
      } catch (err) {
        console.error("[Friends] Erro ao carregar amigos:", err.message);
        socket.emit("friends_data", []);
      }
    });

    socket.on("friend_add", async ({ friendName } = {}) => {
      if (!currentPlayer || !friendName) return;
      if (!enforceLimit("friend_add", 5, 15, 30000)) return;
      try {
        const cleanName = friendName.trim();
        const userRes = await db.execute({
          sql: "SELECT id, username FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1",
          args: [cleanName]
        });

        if (userRes.rows.length === 0) {
          return socket.emit("system_event", { category: "system", text: `Bruxo ou usuário "${cleanName}" não encontrado no registro real.` });
        }

        const friendUser = userRes.rows[0];
        if (friendUser.id === currentPlayer.userId) {
          return socket.emit("system_event", { category: "system", text: "Você não pode adicionar a si mesmo como amigo." });
        }

        const friendRowId = `fr_${currentPlayer.userId}_${friendUser.id}`;
        await db.execute({
          sql: "INSERT INTO friends (id, character_id, friend_id, status) VALUES (?, ?, ?, 'pending') ON CONFLICT(id) DO NOTHING",
          args: [friendRowId, currentPlayer.userId, friendUser.id]
        });

        socket.emit("system_event", { category: "system", text: `Solicitação de amizade enviada para "${friendUser.username}".` });
      } catch (err) {
        console.error("[Friends] Erro ao adicionar amigo:", err.message);
      }
    });

    // Fase 3.5 (Item K): Aceitar, recusar e remover amizade na tabela friends
    socket.on("friend_accept", async ({ friendUserId } = {}) => {
      if (!currentPlayer || !friendUserId) return;
      try {
        await db.execute({
          sql: "UPDATE friends SET status = 'accepted' WHERE character_id = ? AND friend_id = ?",
          args: [friendUserId, currentPlayer.userId]
        });
        const reciprocalId = `fr_${currentPlayer.userId}_${friendUserId}`;
        await db.execute({
          sql: "INSERT INTO friends (id, character_id, friend_id, status) VALUES (?, ?, ?, 'accepted') ON CONFLICT(id) DO UPDATE SET status = 'accepted'",
          args: [reciprocalId, currentPlayer.userId, friendUserId]
        });
        socket.emit("system_event", { category: "system", text: "Solicitação de amizade aceita!" });
      } catch (err) {
        console.error("[Friends] Erro ao aceitar amigo:", err.message);
      }
    });

    socket.on("friend_reject", async ({ friendUserId } = {}) => {
      if (!currentPlayer || !friendUserId) return;
      try {
        await db.execute({
          sql: "DELETE FROM friends WHERE (character_id = ? AND friend_id = ?) OR (character_id = ? AND friend_id = ?)",
          args: [friendUserId, currentPlayer.userId, currentPlayer.userId, friendUserId]
        });
        socket.emit("system_event", { category: "system", text: "Solicitação de amizade recusada/removida." });
      } catch (err) {
        console.error("[Friends] Erro ao recusar amigo:", err.message);
      }
    });

    // 8. Inventário & Equipamento
    socket.on("get_inventory", async () => {
      if (!currentPlayer) return;
      currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
      socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
    });

    socket.on("use_item", async ({ inventoryId }) => {
      if (!currentPlayer || currentPlayer.hp <= 0) return;
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) return;

        const itemDef = gameData.items?.get(itemRow.item_id) || gameData.items?.get(itemRow.code);
        if (itemRow.status === "unimplemented" || itemDef?.status === "unimplemented") {
          return socket.emit("system_event", { category: "system", text: "Este item ainda não está disponível para uso." });
        }

        let used = false;
        let consume = true;
        let consumeQty = 1;
        let message = "";

        const effectRes = await WitcherItemEffects.onUseItem(currentPlayer, itemRow, itemDef, gameEngine);
        if (effectRes.used) {
          used = true;
          consume = effectRes.consume !== false;
          consumeQty = Math.max(1, Number(effectRes.consumeQty || 1));
          message = effectRes.message;
        } else if (itemRow.use_effect) {
          // 1.1 Execução segura de use_effect via whitelist validada por schema (zero eval/Function)
          const parsedEff = validateWithSchema(UseEffectSchema, itemRow.use_effect, 16384);
          if (parsedEff.ok && Array.isArray(parsedEff.value) && parsedEff.value.length > 0) {
            const notes = [];
            for (const act of parsedEff.value) {
              if (act.action === "healHp") {
                currentPlayer.heal(act.amount);
                notes.push(`+${act.amount} HP`);
              } else if (act.action === "healEnergy") {
                currentPlayer.energy = Math.min(currentPlayer.maxEnergy, currentPlayer.energy + act.amount);
                notes.push(`+${act.amount} Vigor`);
              } else if (act.action === "healOverTime") {
                currentPlayer.buffs.set("heal_over_time", {
                  expiresAt: Date.now() + act.durationMs,
                  hpPerSec: act.hpPerSec
                });
                notes.push(`+${act.hpPerSec} HP/s por ${Math.round(act.durationMs / 1000)}s`);
              } else if (act.action === "applyBuff") {
                currentPlayer.buffs.set(act.buff, { expiresAt: Date.now() + act.durationMs, amount: act.amount || 0 });
                notes.push(`Buff ${act.buff}`);
              } else if (act.action === "setSwitch") {
                if (act.scope === "global") {
                  await db.execute({ sql: "UPDATE game_switches SET value = ? WHERE id = ?", args: [act.value ? 1 : 0, act.switchId] });
                } else {
                  await db.execute({
                    sql: "INSERT INTO character_switches (character_id, switch_id, is_active) VALUES (?, ?, ?) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = excluded.is_active",
                    args: [currentPlayer.id, act.switchId, act.value ? 1 : 0]
                  });
                }
              } else if (act.action === "addVar") {
                if (act.scope === "global") {
                  await db.execute({ sql: "UPDATE game_variables SET value = value + ? WHERE id = ?", args: [act.delta, act.variableId] });
                } else {
                  await db.execute({
                    sql: "INSERT INTO character_variables (character_id, variable_id, value) VALUES (?, ?, ?) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = value + excluded.value",
                    args: [currentPlayer.id, act.variableId, act.delta]
                  });
                }
              }
            }
            used = true;
            message = `Você usou ${itemRow.name || "item"}${notes.length ? ` (${notes.join(", ")})` : ""}!`;
          }
        }

        if (used) {
          if (consume) {
            if (itemRow.quantity > consumeQty) {
              await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [consumeQty, itemRow.id] });
              itemRow.quantity -= consumeQty;
            } else {
              await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [itemRow.id] });
              currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);
            }
          }
          socket.emit("system_event", { category: "system", text: message });
          socket.emit("self_stats", currentPlayer.toSelfStats());
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        }
      } catch (err) {
        console.error("[Item] Erro ao consumir item:", err.message);
      }
    });

    socket.on("equip_item", async ({ inventoryId }) => {
      if (!currentPlayer) return;
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow || !itemRow.equip_slot) {
          return socket.emit("system_event", { category: "system", text: "Este item não pode ser equipado em nenhum slot de armadura ou arma." });
        }

        // Suporte para 3 Acessórios simultâneos e slots universais
        const isAccessory = (slot) => ["acessorio", "acessorio_1", "acessorio_2", "acessorio_3", "accessory", "helm", "medallion", "amulet", "trophy", "ring"].includes(slot);

        if (isAccessory(itemRow.equip_slot)) {
          const equippedAccs = (currentPlayer.inventory || []).filter(i => i.equipped === 1 && isAccessory(i.equip_slot) && i.id !== itemRow.id);
          if (equippedAccs.length >= 3) {
            // Se já tem 3 acessórios equipados, desequipa o primeiro
            const toUnequip = equippedAccs[0];
            await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [toUnequip.id] });
            toUnequip.equipped = 0;
          }
        } else {
          // Desequipa qualquer outro item que esteja no mesmo slot (vestimenta, armas, luvas, botas)
          const currentEquippedInSlot = (currentPlayer.inventory || []).find(
            (i) => i.equip_slot === itemRow.equip_slot && i.equipped === 1 && i.id !== itemRow.id
          );
          if (currentEquippedInSlot) {
            await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [currentEquippedInSlot.id] });
            currentEquippedInSlot.equipped = 0;
          }
        }

        // Marca o novo item como equipado
        await db.execute({ sql: "UPDATE inventory SET equipped = 1 WHERE id = ?", args: [itemRow.id] });
        itemRow.equipped = 1;

        // Recalcula atributos do personagem
        currentPlayer.recalculateStats();
        await PersistenceManager.savePlayer(currentPlayer);

        socket.emit("system_event", { category: "system", text: `Você equipou ${itemRow.name}!` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
      } catch (err) {
        console.error("[Item] Erro ao equipar item:", err.message);
      }
    });

    socket.on("unequip_item", async ({ inventoryId }) => {
      if (!currentPlayer) return;
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) return;

        await db.execute({ sql: "UPDATE inventory SET equipped = 0 WHERE id = ?", args: [itemRow.id] });
        itemRow.equipped = 0;

        currentPlayer.recalculateStats();
        await PersistenceManager.savePlayer(currentPlayer);

        socket.emit("system_event", { category: "system", text: `Você desequipou ${itemRow.name}.` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("self_stats", currentPlayer.toSelfStats());
      } catch (err) {
        console.error("[Item] Erro ao desequipar item:", err.message);
      }
    });

    socket.on("drop_item", async ({ inventoryId }) => {
      if (!currentPlayer) return;
      try {
        const itemRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!itemRow) return;

        await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [itemRow.id] });
        currentPlayer.inventory = currentPlayer.inventory.filter((i) => i.id !== itemRow.id);

        if (itemRow.equipped === 1) {
          currentPlayer.recalculateStats();
          await PersistenceManager.savePlayer(currentPlayer);
          socket.emit("self_stats", currentPlayer.toSelfStats());
        }

        socket.emit("system_event", { category: "system", text: `Você largou ${itemRow.name} no chão do Continente.` });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
      } catch (err) {
        console.error("[Item] Erro ao largar item:", err.message);
      }
    });

    // 9. Correio (Mailbox)
    socket.on("mail_list", async () => {
      if (!currentPlayer) return;
      try {
        const res = await db.execute({
          sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
          args: [currentPlayer.id]
        });
        const mails = res.rows.map((m) => ({
          ...m,
          items: JSON.parse(m.items || "[]")
        }));
        socket.emit("mail_data", mails);
      } catch (err) {
        console.error("[Mail] Erro ao listar mensagens:", err.message);
      }
    });

    socket.on("mail_claim", async ({ mailId }) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          // Bloqueio atômico inicial: marca claimed = 1 garantindo que só resgata 1 vez
          const claimRes = await db.execute({
            sql: "UPDATE mail SET claimed = 1, read = 1 WHERE id = ? AND to_character_id = ? AND claimed = 0",
            args: [mailId, currentPlayer.id]
          });
          if (claimRes.rowsAffected === 0) return;

          const mailRes = await db.execute({
            sql: "SELECT * FROM mail WHERE id = ? AND to_character_id = ? LIMIT 1",
            args: [mailId, currentPlayer.id]
          });
          if (mailRes.rows.length === 0) return;
          const mail = mailRes.rows[0];

          // Concede ouro (Item 2.1 & 3.6: SQL atômico + applyGoldAtomic + audit_transactions)
          if (mail.gold > 0) {
            await db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [mail.gold, currentPlayer.id] });
            currentPlayer.applyGoldAtomic(mail.gold);
            PersistenceManager.logAuditTransaction({
              characterId: currentPlayer.id,
              userId: currentPlayer.userId,
              type: "mail_claim",
              goldDelta: mail.gold,
              balanceAfter: currentPlayer.gold,
              ref: mailId,
              ip: clientIp
            });
            socket.emit("gold_gained", { amount: mail.gold });
          }

          // Concede itens
          const items = JSON.parse(mail.items || "[]");
          for (const it of items) {
            await PersistenceManager.addItemToInventory(currentPlayer.id, it.itemId, it.qty || 1);
          }

          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("system_event", { category: "system", text: "Recompensas da carta resgatadas com sucesso!" });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });

          // Atualiza correio
          const updatedMails = await db.execute({
            sql: "SELECT * FROM mail WHERE to_character_id = ? ORDER BY created_at DESC",
            args: [currentPlayer.id]
          });
          socket.emit("mail_data", updatedMails.rows.map((m) => ({ ...m, items: JSON.parse(m.items || "[]") })));
        } catch (err) {
          console.error("[Mail] Erro ao resgatar carta:", err.message);
        }
      });
    });

    // 10. Mercado de Jogadores (Leilão)
    socket.on("market_browse", async () => {
      if (!enforceLimit("market_browse", 10, 30, 15000)) return;
      try {
        const res = await db.execute({
          sql: `SELECT ml.*, it.name, it.icon_url, it.rarity 
                FROM market_listings ml
                JOIN items it ON ml.item_id = it.id
                WHERE ml.status = 'active' AND ml.ends_at > CURRENT_TIMESTAMP
                ORDER BY ml.created_at DESC LIMIT 50`,
          args: []
        });
        socket.emit("market_data", { listings: res.rows });
      } catch (err) {
        console.error("[Market] Erro ao listar leilões:", err.message);
      }
    });

    socket.on("market_list_item", async ({ inventoryId, qty = 1, minPrice, buyoutPrice, durationHours = 24 } = {}) => {
      if (!currentPlayer) return;
      if (!enforceLimit("market_list_item", 5, 15, 30000)) return;
      const safeQty = Math.floor(Number(qty));
      const safeMinPrice = Math.floor(Number(minPrice));
      const safeBuyout = buyoutPrice ? Math.floor(Number(buyoutPrice)) : null;
      const safeDur = Math.max(1, Math.min(72, Math.floor(Number(durationHours) || 24)));
      if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 999 || !Number.isFinite(safeMinPrice) || safeMinPrice <= 0 || safeMinPrice > 10000000) {
        return socket.emit("system_event", { category: "system", text: "Quantidade ou preço inválido para o leilão." });
      }
      qty = safeQty; minPrice = safeMinPrice; buyoutPrice = safeBuyout; durationHours = safeDur;
      try {
        const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!invRow || invRow.quantity < qty) {
          return socket.emit("system_event", { category: "system", text: "Item não encontrado no alforje para leiloar." });
        }

        // Fase 5 (5.8): Cobra taxa de listagem configurável em game_settings (padrão 5%)
        const feePct = Number(gameData.getSetting("market_listing_fee_pct", 5)) || 0;
        const listingFee = feePct > 0 ? Math.max(1, Math.ceil(minPrice * (feePct / 100))) : 0;
        if (listingFee > 0) {
          if (Number(currentPlayer.gold || 0) < listingFee) {
            return socket.emit("system_event", { category: "system", text: `Ouro insuficiente para a taxa de listagem (${listingFee} ouro).` });
          }
          currentPlayer.gold -= listingFee;
          currentPlayer.markDirty?.("gold");
          await PersistenceManager.savePlayer(currentPlayer, { force: true });
          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                  VALUES (?, ?, ?, 'market_listing_fee', ?, ?, ?, ?, ?)`,
            args: [`tx_mfee_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, -listingFee, invRow.item_id, qty, currentPlayer.gold, `fee_${feePct}pct`]
          }).catch(() => {});
        }

        // Remove item do inventário para custódia do leilão
        if (invRow.quantity > qty) {
          await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [qty, invRow.id] });
        } else {
          await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [invRow.id] });
        }
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

        const listingId = `list_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        await db.execute({
          sql: `INSERT INTO market_listings 
                (id, seller_character_id, seller_name, item_id, qty, min_price, buyout_price, duration_h, ends_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+' || ? || ' hours'))`,
          args: [listingId, currentPlayer.id, currentPlayer.name, invRow.item_id, qty, minPrice, buyoutPrice || null, durationHours, durationHours]
        });

        socket.emit("system_event", { category: "system", text: "Seu item foi colocado em leilão com sucesso!" });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
      } catch (err) {
        console.error("[Market] Erro ao criar anúncio:", err.message);
      }
    });

    socket.on("market_buyout", async ({ listingId }) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const listRes = await db.execute({
            sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' LIMIT 1",
            args: [listingId]
          });
          if (listRes.rows.length === 0) {
            return socket.emit("system_event", { category: "system", text: "Este anúncio já foi vendido ou expirou." });
          }
          const listing = listRes.rows[0];

          if (!listing.buyout_price || currentPlayer.gold < listing.buyout_price) {
            return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
          }

          // Trava atômica no anúncio PRIMEIRO para garantir exclusividade absoluta de compra no banco
          const markRes = await db.execute({
            sql: "UPDATE market_listings SET status = 'sold' WHERE id = ? AND status = 'active'",
            args: [listingId]
          });
          if (markRes.rowsAffected === 0) {
            return socket.emit("system_event", { category: "system", text: "Outro jogador arrematou este item instantes antes." });
          }

          // Deduz ouro do comprador de forma atômica no SQL
          const deductRes = await db.execute({
            sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ?",
            args: [listing.buyout_price, currentPlayer.id, listing.buyout_price]
          });
          if (deductRes.rowsAffected === 0) {
            // Reverte status do anúncio caso a dedução falhe
            await db.execute({ sql: "UPDATE market_listings SET status = 'active' WHERE id = ?", args: [listingId] });
            return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
          }

          currentPlayer.applyGoldAtomic(-listing.buyout_price);
          PersistenceManager.logAuditTransaction({
            characterId: currentPlayer.id,
            userId: currentPlayer.userId,
            type: "market_buyout",
            goldDelta: -listing.buyout_price,
            itemId: listing.item_id,
            qtyDelta: listing.qty,
            balanceAfter: currentPlayer.gold,
            ref: listingId,
            ip: clientIp
          });
          socket.emit("gold_gained", { amount: -listing.buyout_price });

          // Adiciona item direto ao inventário do comprador
          await PersistenceManager.addItemToInventory(currentPlayer.id, listing.item_id, listing.qty);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });

          // Paga o vendedor via correio (deduz 5% de taxa da casa)
          const payout = Math.round(listing.buyout_price * 0.95);
          const mailId = `mail_${Date.now()}`;
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items, expires_at)
                  VALUES (?, ?, 'Casa de Leilões', 'Item Vendido!', 'Seu item foi arrematado. Segue o pagamento após dedução de 5% de taxa.', ?, '[]', datetime('now', '+30 days'))`,
            args: [mailId, listing.seller_character_id, payout]
          });

          socket.emit("system_event", { category: "system", text: "Compra realizada com sucesso! O item está no seu alforje." });
        } catch (err) {
          console.error("[Market] Erro na compra imediata:", err.message);
        }
      });
    });

    // 11. Interação Autoritativa com Eventos do Continente e No-Code
    const handleAuthoritativeEvent = async (ev, triggerSource) => {
      if (!currentPlayer || !ev) return;
      try {
        const { db } = await import("../db/client.js");

        // 1. Avaliação Autoritativa de Condições (SE)
        let conditionsPassed = true;
        const condList = ev.conditions || ev.pages?.[0]?.conditions;

        if (Array.isArray(condList) && condList.length > 0) {
          for (const c of condList) {
            if (c.type === "level") {
              const pLvl = currentPlayer.level || 1;
              if (c.op === ">=" && pLvl < c.value) { conditionsPassed = false; break; }
              if (c.op === "<=" && pLvl > c.value) { conditionsPassed = false; break; }
              if (c.op === "==" && pLvl !== c.value) { conditionsPassed = false; break; }
            } else if (c.type === "gold") {
              const pGold = currentPlayer.gold || 0;
              if (pGold < c.qty) { conditionsPassed = false; break; }
            } else if (c.type === "item") {
              const itemRow = await db.execute({
                sql: "SELECT quantity FROM inventory WHERE character_id = ? AND item_id = ?",
                args: [currentPlayer.id, c.itemId]
              });
              const qty = itemRow.rows[0]?.quantity || 0;
              if (qty < (c.qty || 1)) { conditionsPassed = false; break; }
            } else if (c.type === "switch") {
              const swScope = c.scope || "player";
              let isActive = false;
              if (swScope === "global") {
                const swRow = await db.execute({
                  sql: "SELECT value, is_active FROM game_switches WHERE id = ?",
                  args: [c.switchId]
                });
                isActive = !!(swRow.rows[0]?.value || swRow.rows[0]?.is_active);
              } else {
                const swRow = await db.execute({
                  sql: "SELECT is_active FROM character_switches WHERE character_id = ? AND switch_id = ?",
                  args: [currentPlayer.id, c.switchId]
                });
                isActive = !!swRow.rows[0]?.is_active;
              }
              const expected = (c.state === "ON" || c.state === 1);
              if (isActive !== expected) { conditionsPassed = false; break; }
            } else if (c.type === "variable") {
              const varScope = c.scope || "player";
              let curVal = 0;
              if (varScope === "global") {
                const varRow = await db.execute({
                  sql: "SELECT value FROM game_variables WHERE id = ?",
                  args: [c.variableId]
                });
                curVal = Number(varRow.rows[0]?.value) || 0;
              } else {
                const varRow = await db.execute({
                  sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?",
                  args: [currentPlayer.id, c.variableId]
                });
                curVal = Number(varRow.rows[0]?.value) || 0;
              }
              const targetVal = Number(c.value) || 0;
              const op = c.op || ">=";
              if (op === ">=" && curVal < targetVal) { conditionsPassed = false; break; }
              if (op === "<=" && curVal > targetVal) { conditionsPassed = false; break; }
              if (op === "==" && curVal !== targetVal) { conditionsPassed = false; break; }
              if (op === ">" && curVal <= targetVal) { conditionsPassed = false; break; }
              if (op === "<" && curVal >= targetVal) { conditionsPassed = false; break; }
            } else if (c.type === "party") {
              if (c.inParty && !currentPlayer.partyId) { conditionsPassed = false; break; }
              if (!c.inParty && currentPlayer.partyId) { conditionsPassed = false; break; }
            } else if (c.type === "rng") {
              const roll = Math.random() * 100;
              if (roll > (c.chance || 50)) { conditionsPassed = false; break; }
            }
          }
        }

        // 2. Seleção de Ações (ENTÃO ou SENÃO)
        const actionsToRun = conditionsPassed 
          ? (ev.thenActions || ev.commands || ev.pages?.[0]?.commands || []) 
          : (ev.elseActions || []);

        const clientActions = [];
        for (const act of actionsToRun) {
          if (act.type === "give_reward" || act.code === "MMO_GIVE_REWARD") {
            const addGold = Number(act.gold) || 0;
            const addExp = Number(act.exp) || 0;
            if (addGold > 0) {
              currentPlayer.gold = (currentPlayer.gold || 0) + addGold;
              await db.execute({ sql: "UPDATE characters SET gold = gold + ? WHERE id = ?", args: [addGold, currentPlayer.id] });
              socket.emit("system_event", { category: "reward", text: `+${addGold} Coroas obtidas pelo evento!` });
            }
            if (addExp > 0) {
              currentPlayer.experience = (currentPlayer.experience || 0) + addExp;
              await db.execute({ sql: "UPDATE characters SET experience = experience + ? WHERE id = ?", args: [addExp, currentPlayer.id] });
              socket.emit("system_event", { category: "reward", text: `+${addExp} EXP obtida pelo evento!` });
            }
            clientActions.push({ type: "reward_received", gold: addGold, exp: addExp });
          } else if (act.type === "teleport" || act.code === "TRANSFER_PLAYER") {
            const destMap = act.mapId || currentPlayer.mapId;
            const destTx = act.x !== undefined ? act.x : 15;
            const destTy = act.y !== undefined ? act.y : 15;
            if (destMap !== currentPlayer.mapId) {
              await doFastTravel(destMap);
            } else {
              const curMapInfo = gameEngine.mapManager.getMap(currentPlayer.mapId);
              const mScale = Number(curMapInfo?.mapScale || 1.0);
              const px = Math.round((destTx * 32 + 16) * mScale);
              const py = Math.round((destTy * 32 + 16) * mScale);
              currentPlayer.x = px;
              currentPlayer.y = py;
              currentPlayer.resetMovementBudget?.();
              clientActions.push({ type: "teleport", x: px, y: py });
            }
          } else if (act.type === "open_shop" || act.code === "MMO_OPEN_SHOP") {
            clientActions.push({ type: "open_market", shopId: act.shopId });
          } else if (act.type === "show_dialog" || act.code === "SHOW_TEXT") {
            clientActions.push({ type: "show_text", speaker: act.speaker || "NPC", text: act.text });
          } else if (act.type === "play_fx" || act.code === "PLAY_FX") {
            clientActions.push({ type: "play_anim", animKey: act.animKey || "anim_heal", sound: act.sound });
          } else if (act.type === "toggle_switch" || act.code === "CONTROL_SWITCHES") {
            const sId = act.switchId || 1;
            const sVal = (act.state === "ON" || act.value === 1) ? 1 : 0;
            const sScope = act.scope || "player";
            if (sScope === "global") {
              await db.execute({
                sql: "INSERT INTO game_switches (id, name, value, updated_at) VALUES (?, 'Switch_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [sId, sId, sVal, sVal]
              });
            } else {
              await db.execute({
                sql: "INSERT INTO character_switches (character_id, switch_id, is_active, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, switch_id) DO UPDATE SET is_active = ?, updated_at = CURRENT_TIMESTAMP",
                args: [currentPlayer.id, sId, sVal, sVal]
              });
            }
          } else if (act.type === "set_variable" || act.code === "CONTROL_VARIABLES") {
            const vId = act.variableId || 1;
            const vOp = act.op || "=";
            const vVal = Number(act.value) || 0;
            const vScope = act.scope || "player";
            if (vScope === "global") {
              const curRow = await db.execute({ sql: "SELECT value FROM game_variables WHERE id = ?", args: [vId] });
              const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
              let finalVal = vVal;
              if (vOp === "+") finalVal = curVal + vVal;
              else if (vOp === "-") finalVal = curVal - vVal;
              await db.execute({
                sql: "INSERT INTO game_variables (id, name, value, updated_at) VALUES (?, 'Var_' || ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [vId, vId, finalVal, finalVal]
              });
            } else {
              const curRow = await db.execute({ sql: "SELECT value FROM character_variables WHERE character_id = ? AND variable_id = ?", args: [currentPlayer.id, vId] });
              const curVal = curRow.rows.length > 0 ? (Number(curRow.rows[0].value) || 0) : 0;
              let finalVal = vVal;
              if (vOp === "+") finalVal = curVal + vVal;
              else if (vOp === "-") finalVal = curVal - vVal;
              await db.execute({
                sql: "INSERT INTO character_variables (character_id, variable_id, value, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(character_id, variable_id) DO UPDATE SET value = ?, updated_at = CURRENT_TIMESTAMP",
                args: [currentPlayer.id, vId, finalVal, finalVal]
              });
            }
          } else {
            clientActions.push(act);
          }
        }

        socket.emit("event_actions", {
          eventId: ev.id,
          actions: clientActions
        });
      } catch (err) {
        console.error("[Socket] Erro na execução autoritativa de evento:", err.message);
      }
    };

    // 11. Interação com Botão de Ação / Clique (PLAYER_INTERACT_E)
    socket.on("tile_interact", async ({ tileX, tileY } = {}) => {
      if (!currentPlayer) return;
      if (!Number.isFinite(Number(tileX)) || !Number.isFinite(Number(tileY))) return;
      const now = Date.now();
      if (socket._lastEventInteractTime && (now - socket._lastEventInteractTime < 400)) return;
      socket._lastEventInteractTime = now;

      const map = gameEngine.mapManager.getMap(currentPlayer.mapId);
      if (!map || !map.data || !map.data.events) return;
      const mapScale = Number(map.mapScale || 1.0);

      const ev = map.data.events.find((e) => Math.abs(e.x - Number(tileX)) <= 1 && Math.abs(e.y - Number(tileY)) <= 1);
      if (ev) {
        // Validação autoritativa de distância euclidiana (máximo 96px * mapScale)
        const evPx = (ev.x * 32 + 16) * mapScale;
        const evPy = (ev.y * 32 + 16) * mapScale;
        const dist = Math.hypot(currentPlayer.x - evPx, currentPlayer.y - evPy);
        if (dist > 96 * mapScale) {
          console.warn(`[Security] Jogador ${currentPlayer.name} tentou interagir com evento ${ev.name} fora do alcance (${dist.toFixed(1)}px).`);
          return;
        }
        await handleAuthoritativeEvent(ev, "interact");
      }
    });

    // 11.1 Gatilho de Passar por Cima (PLAYER_STEP / Player Touch)
    socket.on("player_step_event", async ({ eventId, tileX, tileY } = {}) => {
      if (!currentPlayer) return;
      const now = Date.now();
      if (socket._lastEventStepTime && (now - socket._lastEventStepTime < 400)) return;
      socket._lastEventStepTime = now;

      const map = gameEngine.mapManager.getMap(currentPlayer.mapId);
      if (!map || !map.data || !map.data.events) return;
      const mapScale = Number(map.mapScale || 1.0);

      const ev = map.data.events.find((e) =>
        (eventId && e.id === eventId) ||
        (Number.isFinite(Number(tileX)) && Number.isFinite(Number(tileY)) && e.x === Number(tileX) && e.y === Number(tileY) && (e.trigger === 1 || e.trigger === "PLAYER_STEP" || e.triggerTypeNum === 1))
      );
      if (ev) {
        const evPx = (ev.x * 32 + 16) * mapScale;
        const evPy = (ev.y * 32 + 16) * mapScale;
        const dist = Math.hypot(currentPlayer.x - evPx, currentPlayer.y - evPy);
        if (dist > 64 * mapScale) {
          console.warn(`[Security] Jogador ${currentPlayer.name} pisou fora do alcance (${dist.toFixed(1)}px).`);
          return;
        }
        await handleAuthoritativeEvent(ev, "step");
      }
    });

    // 11.2 Compra de Itens em Loja 100% Autoritativa (valida NPC no mapa, proximidade, catálogo da loja, preço real, qty e nível)
    socket.on("shop_buy", async ({ npcId, itemId, qty = 1 } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (!enforceLimit("shop_buy", 10, 30, 10000)) return;

      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const safeQty = Math.floor(Number(qty ?? 1));
          if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 99) {
            return socket.emit("system_event", { category: "system", text: "Quantidade de compra inválida (1 a 99)." });
          }
          if (!npcId || !itemId) {
            return socket.emit("system_event", { category: "system", text: "Dados da loja inválidos." });
          }

          // 1. Valida que o NPC existe no mapa atual do jogador e está próximo
          const npc = gameEngine.mapManager.npcs.get(npcId);
          if (!npc || npc.mapId !== currentPlayer.mapId) {
            return socket.emit("system_event", { category: "system", text: "Este comerciante não está neste mapa." });
          }
          const maxShopDist = Math.max(160, Number(npc.interactionRadius || 60) + 100);
          const distToNpc = Math.hypot(currentPlayer.x - npc.x, currentPlayer.y - npc.y);
          if (distToNpc > maxShopDist) {
            return socket.emit("system_event", { category: "system", text: "Aproxime-se do comerciante para comprar itens." });
          }

          // 2. Valida que o item pertence à loja daquele NPC e usa o preço autoritativo do servidor
          const shopList = Array.isArray(npc.shopItems) ? npc.shopItems : [];
          const shopEntry = shopList.find((s) => (s.item_id || s.itemId || s.id) === itemId);
          if (!shopEntry) {
            return socket.emit("system_event", { category: "system", text: "Este item não está à venda nesta loja." });
          }

          // Fase 1.7: Bloqueia venda de itens marcados como 'unimplemented'
          const itemDef = gameData.items?.get(itemId);
          if (itemDef && itemDef.status === "unimplemented") {
            return socket.emit("system_event", { category: "system", text: "Este item está temporariamente indisponível para compra." });
          }

          const reqLevel = Number(shopEntry.required_level || 1);
          if (currentPlayer.level < reqLevel) {
            return socket.emit("system_event", { category: "system", text: `Nível ${reqLevel} necessário para comprar este item.` });
          }

          const fakeRichActive = currentPlayer._gaunterFakeRichUntil && Date.now() < currentPlayer._gaunterFakeRichUntil;
          const unitPrice = fakeRichActive ? 999999999 : Number(shopEntry.price);
          if (!Number.isFinite(unitPrice) || unitPrice < 0 || (!fakeRichActive && unitPrice > 10000000)) {
            return socket.emit("system_event", { category: "system", text: "Preço do item inválido na loja." });
          }
          const goldCost = unitPrice * safeQty;
          if (!Number.isSafeInteger(goldCost) || goldCost < 0) {
            return socket.emit("system_event", { category: "system", text: "Valor total inválido." });
          }

          // 3. Dedução atômica de ouro no banco
          const deductRes = await db.execute({
            sql: "UPDATE characters SET gold = gold - ? WHERE id = ? AND gold >= ?",
            args: [goldCost, currentPlayer.id, goldCost]
          });
          if (deductRes.rowsAffected === 0) {
            return socket.emit("system_event", { category: "system", text: "Você não possui coroas suficientes para comprar este item." });
          }

          currentPlayer.applyGoldAtomic(-goldCost);
          PersistenceManager.logAuditTransaction({
            characterId: currentPlayer.id,
            userId: currentPlayer.userId,
            type: "shop_buy",
            goldDelta: -goldCost,
            itemId,
            qtyDelta: safeQty,
            balanceAfter: currentPlayer.gold,
            ref: npcId,
            ip: clientIp
          });
          socket.emit("gold_gained", { amount: -goldCost });

          await PersistenceManager.addItemToInventory(currentPlayer.id, itemId, safeQty);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("system_event", { category: "system", text: `Compra concluída (${safeQty}x) por ${goldCost} Coroas!` });
        } catch (err) {
          console.error("[Shop] Erro ao comprar item da loja:", err.message);
        }
      });
    });

    // Venda de item para NPC pagando exatamente 50% do valor cadastrado no banco de dados
    socket.on("shop_sell", async ({ npcId, inventoryId, qty = 1 } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (!enforceLimit("shop_sell", 10, 30, 10000)) return;

      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const safeQty = Math.floor(Number(qty ?? 1));
          if (!Number.isInteger(safeQty) || safeQty <= 0 || safeQty > 999) {
            return socket.emit("system_event", { category: "system", text: "Quantidade de venda inválida." });
          }
          const npc = gameEngine.mapManager.npcs.get(npcId);
          if (!npc || npc.mapId !== currentPlayer.mapId) {
            return socket.emit("system_event", { category: "system", text: "Este comerciante não está neste mapa." });
          }
          const maxShopDist = Math.max(160, Number(npc.interactionRadius || 60) + 100);
          if (Math.hypot(currentPlayer.x - npc.x, currentPlayer.y - npc.y) > maxShopDist) {
            return socket.emit("system_event", { category: "system", text: "Aproxime-se do comerciante para vender itens." });
          }

          const invRow = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
          if (!invRow || Number(invRow.quantity || 0) < safeQty) {
            return socket.emit("system_event", { category: "system", text: "Item ou quantidade insuficiente no inventário." });
          }
          if (invRow.equipped || invRow.is_equipped) {
            return socket.emit("system_event", { category: "system", text: "Desequipe o item antes de vendê-lo." });
          }

          const itemDef = gameData.items?.get(invRow.item_id);
          const dbValue = Number(itemDef?.value ?? invRow.value ?? 0);
          const unitSellPrice = Math.max(1, Math.floor(dbValue * 0.5));
          const totalGold = unitSellPrice * safeQty;

          if (Number(invRow.quantity) > safeQty) {
            await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [safeQty, invRow.id] });
          } else {
            await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [invRow.id] });
          }

          await db.execute({
            sql: "UPDATE characters SET gold = gold + ? WHERE id = ?",
            args: [totalGold, currentPlayer.id]
          });
          currentPlayer.applyGoldAtomic(totalGold);
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

          PersistenceManager.logAuditTransaction({
            characterId: currentPlayer.id,
            userId: currentPlayer.userId,
            type: "shop_sell",
            goldDelta: totalGold,
            itemId: invRow.item_id,
            qtyDelta: -safeQty,
            balanceAfter: currentPlayer.gold,
            ref: npcId,
            ip: clientIp
          });

          socket.emit("gold_gained", { amount: totalGold });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("system_event", { category: "reward", text: `💰 Vendido ${safeQty}x ${itemDef?.name || invRow.name || invRow.item_id} por ${totalGold} Coroas (50%).` });
        } catch (err) {
          console.error("[Shop] Erro ao vender item:", err.message);
        }
      });
    });

    // Fase 5 (5.8): Lance (market_bid) e Cancelar Anúncio (market_cancel)
    socket.on("market_bid", async ({ listingId, bidAmount } = {}) => {
      if (!currentPlayer) return;
      const safeBid = Math.floor(Number(bidAmount));
      if (!Number.isFinite(safeBid) || safeBid <= 0 || safeBid > 10000000) {
        return socket.emit("system_event", { category: "system", text: "Valor de lance inválido." });
      }
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const listRes = await db.execute({ sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' LIMIT 1", args: [listingId] });
          if (listRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado ou encerrado." });
          const listing = listRes.rows[0];
          if (listing.seller_character_id === currentPlayer.id) {
            return socket.emit("system_event", { category: "system", text: "Você não pode dar lance no próprio anúncio." });
          }
          const minRequired = Math.max(Number(listing.min_price || 1), Number(listing.current_bid || 0) + 1);
          if (safeBid < minRequired) {
            return socket.emit("system_event", { category: "system", text: `Lance mínimo necessário: ${minRequired} ouro.` });
          }
          if (Number(currentPlayer.gold || 0) < safeBid) {
            return socket.emit("system_event", { category: "system", text: "Ouro insuficiente para este lance." });
          }
          currentPlayer.gold -= safeBid;
          currentPlayer.markDirty?.("gold");
          await PersistenceManager.savePlayer(currentPlayer, { force: true });

          if (listing.highest_bidder_id && Number(listing.current_bid || 0) > 0) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
                    VALUES (?, ?, 'Casa de Leilões', 'Lance Superado', ?, ?, '[]')`,
              args: [`mail_ref_${Date.now()}_${Math.floor(Math.random() * 10000)}`, listing.highest_bidder_id, `Seu lance de ${listing.current_bid} ouro foi superado e devolvido.`, Number(listing.current_bid)]
            });
          }

          await db.execute({
            sql: "UPDATE market_listings SET current_bid = ?, highest_bidder_id = ? WHERE id = ?",
            args: [safeBid, currentPlayer.id, listingId]
          });
          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                  VALUES (?, ?, ?, 'market_bid', ?, ?, ?, ?, ?)`,
            args: [`tx_mbid_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, -safeBid, listing.item_id, listing.qty, currentPlayer.gold, listingId]
          }).catch(() => {});

          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("system_event", { category: "system", text: `Lance de ${safeBid} ouro registrado com sucesso!` });
        } catch (err) {
          console.error("[Market] Erro em market_bid:", err.message);
        }
      });
    });

    socket.on("market_cancel", async ({ listingId } = {}) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const listRes = await db.execute({ sql: "SELECT * FROM market_listings WHERE id = ? AND status = 'active' LIMIT 1", args: [listingId] });
          if (listRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Anúncio não encontrado." });
          const listing = listRes.rows[0];
          if (listing.seller_character_id !== currentPlayer.id) {
            return socket.emit("system_event", { category: "system", text: "Apenas o vendedor pode cancelar este anúncio." });
          }
          if (listing.highest_bidder_id && Number(listing.current_bid || 0) > 0) {
            await db.execute({
              sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
                    VALUES (?, ?, 'Casa de Leilões', 'Leilão Cancelado (Reembolso)', ?, ?, '[]')`,
              args: [`mail_cref_${Date.now()}_${Math.floor(Math.random() * 10000)}`, listing.highest_bidder_id, `O vendedor cancelou o anúncio. Seu lance de ${listing.current_bid} ouro foi devolvido.`, Number(listing.current_bid)]
            });
          }
          await db.execute({ sql: "UPDATE market_listings SET status = 'cancelled' WHERE id = ?", args: [listingId] });
          await db.execute({
            sql: `INSERT INTO mail (id, to_character_id, from_name, subject, body, gold, items)
                  VALUES (?, ?, 'Casa de Leilões', 'Anúncio Cancelado', 'Seu item foi devolvido ao correio.', 0, ?)`,
            args: [`mail_ret_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, JSON.stringify([{ itemId: listing.item_id, qty: listing.qty }])]
          });
          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, ref)
                  VALUES (?, ?, ?, 'market_cancel', 0, ?, ?, ?)`,
            args: [`tx_mcan_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, listing.item_id, listing.qty, listingId]
          }).catch(() => {});
          socket.emit("system_event", { category: "system", text: "Anúncio cancelado! O item foi devolvido ao seu correio." });
        } catch (err) {
          console.error("[Market] Erro em market_cancel:", err.message);
        }
      });
    });

    // Fase 5 (5.10): Missões por personagem (quest_sync, quest_accept, quest_progress, quest_turn_in)
    socket.on("quest_sync", async () => {
      if (!currentPlayer) return;
      try {
        const [res, gqRes] = await Promise.all([
          db.execute({
            sql: "SELECT quest_id, status, progress, target_count FROM character_quests WHERE character_id = ?",
            args: [currentPlayer.id]
          }),
          db.execute("SELECT id, npc_id, min_level, max_level, target_count FROM game_quests")
        ]);
        const progMap = new Map((res.rows || []).map((r) => [r.quest_id, r]));
        const npcIndicators = {};
        const lvl = Number(currentPlayer.level || 1);
        for (const gq of (gqRes.rows || [])) {
          let npcKey = gq.npc_id || null;
          if (!npcKey && String(gq.id || "").startsWith("q_ves_")) npcKey = "ves";
          if (!npcKey && gq.id === "q_barao_world_boss") npcKey = "baraosangrento";
          if (!npcKey) continue;
          const cq = progMap.get(gq.id);
          if (cq && cq.status === "active") {
            const req = Number(cq.target_count || gq.target_count || 1);
            if (Number(cq.progress || 0) >= req) {
              npcIndicators[npcKey] = "turn_in";
            }
          } else if (!cq) {
            const minL = Number(gq.min_level || 1);
            const maxL = Number(gq.max_level || 99);
            if (lvl >= minL && (maxL >= 99 || lvl <= maxL)) {
              if (npcIndicators[npcKey] !== "turn_in") npcIndicators[npcKey] = "available";
            }
          }
        }
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.roche_daily_date !== today && npcIndicators.vernonroche !== "turn_in") {
          npcIndicators.vernonroche = "available";
        }
        if (f.ves_daily_date !== today && npcIndicators.ves !== "turn_in") {
          npcIndicators.ves = "available";
        }
        if (!progMap.has("q_barao_world_boss") && npcIndicators.baraosangrento !== "turn_in") {
          npcIndicators.baraosangrento = "available";
        }
        socket.emit("quest_sync_data", { quests: res.rows || [], npcIndicators });
      } catch (err) {
        console.error("[Quest] Erro em quest_sync:", err.message);
        socket.emit("quest_sync_data", { quests: [], npcIndicators: {} });
      }
    });

    socket.on("quest_accept", async ({ questId } = {}) => {
      if (!currentPlayer || !questId) return;
      try {
        const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
        if (qRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Missão não encontrada." });
        const q = qRes.rows[0];
        const minLvl = Number(q.min_level || 1);
        const maxLvl = Number(q.max_level || 99);
        if (currentPlayer.level < minLvl) {
          return socket.emit("system_event", { category: "system", text: `Nível ${minLvl} necessário para aceitar "${q.title}".` });
        }
        if (currentPlayer.level > maxLvl && maxLvl < 99) {
          return socket.emit("system_event", { category: "system", text: `Esta missão é recomendada para níveis ${minLvl}–${maxLvl}.` });
        }
        const targetCount = Math.max(1, Number(q.target_count || q.required_count || 1));
        await db.execute({
          sql: `INSERT OR IGNORE INTO character_quests (id, character_id, quest_id, status, progress, target_count)
                VALUES (?, ?, ?, 'active', 0, ?)`,
          args: [`cq_${currentPlayer.id}_${questId}`, currentPlayer.id, questId, targetCount]
        });
        socket.emit("quest_accepted", {
          questId,
          targetCount,
          status: "active",
          progress: 0,
          npcId: q.npc_id || null,
          mapId: q.map_id || null,
          title: q.title || questId,
          description: q.description || "",
          levelReq: q.level_req || "Nv. 1+",
          lore: q.lore || "",
          rewardGold: Number(q.reward_gold || 0),
          rewardExp: Number(q.reward_exp || 0)
        });
      } catch (err) {
        console.error("[Quest] Erro em quest_accept:", err.message);
      }
    });

    socket.on("quest_turn_in", async ({ questId, npcId } = {}) => {
      if (!currentPlayer || !questId) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const cqRes = await db.execute({
            sql: "SELECT * FROM character_quests WHERE character_id = ? AND quest_id = ? AND status = 'active' LIMIT 1",
            args: [currentPlayer.id, questId]
          });
          if (cqRes.rows.length === 0) return socket.emit("system_event", { category: "system", text: "Missão não está ativa." });
          const cq = cqRes.rows[0];
          const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [questId] });
          const q = qRes.rows[0] || {};

          // REGRA GLOBAL DE MISSÕES: toda missão exige voltar até o NPC que a entregou
          const requiredNpcId = String(q.npc_id || "").trim();
          if (requiredNpcId) {
            if (!npcId || npcId !== requiredNpcId) {
              return socket.emit("system_event", { category: "system", text: `Volte até o NPC (${requiredNpcId}) para validar e resgatar a recompensa.` });
            }
            const npc = gameEngine.mapManager.npcs.get(requiredNpcId);
            if (!npc || npc.mapId !== currentPlayer.mapId || Math.hypot(currentPlayer.x - npc.x, currentPlayer.y - npc.y) > 220) {
              return socket.emit("system_event", { category: "system", text: `Aproxime-se de ${npc?.name || requiredNpcId} para entregar a missão.` });
            }
          }

          const needed = Math.max(1, Number(cq.target_count || 1));

          // Suporte a objetivo de entrega (item) OU caça (progress >= target_count)
          if (q.target_item_id) {
            const invItem = (currentPlayer.inventory || []).find(i => i.item_id === q.target_item_id && i.quantity >= needed);
            if (!invItem) return socket.emit("system_event", { category: "system", text: "Itens necessários para entrega insuficientes." });
            if (invItem.quantity > needed) {
              await db.execute({ sql: "UPDATE inventory SET quantity = quantity - ? WHERE id = ?", args: [needed, invItem.id] });
            } else {
              await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [invItem.id] });
            }
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          } else if (Number(cq.progress || 0) < needed) {
            return socket.emit("system_event", { category: "system", text: `Progresso insuficiente (${cq.progress}/${needed}). Derrote o alvo antes de retornar.` });
          }

          await db.execute({
            sql: "UPDATE character_quests SET status = 'completed', progress = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            args: [needed, cq.id]
          });

          const rewardGold = Math.max(0, Number(q.reward_gold || 50));
          const rewardExp = Math.max(0, Number(q.reward_exp || 100));
          const rewardItemId = String(q.reward_item_id || "").trim();
          const rewardItemCount = Math.max(1, Number(q.reward_item_count || 1));

          currentPlayer.gold = Number(currentPlayer.gold || 0) + rewardGold;
          if (rewardExp > 0) currentPlayer.addExp(rewardExp);
          if (rewardItemId) {
            await PersistenceManager.addItemToInventory(currentPlayer.id, rewardItemId, rewardItemCount);
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          }
          await db.execute({
            sql: "UPDATE characters SET gold = ?, experience = ?, level = ?, max_hp = ?, max_energy = ? WHERE id = ?",
            args: [currentPlayer.gold, currentPlayer.exp || 0, currentPlayer.level || 1, currentPlayer.maxHp, currentPlayer.maxEnergy, currentPlayer.id]
          });

          await db.execute({
            sql: `INSERT INTO audit_transactions (id, character_id, user_id, type, gold_delta, item_id, qty_delta, balance_after, ref)
                  VALUES (?, ?, ?, 'quest_turn_in', ?, ?, ?, ?, ?)`,
            args: [`tx_qti_${Date.now()}_${Math.floor(Math.random() * 10000)}`, currentPlayer.id, currentPlayer.userId || null, rewardGold, rewardItemId || null, rewardItemId ? rewardItemCount : 0, currentPlayer.gold, questId]
          }).catch(() => {});

          socket.emit("quest_completed", { questId, rewardGold, rewardExp, rewardItemId, rewardItemCount });
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        } catch (err) {
          console.error("[Quest] Erro em quest_turn_in:", err.message);
        }
      });
    });

    // Avallac'h: Lista portais desbloqueados conforme missões ativas/concluídas (inclui Kaer Morhen se World Boss ativo)
    socket.on("avallach_portal_list", async () => {
      if (!currentPlayer) return;
      try {
        const cqRes = await db.execute({
          sql: `SELECT cq.quest_id, cq.status, gq.title, gq.map_id, gq.category
                FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ?`,
          args: [currentPlayer.id]
        });
        const portalsMap = new Map();
        for (const r of cqRes.rows || []) {
          const mid = String(r.map_id || "").trim();
          if (!mid || mid === "pomarbranco") continue;
          const mInfo = gameEngine.mapManager.getMap(mid);
          if (mInfo && !portalsMap.has(mInfo.id)) {
            portalsMap.set(mInfo.id, {
              mapId: mInfo.id,
              name: mInfo.name,
              questTitle: r.title,
              status: r.status
            });
          }
        }
        // Inclui Kaer Morhen se houver missão de World Boss ativa ou world_boss habilitado para kaermorhen
        const hasWbQuest = (cqRes.rows || []).some((r) =>
          r.status === "active" && (String(r.map_id) === "kaermorhen" || String(r.category).toLowerCase().includes("boss") || String(r.title).toLowerCase().includes("kaer morhen"))
        );
        if (hasWbQuest && !portalsMap.has("kaermorhen")) {
          const km = gameEngine.mapManager.getMap("kaermorhen");
          if (km) portalsMap.set(km.id, { mapId: km.id, name: km.name, questTitle: "World Boss: Kaer Morhen", status: "active" });
        }
        socket.emit("avallach_portal_list_data", { portals: Array.from(portalsMap.values()) });
      } catch (err) {
        console.error("[Avallach] Erro ao listar portais:", err.message);
        socket.emit("avallach_portal_list_data", { portals: [] });
      }
    });

    // Avallac'h: "Me leve até o Chefe da Caçada Selvagem, estou pronto!"
    socket.on("avallach_wild_hunt_boss", async () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      return withPlayerLock(currentPlayer.id, async () => {
      try {
          const killsFetulho = Number(currentPlayer.flags?.kills_fetulho || 0);
          const fragItem = (currentPlayer.inventory || []).find((i) => i.item_id === "item_fragmento_elfico");
          const fragQty = Number(fragItem?.quantity || 0);

          const missing = [];
          if (killsFetulho < 10) {
            missing.push(`Derrotar o boss Fetulho em Poleiro do Corvo ${10 - killsFetulho}x (atual: ${killsFetulho}/10)`);
          }
          if (fragQty < 200) {
            missing.push(`Possuir ${200 - fragQty}x Fragmento Élfico a mais no inventário (atual: ${fragQty}/200)`);
          }

          if (missing.length > 0) {
            const msg = `Ainda não estás pronto para enfrentar Nithral em Undvik. Falta:\n• ${missing.join("\n• ")}`;
            socket.emit("avallach_wild_hunt_result", { ok: false, killsFetulho, fragQty, missing, message: msg });
            return;
          }

          // Consome exatamente 200 Fragmentos Élficos e abre o portal para Undvik — Campo de Gelo
          if (fragQty > 200) {
            await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 200 WHERE id = ?", args: [fragItem.id] });
          } else {
            await db.execute({ sql: "DELETE FROM inventory WHERE id = ?", args: [fragItem.id] });
          }
          currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
          socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          socket.emit("avallach_wild_hunt_result", { ok: true, message: "Os 200 Fragmentos Élficos ressoaram! Portal aberto para Undvik — Campo de Gelo!" });
          await doFastTravel("undvik");
        } catch (err) {
          console.error("[Avallach] Erro ao abrir portal da Caçada Selvagem:", err.message);
        }
      });
    });

    // Helper: Data de referência BRT com reset às 00:01 America/Sao_Paulo
    const getBrtResetKey = () => {
      const now = new Date();
      const brStr = now.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }); // "YYYY-MM-DD HH:MM:SS"
      const [datePart, timePart] = brStr.split(" ");
      const [hh, mm] = (timePart || "00:00").split(":").map(Number);
      if (hh === 0 && mm < 1) {
        const yest = new Date(now.getTime() - 24 * 3600 * 1000);
        return yest.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).split(" ")[0];
      }
      return datePart;
    };

    // 1. VERNON ROCHE: Missão Diária (reset 00:01 BRT) conforme bosses já derrotados
    socket.on("roche_daily_interact", async () => {
      if (!currentPlayer) return;
      try {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.roche_daily_date === today && f.roche_daily_done) {
          return socket.emit("roche_daily_result", {
            ok: false,
            text: "Você já cumpriu sua patrulha diária para os Listras Azuis hoje. Volte após 00:01 BRT."
          });
        }
        // Se já tem missão diária do Roche ativa
        const activeRes = await db.execute({
          sql: `SELECT cq.*, gq.title, gq.description, gq.map_id FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id LIKE 'q_roche_%' LIMIT 1`,
          args: [currentPlayer.id]
        });
        if (activeRes.rows.length > 0) {
          const aq = activeRes.rows[0];
          if (Number(aq.progress || 0) >= Number(aq.target_count || 1)) {
            return socket.emit("roche_daily_result", {
              ok: true,
              canTurnIn: true,
              questId: aq.quest_id,
              text: `Bom trabalho, soldado! Concluiu "${aq.title}" (${aq.progress}/${aq.target_count}). Deseja receber sua recompensa agora?`
            });
          }
          return socket.emit("roche_daily_result", {
            ok: false,
            text: `Sua diária "${aq.title}" ainda está em andamento: ${aq.progress}/${aq.target_count}.`
          });
        }

        // Seleciona tier mais alto conforme bosses já derrotados (flags.kills_<boss>)
        const tiersRaw = gameData.getSetting("roche_daily_tiers_json", null);
        const tiers = Array.isArray(tiersRaw) ? tiersRaw : [
          { boss: "fetulho", questId: "q_roche_10" },
          { boss: "fiend", questId: "q_roche_09" },
          { boss: "liche", questId: "q_roche_08" },
          { boss: "harrisi", questId: "q_roche_07" },
          { boss: "sarasti", questId: "q_roche_06" },
          { boss: "mourntart", questId: "q_roche_05" },
          { boss: "cocatriz", questId: "q_roche_04" },
          { boss: "jenny_dos_bosques", questId: "q_roche_03" },
          { boss: "damadapeste", questId: "q_roche_02" },
          { boss: "grifo", questId: "q_roche_01" }
        ];
        let chosenQuestId = "q_roche_00";
        for (const t of tiers) {
          if (Number(f[`kills_${t.boss}`] || 0) > 0) {
            chosenQuestId = t.questId;
            break;
          }
        }
        const qRes = await db.execute({ sql: "SELECT * FROM game_quests WHERE id = ? LIMIT 1", args: [chosenQuestId] });
        const q = qRes.rows[0];
        if (!q) {
          return socket.emit("roche_daily_result", { ok: false, text: "Nenhuma missão diária configurada no momento." });
        }
        const targetCount = Math.max(1, Number(q.target_count || 1));
        await db.execute({
          sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, ?, CURRENT_TIMESTAMP)",
          args: [`cq_${currentPlayer.id}_${q.id}`, currentPlayer.id, q.id, targetCount]
        });
        currentPlayer.flags.roche_daily_date = today;
        currentPlayer.flags.roche_daily_done = false;
        currentPlayer.markDirty?.("flags");
        socket.emit("quest_accepted", { questId: q.id, targetCount, status: "active", progress: 0 });
        socket.emit("roche_daily_result", {
          ok: true,
          accepted: true,
          questId: q.id,
          text: `Missão diária atribuída: "${q.title}" — ${q.description} (Volte até mim ao concluir!)`
        });
      } catch (err) {
        console.error("[Roche] Erro:", err.message);
      }
    });

    // 2. VES: Diária 1x/dia por herói diferente (reset 00:01 BRT) sorteando 1 mapa desbloqueado
    socket.on("ves_daily_interact", async () => {
      if (!currentPlayer) return;
      try {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.ves_daily_date === today && f.ves_daily_done) {
          return socket.emit("ves_daily_result", {
            ok: false,
            text: `Este herói (${currentPlayer.heroId}) já completou o treino diário com a Ves hoje. Troque de herói ou volte após 00:01 BRT!`
          });
        }
        const activeRes = await db.execute({
          sql: `SELECT cq.*, gq.title, gq.map_id FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ? AND cq.status = 'active' AND cq.quest_id LIKE 'q_ves_daily_%' LIMIT 1`,
          args: [currentPlayer.id]
        });
        if (activeRes.rows.length > 0) {
          const aq = activeRes.rows[0];
          if (Number(aq.progress || 0) >= Number(aq.target_count || 30)) {
            return socket.emit("ves_daily_result", {
              ok: true,
              canTurnIn: true,
              questId: aq.quest_id,
              text: `Mandou bem! Você derrotou ${aq.progress}/${aq.target_count} monstros em ${aq.map_id}. Quer receber sua recompensa?`
            });
          }
          return socket.emit("ves_daily_result", {
            ok: false,
            text: `Continue o treino! Falta concluir "${aq.title}" (${aq.progress}/${aq.target_count}).`
          });
        }

        // Mapas desbloqueados (pelas missões do jogador ou Encruzilhada do Pomar por padrão)
        const unlRes = await db.execute({
          sql: `SELECT DISTINCT gq.map_id FROM character_quests cq
                JOIN game_quests gq ON gq.id = cq.quest_id
                WHERE cq.character_id = ? AND gq.map_id IS NOT NULL AND gq.map_id != 'pomarbranco'`,
          args: [currentPlayer.id]
        });
        const unlocked = (unlRes.rows || []).map((r) => r.map_id).filter(Boolean);
        if (unlocked.length === 0) unlocked.push("encruzilhadadopomar");
        const pickedMapId = unlocked[Math.floor(Math.random() * unlocked.length)];
        const mInfo = gameEngine.mapManager.getMap(pickedMapId);
        const mapName = mInfo?.name || pickedMapId;
        const qId = `q_ves_daily_${pickedMapId}`;

        // Garante que a quest existe em game_quests (editável no /admin)
        await db.execute({
          sql: `INSERT OR IGNORE INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
                VALUES (?, 'cacadas', ?, 'Nv. 1+', 1, 99, ?, 'Treino intensivo dos Listras Azuis.', 'kill_any_in_map', '', '', 30, 350, 600, '', 1, ?, 'ves', 'active')`,
          args: [qId, `Treino em ${mapName}`, `Derrote 30 monstros no mapa ${mapName} e volte até a Ves.`, pickedMapId]
        });
        await db.execute({
          sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, 30, CURRENT_TIMESTAMP)",
          args: [`cq_${currentPlayer.id}_${qId}`, currentPlayer.id, qId]
        });
        currentPlayer.flags.ves_daily_date = today;
        currentPlayer.flags.ves_daily_done = false;
        currentPlayer.markDirty?.("flags");
        socket.emit("quest_accepted", { questId: qId, targetCount: 30, status: "active", progress: 0 });
        socket.emit("ves_daily_result", {
          ok: true,
          accepted: true,
          questId: qId,
          text: `Desafio diário sorteado para este herói: Derrote 30 monstros no mapa ${mapName} e volte aqui para receber sua recompensa!`
        });
      } catch (err) {
        console.error("[Ves] Erro:", err.message);
      }
    });

    // 3. GAUNTER O'DIMM: Metagame (4ª parede), 30 Enigmas Canônicos e Troca de Cartas Gwent
    socket.on("gaunter_meta_inspect", async () => {
      if (!currentPlayer) return;
      try {
        const charsRes = await db.execute({
          sql: "SELECT hero_id, level, experience, flags FROM characters WHERE user_id = ? ORDER BY level DESC, experience DESC",
          args: [currentPlayer.userId]
        });
        const rows = charsRes.rows || [];
        const mostUsed = rows[0] ? `${rows[0].hero_id} (Nv.${rows[0].level})` : currentPlayer.heroId;
        const leastUsed = rows.length > 1 ? `${rows[rows.length - 1].hero_id} (Nv.${rows[rows.length - 1].level})` : mostUsed;
        const f = currentPlayer.flags || {};
        const deathsTotal = Number(f.deaths_total || 0);
        const deathsByMon = f.deaths_by_monster || {};
        const topKillerEntry = Object.entries(deathsByMon).sort((a, b) => Number(b[1]) - Number(a[1]))[0];
        const topKillerText = topKillerEntry ? `${topKillerEntry[0]} (${topKillerEntry[1]}x)` : "nenhuma criatura... ainda";
        const deathsMap = f.deaths_by_map ? Object.entries(f.deaths_by_map).map(([m, c]) => `${m}: ${c}`).join(", ") : "nenhuma morte por mapa";
        const bossLoss = f.last_boss_loss || "nenhum chefe... por enquanto";
        const partyLine = currentPlayer.partyId
          ? "Ah, e vejo que trouxe companhia em grupo! Dividir a glória com amigos torna tão mais fácil quebrar um pacto depois, não acha?"
          : "Sozinho, sem grupo algum? Os solitários fazem os pactos mais desesperados...";

        const templates = [
          `Eu sei mais sobre você do que imagina, "${currentPlayer.name}"... Seu herói favorito é ${mostUsed}, enquanto ${leastUsed} junta poeira. Já caiu ${deathsTotal} vezes — e seu algoz predileto foi ${topKillerText}. ${partyLine}`,
          `Espelhos nunca mentem, "${currentPlayer.name}". ${deathsTotal} derrotas gravadas em sua alma (${deathsMap}), com destaque para aquele revés humilhante contra ${bossLoss}. Curioso como esqueceu ${leastUsed} e só confia em ${mostUsed}...`,
          `Tic-tac, "${currentPlayer.name}"... Conte as areias da ampulheta: ${topKillerText} já conhece o gosto do seu sangue melhor que você mesmo! ${partyLine}`,
          `Você joga como quem acha que o destino é seu, "${currentPlayer.name}". Entre ${mostUsed} no topo e ${leastUsed} abandonado, vejo ${deathsTotal} tombos registrados e ${bossLoss} sorrindo da última vez que você caiu.`
        ];
        const text = templates[Math.floor(Math.random() * templates.length)];
        socket.emit("gaunter_meta_result", { text });
      } catch (err) {
        console.error("[Gaunter Meta] Erro:", err.message);
      }
    });

    socket.on("gaunter_riddle_get", () => {
      if (!currentPlayer) return;
      const today = getBrtResetKey();
      const f = currentPlayer.flags || {};
      if (f.gaunter_riddle_blocked_date === today) {
        return socket.emit("gaunter_riddle_data", {
          blocked: true,
          message: "Você errou meu enigma hoje. Volte apenas após a meia-noite e um minuto (00:01 BRT)... se ainda tiver coragem."
        });
      }
      const riddles = gameData.getSetting("gaunter_riddles_json", []);
      if (!Array.isArray(riddles) || riddles.length === 0) {
        return socket.emit("gaunter_riddle_data", { blocked: true, message: "Nenhum enigma configurado no momento." });
      }
      if (f.gaunter_riddle_date !== today) {
        f.gaunter_riddle_date = today;
        f.gaunter_riddle_answered = [];
      }
      let answered = Array.isArray(f.gaunter_riddle_answered) ? f.gaunter_riddle_answered : [];
      let available = riddles.map((_, i) => i).filter((i) => !answered.includes(i));
      if (available.length === 0) {
        answered = [];
        f.gaunter_riddle_answered = [];
        available = riddles.map((_, i) => i);
      }
      const idx = available[Math.floor(Math.random() * available.length)];
      currentPlayer._currentRiddleIdx = idx;
      const r = riddles[idx];
      socket.emit("gaunter_riddle_data", {
        blocked: false,
        index: idx,
        total: riddles.length,
        question: r.q,
        options: r.opts
      });
    });

    socket.on("gaunter_riddle_answer", async ({ optionIndex } = {}) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const today = getBrtResetKey();
        const f = currentPlayer.flags || {};
        if (f.gaunter_riddle_blocked_date === today) {
          return socket.emit("gaunter_riddle_answer_result", { ok: false, blocked: true, message: "Bloqueado até 00:01 BRT." });
        }
        const riddles = gameData.getSetting("gaunter_riddles_json", []);
        const idx = Number.isInteger(currentPlayer._currentRiddleIdx)
          ? currentPlayer._currentRiddleIdx
          : Math.min(riddles.length - 1, Math.max(0, Number(f.gaunter_riddle_idx || 0)));
        const r = riddles[idx];
        if (!r) return;

        if (Number(optionIndex) === Number(r.ans)) {
          const gaunterItems = Array.from(gameData.items.values()).filter((it) => String(it.id).startsWith("item_do_gaunter_"));
          const prize = gaunterItems.length > 0 ? gaunterItems[Math.floor(Math.random() * gaunterItems.length)] : null;
          if (prize) {
            await PersistenceManager.addItemToInventory(currentPlayer.id, prize.id, 1);
            currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);
            socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
          }
          const answered = Array.isArray(f.gaunter_riddle_answered) ? f.gaunter_riddle_answered : [];
          if (!answered.includes(idx)) answered.push(idx);
          currentPlayer.flags.gaunter_riddle_date = today;
          currentPlayer.flags.gaunter_riddle_answered = answered;
          currentPlayer._currentRiddleIdx = null;
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
          socket.emit("gaunter_riddle_answer_result", {
            ok: true,
            prizeName: prize?.name || "Relíquia do Espelho",
            message: `Resposta exata! Receba "${prize?.name || "Relíquia"}" — um presente com um pequeno... preço ao usar. Pronto para o próximo enigma?`
          });
        } else {
          currentPlayer.flags.gaunter_riddle_blocked_date = today;
          currentPlayer._currentRiddleIdx = null;
          currentPlayer.markDirty?.("flags");
          await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
          socket.emit("gaunter_riddle_answer_result", {
            ok: false,
            blocked: true,
            message: "Errado! O tempo acabou para você hoje. Volte apenas após 00:01 BRT."
          });
        }
      });
    });

    socket.on("gaunter_wish_status", async () => {
      if (!currentPlayer) return;
      const today = getBrtResetKey();
      const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] });
      const usedToday = (rs.rows || []).some((row) => {
        try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }
      });
      socket.emit("gaunter_wish_status_result", { usedToday });
    });

    socket.on("gaunter_wish_choose", async ({ wish } = {}) => {
      if (!currentPlayer) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const today = getBrtResetKey();
        const rs = await db.execute({ sql: "SELECT flags FROM characters WHERE user_id = ?", args: [currentPlayer.userId] });
        const usedToday = (rs.rows || []).some((row) => {
          try { return JSON.parse(row.flags || "{}").gaunter_wish_date === today; } catch { return false; }
        });
        if (usedToday) {
          return socket.emit("gaunter_wish_result", {
            ok: false,
            text: "Apenas um pacto por dia nesta conta, mortal. Volte após 00:01 BRT se quiser assinar outra página do meu livro."
          });
        }

        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.gaunter_wish_date = today;
        currentPlayer.markDirty?.("flags");
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });

        let text = "Desejo realizado...";
        if (wish === "power") {
          currentPlayer.hp = 1;
          currentPlayer._gaunterNoHealUntil = Date.now() + 5 * 60 * 1000;
          socket.emit("self_stats", currentPlayer.toSelfStats());
          text = "Desejo realizado... Poder absoluto exige sacrifício! Sua vida caiu para 1 PV e nenhuma cura — poções ou druidas — tocará você pelos próximos 5 minutos!";
        } else if (wish === "money") {
          const expiresAt = Date.now() + 3 * 60 * 1000;
          currentPlayer._gaunterFakeRichUntil = expiresAt;
          socket.emit("self_stats", currentPlayer.toSelfStats());
          setTimeout(() => {
            if (currentPlayer && currentPlayer.socketId) {
              currentPlayer._gaunterFakeRichUntil = 0;
              gameEngine.io?.to(currentPlayer.socketId).emit("self_stats", currentPlayer.toSelfStats());
              gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A ilusão de 99.999.999 Coroas de Gaunter O'Dimm se desfez..." });
            }
          }, 3 * 60 * 1000);
          text = "Desejo realizado... Olhe sua bolsa transbordando 99.999.999 Coroas! Pena que pelos próximos 3 minutos, Tomira e Hattori reajustaram seus preços... para 999.999.999!";
        } else if (wish === "immortal") {
          currentPlayer.transformedSprite = "aparicao";
          currentPlayer._gaunterImmortalUntil = Date.now() + 3 * 60 * 1000;
          setTimeout(() => {
            if (currentPlayer && currentPlayer.socketId) {
              currentPlayer.transformedSprite = null;
              currentPlayer._gaunterImmortalUntil = 0;
              gameEngine.io?.to(currentPlayer.socketId).emit("system_event", { category: "system", text: "🪞 A forma espectral de Aparição se dissipou." });
            }
          }, 3 * 60 * 1000);
          text = "Desejo realizado... A imortalidade dos espectros agora veste sua carne! Por 3 minutos você assume a forma de Aparição e só pode usar ataque básico.";
        } else if (wish === "level") {
          currentPlayer.level = Number(currentPlayer.level || 1) + 1;
          currentPlayer.exp = 0;
          currentPlayer.recalculateStats?.();
          currentPlayer.hp = currentPlayer.maxHp;
          currentPlayer.markDirty?.("level");
          await db.execute({ sql: "UPDATE characters SET level = ?, experience = 0 WHERE id = ?", args: [currentPlayer.level, currentPlayer.id] });
          await db.execute({ sql: "UPDATE characters SET level = MAX(1, level - 2) WHERE user_id = ? AND id != ?", args: [currentPlayer.userId, currentPlayer.id] });
          for (const other of gameEngine.players.values()) {
            if (other.userId === currentPlayer.userId && other.id !== currentPlayer.id) {
              other.level = Math.max(1, Number(other.level || 1) - 2);
              other.recalculateStats?.();
              gameEngine.io?.to(other.socketId).emit("self_stats", other.toSelfStats());
            }
          }
          socket.emit("self_stats", currentPlayer.toSelfStats());
          text = `Desejo realizado... Você subiu para o Nível ${currentPlayer.level}! Pena que o preço da sua ambição foi drenado de TODOS os outros heróis da sua conta (-2 níveis cada).`;
        }
        socket.emit("gaunter_wish_result", { ok: true, wish, text });
      });
    });

    socket.on("gaunter_cards_list", () => {
      if (!currentPlayer) return;
      const cards = (currentPlayer.inventory || []).filter((it) => {
        const nm = String(it.name || "");
        return (nm.startsWith("Carta de Gwent_") || nm.startsWith("Carta de Gwent")) && Number(it.quantity || 0) >= 100;
      });
      socket.emit("gaunter_cards_data", { cards });
    });

    socket.on("gaunter_cards_trade", async ({ inventoryId } = {}) => {
      if (!currentPlayer || !inventoryId) return;
      return withPlayerLock(currentPlayer.id, async () => {
        const row = (currentPlayer.inventory || []).find((i) => i.id === inventoryId);
        if (!row || Number(row.quantity || 0) < 100) {
          return socket.emit("gaunter_cards_trade_result", { ok: false, text: "São necessárias pelo menos 100 cartas para selar este pacto." });
        }
        await db.execute({ sql: "UPDATE inventory SET quantity = quantity - 50 WHERE id = ?", args: [row.id] });
        currentPlayer.inventory = await PersistenceManager.getInventory(currentPlayer.id);

        const heroHint = String(row.item_id || row.name).replace(/^gwent_/, "").replace(/^Carta de Gwent[_ ]*(da|de|do)?\s*/i, "").trim().toLowerCase();
        currentPlayer.flags = currentPlayer.flags || {};
        currentPlayer.flags.unlocked_gwent_heroes = currentPlayer.flags.unlocked_gwent_heroes || [];
        if (!currentPlayer.flags.unlocked_gwent_heroes.includes(heroHint)) {
          currentPlayer.flags.unlocked_gwent_heroes.push(heroHint);
        }
        await db.execute({ sql: "UPDATE characters SET flags = ? WHERE id = ?", args: [JSON.stringify(currentPlayer.flags), currentPlayer.id] });
        socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
        socket.emit("gaunter_cards_trade_result", { ok: true, text: `🃏 Pacto selado! Tomei 50 cópias e o herói "${heroHint}" agora responde ao seu chamado!` });
      });
    });

    // 4. BARÃO SANGUINÁRIO: Duelo valendo Coroas + World Boss Kaer Morhen
    socket.on("barao_duel_start", async () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      const FEMALE_HEROES = new Set(["ciri", "yennefer", "triss", "keira", "filippa", "fringilla", "cerys", "syanna", "shani", "priscilla"]);
      if (FEMALE_HEROES.has(String(currentPlayer.heroId || "").toLowerCase())) {
        return socket.emit("barao_duel_result", {
          ok: false,
          text: "Escute aqui, moça: eu posso ser um bêbado e um bruto, mas tenho uma regra que nunca quebro — não bato em mulher!"
        });
      }
      const today = getBrtResetKey();
      const f = currentPlayer.flags || {};
      if (f.barao_duel_date === today) {
        return socket.emit("barao_duel_result", {
          ok: false,
          text: "Já nos enfrentamos hoje com este herói! Volte amanhã após 00:01 BRT para outra aposta."
        });
      }
      const bet = 10 + Math.floor(Math.random() * 991); // 10 a 1000 coroas
      const lvl = Math.max(1, Number(currentPlayer.level || 1));
      const { Monster } = await import("../game/Monster.js");
      const duelMonId = `barao_duel_${currentPlayer.id}`;
      const tpl = {
        id: "barao_duel",
        code: "barao_duel",
        name: `Barão Sanguinário (Nv.${lvl})`,
        level: lvl,
        max_hp: Math.round(currentPlayer.maxHp * 1.15),
        attack_power: Math.max(18, Math.round((currentPlayer.atk || 25) * 0.95)),
        defense: Math.max(8, Math.round((currentPlayer.def || 10) * 0.85)),
        move_speed: 80,
        aggro_radius: 260,
        attack_range: 55,
        attack_cooldown_ms: 1400,
        exp_reward: 0,
        sprite_key: "baraosangrento",
        behavior: "aggressive",
        scale: 0.3046
      };
      const mon = new Monster(duelMonId, "barao_duel", currentPlayer.x + 64, currentPlayer.y, currentPlayer.mapId, tpl, gameEngine.mapManager);
      mon.ownerPlayerId = currentPlayer.id;
      mon.targetPlayerId = currentPlayer.id;
      mon.state = "CHASE";
      gameEngine.monsters.set(duelMonId, mon);

      currentPlayer._inBaraoDuel = true;
      currentPlayer._baraoBet = bet;
      currentPlayer._baraoCheated = false;
      currentPlayer.flags.barao_duel_date = today;
      currentPlayer.markDirty?.("flags");

      socket.emit("barao_duel_result", {
        ok: true,
        bet,
        text: `Ha! Aceito seu desafio valendo ${bet} Coroas! Só ataque básico e aço limpo — se usar magia ou skills de bruxo, não pago um centavo!`
      });
    });

    socket.on("barao_world_boss_check", async () => {
      if (!currentPlayer) return;
      try {
        const wbRes = await db.execute("SELECT * FROM world_bosses WHERE enabled = 1 LIMIT 1");
        if (wbRes.rows.length === 0) {
          return socket.emit("barao_world_boss_result", {
            ok: false,
            text: "Meus batedores não avistaram nenhum World Boss ativo neste horário em Kaer Morhen. Volte quando a corneta soar!"
          });
        }
        const wb = wbRes.rows[0];
        const qId = "q_barao_world_boss";
        await db.execute({
          sql: `INSERT OR IGNORE INTO game_quests (id, category, title, level_req, min_level, max_level, description, lore, target_type, target_id, target_monster_code, target_count, reward_gold, reward_exp, reward_item_id, reward_item_count, map_id, npc_id, status)
                VALUES (?, 'cacadas', 'Cerco ao World Boss', 'Nv. 1+', 1, 99, 'Enfrente o World Boss em Kaer Morhen e retorne ao Barão Sanguinário.', 'Um terror ancestral surgiu em Kaer Morhen.', 'kill_monster', ?, ?, 1, 5000, 10000, '', 1, 'kaermorhen', 'baraosangrento', 'active')`,
          args: [qId, wb.monster_id, wb.monster_id]
        });
        await db.execute({
          sql: "INSERT OR REPLACE INTO character_quests (id, character_id, quest_id, status, progress, target_count, updated_at) VALUES (?, ?, ?, 'active', 0, 1, CURRENT_TIMESTAMP)",
          args: [`cq_${currentPlayer.id}_${qId}`, currentPlayer.id, qId]
        });
        socket.emit("quest_accepted", { questId: qId, targetCount: 1, status: "active", progress: 0 });
        socket.emit("barao_world_boss_result", {
          ok: true,
          text: "O World Boss está ativo em Kaer Morhen! Registrei a missão para você — fale agora com Avallac'h para atravessar o portal!"
        });
      } catch (err) {
        console.error("[Barao WB] Erro:", err.message);
      }
    });

    // 5. ARMINHO: Cura 100% PV + Coleta nos 10 Mapas Desbloqueados
    socket.on("arminho_heal", () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (currentPlayer._gaunterNoHealUntil && Date.now() < currentPlayer._gaunterNoHealUntil) {
        return socket.emit("arminho_heal_result", { ok: false, text: "Que estranho... minha magia de cura recua diante de uma sombra de espelho sobre você. Nenhuma cura pode tocá-lo agora!" });
      }
      currentPlayer.hp = currentPlayer.maxHp;
      currentPlayer.energy = currentPlayer.maxEnergy;
      socket.emit("self_stats", currentPlayer.toSelfStats());
      socket.emit("arminho_heal_result", { ok: true, text: "Que a brisa de Skellige feche suas feridas, bruxo. Sua vitalidade e energia estão 100% restauradas!" });
    });

    // NPCs de Apoio (Sarah, Johnny, Dama do Lago, Trololo): Cura 100% PV + Retorno ao Pomar Branco
    socket.on("npc_support_heal", ({ npcId } = {}) => {
      if (!currentPlayer || currentPlayer.isDead) return;
      if (currentPlayer._gaunterNoHealUntil && Date.now() < currentPlayer._gaunterNoHealUntil) {
        return socket.emit("npc_support_heal_result", { ok: false, text: "Uma maldição do Espelho impede qualquer cura de fechar suas feridas agora!" });
      }
      currentPlayer.hp = currentPlayer.maxHp;
      currentPlayer.energy = currentPlayer.maxEnergy;
      socket.emit("self_stats", currentPlayer.toSelfStats());
      const id = String(npcId || "").toLowerCase();
      const lines = {
        sarah: "Prontinho! Fiz uma mágica de púero bem quentinha! Você tá novinho em folha, hehehe!",
        johnny: "Tomei emprestado um pouco de brilho do sol do pântano pra você! Agora tá 100% inteiro, amigo!",
        damadolago: "Que as águas cristalinas lavem suas chagas e restaurem tua força vital, bruxo.",
        trololo: "Trololo passa erva boa de Redânia! Hoomano forte de novo! Agora não morre perto dos barcos!"
      };
      socket.emit("npc_support_heal_result", {
        ok: true,
        text: lines[id] || "Sua vitalidade e energia foram 100% restauradas!"
      });
    });

    socket.on("npc_teleport_pomar", async () => {
      if (!currentPlayer || currentPlayer.isDead) return;
      await doFastTravel("pomarbranco", { bypassCombatCheck: true });
    });

    socket.on("arminho_collect_list", async () => {
      if (!currentPlayer) return;
      const rs = await db.execute("SELECT id, title, description, map_id FROM game_quests WHERE id LIKE 'q_arminho_%' ORDER BY min_level ASC");
      socket.emit("arminho_collect_data", { quests: rs.rows || [] });
    });

    // 6. CRACH AN CRAITE: Treino Offline (2, 4, 8, 12h) + Resgatar + Drakkar 3v3
    socket.on("crach_train_info", async () => {
      if (!currentPlayer) return;
      const rates = gameData.getSetting("crach_training_rates_json", {
        "2": { gold: 100, exp: 350 },
        "4": { gold: 200, exp: 800 },
        "8": { gold: 400, exp: 1800 },
        "12": { gold: 600, exp: 3000 }
      });
      const charsRes = await db.execute({
        sql: "SELECT hero_id, level FROM characters WHERE user_id = ? AND hero_id != ?",
        args: [currentPlayer.userId, currentPlayer.heroId]
      });
      socket.emit("crach_train_data", {
        rates,
        heroes: charsRes.rows || [],
        activeTraining: currentPlayer.flags?.crach_training || null
      });
    });

    socket.on("crach_train_start", async ({ heroId, hours } = {}) => {
      if (!currentPlayer || !heroId) return;
      const hKey = String(hours || "2");
      const rates = gameData.getSetting("crach_training_rates_json", {
        "2": { gold: 100, exp: 350 },
        "4": { gold: 200, exp: 800 },
        "8": { gold: 400, exp: 1800 },
        "12": { gold: 600, exp: 3000 }
      });
      const cfg = rates[hKey];
      if (!cfg) return socket.emit("crach_train_result", { ok: false, text: "Duração de treino inválida (escolha 2, 4, 8 ou 12 horas)." });
      if (currentPlayer.flags?.crach_training) {
        return socket.emit("crach_train_result", { ok: false, text: "Já tens um guerreiro suando no pátio comigo! Resgate-o antes de enviar outro." });
      }
      if (heroId === currentPlayer.heroId) {
        return socket.emit("crach_train_result", { ok: false, text: "Não dá para treinar o corpo que estás usando agora, rapaz! Troque de herói primeiro." });
      }
      const cost = Number(cfg.gold || 100);
      if (Number(currentPlayer.gold || 0) < cost) {
        return socket.emit("crach_train_result", { ok: false, text: `Faltam coroas no seu bolso! Preciso de ${cost} Coroas para pagar instrutores e hidromel.` });
      }
      currentPlayer.gold -= cost;
      const endsAt = Date.now() + Number(hKey) * 3600 * 1000;
      currentPlayer.flags = currentPlayer.flags || {};
      currentPlayer.flags.crach_training = { heroId, hours: Number(hKey), exp: Number(cfg.exp || 300), endsAt };
      await db.execute({
        sql: "UPDATE characters SET gold = ?, flags = ? WHERE id = ?",
        args: [currentPlayer.gold, JSON.stringify(currentPlayer.flags), currentPlayer.id]
      });
      socket.emit("inventory_data", { items: currentPlayer.inventory, gold: currentPlayer.gold });
      socket.emit("crach_train_result", { ok: true, text: `Feito! ${heroId} já está treinando duro por ${hKey} horas. Volte para resgatá-lo quando terminar!` });
    });

    socket.on("crach_train_claim", async () => {
      if (!currentPlayer) return;
      const tr = currentPlayer.flags?.crach_training;
      if (!tr) {
        return socket.emit("crach_claim_result", { ok: false, text: "Você não tem nenhum herói treinando comigo agora, rapaz!" });
      }
      const remMs = Number(tr.endsAt || 0) - Date.now();
      if (remMs > 0) {
        const mins = Math.ceil(remMs / 60000);
        return socket.emit("crach_claim_result", { ok: false, text: `Tenha paciência, guerreiro! ${tr.heroId} ainda está no treino — faltam cerca de ${mins} minuto(s).` });
      }
      const expGain = Math.max(50, Number(tr.exp || 300));
      await db.execute({
        sql: "UPDATE characters SET experience = experience + ? WHERE user_id = ? AND hero_id = ?",
        args: [expGain, currentPlayer.userId, tr.heroId]
      });
      delete currentPlayer.flags.crach_training;
      await db.execute({
        sql: "UPDATE characters SET flags = ? WHERE id = ?",
        args: [JSON.stringify(currentPlayer.flags), currentPlayer.id]
      });
      socket.emit("crach_claim_result", { ok: true, text: `Haha! ${tr.heroId} voltou mais forte que um urso de Ard Skellig e ganhou +${expGain} EXP!` });
    });

    socket.on("crach_drakkar_enter", async () => {
      if (!currentPlayer) return;
      if (currentPlayer.partyId) {
        return socket.emit("crach_drakkar_result", { ok: false, text: "No Drakkar de Skellige (3vs3) a fila é solo! Saia do grupo (party) antes de embarcar." });
      }
      socket.emit("crach_drakkar_result", { ok: true });
      await doFastTravel("drakkar");
    });

    // Fase 4B: Comandos de GM via Socket (exige is_admin no servidor + auditoria)
    socket.on("gm_command", async (payload = {}) => {
      const isAdmin = Boolean(authenticatedUser?.isAdmin && currentPlayer?.isAdmin);
      const actor = {
        isAdmin,
        userId: authenticatedUser?.userId || null,
        username: authenticatedUser?.username || currentPlayer?.name || "unknown",
        characterId: currentPlayer?.id || null
      };
      const res = await gameEngine.executeGmAction({
        actor,
        command: payload.command,
        params: payload.params || {},
        ip: socket.handshake?.address || "127.0.0.1"
      });
      socket.emit("gm_command_result", res);
      if (res.message || res.error) {
        socket.emit("system_event", { category: "system", text: res.ok ? `⚡ [GM] ${res.message}` : `⛔ [GM] ${res.error}` });
      }
    });

    // 12. Desconexão com Combat-Log (Fase 2 - Item 2.4)
    socket.on("disconnect", () => {
      if (!currentPlayer) {
        gameEngine.removePlayer(socket.id);
        return;
      }

      const combatLogSec = Number(gameEngine.combatLogSeconds || 10);
      const inCombat = !currentPlayer.isDead && (
        getCombatLockRemainingSec(currentPlayer) > 0 ||
        (Date.now() - (currentPlayer.lastCombatTime || 0)) < combatLogSec * 1000
      );

      if (inCombat && combatLogSec > 0) {
        const p = currentPlayer;
        const sid = socket.id;
        p.isCombatLogging = true;
        console.log(`[Combat-Log] ${p.name} desconectou em combate; permanecendo no mundo por ${combatLogSec}s.`);
        p.combatLogTimer = setTimeout(async () => {
          p.combatLogTimer = null;
          p.isCombatLogging = false;
          if (gameEngine.players.get(sid) === p) {
            await PersistenceManager.savePlayer(p, { force: true });
            await PersistenceManager.setCharacterOnline(p.id, false);
            gameEngine.removePlayer(sid);
          }
        }, combatLogSec * 1000);
        return;
      }

      const p = currentPlayer;
      PersistenceManager.savePlayer(p, { force: true })
        .then(() => PersistenceManager.setCharacterOnline(p.id, false))
        .catch(() => {});
      gameEngine.removePlayer(socket.id);
    });
  });
}
