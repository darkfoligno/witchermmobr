# Regra Permanente de Deploy Automático (Turso + GitHub/Render)

REGRA OBRIGATÓRIA PÓS-ATUALIZAÇÃO: Sempre que finalizar qualquer alteração de código, banco de dados (`database/local.db`), assets ou configuração neste projeto, após validar `node --check`, execute automaticamente no terminal `node scripts/sync_and_deploy.mjs "<resumo curto da atualização>"` para sincronizar o banco com o Turso e enviar via `git push` para o Render antes de encerrar a resposta.
