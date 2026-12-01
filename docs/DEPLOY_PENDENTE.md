# Pendências de Validação Exclusivas da Hospedagem (Deploy)

Este documento registra tudo o que **só pode ser validado no ambiente real de hospedagem** (fora de `localhost` / Windows + SQLite local), mantido desacoplado do desenvolvimento local até o momento do deploy.

## 1. `db.batch` Remoto e Queries por Login no Turso
- **O que já foi validado localmente:**
  - `npm run check:data` (`0` falhas + `100%` HTTP 200 no round-trip).
  - Migrações centralizadas (`001` a `011`) em [src/db/migrations.js](../src/db/migrations.js), índices auditados via `EXPLAIN QUERY PLAN` e remoção de índices redundantes em tabelas de escrita frequente (`characters`, `inventory`).
  - `AuthManager.loadCharacterWithInventory` em `db.batch(..., "read")` e simulação de rede via `DB_FAKE_LATENCY_MS=40`.
- **O que validar no deploy (Turso remoto `libsql://...`):**
  - Confirmar comportamento e latência real de `db.batch` (leitura no login e escrita no autosave) sobre HTTP/HRANA no Turso remoto.
  - Medir número real de queries e latência total por login no Turso remoto (meta: <= 3 round-trips).
  - Confirmar que `rows written/mês` reais no painel do Turso ficam abaixo de 25% do plano gratuito (`10M/mês`).

## 2. Shutdown `SIGTERM` Real em Linux (Container / PaaS)
- **O que já foi validado localmente:** `executeGracefulShutdown()` ([src/game/shutdown.js](../src/game/shutdown.js)) testado diretamente com 20 jogadores simulados (`41 ms`, meta `< 5 s`), salvando todos os registros em batch e zerando `is_online = 0`.
- **O que validar no deploy (Render / Fly / Railway):** enviar `kill -TERM <pid>` no container Linux e confirmar nos logs `[Shutdown] Sinal SIGTERM recebido` → salvamento completo → `exit 0` dentro do grace period do provedor.

## 3. Cloudflare R2 (Mídia e Backup em Buckets Separados)
- **O que já foi validado localmente:** modo fallback local com avisos no log e no `/admin`, `media_manifest` com reconciliação (`status='missing'`), backup JSON sem segredos (`password_hash`/`reset_token`/`token_version` omitidos) e código AWS Signature V4 em [src/storage/mediaStorage.js](../src/storage/mediaStorage.js).
- **O que validar no deploy:**
  - Configurar `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` (bucket público de mídia) e **`R2_BACKUP_BUCKET`** (bucket privado separado exclusivamente para backups JSON).
  - Testar upload de sprite no `/admin`, carregamento direto de `R2_PUBLIC_URL` pelo navegador e retenção das últimas 7 cópias no bucket de backup.

## 4. CSP em Modo Bloqueante + HTTPS / Proxy Reverso
- **O que já foi validado localmente:** `Helmet` CSP em `report-only` com `/api/csp-report`, `TRUST_PROXY=1`, segredos de produção obrigatórios (`>= 32 chars`), Socket.io `transports: ["websocket"]`.
- **O que validar no deploy:** coletar `/api/csp-report` após jogar em produção (remover eventuais handlers `onclick` inline residuais que geram `script-src-attr`), então alternar `reportOnly: false` para modo bloqueante; confirmar WSS atrás do proxy TLS e IP real em `security_logs`.
