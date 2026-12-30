"""Atualiza todo mês os preços do Orçamento da obra pelas tabelas oficiais:
SINAPI (Caixa, Goiás, sem desoneração) e GOINFRA Obras Civis (sem desoneração).
Grava projeto/precos-ref.json. O site usa esses valores no lugar da referência inicial;
o que o Eng. Willian mudar à mão em Preços continua valendo por cima.
Uso: python tools/precos/atualiza.py [procurar]"""
import io, json, re, sys, zipfile, datetime, unicodedata, urllib.request, html
from pathlib import Path

UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'}
RAIZ = Path(__file__).resolve().parents[2]
MAPA = json.loads((Path(__file__).with_name('mapa.json')).read_text()) if Path(__file__).with_name('mapa.json').exists() else {}
_obra = (RAIZ / 'projeto' / 'obra.html').read_text()
SB = re.search(r"const SB = '([^']+)'", _obra).group(1); CHAVE = re.search(r"KEY = '([^']+)'", _obra).group(1)
MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

def baixa(url, tent=3):
    url = urllib.parse.quote(url, safe=':/?=&%#')
    for i in range(tent):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r: return r.read()
        except Exception as e:
            err = e
    raise err

def norm(s): return unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().upper().strip()
def num(v):
    if v is None or v == '': return None
    if isinstance(v, (int, float)): return float(v)
    s = str(v).strip().replace('.', '').replace(',', '.') if ',' in str(v) else str(v).strip()
    try: return float(s)
    except ValueError: return None

# ---------- SINAPI ----------
def sinapi():
    import openpyxl
    hoje = datetime.date.today()
    for k in range(1, 6):
        a, m = hoje.year, hoje.month - k
        while m <= 0: m += 12; a -= 1
        url = f'https://www.caixa.gov.br/Downloads/sinapi-relatorios-mensais/SINAPI-{a}-{m:02d}-formato-xlsx.zip'
        z = None
        try: z = zipfile.ZipFile(io.BytesIO(baixa(url, 1)))
        except Exception as e: print('SINAPI direto', a, m, e)
        if z is None:  # a Caixa recusa o robô do GitHub: baixa pela função sinapi-baixar do Supabase, rodando em São Paulo
            try:
                h = {**UA, 'apikey': CHAVE, 'Authorization': 'Bearer ' + CHAVE, 'x-region': 'sa-east-1'}
                with urllib.request.urlopen(urllib.request.Request(f'{SB}/functions/v1/sinapi-baixar?ano={a}&mes={m:02d}', headers=h), timeout=300) as r: z = zipfile.ZipFile(io.BytesIO(r.read()))
            except Exception as e:
                corpo = getattr(e, 'read', lambda: b'')()[:200]
                print('SINAPI pela funcao', a, m, e, corpo); continue
        print('SINAPI baixado', url, z.namelist())
        tab = {}
        for nome in z.namelist():
            if not nome.lower().endswith('.xlsx') or 'refer' not in norm(nome).lower(): continue
            wb = openpyxl.load_workbook(io.BytesIO(z.read(nome)), read_only=True, data_only=True)
            print('planilhas', wb.sheetnames)
            if 'procurar' in sys.argv:
                for sh in wb.sheetnames:
                    print('aba', sh)
                    for i, row in enumerate(wb[sh].iter_rows(values_only=True)):
                        if i > 9: break
                        print('  ', [str(x)[:30] for x in row[:14]])
            for sh in wb.sheetnames:
                if norm(sh) not in ('ISD', 'CSD'): continue
                ws = wb[sh]; cab = None; cod = desc = un = go = None
                for row in ws.iter_rows(values_only=True):
                    if cab is None:
                        r = [norm(x) for x in row]
                        if 'GO' in r and any('CODIGO' in x for x in r):
                            cab = r; go = r.index('GO'); cod = next(i for i, x in enumerate(r) if 'CODIGO' in x)
                            desc = next(i for i, x in enumerate(r) if 'DESCRICAO' in x); un = next(i for i, x in enumerate(r) if x.startswith('UNID'))
                        continue
                    if row[cod] is None: continue
                    c = str(row[cod]).strip().split('.')[0]
                    v = num(row[go])
                    if v: tab[norm(sh)[0] + c] = (str(row[desc]).strip(), str(row[un]).strip(), v)
                print(sh, 'linhas', sum(1 for x in tab if x[0] == norm(sh)[0]))
        if tab: return tab, f'SINAPI-GO {MESES[m - 1]}/{a}'
    return {}, None

