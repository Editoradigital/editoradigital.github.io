// Calculadoras grátis da Editora Digital. Usadas na loja (#/ferramenta/<id>) e nas páginas próprias (/ferramentas/<id>/).
(function () {
  const num = v => { v = String(v ?? '').trim().replace(/\s/g, ''); if (!v) return NaN; if (v.includes(',')) v = v.replace(/\./g, '').replace(',', '.'); return Number(v); };
  const R$ = v => isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
  const n = (v, d = 1) => isFinite(v) ? v.toLocaleString('pt-BR', { maximumFractionDigits: d }) : '—';
  const pct = v => isFinite(v) ? n(v * 100, 1) + '%' : '—';
  const cor = v => !isFinite(v) ? '' : v >= 0 ? 'bom' : 'ruim';

  const FERR = {
    arroba: {
      titulo: 'Calculadora do custo da arroba', curto: 'Custo da arroba',
      sobre: 'Descubra quanto custa produzir cada arroba no seu lote e qual o preço mínimo de venda para não ter prejuízo.',
      livro: 'pecuaria-de-corte',
      campos: [['custo', 'Custo do período (ração, sal, vacina, mão de obra, aluguel de pasto)', 'R$', '45000'], ['cab', 'Número de animais', 'cabeças', '50'],
        ['ent', 'Peso médio na entrada', '@ por cabeça', '12'], ['sai', 'Peso médio na saída', '@ por cabeça', '18'], ['preco', 'Preço de venda da arroba', 'R$/@', '310']],
      calc: v => { const prod = v.cab * (v.sai - v.ent); const cu = v.custo / prod; const lucro = prod * v.preco - v.custo;
        return [['Arrobas produzidas no período', n(prod) + ' @'], ['Custo por arroba produzida', R$(cu)], ['Preço mínimo para empatar', R$(cu) + ' por @'],
          ['Lucro sobre as arrobas ganhas', R$(lucro), cor(lucro)], ['Margem', pct(lucro / (prod * v.preco)), cor(lucro)]]; }
    },
    leite: {
      titulo: 'Calculadora do custo do litro de leite', curto: 'Custo do litro',
      sobre: 'Veja quanto custa cada litro que sai da sua propriedade e quantos litros você precisa vender só para pagar as contas.',
      livro: 'leite-lucrativo',
      campos: [['custo', 'Custo do mês (ração, sal, energia, mão de obra, remédios)', 'R$', '18000'], ['litros', 'Litros produzidos no mês', 'litros', '9000'],
        ['preco', 'Preço pago pelo laticínio', 'R$/litro', '2,45']],
      calc: v => { const cl = v.custo / v.litros; const lucro = v.litros * v.preco - v.custo;
        return [['Custo por litro', R$(cl)], ['Lucro no mês', R$(lucro), cor(lucro)], ['Margem', pct(lucro / (v.litros * v.preco)), cor(lucro)],
          ['Litros por mês para empatar', n(v.custo / v.preco, 0) + ' litros']]; }
    },
    canteiro: {
      titulo: 'Calculadora de preço por canteiro', curto: 'Preço da hortaliça',
      sobre: 'Calcule o custo de cada pé ou maço da sua horta, já contando as perdas, e o preço de venda com a margem que você quer.',
      livro: 'horta-comercial',
      campos: [['custo', 'Custo do canteiro no ciclo (mudas, adubo, água, mão de obra)', 'R$', '180'], ['plantas', 'Plantas por canteiro', 'unidades', '120'],
        ['perda', 'Perda esperada', '%', '15'], ['margem', 'Margem que você quer', '%', '40']],
      calc: v => { const boas = v.plantas * (1 - v.perda / 100); const cu = v.custo / boas; const preco = cu / (1 - v.margem / 100);
        return [['Plantas vendáveis', n(boas, 0) + ' unidades'], ['Custo por unidade', R$(cu)], ['Preço mínimo (empata)', R$(cu)],
          ['Preço sugerido com a sua margem', R$(preco), 'bom'], ['Lucro por canteiro nesse preço', R$(preco * boas - v.custo), 'bom']]; }
    },
    saca: {
      titulo: 'Calculadora do custo da saca (soja e milho)', curto: 'Custo da saca',
      sobre: 'Descubra o custo de cada saca, quantas sacas por hectare você precisa colher para empatar e o lucro da lavoura.',
      livro: 'soja-milho-safrinha',
      campos: [['custo', 'Custo por hectare (insumos, operações, arrendamento)', 'R$/ha', '4800'], ['prod', 'Produtividade esperada', 'sacas/ha', '60'],
        ['preco', 'Preço da saca', 'R$', '115'], ['area', 'Área plantada', 'hectares', '100']],
      calc: v => { const cs = v.custo / v.prod; const lha = v.prod * v.preco - v.custo;
        return [['Custo por saca', R$(cs)], ['Sacas por hectare para empatar', n(v.custo / v.preco, 1) + ' sc/ha'], ['Lucro por hectare', R$(lha), cor(lha)],
          ['Lucro da área toda', R$(lha * v.area), cor(lha)], ['Margem', pct(lha / (v.prod * v.preco)), cor(lha)]]; }
    },
    juros: {
      titulo: 'Simulador de juros compostos', curto: 'Juros compostos',
      sobre: 'Veja quanto o seu dinheiro pode virar guardando um pouco todo mês. Simulação educativa, não é recomendação de investimento.',
      livro: 'o-filho-pobre', livros: ['o-filho-pobre', 'investir-do-zero', 'dinheiro-em-familia'],
      campos: [['ini', 'Valor que você já tem', 'R$', '0'], ['mes', 'Quanto vai guardar por mês', 'R$', '200'], ['taxa', 'Rendimento ao mês', '% ao mês', '0,8'], ['meses', 'Por quanto tempo', 'meses', '120']],
      calc: v => { const i = v.taxa / 100; let s = v.ini; for (let k = 0; k < v.meses; k++) s = s * (1 + i) + v.mes; const inv = v.ini + v.mes * v.meses;
        return [['Você terá guardado do bolso', R$(inv)], ['Valor final', R$(s), 'bom'], ['Ganho com juros', R$(s - inv), 'bom'],
          ['Em anos', n(v.meses / 12, 1) + ' anos']]; }
    }
  };
  const porLivro = id => Object.entries(FERR).find(([, f]) => (f.livros || [f.livro]).includes(id));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // monta a calculadora dentro de um elemento; linkLivro(id) devolve o link do livro
  function montar(el, id, linkLivro) {
    const f = FERR[id]; if (!el || !f) return;
    el.innerHTML = `<form class="ferr-form">${f.campos.map(([k, rot, un, ex]) => `<label class="ferr-campo"><span>${esc(rot)}</span><span class="ferr-in"><input name="${k}" inputmode="decimal" autocomplete="off" value="${esc(ex)}"><em>${esc(un)}</em></span></label>`).join('')}</form>
      <div class="ferr-res" aria-live="polite"></div>
      <p class="ferr-nota">Os números são exemplos: troque pelos seus. Resultado aproximado, para ajudar na decisão.</p>
      ${linkLivro ? `<a class="ferr-livro" href="${esc(linkLivro(f.livro))}"><b>Quer melhorar esse número?</b><span>Veja o passo a passo no e-book da Editora Digital →</span></a>` : ''}`;
    const form = el.querySelector('form'), res = el.querySelector('.ferr-res');
    const conta = () => { const v = {}; let ok = true; f.campos.forEach(([k]) => { v[k] = num(form.elements[k].value); if (!isFinite(v[k])) ok = false; });
      if (!ok) { res.innerHTML = '<p class="ferr-aviso">Preencha todos os campos com números.</p>'; return; }
      let linhas; try { linhas = f.calc(v); } catch { linhas = []; }
      res.innerHTML = linhas.map(([a, b, c]) => `<div class="ferr-linha ${c || ''}"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join(''); };
    form.addEventListener('input', conta); form.addEventListener('submit', e => { e.preventDefault(); conta(); }); conta();
  }
  const CSS = `.ferr-form{display:grid;gap:10px}.ferr-campo{display:grid;gap:4px;font-size:.9rem}.ferr-in{display:flex;align-items:center;gap:8px}
.ferr-in input{flex:1;min-width:0;font-size:1.05rem;padding:11px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:transparent;color:inherit}
.ferr-in em{font-style:normal;font-size:.8rem;opacity:.7;white-space:nowrap}.ferr-res{margin-top:14px;display:grid;gap:8px}
.ferr-linha{display:flex;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:12px;background:rgba(127,127,127,.1)}.ferr-linha b{text-align:right;white-space:nowrap}
.ferr-linha.bom b{color:#1f8a52}.ferr-linha.ruim b{color:#d23b3b}.ferr-nota{font-size:.8rem;opacity:.7;margin:10px 0}.ferr-aviso{color:#d23b3b}
.ferr-livro{display:grid;gap:2px;margin-top:8px;padding:14px 16px;border-radius:14px;text-decoration:none;color:inherit;border:2px solid #f5c400;background:rgba(245,196,0,.1)}`;
  window.FERR = FERR; window.Ferramentas = { FERR, porLivro, montar, CSS };
})();
