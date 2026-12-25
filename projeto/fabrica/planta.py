# Fábrica da loja: monta a planta (leitura) de uma casa térrea padrão médio para um lote.
# Medidas boas e acessíveis (24/12/2026, Eng. Willian: "o tamanho dos cômodos tem que ser acessível, tamanho bom";
# conferido com a média dos projetos reais dele: quarto ~3,2 x 4,0, sala ~3,4 x 4,5, cozinha ~3,3 x 5,0, banheiro ~1,9 x 2,8):
#   corredor 1,20 (cadeira de rodas passa e gira na ponta), porta 0,80+, banheiro social >= 1,70 x 2,60 (giro de 1,50),
#   quarto >= 3,00 x 3,30, suíte >= 3,40 x 3,80, sala >= 3,60 x 4,20, cozinha >= 3,00 x 3,60.
# Planta em 3 faixas (da esquerda para a direita): social (sala, cozinha, lavanderia) | corredor 1,20 | íntima (quartos e banheiros).
# A sala ocupa a faixa social + o corredor na frente; o corredor começa atrás da sala. Varanda gourmet no fundo, na largura da casa.

def r2(v): return round(v + 1e-9, 2)

def montar(fr, prof, quartos=2, suites=0, gourmet=False, escritorio=False, amplo=0.0, alto=False):
    # alto: alto padrão (casa até 15 m de largura, faixa íntima até 5 m, corredor 1,50, varandas maiores)
    # amplo: metros a mais na profundidade de quartos, suítes e sala (versão mais folgada da mesma casa)
    """Devolve (leitura, info) ou None se não cabe com medida boa."""
    if fr < 8.7 and not alto: return montar_estreita(fr, prof, quartos, suites, gourmet, escritorio, amplo)
    # afastamento de 1,50 dos dois lados (janela nas duas laterais); lote estreito: encosta no muro da esquerda
    encosta = fr - 3.0 < 7.6
    Wc = r2(fr - 1.5) if encosta else r2(min(fr - 3.0, 15.0 if alto else 11.0))   # padrão médio: casa até 11 m de largura
    je = (lambda w: []) if encosta else (lambda w: [{'parede': 'esquerda', 'largura': w}])
    C = 1.50 if alto else 1.20
    p = r2(min(5.0 if alto else 4.0, max(3.0, (Wc - C) * 0.5)))   # faixa íntima
    s = r2(Wc - C - p)                           # faixa social
    if s < 3.0 or p < 3.0: return None
    # faixa íntima, da frente para o fundo: (tipo, nome, profundidade, janela)
    lin = []
    q = 1
    nq_simples = quartos - suites
    for i in range(suites):
        nome = 'Suíte' if suites == 1 else f'Suíte {i + 1}'
        lin.append(('suite', nome, r2((3.9 if p < 3.6 else 3.7) + amplo)))
        lin.append(('banheiro', 'Banho suíte' if suites == 1 else f'Banho suíte {i + 1}', 1.8))
    meio = nq_simples // 2 if nq_simples > 1 else nq_simples
    for i in range(nq_simples):
        if i == meio: lin.append(('banheiro', 'Banheiro', 1.9))
        lin.append(('quarto', f'Quarto {q}', r2((3.4 if p >= 3.4 else 3.6) + amplo))); q += 1
    if not any(t == 'banheiro' and n == 'Banheiro' for t, n, _ in lin):
        lin.append(('banheiro', 'Banheiro', 1.9))
    Lp = r2(sum(x[2] for x in lin))
    # faixa social
    lav = 0 if encosta else 2.4                   # lote estreito: lavanderia vai para o fundo, descoberta, e a cozinha ganha janela para ela
    ds = r2((4.4 if Wc >= 9 else 4.2) + amplo)
    coz = r2(Lp - ds - lav)
    extra = []
    if coz < 3.6:                                 # casa curta: estica os quartos para a cozinha ficar boa
        falta = r2(3.6 - coz); qs = [i for i, x in enumerate(lin) if x[0] in ('quarto', 'suite')]
        for i in qs: t, n, d = lin[i]; lin[i] = (t, n, r2(d + falta / len(qs)))
        Lp = r2(Lp + falta); coz = 3.6
    if coz > 5.0:
        sobra = r2(coz - 4.2)
        if not encosta and (escritorio or sobra >= 2.6):
            extra = [('escritorio', 'Escritório', sobra)] if sobra < 3.6 else [('despensa', 'Despensa', 1.6), ('escritorio', 'Escritório', r2(sobra - 1.6))]
            coz = 4.2
        elif encosta:
            ds = r2(ds + max(0, coz - 5.0)); coz = min(coz, 5.0)
        else:
            ds = r2(ds + sobra); coz = 4.2
    vd = (4.5 if alto else 3.2) if gourmet else 2.5
    vf = 2.5 if alto else 1.8                                      # varanda de entrada na frente (porta da sala dá para ela)
    L = r2(vf + Lp + vd)
    # cabe no lote? recuo de frente 5,00 (carro na frente) e quintal de pelo menos 2,50 no fundo
    if 5.0 + L + (4.0 if alto else 2.0 if prof <= 20 else 2.5) > prof: return None
    com = []
    def add(tipo, nome, x, y, l, c, jan):
        com.append({'nome': nome, 'tipo': tipo, 'x': r2(x), 'y': r2(y + vf), 'largura': r2(l), 'comprimento': r2(c),
                    'janelas': jan, 'portas': 1})
    # varanda de entrada
    com.append({'nome': 'Varanda de entrada', 'tipo': 'varanda', 'x': 0, 'y': 0, 'largura': Wc, 'comprimento': vf, 'janelas': [], 'portas': 0})
    # social
    add('sala', 'Sala de estar e jantar', 0, 0, s + C, ds, [{'parede': 'frente', 'largura': 2.0}] + je(1.5))
    y = ds
    add('cozinha', 'Cozinha', 0, y, s, coz, je(1.5)); y += coz
    for t, n, d in extra:
        add(t, n, 0, y, s, d, je(1.2 if t == 'escritorio' else 0.6)); y += d
    if lav: add('lavanderia', 'Lavanderia', 0, y, s, lav, je(1.0))
    else: com[-1 - len(extra)]['janelas'] = [{'parede': 'fundo', 'largura': 1.5}]
    # corredor
    add('circulacao', 'Circulação', s, ds, C, r2(Lp - ds), [])
    com[-1]['portas'] = 2
    # íntima
    y = 0
    for t, n, d in lin:
        jan = [{'parede': 'direita', 'largura': 0.6 if t == 'banheiro' else 1.5}]
        if y == 0 and t != 'banheiro': jan.append({'parede': 'frente', 'largura': 1.5})
        add(t, n, s + C, y, p, d, jan); y = r2(y + d)
    # varanda gourmet no fundo
    if lav:
        add('area_gourmet' if gourmet else 'varanda', 'Varanda gourmet' if gourmet else 'Varanda', 0, Lp, Wc, vd, []); com[-1]['portas'] = 0
    else:
        add('externo', 'Área de serviço', 0, Lp, s, vd, []); com[-1]['portas'] = 0
        add('area_gourmet' if gourmet else 'varanda', 'Varanda gourmet' if gourmet else 'Varanda', s, Lp, Wc - s, vd, []); com[-1]['portas'] = 0
    leitura = {'terreno': {'frente': fr, 'fundo': prof}, 'casa': {'largura': Wc, 'comprimento': L}, 'comodos': com,
               'garagem': {'tem': True, 'vagas': (3 if alto and fr >= 18 else 2) if fr >= 12 else 1, 'coberta': False}, 'recuo_frente': 5.0, 'legivel': True, 'duvidas': []}
    area = r2(sum(c['largura'] * c['comprimento'] for c in com if c['tipo'] not in ('varanda',)))
    info = {'encosta': encosta, 'Wc': Wc, 'L': L, 'area': area, 'banheiros': suites + 1}
    return leitura, info


