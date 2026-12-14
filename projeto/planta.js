// Planta padrão gerada pelo questionário (sem ler a foto do rascunho).
// Entra: lote do pedido (testada, lado_esq/lado_dir, area_lote) e o programa (quartos, suítes, vagas).
// Sai: uma "leitura" no mesmo formato da tela de medidas (casa, cômodos com x/y, janelas, garagem),
// já pensada para caber no lote pela lei de Rio Verde (recuos, 70% de ocupação, 20% permeável).
// Medidas tradicionais: sala 4 m de fundo, quarto 3 x 3 m, suíte 3 x 3,4 m com banheiro, banheiro social 2,2 m,
// cozinha 3,2 m, lavanderia 2 m, corredor 1,2 m. Roda no navegador e em node (testes).
(function (g) {
  'use strict';
  const r2 = v => Math.round(v * 100) / 100;
  const s5 = v => Math.round(v * 20) / 20;
  const AVISO = 'Medidas padrão: layout padrão do site (2 quartos, sendo 1 suíte, sala, cozinha, banheiro social, lavanderia e garagem para 1 carro), dentro do lote.';
  const PADRAO = '2 quartos, sendo 1 suíte, sala, cozinha, banheiro social, lavanderia e garagem para 1 carro';

  function programa(d) {
    const int = (v, a, b, def) => { const x = parseInt(v, 10); return isFinite(x) ? Math.max(a, Math.min(b, x)) : def; };
    const q = int(d.quartos, 1, 4, 2), s = Math.min(q, int(d.suites, 0, 2, 1)), v = int(d.vagas, 0, 2, 1);
    return { q, s, v };
  }

  function gerar(d) {
    const W = +d.testada || 0, le = +d.lado_esq || 0, ld = +d.lado_dir || le, P = Math.min(le, ld) || le;
    const A = +d.area_lote || W * P;
    if (!(W >= 4 && P >= 8)) return null;
    let { q, s, v } = programa(d); const q0 = q;
    const est = W >= 4.99 && W < 7 && P >= 20;
    const umaCol = W < 8.5; // lote estreito: casa encostada à direita, janelas do lado esquerdo
    const cw = 1.2; // corredor
    let Lc = umaCol ? s5(W - 1.5) : s5(Math.min(W - 3, 9.2));
    if (Lc < 3.2) return null;
    // espaço na frente: 5 m para o carro (ou faixa ao lado, se sobrar), 3 m sem carro
    const sobraLado = W - Lc - 1.5 - (umaCol ? 0 : 1.5);
    const frente = v && !(sobraLado >= 2.8 && !est) ? 5 : 3;
    const Cmax = P - frente;
    const pav = v * 12.5, capCom = Math.min(0.7 * A, 0.8 * A - 1.2 * W - pav), capGrama = Math.min(0.7 * A, 0.8 * A - 1.2 * W);
    const duvidas = [];

    // ---- cômodos ----
    const C = []; const add = (nome, tipo, x, y, lg, cp, jan) => C.push({ nome, tipo, x: r2(x), y: r2(y), largura: r2(lg), comprimento: r2(cp), janelas: jan ? [{ parede: jan, largura: 0 }] : [], portas: 1 });
    // fundos padrão (m) e mínimos se o lote for curto
    const P0 = { sala: 4, coz: 3.2, q: 3, su: 3.4, bs: 1.8, bws: 2.2, lav: 2 }, PM = { sala: 3.4, coz: 2.6, q: 2.8, su: 3, bs: 1.6, bws: 1.8, lav: 1.5 };
    let nq = q - s; // quartos sem banheiro
    let F = { ...P0 };
    // banheiro com janela na parede lateral: fundo mínimo para a janela de 1/8 do piso caber na parede
    const depB = (w, base) => w >= 4.7 ? base : Math.max(base, Math.ceil((0.3 / (1 - w / 4.8)) * 10) / 10 + 0.1);

    function montar() {
      C.length = 0;
      if (umaCol) {
        // sala e cozinha na largura toda; depois quartos/banheiros do lado esquerdo com corredor do lado direito; lavanderia no fundo
        const wl = Lc >= 4.4 ? s5(Lc - cw) : Lc; const corr = wl < Lc;
        let y = 0;
        add('Sala', 'sala', 0, y, Lc, F.sala, 'frente'); y += F.sala;
        add('Cozinha', 'cozinha', 0, y, Lc, F.coz, 'esquerda'); y += F.coz;
        const seq = [];
        for (let i = 1; i <= s; i++) seq.push(['Suíte' + (s > 1 ? ' ' + i : ''), 'suite', F.su], ['Banheiro suíte' + (s > 1 ? ' ' + i : ''), 'banheiro', F.bs]);
        for (let i = 1; i <= nq; i++) { seq.push(['Quarto ' + i, 'quarto', F.q]); if (i === 1) seq.push(['Banheiro', 'banheiro', F.bws]); }
        if (!nq) seq.push(['Banheiro', 'banheiro', F.bws]);
        for (const [nome, tipo, cp0] of seq) {
          const lg = corr ? wl : Lc;
          if (tipo === 'banheiro' && lg - 2.6 >= 1.2) { // casa mais larga: banheiro de 2,60 m e, ao lado, closet (suíte) ou depósito
            const cp = depB(2.6, cp0); add(nome, tipo, 0, y, 2.6, cp, 'esquerda');
            add(/suíte/i.test(nome) ? 'Closet' + nome.replace(/^Banheiro suíte/, '') : 'Depósito', /suíte/i.test(nome) ? 'outro' : 'despensa', 2.6, y, lg - 2.6, cp, null); y += cp; continue;
          }
          const cp = tipo === 'banheiro' ? depB(lg, cp0) : cp0; add(nome, tipo, 0, y, lg, cp, 'esquerda'); y += cp;
        }
        add('Lavanderia', 'lavanderia', 0, y, Lc, F.lav, 'esquerda'); y += F.lav;
        return y;
      }
      // duas colunas: sala na frente (esquerda) com corredor atrás; quartos à esquerda; cozinha, banheiro e lavanderia à direita
      const wL = s5(Math.max(2.8, Math.min(4.0, (Lc - cw) / 2))), wR = s5(Lc - wL - cw), xR = wL + cw;
      const esq = [], dir = [];
      for (let i = 1; i <= s; i++) esq.push([['Suíte' + (s > 1 ? ' ' + i : ''), 'suite', F.su], ['Banheiro suíte' + (s > 1 ? ' ' + i : ''), 'banheiro', depB(wL, F.bs)]]);
      const qs = []; for (let i = 1; i <= nq; i++) qs.push([['Quarto ' + i, 'quarto', F.q]]);
      const bwsD = depB(wR, F.bws), fixosD = F.coz + bwsD + F.lav;
      const soma = l => l.reduce((t, u) => t + u.reduce((a, c) => a + c[2], 0), 0);
      // quantos quartos vão para a direita: o que deixa as duas colunas mais parecidas
      let melhor = 0, mv = Infinity;
      for (let k = 0; k <= qs.length; k++) {
        const L = F.sala + soma(esq) + soma(qs.slice(0, qs.length - k)), R = fixosD + soma(qs.slice(qs.length - k));
        const m = Math.max(L, R) + (k ? 0.01 * k : 0); if (m < mv - 1e-6) { mv = m; melhor = k; }
      }
      const qE = qs.slice(0, qs.length - melhor), qD = qs.slice(qs.length - melhor);
      const colE = [...esq, ...qE].flat(), Ltot = F.sala + soma(esq) + soma(qE), Rtot = fixosD + soma(qD);
      const Ct = Math.max(Ltot, Rtot);
      // esquerda: sala na frente, quartos depois; a sobra vai para os quartos (até 0,6 m cada)
      add('Sala', 'sala', 0, 0, xR, F.sala, 'frente');
      let sobraE = Ct - Ltot; const qtE = colE.filter(c => c[1] !== 'banheiro');
      let y = F.sala;
      for (const [nome, tipo, cp0] of colE) {
        let cp = cp0; if (tipo !== 'banheiro' && sobraE > 0.01) { const e = Math.min(0.6, sobraE / Math.max(1, qtE.length)); cp += e; }
        add(nome, tipo, 0, y, wL, cp, 'esquerda'); y += cp;
      }
      // direita: cozinha, banheiro social, quartos que couberam aqui, lavanderia no fundo
      let sobraD = Ct - Rtot; const ext = (k, lim) => { const e = Math.min(lim, Math.max(0, sobraD)); sobraD -= e; return e; };
      const eCoz = ext(0, 1.3), eLav = ext(0, 0.8);
      let yr = 0;
      add('Cozinha', 'cozinha', xR, yr, wR, F.coz + eCoz, 'direita'); yr += F.coz + eCoz;
      add('Banheiro', 'banheiro', xR, yr, wR, bwsD, 'direita'); yr += bwsD;
      for (const [nome, tipo, cp] of qD.flat()) { const e = ext(0, 0.6); add(nome, tipo, xR, yr, wR, cp + e, 'direita'); yr += cp + e; }
      add('Lavanderia', 'lavanderia', xR, Ct - F.lav - eLav, wR, F.lav + eLav, 'direita');
      return Ct;
    }

    let Ct = montar();
    const cabe = () => Ct <= Cmax + 0.01 && Lc * Ct <= capGrama + 0.01;
    if (!cabe()) { F = { ...PM }; Ct = montar(); }
    // lote pequeno: tira quartos (primeiro os sem banheiro, depois as suítes viram quartos) até caber
    while (!cabe() && q > 1) { if (s && nq === 0) { s--; nq++; } else { q--; if (nq) nq--; else s--; } Ct = montar(); }
    if (q < q0) duvidas.push(`O lote comporta ${q} quarto${q > 1 ? 's' : ''} no padrão; o cliente pediu ${q0}. Confira com ele.`);
    if (!cabe()) duvidas.push('O programa pedido passa do que o lote comporta; a casa foi reduzida na mesma proporção. Confira os quartos.');
    if (cabe() && Lc * Ct > capCom + 0.01 && v) duvidas.push('Para fechar os 20% de área permeável, a garagem fica com placas de concreto e grama.');
    // janelas: largura que a lei pede (1/6 do piso em sala e quartos, 1/8 em cozinha, lavanderia e banheiro)
    for (const c of C) {
      const j = c.janelas[0]; if (!j) continue;
      const area = c.largura * c.comprimento, h = c.tipo === 'banheiro' ? 0.6 : 1.2, div = /sala|quarto|suite/.test(c.tipo) ? 6 : 8;
      const parede = ['frente', 'fundo'].includes(j.parede) ? c.largura : c.comprimento;
      j.largura = r2(Math.min(parede - 0.3, Math.max(c.tipo === 'banheiro' ? 0.6 : 1.0, Math.ceil(area / div / h * 10) / 10)));
      if (c.tipo === 'sala') j.largura = r2(Math.min(parede - 0.3, Math.max(j.largura, 2.0)));
    }
    duvidas.unshift('Layout padrão: confira com o rascunho e use "Editar medidas" se precisar.');
    return {
      legivel: true, aviso: AVISO,
      terreno: { frente: 0, fundo: 0 },
      casa: { largura: r2(Lc), comprimento: r2(Ct) },
      recuo_frente: frente,
      comodos: C,
      garagem: { tem: v > 0, vagas: Math.max(1, v), coberta: false },
      duvidas
    };
  }

  const api = { gerar, programa, AVISO, PADRAO, auto: l => !!(l && String(l.aviso || '').startsWith('Medidas padrão')) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.__planta = api;
})(typeof window !== 'undefined' ? window : globalThis);
