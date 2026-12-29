import zlib
import argparse, base64, json, os, re, socket, subprocess, sys, threading, time, urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
LOJA = os.path.join(RAIZ, 'projeto', 'loja')
URL = 'https://srupdryynsnkqfgzcnqm.supabase.co/functions/v1/loja-fabrica'
PRECO = 69700
CONT_GAL = 'Estudo preliminar em PDF: folha A1 no padrão da prefeitura (planta baixa, implantação com o estacionamento, cortes com pé-direito de 6,00 m, fachada, cobertura, situação, quadros, caixa de recarga e carimbo WF Engenharia), fachada e 3D humanizados e planta humanizada do galpão. PDF para baixar logo após o pagamento.'
LOTES = [(10, 25), (12, 30), (10, 30), (12, 25), (10, 20), (15, 30), (12, 35), (11, 25), (9, 25), (15, 25), (20, 30), (8, 25)]
VARIANTES = [(2, 0, False), (3, 0, False), (2, 1, False), (3, 1, False), (2, 1, True), (3, 1, True), (3, 2, True)]

def br(v, c=2):
    return f'{v:.{c}f}'.replace('.', ',')
LOTES0 = [(6, 25), (6, 30), (7, 25), (7, 30), (8, 25), (8, 30), (6, 35), (7, 35), (8, 35), (8, 20), (7, 20), (6, 20)]
VARIANTES0 = [(1, 0, False, False, 0), (2, 0, False, False, 0), (2, 1, False, False, 0), (3, 0, False, False, 0), (2, 0, True, False, 0), (1, 0, False, False, 0.4), (2, 0, False, False, 0.4), (3, 1, False, False, 0), (2, 0, False, True, 0), (1, 0, True, False, 0)]
LOTES2 = [(10, 35), (11, 30), (12, 40), (13, 30), (14, 30), (15, 35), (16, 30), (9, 30), (10, 40), (12, 20), (15, 40), (18, 30), (13, 25), (14, 35)]
VARIANTES2 = [(2, 0, False, True, 0), (3, 0, False, True, 0), (2, 1, True, True, 0), (3, 1, False, False, 0.4), (3, 1, True, True, 0), (4, 1, True, False, 0), (4, 2, True, False, 0), (3, 2, False, False, 0), (2, 2, True, False, 0), (2, 0, False, False, 0.4), (3, 0, False, False, 0.4), (2, 1, False, False, 0.4), (4, 0, False, False, 0), (4, 1, False, False, 0), (3, 1, True, False, 0.4), (2, 1, True, False, 0.4), (3, 2, True, False, 0.4), (4, 1, True, True, 0), (3, 0, True, False, 0), (2, 0, True, False, 0)]
LOTES_AP = [(15, 30), (15, 35), (15, 40), (16, 35), (18, 35), (18, 40), (20, 30), (20, 35), (20, 40), (22, 40), (25, 40), (25, 50), (30, 50), (17, 40), (20, 50)]
VARIANTES_AP = [(3, 2, True, True, 0.6), (3, 3, True, True, 0.6), (4, 3, True, True, 0.4), (4, 4, True, True, 0.4), (3, 3, True, False, 1.0), (4, 2, True, True, 0.8), (3, 2, True, False, 1.0), (4, 3, True, False, 1.0), (5, 3, True, True, 0.4), (3, 1, True, True, 1.0)]
GALPOES = [(15, 30, 12, 20), (15, 35, 12, 24), (15, 40, 12, 28), (15, 25, 12, 15), (15, 30, 12, 18), (16, 30, 13, 20), (16, 35, 13, 24), (17, 35, 14, 24), (18, 30, 14, 20), (14, 30, 12, 16), (18, 35, 15, 24), (18, 40, 15, 30), (20, 30, 15, 20), (20, 40, 15, 28), (20, 40, 16, 30), (22, 40, 18, 28), (25, 40, 20, 25), (20, 35, 15, 24), (16, 25, 13, 16), (18, 25, 15, 16)]

