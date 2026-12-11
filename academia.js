// Academia: calculadora de calorias do dia (tabela TACO) e cálculo do IMC (faixas da OMS).
// Usada na loja (#/academia) e nas páginas próprias (/academia/, /academia/calorias/, /academia/imc/, /academia/calorias/<alimento>/).
// Não monta dieta nem cardápio: só soma o que a pessoa escolheu e mostra o IMC.
(function () {
const GRUPOS = [["cereais", "Arroz, pães e massas"], ["raizes", "Batatas e raízes"], ["verduras", "Verduras e legumes"], ["frutas", "Frutas"], ["carnes", "Carne de boi e de porco"], ["frango", "Frango"], ["peixes", "Peixes e frutos do mar"], ["ovos", "Ovos"], ["leite", "Leite, iogurte e queijos"], ["graos", "Feijões, grãos e castanhas"], ["gorduras", "Óleos e gorduras"], ["doces", "Doces e bebidas"], ["pratos", "Pratos e salgados"]];
// [slug, nome, grupo, kcal, proteína g, carboidrato g, gordura g, fibra g, porção, gramas da porção, nº na TACO, nome na TACO] — valores por 100 g
const ALIMENTOS = [
  ["arroz-branco-cozido", "Arroz branco cozido", "cereais", 128, 2.5, 28.1, 0.2, 1.6, "colher de sopa cheia", 25, 3, "Arroz, tipo 1, cozido"],
  ["arroz-integral-cozido", "Arroz integral cozido", "cereais", 124, 2.6, 25.8, 1.0, 2.7, "colher de sopa cheia", 25, 1, "Arroz, integral, cozido"],
  ["pao-frances", "Pão francês", "cereais", 300, 8.0, 58.6, 3.1, 2.3, "unidade", 50, 53, "Pão, trigo, francês"],
  ["pao-de-forma-integral", "Pão de forma integral", "cereais", 253, 9.4, 49.9, 3.7, 6.9, "fatia", 25, 52, "Pão, trigo, forma, integral"],
  ["pao-de-queijo", "Pão de queijo assado", "cereais", 363, 5.1, 34.2, 24.6, 0.6, "unidade média", 30, 140, "Pão, de queijo, assado"],
  ["aveia-em-flocos", "Aveia em flocos", "cereais", 394, 13.9, 66.6, 8.5, 9.1, "colher de sopa", 15, 7, "Aveia, flocos, crua"],
  ["macarrao-cru", "Macarrão (pesado cru)", "cereais", 371, 10.0, 77.9, 1.3, 2.9, "porção crua", 80, 40, "Macarrão, trigo, cru"],
  ["macarrao-instantaneo", "Macarrão instantâneo", "cereais", 436, 8.8, 62.4, 17.2, 5.6, "pacote", 80, 39, "Macarrão, instantâneo"],
  ["cuscuz-de-milho", "Cuscuz de milho cozido", "cereais", 113, 2.2, 25.3, 0.7, 2.1, "pedaço", 100, 533, "Cuscuz, de milho, cozido com sal"],
  ["goma-de-tapioca", "Goma de tapioca (fécula de mandioca)", "cereais", 331, 0.5, 81.1, 0.3, 0.6, "colher de sopa", 15, 124, "Fécula, de mandioca"],
  ["tapioca-com-manteiga", "Tapioca com manteiga", "cereais", 348, 0.1, 63.6, 10.9, 0.0, null, null, 551, "Tapioca, com manteiga"],
  ["farofa-pronta", "Farofa de mandioca temperada", "cereais", 406, 2.1, 80.3, 9.1, 7.8, "colher de sopa", 15, 131, "Mandioca, farofa, temperada"],
  ["milho-verde-enlatado", "Milho verde em lata", "cereais", 98, 3.2, 17.1, 2.4, 4.6, "colher de sopa", 20, 45, "Milho, verde, enlatado, drenado"],
  ["cereal-de-milho", "Cereal matinal de milho", "cereais", 365, 7.2, 83.8, 1.0, 4.1, "xícara", 30, 25, "Cereal matinal, milho"],
  ["biscoito-recheado", "Biscoito recheado de chocolate", "cereais", 472, 6.4, 70.5, 19.6, 3.0, "unidade", 13, 9, "Biscoito, doce, recheado com chocolate"],
  ["batata-doce-cozida", "Batata-doce cozida", "raizes", 77, 0.6, 18.4, 0.1, 2.2, "pedaço médio", 100, 88, "Batata, doce, cozida"],
  ["batata-inglesa-cozida", "Batata inglesa cozida", "raizes", 52, 1.2, 11.9, 0.0, 1.3, "unidade média", 130, 91, "Batata, inglesa, cozida"],
  ["batata-frita", "Batata frita", "raizes", 267, 5.0, 35.6, 13.1, 8.1, "porção pequena", 80, 93, "Batata, inglesa, frita"],
  ["mandioca-cozida", "Mandioca cozida", "raizes", 125, 0.6, 30.1, 0.3, 1.6, "pedaço", 100, 129, "Mandioca, cozida"],
  ["batata-baroa-cozida", "Mandioquinha (batata-baroa) cozida", "raizes", 80, 0.9, 18.9, 0.2, 1.8, "unidade", 80, 86, "Batata, baroa, cozida"],
  ["alface", "Alface crespa", "verduras", 11, 1.3, 1.7, 0.2, 1.8, "prato raso", 50, 78, "Alface, crespa, crua"],
  ["tomate", "Tomate", "verduras", 15, 1.1, 3.1, 0.2, 1.2, "unidade média", 100, 157, "Tomate, com semente, cru"],
  ["cenoura-crua", "Cenoura crua", "verduras", 34, 1.3, 7.7, 0.2, 3.2, "colher de sopa ralada", 12, 110, "Cenoura, crua"],
  ["brocolis-cozido", "Brócolis cozido", "verduras", 25, 2.1, 4.4, 0.5, 3.4, "xícara", 90, 100, "Brócolis, cozido"],
  ["beterraba-cozida", "Beterraba cozida", "verduras", 32, 1.3, 7.2, 0.1, 1.9, "colher de sopa", 20, 97, "Beterraba, cozida"],
  ["pepino", "Pepino cru", "verduras", 10, 0.9, 2.0, 0.0, 1.1, "unidade média", 150, 142, "Pepino, cru"],
  ["cebola", "Cebola crua", "verduras", 39, 1.7, 8.9, 0.1, 2.2, "unidade média", 100, 107, "Cebola, crua"],
  ["couve-refogada", "Couve refogada", "verduras", 90, 1.7, 8.7, 6.6, 5.7, "colher de sopa", 20, 116, "Couve, manteiga, refogada"],
  ["abobora-cozida", "Abóbora cabotiá cozida", "verduras", 48, 1.4, 10.8, 0.7, 2.5, "colher de sopa", 30, 64, "Abóbora, cabotian, cozida"],
  ["couve-flor-cozida", "Couve-flor cozida", "verduras", 19, 1.2, 3.9, 0.3, 2.1, "ramo", 30, 118, "Couve-flor, cozida"],
  ["banana-prata", "Banana prata", "frutas", 98, 1.3, 26.0, 0.1, 2.0, "unidade média", 70, 182, "Banana, prata, crua"],
  ["banana-nanica", "Banana nanica", "frutas", 92, 1.4, 23.8, 0.1, 1.9, "unidade média", 100, 179, "Banana, nanica, crua"],
  ["maca", "Maçã Fuji com casca", "frutas", 56, 0.3, 15.2, 0.0, 1.3, "unidade média", 130, 222, "Maçã, Fuji, com casca, crua"],
  ["laranja", "Laranja pera", "frutas", 37, 1.0, 8.9, 0.1, 0.8, "unidade média", 140, 214, "Laranja, pêra, crua"],
  ["mamao-formosa", "Mamão formosa", "frutas", 45, 0.8, 11.6, 0.1, 1.8, "fatia", 150, 225, "Mamão, Formosa, cru"],
  ["mamao-papaia", "Mamão papaia", "frutas", 40, 0.5, 10.4, 0.1, 1.0, "metade", 150, 226, "Mamão, Papaia, cru"],
  ["manga", "Manga Tommy", "frutas", 51, 0.9, 12.8, 0.2, 2.1, "unidade média", 300, 231, "Manga, Tommy Atkins, crua"],
  ["melancia", "Melancia", "frutas", 33, 0.9, 8.1, 0.0, 0.1, "fatia média", 200, 235, "Melancia, crua"],
  ["morango", "Morango", "frutas", 30, 0.9, 6.8, 0.3, 1.7, "unidade", 12, 239, "Morango, cru"],
  ["uva", "Uva Itália", "frutas", 53, 0.7, 13.6, 0.2, 0.9, "10 uvas", 80, 256, "Uva, Itália, crua"],
  ["abacaxi", "Abacaxi", "frutas", 48, 0.9, 12.3, 0.1, 1.0, "fatia", 75, 164, "Abacaxi, cru"],
  ["abacate", "Abacate", "frutas", 96, 1.2, 6.0, 8.4, 6.3, "colher de sopa", 30, 163, "Abacate, cru"],
  ["goiaba", "Goiaba vermelha", "frutas", 54, 1.1, 13.0, 0.4, 6.2, "unidade média", 170, 200, "Goiaba, vermelha, com casca, crua"],
  ["melao", "Melão", "frutas", 29, 0.7, 7.5, 0.0, 0.3, "fatia", 115, 236, "Melão, cru"],
  ["suco-de-laranja", "Suco de laranja natural", "frutas", 33, 0.7, 7.6, 0.1, 0.0, "copo de 200 ml", 200, 215, "Laranja, pêra, suco"],
  ["patinho-grelhado", "Patinho grelhado", "carnes", 219, 35.9, 0.0, 7.3, 0, "bife médio", 100, 377, "Carne, bovina, patinho, sem gordura, grelhado"],
  ["carne-moida", "Carne moída (acém) cozida", "carnes", 212, 26.7, 0.0, 10.9, 0, "colher de sopa", 25, 326, "Carne, bovina, acém, moído, cozido"],
  ["alcatra-grelhada", "Alcatra grelhada", "carnes", 241, 31.9, 0.0, 11.6, 0, "bife médio", 100, 370, "Carne, bovina, miolo de alcatra, sem gordura, grelhado"],
  ["picanha-grelhada", "Picanha com gordura grelhada", "carnes", 289, 26.4, 0.0, 19.5, 0, "fatia", 100, 381, "Carne, bovina, picanha, com gordura, grelhada"],
  ["contra-file-grelhado", "Contrafilé sem gordura grelhado", "carnes", 194, 35.9, 0.0, 4.5, 0, "bife médio", 100, 346, "Carne, bovina, contra-filé, sem gordura, grelhado"],
  ["file-mignon-grelhado", "Filé-mignon grelhado", "carnes", 220, 32.8, 0.0, 8.8, 0, "medalhão", 100, 358, "Carne, bovina, filé mingnon, sem gordura, grelhado"],
  ["musculo-cozido", "Músculo cozido", "carnes", 194, 31.2, 0.0, 6.7, 0, "pedaço", 100, 371, "Carne, bovina, músculo, sem gordura, cozido"],
  ["lagarto-cozido", "Lagarto cozido", "carnes", 222, 32.9, 0.0, 9.1, 0, "fatia", 100, 363, "Carne, bovina, lagarto, cozido"],
  ["costela-assada", "Costela bovina assada", "carnes", 373, 28.8, 0.0, 27.7, 0, "pedaço", 100, 347, "Carne, bovina, costela, assada"],
  ["figado-grelhado", "Fígado bovino grelhado", "carnes", 225, 29.9, 4.2, 9.0, 0, "bife", 100, 356, "Carne, bovina, fígado, grelhado"],
  ["lombo-de-porco-assado", "Lombo de porco assado", "carnes", 210, 35.7, 0.0, 6.4, 0, "fatia", 100, 432, "Porco, lombo, assado"],
  ["bisteca-de-porco", "Bisteca de porco grelhada", "carnes", 280, 28.9, 0.0, 17.4, 0, "unidade", 100, 429, "Porco, bisteca, grelhada"],
  ["linguica-de-porco", "Linguiça de porco grelhada", "carnes", 296, 23.2, 0.0, 21.9, 0, "gomo", 60, 423, "Lingüiça, porco, grelhada"],
  ["hamburguer-grelhado", "Hambúrguer bovino grelhado", "carnes", 210, 13.2, 11.3, 12.4, 0, "unidade", 90, 417, "Hambúrguer, bovino, grelhado"],
  ["presunto", "Presunto sem capa de gordura", "carnes", 94, 14.3, 2.1, 2.7, 0, "fatia", 15, 439, "Presunto, sem capa de gordura"],
  ["mortadela", "Mortadela", "carnes", 269, 12.0, 5.8, 21.6, 0, "fatia", 15, 424, "Mortadela"],
  ["peito-de-frango-grelhado", "Peito de frango grelhado", "frango", 159, 32.0, 0.0, 2.5, 0, "filé médio", 100, 410, "Frango, peito, sem pele, grelhado"],
  ["peito-de-frango-cozido", "Peito de frango cozido (desfiado)", "frango", 163, 31.5, 0.0, 3.2, 0, "colher de sopa", 25, 408, "Frango, peito, sem pele, cozido"],
  ["coxa-de-frango-assada", "Coxa de frango com pele assada", "frango", 215, 28.5, 0.1, 10.4, 0, "unidade", 100, 396, "Frango, coxa, com pele, assada"],
  ["sobrecoxa-assada", "Sobrecoxa sem pele assada", "frango", 233, 29.2, 0.0, 12.0, 0, "unidade", 100, 413, "Frango, sobrecoxa, sem pele, assada"],
  ["coracao-de-frango", "Coração de frango grelhado", "frango", 207, 22.4, 0.6, 12.1, 0, "unidade", 10, 395, "Frango, coração, grelhado"],
  ["linguica-de-frango", "Linguiça de frango grelhada", "frango", 244, 18.2, 0.0, 18.4, 0, "gomo", 60, 420, "Lingüiça, frango, grelhada"],
  ["file-de-frango-a-milanesa", "Filé de frango à milanesa", "frango", 221, 28.5, 7.5, 7.8, 1.1, "filé", 100, 401, "Frango, filé, à milanesa"],
  ["atum-em-lata", "Atum em lata (em óleo)", "peixes", 166, 26.2, 0.0, 6.0, 0, "lata drenada", 120, 277, "Atum, conserva em óleo"],
  ["sardinha-assada", "Sardinha assada", "peixes", 164, 32.2, 0.0, 3.0, 0, "unidade", 30, 318, "Sardinha, assada"],
  ["sardinha-em-lata", "Sardinha em lata (em óleo)", "peixes", 285, 15.9, 0.0, 24.0, 0, "unidade", 20, 319, "Sardinha, conserva em óleo"],
  ["merluza-assada", "Merluza assada", "peixes", 122, 26.6, 0.0, 0.9, 0, "filé", 100, 301, "Merluza, filé, assado"],
  ["salmao-grelhado", "Salmão grelhado", "peixes", 243, 26.1, 0.0, 14.5, 0, "posta", 100, 317, "Salmão, sem pele, fresco, grelhado"],
  ["pintado-grelhado", "Pintado grelhado", "peixes", 152, 30.8, 0.0, 2.3, 0, "posta", 100, 313, "Pintado, grelhado"],
  ["camarao-cozido", "Camarão cozido", "peixes", 90, 19.0, 0.0, 1.0, 0, "unidade grande", 15, 284, "Camarão, Rio Grande, grande, cozido"],
  ["ovo-cozido", "Ovo cozido", "ovos", 146, 13.3, 0.6, 9.5, 0, "unidade", 50, 488, "Ovo, de galinha, inteiro, cozido/10minutos"],
  ["ovo-frito", "Ovo frito", "ovos", 240, 15.6, 1.2, 18.6, 0, "unidade", 50, 490, "Ovo, de galinha, inteiro, frito"],
  ["clara-de-ovo-cozida", "Clara de ovo cozida", "ovos", 59, 13.4, 0.0, 0.1, 0, "unidade", 30, 486, "Ovo, de galinha, clara, cozida/10minutos"],
  ["ovo-cru", "Ovo cru (para mexido ou omelete)", "ovos", 143, 13.0, 1.6, 8.9, 0, "unidade", 50, 489, "Ovo, de galinha, inteiro, cru"],
  ["ovo-de-codorna", "Ovo de codorna", "ovos", 177, 13.7, 0.8, 12.7, 0, "unidade", 10, 485, "Ovo, de codorna, inteiro, cru"],
  ["omelete-de-queijo", "Omelete de queijo", "ovos", 268, 15.6, 0.4, 22.0, 0, "unidade", 100, 484, "Omelete, de queijo"],
  ["iogurte-natural", "Iogurte natural", "leite", 51, 4.1, 1.9, 3.0, 0, "pote", 170, 448, "Iogurte, natural"],
  ["iogurte-desnatado", "Iogurte natural desnatado", "leite", 41, 3.8, 5.8, 0.3, 0, "pote", 170, 449, "Iogurte, natural, desnatado"],
  ["queijo-minas-frescal", "Queijo minas frescal", "leite", 264, 17.4, 3.2, 20.2, 0, "fatia", 30, 461, "Queijo, minas, frescal"],
  ["mussarela", "Queijo muçarela", "leite", 330, 22.6, 3.0, 25.2, 0, "fatia", 15, 463, "Queijo, mozarela"],
  ["queijo-prato", "Queijo prato", "leite", 360, 22.7, 1.9, 29.1, 0, "fatia", 15, 467, "Queijo, prato"],
  ["requeijao", "Requeijão cremoso", "leite", 257, 9.6, 2.4, 23.4, 0, "colher de sopa", 20, 468, "Queijo, requeijão, cremoso"],
  ["ricota", "Ricota", "leite", 140, 12.6, 3.8, 8.1, 0, "fatia", 30, 469, "Queijo, ricota"],
  ["parmesao", "Queijo parmesão ralado", "leite", 453, 35.6, 1.7, 33.5, 0, "colher de sopa", 5, 464, "Queijo, parmesão"],
  ["leite-em-po-integral", "Leite em pó integral", "leite", 497, 25.4, 39.2, 26.9, 0, "colher de sopa", 15, 459, "Leite, de vaca, integral, pó"],
  ["leite-em-po-desnatado", "Leite em pó desnatado", "leite", 362, 34.7, 53.0, 0.9, 0, "colher de sopa", 15, 456, "Leite, de vaca, desnatado, pó"],
  ["achocolatado-pronto", "Leite achocolatado pronto", "leite", 83, 2.1, 14.2, 2.2, 0.6, "copo de 200 ml", 200, 455, "Leite, de vaca, achocolatado"],
  ["feijao-carioca-cozido", "Feijão carioca cozido", "graos", 76, 4.8, 13.6, 0.5, 8.5, "concha média", 100, 561, "Feijão, carioca, cozido"],
  ["feijao-preto-cozido", "Feijão preto cozido", "graos", 77, 4.5, 14.0, 0.5, 8.4, "concha média", 100, 567, "Feijão, preto, cozido"],
  ["lentilha-cozida", "Lentilha cozida", "graos", 93, 6.3, 16.3, 0.5, 7.9, "concha média", 100, 577, "Lentilha, cozida"],
  ["grao-de-bico-cru", "Grão-de-bico (pesado cru)", "graos", 355, 21.2, 57.9, 5.4, 12.4, "colher de sopa", 15, 575, "Grão-de-bico, cru"],
  ["amendoim-torrado", "Amendoim torrado salgado", "graos", 606, 22.5, 18.7, 54.0, 7.8, "colher de sopa", 15, 558, "Amendoim, torrado, salgado"],
  ["pacoca", "Paçoca de amendoim", "graos", 487, 16.0, 52.4, 26.1, 7.3, "unidade", 20, 579, "Paçoca, amendoim"],
  ["tofu", "Tofu", "graos", 64, 6.6, 2.1, 4.0, 0.8, "fatia", 50, 584, "Soja, queijo (tofu)"],
  ["azeite", "Azeite de oliva", "gorduras", 884, 0, 0, 100.0, 0, "colher de sopa", 13, 260, "Azeite, de oliva, extra virgem"],
  ["oleo-de-soja", "Óleo de soja", "gorduras", 884, 0, 0, 100.0, 0, "colher de sopa", 13, 272, "Óleo, de soja"],
  ["manteiga", "Manteiga com sal", "gorduras", 726, 0.4, 0.1, 82.4, 0, "colher de chá", 5, 261, "Manteiga, com sal"],
  ["margarina", "Margarina com sal", "gorduras", 596, 0.0, 0.0, 67.4, 0, "colher de chá", 5, 263, "Margarina, com óleo hidrogenado, com sal (65% de lipídeos)"],
  ["maionese", "Maionese", "gorduras", 302, 0.6, 7.9, 30.5, 0, "colher de sopa", 12, 524, "Maionese, tradicional com ovos"],
  ["acucar", "Açúcar refinado", "doces", 387, 0.3, 99.5, 0.0, 0, "colher de chá", 5, 494, "Açúcar, refinado"],
  ["mel", "Mel", "doces", 309, 0.0, 84.0, 0.0, 0, "colher de sopa", 20, 507, "Mel, de abelha"],
  ["chocolate-ao-leite", "Chocolate ao leite", "doces", 540, 7.2, 59.6, 30.3, 2.2, "barrinha", 25, 495, "Chocolate, ao leite"],
  ["chocolate-meio-amargo", "Chocolate meio amargo", "doces", 475, 4.9, 62.4, 29.9, 4.9, "barrinha", 25, 498, "Chocolate, meio amargo"],
  ["doce-de-leite", "Doce de leite", "doces", 306, 5.5, 59.5, 6.0, 0, "colher de sopa", 20, 501, "Doce, de leite, cremoso"],
  ["leite-condensado", "Leite condensado", "doces", 313, 7.7, 57.0, 6.7, 0, "colher de sopa", 15, 453, "Leite, condensado"],
  ["refrigerante-cola", "Refrigerante de cola", "doces", 34, 0.0, 8.7, 0.0, 0, "lata de 350 ml", 350, 480, "Refrigerante, tipo cola"],
  ["refrigerante-guarana", "Refrigerante de guaraná", "doces", 39, 0.0, 10.0, 0.0, 0, "lata de 350 ml", 350, 481, "Refrigerante, tipo guaraná"],
  ["cerveja", "Cerveja pilsen", "doces", 41, 0.6, 3.3, 0.0, 0, "lata de 350 ml", 350, 474, "Cerveja, pilsen 2"],
  ["cafe", "Café coado sem açúcar", "doces", 9, 0.7, 1.5, 0.1, 0, "xícara", 50, 471, "Café, infusão 10%"],
  ["feijoada", "Feijoada", "pratos", 117, 8.7, 11.6, 6.5, 5.1, "concha", 150, 540, "Feijoada"],
  ["feijao-tropeiro", "Feijão tropeiro", "pratos", 152, 10.2, 19.6, 6.8, 3.6, "colher de servir", 60, 539, "Feijão tropeiro mineiro"],
  ["estrogonofe-de-carne", "Estrogonofe de carne", "pratos", 173, 15.0, 3.0, 10.8, 0, "colher de servir", 60, 537, "Estrogonofe de carne"],
  ["estrogonofe-de-frango", "Estrogonofe de frango", "pratos", 157, 17.6, 2.6, 8.0, 0, "colher de servir", 60, 538, "Estrogonofe de frango"],
  ["macarrao-a-bolonhesa", "Macarrão à bolonhesa", "pratos", 120, 4.9, 22.5, 0.9, 0.8, "prato raso", 200, 542, "Macarrão, molho bolognesa"],
  ["baiao-de-dois", "Baião de dois", "pratos", 136, 6.2, 20.4, 3.2, 5.1, "colher de servir", 60, 527, "Baião de dois, arroz e feijão-de-corda"],
  ["coxinha", "Coxinha de frango frita", "pratos", 283, 9.6, 34.5, 11.8, 5.0, "unidade", 80, 386, "Coxinha de frango, frita"],
  ["pastel-de-carne", "Pastel de carne frito", "pratos", 388, 10.1, 43.8, 20.1, 1.0, "unidade", 80, 56, "Pastel, de carne, frito"]
];
  const FONTE = 'Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada, NEPA/Unicamp, 2011';
  const AVISO = 'Ferramenta informativa e gratuita. Não substitui nutricionista nem médico, e o site não monta dieta nem cardápio.';
  const LIVROS = ['emagrecer-com-saude', 'marmitas-da-semana', 'demo6'];
  const porSlug = Object.fromEntries(ALIMENTOS.map(a => [a[0], a]));
  const grupoNome = Object.fromEntries(GRUPOS);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const n = (v, d = 0) => isFinite(v) ? Number(v).toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '—';
  const num = v => { v = String(v ?? '').trim().replace(/\s/g, ''); if (!v) return NaN; if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return Number(v); };
  const sem = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const porcao = a => a[8] ? `${a[8]} (${n(a[9])} g)` : '';
  const kcalPorcao = a => a[9] ? Math.round(a[3] * a[9] / 100) : null;

  // ---------- calculadora de calorias do dia ----------
  const CHAVE = 'academia:dia';
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const ler = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (v && v.dia === hoje() && Array.isArray(v.itens)) return v.itens; } catch { } return []; };
  const salvar = itens => { try { localStorage.setItem(CHAVE, JSON.stringify({ dia: hoje(), itens })); } catch { } };

  // opts.linkAlimento(slug) devolve o link da página do alimento (ou null); opts.inicial = slug para já entrar na lista
  function montarCalorias(el, opts = {}) {
    if (!el) return;
    let itens = ler().filter(i => i.c || porSlug[i.s]);
    if (opts.inicial && porSlug[opts.inicial] && !itens.some(i => i.s === opts.inicial)) { const a = porSlug[opts.inicial]; itens.push({ s: a[0], q: a[9] ? 1 : 100, u: a[9] ? 'p' : 'g' }); salvar(itens); }
    el.innerHTML = `<div class="acd-cal">
  <div class="acd-dia" id="acd-dia"><div class="acd-tit">Seu dia</div><div class="acd-tot"></div><div class="acd-itens"></div>
    <div class="acd-acoes"><button type="button" class="acd-bt acd-limpar">Limpar o dia</button></div>
    <p class="acd-mini">A lista fica salva só neste aparelho e zera no dia seguinte.</p></div>
  <div class="acd-busca"><div class="acd-tit">Adicionar alimento</div>
    <input class="acd-q" type="search" placeholder="Busque: ovo, arroz, frango, banana..." autocomplete="off" aria-label="Buscar alimento">
    <div class="acd-res"></div>
    <details class="acd-outro"><summary>Não achou? Adicione pelo rótulo</summary>
      <form class="acd-form-outro"><label>Nome<input name="nome" maxlength="40" placeholder="Ex.: whey, granola, leite"></label>
      <label>Calorias em 100 g ou 100 ml (veja no rótulo)<input name="kcal" inputmode="decimal" placeholder="Ex.: 380"></label>
      <button class="acd-bt acd-forte">Adicionar</button></form></details>
  </div>
  <button type="button" class="acd-barra" hidden><span>Total do dia</span><b></b></button>
</div>`;
    const $ = s => el.querySelector(s);
    const q = $('.acd-q'), res = $('.acd-res'), lista = $('.acd-itens'), tot = $('.acd-tot'), barra = $('.acd-barra');
    const gramas = i => { if (i.c) return i.q; const a = porSlug[i.s]; return i.u === 'p' && a[9] ? i.q * a[9] : i.q; };
    const valores = i => { const g = gramas(i) || 0; if (i.c) return { k: i.k * g / 100, p: 0, c: 0, f: 0 }; const a = porSlug[i.s]; return { k: a[3] * g / 100, p: a[4] * g / 100, c: a[5] * g / 100, f: a[6] * g / 100 }; };
    const linhaRes = a => `<div class="acd-ali"><div><b>${opts.linkAlimento && opts.linkAlimento(a[0]) ? `<a href="${esc(opts.linkAlimento(a[0]))}">${esc(a[1])}</a>` : esc(a[1])}</b>
      <span>${n(a[3])} kcal em 100 g${a[9] ? ` · ${esc(a[8])}: ${n(kcalPorcao(a))} kcal` : ''}</span></div><button type="button" class="acd-add" data-s="${a[0]}" aria-label="Adicionar ${esc(a[1])}">+</button></div>`;
    const busca = () => {
      const t = sem(q.value.trim());
      if (!t) { res.innerHTML = GRUPOS.map(([g, gn]) => `<details class="acd-grupo"><summary>${esc(gn)}</summary>${ALIMENTOS.filter(a => a[2] === g).map(linhaRes).join('')}</details>`).join(''); return; }
      const pal = t.split(/\s+/);
      const ach = ALIMENTOS.filter(a => { const s = sem(a[1] + ' ' + grupoNome[a[2]] + ' ' + a[11]); return pal.every(p => s.includes(p)); });
      res.innerHTML = ach.length ? ach.map(linhaRes).join('') : '<p class="acd-mini">Nada encontrado. Tente outra palavra ou adicione pelo rótulo logo abaixo.</p>';
    };
    const desenha = () => {
      if (!itens.length) { lista.innerHTML = '<p class="acd-mini">Ainda vazio. Busque um alimento abaixo e toque em +.</p>'; }
      else lista.innerHTML = itens.map((i, k) => {
        const a = i.c ? null : porSlug[i.s]; const v = valores(i);
        const un = i.c ? '<span class="acd-un">g ou ml</span>' : `<select class="acd-u" data-k="${k}" aria-label="Medida"><option value="g"${i.u === 'g' ? ' selected' : ''}>gramas</option>${a[9] ? `<option value="p"${i.u === 'p' ? ' selected' : ''}>${esc(porcao(a))}</option>` : ''}</select>`;
        return `<div class="acd-item"><div class="acd-nome">${esc(i.c ? i.n : a[1])}<b>${n(v.k)} kcal</b></div>
          <div class="acd-qtd"><input class="acd-q2" data-k="${k}" inputmode="decimal" value="${esc(String(i.q).replace('.', ','))}" aria-label="Quantidade">${un}<button type="button" class="acd-x" data-k="${k}" aria-label="Tirar">×</button></div></div>`;
      }).join('');
      somar();
    };
    const somar = () => {
      const t = itens.reduce((s, i) => { const v = valores(i); s.k += v.k; s.p += v.p; s.c += v.c; s.f += v.f; return s; }, { k: 0, p: 0, c: 0, f: 0 });
      const temOutro = itens.some(i => i.c);
      tot.innerHTML = `<div class="acd-kcal"><b>${n(t.k)}</b> kcal</div><div class="acd-macro"><span>Proteína <b>${n(t.p)} g</b></span><span>Carboidrato <b>${n(t.c)} g</b></span><span>Gordura <b>${n(t.f)} g</b></span></div>${temOutro ? '<p class="acd-mini">Alimentos do rótulo entram só nas calorias.</p>' : ''}`;
      barra.querySelector('b').textContent = n(t.k) + ' kcal'; barra.hidden = !itens.length;
      el.querySelectorAll('.acd-item').forEach((d, k) => { const b = d.querySelector('.acd-nome b'); if (b && itens[k]) b.textContent = n(valores(itens[k]).k) + ' kcal'; });
    };
    res.addEventListener('click', e => { const b = e.target.closest('.acd-add'); if (!b) return; const a = porSlug[b.dataset.s]; if (!a) return;
      const ja = itens.find(i => i.s === a[0]);
      if (ja) ja.q = Math.round((Number(ja.q) + (ja.u === 'p' ? 1 : (a[9] || 100))) * 10) / 10; else itens.push({ s: a[0], q: a[9] ? 1 : 100, u: a[9] ? 'p' : 'g' });
      salvar(itens); desenha(); b.textContent = '✓'; setTimeout(() => { b.textContent = '+'; }, 900); });
    lista.addEventListener('input', e => { const k = +e.target.dataset.k; if (!itens[k]) return;
      if (e.target.classList.contains('acd-q2')) { const v = num(e.target.value); itens[k].q = isFinite(v) && v >= 0 ? v : 0; salvar(itens); somar(); } });
    lista.addEventListener('change', e => { const k = +e.target.dataset.k; if (!itens[k] || !e.target.classList.contains('acd-u')) return;
      const i = itens[k], a = porSlug[i.s]; const g = gramas(i); i.u = e.target.value; i.q = i.u === 'p' ? Math.round(g / a[9] * 10) / 10 : Math.round(g); salvar(itens); desenha(); });
    lista.addEventListener('click', e => { const b = e.target.closest('.acd-x'); if (!b) return; itens.splice(+b.dataset.k, 1); salvar(itens); desenha(); });
    $('.acd-limpar').addEventListener('click', () => { if (!itens.length || confirm('Limpar todos os alimentos de hoje?')) { itens = []; salvar(itens); desenha(); } });
    $('.acd-form-outro').addEventListener('submit', e => { e.preventDefault(); const f = e.target; const nome = f.elements.nome.value.trim().slice(0, 40); const k = num(f.elements.kcal.value);
      if (!nome || !isFinite(k) || k < 0 || k > 950) { alert('Escreva o nome e as calorias de 100 g (ou 100 ml) como estão no rótulo.'); return; }
      itens.push({ c: 1, n: nome, k, q: 100 }); salvar(itens); f.reset(); desenha(); });
    q.addEventListener('input', busca); barra.addEventListener('click', () => { $('#acd-dia').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    busca(); desenha();
  }

  // ---------- IMC (adultos, faixas da OMS) ----------
  const FAIXAS = [[0, 18.5, 'Abaixo do peso', 'baixo', 'Abaixo'], [18.5, 25, 'Peso normal', 'ok', 'Normal'], [25, 30, 'Sobrepeso', 'alto', 'Acima'], [30, 35, 'Obesidade grau I', 'alto2', 'Acima'], [35, 40, 'Obesidade grau II', 'alto2', 'Acima'], [40, 99, 'Obesidade grau III', 'alto2', 'Acima']];
  const faixa = imc => FAIXAS.find(f => imc >= f[0] && imc < f[1]) || FAIXAS[FAIXAS.length - 1];
  function montarImc(el, opts = {}) {
    if (!el) return;
    let salvo = {}; try { salvo = JSON.parse(localStorage.getItem('academia:imc') || '{}'); } catch { }
    el.innerHTML = `<div class="acd-imc"><form class="acd-imc-form">
  <label>Seu peso<span class="acd-in"><input name="peso" inputmode="decimal" placeholder="Ex.: 72,5" value="${esc(salvo.peso || '')}"><em>kg</em></span></label>
  <label>Sua altura<span class="acd-in"><input name="alt" inputmode="decimal" placeholder="Ex.: 1,75 ou 175" value="${esc(salvo.alt || '')}"><em>m ou cm</em></span></label></form>
  <div class="acd-imc-res" aria-live="polite"></div>
  ${opts.semTabela ? '' : `<table class="acd-tab"><thead><tr><th>IMC</th><th>Faixa (OMS, adultos)</th></tr></thead><tbody>
  <tr><td>Menor que 18,5</td><td>Abaixo do peso</td></tr><tr><td>18,5 a 24,9</td><td>Peso normal</td></tr><tr><td>25 a 29,9</td><td>Sobrepeso</td></tr>
  <tr><td>30 a 34,9</td><td>Obesidade grau I</td></tr><tr><td>35 a 39,9</td><td>Obesidade grau II</td></tr><tr><td>40 ou mais</td><td>Obesidade grau III</td></tr></tbody></table>`}
  ${opts.semTabela ? '' : `<p class="acd-mini">O IMC é o peso dividido pela altura ao quadrado. Vale para adultos de 20 anos ou mais. Não serve para crianças, adolescentes e gestantes. Quem treina e tem muito músculo pode dar IMC alto sem ter gordura em excesso, porque a conta não separa músculo de gordura.</p>`}</div>`;
    const f = el.querySelector('form'), res = el.querySelector('.acd-imc-res');
    const conta = () => {
      const p = num(f.elements.peso.value); let h = num(f.elements.alt.value); if (h > 3) h = h / 100;
      try { localStorage.setItem('academia:imc', JSON.stringify({ peso: f.elements.peso.value, alt: f.elements.alt.value })); } catch { }
      if (!f.elements.peso.value.trim() || !f.elements.alt.value.trim()) { res.innerHTML = '<p class="acd-mini">Digite o peso e a altura para ver o resultado.</p>'; return; }
      if (!(p >= 20 && p <= 400) || !(h >= 0.9 && h <= 2.6)) { res.innerHTML = '<p class="acd-erro">Confira os números: peso em kg (ex.: 72,5) e altura em metros (1,75) ou centímetros (175).</p>'; return; }
      const imc = p / (h * h), fx = faixa(imc); const pos = Math.max(0, Math.min(100, (imc - 15) / 25 * 100));
      res.innerHTML = `<div class="acd-imc-num ${fx[3]}"><span>Seu IMC</span><b>${n(imc, 1)}</b><em>${esc(fx[2])}</em></div>
        <div class="acd-imc-barra" aria-hidden="true"><i style="left:${pos}%"></i></div><div class="acd-imc-leg"><span>Abaixo</span><span>Normal</span><span>Acima</span></div>
        <p>Para ${h.toFixed(2).replace('.', ',')} m de altura, a faixa normal da OMS vai de <b>${n(18.5 * h * h, 1)} kg</b> a <b>${n(24.9 * h * h, 1)} kg</b>.</p>`;
    };
    f.addEventListener('input', conta); f.addEventListener('submit', e => { e.preventDefault(); conta(); }); conta();
  }

  const CSS = `.acd-cal{display:grid;gap:16px}@media(min-width:820px){.acd-cal{grid-template-columns:1fr 1fr;align-items:start}.acd-dia{position:sticky;top:12px;order:2}.acd-busca{order:1}}
.acd-dia,.acd-busca,.acd-imc{background:rgba(127,127,127,.08);border:1px solid rgba(127,127,127,.22);border-radius:16px;padding:16px}
.acd-tit{font-weight:800;font-size:1.1rem;margin:0 0 10px}.acd-mini{font-size:.82rem;opacity:.75;margin:8px 0 0}
.acd-kcal{font-size:1rem}.acd-kcal b{font-size:2.2rem;line-height:1.1}.acd-macro{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:.88rem;margin:6px 0 12px;opacity:.9}
.acd-item{display:grid;gap:6px;padding:10px 0;border-top:1px solid rgba(127,127,127,.22)}.acd-nome{display:flex;justify-content:space-between;gap:10px;font-weight:600}.acd-nome b{white-space:nowrap}
.acd-qtd{display:flex;gap:8px;align-items:center}.acd-qtd input{width:76px;font-size:1rem;padding:8px 10px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit}
.acd-qtd select{flex:1;min-width:0;font-size:.92rem;padding:8px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit}.acd-qtd select option{color:#111}.acd-un{flex:1;font-size:.88rem;opacity:.75}
.acd-x{width:38px;height:38px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;font-size:1.3rem;cursor:pointer}
.acd-q{width:100%;font-size:1.05rem;padding:12px 14px;border-radius:12px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;box-sizing:border-box}
.acd-res{margin-top:10px;display:grid;gap:4px}.acd-grupo{border-top:1px solid rgba(127,127,127,.22)}.acd-grupo summary{cursor:pointer;font-weight:700;padding:11px 2px}
.acd-ali{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 2px}.acd-ali b{display:block;font-weight:600}.acd-ali b a{color:inherit;text-decoration:underline;text-decoration-color:rgba(127,127,127,.5)}.acd-ali span{font-size:.84rem;opacity:.75}
.acd-add{flex:none;width:42px;height:42px;border-radius:12px;border:0;background:#1f8a52;color:#fff;font-size:1.4rem;font-weight:700;cursor:pointer}
.acd-bt{padding:10px 14px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;font-weight:600;cursor:pointer}.acd-forte{background:#1f8a52;border-color:#1f8a52;color:#fff}
.acd-acoes{margin-top:10px}.acd-outro{margin-top:12px}.acd-outro summary{cursor:pointer;font-weight:600}.acd-form-outro{display:grid;gap:10px;margin-top:10px}.acd-form-outro label{display:grid;gap:4px;font-size:.9rem}
.acd-form-outro input,.acd-in input{font-size:1rem;padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;min-width:0}
.acd-barra{border:0;font:inherit;cursor:pointer;position:fixed;left:12px;right:12px;bottom:12px;z-index:30;display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-radius:14px;background:#1f8a52;color:#fff!important;text-decoration:none!important;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.25)}
@media(min-width:820px){.acd-barra{display:none}}.acd-barra[hidden]{display:none}
.acd-imc-form{display:grid;gap:12px}.acd-imc-form label{display:grid;gap:4px;font-size:.92rem}.acd-in{display:flex;gap:8px;align-items:center}.acd-in input{flex:1;font-size:1.1rem}.acd-in em{font-style:normal;font-size:.82rem;opacity:.7;white-space:nowrap}
.acd-imc-res{margin:16px 0}.acd-imc-num{display:grid;gap:2px;padding:14px 16px;border-radius:14px;background:rgba(127,127,127,.12)}.acd-imc-num span{font-size:.85rem;opacity:.8}.acd-imc-num b{font-size:2.4rem;line-height:1.1}.acd-imc-num em{font-style:normal;font-weight:800;font-size:1.1rem}
.acd-imc-num.ok em{color:#1f8a52}.acd-imc-num.baixo em{color:#2563eb}.acd-imc-num.alto em{color:#c27c0e}.acd-imc-num.alto2 em{color:#d23b3b}
.acd-imc-barra{position:relative;height:12px;border-radius:9px;margin:14px 0 4px;background:linear-gradient(90deg,#2563eb 0 14%,#1f8a52 14% 40%,#e0a21b 40% 60%,#d23b3b 60% 100%)}.acd-imc-barra i{position:absolute;top:-5px;width:4px;height:22px;margin-left:-2px;border-radius:3px;background:currentColor}
.acd-imc-leg{display:flex;font-size:.78rem;opacity:.75;margin-bottom:10px}.acd-imc-leg span{text-align:center}.acd-imc-leg span:nth-child(1){width:14%}.acd-imc-leg span:nth-child(2){width:26%}.acd-imc-leg span:nth-child(3){width:60%}.acd-erro{color:#d23b3b}
.acd-tab{width:100%;border-collapse:collapse;font-size:.9rem;margin-top:8px}.acd-tab th,.acd-tab td{text-align:left;padding:8px 6px;border-bottom:1px solid rgba(127,127,127,.25)}
.acd-aviso{font-size:.88rem;padding:12px 14px;border-radius:12px;border-left:4px solid #e0a21b;background:rgba(224,162,27,.1);margin:14px 0}
.acd-abas{display:flex;gap:8px;margin:0 0 14px}.acd-abas button{flex:1;padding:11px;border-radius:12px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit;font-weight:700;cursor:pointer}.acd-abas button.on{background:#1f8a52;border-color:#1f8a52;color:#fff}`;

  window.Academia = { ALIMENTOS, GRUPOS, FONTE, AVISO, LIVROS, porSlug, montarCalorias, montarImc, CSS, faixa };

  // ---------- aba na loja (#/academia) ----------
  if (typeof R !== 'undefined' && R) {
    const st = document.createElement('style'); st.textContent = CSS + `.acd-pag{max-width:960px;margin:0 auto}.acd-livros{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px;margin-top:10px}.acd-livros a{display:grid;gap:6px;text-decoration:none;color:inherit;font-weight:600;font-size:.88rem}.acd-livros img{width:100%;aspect-ratio:2/3;object-fit:cover;border-radius:8px;background:rgba(127,127,127,.2)}`;
    document.head.appendChild(st);
    R.academia = async (p, aba) => {
      const qual = aba === 'imc' ? 'imc' : 'calorias';
      setTimeout(async () => {
        const box = document.getElementById('acdbox'); if (!box) return;
        const abrir = k => { box.querySelectorAll('.acd-abas button').forEach(b => b.classList.toggle('on', b.dataset.a === k));
          const alvo = box.querySelector('.acd-alvo'); if (k === 'imc') montarImc(alvo); else montarCalorias(alvo, { linkAlimento: s => '/academia/calorias/' + s + '/' }); };
        box.querySelectorAll('.acd-abas button').forEach(b => b.onclick = () => { history.replaceState(null, '', '#/academia/' + b.dataset.a); abrir(b.dataset.a); });
        abrir(qual);
        const lv = document.getElementById('acdlivros'); if (!lv || typeof book !== 'function') return;
        const bs = (await Promise.all(LIVROS.map(id => book(id).catch(() => null)))).filter(b => b && (!b.status || b.status === 'published'));
        lv.innerHTML = bs.map(b => `<a href="#/livro/${esc(b.id)}">${typeof coverSrc === 'function' && coverSrc(b) ? `<img src="${esc(coverSrc(b))}" alt="Capa de ${esc(b.title)}" loading="lazy">` : ''}${esc(b.title)}</a>`).join('');
        if (!bs.length) lv.closest('section').hidden = true;
      }, 0);
      return `<section class="acd-pag"><h1>Academia: calorias e IMC</h1><p class="muted">Some as calorias do que você comeu hoje e calcule o seu IMC. Grátis.</p>
        <div id="acdbox"><div class="acd-abas"><button type="button" data-a="calorias">Calorias do dia</button><button type="button" data-a="imc">Calcular IMC</button></div><div class="acd-alvo"></div></div>
        <p class="acd-aviso">${esc(AVISO)}</p>
        <p class="small muted">Calorias e nutrientes por 100 g: ${esc(FONTE)}. As medidas caseiras (colher, unidade, fatia) são aproximadas. Faixas do IMC: Organização Mundial da Saúde (OMS). <a href="/academia/">Tabela de calorias dos alimentos</a></p>
        <section><h2>Leituras sobre o assunto</h2><div class="acd-livros" id="acdlivros"></div></section></section>`;
    };
  }
})();