def montar_estreita(fr, prof, quartos=2, suites=0, gourmet=False, escritorio=False, amplo=0.0):
    """Lote estreito (6 a 8,5 m de frente): casa encostada no muro da esquerda, 1,50 livre na direita (janelas).
    Frente para o fundo: varanda, sala e cozinha na largura toda; depois corredor de 1,20 na esquerda e os quartos e
    banheiros na direita; área de serviço coberta no fundo, na largura toda."""
    Wc = r2(fr - 1.5); C = 1.20; p = r2(Wc - C)
    if p < 3.2: return None
    vf, ds, coz = 1.5, r2(3.6 + amplo), 3.0 if Wc < 5 else 3.2
    dq = r2((3.3 if p < 4.0 else 3.0) + amplo)
    lin = []
    for i in range(suites):
        lin.append(('suite', 'Suíte' if suites == 1 else f'Suíte {i + 1}', r2(dq + 0.4)))
        lin.append(('banheiro', 'Banho suíte' if suites == 1 else f'Banho suíte {i + 1}', 1.8))
    q = 1; ns = quartos - suites; meio = ns // 2 if ns > 1 else ns
    for i in range(ns):
        if i == meio: lin.append(('banheiro', 'Banheiro', 1.8))
        lin.append(('quarto', f'Quarto {q}', dq)); q += 1
    if not any(n == 'Banheiro' for _, n, _ in lin): lin.append(('banheiro', 'Banheiro', 1.8))
    if escritorio: lin.append(('escritorio', 'Escritório', 2.6))
    Lp = r2(sum(x[2] for x in lin))
    vd = 2.6 if gourmet else 2.0
    L = r2(vf + ds + coz + Lp + vd)
    if 5.0 + L + 1.5 > prof: return None
    com = []
    def add(tipo, nome, x, y, l, c, jan, portas=1):
        com.append({'nome': nome, 'tipo': tipo, 'x': r2(x), 'y': r2(y), 'largura': r2(l), 'comprimento': r2(c), 'janelas': jan, 'portas': portas})
    add('varanda', 'Varanda de entrada', 0, 0, Wc, vf, [], 0)
    add('sala', 'Sala de estar e jantar', 0, vf, Wc, ds, [{'parede': 'frente', 'largura': 1.5}, {'parede': 'direita', 'largura': 1.5}])
    y = r2(vf + ds)
    add('cozinha', 'Cozinha', 0, y, Wc, coz, [{'parede': 'direita', 'largura': 1.5}]); y = r2(y + coz)
    add('circulacao', 'Circulação', 0, y, C, Lp, [], 2)
    for t, n, d in lin:
        add(t, n, C, y, p, d, [{'parede': 'direita', 'largura': 0.6 if t == 'banheiro' else 1.5}]); y = r2(y + d)
    if gourmet:
        add('area_gourmet', 'Varanda gourmet e serviço', 0, y, Wc, vd, [], 0)
    else:
        add('lavanderia', 'Área de serviço', 0, y, Wc, vd, [{'parede': 'fundo', 'largura': 1.0}], 0)
    leitura = {'terreno': {'frente': fr, 'fundo': prof}, 'casa': {'largura': Wc, 'comprimento': L}, 'comodos': com,
               'garagem': {'tem': True, 'vagas': 1, 'coberta': False}, 'recuo_frente': 5.0, 'legivel': True, 'duvidas': []}
    area = r2(sum(c['largura'] * c['comprimento'] for c in com))
    return leitura, {'encosta': True, 'Wc': Wc, 'L': L, 'area': area, 'banheiros': suites + 1}


