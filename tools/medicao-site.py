# Monta a página /medicao-obra/ do site a partir do HTML do artifact "Medição de Obra".
# Uso: python3 tools/medicao-site.py <index.html baixado do artifact> <raiz do site>
# Na loja o app roda só no aparelho (localStorage medobra-v2): nada sai do celular de quem usa.
# Troca a fonte do Google pela local, tira o nome pessoal (regra da loja), põe SEO, CSP e o download do Excel.
import sys, re, pathlib

src, raiz = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
h = src.read_text(encoding='utf-8')
SITE = 'https://editoradigital.github.io'
URL = SITE + '/medicao-obra/'

def troca(velho, novo, n=1):
    global h
    achou = h.count(velho)
    if achou != n:
        raise SystemExit(f'esperava {n}x, achei {achou}x: {velho[:70]}')
    h = h.replace(velho, novo)

# fonte local (Nunito variável, latin)
h, k = re.subn(r'<link rel="preconnect"[^>]*>\s*<link rel="preconnect"[^>]*>\s*<link href="https://fonts\.googleapis\.com[^>]*>', '', h)
if k != 1: raise SystemExit('links da fonte do Google não encontrados')
DESC = 'Medição de obra grátis no celular: mapa colorido do prédio ou das casas, FVS, aprovação da qualidade, medição por empreiteiro, boletim no WhatsApp e planilha do Excel. Os dados ficam só no seu aparelho.'
cab = f'''<meta name="description" content="{DESC}">
<link rel="canonical" href="{URL}"><meta name="robots" content="index,follow">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="icon" type="image/png" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="Editora Digital"><meta property="og:locale" content="pt_BR">
<meta property="og:title" content="Medição de Obra grátis | Editora Digital"><meta property="og:description" content="{DESC}">
<meta property="og:url" content="{URL}"><meta property="og:image" content="{SITE}/og-editora.jpg"><meta name="twitter:card" content="summary_large_image">
<style>@font-face{{font-family:'Nunito';font-style:normal;font-weight:200 1000;font-display:swap;src:url(/fontes/nunito-latin.woff2) format('woff2')}}</style>'''
troca('<title>Medição de Obra</title>', '<title>Medição de Obra grátis no celular | Editora Digital</title>\n' + cab)

# nome pessoal fora do site (regra da loja); o exemplo e a obra nova não vêm com o nome dele
troca('<small id="hSub">criado por Eng. Willian Felipe de Oliveira</small>', '<small id="hSub">Editora Digital</small>')
troca('<p class="foot"><b>Medição de Obra</b> · criado por <b>Eng. Willian Felipe de Oliveira</b> · CREA-GO 1021773204D-GO<br>© 2026 · todos os direitos reservados</p>',
      '<p class="foot"><b>Medição de Obra</b> · Editora Digital · os dados ficam só neste aparelho<br>© 2026 · todos os direitos reservados · <a href="/" style="color:inherit;font-weight:800">Voltar para a loja</a></p>')
troca("'Gerado com Medição de Obra · criado por Eng. Willian Felipe de Oliveira'", "'Gerado com Medição de Obra · editoradigital.github.io/medicao-obra'")
troca("'Gerado com Medição de Obra · criado por Eng. Willian Felipe de Oliveira · '", "'Gerado com Medição de Obra · editoradigital.github.io/medicao-obra · '")
troca("resp:'Eng. Willian Felipe de Oliveira',crea:'CREA-GO 1021773204D-GO'},tipo:'predio'", "resp:'Eng. Carlos Mendes (exemplo)',crea:'CREA 000000 (exemplo)'},tipo:'predio'")
troca("{id:'p1',nm:'Eng. Willian Felipe de Oliveira',fn:'eng',reg:'CREA-GO 1021773204D-GO'},{id:'p2'", "{id:'p1',nm:'Eng. Carlos Mendes (exemplo)',fn:'eng',reg:'CREA 000000 (exemplo)'},{id:'p2'")
troca("nome:'Minha obra',cli:'',con:'',end:'',resp:'Eng. Willian Felipe de Oliveira',crea:'CREA-GO 1021773204D-GO'},equipe:[{id:'p1',nm:'Eng. Willian Felipe de Oliveira',fn:'eng',reg:'CREA-GO 1021773204D-GO'}]",
      "nome:'Minha obra',cli:'',con:'',end:'',resp:'Engenheiro responsável',crea:''},equipe:[{id:'p1',nm:'Engenheiro responsável',fn:'eng',reg:''}]")
troca("por:'Eng. Willian',", "por:'Eng. Carlos Mendes',")
if 'Willian' in h or '1021773204' in h:
    raise SystemExit('ainda sobrou nome ou CREA pessoal')

# fora do Claude: Excel baixa direto no aparelho
troca(" MODE='local';setSync('local');",
      " if(!DL)DL={save:async o=>{const b=new Blob([o.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=o.filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}};\n MODE='local';setSync('local');")

dest = raiz / 'medicao-obra' / 'index.html'
dest.parent.mkdir(parents=True, exist_ok=True)
dest.write_text(h, encoding='utf-8')
print('ok', dest, len(h))
