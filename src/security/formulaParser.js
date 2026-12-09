/**
 * Parser seguro de expressões matemáticas para skills.formula.
 * Zero eval, zero new Function, zero vm.
 *
 * Whitelist de variáveis:
 *   a.atk, a.mat, a.level, a.hp, a.maxHp, a.def, a.mdf
 *   b.def, b.mdf, b.level, b.hp, b.maxHp, b.atk, b.mat
 * Operadores: + - * / ( ) e sinal unário + / -
 * Funções: max, min, floor, round, random
 */

const ALLOWED_VARS = new Set([
  "hp_base", "a.hp_base", "b.hp_base",
  "a.atk", "a.mat", "a.level", "a.hp", "a.maxHp", "a.def", "a.mdf", "a.mdef",
  "b.def", "b.mdf", "b.mdef", "b.level", "b.hp", "b.maxHp", "b.atk", "b.mat"
]);

const ALLOWED_FUNCS = {
  max: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.max(...args) },
  min: { minArgs: 2, maxArgs: 4, fn: (...args) => Math.min(...args) },
  floor: { minArgs: 1, maxArgs: 1, fn: (x) => Math.floor(x) },
  round: { minArgs: 1, maxArgs: 1, fn: (x) => Math.round(x) },
  random: { minArgs: 0, maxArgs: 0, fn: () => Math.random() }
};

const MAX_FORMULA_LENGTH = 200;
const MAX_TOKENS = 80;
const MAX_DEPTH = 12;

function tokenize(expr) {
  if (typeof expr !== "string") throw new Error("Fórmula deve ser texto.");
  const trimmed = expr.trim();
  if (!trimmed) throw new Error("Fórmula vazia.");
  if (trimmed.length > MAX_FORMULA_LENGTH) {
    throw new Error(`Fórmula excede o limite de ${MAX_FORMULA_LENGTH} caracteres.`);
  }

  const tokens = [];
  let i = 0;

  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Números (inteiros ou decimais)
    if (/[0-9.]/.test(ch)) {
      let numStr = "";
      let dotCount = 0;
      while (i < trimmed.length && /[0-9.]/.test(trimmed[i])) {
        if (trimmed[i] === ".") dotCount++;
        if (dotCount > 1) throw new Error("Número decimal inválido na fórmula.");
        numStr += trimmed[i++];
      }
      const val = Number(numStr);
      if (!Number.isFinite(val)) throw new Error(`Número inválido: ${numStr}`);
      tokens.push({ type: "NUM", value: val });
      continue;
    }

    // Identificadores (variáveis a.atk / b.def ou funções max/min/floor/round/random)
    if (/[a-zA-Z]/.test(ch)) {
      let ident = "";
      while (i < trimmed.length && /[a-zA-Z0-9._]/.test(trimmed[i])) {
        ident += trimmed[i++];
      }
      if (ALLOWED_VARS.has(ident)) {
        tokens.push({ type: "VAR", value: ident });
      } else if (Object.prototype.hasOwnProperty.call(ALLOWED_FUNCS, ident)) {
        tokens.push({ type: "FUNC", value: ident });
      } else {
        throw new Error(`Identificador não permitido na fórmula: '${ident}'.`);
      }
      continue;
    }

    // Operadores e pontuação
    if ("+-*/(),".includes(ch)) {
      tokens.push({ type: ch, value: ch });
      i++;
      continue;
    }

    throw new Error(`Caractere não permitido na fórmula: '${ch}'.`);
  }

  if (tokens.length === 0) throw new Error("Fórmula vazia.");
  if (tokens.length > MAX_TOKENS) throw new Error("Fórmula muito complexa.");
  return tokens;
}