def catalogo():
    out, vistos = ([], set())
    f = os.path.join(LOJA, 'paletas.json')
    na_loja = set(json.load(open(f))) if os.path.exists(f) else set()  # 28/12/2026: casa que já está na loja nunca some do catálogo

    def poe(fr, pr, q, s, g, esc=False, amp=0.0, ap=False):
        id_ = ('fab-ap-' if ap else 'fab-') + f'{fr}x{pr}-{q}q' + (f'-{s}s' if s else '') + ('-g' if g else '') + ('-e' if esc else '') + ('-a' if amp else '')
        # 28/12/2026: planta variada (espelhada, suíte no fundo...) revezando na ordem da loja, junto com as cores e o muro
        try:
            m = montar(fr, pr, q, s, gourmet=g, escritorio=esc, amplo=amp, alto=ap, variante=variante_de(id_))
        except TypeError:
            m = montar(fr, pr, q, s, gourmet=g, escritorio=esc, amplo=amp, alto=ap)
        if not m:
            return
        chave = json.dumps(m[0]['comodos'], sort_keys=True) + str(fr)
        if id_ in vistos or (chave in vistos and id_ not in na_loja):
            return
        vistos.update([id_, chave])
        out.append({'id': id_, 'fr': fr, 'pr': pr, 'q': q, 's': s, 'g': g, 'e': esc, 'a': amp, 'ap': ap, 'leitura': m[0], 'info': m[1]})
    for fr, pr in LOTES:
        for q, s, g in VARIANTES:
            poe(fr, pr, q, s, g)
    for fr, pr in LOTES0:
        for q, s, g, esc, amp in VARIANTES0:
            poe(fr, pr, q, s, g, esc, amp)
    for fr, pr in LOTES2 + LOTES:
        for q, s, g, esc, amp in VARIANTES2:
            poe(fr, pr, q, s, g, esc, amp)
    for fr, pr in LOTES_AP:
        for q, s, g, esc, amp in VARIANTES_AP:
            poe(fr, pr, q, s, g, esc, amp, True)
    for fr, pr, W, C in GALPOES:
        for comp in (False,):  # 25/12/2026 (Eng. Willian): galpão é só galpão, escritório e banheiro (sem a versão com copa)
            m = montar_galpao(fr, pr, W, C, comp)
            if m:
                out.append({'id': f'fab-gal-{W}x{C}-lote-{fr}x{pr}' + ('-c' if comp else ''), 'fr': fr, 'pr': pr, 'q': 0, 's': 0, 'g': False, 'gal': True, 'comp': comp, 'W': W, 'C': C, 'leitura': m[0], 'info': m[1]})
    return out

def preco(id_, area):
    # 29/12/2026 (Eng. Willian): "galpão 5.000, kitnet 8.000 e casa 3.000"
    if id_.startswith('fab-gal-'):
        return 500000
    return 300000

def acesso():
    f = os.environ.get('FABRICA_TOKEN_FILE')
    if f and os.path.exists(f):
        return {'token': open(f).read().strip()}
    u, t = (os.environ.get('ACTIONS_ID_TOKEN_REQUEST_URL'), os.environ.get('ACTIONS_ID_TOKEN_REQUEST_TOKEN'))
    if not (u and t):
        sys.exit('sem acesso: rode no GitHub Actions (id-token: write) ou defina FABRICA_TOKEN_FILE')
    r = urllib.request.urlopen(urllib.request.Request(u + '&audience=loja-fabrica', headers={'Authorization': 'Bearer ' + t}), timeout=30)
    return {'oidc': json.load(r)['value']}

def chamar(corpo, tent=4):
    for k in range(tent):
        try:
            b = json.dumps({**acesso(), **corpo}).encode()
            return json.load(urllib.request.urlopen(urllib.request.Request(URL, b, {'Content-Type': 'application/json'}), timeout=180))
        except Exception as e:
            print('  servidor:', e, '(tentando de novo)' if k < tent - 1 else '')
            time.sleep(5 * (k + 1))
    raise RuntimeError('servidor não respondeu')

PUBK = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ'  # chave pública do site (só lê o que a loja já mostra)
CAMPOS = ['titulo', 'resumo', 'descricao', 'area', 'terreno', 'lote', 'quartos', 'suites', 'banheiros', 'vagas', 'tipo', 'preco_cents', 'capa', 'imagens', 'conteudo', 'publicado', 'ordem']

