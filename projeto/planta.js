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
    const umaCol = W < 9.6; // lote estreito (até 9,60: duas colunas de 2,80 + corredor não cabem): casa encostada à direita, janelas do lado esquerdo
    const cw = 1.0; // corredor
    let Lc = umaCol ? s5(W - 1.5) : s5(Math.min(W - 3, 9.2));
    if (Lc < 3.2) return null;
    // espaço na frente: 5 m para o carro (ou faixa ao lado, se sobrar), 3 m sem carro
    const sobraLado = W - Lc - 1.5 - (umaCol ? 0 : 1.5);
    const frente = v && !(sobraLado >= 2.8 && !est) ? 5 : 3;
    const Cmax = P - frente;
    const pav = v * 12.5, capCom = Math.min(0.7 * A, 0.8 * A - 1.2 * W - pav), capGrama = Math.min(0.7 * A, 0.8 * A - 1.2 * W);
    const duvidas = [];

    // ---- cômodos ----
    // medidas tiradas dos projetos do Eng. Willian (ver FAIXAS): banheiro 1,50 x 2,00 a 3,00, lavanderia 1,50 de fundo,
    // quarto até 12,5 m², suíte até 15 m², cozinha até 14 m²
    const C = []; const add = (nome, tipo, x, y, lg, cp, jan) => C.push({ nome, tipo, x: r2(x), y: r2(y), largura: r2(lg), comprimento: r2(cp), janelas: jan ? [{ parede: jan, largura: 0 }] : [], portas: 1 });
    const P0 = { sala: 4, coz: 3.2, q: 3, su: 3.4, ban: 1.5, lav: 1.5 }, PM = { sala: 3, coz: 2.6, q: 2.8, su: 3, ban: 1.5, lav: 1.5 };
    let nq = q - s; // quartos sem banheiro
    let F = { ...P0 };
    const TETO = { quarto: 12.5, suite: 15, cozinha: 14 };
    // fundo do cômodo para não passar da área dos projetos dele
    const fundo = (tipo, lg, cp, min) => TETO[tipo] && lg * cp > TETO[tipo] ? Math.max(min, Math.floor(TETO[tipo] / lg * 10) / 10) : cp;
    const fSala = lg => Math.max(3, Math.min(F.sala, Math.round(13 / lg * 10) / 10));
    const fCoz = lg => Math.max(2.4, Math.min(F.coz, Math.round(12 / lg * 10) / 10));
    // banheiro de 1,50 x até 3,00 encostado na parede da janela; o resto da faixa vira closet (suíte) ou depósito
    function banho(nome, x, y, lg, jan) {
      const cp = F.ban, bw = lg <= 3.0 ? lg : Math.max(2.0, Math.min(2.6, s5(lg - 1.2)));
      const xb = jan === 'direita' ? x + lg - bw : x, xr = jan === 'direita' ? x : x + bw;
      add(nome, 'banheiro', xb, y, bw, cp, jan);
      if (lg - bw > 0.01) add(/suíte/i.test(nome) ? 'Closet' + nome.replace(/^Banheiro suíte/, '') : 'Depósito', /suíte/i.test(nome) ? 'outro' : 'despensa', xr, y, lg - bw, cp, null);
      return cp;
    }
    // lavanderia 1,50 de fundo; faixa mais larga que 3,60 divide com depósito
    function lavar(x, y, lg, cp, jan) {
      if (lg <= 3.6) { add('Lavanderia', 'lavanderia', x, y, lg, cp, jan); return; }
      const lw = 3.0, xl = jan === 'direita' ? x + lg - lw : x, xr = jan === 'direita' ? x : x + lw;
      add('Lavanderia', 'lavanderia', xl, y, lw, cp, jan); add('Depósito', 'despensa', xr, y, lg - lw, cp, null);
    }
    // quarto ou suíte; faixa larga demais (lote estreito) fica com 3,60 e o resto vira closet ou depósito
    function dormir(nome, tipo, x, y, lg, cp, jan) {
      if (lg - 3.6 >= 1.4) {
        add(nome, tipo, x, y, 3.6, cp, jan);
        add(tipo === 'suite' ? 'Closet' + nome.replace(/^Suíte/, '') : 'Depósito', tipo === 'suite' ? 'outro' : 'despensa', x + 3.6, y, lg - 3.6, cp, null);
        return;
      }
      add(nome, tipo, x, y, lg, cp, jan);
    }
    const larg = lg => lg - 3.6 >= 1.4 ? 3.6 : lg;

    function montar() {
      C.length = 0;
      if (umaCol) {
        // sala e cozinha na largura toda; depois quartos/banheiros do lado esquerdo com corredor do lado direito; lavanderia no fundo
        const wl = Lc >= 4.2 ? s5(Lc - cw) : Lc; const corr = wl < Lc;
        let y = 0;
        const fs = fSala(Lc); add('Sala', 'sala', 0, y, Lc, fs, 'frente'); y += fs;
        const cl = Lc * 2.4 > 14.5 ? s5(Math.max(3.2, Lc - 1.9)) : Lc, fc = fCoz(cl); // casa larga: cozinha de até 14 m² e despensa ao lado
        add('Cozinha', 'cozinha', 0, y, cl, fc, 'esquerda'); if (Lc - cl > 0.01) add('Despensa', 'despensa', cl, y, Lc - cl, fc, null); y += fc;
        const seq = [];
        for (let i = 1; i <= s; i++) seq.push(['Suíte' + (s > 1 ? ' ' + i : ''), 'suite', F.su], ['Banheiro suíte' + (s > 1 ? ' ' + i : ''), 'banheiro', F.ban]);
        for (let i = 1; i <= nq; i++) { seq.push(['Quarto ' + i, 'quarto', F.q]); if (i === 1) seq.push(['Banheiro', 'banheiro', F.ban]); }
        if (!nq) seq.push(['Banheiro', 'banheiro', F.ban]);
        const lg = corr ? wl : Lc;
        for (const [nome, tipo, cp0] of seq) {
          if (tipo === 'banheiro') { y += banho(nome, 0, y, lg, 'esquerda'); continue; }
          const cp = fundo(tipo, larg(lg), cp0, tipo === 'suite' ? 3 : 2.6); dormir(nome, tipo, 0, y, lg, cp, 'esquerda'); y += cp;
        }
        lavar(0, y, Lc, F.lav, 'esquerda'); y += F.lav;
        return y;
      }
      // duas colunas: sala na frente (esquerda) com corredor atrás; quartos à esquerda; cozinha, banheiro e lavanderia à direita
      const wL = s5(Math.max(2.8, Math.min(4.0, (Lc - cw) / 2))), wR = s5(Lc - wL - cw), xR = wL + cw;
      const it = (nome, tipo, cp, lg) => ({ nome, tipo, cp: TETO[tipo] ? fundo(tipo, larg(lg), cp, tipo === 'suite' ? 3 : 2.6) : cp, lg });
      const esq = [];
      for (let i = 1; i <= s; i++) esq.push([it('Suíte' + (s > 1 ? ' ' + i : ''), 'suite', F.su, wL), it('Banheiro suíte' + (s > 1 ? ' ' + i : ''), 'banheiro', F.ban, wL)]);
      const qs = []; for (let i = 1; i <= nq; i++) qs.push([it('Quarto ' + i, 'quarto', F.q, wL)]);
      const fs = fSala(xR);
      const soma = l => l.reduce((t, u) => t + u.reduce((a, c) => a + c.cp, 0), 0);
      const dirFixos = () => [it('Cozinha', 'cozinha', fCoz(wR), wR), it('Banheiro', 'banheiro', F.ban, wR)];
      const somaD = qD => fCoz(wR) + F.ban + F.lav + qD.reduce((t, u) => t + fundo('quarto', larg(wR), u[0].cp, 2.6), 0);
      // quantos quartos vão para a direita: o que deixa as duas colunas mais parecidas
      let melhor = 0, mv = Infinity;
      for (let k = 0; k <= qs.length; k++) {
        const L = fs + soma(esq) + soma(qs.slice(0, qs.length - k)), R = somaD(qs.slice(qs.length - k));
        const m = Math.max(L, R) + (k ? 0.01 * k : 0); if (m < mv - 1e-6) { mv = m; melhor = k; }
      }
      const colE = [...esq, ...qs.slice(0, qs.length - melhor)].flat();
      const colD = [...dirFixos(), ...qs.slice(qs.length - melhor).flat().map(c => it(c.nome, c.tipo, F.q, wR))];
      const Ltot = fs + colE.reduce((t, c) => t + c.cp, 0), Rtot = colD.reduce((t, c) => t + c.cp, 0) + F.lav;
      const Ct = Math.max(Ltot, Rtot);
      // a sobra de cada coluna vai para quartos, suítes e cozinha, sem passar da área dos projetos dele
      const crescer = (col, falta) => {
        for (const lim of [0.6, 9]) for (const c of col) {
          if (falta <= 0.005 || !TETO[c.tipo]) continue;
          const e = Math.max(0, Math.min(lim, falta, Math.floor((TETO[c.tipo] / larg(c.lg) - c.cp) * 10) / 10));
          c.cp += e; falta -= e;
        }
        return falta;
      };
      // esquerda: o que ainda sobrar fica na sala
      const restoE = crescer(colE, Ct - Ltot);
      const sala = fs + Math.max(0, restoE);
      add('Sala', 'sala', 0, 0, xR, sala, 'frente');
      let y = sala;
      for (const c of colE) { if (c.tipo === 'banheiro') y += banho(c.nome, 0, y, wL, 'esquerda'); else { dormir(c.nome, c.tipo, 0, y, wL, c.cp, 'esquerda'); y += c.cp; } }
      // direita: cozinha, banheiro social, quartos que couberam aqui, (depósito com o que sobrar) e lavanderia no fundo
      const restoD = crescer(colD, Ct - Rtot);
      let yr = 0;
      for (const c of colD) {
        if (c.tipo === 'banheiro') { yr += banho(c.nome, xR, yr, wR, 'direita'); continue; }
        if (c.tipo === 'cozinha') { add(c.nome, c.tipo, xR, yr, wR, c.cp, 'direita'); yr += c.cp; continue; }
        dormir(c.nome, c.tipo, xR, yr, wR, c.cp, 'direita'); yr += c.cp;
      }
      if (restoD >= 1.0) { add('Depósito', 'despensa', xR, yr, wR, restoD, null); yr += restoD; }
      const lav = Ct - yr; lavar(xR, yr, wR, lav, 'direita');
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
