// Topo das páginas fixas (livro, catálogo, blog, calculadoras, academia): mesmo cabeçalho da loja.
(function () {
  var d = document;
  var ler = function (k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  var q = d.getElementById('qtd'), c = ler('carrinho');
  if (q) q.textContent = Array.isArray(c) ? c.length : 0;
  var s = ler('sessao'), a = d.getElementById('conta');
  if (a && s) { var dono = s.role === 'dono'; a.innerHTML = '<small>Olá, ' + (dono ? 'dono' : 'cliente') + '</small><b>Minha conta</b>'; a.href = dono ? '/#/admin' : '/#/conta'; }
  var f = d.getElementById('busca');
  if (f) f.onsubmit = function (e) { e.preventDefault(); location.href = '/#/catalogo?q=' + encodeURIComponent(d.getElementById('bq').value) + '&cat=' + encodeURIComponent(d.getElementById('bcat').value); };
  var t = d.getElementById('tema');
  if (t) t.onclick = function () { var h = d.documentElement; h.dataset.theme = h.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('theme', h.dataset.theme); } catch (e) { } };
  var on = d.querySelector('#strip a.on');
  if (on) { var st = on.parentNode; st.scrollLeft = on.offsetLeft - (st.clientWidth - on.offsetWidth) / 2; }
})();