def gravar_planta(c):
    """28/12/2026: grava no servidor a planta do catálogo (a mesma das fotos e folhas) para o PDF e o DXF de quem comprar."""
    at = chamar({'acao': 'ler', 'id': c['id']})
    if at.get('leitura') is None or at.get('leitura') == c['leitura']:
        return False
    u = URL.split('/functions/')[0] + '/rest/v1/projetos_loja?select=*&id=eq.' + c['id']
    row = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'apikey': PUBK, 'Authorization': 'Bearer ' + PUBK}), timeout=60))
    if not row:
        return False
    item = {'id': c['id'], **{k: row[0][k] for k in CAMPOS if k in row[0]}}
    return bool(chamar({'acao': 'publicar', 'item': item, 'dados': at.get('dados') or dados_de(c), 'leitura': c['leitura']}).get('ok'))

def carregar_planta():
    global montar, montar_galpao
    if os.environ.get('PLANTA_LOCAL'):
        fonte = open(os.environ['PLANTA_LOCAL']).read()
    else:
        fonte = None
        for k in range(4):
            try:
                r = urllib.request.Request(URL.replace('loja-fabrica', 'fabrica-planta'), json.dumps(acesso()).encode(), {'Content-Type': 'application/json'})
                fonte = json.load(urllib.request.urlopen(r, timeout=60))['fonte']
                break
            except Exception as e:
                print('  planta:', type(e).__name__, '(tentando de novo)')
                time.sleep(5 * (k + 1))
        if not fonte:
            sys.exit('nao consegui carregar a planta')
    m = {}
    exec(compile(fonte, 'planta', 'exec'), m)
    montar, montar_galpao = (m['montar'], m['montar_galpao'])

def dados_de(c):
    le = c['leitura']
    return {'testada': c['fr'], 'fundo': c['fr'], 'lado_esq': c['pr'], 'lado_dir': c['pr'], 'area_lote': c['fr'] * c['pr'], 'quartos': c['q'], 'suites': c['s'], 'vagas': le['garagem']['vagas'], 'garagem': 'descoberta', 'titulo': titulo(c), **({'tipo': 'galpao', 'obra': 'GALPÃO COMERCIAL'} if c.get('gal') else {})}

def titulo(c):
    if c.get('gal'):
        return f"Projeto arquitetônico de galpão comercial {c['W']} x {c['C']} m com escritório e banheiro · lote {c['fr']}x{c['pr']}"
    q, s = (c['q'], c['s'])
    # 29/12/2026 (Eng. Willian): "A pessoa não vai estar comprando casa, vai estar comprando o projeto arquitetônico"
    t = f'Casa térrea {q} quarto' + ('s' if q > 1 else '') + (f" ({s} suíte{('s' if s > 1 else '')})" if s else '')
    if c['g']:
        t += ' com varanda gourmet'
    if c.get('e'):
        t += ' e escritório' if c['g'] else ' com escritório'
    if c.get('ap'):
        t = t.replace('Casa térrea', 'Casa térrea alto padrão')
    elif c.get('a'):
        t = t.replace('Casa térrea', 'Casa térrea ampla')
    t = t.replace('Casa térrea ampla', 'Projeto arquitetônico residencial térreo amplo').replace('Casa térrea', 'Projeto arquitetônico residencial térreo')
    return t + f" · lote {c['fr']}x{c['pr']}"

