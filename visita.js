// Conta visitas da loja (Editora Digital) em visitas_dia. O site de projetos tem o contador dele (contar_visita, em projeto/pa.js).
// Conta visitas do site. Só manda "+1" para o banco: sem IP, sem e-mail, sem cookie de terceiros.
// Cada aparelho conta como 1 pessoa por dia (marca só a data no próprio aparelho). O aparelho do dono não conta.
(function () {
  try {
    var ua = navigator.userAgent || '';
    if (navigator.webdriver || /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i.test(ua)) return;
    var nova = true;
    try {
      if (localStorage.getItem('ed-nao-contar') === '1') return;
      var hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      nova = localStorage.getItem('ed-visto') !== hoje;
      localStorage.setItem('ed-visto', hoje);
    } catch (e) { }
    fetch('https://srupdryynsnkqfgzcnqm.supabase.co/rest/v1/rpc/contar_visita_loja', {
      method: 'POST', keepalive: true, credentials: 'omit',
      headers: { apikey: 'sb_publishable_-daH7YVp9l9vbmpQQidEtw_rX1FrKRJ', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nova: nova })
    }).catch(function () { });
  } catch (e) { }
})();
