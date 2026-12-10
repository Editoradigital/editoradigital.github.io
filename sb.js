// Ponte: a loja usa a mesma API do protótipo, agora gravando no Supabase.
(function () {
  const URL_SB = 'https://srupdryynsnkqfgzcnqm.supabase.co';
  const KEY = 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ';
  const sb = window.supabase.createClient(URL_SB, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
  window.__sb = sb;
  const pub = p => p ? `${URL_SB}/storage/v1/object/public/capas/${p}` : null;
  const err = e => { if (e) throw new Error(e.message || 'erro no servidor'); };

  const rowToBook = r => ({ title: r.title, subtitle: r.subtitle || '', author: r.author || 'Editora Digital', cat: r.cat, desc: r.description || '',
    priceCents: r.price_cents, promoDeCents: (r.promo_de_cents > r.price_cents ? r.promo_de_cents : 0), mpLink: r.mp_link || '', pages: r.pages || null, coverAsset: pub(r.cover_path), pdfAsset: r.pdf_path || null, bonus: Array.isArray(r.bonus) ? r.bonus : [],
    pdfName: r.title + '.pdf', status: r.status, created: Date.parse(r.created_at), coverV: 1, demo: false });
  const bookToRow = (id, d) => ({ id, title: d.title, subtitle: d.subtitle || '', author: d.author || 'Editora Digital', cat: d.cat, description: d.desc || '',
    price_cents: d.priceCents | 0, mp_link: d.mpLink || null, pages: d.pages || null,
    cover_path: d.coverAsset ? String(d.coverAsset).split('/capas/').pop() : null, pdf_path: d.pdfAsset || null,
    status: d.status === 'published' ? 'published' : 'draft', updated_at: new Date().toISOString(),
    ...(d.created ? { created_at: new Date(d.created).toISOString() } : {}) });
  const snap = (id, data) => ({ id, exists: data != null, data: () => data });

  function doc(path) {
    const [col, id] = path.split('/');
    if (col === 'books') return {
      async get() { const { data, error } = await sb.from('books').select('*').eq('id', id).maybeSingle(); err(error); return snap(id, data ? rowToBook(data) : null); },
      async set(d) { const { error } = await sb.from('books').upsert(bookToRow(id, d)); err(error); },
      async update(d) { const cur = (await this.get()).data() || {}; return this.set({ ...cur, ...d }); },
      async delete() { const { error } = await sb.from('books').delete().eq('id', id); err(error); } };
    return {
      async get() { const { data, error } = await sb.from('kv').select('data').eq('path', path).maybeSingle(); err(error); return snap(path.split('/').pop(), data ? data.data : null); },
      async set(d) { const { error } = await sb.from('kv').upsert({ path, data: d, updated_at: new Date().toISOString() }); err(error); },
      async update(d) { const cur = (await this.get()).data() || {}; return this.set({ ...cur, ...d }); },
      async delete() { const { error } = await sb.from('kv').delete().eq('path', path); err(error); } };
  }
  function collection(name) {
    return { async get() {
      if (name === 'books') { const { data, error } = await sb.from('books').select('*').order('created_at', { ascending: false }); err(error); return { docs: (data || []).map(r => snap(r.id, rowToBook(r))) }; }
      const { data, error } = await sb.from('kv').select('path,data').like('path', name + '/%'); err(error);
      return { docs: (data || []).filter(r => r.path.split('/').length === 2).map(r => snap(r.path.split('/')[1], r.data)) }; } };
  }
  const db = { doc, collection };
  const uid = async () => (await sb.auth.getSession()).data.session?.user?.id || null;
  const isAdmin = async () => { if (!(await uid())) return false; const { data } = await sb.rpc('is_admin'); return !!data; };
  const user = { id: uid, isOwner: isAdmin };
  const assets = { async upload(blob, { type, folder } = {}) {
    const ext = type === 'application/pdf' ? 'pdf' : (type || '').split('/')[1] || 'png';
    const nome = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '') + '.' + ext;
    if (type === 'application/pdf') { const p = `${folder}/${nome}`; const { error } = await sb.storage.from('pdfs').upload(p, blob, { contentType: type }); err(error); return { id: p }; }
    const { error } = await sb.storage.from('capas').upload(nome, blob, { contentType: type }); err(error); return { id: pub(nome) }; } };
  window.claude = { use: async n => (n === 'db' ? db : n === 'user' ? user : n === 'assets' ? assets : null) };

  // PDFs privados: "sbpdf:caminho" vem da função pdf-seguro (com marca d'água do comprador)
  const f0 = window.fetch.bind(window);
  window.fetch = async (u, o) => {
    if (typeof u === 'string' && u.startsWith('sbprev:')) { // amostra grátis (1º capítulo), sem login
      const r = await f0(URL_SB + '/functions/v1/pdf-previa', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ livro: u.slice(7) }) });
      if (!r.ok) throw new Error('amostra indisponível'); return r; }
    if (typeof u === 'string' && u.startsWith('sbpdf:')) {
      // entregue pela função pdf-seguro, já com o e-mail do comprador marcado em cada página
      const { data: ss } = await sb.auth.getSession(); const tk = ss?.session?.access_token; if (!tk) throw new Error('entre na sua conta');
      const r = await f0(URL_SB + '/functions/v1/pdf-seguro', { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ path: u.slice(6) }) });
      if (!r.ok) throw new Error('sem acesso a este PDF'); return r; }
    return f0(u, o);
  };

  // login: e-mail + senha (cria a conta se ainda não existir)
  window.__sbEntrar = async (email, senha) => {
    let r = await sb.auth.signInWithPassword({ email, password: senha });
    if (r.error) {
      const s = await sb.auth.signUp({ email, password: senha });
      if (s.error) { if (/registered|exists/i.test(s.error.message)) throw new Error('Senha incorreta.'); if (/rate limit/i.test(s.error.message)) throw new Error('Muitos cadastros agora. Tente de novo em alguns minutos.'); if (/password/i.test(s.error.message)) throw new Error('Senha fraca: use pelo menos 6 caracteres, com letras e números.'); if (/email/i.test(s.error.message)) throw new Error('E-mail inválido. Confira e tente de novo.'); throw new Error(s.error.message); }
      if (!s.data.session) {
        // e-mail que já tem conta: o Supabase não diz "já existe", devolve um usuário sem identidades
        if (s.data.user && Array.isArray(s.data.user.identities) && s.data.user.identities.length === 0) throw new Error('Senha incorreta. Confira a senha ou toque em Esqueci minha senha.');
        r = await sb.auth.signInWithPassword({ email, password: senha }); if (r.error) throw new Error('Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre de novo.'); }
    }
    C.uid = await uid(); C.owner = await isAdmin(); C.email = email;
  };
  // login do dono com CPF + senha (função login-cpf; só contas de admin com CPF ligado)
  window.__sbEntrarCpf = async (cpf, senha) => {
    const r = await f0(URL_SB + '/functions/v1/login-cpf', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ cpf, senha }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error((j.error || 'CPF ou senha incorretos.') + (r.status === 401 ? ' Clientes entram com o e-mail.' : ''));
    const { error } = await sb.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token }); if (error) throw new Error('Não consegui entrar. Tente de novo.');
    C.uid = await uid(); C.owner = await isAdmin(); try { C.email = (await sb.auth.getUser()).data.user?.email || ''; } catch { }
  };
  window.__sbSair = () => sb.auth.signOut();
  window.__sbRecuperar = async (email) => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Digite um e-mail válido.');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw new Error(/rate limit/i.test(error.message) ? 'Muitos pedidos agora. Tente de novo em alguns minutos.' : error.message);
  };
  window.__sbNovaSenha = async (senha) => {
    const { error } = await sb.auth.updateUser({ password: senha });
    if (error) throw new Error(/session/i.test(error.message) ? 'O link expirou. Peça um novo em Esqueci minha senha.' : error.message);
    await sb.auth.signOut(); try { localStorage.removeItem('sessao'); } catch { }
  };
  // link do e-mail de recuperação: abre a tela de senha nova
  if (/type=recovery/.test(location.hash)) window.__recuperando = true;
  sb.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY' || window.__recuperando) { window.__recuperando = false; setTimeout(() => location.replace('#/nova-senha'), 50); } });
})();