def texto(c, area):
    if c.get('gal'):
        resumo = f"Galpão de {br(area, 0)} m², lote {c['fr']} x {c['pr']} m"
        desc = f"Projeto arquitetônico de galpão comercial com {br(area, 2)} m² de área construída ({c['W']} x {c['C']} m) para lote de {c['fr']} x {c['pr']} m: só o galpão, com pé-direito livre de 6,00 m e porta de enrolar de aço na frente, o escritório com fachada de vidro e o banheiro acessível. Sem casa junto e sem muro na frente: a fachada é a entrada, com {c['leitura']['garagem']['vagas']} vagas de estacionamento no recuo, calçada com rampa, lixeira e caixa de recarga." + ' ESTUDO PRELIMINAR: não é projeto aprovado nem projeto executivo e não serve, sozinho, para construir. ' + 'Para aprovar e construir, um engenheiro ou arquiteto habilitado analisa, adapta ao seu lote e à sua cidade e assina a ART/RRT, contratada à parte. ' + 'Não inclui projetos estrutural, elétrico e hidrossanitário nem a verificação completa de acessibilidade (NBR 9050).'
        return (resumo, desc)
    q, s, g, le = (c['q'], c['s'], c['g'], c['leitura'])
    nomes = {x['nome']: x for x in le['comodos']}

    def med(n):
        x = nomes.get(n)
        return f"{br(x['largura'])} x {br(x['comprimento'])} m" if x else ''
    vag = le['garagem']['vagas']
    partes = ['sala de estar e jantar', 'cozinha', f'{q} quarto' + ('s' if q > 1 else '') + (f" ({s} suíte{('s' if s > 1 else '')})" if s else ''), f"{s + 1} banheiro{('s' if s else '')}", 'lavanderia' if 'Lavanderia' in nomes else 'área de serviço', 'varanda gourmet' if g else '' if c['fr'] < 8.7 else 'varanda no fundo', 'varanda de entrada', f"{vag} vaga{('s' if vag > 1 else '')} na frente"]
    if 'Escritório' in nomes:
        partes.insert(3, 'escritório')
    partes = [x for x in partes if x]
    resumo = f'{q} quarto' + ('s' if q > 1 else '') + (f", {s} suíte{('s' if s > 1 else '')}" if s else '') + f", {br(area, 0)} m², lote {c['fr']} x {c['pr']} m"
    desc = f"Projeto arquitetônico de casa térrea {('alto padrão' if c.get('ap') else 'padrão médio')} de {br(area, 2)} m² para lote de {c['fr']} x {c['pr']} m, no padrão da Prefeitura de Rio Verde: " + ', '.join(partes) + '. Cômodos com medidas confortáveis: ' + ('hall de 1,20 m, ' if any(x['tipo'] == 'circulacao' for x in le['comodos']) else 'sem corredor (os quartos abrem direto na sala), ') + 'banheiro social de ' + (med('Banheiro') or 'tamanho bom') + ', sala de ' + med('Sala de estar e jantar') + ' e cozinha de ' + med('Cozinha') + '. ' + 'Muro com portão, calçada com rampa, lixeira e caixa de recarga.' + ' ESTUDO PRELIMINAR: não é projeto aprovado nem projeto executivo e não serve, sozinho, para construir. ' + 'Para aprovar e construir, um engenheiro ou arquiteto habilitado analisa, adapta ao seu lote e à sua cidade e assina a ART/RRT, contratada à parte. ' + 'Não inclui projetos estrutural, elétrico e hidrossanitário nem a verificação completa de acessibilidade (NBR 9050).'
    return (resumo, desc)

def servidor():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    porta = s.getsockname()[1]
    s.close()

    class H(SimpleHTTPRequestHandler):

        def log_message(self, *a):
            pass
    h = partial(H, directory=RAIZ)
    srv = ThreadingHTTPServer(('127.0.0.1', porta), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return (srv, porta)

def salvar_jpg(data_url_ou_png, caminho, largura=None, q=84):
    from PIL import Image
    import io
    b = base64.b64decode(data_url_ou_png.split(',', 1)[1]) if isinstance(data_url_ou_png, str) else data_url_ou_png
    im = Image.open(io.BytesIO(b)).convert('RGB')
    if largura and im.width > largura:
        im = im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
    im.save(caminho, 'JPEG', quality=q, progressive=True)

def caixa(svg, cor):
    m = re.search('<polygon points="([^"]+)" fill="' + cor + '"', svg)
    if not m:
        return None
    p = [tuple(map(float, q.split(','))) for q in m.group(1).split()]
    xs, ys = ([a for a, _ in p], [b for _, b in p])
    return (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))

def com_fotos(svg, F, P):
    ex = ''
    for u, b in ((F, caixa(svg, '#fefefc')), (P, caixa(svg, '#fefefd'))):
        if u and b:
            ex += f'<rect x="{b[0]}" y="{b[1]}" width="{b[2]}" height="{b[3]}" fill="#fff"/><image href="{u}" x="{b[0]}" y="{b[1]}" width="{b[2]}" height="{b[3]}" preserveAspectRatio="xMidYMid slice"/><rect x="{b[0]}" y="{b[1]}" width="{b[2]}" height="{b[3]}" fill="none" stroke="#1f2a37" stroke-width="0.4"/>'
    if not ex:
        return svg
    i = svg.rfind('<g transform="translate(')
    return svg[:i] + ex + svg[i:] if i > 0 else svg.replace('</svg>', ex + '</svg>')
