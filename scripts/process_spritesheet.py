#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Processador Universal e Reutilizável de Spritesheets (Chroma Key + Despill + Alinhamento Anti-Jitter)
MMO The Witcher - Script Oficial

Recursos:
1. Entrada flexível (.jfif, .jpg, .jpeg, .png, .webp).
2. Remoção inteligente de fundo verde sólido (Chroma Key no espaço HSV + Diferença de Croma RGB).
3. Despill de borda avançado (elimina 100% de halos e rebarbas verdes em artefatos JPEG/JFIF, preservando contornos escuros e tons neutros).
4. Fatiamento em grade N x M (padrão 4x4) com detecção automática do bounding box de cada quadro.
5. Alinhamento anti-jitter: centralização horizontal exata e fixação dos pés na mesma linha de base inferior (bottom-aligned).
6. Redimensionamento limpo (LANCZOS de alta precisão) para o padrão de frame do jogo (48x48 px, 64x64 px, etc.).
7. Sincronização automática com as pastas do jogo e sprites_manifest.json.
"""

import os
import sys
import argparse
import json
import numpy as np
from PIL import Image

def remove_green_screen(img_rgb, key_low=10.0, key_high=30.0, hue_center=85.0, hue_tol=30.0, apply_despill=True):
    """
    Remove o fundo verde usando Chroma Key combinando HSV e diferença espectral RGB,
    aplicando despill nas bordas para eliminar halos causados por compressão JFIF/JPEG.
    """
    arr = np.array(img_rgb, dtype=np.float32)
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    # Diferença espectral: no verde puro ou de fundo, G é muito superior a R e B
    max_rb = np.maximum(r, b)
    diff = g - max_rb
    total = r + g + b + 1e-5
    g_ratio = g / total

    # HSV: Matiz verde (no PIL HSV, H vai de 0 a 255; 120° = 85.0)
    hsv = np.array(img_rgb.convert('HSV'), dtype=np.float32)
    h = hsv[:, :, 0]
    s = hsv[:, :, 1]
    
    h_dist = np.abs(h - hue_center)
    h_dist = np.minimum(h_dist, 255.0 - h_dist)
    is_green_hue = (h_dist < hue_tol) & (s > 40.0)

    # Identificação do personagem vs fundo
    # Fundo: matiz verde e diff alto OU razão verde dominante
    is_char = (diff <= key_low) | (~is_green_hue & (diff < key_high))
    is_bg = (diff >= key_high) & (is_green_hue | (g_ratio > 0.45))
    is_trans = ~is_char & ~is_bg

    alpha = np.zeros_like(r)
    alpha[is_char] = 255.0

    if np.any(is_trans):
        t = np.clip((diff[is_trans] - key_low) / (key_high - key_low), 0.0, 1.0)
        # Suavização Smoothstep para bordas limpas sem degraus
        alpha[is_trans] = (1.0 - t * t * (3.0 - 2.0 * t)) * 255.0

    # Despill: onde quer que G supere max(R, B), suprimir o excesso de verde
    # Isso transforma reflexos verdes em cinzas/tons escuros naturais da armadura e contorno
    if apply_despill:
        g_clean = np.where(g > max_rb, max_rb, g)
    else:
        g_clean = g

    rgba = np.stack([r, g_clean, b, alpha], axis=2).astype(np.uint8)
    return Image.fromarray(rgba, mode='RGBA')

def process_spritesheet(
    input_path,
    output_path=None,
    cols=4,
    rows=4,
    frame_w=48,
    frame_h=48,
    target_char_h=None,
    bottom_margin=2,
    sync_all=False,
    preview_gif=False,
    single_npc=False,
    category="hero",
    scale_override=None
):
    """
    Processa a folha de sprite: chroma key, despill, fatiamento, alinhamento e redimensionamento.
    Suporta modo 4x4 padrão, modo HD e modo 1x1 (--single para NPCs estáticos).
    """
    if not os.path.exists(input_path):
        raise FileNotFoundError(f"Arquivo de entrada não encontrado: {input_path}")

    print(f"[1/5] Carregando imagem de entrada: {input_path}")
    src_img = Image.open(input_path).convert('RGB')
    src_w, src_h = src_img.size
    print(f"      Dimensões da entrada: {src_w} x {src_h} px | Grade: {cols} colunas x {rows} linhas")

    print("[2/5] Aplicando Chroma Key e Despill Inteligente (HSV + RGB Diff)...")
    keyed_full = remove_green_screen(src_img)

    if single_npc or (cols == 1 and rows == 1):
        print("[3/5] Modo Single/NPC estático: detectando bounding box do personagem...")
        a_full = np.array(keyed_full)[:, :, 3]

        # Se a imagem for uma spritesheet multi-frame (ex: grade 4x4 ou personagens espalhados fora do primeiro quadrante),
        # isola o primeiro quadrante/célula frontal neutra (col 0, row 0).
        cell_w = src_w // 4 if src_w >= 512 else src_w
        cell_h = src_h // 4 if src_h >= 512 else src_h

        has_content_outside_first_cell = False
        if src_w >= 512 and src_h >= 512:
            outside_w = np.any(a_full[:, int(cell_w * 1.15):] > 25)
            outside_h = np.any(a_full[int(cell_h * 1.15):, :] > 25)
            if outside_w or outside_h:
                has_content_outside_first_cell = True

        if has_content_outside_first_cell:
            print(f"      Detectada spritesheet com múltiplos quadros. Recortando célula frontal neutra [0:{cell_w}, 0:{cell_h}]...")
            cell_source = keyed_full.crop((0, 0, cell_w, cell_h))
            a_active = np.array(cell_source)[:, :, 3]
            offset_x = 0
            offset_y = 0
        else:
            cell_source = keyed_full
            a_active = a_full
            offset_x = 0
            offset_y = 0

        r_indices = np.where(np.any(a_active > 25, axis=1))[0]
        c_indices = np.where(np.any(a_active > 25, axis=0))[0]

        if not len(r_indices) or not len(c_indices):
            print("      [Aviso] Nenhum pixel opaco detectado. Usando centro padrão.")
            rmin, rmax = 0, cell_source.height - 1
            cmin, cmax = 0, cell_source.width - 1
        else:
            rmin, rmax = r_indices[0], r_indices[-1]
            cmin, cmax = c_indices[0], c_indices[-1]

        ch_h = rmax - rmin + 1
        ch_w = cmax - cmin + 1
        print(f"      Bounding box detectado: x=[{cmin}, {cmax}] y=[{rmin}, {rmax}] | Tamanho: {ch_w}x{ch_h} px")

        if target_char_h is None:
            target_char_h = max(1, frame_h - bottom_margin - 8)

        scale = float(target_char_h) / float(ch_h)
        print(f"      Escala uniforme calculada: {scale:.4f} (Altura alvo: {target_char_h} px no frame {frame_w}x{frame_h})")

        print("[4/5] Montando quadro único estático (1x1)...")
        char_crop = cell_source.crop((cmin, rmin, cmax + 1, rmax + 1))
        new_w = max(1, int(round(char_crop.width * scale)))
        new_h = max(1, int(round(char_crop.height * scale)))
        resized_char = char_crop.resize((new_w, new_h), Image.Resampling.LANCZOS)

        # Pós-despill
        res_arr = np.array(resized_char)
        r_c, g_c, b_c = res_arr[:, :, 0], res_arr[:, :, 1], res_arr[:, :, 2]
        max_c = np.maximum(r_c, b_c)
        res_arr[:, :, 1] = np.minimum(g_c, max_c)
        resized_char = Image.fromarray(res_arr, mode='RGBA')

        final_sheet = Image.new('RGBA', (frame_w, frame_h), (0, 0, 0, 0))
        paste_x = (frame_w - new_w) // 2
        paste_y = frame_h - bottom_margin - new_h
        final_sheet.paste(resized_char, (paste_x, paste_y), resized_char)

        final_sheet_w, final_sheet_h = frame_w, frame_h
        cols, rows = 1, 1
    else:
        print("[3/5] Analisando bounding boxes e calculando alinhamento dos quadros...")
        bboxes = {}
        max_char_h = 0
        max_char_w = 0

        for r_idx in range(rows):
            for c_idx in range(cols):
                x0 = int(round(c_idx * src_w / cols))
                y0 = int(round(r_idx * src_h / rows))
                x1 = int(round((c_idx + 1) * src_w / cols))
                y1 = int(round((r_idx + 1) * src_h / rows))
                box = (x0, y0, x1, y1)
                cell_img = keyed_full.crop(box)
                a_cell = np.array(cell_img)[:, :, 3]
                
                # Detecção de pixels com opacidade relevante
                r_indices = np.where(np.any(a_cell > 25, axis=1))[0]
                c_indices = np.where(np.any(a_cell > 25, axis=0))[0]

                if len(r_indices) and len(c_indices):
                    rmin, rmax = r_indices[0], r_indices[-1]
                    cmin, cmax = c_indices[0], c_indices[-1]
                    bboxes[(r_idx, c_idx)] = (rmin, rmax, cmin, cmax)
                    ch_h = rmax - rmin + 1
                    ch_w = cmax - cmin + 1
                    max_char_h = max(max_char_h, ch_h)
                    max_char_w = max(max_char_w, ch_w)
                else:
                    bboxes[(r_idx, c_idx)] = (0, cell_img.height - 1, 0, cell_img.width - 1)

        print(f"      Tamanho máximo detectado do personagem na folha original: {max_char_w} x {max_char_h} px")

        # Define a altura alvo do personagem no frame final
        if target_char_h is None:
            # Padrão: deixa margem inferior (bottom_margin) e 1-2px no topo
            target_char_h = max(1, frame_h - bottom_margin - 2)

        scale = float(target_char_h) / float(max_char_h)
        print(f"      Escala uniforme calculada: {scale:.4f} (Altura alvo: {target_char_h} px no frame {frame_w}x{frame_h})")

        print("[4/5] Montando e alinhando a spritesheet final...")
        final_sheet_w = cols * frame_w
        final_sheet_h = rows * frame_h
        final_sheet = Image.new('RGBA', (final_sheet_w, final_sheet_h), (0, 0, 0, 0))

        for r_idx in range(rows):
            for c_idx in range(cols):
                rmin, rmax, cmin, cmax = bboxes[(r_idx, c_idx)]
                x0 = int(round(c_idx * src_w / cols))
                y0 = int(round(r_idx * src_h / rows))
                x1 = int(round((c_idx + 1) * src_w / cols))
                y1 = int(round((r_idx + 1) * src_h / rows))
                box = (x0, y0, x1, y1)
                cell_img = keyed_full.crop(box)

                # Recorta somente o conteúdo do personagem
                char_crop = cell_img.crop((cmin, rmin, cmax + 1, rmax + 1))

                new_w = max(1, int(round(char_crop.width * scale)))
                new_h = max(1, int(round(char_crop.height * scale)))
                resized_char = char_crop.resize((new_w, new_h), Image.Resampling.LANCZOS)

                # Pós-processamento de despill após resize (garante 0 resíduo de interpolação)
                res_arr = np.array(resized_char)
                r_c, g_c, b_c = res_arr[:, :, 0], res_arr[:, :, 1], res_arr[:, :, 2]
                max_c = np.maximum(r_c, b_c)
                res_arr[:, :, 1] = np.minimum(g_c, max_c)
                resized_char = Image.fromarray(res_arr, mode='RGBA')

                # Célula alvo
                target_cell = Image.new('RGBA', (frame_w, frame_h), (0, 0, 0, 0))

                # Centralização horizontal rigorosa
                paste_x = (frame_w - new_w) // 2

                # Alinhamento inferior (pés na mesma linha de base / bottom-aligned)
                paste_y = frame_h - bottom_margin - new_h

                target_cell.paste(resized_char, (paste_x, paste_y), resized_char)

                # Cola na folha final na posição correta da grade
                final_sheet.paste(target_cell, (c_idx * frame_w, r_idx * frame_h))

    # Garante dimensões potência de 2 (POT) para compatibilidade perfeita com mipmaps WebGL LINEAR_MIPMAP_LINEAR
    def is_pot(n):
        return (n != 0) and (n & (n - 1) == 0)

    def next_pot(n):
        return 1 if n == 0 else 2**(n - 1).bit_length()

    if frame_w >= 128 or not is_pot(final_sheet.width) or not is_pot(final_sheet.height):
        pot_w = next_pot(final_sheet.width)
        pot_h = next_pot(final_sheet.height)
        if pot_w != final_sheet.width or pot_h != final_sheet.height:
            pot_sheet = Image.new('RGBA', (pot_w, pot_h), (0, 0, 0, 0))
            pot_sheet.paste(final_sheet, (0, 0))
            final_sheet = pot_sheet
            final_sheet_w, final_sheet_h = pot_w, pot_h
            print(f"      Dimensões ajustadas para potência de 2 WebGL: {pot_w}x{pot_h} px")

    # Definir caminho padrão de saída se não fornecido
    if output_path is None:
        base, _ = os.path.splitext(input_path)
        output_path = f"{base}.png"

    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    final_sheet.save(output_path, "PNG")
    print(f"[5/5] Spritesheet final salva com sucesso em: {output_path}")
    print(f"      Dimensões finais: {final_sheet_w} x {final_sheet_h} px ({cols}x{rows} quadros de {frame_w}x{frame_h} px)")

    # Sincronização automática para assets do jogo (caso solicitado)
    if sync_all:
        base_name = os.path.splitext(os.path.basename(output_path))[0]
        # Remove sufixos como hero_ caso existam para padronizar
        clean_name = base_name.replace("hero_", "")

        sync_paths = [
            f"public/assets/sprites/{clean_name}.png",
            f"public/sprites_padronizados/{clean_name}.png"
        ]
        if category == "hero":
            sync_paths.extend([
                f"public/assets/sprites/hero_{clean_name}.png",
                f"public/sprites_padronizados/hero_{clean_name}.png"
            ])

        print("      Sincronizando com as rotas padrão do jogo:")
        for sp in sync_paths:
            full_sp = os.path.abspath(sp)
            if full_sp != os.path.abspath(output_path):
                os.makedirs(os.path.dirname(full_sp), exist_ok=True)
                final_sheet.save(full_sp, "PNG")
                print(f"      -> {sp}")

        # Atualiza sprites_manifest.json
        manifest_path = "public/sprites_padronizados/sprites_manifest.json"
        if os.path.exists(manifest_path):
            try:
                with open(manifest_path, "r", encoding="utf-8") as f:
                    manifest_data = json.load(f)

                # Escala padrão: se especificada diretamente, usa override; senão calcula:
                if scale_override is not None:
                    final_scale = scale_override
                elif category == "boss":
                    final_scale = 0.48
                elif category == "monster":
                    final_scale = 0.34
                elif category == "npc":
                    final_scale = 0.24
                elif frame_w >= 200:
                    final_scale = 0.28
                elif frame_w >= 100:
                    final_scale = 0.48
                else:
                    final_scale = 1.0

                out_cols = 1 if single_npc else cols
                out_rows = 1 if single_npc else rows
                out_pattern = "1x1" if single_npc else f"{cols}x{rows}"

                entry = {
                    "key": clean_name,
                    "url": f"/sprites_padronizados/{clean_name}.png",
                    "cols": out_cols,
                    "rows": out_rows,
                    "frameWidth": frame_w,
                    "frameHeight": frame_h,
                    "pattern": out_pattern,
                    "scale": round(final_scale, 2),
                    "filter": "linear" if frame_w >= 128 else "nearest",
                    "category": category
                }
                manifest_data[clean_name] = entry
                
                if category == "hero":
                    hero_entry = dict(entry)
                    hero_entry["key"] = f"hero_{clean_name}"
                    hero_entry["url"] = f"/sprites_padronizados/hero_{clean_name}.png"
                    manifest_data[f"hero_{clean_name}"] = hero_entry

                with open(manifest_path, "w", encoding="utf-8") as f:
                    json.dump(manifest_data, f, indent=2, ensure_ascii=False)
                print(f"      Manifesto atualizado em: {manifest_path} (categoria: {category}, escala: {final_scale})")
            except Exception as e:
                print(f"      [Aviso] Não foi possível atualizar o manifesto: {e}")

    # Gerar prévia animada em GIF caso solicitado (apenas para grades >= 2x2)
    if preview_gif and cols > 1 and rows > 1:
        gif_dir = os.path.dirname(os.path.abspath(output_path))
        dirs = ["down", "left", "right", "up"]
        for r_idx in range(min(rows, 4)):
            frames = []
            for c_idx in range(cols):
                f = final_sheet.crop((c_idx * frame_w, r_idx * frame_h, (c_idx + 1) * frame_w, (r_idx + 1) * frame_h))
                # Amplia 3x para visualização confortável
                f_zoom = f.resize((frame_w * 3, frame_h * 3), Image.Resampling.NEAREST)
                frames.append(f_zoom)
            d_name = dirs[r_idx] if r_idx < len(dirs) else f"row_{r_idx}"
            gif_path = os.path.join(gif_dir, f"preview_{os.path.splitext(os.path.basename(output_path))[0]}_{d_name}.gif")
            frames[0].save(
                gif_path,
                save_all=True,
                append_images=frames[1:],
                duration=140,
                loop=0,
                disposal=2
            )
            print(f"      Prévia animada gerada: {gif_path}")

    return final_sheet

def main():
    parser = argparse.ArgumentParser(
        description="Processador Universal de Spritesheets (Chroma Key + Despill + Alinhamento Anti-Jitter) para The Witcher MMO."
    )
    parser.add_argument(
        "positional_input",
        nargs="?",
        default=None,
        help="Caminho para o arquivo de imagem de entrada (posicional opcional)."
    )
    parser.add_argument(
        "--input", "-i",
        dest="flag_input",
        default=None,
        help="Caminho para o arquivo de imagem de entrada (.jfif, .jpg, .jpeg, .png, .webp)."
    )
    parser.add_argument(
        "--output", "-o",
        default=None,
        help="Caminho do arquivo PNG transparente de saída (padrão: mesmo nome com .png)."
    )
    parser.add_argument(
        "--cols",
        type=int,
        default=4,
        help="Número de colunas na grade (padrão: 4)."
    )
    parser.add_argument(
        "--rows",
        type=int,
        default=4,
        help="Número de linhas na grade (padrão: 4)."
    )
    parser.add_argument(
        "--hd",
        action="store_true",
        help="Modo Alta Definição (HD 256x256 por quadro, spritesheet 1024x1024 com filtro linear)."
    )
    parser.add_argument(
        "--single",
        action="store_true",
        help="Modo NPC Estático 1x1 (frame 256x256 único, detecta bounding box, alinha pés na base e registra no manifesto como NPC)."
    )
    parser.add_argument(
        "--boss",
        action="store_true",
        help="Marca o sprite como Boss no manifesto (categoria 'boss', escala padrão 0.42)."
    )
    parser.add_argument(
        "--category",
        type=str,
        default=None,
        choices=["hero", "npc", "monster", "boss"],
        help="Categoria do sprite para o manifesto ('hero', 'npc', 'monster', 'boss')."
    )
    parser.add_argument(
        "--scale",
        type=float,
        default=None,
        help="Sobrescreve a escala do sprite no manifesto."
    )
    parser.add_argument(
        "--frame-size", "-s",
        type=int,
        default=None,
        help="Tamanho quadrado do frame final em pixels (ex.: 256 ou 48). Sobrescreve width e height."
    )
    parser.add_argument(
        "--frame-width", "-w",
        type=int,
        default=48,
        help="Largura do frame final em pixels (padrão: 48)."
    )
    parser.add_argument(
        "--frame-height", "-H",
        type=int,
        default=48,
        help="Altura do frame final em pixels (padrão: 48)."
    )
    parser.add_argument(
        "--char-height",
        type=int,
        default=None,
        help="Altura máxima do personagem dentro do frame (padrão: frame_h - bottom_margin - 2)."
    )
    parser.add_argument(
        "--bottom-margin",
        type=int,
        default=2,
        help="Distância em pixels dos pés até a borda inferior do frame (padrão: 2)."
    )
    parser.add_argument(
        "--sync-all",
        action="store_true",
        help="Copia automaticamente para assets/sprites, sprites_padronizados e atualiza sprites_manifest.json."
    )
    parser.add_argument(
        "--preview-gif",
        action="store_true",
        help="Gera prévias animadas .gif para cada direção."
    )

    args = parser.parse_args()

    input_file = args.positional_input or args.flag_input
    if not input_file:
        parser.error("É necessário informar o arquivo de entrada via argumento posicional ou --input.")

    cols = args.cols
    rows = args.rows

    # Determinar categoria
    if args.category:
        category = args.category
    elif args.boss:
        category = "boss"
    elif args.single:
        category = "npc"
    else:
        category = "hero"

    if args.single:
        cols = 1
        rows = 1
        fw = 256
        fh = 256
        if args.char_height is None:
            args.char_height = 205
        if args.bottom_margin == 2:
            args.bottom_margin = 8
    elif args.hd or args.boss:
        fw = 256
        fh = 256
        if args.char_height is None:
            args.char_height = 205
        if args.bottom_margin == 2:
            args.bottom_margin = 8
    else:
        fw = args.frame_size if args.frame_size else args.frame_width
        fh = args.frame_size if args.frame_size else args.frame_height

    try:
        process_spritesheet(
            input_path=input_file,
            output_path=args.output,
            cols=cols,
            rows=rows,
            frame_w=fw,
            frame_h=fh,
            target_char_h=args.char_height,
            bottom_margin=args.bottom_margin,
            sync_all=args.sync_all,
            preview_gif=args.preview_gif,
            single_npc=args.single,
            category=category,
            scale_override=args.scale
        )
        print("\nProcessamento concluído com sucesso!")
    except Exception as e:
        print(f"\n[ERRO] Falha no processamento: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    main()
