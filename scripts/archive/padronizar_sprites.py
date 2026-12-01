#!/usr/bin/env python3
# -*- coding: utf-8 -*-
r"""
Script: padronizar_sprites.py
Objetivo: Analisar o padrão da imagem de referência (Ikki de Fênix.png) e processar
          os spritesheets em JPEG dos personagens em D:\witchermmo\public\,
          padronizando-os em PNG com fundo transparente e resolução idêntica à referência.
"""

import os
import sys
import time
from collections import deque
from PIL import Image
import numpy as np

# Caminhos base
BASE_DIR = r"D:\witchermmo"
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
REF_PATH = os.path.join(BASE_DIR, "Ikki de Fênix.png")
OUTPUT_DIR = os.path.join(PUBLIC_DIR, "sprites_padronizados")
REPORT_PATH = os.path.join(OUTPUT_DIR, "relatorio.txt")

# Lista de arquivos a processar
INPUT_FILES = [
    "triss.jpeg",
    "yennefer.jpeg",
    "zoltan.jpeg",
    "canoleta.jpeg",
    "ciri.jpeg",
    "dandelion.jpeg",
    "eskel.jpeg",
    "geralt.jpeg",
    "keira.jpeg",
    "lambert.jpeg"
]


def inspecionar_referencia(ref_path):
    """
    Inspeciona a imagem de referência para extrair resolução, canal alfa e grade.
    """
    print("=" * 70)
    print("1. INSPEÇÃO DA IMAGEM DE REFERÊNCIA")
    print("=" * 70)

    if not os.path.exists(ref_path):
        raise FileNotFoundError(f"Imagem de referência não encontrada: {ref_path}")

    with Image.open(ref_path) as img:
        largura, altura = img.size
        modo = img.mode
        info = img.info

        # Conversão para RGBA para análise de transparência
        rgba = img.convert("RGBA")
        arr = np.array(rgba)
        alpha = arr[:, :, 3]
        tem_alfa = (alpha < 255).any()
        valores_alfa = np.unique(alpha)

    # Identificação da grade padrão RPG Maker XP (4 colunas x 4 linhas)
    colunas = 4
    linhas = 4
    celula_largura = largura // colunas
    celula_altura = altura // linhas

    # Validação da contagem de pixels não transparentes por célula
    pixels_por_celula = []
    for r in range(linhas):
        for c in range(colunas):
            c_alpha = alpha[r * celula_altura:(r + 1) * celula_altura,
                            c * celula_largura:(c + 1) * celula_largura]
            pixels_por_celula.append(int(np.sum(c_alpha > 0)))

    print(f"Arquivo de referência : {os.path.basename(ref_path)}")
    print(f"Modo original         : {modo} (Convertido para RGBA)")
    print(f"Resolução total       : {largura}x{altura} px (Largura x Altura)")
    print(f"Canal Alfa / Transp.  : {'Sim' if tem_alfa else 'Não'} (Valores alfa únicos: {valores_alfa.tolist()})")
    print(f"Estrutura da grade    : {colunas} colunas x {linhas} linhas ({colunas * linhas} quadros/células)")
    print(f"Tamanho da célula     : {celula_largura}x{celula_altura} px")
    print(f"Proporção da célula   : {celula_largura / celula_altura:.4f}")
    print(f"Pixels médios/célula  : {np.mean(pixels_por_celula):.1f} px visíveis")
    print("-" * 70)

    return {
        "largura": largura,
        "altura": altura,
        "colunas": colunas,
        "linhas": linhas,
        "celula_largura": celula_largura,
        "celula_altura": celula_altura,
        "proporcao": largura / altura
    }