ESPERA = '/tmp/fabrica_publicar'

def publicar_prontos():
    arqs = sorted((os.path.join(ESPERA, f) for f in os.listdir(ESPERA))) if os.path.isdir(ESPERA) else []
    ruim = 0
    for a in arqs:
        corpo = json.load(open(a))
        capa = corpo['item']['capa']
        no_ar = False
        for _ in range(60):
            try:
                urllib.request.urlopen(urllib.request.Request(f'https://editoradigital.github.io/{capa}?t={int(time.time())}', method='HEAD'), timeout=20)
                no_ar = True
                break
            except Exception:
                time.sleep(15)
        if not no_ar:
            print('  foto não entrou no ar, fica para depois:', capa)
            ruim += 1
            continue
        try:
            ok = chamar({'acao': 'publicar', **corpo}).get('ok')
        except Exception:
            ok = False
        if ok:
            os.remove(a)
            print('  na loja:', corpo['item']['id'])
        else:
            ruim += 1
            print('  não publiquei:', corpo['item']['id'])
    return ruim

def variante_de(id_):
    f = os.path.join(LOJA, 'paletas.json')
    m = json.load(open(f)) if os.path.exists(f) else {}
    return m[id_] if id_ in m else zlib.crc32(id_.encode()) % 256

def paleta_de(id_):
    f = os.path.join(LOJA, 'paletas.json')
    m = json.load(open(f)) if os.path.exists(f) else {}
    if id_ not in m:
        m[id_] = max(m.values(), default=-1) + 1
        json.dump(m, open(f, 'w'), separators=(',', ':'))
    return m[id_]

