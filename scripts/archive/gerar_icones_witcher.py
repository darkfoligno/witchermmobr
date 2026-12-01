#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script: gerar_icones_witcher.py
Objetivo: Gerar e salvar na pasta public/assets/icons/ ícones procedurais em pixel art 32x32
          com fundo transparente e borda brilhante para os 5 Sinais de Bruxo
          (Igni, Quen, Aard, Yrden, Axii) e ícones básicos de combate (Espada, Machado,
          Besta, Cura e Alaúde), sem requerer nenhum download externo.
"""

import os
from PIL import Image, ImageDraw

OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "assets", "icons")
os.makedirs(OUTPUT_DIR, exist_ok=True)

def create_base(size=32):
    return Image.new("RGBA", (size, size), (0, 0, 0, 0))

def draw_igni():
    """Sinal Igni: Runa triangular de fogo - Vermelho/Laranja com núcleo incandescente."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    # Glow exterior
    for dx, dy in [(-1,0), (1,0), (0,-1), (0,1)]:
        d.polygon([(16+dx, 4+dy), (6+dx, 26+dy), (26+dx, 26+dy)], outline=(255, 69, 0, 140))
    # Borda brilhante e preenchimento de fogo
    d.polygon([(16, 4), (6, 26), (26, 26)], outline=(255, 140, 0, 255), fill=(180, 20, 0, 230))
    # Runa geométrica interna
    d.polygon([(16, 8), (10, 23), (22, 23)], outline=(255, 220, 50, 255), fill=(255, 80, 0, 240))
    # Núcleo branco incandescente
    d.line([(16, 11), (13, 20), (19, 20), (16, 11)], fill=(255, 255, 200, 255), width=1)
    d.line([(16, 7), (16, 21)], fill=(255, 255, 255, 255), width=1)
    return im

def draw_quen():
    """Sinal Quen: Runa losangular de escudo - Amarelo/Dourado com relâmpago de proteção."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    # Glow
    for dx, dy in [(-1,0), (1,0), (0,-1), (0,1)]:
        d.polygon([(16+dx, 4+dy), (27+dx, 16+dy), (16+dx, 28+dy), (5+dx, 16+dy)], outline=(255, 215, 0, 140))
    # Losango de força
    d.polygon([(16, 4), (27, 16), (16, 28), (5, 16)], outline=(255, 215, 0, 255), fill=(160, 110, 0, 230))
    d.polygon([(16, 8), (23, 16), (16, 24), (9, 16)], outline=(255, 245, 120, 255), fill=(255, 190, 0, 255))
    # Runa central em Z
    d.line([(14, 10), (19, 13), (13, 18), (18, 22)], fill=(255, 255, 255, 255), width=2)
    return im

def draw_aard():
    """Sinal Aard: Runa em V invertido / cone cinético - Azul Claro / Ciano choque."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    # Glow
    for dx, dy in [(-1,0), (1,0), (0,-1), (0,1)]:
        d.polygon([(16+dx, 27+dy), (5+dx, 7+dy), (27+dx, 7+dy)], outline=(0, 229, 255, 140))
    # Triângulo invertido
    d.polygon([(16, 27), (5, 7), (27, 7)], outline=(0, 210, 255, 255), fill=(0, 70, 140, 230))
    d.polygon([(16, 23), (9, 10), (23, 10)], outline=(128, 235, 255, 255), fill=(0, 150, 240, 255))
    # Onda de ar frontal
    d.line([(16, 20), (12, 12)], fill=(255, 255, 255, 255), width=2)
    d.line([(16, 20), (20, 12)], fill=(255, 255, 255, 255), width=2)
    return im

def draw_yrden():
    """Sinal Yrden: Círculo místico e ampulheta mágica - Roxo / Púrpura arcano."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    # Glow
    for dx, dy in [(-1,0), (1,0), (0,-1), (0,1)]:
        d.ellipse([(5+dx, 5+dy), (27+dx, 27+dy)], outline=(186, 104, 200, 140))
    d.ellipse([(5, 5), (27, 27)], outline=(213, 0, 249, 255), fill=(50, 10, 70, 230))
    # Ampulheta mágica
    d.polygon([(9, 9), (23, 9), (16, 16)], outline=(234, 128, 252, 255), fill=(156, 39, 176, 255))
    d.polygon([(9, 23), (23, 23), (16, 16)], outline=(234, 128, 252, 255), fill=(156, 39, 176, 255))
    d.point((16, 16), fill=(255, 255, 255, 255))
    return im

def draw_axii():
    """Sinal Axii: Tridente e espiral de hipnose - Verde Esmeralda."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    for dx, dy in [(-1,0), (1,0), (0,-1), (0,1)]:
        d.polygon([(16+dx, 5+dy), (26+dx, 24+dy), (6+dx, 24+dy)], outline=(0, 230, 118, 140))
    d.polygon([(16, 5), (26, 24), (6, 24)], outline=(0, 230, 118, 255), fill=(10, 60, 30, 230))
    d.line([(16, 8), (16, 22)], fill=(185, 246, 202, 255), width=2)
    d.arc([(10, 10), (22, 22)], 180, 0, fill=(0, 255, 140, 255), width=2)
    return im

