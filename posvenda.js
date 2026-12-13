// Tela pós-compra do projeto padrão prefeitura (PRÉVIA: só o dono vê, até ele liberar ao público).
// Rota: #/projetos/rvcompra/<id do pedido>. Pedido da ART de projeto pelo WhatsApp do dono, aviso da ART de execução,
// caixa "li e entendi" antes do download e oferta da ART de execução em Rio Verde.
// Ajustes (WhatsApp, oferta) ficam na tabela projetos_config (só admin lê e grava).
(function () {
  'use strict';
  const sb = () => window.__sb;
  const dono = () => typeof isDono === 'function' && isDono();
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const aviso = t => { if (typeof toast === 'function') toast(t); else alert(t); };
  const digitos = v => String(v || '').replace(/\D/g, '');
  const normZap = v => { let d = digitos(v); if (d.length === 10 || d.length === 11) d = '55' + d; return /^55\d{10,11}$/.test(d) ? d : ''; };
  const fmtZap = d => d ? `(${d.slice(2, 4)}) ${d.slice(4, -4)}-${d.slice(-4)}` : '';
  const numPedido = id => String(id || '').replace(/-/g, '').slice(0, 8).toUpperCase();
  const zap = (n, txt) => `https://wa.me/${n}?text=${encodeURIComponent(txt)}`;
  const PADRAO = { whatsapp: '', oferta_execucao: true };
  const AVISO_ART = 'Este projeto sai com ART de projeto, do engenheiro que fez o projeto. A ART de projeto não cobre a obra. Para construir, você precisa contratar um engenheiro para a ART de execução, que é o responsável pela obra.';

  async function lerConfig() {
    try { const { data } = await sb().from('projetos_config').select('valor').eq('chave', 'posvenda').maybeSingle(); return { ...PADRAO, ...(data?.valor || {}) }; }
    catch { return { ...PADRAO }; }
  }

  const CSS = `<style>.pv h1{margin:0 0 4px}.pv .card{margin:12px 0}.pv .previa{background:#e6f0ff;color:#174a9c;border-radius:10px;padding:8px 12px;font-size:.88rem}
.pv .ok{display:flex;gap:12px;align-items:center}.pv .ok .ic{width:44px;height:44px;border-radius:50%;background:#17663a;display:grid;place-items:center;flex:none}
.pv .ok .ic svg{width:24px;height:24px;stroke:#fff;fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.pv .dados{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px}.pv .dados div{background:var(--card2,#f6f6f8);border-radius:10px;padding:8px;font-size:.85rem}.pv .dados b{display:block;font-size:1rem}
.pv .art{background:#fff4e5;color:#6b4100;border-radius:12px;padding:12px 14px}.pv .art h2{margin:0 0 6px;font-size:1.05rem}.pv .art p{margin:0}
.pv .passo{display:flex;gap:10px;align-items:flex-start}.pv .passo .n{width:28px;height:28px;border-radius:50%;background:var(--accent,#0a5aa0);color:#fff;display:grid;place-items:center;font-weight:700;flex:none}
.pv .passo h2{margin:2px 0 4px;font-size:1.02rem}.pv .passo p{margin:0 0 8px}
.pv .bts{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}.pv .btn[disabled],.pv .btn.off{opacity:.45;pointer-events:none}
.pv .zap{background:#1f8f4e;color:#fff;border:0}.pv .ace{display:flex;gap:10px;align-items:flex-start;font-size:.92rem;margin:4px 0 10px;cursor:pointer}.pv .ace input{width:22px;height:22px;flex:none;margin-top:1px}
.pv .cfg label{display:flex;flex-direction:column;gap:4px;font-size:.88rem;margin:8px 0}.pv .cfg input[type=tel]{font:inherit;padding:9px 10px;border-radius:10px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:inherit}
.pv .cfg .lin{flex-direction:row;align-items:center;gap:8px}.pv .cfg .lin input{width:20px;height:20px}.pv .dica{font-size:.85rem;color:var(--muted)}</style>`;

  async function tela(id) {
    if (!dono()) { location.hash = '#/entrar'; return ''; }
    const { data: p, error } = await sb().from('projetos_pedidos').select('id,titulo,status,dados,projeto_id').eq('id', id).maybeSingle();
    if (error || !p) return '<p class="empty">Projeto não encontrado.</p>';
    let arq = null;
    if (p.projeto_id) { const ar = await sb().from('projetos_arq').select('id,dxf').eq('id', p.projeto_id).maybeSingle(); arq = ar.data; }
    const cfg = await lerConfig(), d = p.dados || {}, n = normZap(cfg.whatsapp), ped = numPedido(p.id);
    const dono_ = d.proprietario || 'Sem nome';
    const end = [d.rua, d.numero ? 'nº ' + d.numero : '', d.quadra ? 'Qd ' + d.quadra : '', d.lote ? 'Lt ' + d.lote : '', d.bairro].filter(Boolean).join(', ');
    const msgArt = `Olá! Comprei um projeto padrão prefeitura na Editora Digital.\nPedido: ${ped}\nProprietário: ${dono_}${end ? '\nLote: ' + end : ''}\nQuero pedir a ART de projeto.`;
    const msgExec = `Olá! Comprei o projeto do pedido ${ped} (proprietário: ${dono_}) e vou construir em Rio Verde. Quero um orçamento da ART de execução.`;
    const semZap = '<p class="dica">Coloque seu WhatsApp em "Ajustes desta tela", lá embaixo, para este botão funcionar.</p>';
    return `${CSS}<div class="pv" id="pvtela" data-id="${esc(p.id)}">
<div class="previa"><b>Prévia, só você vê.</b> É assim que o cliente vai ver depois de pagar o projeto. O público ainda não vê esta tela.</div>
<section class="card"><div class="ok"><span class="ic"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><div><h1>Compra confirmada</h1><p class="muted" style="margin:0">Seu projeto padrão prefeitura está pronto.</p></div></div>
<div class="dados"><div>Pedido<b>${esc(ped)}</b></div><div>Proprietário<b>${esc(dono_)}</b></div>${end ? `<div>Lote<b>${esc(end)}</b></div>` : ''}<div>Cidade<b>Rio Verde - GO</b></div></div></section>
<section class="art"><h2>Importante: ART de projeto e ART de execução</h2><p>${esc(AVISO_ART)}</p></section>
<section class="card passo"><span class="n">1</span><div><h2>Peça a ART de projeto</h2><p class="muted">Toque no botão e mande a mensagem. O número do pedido e o nome do proprietário já vão escritos.</p>
${n ? `<a class="btn zap" target="_blank" rel="noopener" href="${esc(zap(n, msgArt))}">Pedir ART de projeto no WhatsApp</a>` : `<button class="btn zap" disabled>Pedir ART de projeto no WhatsApp</button>${semZap}`}</div></section>
<section class="card passo"><span class="n">2</span><div><h2>Baixe o seu projeto</h2>
<label class="ace"><input type="checkbox" id="pvaceite"><span>Li e entendi: este projeto tem ART de projeto e, para construir, preciso contratar um engenheiro para a ART de execução.</span></label>
${arq ? `<div class="bts"><button type="button" class="btn buy" data-pvbaixa onclick="__abrirProjeto('${esc(arq.id)}',this)" disabled>Abrir projeto (PDF)</button>${arq.dxf ? `<button type="button" class="btn" data-pvbaixa data-rvdxf="${esc(arq.id)}" disabled>Baixar DXF</button>` : ''}</div>`
        : '<p class="dica">Este pedido ainda não tem o projeto completo. Na prévia, os botões de download aparecem quando o projeto estiver pronto.</p>'}
<p class="dica" style="margin-top:8px">Na prévia, marcar a caixa não grava nada. Quando liberar ao público, o site guarda a data e a hora do aceite do cliente.</p></div></section>
${cfg.oferta_execucao ? `<section class="card passo"><span class="n">3</span><div><h2>Vai construir em Rio Verde?</h2><p class="muted">O mesmo engenheiro pode ser o responsável pela sua obra, com a ART de execução. Peça um orçamento sem compromisso.</p>
${n ? `<a class="btn" target="_blank" rel="noopener" href="${esc(zap(n, msgExec))}">Pedir orçamento da ART de execução</a>` : `<button class="btn" disabled>Pedir orçamento da ART de execução</button>${semZap}`}</div></section>` : ''}
<form class="card cfg" id="pvcfg"><h2 style="margin:0">Ajustes desta tela</h2><p class="dica" style="margin:4px 0 0">Só você vê esta parte, mesmo depois de liberar.</p>
<label>Seu WhatsApp para os pedidos de ART<input type="tel" name="whatsapp" inputmode="tel" placeholder="(64) 99999-1234" value="${esc(fmtZap(n) || cfg.whatsapp || '')}"></label>
<label class="lin"><input type="checkbox" name="oferta"${cfg.oferta_execucao ? ' checked' : ''}> Oferecer a minha ART de execução em Rio Verde</label>
<button class="btn">Salvar ajustes</button></form>
<p><a href="#/projetos/rv/${esc(p.id)}">Voltar para o projeto</a></p></div>`;
  }

  document.addEventListener('change', ev => {
    if (ev.target.id !== 'pvaceite') return;
    document.querySelectorAll('[data-pvbaixa]').forEach(b => { b.disabled = !ev.target.checked; });
  });
  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'pvcfg') return; ev.preventDefault();
    if (!dono()) { location.hash = '#/entrar'; return; }
    const bruto = f.elements.whatsapp.value.trim(), n = normZap(bruto);
    if (bruto && !n) return aviso('WhatsApp inválido. Use DDD + número, ex.: (64) 99999-1234.');
    const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      const valor = { whatsapp: n, oferta_execucao: f.elements.oferta.checked };
      const { error } = await sb().from('projetos_config').upsert({ chave: 'posvenda', valor, atualizado_em: new Date().toISOString() });
      if (error) throw error;
      aviso('Ajustes salvos.'); if (typeof render === 'function') render();
    } catch (x) { btn.disabled = false; btn.textContent = 'Salvar ajustes'; aviso('Não consegui salvar. Entre como dono e tente de novo.'); }
  });

  const base = R.projetos;
  R.projetos = async (qs, a, b) => a === 'rvcompra' ? tela(b) : base(qs, a, b);
  window.__pvAviso = AVISO_ART;
})();
