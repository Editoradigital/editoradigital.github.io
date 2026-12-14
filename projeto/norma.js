// Norma de Rio Verde aplicada ao rascunho lido (parte 2 da automação).
// Entra: o lote digitado e as medidas conferidas pelo cliente (dados.leitura_ok).
// Sai: a casa ajustada, os cômodos ajustados e a lista do que mudou, em linguagem simples.
// Roda no navegador do cliente (e em node, para os testes).
(function (g) {
  'use strict';
  const RV = { to: 0.70, perm: 0.20, recF: 3, lat: 1.5, carro: 5, recarga: 200, faixaCarro: 2.8, vaga: 12.5 };
  // Código de Obras, Anexo I Tabela I: área mínima e menor lado (m², m)
  const MIN = { sala: [6, 2], quarto: [4, 1.6], suite: [4, 1.6], escritorio: [4, 1.6], cozinha: [4, 1.5], lavanderia: [2, 1.2], banheiro: [2, 1], circulacao: [0, 0.8] };
  // iluminação: janela >= piso / divisor (1/6 sala e quartos; 1/8 cozinha, serviço, banheiro) e altura padrão da janela
  const ILU = { sala: [6, 1.2], quarto: [6, 1.2], suite: [6, 1.2], escritorio: [6, 1.2], cozinha: [8, 1.2], lavanderia: [8, 1.2], area_gourmet: [8, 1.2], banheiro: [8, 0.6] };
  const JMIN = { banheiro: 0.6 };
  const PAR = { frente: 'da frente', fundo: 'do fundo', esquerda: 'da esquerda', direita: 'da direita' };
  const LADO = { esq: 'esquerda', dir: 'direita' };

  const n = v => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : NaN; };
  const pos = v => { const x = n(v); return x > 0 ? x : 0; };
  const br = (v, d = 2) => isFinite(v) ? v.toFixed(d).replace('.', ',') : '-';
  const r2 = v => Math.round(v * 100) / 100;
  const cima = (v, p = 0.1) => Math.ceil(v / p - 1e-6) * p;
  const art = c => (/^(sala|cozinha|lavanderia|suite|su[ií]te|circula|varanda|area|área|garagem|despensa)/i.test(c.nome || c.tipo || '') ? 'a ' : 'o ') + (c.nome || 'cômodo');
  const Art = c => { const s = art(c); return s[0].toUpperCase() + s.slice(1); };

  function ajustar(L, leit) {
    const W = pos(L.fr), P = pos(L.prof), A = pos(L.area) || W * P;
    const lista = [], confere = [], inclui = [];
    const add = (t, d) => lista.push({ t, d });
    if (!W || !P || !leit) return null;

    // ---- cômodos e casa como vieram do rascunho ----
    const cs = (leit.comodos || []).map(c => ({
      nome: String(c.nome || 'Cômodo').trim(), tipo: c.tipo || 'outro',
      largura: pos(c.largura), comprimento: pos(c.comprimento),
      x: isFinite(n(c.x)) ? n(c.x) : null, y: isFinite(n(c.y)) ? n(c.y) : null,
      janelas: (c.janelas || []).map(j => ({ parede: j.parede, largura: pos(j.largura) })).filter(j => PAR[j.parede]),
      portas: parseInt(c.portas, 10) || 0
    }));
    let Lc = pos(leit.casa?.largura), Cc = pos(leit.casa?.comprimento);
    const comPos = cs.filter(c => c.x != null && c.y != null);
    if (!(Lc && Cc) && comPos.length) {
      Lc = Lc || Math.max(...comPos.map(c => c.x + c.largura));
      Cc = Cc || Math.max(...comPos.map(c => c.y + c.comprimento));
    }
    if (!(Lc && Cc)) { const s = cs.reduce((t, c) => t + c.largura * c.comprimento, 0) || 60; Lc = Lc || Math.min(W, Math.sqrt(s)); Cc = Cc || s / Lc; }
    const Lc0 = Lc, Cc0 = Cc, area0 = Lc * Cc;

    const lt = leit.terreno || {};
    if ((pos(lt.frente) && Math.abs(pos(lt.frente) - W) > 0.3) || (pos(lt.fundo) && Math.abs(pos(lt.fundo) - P) > 0.5))
      add('Medida do lote', `Usamos o lote que você digitou, ${br(W)} x ${br(P)} m. No desenho estava ${br(pos(lt.frente) || W)} x ${br(pos(lt.fundo) || P)} m.`);

    // paredes de fora que cada cômodo toca (com a casa do rascunho)
    const toca = c => c.x == null || c.y == null ? null : {
      esquerda: c.x <= 0.15, direita: c.x + c.largura >= Lc0 - 0.15, frente: c.y <= 0.15, fundo: c.y + c.comprimento >= Cc0 - 0.15
    };
    cs.forEach(c => { c.fora = toca(c); });
    const janFora = (c, p) => c.fora && c.fora[p] && c.janelas.some(j => j.parede === p);
    const nE = cs.filter(c => janFora(c, 'esquerda')).length, nD = cs.filter(c => janFora(c, 'direita')).length;

    // janela numa parede de dentro da casa vai para uma parede de fora do mesmo cômodo
    for (const c of cs) {
      if (!c.fora) continue;
      for (const j of c.janelas) {
        if (c.fora[j.parede]) continue;
        const p = ['frente', 'fundo', 'esquerda', 'direita'].find(q => c.fora[q]);
        if (!p) { confere.push(`A janela d${art(c)} ficou numa parede de dentro da casa. O engenheiro confere a ventilação.`); continue; }
        add('Janela', `A janela d${art(c)} estava numa parede de dentro da casa. Passamos para a parede ${PAR[p]}.`); j.parede = p;
      }
    }

    // ---- garagem ----
    const garComodo = cs.find(c => c.tipo === 'garagem');
    const gar = leit.garagem || {}, vagas = Math.max(1, parseInt(gar.vagas, 10) || 1);
    const garDesc = !!gar.tem && !garComodo && !gar.coberta;

    // ---- lote estreito: modelo do projeto aprovado ----
    const est = W >= 4.99 && W < 7 && P >= 20;
    let ladoJ = null, recE, recD, recB;
    const recLido = pos(leit.recuo_frente);
    let frente = Math.max(RV.recF, recLido || RV.recF);

    if (est) {
      ladoJ = nD > nE ? 'dir' : 'esq';
      const cego = ladoJ === 'esq' ? 'direita' : 'esquerda', aberto = LADO[ladoJ];
      recE = ladoJ === 'esq' ? RV.lat : 0; recD = ladoJ === 'dir' ? RV.lat : 0; recB = 0;
      add('Lote estreito', `Seguimos o modelo aprovado em Rio Verde: a casa encosta no fundo e no lado ${cego === 'direita' ? 'direito' : 'esquerdo'}, com 1,50 m livre do lado ${ladoJ === 'esq' ? 'esquerdo' : 'direito'}, onde ficam as janelas.`);
      // janelas na parede encostada (lado cego ou fundo) vão para o lado aberto ou para a frente
      for (const c of cs) {
        if (!c.fora) continue;
        for (const j of c.janelas) {
          if (!((j.parede === cego && c.fora[cego]) || (j.parede === 'fundo' && c.fora.fundo))) continue;
          const de = j.parede;
          if (c.fora[aberto]) j.parede = aberto;
          else if (c.fora.frente) j.parede = 'frente';
          else { confere.push(`A janela ${PAR[de]} d${art(c)} fica numa parede encostada no vizinho. O engenheiro acha outro lugar para ela.`); continue; }
          add('Janela na divisa', `${Art(c)} tinha janela na parede ${PAR[de]}, que encosta no vizinho e não pode ter janela. Passamos a janela para a parede ${PAR[j.parede]}.`);
        }
      }
      if (garDesc || gar.tem && !garComodo) frente = Math.max(frente, RV.carro);
    } else {
      recE = nE ? RV.lat : 0; recD = nD ? RV.lat : 0;
      recB = cs.some(c => janFora(c, 'fundo')) ? RV.lat : 0;
    }

    if (recLido && recLido < RV.recF) add('Recuo da frente', `Afastamos a casa 3 m da frente (recuo mínimo). No rascunho estava a ${br(recLido)} m.`);

    // ---- largura ----
    const maxL = W - recE - recD;
    if (Lc > maxL + 0.01) {
      const antes = Lc; Lc = maxL;
      if (est) add('Largura da casa', `Para deixar 1,50 m livre do lado das janelas, a casa ficou com ${br(Lc)} m de largura. No rascunho tinha ${br(antes)} m.`);
      else {
        const ambos = recE && recD, folga = ambos ? Math.max(0, (W - antes) / 2) : Math.max(0, W - antes);
        const onde = ambos ? 'dos vizinhos' : 'do vizinho';
        add('Distância do vizinho', `A janela ficaria a ${br(folga)} m ${onde}; afastamos para 1,50 m. A casa ficou com ${br(Lc)} m de largura (era ${br(antes)} m).`);
      }
    }
    // faixa para o carro ao lado da casa (lote normal) ou 5 m na frente
    let garLado = null;
    if (!est && garDesc) {
      if (W - Lc - recE - recD >= RV.faixaCarro) garLado = recD >= recE ? 'esq' : 'dir';
      else frente = Math.max(frente, RV.carro);
    }
    if (frente > RV.recF && frente === RV.carro && (!recLido || recLido < RV.carro)) add('Vaga do carro', `Deixamos 5 m na frente da casa para ${vagas > 1 ? 'os carros' : 'o carro'} (a vaga precisa de 5 m).`);

    // ---- comprimento ----
    let maxC = P - frente - recB;
    if (Lc < Lc0 - 0.01) { // ficou mais estreita: compensa no comprimento, se couber
      const alvo = Math.min(maxC, area0 / Lc);
      if (alvo > Cc + 0.05) { const antes = Cc; Cc = alvo; add('Comprimento da casa', `Para não perder área, a casa ficou mais comprida: ${br(Cc)} m (era ${br(antes)} m).`); }
    }
    if (Cc > maxC + 0.01 && frente > RV.recF && frente !== RV.carro) { frente = Math.max(RV.recF, P - recB - Cc); maxC = P - frente - recB; }
    if (Cc > maxC + 0.01) {
      const antes = Cc; Cc = maxC;
      add('Comprimento da casa', `A casa tinha ${br(antes)} m de comprimento. Com ${br(frente)} m livres na frente${recB ? ' e 1,50 m no fundo (janelas)' : ''}, cabem ${br(Cc)} m no lote.`);
    }

    // ---- taxa de ocupação (70%) ----
    let fp = Lc * Cc;
    if (fp > RV.to * A + 0.01) {
      const antes = fp; Cc = RV.to * A / Lc; fp = Lc * Cc;
      add('Taxa de ocupação', `Reduzimos a casa para 70% do lote (taxa de ocupação): de ${br(antes, 1)} m² para ${br(fp, 1)} m².`);
    }

    // ---- área permeável (20%) ----
    const calcInt = 1.2 * W; // passeio interno até a porta
    let pavGar = garDesc ? vagas * RV.vaga : 0, grama = false;
    let perm = A - fp - pavGar - calcInt;
    if (perm < RV.perm * A - 0.01 && pavGar) {
      pavGar = 0; grama = true; perm = A - fp - calcInt;
      add('Área permeável', `A garagem leva placas de concreto com grama no meio, que contam como área permeável (a lei pede 20% do lote).`);
    }
    if (perm < RV.perm * A - 0.01) {
      const antes = fp; fp = Math.max(0, A - pavGar - calcInt - RV.perm * A); Cc = fp / Lc; perm = A - fp - pavGar - calcInt;
      add('Área permeável', `Aumentamos a grama para 20% do lote (área permeável). A casa ficou com ${br(fp, 1)} m² (era ${br(antes, 1)} m²).`);
    }
    if (Lc < 3 || Cc < 4) confere.push('A casa ficou pequena demais para este lote. O engenheiro confere com você antes de desenhar.');

    // ---- posição no lote ----
    let x0, y0;
    if (est) { x0 = ladoJ === 'esq' ? W - Lc : 0; y0 = P - Cc; }
    else {
      const sobra = Math.max(0, W - Lc - recE - recD);
      x0 = garLado === 'esq' ? recE + sobra : garLado === 'dir' ? recE : recE + sobra / 2;
      y0 = frente;
    }

    // ---- cômodos na mesma proporção ----
    const sx = Lc / Lc0, sy = Cc / Cc0;
    if (Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
      cs.forEach(c => { c.largura = r2(c.largura * sx); c.comprimento = r2(c.comprimento * sy); if (c.x != null) c.x = r2(c.x * sx); if (c.y != null) c.y = r2(c.y * sy); c.janelas.forEach(j => { j.largura = r2(Math.min(j.largura, ['frente', 'fundo'].includes(j.parede) ? c.largura : c.comprimento)); }); });
      lista.push({ t: 'Cômodos', d: 'Os cômodos mudaram na mesma proporção da casa, para tudo continuar no mesmo lugar do seu rascunho.' });
    }

    // ---- tamanho mínimo dos cômodos ----
    const quartos = cs.filter(c => c.tipo === 'quarto' || c.tipo === 'suite').sort((a, b) => b.largura * b.comprimento - a.largura * a.comprimento);
    for (const c of cs) {
      let m = MIN[c.tipo]; if (!m) continue;
      if (c === quartos[0]) m = [6, 2];
      if (!(c.largura > 0 && c.comprimento > 0)) { confere.push(`Falta medida d${art(c)}. O engenheiro confere.`); continue; }
      const curto = c.largura <= c.comprimento ? 'largura' : 'comprimento', longo = curto === 'largura' ? 'comprimento' : 'largura';
      if (c[curto] < m[1] - 0.005) {
        add('Tamanho mínimo', `${Art(c)} tinha ${br(c[curto])} m de ${curto}; o mínimo é ${br(m[1])} m. Aumentamos para ${br(m[1])} m.`);
        c[curto] = m[1];
      }
      if (m[0] && c.largura * c.comprimento < m[0] - 0.005) {
        const antes = c.largura * c.comprimento; c[longo] = r2(cima(m[0] / c[curto], 0.05));
        add('Tamanho mínimo', `${Art(c)} tinha ${br(antes)} m²; o mínimo é ${br(m[0])} m². Aumentamos para ${br(c.largura * c.comprimento)} m².`);
      }
    }

    // ---- luz e ventilação (tamanho das janelas) ----
    const cegas = est ? [ladoJ === 'esq' ? 'direita' : 'esquerda', 'fundo'] : [];
    for (const c of cs) {
      const il = ILU[c.tipo]; if (!il || !(c.largura > 0 && c.comprimento > 0)) continue;
      const area = c.largura * c.comprimento, h = il[1], precisa = area / il[0];
      const minL = Math.max(JMIN[c.tipo] || 1.0, cima(precisa / h));
      const jf = c.janelas.filter(j => !c.fora || c.fora[j.parede]);
      if (c.janelas.length && !jf.length) continue; // janela em parede de dentro: já foi para o engenheiro conferir
      const tem = jf.reduce((s, j) => s + j.largura * h, 0);
      if (!jf.length) {
        const ps = c.fora ? ['frente', 'fundo', 'esquerda', 'direita'].filter(p => c.fora[p] && !cegas.includes(p)) : [];
        if (!ps.length) { confere.push(`${Art(c)} não encosta numa parede de fora. O engenheiro confere a ventilação.`); continue; }
        const p = ps[0], larg = Math.min(minL, (['frente', 'fundo'].includes(p) ? c.largura : c.comprimento) - 0.3);
        c.janelas.push({ parede: p, largura: r2(larg) });
        add('Janela', `${Art(c)} estava sem janela. Colocamos uma de ${br(larg)} m na parede ${PAR[p]}.`);
      } else if (tem < precisa - 0.005) {
        const j = jf.reduce((a, b) => b.largura > a.largura ? b : a), antes = j.largura;
        const parede = (['frente', 'fundo'].includes(j.parede) ? c.largura : c.comprimento) - 0.3;
        j.largura = r2(Math.min(Math.max(parede, antes), j.largura + cima((precisa - tem) / h)));
        add('Janela', `A janela d${art(c)} aumentou de ${br(antes)} m para ${br(j.largura)} m, para entrar a luz que a lei pede (1/${il[0]} da área do piso).`);
      }
    }

    // ---- o que sempre vai no projeto ----
    const recarga = fp / RV.recarga;
    inclui.push(`Caixa de recarga de ${br(Math.max(recarga, 0.2), 2)} m³ para a água da chuva (1 m³ para cada 200 m² de telhado).`);
    inclui.push('Calçada de 2,50 m com árvore e faixa livre para cadeirante, no padrão da prefeitura.');

    fp = Lc * Cc;
    return {
      lote: { W, P, A }, est, ladoJanela: ladoJ,
      casa: { largura: r2(Lc), comprimento: r2(Cc), x0: r2(x0), y0: r2(y0), area: r2(fp), area0: r2(area0) },
      rec: { frente: r2(y0), esq: r2(x0), dir: r2(W - x0 - Lc), fundo: r2(P - y0 - Cc) },
      garagem: { tem: !!gar.tem, vagas: gar.tem ? vagas : 0, coberta: !!garComodo || !!gar.coberta, grama, lado: garLado },
      comodos: cs.map(({ fora, ...c }) => c),
      quadro: { to: fp / A * 100, perm: (A - fp - pavGar - calcInt) / A * 100, recarga },
      lista, confere, inclui
    };
  }

  const api = { ajustar, RV, MIN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else g.__norma = api;
})(typeof window !== 'undefined' ? window : globalThis);
