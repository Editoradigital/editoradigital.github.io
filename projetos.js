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
  R.projetos = async () => `${CSS}<div class="proj"><h1>Meus projetos</h1>
<p class="muted">Área separada da livraria. Cada projeto abre na página dele, sem mexer na loja.</p>
<div class="proj-g">${PROJ.map(card).join('')}</div></div>`;
})();