def fazer(c, pw, porta, ordem, so_fotos=False):
    id_ = c['id']
    print(f"== {id_}: {(c.get('dados') or {}).get('titulo') or titulo(c)}")
    d = c.get('dados') or dados_de(c)
    o = chamar({'acao': 'testar', 'dados': d, 'leitura': c['leitura'], 'folhas': True, 'geo': True})
    if o.get('error') or o.get('erros'):
        print('  pulei (gerador achou problema):', o.get('error') or o.get('erros'))
        return False
    area = float(o['casa'].get('area') or c['info']['area'])
    # 28/12/2026: cada casa da loja com uma combinação de cores de fachada, em sequência (paletas.json); galpão fica no padrão
    if not id_.startswith('fab-gal-'):
        o['geo']['paleta'] = paleta_de(id_)
    json.dump(o['geo'], open(os.path.join(LOJA, f'{id_}-3d.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    b = pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    try:
        ctx = b.new_context(viewport={'width': 1280, 'height': 800})
        tl = os.environ.get('THREE_LOCAL')
        if tl:

            def rota(route):
                u = route.request.url
                k = u.split('/three@0.160.0/', 1)[1].split('?')[0]
                route.fulfill(path=os.path.join(tl, k), headers={'Content-Type': 'application/javascript' if k.endswith('js') else 'application/octet-stream', 'Access-Control-Allow-Origin': '*'})
            ctx.route('**/three@0.160.0/**', rota)
        pg = ctx.new_page()
        erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.goto(f'http://127.0.0.1:{porta}/projeto/passeio.html?loja={id_}&m=3d&v={int(time.time())}', wait_until='load', timeout=120000)
        pg.wait_for_function('() => typeof window.__fotos3d === "function"', timeout=120000)
        fotos = []
        for _ in range(30):
            pg.wait_for_timeout(2500)
            fotos = pg.evaluate('async () => await window.__fotos3d({ w: 1600 })')
            if len(fotos) >= 2:
                break
        if len(fotos) < 2:
            raise RuntimeError('3D sem fotos ' + '; '.join(erros[:3]))
        # 28/12/2026 conferidor de platibanda: o 3D fecha os vãos e confere de novo; se sobrar vão, o projeto não entra
        pl = pg.evaluate('() => window.__platibanda || null')
        if pl and pl.get('resto'):
            raise RuntimeError(f"platibanda com vão ({pl['resto']} pontos)")
        if pl and pl.get('vaos'):
            print(f"  platibanda: fechei {pl['fechados']} trechos com vão")
    finally:
        b.close()
    nomes = {'Fachada': 'fachada', 'Perspectiva da frente': 'perspectiva', 'Vista aérea': 'aerea', 'Perspectiva do fundo': 'fundo'}
    urls = {}
    for f in fotos:
        n = nomes.get(f['titulo'])
        if not n:
            continue
        salvar_jpg(f['url'], os.path.join(LOJA, f'{id_}-{n}.jpg'), 1600, 84)
        urls[f['titulo']] = f['url']
    salvar_jpg(urls.get('Perspectiva da frente') or fotos[0]['url'], os.path.join(LOJA, f'{id_}-capa.jpg'), 900, 82)
    b = pw.chromium.launch()
    try:
        pg = b.new_page(viewport={'width': 1683, 'height': 1190}, device_scale_factor=2)
        for i, f in enumerate(o['folhas'], 1):
            svg = com_fotos(f['svg'], urls.get('Fachada'), urls.get('Perspectiva da frente'))
            pg.set_content('<html><body style="margin:0;background:#fff">' + re.sub('^<\\?xml[^>]*>', '', svg) + '</body></html><style>svg{width:1683px;height:auto;display:block}</style>')
            pg.wait_for_timeout(300)
            png = pg.locator('svg').first.screenshot(type='png')
            salvar_jpg(png, os.path.join(LOJA, f'{id_}-folha{i}-g.jpg'), 3000, 80)
            salvar_jpg(png, os.path.join(LOJA, f'{id_}-folha{i}.jpg'), 1200, 80)
    finally:
        b.close()
    if so_fotos:
        print('  fotos refeitas')
        return True
    resumo, desc = texto(c, area)
    P = 'projeto/loja/' + id_
    ims = [{'t': t, 'p': f'{P}-{n}.jpg', 'g': f'{P}-{n}.jpg'} for t, n in nomes.items() if t in urls]
    ims += [{'t': f['titulo'].split(' · ')[0], 'p': f'{P}-folha{i}.jpg', 'g': f'{P}-folha{i}-g.jpg'} for i, f in enumerate(o['folhas'], 1)]
    item = {'id': id_, 'titulo': titulo(c), 'resumo': resumo, 'descricao': desc, 'area': round(area, 2), 'terreno': c['fr'] * c['pr'], 'lote': f"{br(c['fr'])} x {br(c['pr'])} m", 'quartos': c['q'], 'suites': c['s'], 'banheiros': 1 if c.get('gal') else c['s'] + 1, 'vagas': c['leitura']['garagem']['vagas'], 'tipo': 'Projeto de galpão' if c.get('gal') else 'Projeto residencial térreo', 'preco_cents': preco(id_, area), 'capa': f'{P}-capa.jpg', 'imagens': ims, 'conteudo': CONT_GAL if c.get('gal') else 'Estudo preliminar em PDF: folha A1 no padrão da prefeitura (planta baixa, implantação, cortes, fachada, cobertura, situação, quadros, caixa de recarga e carimbo WF Engenharia), fachada e 3D humanizados e planta humanizada com 3 opções de leiaute. PDF para baixar logo após o pagamento.', 'publicado': True, 'ordem': ordem}
    os.makedirs(ESPERA, exist_ok=True)
    json.dump({'item': item, 'dados': d, 'leitura': c['leitura']}, open(os.path.join(ESPERA, id_ + '.json'), 'w'), ensure_ascii=False)
    print(f'  pronto: {br(area)} m², {len(ims)} imagens')
    return True

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--n', type=int, default=3)
    ap.add_argument('--so', default='')
    ap.add_argument('--tipo', default='todos', choices=['todos', 'medio', 'alto', 'galpao'])
    ap.add_argument('--publicar', action='store_true', help='põe na loja o que já está com as fotos no ar')
    ap.add_argument('--refazer', action='store_true', help='refaz as fotos dos projetos que estão na loja sem imagem no site')
    ap.add_argument('--plantas', action='store_true', help='só grava no servidor a planta do catálogo das casas da loja')
    ap.add_argument('--parte', default='0/1', help='divide o refazer entre máquinas: 0/8, 1/8...')
    a = ap.parse_args()
    if a.publicar:
        sys.exit(1 if publicar_prontos() else 0)
    carregar_planta()
    cat = catalogo()
    if a.plantas:
        m = json.load(open(os.path.join(LOJA, 'paletas.json')))
        ok = ruim = 0
        for c in cat:
            if c['id'] not in m:
                continue
            try:
                ok += gravar_planta(c)
            except Exception as e:
                ruim += 1
                print('  ', c['id'], str(e)[:200])
        print(f'plantas gravadas: {ok}, com erro: {ruim}')
        sys.exit(1 if ruim else 0)
    feitos = set(chamar({'acao': 'lista'}).get('ids', []))
    if a.refazer:
        i, n = map(int, a.parte.split('/'))
        ids_cat = {c['id'] for c in cat}
        # 27/12/2026: casas que estão na loja mas saíram do catálogo (lotes antigos) são refeitas com os dados guardados no servidor
        fora = sorted(x for x in feitos if x not in ids_cat and not x.endswith('-c') and os.path.exists(os.path.join(LOJA, x + '-3d.json')) and not os.path.exists(os.path.join(LOJA, x + '-folha1.jpg')))
        extra = []
        for x in fora[i::n]:
            r = chamar({'acao': 'ler', 'id': x})
            if r.get('leitura') and r.get('dados'):
                extra.append({'id': x, 'leitura': r['leitura'], 'dados': {k: v for k, v in r['dados'].items() if not k.endswith('_antes_galpao')}, 'info': {'area': 0}})
        fila = [c for c in cat if c['id'] in feitos and (not os.path.exists(os.path.join(LOJA, c['id'] + '-folha1.jpg')))][i::n] + extra
        print(f'sem foto nesta parte: {len(fila)}')
        ruins = []
        if not fila:
            return
        from playwright.sync_api import sync_playwright
        srv, porta = servidor()
        with sync_playwright() as pw:
            for c in fila:
                r = False
                for _ in range(2):
                    try:
                        r = bool(fazer(c, pw, porta, 0, True))
                    except Exception as e:
                        print('  falhou:', str(e)[:300])
                    if r:
                        break
                # 28/12/2026: a planta nova (variada) das fotos e folhas passa a ser a do PDF e do DXF de quem comprar
                if r and c['id'] in ids_cat:
                    try:
                        if gravar_planta(c):
                            print('  planta nova gravada')
                    except Exception as e:
                        print('  planta nova não gravada:', str(e)[:200])
                if not r:
                    ruins.append(c['id'])
                sys.stdout.flush()
        srv.shutdown()
        print('sem sucesso:', ruins or 'nenhum')
        return
    if os.path.isdir(ESPERA):
        feitos |= {f[:-5] for f in os.listdir(ESPERA)}
    PUL = '/tmp/fabrica_pulados'
    pulados = set(open(PUL).read().split()) if os.path.exists(PUL) else set()
    feitos |= pulados
    fila = [c for c in cat if c['id'] not in feitos and (not a.so or c['id'] in a.so.split(',')) and (a.tipo == 'todos' or (a.tipo == 'galpao' and c.get('gal')) or (a.tipo == 'alto' and c.get('ap')) or (a.tipo == 'medio' and (not c.get('ap')) and (not c.get('gal'))))][:a.n]
    print(f'catálogo {len(cat)} · já na loja {len(feitos)} · agora {len(fila)}')
    if not fila:
        open('/tmp/fabrica_acabou', 'w').close()
        return
    from playwright.sync_api import sync_playwright
    srv, porta = servidor()
    ok = 0
    try:
        with sync_playwright() as pw:
            for c in fila:
                r = False
                try:
                    r = bool(fazer(c, pw, porta, 200 + cat.index(c)))
                except Exception as e:
                    print('  falhou:', str(e)[:300])
                ok += r
                if not r:
                    open(PUL, 'a').write(c['id'] + '\n')
    finally:
        srv.shutdown()
    print(f'pronto: {ok} de {len(fila)}')
    open('/tmp/fabrica_ok', 'w').write(str(ok))
    if ok < len(fila) and ok == 0:
        sys.exit(1)
if __name__ == '__main__':
    main()