function parseTokens(tokens) {
  let pos = 0;

  function peek() {
    return tokens[pos] || null;
  }

  function consume(expectedType = null) {
    const t = tokens[pos];
    if (!t) throw new Error("Fim inesperado da fórmula.");
    if (expectedType && t.type !== expectedType) {
      throw new Error(`Esperado '${expectedType}', encontrado '${t.value}'.`);
    }
    pos++;
    return t;
  }

  function parseExpression(depth) {
    if (depth > MAX_DEPTH) throw new Error("Profundidade máxima de parênteses excedida.");
    let node = parseTerm(depth);
    while (peek() && (peek().type === "+" || peek().type === "-")) {
      const op = consume().type;
      const right = parseTerm(depth);
      node = { kind: "BIN", op, left: node, right };
    }
    return node;
  }

  function parseTerm(depth) {
    let node = parseUnary(depth);
    while (peek() && (peek().type === "*" || peek().type === "/")) {
      const op = consume().type;
      const right = parseUnary(depth);
      node = { kind: "BIN", op, left: node, right };
    }
    return node;
  }

  function parseUnary(depth) {
    if (peek() && (peek().type === "+" || peek().type === "-")) {
      const op = consume().type;
      const operand = parseUnary(depth + 1);
      return { kind: "UNARY", op, operand };
    }
    return parsePrimary(depth);
  }

  function parsePrimary(depth) {
    const t = peek();
    if (!t) throw new Error("Expressão incompleta na fórmula.");

    if (t.type === "NUM") {
      consume("NUM");
      return { kind: "NUM", value: t.value };
    }

    if (t.type === "VAR") {
      consume("VAR");
      return { kind: "VAR", name: t.value };
    }

    if (t.type === "FUNC") {
      const fnName = consume("FUNC").value;
      const spec = ALLOWED_FUNCS[fnName];
      consume("(");
      const args = [];
      if (peek() && peek().type !== ")") {
        args.push(parseExpression(depth + 1));
        while (peek() && peek().type === ",") {
          consume(",");
          args.push(parseExpression(depth + 1));
        }
      }
      consume(")");
      if (args.length < spec.minArgs || args.length > spec.maxArgs) {
        throw new Error(`Função '${fnName}' requer entre ${spec.minArgs} e ${spec.maxArgs} argumentos.`);
      }
      return { kind: "CALL", name: fnName, args };
    }

    if (t.type === "(") {
      consume("(");
      const inner = parseExpression(depth + 1);
      consume(")");
      return inner;
    }

    throw new Error(`Token inesperado na fórmula: '${t.value}'.`);
  }

  const ast = parseExpression(0);
  if (pos !== tokens.length) {
    throw new Error(`Token extra inesperado na fórmula: '${tokens[pos].value}'.`);
  }
  return ast;
}

function evalAst(node, vars) {
  switch (node.kind) {
    case "NUM":
      return node.value;
    case "VAR":
      return Number(vars[node.name] ?? 0);
    case "UNARY": {
      const v = evalAst(node.operand, vars);
      return node.op === "-" ? -v : v;
    }
    case "BIN": {
      const l = evalAst(node.left, vars);
      const r = evalAst(node.right, vars);
      if (node.op === "+") return l + r;
      if (node.op === "-") return l - r;
      if (node.op === "*") return l * r;
      if (node.op === "/") return r === 0 ? 0 : l / r;
      throw new Error(`Operador inválido: ${node.op}`);
    }
    case "CALL": {
      const spec = ALLOWED_FUNCS[node.name];
      const evaluated = node.args.map((arg) => evalAst(arg, vars));
      return spec.fn(...evaluated);
    }
    default:
      throw new Error("Nó AST inválido.");
  }
}

export function validateSkillFormula(formula) {
  if (formula === null || formula === undefined) return { valid: true, normalized: null };
  if (typeof formula !== "string") return { valid: false, error: "Fórmula deve ser texto." };
  const trimmed = formula.trim();
  if (!trimmed || trimmed === "0") return { valid: true, normalized: trimmed || null };

  try {
    const tokens = tokenize(trimmed);
    parseTokens(tokens);
    return { valid: true, normalized: trimmed };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

export function evaluateSafeFormula(formula, attacker, defender) {
  const tokens = tokenize(formula);
  const ast = parseTokens(tokens);

  const atk = Number(attacker?.physAtk || attacker?.attack || 10);
  const mat = Number(attacker?.magicAtk || Math.round(atk * 0.85));
  const def = Number(defender?.physDef || defender?.defense || defender?.def || 0);
  const mdf = Number(defender?.magicDefense || defender?.magicDef || Math.round(def * 0.75));

  const aMaxHp = Number(attacker?.maxHp || attacker?.max_hp || attacker?.hp || 100);
  const bMaxHp = Number(defender?.maxHp || defender?.max_hp || defender?.hp || 100);
  const vars = {
    "hp_base": aMaxHp,
    "a.hp_base": aMaxHp,
    "b.hp_base": bMaxHp,
    "a.atk": atk,
    "a.mat": mat,
    "a.level": Number(attacker?.level || 1),
    "a.hp": Number(attacker?.hp || 0),
    "a.maxHp": aMaxHp,
    "a.def": Number(attacker?.physDef || attacker?.defense || 0),
    "a.mdf": Number(attacker?.magicDef || 0),
    "a.mdef": Number(attacker?.magicDef || 0),
    "b.def": def,
    "b.mdf": mdf,
    "b.mdef": mdf,
    "b.level": Number(defender?.level || 1),
    "b.hp": Number(defender?.hp || 0),
    "b.maxHp": bMaxHp,
    "b.atk": Number(defender?.attack || defender?.attack_power || 10),
    "b.mat": Number(defender?.magicAtk || 10)
  };

  const val = evalAst(ast, vars);
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.round(val));
}
