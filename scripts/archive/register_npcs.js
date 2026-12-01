import { db } from "../src/db/client.js";

async function main() {
  const npcs = [
    {
      id: "vesemir",
      name: "Vesemir",
      title: "Mestre Bruxo de Kaer Morhen",
      sprite: "vesemir",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/vesemir.png",
      map_id: "pomarbranco",
      x: 450,
      y: 350,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "dialogue",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Vesemir",
            title: "Mestre Bruxo",
            avatar: "/sprites_padronizados/vesemir.png",
            text: "Mantenha sua guarda alta e suas lâminas afiadas. A vida de um bruxo na Estrada não perdoa desatenções.",
            options: [
              { text: "Algum conselho sobre os monstros da região?", action: "goto_page", target: "page_tips" },
              { text: "O que sabe sobre o Grifo Real?", action: "goto_page", target: "page_griffin" },
              { text: "Até logo, mestre Vesemir.", action: "close" }
            ]
          },
          {
            id: "page_tips",
            speaker: "Vesemir",
            title: "Mestre Bruxo",
            avatar: "/sprites_padronizados/vesemir.png",
            text: "Afogadores e Bruxas Aquáticas rondam rios e pântanos — use óleo de necrófago e o sinal Igni. Contra feras grandes como ursos, mantenha distância e desvie no momento exato.",
            options: [
              { text: "Entendido. Voltar.", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          },
          {
            id: "page_griffin",
            speaker: "Vesemir",
            title: "Mestre Bruxo",
            avatar: "/sprites_padronizados/vesemir.png",
            text: "O Grifo foi enfurecido após a morte da fêmea. Ele desce em voos rasantes devastadores. Prepare espinheiro-cerval e mire nas asas para forçá-lo a pousar.",
            options: [
              { text: "Obrigado pelo aviso.", action: "goto_page", target: "page_intro" },
              { text: "Vou caçá-lo agora.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: "[]",
      quest_ids: JSON.stringify(["quest_hunt_griffin"])
    },
    {
      id: "hathori",
      name: "Éibhear Hattori",
      title: "Mestre Armeiro Élfico",
      sprite: "hathori",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/hathori.png",
      map_id: "pomarbranco",
      x: 520,
      y: 380,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "shop",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Hattori",
            title: "Mestre Armeiro",
            avatar: "/sprites_padronizados/hathori.png",
            text: "Espadas dignas de reis ou bolinhos de massa frescos? Seja bem-vindo à melhor forja do Continente!",
            options: [
              { text: "Mostre-me suas armas e aprimoramentos.", action: "open_shop" },
              { text: "Você ainda faz bolinhos?", action: "goto_page", target: "page_dumplings" },
              { text: "Apenas olhando. Até breve.", action: "close" }
            ]
          },
          {
            id: "page_dumplings",
            speaker: "Hattori",
            title: "Mestre Armeiro",
            avatar: "/sprites_padronizados/hathori.png",
            text: "Ah, os bolinhos eram apenas um disfarce contra a máfia de Novigrad. Mas a receita de aço élfico e prata pura... essa é a minha verdadeira vocação!",
            options: [
              { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: JSON.stringify([
        { id: "sword_silver_master", name: "Lâmina de Prata Élfica", price: 650, desc: "Dano de prata aumentado em 25% contra monstros." },
        { id: "armor_master_coat", name: "Gibão Acolchoado Reforçado", price: 480, desc: "Armadura leve de alta agilidade e defesa física." }
      ]),
      quest_ids: JSON.stringify(["quest_of_swords_and_dumplings"])
    },
    {
      id: "avalach",
      name: "Avallac'h",
      title: "Sábio Aen Elle",
      sprite: "avalach",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/avalach.png",
      map_id: "ilhatarrafa",
      x: 500,
      y: 320,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "dialogue",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "As espirais do tempo convergem. O Sangue Ancestral desperta forças que os homens mortais mal conseguem conceber.",
            options: [
              { text: "O que é a Ilha Tarrafa?", action: "goto_page", target: "page_isle" },
              { text: "Como deter a Geada Branca?", action: "goto_page", target: "page_frost" },
              { text: "Tenho meus próprios assuntos a resolver.", action: "close" }
            ]
          },
          {
            id: "page_isle",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "Um santuário isolado banhado por correntes místicas. Criaturas ancestrais e feras primitivas habitam suas orlas e florestas.",
            options: [
              { text: "Entendi. Voltar.", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          },
          {
            id: "page_frost",
            speaker: "Avallac'h",
            title: "Sábio Aen Elle",
            avatar: "/sprites_padronizados/avalach.png",
            text: "A Geada Branca não é uma tempestade comum, mas o fim entrópico dos mundos. Apenas a escolhida pode enfrentá-la no vórtice.",
            options: [
              { text: "Voltar ao início", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: "[]",
      quest_ids: JSON.stringify(["quest_elder_blood"])
    },
    {
      id: "vivaldi",
      name: "Vimme Vivaldi",
      title: "Banqueiro de Novigrad",
      sprite: "vivaldi",
      scale: 0.20,
      facing: "down",
      avatar_url: "/sprites_padronizados/vivaldi.png",
      map_id: "pomarbranco",
      x: 380,
      y: 360,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "shop",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Vimme Vivaldi",
            title: "Banqueiro Anão",
            avatar: "/sprites_padronizados/vivaldi.png",
            text: "Ouro, moedas estrangeiras ou empréstimos com taxas justíssimas! O Banco Vivaldi garante segurança que nenhuma espada pode comprar!",
            options: [
              { text: "Gostaria de ver seus serviços financeiros.", action: "open_shop" },
              { text: "Quem administra o banco?", action: "goto_page", target: "page_bank" },
              { text: "Sem negócios por hoje.", action: "close" }
            ]
          },
          {
            id: "page_bank",
            speaker: "Vimme Vivaldi",
            title: "Banqueiro Anão",
            avatar: "/sprites_padronizados/vivaldi.png",
            text: "Minha família lida com câmbio desde que os elfos ainda construíam palácios sobre essas colinas. Se tem moeda no Continente, o Banco Vivaldi reconhece seu valor!",
            options: [
              { text: "Muito interessante. Voltar.", action: "goto_page", target: "page_intro" },
              { text: "Até logo.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: JSON.stringify([
        { id: "gold_pouch_large", name: "Bolsa de Ouro Reforçada", price: 300, desc: "Aumenta a capacidade de carregar moedas e itens valiosos." },
        { id: "token_credit_vivaldi", name: "Letra de Crédito de Novigrad", price: 1000, desc: "Documento bancário oficial que concede prestígio mercantil." }
      ]),
      quest_ids: "[]"
    },
    {
      id: "ves",
      name: "Ves",
      title: "Tenente dos Listras Azuis",
      sprite: "ves",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/ves.png",
      map_id: "encruzilhadadopomar",
      x: 420,
      y: 460,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "dialogue",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Ves",
            title: "Tenente dos Listras Azuis",
            avatar: "/sprites_padronizados/ves.png",
            text: "Fique atento. Os soldados de Nilfgaard patrulham as estradas principais, mas nas matas quem manda somos nós.",
            options: [
              { text: "Como posso ajudar a resistência?", action: "goto_page", target: "page_help" },
              { text: "Onde está Vernon Roche?", action: "goto_page", target: "page_roche" },
              { text: "Cuidado por aqui. Até logo.", action: "close" }
            ]
          },
          {
            id: "page_help",
            speaker: "Ves",
            title: "Tenente",
            avatar: "/sprites_padronizados/ves.png",
            text: "Limpe as feras e necrófagos que estão bloqueando nossos comboios de suprimentos na encruzilhada.",
            options: [
              { text: "Pode contar comigo.", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          },
          {
            id: "page_roche",
            speaker: "Ves",
            title: "Tenente",
            avatar: "/sprites_padronizados/ves.png",
            text: "O comandante Roche está logo ali planejando o próximo ataque aos postos avançados.",
            options: [
              { text: "Vou falar com ele.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: "[]",
      quest_ids: JSON.stringify(["quest_blue_stripes_scout"])
    },
    {
      id: "vernonroche",
      name: "Vernon Roche",
      title: "Comandante dos Listras Azuis",
      sprite: "vernonroche",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/vernonroche.png",
      map_id: "encruzilhadadopomar",
      x: 460,
      y: 450,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "quest",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Vernon Roche",
            title: "Comandante dos Listras Azuis",
            avatar: "/sprites_padronizados/vernonroche.png",
            text: "Por uma Teméria livre e soberana. Um patriota faz o que precisa ser feito, não importa o custo.",
            options: [
              { text: "Qual é o plano de batalha?", action: "goto_page", target: "page_plan" },
              { text: "Precisa de uma espada de bruxo?", action: "goto_page", target: "page_contract" },
              { text: "Boa sorte, comandante.", action: "close" }
            ]
          },
          {
            id: "page_plan",
            speaker: "Vernon Roche",
            title: "Comandante",
            avatar: "/sprites_padronizados/vernonroche.png",
            text: "Cortamos as linhas de comunicação do inimigo e retomamos ponto por ponto cada vila e encruzilhada estratégica.",
            options: [
              { text: "Uma estratégia sólida.", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          },
          {
            id: "page_contract",
            speaker: "Vernon Roche",
            title: "Comandante",
            avatar: "/sprites_padronizados/vernonroche.png",
            text: "Sempre há espaço para quem sabe lutar. Mantenha os monstros longe dos nossos feridos e haverá ouro para você.",
            options: [
              { text: "Contrato aceito.", action: "goto_page", target: "page_intro" },
              { text: "Adeus.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: "[]",
      quest_ids: JSON.stringify(["quest_temeria_libre"])
    },
    {
      id: "tomira",
      name: "Tomira",
      title: "Herborista de Pomar Branco",
      sprite: "tomira",
      scale: 0.24,
      facing: "down",
      avatar_url: "/sprites_padronizados/tomira.png",
      map_id: "pomarbranco",
      x: 320,
      y: 400,
      interaction_radius: 65,
      is_active: 1,
      has_collision: 1,
      role_type: "shop",
      behavior: "static",
      dialogue_data: JSON.stringify({
        pages: [
          {
            id: "page_intro",
            speaker: "Tomira",
            title: "Herborista",
            avatar: "/sprites_padronizados/tomira.png",
            text: "Plantas, raízes, infusões e remédios para todas as dores do corpo e da alma. Procura algo em especial, bruxo?",
            options: [
              { text: "Gostaria de ver suas ervas e poções.", action: "open_shop" },
              { text: "Onde encontro espinheiro-cerval?", action: "goto_page", target: "page_buckthorn" },
              { text: "Obrigado, Tomira. Até mais.", action: "close" }
            ]
          },
          {
            id: "page_buckthorn",
            speaker: "Tomira",
            title: "Herborista",
            avatar: "/sprites_padronizados/tomira.png",
            text: "O espinheiro-cerval cresce no fundo do leito do rio, próximo à ponte. Tem um cheiro pungente inconfundível que atrai grifos a léguas de distância.",
            options: [
              { text: "Muito útil. Voltar.", action: "goto_page", target: "page_intro" },
              { text: "Vou procurar.", action: "close" }
            ]
          }
        ]
      }),
      shop_items: JSON.stringify([
        { id: "herb_buckthorn", name: "Espinheiro-cerval Aquático", price: 40, desc: "Erva de cheiro forte usada como isca de predadores alados." },
        { id: "potion_swallow", name: "Elixir da Andorinha", price: 150, desc: "Acelera fortemente a regeneração de vitalidade por 15 segundos." },
        { id: "herb_celandine", name: "Celidônia Fresca", price: 25, desc: "Ingrediente floral alquímico essencial para unguentos curativos." }
      ]),
      quest_ids: JSON.stringify(["quest_beast_of_white_orchard"])
    }
  ];

  for (const n of npcs) {
    await db.execute({
      sql: `INSERT OR REPLACE INTO npcs 
            (id, name, title, sprite, scale, facing, avatar_url, map_id, x, y, interaction_radius, is_active, has_collision, role_type, behavior, dialogue_data, shop_items, quest_ids, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
      args: [
        n.id, n.name, n.title, n.sprite, n.scale, n.facing, n.avatar_url, n.map_id,
        n.x, n.y, n.interaction_radius, n.is_active, n.has_collision, n.role_type,
        n.behavior, n.dialogue_data, n.shop_items, n.quest_ids
      ]
    });
  }

  const all = await db.execute("SELECT id, name, title, sprite, scale, map_id, x, y FROM npcs");
  console.log("All registered NPCs in DB count:", all.rows.length);
  for (const r of all.rows) {
    console.log(` - [${r.id}] ${r.name} (${r.title}) -> Sprite: ${r.sprite}, Scale: ${r.scale}, Map: ${r.map_id}`);
  }
}

main().then(() => process.exit(0)).catch(err => { console.error(err); process.exit(1); });
