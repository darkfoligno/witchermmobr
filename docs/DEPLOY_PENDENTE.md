# Pendências de Validação Exclusivas da Hospedagem (Deploy)

Este documento registra tudo o que **só pode ser validado no ambiente real de hospedagem** (fora de `localhost` / Windows + SQLite local), mantido desacoplado do desenvolvimento local até o momento do deploy.

## 1. Shutdown `SIGTERM` Real em Linux (Container / PaaS)
- **O que já foi validado localmente:** `executeGracefulShutdown()` ([src/game/shutdown.js](../src/game/shutdown.js)) testado diretamente com 20 jogadores simulados, salvando todos os registros em transação batch (`< 200 ms`, meta `< 5 s`) e zerando `is_online = 0`.
- **O que validar no deploy (Render / Fly / Railway):** enviar `kill -TERM <pid>` no container Linux e confirmar nos logs o fluxo completo `[Shutdown] Sinal SIGTERM recebido` → salvamento em lote → `exit 0` dentro do grace period do provedor.

## 2. Banco Turso Remoto (`TURSO_DATABASE_URL=libsql://...`)
- **O que já foi validado localmente:**
  - `npm run check:data` (`0` falhas + `100%` HTTP 200 no round-trip).
  - Migrações centralizadas (`001` a `010`) em [src/db/migrations.js](../src/db/migrations.js) + índices verificados via `EXPLAIN QUERY PLAN`.
  - Simulação de rede via `DB_FAKE_LATENCY_MS=40` (login, autosave de 20 jogadores e 1.200 ticks).
- **O que validar no deploy:** aplicar migrações `001`–`010` no Turso remoto, validar latência real entre a região da app e a região do Turso, e confirmar que `rows written/mês` fica abaixo de 25% do limite do plano gratuito (`10M/mês`).

## 3. Cloudflare R2 (`R2_*` e `R2_BACKUP_BUCKET`)
- **O que já foi validado localmente:** modo fallback local com avisos no log e no `/admin`, `media_manifest` com reconciliação (`status='missing'`) e código AWS Signature V4 pronto em [src/storage/mediaStorage.js](../src/storage/mediaStorage.js).
- **O que validar no deploy:** configurar `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` e `R2_BACKUP_BUCKET` (bucket privado separado para backups JSON), testar 1 upload de sprite no `/admin`, confirmar carregamento direto de `R2_PUBLIC_URL` no cliente e confirmar retenção de 7 backups no bucket separado.

## 4. CSP em Modo Bloqueante + HTTPS / Proxy Reverso
- **O que já foi validado localmente:** `Helmet` CSP em `report-only`, `TRUST_PROXY=1`, segredos de produção obrigatórios (`>= 32 chars`), Socket.io `transports: ["websocket"]`.
- **O que validar no deploy:** confirmar WSS atrás do proxy TLS, IP real em `security_logs` e revisar relatórios `/api/csp-report` antes de alternar `reportOnly: false`.