# ---------- GOINFRA ----------
def goinfra():
    import xlrd
    pg = baixa('https://goias.gov.br/goinfra/relatorio-sintetico-de-composicoes-118/').decode('utf-8', 'ignore')
    for p in re.findall(r'<p[^>]*>(.*?)</p>', pg, re.S):
        t = html.unescape(re.sub('<[^>]+>', ' ', p))
        if 'SEM DESONERA' not in t.upper(): continue
        mt = re.search(r'TABELA\s+(\d+)\s*.\s*([A-ZÇ]+)/(\d{4})', t.upper())
        lk = [html.unescape(h) for h in re.findall(r'href="([^"]+\.xls)"', p)]
        if not mt or not lk: continue
        url = lk[0]
        if url.startswith('http://'): url = 'https://' + url[7:]
        print('GOINFRA', mt.group(0), url)
        wb = xlrd.open_workbook(file_contents=baixa(url))
        tab = {}
        for ws in wb.sheets():
            cab = None
            if 'procurar' in sys.argv:
                print('aba', ws.name, ws.nrows, ws.ncols)
                for i in range(min(14, ws.nrows)): print('  ', [str(x)[:40] for x in ws.row_values(i)])
            for i in range(ws.nrows):
                row = ws.row_values(i)
                if cab is None:
                    r = [norm(x) for x in row]
                    if any('CODIGO' in x for x in r) and any(('DESCRI' in x or x == 'SERVICO') for x in r):
                        cab = r; print('cabecalho GOINFRA', [x for x in r if x])
                        ic = next(j for j, x in enumerate(r) if 'CODIGO' in x); idd = next(j for j, x in enumerate(r) if 'DESCRI' in x or x == 'SERVICO')
                        iu = next((j for j, x in enumerate(r) if x.startswith('UNID')), idd + 1)
                        imat = next((j for j, x in enumerate(r) if x == 'MATERIAL'), None); imo = next((j for j, x in enumerate(r) if x.startswith('MAO')), None)
                        ip = next((j for j, x in enumerate(r) if x == 'TOTAL'), len(r) - 1)
                    continue
                c = str(row[ic]).strip().split('.')[0] if isinstance(row[ic], float) else str(row[ic]).strip()
                v = num(row[ip])
                if c and v: tab[c] = (str(row[idd]).strip(), str(row[iu]).strip(), v, num(row[imat]) if imat is not None else None, num(row[imo]) if imo is not None else None)
        mes = mt.group(2).lower()[:3]
        return tab, f'GOINFRA Obras Civis T{mt.group(1)} {mes}/{mt.group(3)}'
    return {}, None

PROCURA = {
    'vidro': r'^VIDRO', 'ferragem': r'FECHADURA|DOBRADICA|FERRAGE', 'registro': r'REGISTRO DE PRESSAO|REGISTRO.*CHUVEIRO|ACABAMENTO.*REGISTRO',
}

def procurar(sin, goi):
    for k, rx in PROCURA.items():
        r = re.compile(rx)
        print(f'\n##### {k}')
        for nome, tab in (('S', sin), ('G', goi)):
            n = 0
            for c, (d, u, v, *_) in tab.items():
                if r.search(norm(d)):
                    print(f'  {nome} {c} | {u} | {v:.2f} | {d[:160]}'); n += 1
                    if n >= 40: break

def main():
    # SINAPI: a Caixa recusa download automático (403 para o GitHub e para o Supabase); fica de fora até a Caixa liberar
    sin, refS = {}, None; goi, refG = goinfra()
    print('SINAPI itens', len(sin), refS, '| GOINFRA itens', len(goi), refG)
    if len(sys.argv) > 1 and sys.argv[1] == 'procurar': procurar(sin, goi); return
    itens = {}
    for k, m in MAPA.items():
        mat = mo = 0.0; fontes = []; ok = True
        for cod, q in m.get('g', []):
            if cod not in goi: ok = False; break
            d, u, tot, gm, gmo = goi[cod]
            if gm is None or gmo is None: gm, gmo = tot, 0.0
            mat += gm * q; mo += gmo * q
            if q > 0: fontes.append(cod)
        if ok and m.get('g'):
            itens[k] = {'mat': round(max(0, mat), 2), 'mo': round(max(0, mo), 2), 'fonte': 'GOINFRA ' + ' + '.join(fontes) + (f" ({m['obs']})" if m.get('obs') else '')}
        elif m.get('g'): print('código sumiu da tabela:', k, m['g'])
    if not itens: print('nada achado, não mudo o arquivo'); sys.exit(0)
    ref = refG
    out = {'ref': ref, 'atualizado': datetime.date.today().isoformat(), 'itens': itens}
    p = RAIZ / 'projeto' / 'precos-ref.json'
    velho = json.loads(p.read_text()) if p.exists() else {}
    if velho.get('itens') == itens and velho.get('ref') == ref: print('sem mudança'); return
    p.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print('gravado', ref, len(itens), 'itens')

if __name__ == '__main__': main()