def draw_sword():
    """Espada Medieval de Prata: Lâmina cintilante, guarda de cruz e pomo dourado."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    d.line([(26, 5), (13, 18)], fill=(220, 230, 242, 255), width=3)
    d.line([(25, 4), (12, 17)], fill=(255, 255, 255, 255), width=1)
    d.polygon([(28, 3), (25, 3), (28, 6)], fill=(255, 255, 255, 255))
    d.line([(9, 15), (17, 23)], fill=(212, 175, 55, 255), width=3)
    d.line([(11, 20), (7, 24)], fill=(90, 60, 30, 255), width=2)
    d.ellipse([(5, 23), (8, 26)], fill=(212, 175, 55, 255))
    return im

def draw_axe():
    """Machado de Guerra: Cabo de carvalho e lâmina dupla afiada."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    d.line([(6, 26), (24, 8)], fill=(120, 80, 40, 255), width=3)
    d.polygon([(20, 6), (28, 8), (26, 17), (18, 14)], fill=(180, 190, 205, 255), outline=(240, 245, 255, 255))
    d.line([(28, 8), (26, 17)], fill=(255, 255, 255, 255), width=2)
    d.rectangle([(16, 11), (20, 15)], fill=(90, 95, 105, 255))
    return im

def draw_crossbow():
    """Besta de Caça: Arco retesado com virote de ponta afiada."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    d.arc([(6, 5), (26, 17)], 180, 360, fill=(160, 170, 185, 255), width=3)
    d.line([(7, 11), (16, 18), (25, 11)], fill=(255, 255, 255, 200), width=1)
    d.line([(16, 10), (16, 27)], fill=(139, 90, 43, 255), width=4)
    d.line([(16, 7), (16, 17)], fill=(255, 215, 0, 255), width=2)
    d.point((16, 6), fill=(255, 255, 255, 255))
    return im

def draw_heal():
    """Poção Alquímica de Cura: Frasco bojudo de vidro com líquido carmesim cintilante."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    d.rectangle([(14, 6), (18, 10)], fill=(200, 210, 220, 200), outline=(240, 245, 255, 255))
    d.rectangle([(13, 4), (19, 6)], fill=(160, 110, 60, 255))
    d.ellipse([(8, 10), (24, 27)], fill=(180, 20, 30, 230), outline=(255, 100, 120, 255))
    d.ellipse([(10, 13), (14, 18)], fill=(255, 120, 140, 220))
    d.ellipse([(11, 14), (13, 16)], fill=(255, 255, 255, 255))
    return im

def draw_lute():
    """Alaúde do Bardo: Corpo em madeira nobre, cordas de tripa e detalhes em latão."""
    im = create_base(32)
    d = ImageDraw.Draw(im)
    d.ellipse([(7, 13), (21, 27)], fill=(185, 122, 50, 255), outline=(120, 70, 25, 255))
    d.ellipse([(12, 18), (16, 22)], fill=(40, 25, 10, 255))
    d.line([(17, 15), (25, 7)], fill=(140, 90, 35, 255), width=3)
    d.line([(24, 8), (27, 9)], fill=(212, 175, 55, 255), width=2)
    d.line([(14, 20), (24, 9)], fill=(255, 255, 255, 220), width=1)
    return im

def main():
    icons = {
        "sk_igni.png": draw_igni(),
        "sk_quen.png": draw_quen(),
        "sk_aard.png": draw_aard(),
        "sk_yrden.png": draw_yrden(),
        "sk_axii.png": draw_axii(),
        "sk_sword.png": draw_sword(),
        "sk_axe.png": draw_axe(),
        "sk_crossbow.png": draw_crossbow(),
        "sk_heal.png": draw_heal(),
        "sk_lute.png": draw_lute()
    }

    for name, img in icons.items():
        filepath = os.path.join(OUTPUT_DIR, name)
        img.save(filepath)
        print(f"Salvo: {filepath} ({img.size} px, {img.mode})")

    print("\nTodos os 10 ícones pixel art 32x32 com canal alfa gerados com sucesso!")

if __name__ == "__main__":
    main()
