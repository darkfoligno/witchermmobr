import path from "path";

const IMAGE_MIMES = {
  png: { ext: ".png", mime: "image/png" },
  jpeg: { ext: ".jpg", mime: "image/jpeg" },
  webp: { ext: ".webp", mime: "image/webp" },
  gif: { ext: ".gif", mime: "image/gif" }
};

const AUDIO_MIMES = {
  mp3: { ext: ".mp3", mime: "audio/mpeg" },
  ogg: { ext: ".ogg", mime: "audio/ogg" },
  wav: { ext: ".wav", mime: "audio/wav" }
};

/**
 * Detecta MIME real a partir dos magic bytes do Buffer (não confia na extensão ou header).
 */
export function detectMagicMime(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
      buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    return IMAGE_MIMES.png;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return IMAGE_MIMES.jpeg;
  }

  // WebP: "RIFF" .... "WEBP"
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return IMAGE_MIMES.webp;
  }

  // GIF: "GIF87a" ou "GIF89a"
  const gifSig = buf.toString("ascii", 0, 6);
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return IMAGE_MIMES.gif;
  }

  // OGG: "OggS"
  if (buf.toString("ascii", 0, 4) === "OggS") {
    return AUDIO_MIMES.ogg;
  }

  // WAV: "RIFF" .... "WAVE"
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WAVE") {
    return AUDIO_MIMES.wav;
  }

  // MP3: "ID3" ou frame sync FF FB / FF F3 / FF F2 / FF E*
  if (buf.toString("ascii", 0, 3) === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
    return AUDIO_MIMES.mp3;
  }

  return null;
}

/**
 * Detecta tentativa de envio de SVG ou HTML/script disfarçado.
 */
export function containsSvgOrScript(buf) {
  const full = buf.toString("utf8").toLowerCase();
  return full.includes("<svg") || full.includes("<script") || full.includes("javascript:") || full.includes("onerror=");
}

export function getImageDimensionsFromBuffer(buf) {
  try {
    if (!Buffer.isBuffer(buf) || buf.length < 10) return null;
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf.length >= 24) {
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    const gifSig = buf.toString("ascii", 0, 6);
    if ((gifSig === "GIF87a" || gifSig === "GIF89a") && buf.length >= 10) {
      return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
    }
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP" && buf.length >= 30) {
      const type = buf.toString("ascii", 12, 16);
      if (type === "VP8X") {
        return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
      }
      if (type === "VP8 ") {
        return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      }
      if (type === "VP8L") {
        const b1 = buf[21], b2 = buf[22], b3 = buf[23], b4 = buf[24];
        return {
          width: 1 + (((b2 & 0x3f) << 8) | b1),
          height: 1 + (((b4 & 0xf) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6))
        };
      }
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        if (marker === 0xc0 || marker === 0xc2) {
          return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
        }
        const len = buf.readUInt16BE(offset + 2);
        if (len < 2) break;
        offset += 2 + len;
      }
    }
  } catch {}
  return null;
}

/**
 * Valida upload em base64 ou data URL com verificação real de magic bytes, tamanho máximo e tipo.
 */
export function validateBase64Upload(dataUrlOrB64, { kind = "image", maxBytes = 10 * 1024 * 1024 } = {}) {
  if (typeof dataUrlOrB64 !== "string" || !dataUrlOrB64.trim()) {
    return { ok: false, error: "Arquivo não informado." };
  }

  const trimmed = dataUrlOrB64.trim();
  let declaredMime = null;
  let b64 = trimmed;

  const dataUrlMatch = trimmed.match(/^data:([a-z0-9.+/-]+);base64,([\s\S]+)$/i);
  if (dataUrlMatch) {
    declaredMime = dataUrlMatch[1].toLowerCase();
    b64 = dataUrlMatch[2];
    if (declaredMime.includes("svg")) {
      return { ok: false, error: "Arquivos SVG não são permitidos por segurança." };
    }
  }
  b64 = b64.replace(/\s+/g, "");

  // Estimativa rápida de tamanho antes de decodificar
  const approxBytes = Math.floor((b64.length * 3) / 4);
  if (approxBytes > maxBytes) {
    return { ok: false, error: `Arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / (1024 * 1024))}MB).` };
  }

  let buffer;
  try {
    buffer = Buffer.from(b64, "base64");
  } catch {
    return { ok: false, error: "Base64 inválido." };
  }

  if (buffer.length === 0) return { ok: false, error: "Arquivo vazio." };
  if (buffer.length > maxBytes) {
    return { ok: false, error: `Arquivo excede o tamanho máximo permitido (${Math.round(maxBytes / (1024 * 1024))}MB).` };
  }

  if (containsSvgOrScript(buffer)) {
    return { ok: false, error: "Conteúdo SVG/script bloqueado por segurança." };
  }

  const detected = detectMagicMime(buffer);
  if (!detected) {
    return { ok: false, error: "Tipo de arquivo não reconhecido ou formato não permitido (magic bytes inválidos)." };
  }

  if (kind === "image" && !detected.mime.startsWith("image/")) {
    return { ok: false, error: `Esperado imagem (PNG/JPG/WebP/GIF), recebido '${detected.mime}'.` };
  }
  if (kind === "image") {
    const dims = getImageDimensionsFromBuffer(buffer);
    if (dims && (dims.width > 8192 || dims.height > 8192 || dims.width <= 0 || dims.height <= 0)) {
      return { ok: false, error: `Dimensões de imagem inválidas ou acima do limite (8192x8192): ${dims.width}x${dims.height}.` };
    }
  }
  if (kind === "audio" && !detected.mime.startsWith("audio/")) {
    return { ok: false, error: `Esperado áudio (MP3/OGG/WAV), recebido '${detected.mime}'.` };
  }

  return { ok: true, buffer, ext: detected.ext, mime: detected.mime };
}

/**
 * Sanitiza nome de arquivo/chave para conter apenas [a-z0-9_-] sem path traversal.
 */
export function sanitizeSafeKey(raw, fallback = "asset") {
  const base = path.basename(String(raw || ""));
  const withoutExt = base.replace(/\.[a-z0-9]+$/i, "");
  const clean = withoutExt.toLowerCase().replace(/[^a-z0-9_-]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
  return clean || `${fallback}_${Date.now()}`;
}

/**
 * Resolve um arquivo dentro de baseDir e garante que o caminho final não escape de baseDir (anti-path-traversal).
 */
export function safeResolveInside(baseDir, filename) {
  const raw = String(filename || "");
  if (!raw || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.startsWith(".")) {
    return null;
  }
  const resolvedBase = path.resolve(baseDir);
  const safeName = path.basename(raw);
  if (!safeName || safeName !== raw) {
    return null;
  }
  const fullPath = path.resolve(resolvedBase, safeName);
  if (!fullPath.startsWith(resolvedBase + path.sep)) {
    return null;
  }
  return fullPath;
}
