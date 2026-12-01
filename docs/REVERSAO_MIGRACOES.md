# Procedimento de Reversão das Migrações (`010` e `011`)

## Backup Pré-Migração 010 Confirmado
- Arquivo de backup gerado **antes** da execução da Migração `010_phase35_indexes_manifest_status_drop_assets`:
  - `database/backups/local_pre_mig010_20261201200655.db`

## Reversão Rápida (Restaurar Backup `.db`)
1. Pare o servidor (`SIGTERM` ou encerrar processo Node).
2. Copie o backup de volta sobre `database/local.db`:
   ```powershell
   Copy-Item database\backups\local_pre_mig010_20261201200655.db database\local.db -Force
   ```
3. (Opcional) Remova arquivos WAL residuais `database/local.db-wal` e `database/local.db-shm`.
4. Reinicie o servidor na tag anterior (`git checkout fase3`).

## Reversão Cirúrgica via SQL (Sem Restaurar o `.db` Inteiro)

### Reverter Migração `011_phase36_prune_write_heavy_indexes`
```sql
CREATE INDEX IF NOT EXISTS idx_chars_map ON characters(map_id);
CREATE INDEX IF NOT EXISTS idx_inventory_char ON inventory(character_id);
DELETE FROM schema_migrations WHERE version = '011_phase36_prune_write_heavy_indexes';
```

### Reverter Migração `010_phase35_indexes_manifest_status_drop_assets`
```sql
DROP INDEX IF EXISTS idx_chars_map;
DROP INDEX IF EXISTS idx_inventory_char_item;
DROP INDEX IF EXISTS idx_mail_to_created;
DROP INDEX IF EXISTS idx_security_logs_created;
DROP INDEX IF EXISTS idx_security_logs_type_created;
DROP INDEX IF EXISTS idx_admin_audit_created;
DROP INDEX IF EXISTS idx_audit_tx_char_created;
DROP INDEX IF EXISTS idx_skills_hero_slot;
DROP INDEX IF EXISTS idx_map_versions_map_ver;

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT,
  mime TEXT,
  data TEXT,
  size INTEGER,
  width INTEGER,
  height INTEGER
);

DELETE FROM schema_migrations WHERE version = '010_phase35_indexes_manifest_status_drop_assets';
```
*(Nota: no SQLite, a coluna `media_manifest.status` pode permanecer sem impacto ou ser removida via `ALTER TABLE media_manifest DROP COLUMN status` em SQLite >= 3.35.)*
