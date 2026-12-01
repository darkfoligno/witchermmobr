/**
 * scripts/validate_existing_data.js (SOMENTE LEITURA)
 * Passa todas as linhas atuais do banco pelos validadores da Fase 1
 * e relata cada falha com id, tabela, campo e motivo.
 */
import { z } from "zod";
import { db } from "../src/db/client.js";
import { validateSkillFormula } from "../src/security/formulaParser.js";
import {
  UseEffectSchema,
  LegacyUseEffectSchema,
  SpecialBehaviorsSchema,
  DialogueDataSchema,
  ShopItemsSchema,
  MapDataSchema,
  validateWithSchema
} from "../src/security/schemas.js";

const ExpCurveSchema = z.object({
  base: z.number().finite().min(1).max(10000).optional(),
  extra: z.number().finite().min(0).max(10000).optional(),
  accA: z.number().finite().min(0).max(1000).optional(),
  accB: z.number().finite().min(0).max(1000).optional()
}).passthrough();

const StatCurvesSchema = z.record(z.any());
const InitialEquipSchema = z.record(z.any());

const failures = [];
const summary = {};

function record(table, id, field, reason, sample = null) {
  failures.push({ table, id, field, reason, sample: sample !== null ? String(sample).slice(0, 90) : "" });
}

// 1. skills.formula
const skills = (await db.execute("SELECT id, name, formula FROM skills ORDER BY id")).rows;
let skillFail = 0;
for (const s of skills) {
  const res = validateSkillFormula(s.formula);
  if (!res.valid) {
    skillFail++;
    record("skills", s.id, "formula", res.error, s.formula);
  }
}
summary.skills = { total: skills.length, failed: skillFail };

// 2. items.use_effect (permite formato legado SOMENTE quando status = 'unimplemented')
const items = (await db.execute("SELECT id, code, name, use_effect, status FROM items ORDER BY id")).rows;
let itemFail = 0;
for (const it of items) {
  if (it.use_effect !== null && it.use_effect !== undefined && String(it.use_effect).trim() !== "") {
    const schemaToUse = it.status === "unimplemented" ? LegacyUseEffectSchema : UseEffectSchema;
    const res = validateWithSchema(schemaToUse, it.use_effect, 16 * 1024);
    if (!res.ok) {
      itemFail++;
      record("items", it.id, "use_effect", res.error, it.use_effect);
    }
  }
}
summary.items = { total: items.length, failed: itemFail };

// 3. monsters.special_behaviors
const monsters = (await db.execute("SELECT id, code, name, special_behaviors FROM monsters ORDER BY id")).rows;
let monFail = 0;
for (const m of monsters) {
  if (m.special_behaviors !== null && m.special_behaviors !== undefined && String(m.special_behaviors).trim() !== "") {
    const res = validateWithSchema(SpecialBehaviorsSchema, m.special_behaviors, 64 * 1024);
    if (!res.ok) {
      monFail++;
      record("monsters", m.id, "special_behaviors", res.error, m.special_behaviors);
    }
  }
}
summary.monsters = { total: monsters.length, failed: monFail };

// 4. npcs.dialogue_data & shop_items
const npcs = (await db.execute("SELECT id, name, dialogue_data, shop_items FROM npcs ORDER BY id")).rows;
let npcFail = 0;
for (const n of npcs) {
  if (n.dialogue_data !== null && n.dialogue_data !== undefined && String(n.dialogue_data).trim() !== "") {
    const res = validateWithSchema(DialogueDataSchema, n.dialogue_data, 128 * 1024);
    if (!res.ok) {
      npcFail++;
      record("npcs", n.id, "dialogue_data", res.error, n.dialogue_data);
    }
  }
  if (n.shop_items !== null && n.shop_items !== undefined && String(n.shop_items).trim() !== "") {
    const res = validateWithSchema(ShopItemsSchema, n.shop_items, 64 * 1024);
    if (!res.ok) {
      npcFail++;
      record("npcs", n.id, "shop_items", res.error, n.shop_items);
    }
  }
}
summary.npcs = { total: npcs.length, failed: npcFail };

// 5. maps.draft_data & published_data
const maps = (await db.execute("SELECT id, name, draft_data, published_data FROM maps ORDER BY id")).rows;
let mapFail = 0;
for (const m of maps) {
  for (const col of ["draft_data", "published_data"]) {
    if (m[col] !== null && m[col] !== undefined && String(m[col]).trim() !== "") {
      const res = validateWithSchema(MapDataSchema, m[col], 4 * 1024 * 1024);
      if (!res.ok) {
        mapFail++;
        record("maps", m.id, col, res.error, String(m[col]).slice(0, 80));
      }
    }
  }
}
summary.maps = { total: maps.length, failed: mapFail };

// 6. hero_classes (exp_curve, stat_curves, initial_equipment)
const heroes = (await db.execute("SELECT id, name, exp_curve, stat_curves, initial_equipment FROM hero_classes ORDER BY id")).rows;
let heroFail = 0;
for (const h of heroes) {
  for (const [col, schema] of [
    ["exp_curve", ExpCurveSchema],
    ["stat_curves", StatCurvesSchema],
    ["initial_equipment", InitialEquipSchema]
  ]) {
    if (h[col] !== null && h[col] !== undefined && String(h[col]).trim() !== "") {
      const res = validateWithSchema(schema, h[col], 64 * 1024);
      if (!res.ok) {
        heroFail++;
        record("hero_classes", h.id, col, res.error, h[col]);
      }
    }
  }
}
summary.hero_classes = { total: heroes.length, failed: heroFail };

console.log("=== SUMMARY ===");
console.log(JSON.stringify(summary, null, 2));
console.log(`\n=== FAILURES (${failures.length}) ===`);
for (const f of failures) {
  console.log(`${f.table} | ${f.id} | ${f.field} | ${f.reason} | sample=${f.sample}`);
}
process.exit(0);
