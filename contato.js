// "Fale conosco": formulário de atendimento (salva no Supabase) e a caixa de mensagens do dono (#/admin/mensagens).
(function () {
  'use strict';
  const sb = () => window.__sb;
  const ASSUNTOS = [['compra', 'Dúvida antes de comprar'], ['acesso', 'Comprei e não consigo abrir o livro'], ['reembolso', 'Quero desistir da compra (reembolso)'], ['autor', 'Publicar meu livro'], ['outro', 'Outro assunto']];
  const nomeAss = v => (ASSUNTOS.find(a => a[0] === v) || [, v])[1];
  const dataBR = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  R.contato = async (p) => {
    let email = ''; try { email = (await sb().auth.getSession()).data.session?.user?.email || ''; } catch { }
    const ass = p && p.get ? p.get('assunto') : '';
    return `<form class="form card" id="fcontato" novalidate><h1>Fale conosco</h1>
  <p class="muted" style="margin-top:-6px">Escreva sua dúvida ou problema. Respondemos pelo e-mail que você informar, em até 2 dias úteis.</p>
  <label for="cnome">Seu nome</label><input id="cnome" name="nome" autocomplete="name" maxlength="80" required>
  <label for="cemail">Seu e-mail</label><input id="cemail" name="email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="120" value="${esc(email)}" required>
  <label for="cass">Assunto</label><select id="cass" name="assunto">${ASSUNTOS.map(a => `<option value="${a[0]}"${a[0] === ass ? ' selected' : ''}>${a[1]}</option>`).join('')}</select>
  <label for="cped">Número do pedido <span class="muted">(se tiver)</span></label><input id="cped" name="pedido" maxlength="60">
  <label for="cmsg">Mensagem</label><textarea id="cmsg" name="mensagem" rows="5" minlength="10" maxlength="2000" required></textarea>
  <div aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden"><input name="site" tabindex="-1" autocomplete="off"></div>
  <div class="alert err" id="cerr" hidden></div><button class="btn buy">Enviar mensagem</button>
  <p class="small muted">Para desistir de uma compra, você tem 7 dias a partir do pagamento. Veja os <a href="#/termos">termos de compra e trocas</a>.</p></form>`;
  };

  document.addEventListener('submit', async ev => {
    const f = ev.target; if (f.id !== 'fcontato') return; ev.preventDefault();
    const err = f.querySelector('#cerr'), btn = f.querySelector('button.btn'); err.hidden = true;
    const v = k => String(f.elements[k].value || '').trim();
    const falha = m => { err.textContent = m; err.hidden = false; };
    if (v('site')) return; // robô
    const d = { nome: v('nome'), email: v('email').toLowerCase(), assunto: v('assunto'), pedido: v('pedido') || null, mensagem: v('mensagem') };
    if (d.nome.length < 2) return falha('Escreva seu nome.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return falha('Confira o e-mail: é por ele que vamos responder.');
    if (d.mensagem.length < 10) return falha('Conte um pouco mais na mensagem (pelo menos 10 letras).');
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      const { error } = await sb().from('contatos').insert(d);
      if (error) throw error;
      f.outerHTML = `<section class="form card"><h1>Mensagem enviada</h1><div class="alert ok">Recebemos sua mensagem. Vamos responder no e-mail <b>${esc(d.email)}</b> em até 2 dias úteis. Confira também a caixa de spam.</div><p><a class="btn" href="#/">Voltar para a loja</a></p></section>`; scrollTo(0, 0);
    } catch (x) { btn.disabled = false; btn.textContent = 'Enviar mensagem'; falha('Não consegui enviar agora. Confira a internet e tente de novo.'); }
  });

  // Dono: caixa de mensagens
  window.__msgNovas = async () => { const { count } = await sb().from('contatos').select('id', { count: 'exact', head: true }).eq('lido', false); return count || 0; };
  async function caixa() {
    const { data, error } = await sb().from('contatos').select('*').order('criado_em', { ascending: false }).limit(200);
    if (error) return `<div class="alert err">Não consegui abrir as mensagens: ${esc(error.message)}</div>`;
    const item = m => `<div class="card msg${m.lido ? '' : ' nova'}" style="margin:10px 0${m.lido ? '' : ';border:2px solid #f59e0b'}">
      <div class="small muted">${dataBR(m.criado_em)} · ${esc(nomeAss(m.assunto))}${m.pedido ? ' · Pedido ' + esc(m.pedido) : ''}${m.lido ? '' : ' · <b>Nova</b>'}</div>
      <p style="margin:6px 0"><b>${esc(m.nome)}</b> · ${esc(m.email)}</p><p style="white-space:pre-wrap;margin:6px 0">${esc(m.mensagem)}</p>
      <div class="adm-bt"><a class="btn sm buy" href="mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Editora Digital: ' + nomeAss(m.assunto))}">Responder por e-mail</a>
      <button class="btn sm ghost" data-msg-lido="${m.id}" data-v="${m.lido ? 0 : 1}">${m.lido ? 'Marcar como nova' : 'Marcar como respondida'}</button>
      <button class="btn sm ghost perigo" data-msg-del="${m.id}">Apagar</button></div></div>`;
    return `<section><p><a href="#/admin">← Painel</a></p><h1>Mensagens dos clientes</h1>
      <p class="small muted">Chegam pelo Fale conosco do site. Responda pelo seu e-mail e marque como respondida.</p>
      ${(data || []).map(item).join('') || '<p class="muted">Nenhuma mensagem ainda.</p>'}</section>`;
  }
  const adminAntes = R.admin;
  R.admin = async (p, sub, id) => sub === 'mensagens' ? (soDono() ? caixa() : '') : adminAntes(p, sub, id);
  document.addEventListener('click', async ev => {
    const t = ev.target.closest('[data-msg-lido],[data-msg-del]'); if (!t || !isDono()) return;
    try {
      if (t.dataset.msgDel) { if (!confirm('Apagar esta mensagem?')) return; const { error } = await sb().from('contatos').delete().eq('id', t.dataset.msgDel); if (error) throw error; }
      else { const { error } = await sb().from('contatos').update({ lido: t.dataset.v === '1' }).eq('id', t.dataset.msgLido); if (error) throw error; }
      $('#app').innerHTML = await caixa();
    } catch (x) { toast('Não consegui: ' + x.message); }
  });
})();