def remover_fundo_fallback(img_pil, tolerancia=25):
    """
    Fallback automático para remoção de fundo usando Pillow e NumPy via BFS flood-fill
    a partir das bordas externas da imagem. Preserva cores claras/brancas no interior do personagem.
    """
    rgb = img_pil.convert("RGB")
    arr = np.array(rgb, dtype=np.int32)
    h, w, _ = arr.shape

    # Amostra as bordas externas para estimar a cor do fundo
    bordas = np.concatenate([arr[0, :], arr[-1, :], arr[:, 0], arr[:, -1]], axis=0)
    cor_fundo = np.median(bordas, axis=0)

    # Distância Euclidiana de cor
    dist = np.sqrt(np.sum((arr - cor_fundo) ** 2, axis=2))
    e_fundo = dist <= tolerancia

    # Flood-fill BFS pelas bordas
    mascara_bg = np.zeros((h, w), dtype=bool)
    fila = deque()

    for x in range(w):
        if e_fundo[0, x]:
            mascara_bg[0, x] = True
            fila.append((0, x))
        if e_fundo[h - 1, x]:
            mascara_bg[h - 1, x] = True
            fila.append((h - 1, x))
    for y in range(h):
        if e_fundo[y, 0] and not mascara_bg[y, 0]:
            mascara_bg[y, 0] = True
            fila.append((y, 0))
        if e_fundo[y, w - 1] and not mascara_bg[y, w - 1]:
            mascara_bg[y, w - 1] = True
            fila.append((y, w - 1))

    while fila:
        y, x = fila.popleft()
        for dy, dx in [(-1, 0), (1, 0), (0, -1), (0, 1)]:
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w:
                if not mascara_bg[ny, nx] and e_fundo[ny, nx]:
                    mascara_bg[ny, nx] = True
                    fila.append((ny, nx))

    # Cria canal alfa binário limpo
    alpha = np.where(mascara_bg, 0, 255).astype(np.uint8)
    rgba = np.dstack([np.array(rgb, dtype=np.uint8), alpha])
    return Image.fromarray(rgba, "RGBA")


def remover_fundo_com_rembg(img_pil):
    """
    Tenta remover o fundo usando a biblioteca rembg (IA).
    Retorna a imagem PIL em RGBA.
    """
    import rembg
    return rembg.remove(img_pil)