def montar_galpao(fr, prof, W, C, completo=False):
    """Galpão comercial/industrial de estrutura metálica: bloco de apoio na frente (escritório, banheiros e, no completo,
    recepção e copa) e o vão livre do galpão atrás. Recuo de frente 5,00 (vagas) e afastamentos laterais iguais."""
    if W > fr - 3 or 5.0 + C + 3.0 > prof: return None
    fb = 4.0  # fundo do bloco de apoio
    com = []
    def add(tipo, nome, x, y, l, c, jan, portas=1):
        com.append({'nome': nome, 'tipo': tipo, 'x': r2(x), 'y': r2(y), 'largura': r2(l), 'comprimento': r2(c), 'janelas': jan, 'portas': portas})
    x = 0
    if completo:
        partes = [('sala', 'Recepção', 4.0), ('escritorio', 'Escritório', 3.5), ('cozinha', 'Copa', 3.0), ('banheiro', 'Banheiro', 2.0), ('banheiro', 'Banheiro PNE', 2.0)]
    else:
        partes = [('sala', 'Recepção', 4.0), ('escritorio', 'Escritório', 3.5), ('banheiro', 'Banheiro', 2.0), ('banheiro', 'Banheiro PNE', 2.0)]
    tot = sum(p[2] for p in partes)
    if tot > W: return None
    k = W / tot
    for i, (t, n, l) in enumerate(partes):
        l = r2(W - x) if i == len(partes) - 1 else r2(l * k)
        add(t, n, x, 0, l, fb, [{'parede': 'frente', 'largura': 0.6 if t == 'banheiro' else 1.5}], [] if i == 0 else 1); x = r2(x + l)
    lat = [{'parede': 'esquerda', 'largura': 3.0}, {'parede': 'direita', 'largura': 3.0}]
    add('galpao', 'Galpão', 0, fb, W, r2(C - fb), lat + ([{'parede': 'fundo', 'largura': 3.0}] if C >= 25 else []), 2)
    leitura = {'terreno': {'frente': fr, 'fundo': prof}, 'casa': {'largura': W, 'comprimento': C}, 'comodos': com,
               'garagem': {'tem': True, 'vagas': 2 if fr < 20 else 4, 'coberta': False}, 'recuo_frente': 5.0, 'legivel': True, 'duvidas': []}
    return leitura, {'encosta': False, 'Wc': W, 'L': C, 'area': r2(W * C), 'banheiros': 2}
