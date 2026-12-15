// "Meus projetos": área separada da livraria (não entra no sitemap nem na vitrine).
// Cada projeto abre na página dele. Depois dá para tirar daqui e levar para um site próprio.
(function () {
  'use strict';
  const PROJ = [
    { id: 'medicao', nome: 'Medição de Obra', txt: 'Mapa da obra, FVS, aprovação e medição por empreiteiro.', url: 'https://claude.ai/artifact/42MZHKspSD2E5XQYRbEMqi', cor: '#04a653',
      ic: '<path d="M3 17 17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>' },
    { id: 'outorga', nome: 'Outorga de poço', txt: 'Registro ou outorga na SEMAD, documentos, mapa e ficha do cliente.', url: 'https://claude.ai/artifact/3AMTYHr6WyEqujaXgw8wii', cor: '#0a5aa0',
      ic: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>' }
  ];
  const CSS = `<style>.proj h1{margin:0 0 4px}.proj-g{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:14px}
.proj-c{display:flex;flex-direction:column;gap:10px;border-top:6px solid var(--pc)}.proj-c .ph{display:flex;align-items:center;gap:12px}
.proj-c .pi{width:46px;height:46px;border-radius:12px;background:var(--pc);display:grid;place-items:center;flex:none}
.proj-c .pi svg{width:26px;height:26px;stroke:#fff;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.proj-c h2{margin:0;font-size:1.15rem}.proj-c p{margin:0}.proj-c .btn{background:var(--pc);color:#fff;border:0;width:100%}</style>`;
  const card = p => `<section class="card proj-c" style="--pc:${p.cor}"><div class="ph"><span class="pi"><svg viewBox="0 0 24 24">${p.ic}</svg></span><h2>${p.nome}</h2></div>
<p class="muted">${p.txt}</p><a class="btn" href="${p.url}" target="_blank" rel="noopener">Abrir ${p.nome}</a></section>`;
  // PDFs de projetos (só o dono): arquivo cifrado no site, chave na tabela projetos_arq (só admin lê).
  const b64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
  const esc = t => String(t || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.__abrirProjeto = async (id, el) => {
    const w = window.open('', '_blank');
    const txt = el ? el.textContent : '';
    try {
      if (el) el.textContent = 'Abrindo...';
      const { data, error } = await window.__sb.from('projetos_arq').select('arquivo,chave').eq('id', id).single();
      if (error || !data) throw error || new Error('sem acesso');
      const r = await fetch(data.arquivo + '?t=' + Date.now());
      const buf = new Uint8Array(await r.arrayBuffer());
      const key = await crypto.subtle.importKey('raw', b64(data.chave), 'AES-GCM', false, ['decrypt']);
      const pdf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, key, buf.slice(12));
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      if (w) w.location.href = url; else location.href = url;
    } catch (e) {
      if (w) w.close();
      alert('Não consegui abrir o PDF. Entre como dono e tente de novo.');
    } finally { if (el) el.textContent = txt; }
  };
  async function listaPdfs() {
    if (!(typeof isDono === 'function' && isDono()) || !window.__sb) return '';
    let rows = [];
    try {
      const { data } = await window.__sb.from('projetos_arq').select('id,nome,descricao,atualizado_em').order('atualizado_em', { ascending: false });
      rows = data || [];
    } catch (e) { rows = []; }
    const itens = rows.length ? rows.map(r => `<section class="card proj-c" style="--pc:#5b4bc4"><div class="ph"><span class="pi"><svg viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/><path d="M4 10h9v10M13 14h7"/></svg></span><h2>${esc(r.nome)}</h2></div>
<p class="muted">${esc(r.descricao)}</p><button class="btn" onclick="__abrirProjeto('${esc(r.id)}',this)">Abrir PDF</button></section>`).join('')
      : '<p class="muted">Nenhum PDF ainda.</p>';
    return `<h2 style="margin:22px 0 0">Projetos arquitetônicos (PDF)</h2><p class="muted">Só você vê esta parte.</p><div class="proj-g">${itens}</div>`;
  }
  R.projetos = async () => `${CSS}<div class="proj"><h1>Meus projetos</h1>
<p class="muted">Área separada da livraria. Cada projeto abre na página dele, sem mexer na loja.</p>
<div class="proj-g">${PROJ.map(card).join('')}${(typeof isDono === 'function' && isDono()) ? card({ id: 'rv', nome: 'Projeto padrão prefeitura', txt: 'Rio Verde: questionário, foto do rascunho e pré-projeto na hora.', url: '#/projetos/rv', cor: '#c0392b', ic: '<path d="M3 21V9l9-6 9 6v12z"/><path d="M9 21v-6h6v6"/>' }).replace(' target="_blank" rel="noopener"', '') + card({ id: 'pub', nome: 'Projeto arquitetônico (público)', txt: 'Pedidos dos clientes, prévia, pagamento de R$ 500 e ajustes (WhatsApp, abrir ao público).', url: '#/projeto/admin', cor: '#1f8f4e', ic: '<path d="M3 21V9l9-6 9 6v12z"/><path d="M12 13v5M9.5 15.5h5"/>' }).replace(' target="_blank" rel="noopener"', '') : ''}</div>${await listaPdfs()}</div>`;
})();
// Pré-projeto do Modo dono (#/projetos/rv): o código não fica mais no site; vem do servidor (função projeto-gera) só para o dono logado.
(function () {
  let carga = null;
  function rv() {
    if (window.__rv || carga) return carga;
    if (!(typeof isDono === 'function' && isDono()) || !window.__sb) return null;
    carga = (async () => {
      try {
        const { data, error } = await window.__sb.functions.invoke('projeto-gera', { body: { codigo: true } });
        if (error || typeof data !== 'string' || !data.includes('__rv')) throw error || new Error('sem código');
        const s = document.createElement('script'); s.textContent = data; document.head.appendChild(s);
        if (/^#\/projetos\/rv/.test(location.hash)) dispatchEvent(new HashChangeEvent('hashchange'));
      } catch (e) { console.error(e); carga = null; }
    })();
    return carga;
  }
  addEventListener('hashchange', () => { if (/^#\/projetos/.test(location.hash)) rv(); });
  let n = 0; const t = setInterval(() => { if (window.__rv || ++n > 20) return clearInterval(t); if (/^#\/projetos/.test(location.hash) && window.__sb) rv(); }, 500);
})();