def processar_spritesheet(caminho_entrada, ref_specs, pasta_saida):
    """
    Processa um spritesheet .jpeg:
    1. Remove o fundo (rembg ou fallback).
    2. Limpa o canal alfa (binariza limpo para evitar halos).
    3. Recorta cada uma das 16 células (4x4).
    4. Redimensiona cada célula para 32x48 usando NEAREST-NEIGHBOR.
    5. Monta a imagem final 128x192 padronizada.
    6. Salva em pasta_saida/<nome>.png.
    """
    nome_base = os.path.basename(caminho_entrada)
    nome_personagem, _ = os.path.splitext(nome_base)
    caminho_saida = os.path.join(pasta_saida, f"{nome_personagem}.png")

    img_orig = Image.open(caminho_entrada)
    orig_w, orig_h = img_orig.size
    orig_prop = orig_w / orig_h

    final_w = ref_specs["largura"]
    final_h = ref_specs["altura"]
    dest_cw = ref_specs["celula_largura"]
    dest_ch = ref_specs["celula_altura"]
    num_cols = ref_specs["colunas"]
    num_rows = ref_specs["linhas"]

    # AUDITORIA & PROTEÇÃO DE PIXELS:
    # Se a imagem já for PNG com as dimensões exatas da referência (128x192),
    # aplica PASS-THROUGH BIT-A-BIT sem rembg, sem redimensionamento e sem thresholds destrutivos!
    if orig_w == final_w and orig_h == final_h and caminho_entrada.lower().endswith(".png"):
        img_orig.convert("RGBA").save(caminho_saida, format="PNG")
        print(f"[Pass-Through Puro] {nome_base}: Preservados 100% dos pixels e canais alfa originais.")
        return {
            "arquivo": nome_base,
            "personagem": nome_personagem,
            "resolucao_orig": f"{orig_w}x{orig_h}",
            "resolucao_final": f"{final_w}x{final_h}",
            "celula_final": f"{dest_cw}x{dest_ch}",
            "quadros": 16,
            "status_grade": "Compatível 100% (Pass-Through Imutável)",
            "metodo": "Pass-Through Preservativo",
            "aviso": "Preservação integral sem remoção de pixels"
        }

    # Remoção de fundo para imagens brutas (JPEG / sem transparência)
    metodo_usado = "rembg (IA)"
    aviso = "Nenhum"
    img_rgba = None

    try:
        img_rgba = remover_fundo_com_rembg(img_orig)
    except Exception as e:
        metodo_usado = f"Pillow/NumPy Fallback (Erro no rembg: {str(e)[:40]})"
        aviso = f"rembg falhou, fallback executado com sucesso: {e}"
        img_rgba = remover_fundo_fallback(img_orig)

    # Limpeza de bordas sem destruir pixels internos da pixel art
    arr_rgba = np.array(img_rgba)
    # Threshold suave apenas para ruídos de fundo externos (alfa < 25), preservando pixels do personagem
    arr_rgba[:, :, 3] = np.where(arr_rgba[:, :, 3] > 25, arr_rgba[:, :, 3], 0).astype(np.uint8)
    img_rgba_limpa = Image.fromarray(arr_rgba, "RGBA")

    # Cria tela de destino transparente
    tela_final = Image.new("RGBA", (final_w, final_h), (0, 0, 0, 0))

    # Dimensões de célula na imagem de entrada
    orig_cw = orig_w / float(num_cols)
    orig_ch = orig_h / float(num_rows)

    quadros_processados = 0
    for r in range(num_rows):
        for c in range(num_cols):
            x1 = int(round(c * orig_cw))
            x2 = int(round((c + 1) * orig_cw))
            y1 = int(round(r * orig_ch))
            y2 = int(round((r + 1) * orig_ch))

            # Recorte da célula
            recorte = img_rgba_limpa.crop((x1, y1, x2, y2))

            # Redimensiona para o tamanho exato da célula de referência usando NEAREST
            # para preservar estética retrô / pixel art perfeitamente nítida
            recorte_padrao = recorte.resize((dest_cw, dest_ch), Image.Resampling.NEAREST)

            # Posiciona na folha final padronizada sem segundo threshold destrutivo
            tela_final.paste(recorte_padrao, (c * dest_cw, r * dest_ch))
            quadros_processados += 1

    # Salva a imagem processada sem alterar o original
    tela_final.save(caminho_saida, format="PNG")

    # Verifica compatibilidade de proporção
    diff_prop = abs(orig_prop - ref_specs["proporcao"])
    if diff_prop < 0.01:
        status_grade = "Compatível 100% (Grade 4x4, proporção 2:3 padrão)"
    else:
        status_grade = f"Variação leve de proporção ({diff_prop:.4f}) - Encaixado na grade 4x4"

    return {
        "arquivo": nome_base,
        "personagem": nome_personagem,
        "resolucao_orig": f"{orig_w}x{orig_h}",
        "resolucao_final": f"{final_w}x{final_h}",
        "celula_final": f"{dest_cw}x{dest_ch}",
        "quadros": quadros_processados,
        "status_grade": status_grade,
        "metodo": metodo_usado,
        "aviso": aviso,
        "caminho_saida": caminho_saida
    }


