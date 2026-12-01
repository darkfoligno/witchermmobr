#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script de Cadastro dos 14 Novos Heróis e suas 84 Habilidades Iniciais
MMO The Witcher 2D
"""

import sqlite3
import json
import os

NEW_HEROES = [
    {
        "id": "cerys",
        "name": "Cerys an Craite",
        "title": "A Rainha de Skellige",
        "archetype": "Combatente Estratégica",
        "hp": 480,
        "energy": 220,
        "attack": 55,
        "defense": 22,
        "physAtk": 55,
        "magicAtk": 24,
        "physDef": 22,
        "magicDef": 20,
        "speed": 135,
        "moveSpeed": 130,
        "attackSpeedMs": 720,
        "debuffResistance": 25,
        "critResistance": 20,
        "sprite": "cerys",
        "description": "Tática, agilidade e liderança — combatente estratégica, rápida, foco em mobilidade e controle.",
        "skills": [
            ("cerys_slot_1", "1", "Investida de Skellige", "Avança rapidamente até o alvo, causando dano e empurrando levemente.", 0, 700, 85, 1.1, "knockback", 0, 1, "anim_slash", "/assets/icons/sk_sword.png", 1, "a.atk * 1.1 - b.def * 0.25"),
            ("cerys_slot_2", "2", "Comando de Cerys", "Aumenta o ataque e a velocidade dos aliados próximos por alguns segundos.", 25, 6000, 140, 0.0, "buff", 6000, 2, "anim_song", "/assets/icons/sk_war_cry.png", 2, "0"),
            ("cerys_slot_3", "3", "Finta Nórdica", "Esquiva curta que aumenta a chance de evitar o próximo golpe.", 20, 4500, 0, 0.0, "buff", 4000, 3, "anim_blink", "/assets/icons/sk_blink.png", 3, "0"),
            ("cerys_slot_4", "4", "Determinação de Craite", "Recebe menos dano por um período curto.", 30, 8000, 0, 0.0, "shield", 5000, 4, "30FPS_FA01_08_Shield", "/assets/icons/sk_quen.png", 5, "0"),
            ("cerys_slot_5", "5", "Golpe de Oportunidade", "Causa dano adicional contra inimigos com pouca vida.", 35, 5000, 90, 1.8, "damage", 0, 5, "anim_heavy_slash", "/assets/icons/sk_heavy_slash.png", 7, "a.atk * 1.8 - b.def * 0.2"),
            ("cerys_slot_6", "6", "Liderança Insular", "Aura temporária que aumenta a resistência de aliados próximos.", 45, 14000, 180, 0.0, "buff", 8000, 6, "30FPS_FA01_09_Barrier", "/assets/icons/sk_luck.png", 10, "0"),
        ]
    },
    {
        "id": "filippa",
        "name": "Filippa Eilhart",
        "title": "A Senhora da Coruja",
        "archetype": "Feiticeira de Controle",
        "hp": 390,
        "energy": 370,
        "attack": 22,
        "defense": 14,
        "physAtk": 22,
        "magicAtk": 72,
        "physDef": 14,
        "magicDef": 36,
        "speed": 120,
        "moveSpeed": 118,
        "attackSpeedMs": 950,
        "debuffResistance": 25,
        "critResistance": 15,
        "sprite": "filippa",
        "description": "Feiticeira de controle — magia telecinética, controle de área e debilitação.",
        "skills": [
            ("filippa_slot_1", "1", "Telecinese", "Lança uma pequena onda mágica que empurra inimigos.", 0, 800, 130, 1.2, "knockback", 0, 1, "anim_arcane", "/assets/icons/sk_arcane.png", 1, "a.mat * 1.2 - b.mdf * 0.25"),
            ("filippa_slot_2", "2", "Prisão Arcana", "Imobiliza um inimigo por alguns segundos.", 35, 6000, 150, 0.8, "root", 3500, 2, "anim_vines", "/assets/icons/sk_vines.png", 2, "a.mat * 0.8"),
            ("filippa_slot_3", "3", "Rajada Mágica", "Dispara um projétil mágico de dano.", 30, 3500, 180, 1.9, "projectile", 0, 3, "Magic1", "/assets/icons/sk_portal.png", 3, "a.mat * 1.9 - b.mdf * 0.2"),
            ("filippa_slot_4", "4", "Campo de Supressão", "Reduz a velocidade de inimigos dentro de uma área.", 40, 8000, 160, 0.5, "debuff", 5000, 4, "anim_yrden", "/assets/icons/sk_yrden.png", 5, "a.mat * 0.5"),
            ("filippa_slot_5", "5", "Explosão Telecinética", "Onda ao redor de Filippa causa dano e afasta inimigos.", 45, 7000, 140, 2.1, "area_damage", 0, 5, "Explosion1", "/assets/icons/sk_aard.png", 7, "a.mat * 2.1 - b.mdf * 0.2"),
            ("filippa_slot_6", "6", "Domínio Arcano", "Aumenta temporariamente o dano mágico e reduz o custo das habilidades.", 50, 15000, 0, 0.0, "buff", 8000, 6, "30FPS_FA01_04_Buff", "/assets/icons/sk_time.png", 10, "0"),
        ]
    },
    {
        "id": "priscilla",
        "name": "Priscilla",
        "title": "Callonetta",
        "archetype": "Trovadora de Suporte",
        "hp": 410,
        "energy": 320,
        "attack": 34,
        "defense": 16,
        "physAtk": 32,
        "magicAtk": 48,
        "physDef": 16,
        "magicDef": 28,
        "speed": 132,
        "moveSpeed": 128,
        "attackSpeedMs": 820,
        "debuffResistance": 18,
        "critResistance": 12,
        "sprite": "priscilla",
        "description": "Trovadora de suporte — música, inspiração, buffs e suporte de grupo.",
        "skills": [
            ("priscilla_slot_1", "1", "Canção Inspiradora", "Aumenta o ataque de aliados próximos.", 0, 900, 140, 0.0, "buff", 5000, 1, "song", "/assets/icons/sk_lute.png", 1, "0"),
            ("priscilla_slot_2", "2", "Melodia Revigorante", "Recupera uma pequena quantidade de vida dos aliados em área.", 30, 4000, 150, 0.0, "heal", 0, 2, "Cure1", "/assets/icons/sk_heal.png", 2, "0"),
            ("priscilla_slot_3", "3", "Nota Discordante", "Onda sonora causa dano e reduz a precisão do alvo.", 25, 3500, 130, 1.3, "debuff", 4000, 3, "Sonic", "/assets/icons/sk_satire.png", 3, "a.mat * 1.3 - b.mdf * 0.2"),
            ("priscilla_slot_4", "4", "Canção de Coragem", "Remove um efeito negativo simples dos aliados próximos.", 35, 8000, 150, 0.0, "buff", 0, 4, "Holy1", "/assets/icons/sk_luck.png", 5, "0"),
            ("priscilla_slot_5", "5", "Refrão Persistente", "Mantém uma aura que recupera lentamente a vida dos aliados.", 40, 9000, 160, 0.0, "heal_buff", 6000, 5, "Recovery1", "/assets/icons/sk_potion.png", 7, "0"),
            ("priscilla_slot_6", "6", "Balada Heroica", "Música poderosa que aumenta ataque, defesa e resistência dos aliados por um período curto.", 55, 16000, 180, 0.0, "buff", 8000, 6, "Holy5", "/assets/icons/sk_war_cry.png", 10, "0"),
        ]
    },
    {
        "id": "shani",
        "name": "Shani",
        "title": "Cirurgiã de Oxenfurt",
        "archetype": "Médica de Campo / Suporte",
        "hp": 420,
        "energy": 340,
        "attack": 28,
        "defense": 18,
        "physAtk": 26,
        "magicAtk": 55,
        "physDef": 18,
        "magicDef": 30,
        "speed": 125,
        "moveSpeed": 120,
        "attackSpeedMs": 880,
        "debuffResistance": 22,
        "critResistance": 14,
        "sprite": "shani",
        "description": "Médica de campo — cura, preparação medicinal e suporte defensivo.",
        "skills": [
            ("shani_slot_1", "1", "Tratamento Rápido", "Recupera a vida de um aliado ou de si mesma.", 0, 1000, 120, 0.0, "heal", 0, 1, "Cure1", "/assets/icons/sk_heal.png", 1, "0"),
            ("shani_slot_2", "2", "Unguento Medicinal", "Aplica uma recuperação gradual de vida.", 25, 4000, 130, 0.0, "heal_buff", 5000, 2, "Recovery2", "/assets/icons/sk_potion.png", 2, "0"),
            ("shani_slot_3", "3", "Antídoto", "Remove envenenamento e um efeito negativo simples.", 20, 5000, 120, 0.0, "buff", 0, 3, "Cure2", "/assets/icons/sk_luck.png", 3, "0"),
            ("shani_slot_4", "4", "Preparação de Campo", "Aumenta a resistência a efeitos negativos por um período.", 30, 7500, 140, 0.0, "buff", 6000, 4, "30FPS_FA01_04_Buff", "/assets/icons/sk_quen.png", 5, "0"),
            ("shani_slot_5", "5", "Medicina de Emergência", "Recupera uma quantidade maior de vida, com cooldown elevado.", 45, 12000, 130, 0.0, "heal", 0, 5, "Cure4", "/assets/icons/sk_meditate.png", 7, "0"),
            ("shani_slot_6", "6", "Kit de Campanha", "Cria uma pequena área de recuperação gradual para aliados.", 50, 15000, 150, 0.0, "heal_buff", 8000, 6, "Holy3", "/assets/icons/sk_satire.png", 10, "0"),
        ]
    },
    {
        "id": "syanna",
        "name": "Syanna",
        "title": "A Amaldiçoada do Sol Negro",
        "archetype": "Duelista Ardilosa",
        "hp": 440,
        "energy": 230,
        "attack": 68,
        "defense": 18,
        "physAtk": 66,
        "magicAtk": 20,
        "physDef": 18,
        "magicDef": 20,
        "speed": 148,
        "moveSpeed": 140,
        "attackSpeedMs": 630,
        "debuffResistance": 20,
        "critResistance": 18,
        "sprite": "syanna",
        "description": "Duelista ardilosa — mobilidade, engano, debuffs e golpes oportunistas.",
        "skills": [
            ("syanna_slot_1", "1", "Passo Traiçoeiro", "Deslocamento curto que deixa uma sombra visual.", 0, 1200, 110, 0.0, "teleport", 0, 1, "anim_blink", "/assets/icons/sk_blink.png", 1, "0"),
            ("syanna_slot_2", "2", "Corte Disfarçado", "Golpe rápido que causa dano adicional se o alvo estiver debilitado.", 20, 3000, 75, 1.45, "damage", 0, 2, "anim_slash", "/assets/icons/sk_dagger.png", 2, "a.atk * 1.45 - b.def * 0.25"),
            ("syanna_slot_3", "3", "Provocação", "Reduz o ataque do inimigo por alguns segundos.", 25, 5000, 120, 0.5, "debuff", 4500, 3, "StateDown1", "/assets/icons/sk_taunt.png", 3, "a.atk * 0.5"),
            ("syanna_slot_4", "4", "Finta de Sangue", "Aumenta temporariamente a esquiva e a velocidade.", 30, 6500, 0, 0.0, "buff", 4000, 4, "Flash", "/assets/icons/sk_time.png", 5, "0"),
            ("syanna_slot_5", "5", "Marca da Vingança", "Marca um inimigo; Syanna causa dano adicional contra ele.", 35, 8000, 130, 0.6, "debuff", 6000, 5, "Curse", "/assets/icons/sk_dimension.png", 7, "a.atk * 0.6"),
            ("syanna_slot_6", "6", "Dança Fatal", "Sequência curta de três golpes rápidos contra o alvo.", 50, 12000, 85, 2.8, "multistrike", 0, 6, "anim_whirl", "/assets/icons/sk_whirl.png", 10, "a.atk * 2.8 - b.def * 0.2"),
        ]
    },
    {
        "id": "fringilla",
        "name": "Fringilla Vigo",
        "title": "Feiticeira de Nilfgaard",
        "archetype": "Feiticeira de Encantamentos",
        "hp": 400,
        "energy": 360,
        "attack": 24,
        "defense": 16,
        "physAtk": 22,
        "magicAtk": 70,
        "physDef": 16,
        "magicDef": 35,
        "speed": 122,
        "moveSpeed": 120,
        "attackSpeedMs": 920,
        "debuffResistance": 22,
        "critResistance": 14,
        "sprite": "fringilla",
        "description": "Feiticeira de encantamentos — encantamentos, magia de projéteis e proteção.",
        "skills": [
            ("fringilla_slot_1", "1", "Orbe Mágico", "Dispara um projétil arcano.", 0, 800, 180, 1.25, "projectile", 0, 1, "Magic1", "/assets/icons/sk_arcane.png", 1, "a.mat * 1.25 - b.mdf * 0.25"),
            ("fringilla_slot_2", "2", "Escudo Encantado", "Cria uma barreira que absorve dano.", 35, 7000, 0, 0.0, "shield", 5000, 2, "30FPS_FA01_08_Shield", "/assets/icons/sk_quen.png", 2, "0"),
            ("fringilla_slot_3", "3", "Vínculo Arcano", "Reduz a velocidade de um inimigo.", 30, 4500, 150, 0.8, "debuff", 4000, 3, "anim_yrden", "/assets/icons/sk_yrden.png", 3, "a.mat * 0.8"),
            ("fringilla_slot_4", "4", "Ressonância Mágica", "Aumenta o poder mágico de um aliado.", 35, 8000, 140, 0.0, "buff", 6000, 4, "30FPS_FA01_04_Buff", "/assets/icons/sk_time.png", 5, "0"),
            ("fringilla_slot_5", "5", "Explosão de Energia", "Causa dano mágico em pequena área.", 45, 6500, 140, 2.2, "area_damage", 0, 5, "Explosion1", "/assets/icons/sk_igni.png", 7, "a.mat * 2.2 - b.mdf * 0.2"),
            ("fringilla_slot_6", "6", "Encantamento de Proteção", "Concede resistência mágica aos aliados próximos.", 50, 14000, 160, 0.0, "buff", 8000, 6, "30FPS_FA01_09_Barrier", "/assets/icons/sk_quen.png", 10, "0"),
        ]
    },
    {
        "id": "olgierd",
        "name": "Olgierd von Everec",
        "title": "O Atamã Imortal",
        "archetype": "Espadachim Implacável",
        "hp": 590,
        "energy": 210,
        "attack": 62,
        "defense": 26,
        "physAtk": 60,
        "magicAtk": 30,
        "physDef": 26,
        "magicDef": 22,
        "speed": 128,
        "moveSpeed": 125,
        "attackSpeedMs": 730,
        "debuffResistance": 30,
        "critResistance": 25,
        "sprite": "olgierd",
        "description": "Espadachim implacável — combate agressivo, golpes fortes e resistência.",
        "skills": [
            ("olgierd_slot_1", "1", "Corte de Iris", "Golpe pesado que causa dano elevado.", 0, 700, 80, 1.35, "damage", 0, 1, "anim_heavy_slash", "/assets/icons/sk_sword.png", 1, "a.atk * 1.35 - b.def * 0.25"),
            ("olgierd_slot_2", "2", "Passo do Bandido", "Avança até o inimigo com um golpe.", 20, 3500, 120, 1.5, "damage", 0, 2, "30FPS_FA01_01_Slash", "/assets/icons/sk_blink.png", 2, "a.atk * 1.5 - b.def * 0.2"),
            ("olgierd_slot_3", "3", "Desafio", "Provoca o alvo, reduzindo o dano que Olgierd recebe dele.", 25, 5000, 100, 0.5, "debuff", 4500, 3, "StateDown2", "/assets/icons/sk_taunt.png", 3, "a.atk * 0.5"),
            ("olgierd_slot_4", "4", "Fúria do Everec", "Aumenta temporariamente o dano dos ataques.", 30, 7000, 0, 0.0, "buff", 5000, 4, "Fire1", "/assets/icons/sk_war_cry.png", 5, "0"),
            ("olgierd_slot_5", "5", "Corte Circular", "Golpe giratório simples que atinge inimigos próximos.", 35, 4500, 95, 1.7, "area_damage", 0, 5, "anim_whirl", "/assets/icons/sk_whirl.png", 7, "a.atk * 1.7 - b.def * 0.2"),
            ("olgierd_slot_6", "6", "Espada Imortal", "Recebe uma recuperação gradual de vida e resistência por um curto período.", 45, 15000, 0, 0.0, "heal_buff", 7000, 6, "Recovery3", "/assets/icons/sk_luck.png", 10, "0"),
        ]
    },
    {
        "id": "dijkstra",
        "name": "Sigismund Dijkstra",
        "title": "Chefe dos Espiões de Redânia",
        "archetype": "Estrategista e Sabotador",
        "hp": 570,
        "energy": 220,
        "attack": 48,
        "defense": 28,
        "physAtk": 46,
        "magicAtk": 25,
        "physDef": 28,
        "magicDef": 22,
        "speed": 115,
        "moveSpeed": 110,
        "attackSpeedMs": 850,
        "debuffResistance": 25,
        "critResistance": 20,
        "sprite": "dijkstra",
        "description": "Estrategista e sabotador — controle, debuffs, recursos e manipulação do combate.",
        "skills": [
            ("dijkstra_slot_1", "1", "Golpe Calculado", "Golpe simples que causa dano e reduz a defesa do alvo.", 0, 800, 75, 1.05, "damage", 3000, 1, "30FPS_FA01_03_Punch", "/assets/icons/sk_heavy_slash.png", 1, "a.atk * 1.05 - b.def * 0.2"),
            ("dijkstra_slot_2", "2", "Sabotagem", "Reduz o ataque de um inimigo por alguns segundos.", 25, 4500, 120, 0.6, "debuff", 4500, 2, "StateDown1", "/assets/icons/sk_dagger.png", 2, "a.atk * 0.6"),
            ("dijkstra_slot_3", "3", "Ordem de Retirada", "Dijkstra e aliados próximos recebem velocidade de movimento.", 25, 6000, 140, 0.0, "buff", 4000, 3, "Flash", "/assets/icons/sk_time.png", 3, "0"),
            ("dijkstra_slot_4", "4", "Plano de Contingência", "Aumenta temporariamente a defesa e resistência a efeitos negativos.", 35, 8000, 0, 0.0, "buff", 6000, 4, "30FPS_FA01_08_Shield", "/assets/icons/sk_quen.png", 5, "0"),
            ("dijkstra_slot_5", "5", "Interferência", "Interrompe uma habilidade de um inimigo e aplica lentidão.", 35, 7000, 110, 1.1, "stun", 3000, 5, "HitSpecial1", "/assets/icons/sk_satire.png", 7, "a.atk * 1.1"),
            ("dijkstra_slot_6", "6", "Manipulação Estratégica", "Marca um inimigo, aumentando o dano que os aliados causam contra ele.", 50, 14000, 160, 0.8, "debuff", 7000, 6, "StateChaos", "/assets/icons/sk_dimension.png", 10, "a.atk * 0.8"),
        ]
    },
    {
        "id": "dettlaff",
        "name": "Dettlaff van der Eretein",
        "title": "A Fera de Beauclair",
        "archetype": "Vampiro Superior",
        "hp": 610,
        "energy": 260,
        "attack": 72,
        "defense": 24,
        "physAtk": 70,
        "magicAtk": 40,
        "physDef": 24,
        "magicDef": 26,
        "speed": 142,
        "moveSpeed": 135,
        "attackSpeedMs": 650,
        "debuffResistance": 30,
        "critResistance": 25,
        "sprite": "dettlaff",
        "description": "Vampiro superior — velocidade sobrenatural, dano, drenagem e transformação.",
        "skills": [
            ("dettlaff_slot_1", "1", "Investida Vampírica", "Avança rapidamente contra um alvo.", 0, 750, 110, 1.25, "damage", 0, 1, "anim_slash", "/assets/icons/sk_blink.png", 1, "a.atk * 1.25 - b.def * 0.25"),
            ("dettlaff_slot_2", "2", "Garras Vampíricas", "Ataque rápido com dano aumentado.", 20, 2500, 80, 1.6, "damage", 0, 2, "Claw", "/assets/icons/sk_dagger.png", 2, "a.atk * 1.6 - b.def * 0.2"),
            ("dettlaff_slot_3", "3", "Drenagem", "Causa dano e recupera uma pequena quantidade de vida.", 30, 4500, 85, 1.4, "heal", 0, 3, "Absorb", "/assets/icons/sk_heal.png", 3, "a.atk * 1.4 - b.def * 0.2"),
            ("dettlaff_slot_4", "4", "Frenesi", "Aumenta a velocidade de ataque temporariamente.", 35, 7000, 0, 0.0, "buff", 5000, 4, "Flash", "/assets/icons/sk_time.png", 5, "0"),
            ("dettlaff_slot_5", "5", "Explosão de Sangue", "Explosão em área ao redor de Dettlaff.", 45, 6500, 120, 2.3, "area_damage", 0, 5, "Explosion2", "/assets/icons/sk_igni.png", 7, "a.atk * 2.3 - b.def * 0.2"),
            ("dettlaff_slot_6", "6", "Forma Bestial", "Transforma-se temporariamente na Forma Bestial (sprite deatlaffbestial1), aumentando dano e velocidade e alterando visualmente o personagem em combate.", 55, 18000, 0, 1.8, "transform", 15000, 6, "Darkness3", "/assets/icons/sk_dimension.png", 10, "a.atk * 1.8"),
        ]
    },
    {
        "id": "hjalmar",
        "name": "Hjalmar an Craite",
        "title": "O Matador de Gigantes",
        "archetype": "Guerreiro Berserker",
        "hp": 660,
        "energy": 180,
        "attack": 66,
        "defense": 28,
        "physAtk": 64,
        "magicAtk": 16,
        "physDef": 28,
        "magicDef": 20,
        "speed": 120,
        "moveSpeed": 115,
        "attackSpeedMs": 800,
        "debuffResistance": 30,
        "critResistance": 25,
        "sprite": "hjalmar",
        "description": "Guerreiro berserker — força bruta, combate frontal e golpes de área.",
        "skills": [
            ("hjalmar_slot_1", "1", "Machadada Brutal", "Golpe pesado com dano elevado.", 0, 750, 80, 1.3, "damage", 0, 1, "anim_heavy_slash", "/assets/icons/sk_axe.png", 1, "a.atk * 1.3 - b.def * 0.25"),
            ("hjalmar_slot_2", "2", "Investida do Urso", "Avança e causa dano ao atingir um inimigo.", 25, 3500, 110, 1.45, "knockback", 0, 2, "30FPS_FA01_02_Thrust", "/assets/icons/sk_blink.png", 2, "a.atk * 1.45 - b.def * 0.2"),
            ("hjalmar_slot_3", "3", "Grito de Guerra", "Aumenta o ataque de Hjalmar e aliados próximos.", 25, 6000, 140, 0.0, "buff", 6000, 3, "30FPS_FA01_04_Buff", "/assets/icons/sk_war_cry.png", 3, "0"),
            ("hjalmar_slot_4", "4", "Golpe de Impacto", "Golpe que causa dano e atordoamento curto.", 35, 7000, 85, 1.6, "stun", 2500, 4, "HitSpecial1", "/assets/icons/sk_heavy_slash.png", 5, "a.atk * 1.6 - b.def * 0.2"),
            ("hjalmar_slot_5", "5", "Fúria de Skellige", "Aumenta a velocidade de ataque temporariamente.", 35, 8000, 0, 0.0, "buff", 5000, 5, "Fire2", "/assets/icons/sk_whirl.png", 7, "0"),
            ("hjalmar_slot_6", "6", "Quebra-Escudos", "Ataque pesado que reduz a defesa do alvo.", 45, 12000, 90, 2.5, "damage", 6000, 6, "Explosion1", "/assets/icons/sk_axe.png", 10, "a.atk * 2.5 - b.def * 0.15"),
        ]
    },
    {
        "id": "letho",
        "name": "Letho de Gulet",
        "title": "O Regicida da Víbora",
        "archetype": "Tanque e Destruidor",
        "hp": 710,
        "energy": 170,
        "attack": 58,
        "defense": 38,
        "physAtk": 56,
        "magicAtk": 24,
        "physDef": 38,
        "magicDef": 26,
        "speed": 114,
        "moveSpeed": 110,
        "attackSpeedMs": 820,
        "debuffResistance": 35,
        "critResistance": 30,
        "sprite": "letho",
        "description": "Tanque e destruidor — resistência, golpes pesados e proteção contra ataques.",
        "skills": [
            ("letho_slot_1", "1", "Golpe Pesado", "Ataque de espada com dano elevado.", 0, 750, 80, 1.25, "damage", 0, 1, "anim_heavy_slash", "/assets/icons/sk_sword.png", 1, "a.atk * 1.25 - b.def * 0.25"),
            ("letho_slot_2", "2", "Aparar", "Reduz o dano recebido durante alguns segundos.", 20, 4500, 0, 0.0, "shield", 4000, 2, "30FPS_FA01_08_Shield", "/assets/icons/sk_quen.png", 2, "0"),
            ("letho_slot_3", "3", "Investida do Viper", "Avança até o inimigo e causa dano.", 25, 4000, 105, 1.4, "damage", 0, 3, "30FPS_FA01_02_Thrust", "/assets/icons/sk_blink.png", 3, "a.atk * 1.4 - b.def * 0.2"),
            ("letho_slot_4", "4", "Postura de Combate", "Aumenta a defesa e reduz o efeito de empurrões.", 30, 7000, 0, 0.0, "buff", 6000, 4, "Earth2", "/assets/icons/sk_war_cry.png", 5, "0"),
            ("letho_slot_5", "5", "Impacto Brutal", "Golpe que causa dano em área pequena.", 35, 6000, 95, 1.9, "area_damage", 0, 5, "HitSpecial2", "/assets/icons/sk_heavy_slash.png", 7, "a.atk * 1.9 - b.def * 0.2"),
            ("letho_slot_6", "6", "Resistência de Letho", "Recebe redução de dano por um período, com cooldown elevado.", 50, 16000, 0, 0.0, "shield", 8000, 6, "30FPS_FA01_09_Barrier", "/assets/icons/sk_quen.png", 10, "0"),
        ]
    },
    {
        "id": "morkvarg",
        "name": "Morkvarg",
        "title": "O Flagelo de Freya",
        "archetype": "Predador Amaldiçoado",
        "hp": 630,
        "energy": 210,
        "attack": 64,
        "defense": 26,
        "physAtk": 62,
        "magicAtk": 20,
        "physDef": 26,
        "magicDef": 22,
        "speed": 130,
        "moveSpeed": 125,
        "attackSpeedMs": 720,
        "debuffResistance": 30,
        "critResistance": 25,
        "sprite": "morkvarg",
        "description": "Predador amaldiçoado — ferocidade, rastreamento, velocidade e regeneração.",
        "skills": [
            ("morkvarg_slot_1", "1", "Mordida Selvagem", "Ataque rápido que causa dano.", 0, 650, 75, 1.15, "damage", 0, 1, "anim_slash", "/assets/icons/sk_dagger.png", 1, "a.atk * 1.15 - b.def * 0.25"),
            ("morkvarg_slot_2", "2", "Salto Predatório", "Salta em direção ao alvo e causa dano ao aterrissar.", 20, 3500, 120, 1.5, "damage", 0, 2, "Claw", "/assets/icons/sk_blink.png", 2, "a.atk * 1.5 - b.def * 0.2"),
            ("morkvarg_slot_3", "3", "Rugido Aterrorizante", "Reduz o ataque dos inimigos próximos.", 25, 5000, 130, 0.5, "debuff", 4500, 3, "Howl", "/assets/icons/sk_taunt.png", 3, "a.atk * 0.5"),
            ("morkvarg_slot_4", "4", "Rastreamento", "Marca um inimigo, aumentando a velocidade de Morkvarg ao persegui-lo.", 25, 7000, 140, 0.0, "buff", 6000, 4, "Flash", "/assets/icons/sk_time.png", 5, "0"),
            ("morkvarg_slot_5", "5", "Garras Frenéticas", "Sequência rápida de ataques.", 35, 6000, 80, 2.1, "multistrike", 0, 5, "ClawSpecial1", "/assets/icons/sk_whirl.png", 7, "a.atk * 2.1 - b.def * 0.2"),
            ("morkvarg_slot_6", "6", "Maldição Lupina", "Transforma-se temporariamente na forma de lobisomem (morkvaglobisomen), aumentando velocidade, dano e regeneração gradual de vida.", 50, 18000, 0, 1.7, "transform", 15000, 6, "Darkness4", "/assets/icons/sk_dimension.png", 10, "a.atk * 1.7"),
        ]
    },
    {
        "id": "regis",
        "name": "Régis",
        "title": "O Boticário de Dillingen",
        "archetype": "Vampiro Superior e Alquimista",
        "hp": 570,
        "energy": 290,
        "attack": 58,
        "defense": 26,
        "physAtk": 56,
        "magicAtk": 46,
        "physDef": 26,
        "magicDef": 32,
        "speed": 136,
        "moveSpeed": 130,
        "attackSpeedMs": 740,
        "debuffResistance": 30,
        "critResistance": 25,
        "sprite": "regis",
        "description": "Vampiro superior e alquimista — alquimia, recuperação, precisão e habilidades vampíricas discretas.",
        "skills": [
            ("regis_slot_1", "1", "Sangue Revigorante", "Recupera vida gradualmente.", 0, 900, 0, 0.0, "heal_buff", 4000, 1, "Recovery1", "/assets/icons/sk_potion.png", 1, "0"),
            ("regis_slot_2", "2", "Ataque Preciso", "Golpe rápido com dano aumentado.", 20, 2500, 80, 1.45, "damage", 0, 2, "anim_slash", "/assets/icons/sk_sword.png", 2, "a.atk * 1.45 - b.def * 0.2"),
            ("regis_slot_3", "3", "Névoa Vampírica", "Desaparece brevemente em névoa e reaparece próximo.", 25, 4500, 130, 0.0, "teleport", 0, 3, "Mist", "/assets/icons/sk_blink.png", 3, "0"),
            ("regis_slot_4", "4", "Elixir de Régis", "Aumenta temporariamente ataque e resistência.", 30, 7500, 0, 0.0, "buff", 6000, 4, "30FPS_FA01_04_Buff", "/assets/icons/sk_potion.png", 5, "0"),
            ("regis_slot_5", "5", "Drenagem Sanguínea", "Causa dano e recupera vida.", 35, 5500, 90, 1.8, "heal", 0, 5, "Absorb", "/assets/icons/sk_heal.png", 7, "a.atk * 1.8 - b.def * 0.2"),
            ("regis_slot_6", "6", "Vigor do Vampiro Superior", "Aumenta resistência, velocidade e recuperação gradual de vida por um período.", 50, 15000, 0, 0.0, "buff", 8000, 6, "Holy4", "/assets/icons/sk_luck.png", 10, "0"),
        ]
    },
    {
        "id": "vlodimir",
        "name": "Vlodimir von Everec",
        "title": "A Alma da Festa",
        "archetype": "Duelista Aristocrático",
        "hp": 480,
        "energy": 240,
        "attack": 56,
        "defense": 22,
        "physAtk": 55,
        "magicAtk": 26,
        "physDef": 22,
        "magicDef": 22,
        "speed": 138,
        "moveSpeed": 132,
        "attackSpeedMs": 700,
        "debuffResistance": 25,
        "critResistance": 20,
        "sprite": "vlodimir",
        "description": "Duelista aristocrático — esgrima elegante, carisma, mobilidade e combate estilizado.",
        "skills": [
            ("vlodimir_slot_1", "1", "Estocada Elegante", "Estocada rápida e precisa.", 0, 650, 80, 1.2, "damage", 0, 1, "30FPS_FA01_02_Thrust", "/assets/icons/sk_sword.png", 1, "a.atk * 1.2 - b.def * 0.25"),
            ("vlodimir_slot_2", "2", "Dança do Salão", "Deslocamento curto com uma esquiva elegante.", 20, 3500, 100, 0.0, "teleport", 0, 2, "anim_blink", "/assets/icons/sk_blink.png", 2, "0"),
            ("vlodimir_slot_3", "3", "Bravata", "Provoca os inimigos próximos, reduzindo seu ataque.", 25, 5000, 130, 0.5, "debuff", 4500, 3, "StateDown1", "/assets/icons/sk_taunt.png", 3, "a.atk * 0.5"),
            ("vlodimir_slot_4", "4", "Golpe de Cavalheiro", "Ataque que causa dano e aumenta a chance de crítico.", 30, 4500, 85, 1.6, "damage", 4000, 4, "anim_heavy_slash", "/assets/icons/sk_dagger.png", 5, "a.atk * 1.6 - b.def * 0.2"),
            ("vlodimir_slot_5", "5", "Passo de Dança", "Aumenta temporariamente a velocidade de movimento.", 25, 6500, 0, 0.0, "buff", 5000, 5, "Flash", "/assets/icons/sk_time.png", 7, "0"),
            ("vlodimir_slot_6", "6", "Grande Entrada", "Movimento teatral que causa dano em área e aumenta temporariamente o ataque.", 45, 14000, 120, 2.2, "area_damage", 6000, 6, "Explosion1", "/assets/icons/sk_war_cry.png", 10, "a.atk * 2.2 - b.def * 0.2"),
        ]
    }
]

def main():
    db_path = "database/local.db"
    con = sqlite3.connect(db_path)
    cur = con.cursor()

    print(f"Conectado ao banco SQLite: {db_path}")

    # 1. Inserir ou atualizar heróis na tabela hero_classes
    for h in NEW_HEROES:
        hid = h["id"]
        portrait = f"/assets/portraits/{hid}_bust.png"
        sprite_url = f"/sprites_padronizados/{h['sprite']}.png"

        # Curvas de progressão padrão
        stat_curves = json.dumps({
            "hp": {"val1": h["hp"], "val99": h["hp"] * 10, "gamma": 1.0},
            "energy": {"val1": h["energy"], "val99": h["energy"] * 8, "gamma": 1.0},
            "physAtk": {"val1": h["physAtk"], "val99": h["physAtk"] * 8, "gamma": 1.05},
            "magicAtk": {"val1": h["magicAtk"], "val99": h["magicAtk"] * 8, "gamma": 1.1},
            "physDef": {"val1": h["physDef"], "val99": h["physDef"] * 8, "gamma": 1.0},
            "magicDef": {"val1": h["magicDef"], "val99": h["magicDef"] * 8, "gamma": 1.0},
            "speed": {"val1": h["speed"], "val99": int(h["speed"] * 1.4), "gamma": 0.95}
        })

        cur.execute("""
            INSERT INTO hero_classes (
                id, name, title, archetype, base_hp, base_energy, base_attack, base_defense, base_speed,
                sprite_key, description, portrait_url, sprite_url, hp_per_level, energy_per_level,
                attack_per_level, defense_per_level, move_speed, attack_speed_ms, magic_attack,
                magic_defense, debuff_resistance, crit_resistance, subclass, initial_equipment,
                equip_restrictions, exp_curve, stat_curves
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
                name=excluded.name,
                title=excluded.title,
                archetype=excluded.archetype,
                base_hp=excluded.base_hp,
                base_energy=excluded.base_energy,
                base_attack=excluded.base_attack,
                base_defense=excluded.base_defense,
                base_speed=excluded.base_speed,
                sprite_key=excluded.sprite_key,
                description=excluded.description,
                portrait_url=excluded.portrait_url,
                sprite_url=excluded.sprite_url,
                move_speed=excluded.move_speed,
                attack_speed_ms=excluded.attack_speed_ms,
                magic_attack=excluded.magic_attack,
                magic_defense=excluded.magic_defense,
                debuff_resistance=excluded.debuff_resistance,
                crit_resistance=excluded.crit_resistance
        """, (
            hid, h["name"], h["title"], h["archetype"], h["hp"], h["energy"], h["attack"], h["defense"], h["speed"],
            h["sprite"], h["description"], portrait, sprite_url, 35, 15,
            4, 2, h["moveSpeed"], h["attackSpeedMs"], h["magicAtk"],
            h["magicDef"], h["debuffResistance"], h["critResistance"], "Heróis do Continente", "{}",
            "all", '{"base":30,"extra":20,"accA":30,"accB":30}', stat_curves
        ))
        print(f"  [Hero] {h['name']} ({hid}) cadastrado em hero_classes.")

        # 2. Inserir ou atualizar as 6 skills do herói
        for sk in h["skills"]:
            sk_id, key_slot, name, desc, cost, cd, rng, dmg, eff_type, dur, slot, anim, icon, req_lvl, form = sk
            cur.execute("""
                INSERT INTO skills (
                    id, hero_id, key_slot, name, description, energy_cost, cooldown_ms,
                    range, damage_multiplier, effect_type, duration_ms, icon, slot, hotkey,
                    radius, target_mode, cast_anim, animation_id, buff_key, crit_bonus,
                    icon_url, required_level, formula
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name=excluded.name,
                    description=excluded.description,
                    energy_cost=excluded.energy_cost,
                    cooldown_ms=excluded.cooldown_ms,
                    range=excluded.range,
                    damage_multiplier=excluded.damage_multiplier,
                    effect_type=excluded.effect_type,
                    duration_ms=excluded.duration_ms,
                    slot=excluded.slot,
                    hotkey=excluded.hotkey,
                    animation_id=excluded.animation_id,
                    icon_url=excluded.icon_url,
                    required_level=excluded.required_level,
                    formula=excluded.formula
            """, (
                sk_id, hid, key_slot, name, desc, cost, cd,
                rng, dmg, eff_type, dur, None, slot, key_slot,
                0, "nearest", "cast" if "anim_" in anim or "Magic" in anim else "lunge", anim, None, 0.0,
                icon, req_lvl, form
            ))
            print(f"    [Skill] Slot {slot}: {name} ({sk_id}) cadastrada.")

    con.commit()
    con.close()
    print("\nBanco local.db atualizado com sucesso!")

    # 3. Atualizar src/game/data/heroes.js
    heroes_js_path = "src/game/data/heroes.js"
    with open(heroes_js_path, "r", encoding="utf-8") as f:
        existing_code = f.read()

    # Monta código JS para os novos heróis
    new_entries = []
    for h in NEW_HEROES:
        hid = h["id"]
        if f'"{hid}":' in existing_code or f'{hid}:' in existing_code:
            continue
        entry_str = f"""  {hid}: {{
    id: "{hid}",
    name: "{h['name']}",
    title: "{h['title']}",
    archetype: "{h['archetype']}",
    hp: {h['hp']},
    energy: {h['energy']},
    attack: {h['attack']},
    defense: {h['defense']},
    physAtk: {h['physAtk']},
    magicAtk: {h['magicAtk']},
    physDef: {h['physDef']},
    magicDef: {h['magicDef']},
    speed: {h['speed']},
    moveSpeed: {h['moveSpeed']},
    attackSpeedMs: {h['attackSpeedMs']},
    debuffResistance: {h['debuffResistance']},
    critResistance: {h['critResistance']},
    sprite: "{h['sprite']}",
    description: "{h['description']}"
  }},"""
        new_entries.append(entry_str)

    if new_entries:
        # Insere antes do último '};'
        idx = existing_code.rfind("};")
        if idx != -1:
            updated_code = existing_code[:idx] + "\n" + "\n".join(new_entries) + "\n" + existing_code[idx:]
            with open(heroes_js_path, "w", encoding="utf-8") as f:
                f.write(updated_code)
            print(f"Arquivo {heroes_js_path} atualizado com {len(new_entries)} novos heróis.")
        else:
            print("Não foi possível localizar o fechamento '};' em heroes.js")
    else:
        print(f"Todos os heróis já constam em {heroes_js_path}.")

if __name__ == "__main__":
    main()