def main():
    tempo_inicio = time.time()
    print("=" * 70)
    print("INICIANDO PROCESSAMENTO E PADRONIZAÇÃO DE SPRITES")
    print("=" * 70)

    # 1. Inspecionar referência
    ref_specs = inspecionar_referencia(REF_PATH)

    # 2. Criar diretório de saída
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    # 3. Processar cada imagem da lista
    print("2. PROCESSANDO ARQUIVOS DE ENTRADA")
    print("-" * 70)

    relatorio_itens = []
    for idx, fname in enumerate(INPUT_FILES, start=1):
        caminho_in = os.path.join(PUBLIC_DIR, fname)
        if not os.path.exists(caminho_in):
            print(f"[{idx}/{len(INPUT_FILES)}] ERRO: Arquivo não encontrado: {fname}")
            relatorio_itens.append({
                "arquivo": fname,
                "personagem": os.path.splitext(fname)[0],
                "resolucao_orig": "N/D",
                "resolucao_final": "N/D",
                "celula_final": "N/D",
                "quadros": 0,
                "status_grade": "Arquivo ausente",
                "metodo": "Nenhum",
                "aviso": "Arquivo não encontrado no diretório public",
                "caminho_saida": "Nenhum"
            })
            continue

        print(f"[{idx}/{len(INPUT_FILES)}] Processando {fname}...")
        t0 = time.time()
        info = processar_spritesheet(caminho_in, ref_specs, OUTPUT_DIR)
        dt = time.time() - t0
        print(f"   -> Salvo em: {os.path.basename(info['caminho_saida'])} ({info['resolucao_final']} px) em {dt:.2f}s [{info['metodo']}]")
        relatorio_itens.append(info)

    tempo_total = time.time() - tempo_inicio

    # 4. Gerar relatório textual detalhado
    conteudo_relatorio = []
    conteudo_relatorio.append("=" * 80)
    conteudo_relatorio.append("RELATÓRIO DE PADRONIZAÇÃO DE SPRITESHEETS - WITCHER MMO")
    conteudo_relatorio.append("=" * 80)
    conteudo_relatorio.append(f"Data e Hora           : {time.strftime('%Y-%m-%d %H:%M:%S')}")
    conteudo_relatorio.append(f"Imagem de Referência  : {REF_PATH}")
    conteudo_relatorio.append(f"Resolução Padrão      : {ref_specs['largura']}x{ref_specs['altura']} px")
    conteudo_relatorio.append(f"Estrutura de Grade    : {ref_specs['colunas']} colunas x {ref_specs['linhas']} linhas")
    conteudo_relatorio.append(f"Dimensão por Célula   : {ref_specs['celula_largura']}x{ref_specs['celula_altura']} px")
    conteudo_relatorio.append(f"Diretório de Destino  : {OUTPUT_DIR}")
    conteudo_relatorio.append(f"Tempo Total Execução  : {tempo_total:.2f}s")
    conteudo_relatorio.append("-" * 80)
    conteudo_relatorio.append(f"{'#':<3} {'Personagem':<12} {'Orig (px)':<12} {'Final (px)':<12} {'Célula':<8} {'Grade/Layout':<22} {'Método Remoção':<15}")
    conteudo_relatorio.append("-" * 80)

    for i, it in enumerate(relatorio_itens, start=1):
        conteudo_relatorio.append(
            f"{i:<3} {it['personagem']:<12} {it['resolucao_orig']:<12} {it['resolucao_final']:<12} "
            f"{it['celula_final']:<8} {'4x4 (16 frames)':<22} {it['metodo'][:14]:<15}"
        )

    conteudo_relatorio.append("=" * 80)
    conteudo_relatorio.append("DETALHES INDIVIDUAIS:")
    conteudo_relatorio.append("-" * 80)

    for i, it in enumerate(relatorio_itens, start=1):
        conteudo_relatorio.append(f"[{i}] {it['arquivo']} -> {it['personagem']}.png")
        conteudo_relatorio.append(f"    - Resolução Original  : {it['resolucao_orig']}")
        conteudo_relatorio.append(f"    - Resolução Final     : {it['resolucao_final']} (RGBA com transparência limpa)")
        conteudo_relatorio.append(f"    - Tamanho por Célula  : {it['celula_final']} ({it['quadros']} quadros)")
        conteudo_relatorio.append(f"    - Status da Grade     : {it['status_grade']}")
        conteudo_relatorio.append(f"    - Método de Fundo     : {it['metodo']}")
        conteudo_relatorio.append(f"    - Avisos/Observações  : {it['aviso']}")
        conteudo_relatorio.append("")

    texto_final = "\n".join(conteudo_relatorio)

    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        f.write(texto_final)

    print("\n" + "=" * 70)
    print("RELATÓRIO FINAL GERADO COM SUCESSO!")
    print(f"Salvo em: {REPORT_PATH}")
    print("=" * 70)
    print(texto_final)


if __name__ == "__main__":
    main()
