const express = require('express');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const CNJ_APIKEY = process.env.CNJ_APIKEY || '';
const cache = new Map();
const UA = { 'User-Agent': '77xBuscas/1.0' };

async function getJSON(url, opts = {}) {
  const r = await fetch(url, { headers: { ...UA, ...(opts.headers||{}) }, ...opts });
  const txt = await r.text();
  let data; try { data = JSON.parse(txt); } catch { data = { raw: txt }; }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return data;
}

app.get('/api/health', (_, res) => res.json({ ok: true }));

app.get('/api/cnpj/:cnpj', async (req, res) => {
  try {
    const c = String(req.params.cnpj).replace(/\D/g,'');
    if (c.length !== 14) throw new Error('CNPJ precisa 14 dígitos');
    const k = 'cnpj:' + c;
    let d = cache.get(k);
    if (!d) { d = await getJSON(`https://brasilapi.com.br/api/cnpj/v1/${c}`); cache.set(k, d); }
    res.json({ ok: true, tipo: 'cnpj', data: d });
  } catch (e) { res.status(400).json({ ok: false, erro: e.message }); }
});

app.get('/api/cep/:cep', async (req, res) => {
  try {
    const c = String(req.params.cep).replace(/\D/g,'');
    if (c.length !== 8) throw new Error('CEP precisa 8 dígitos');
    const k = 'cep:' + c;
    let d = cache.get(k);
    if (!d) { d = await getJSON(`https://viacep.com.br/ws/${c}/json/`); cache.set(k, d); }
    if (d.erro) throw new Error('CEP não encontrado');
    res.json({ ok: true, tipo: 'cep', data: d });
  } catch (e) { res.status(400).json({ ok: false, erro: e.message }); }
});

app.get('/api/ddd/:ddd', async (req, res) => {
  try {
    const d = String(req.params.ddd).replace(/\D/g,'');
    if (d.length !== 2) throw new Error('DDD 2 dígitos');
    const k = 'ddd:' + d;
    let r = cache.get(k);
    if (!r) { r = await getJSON(`https://brasilapi.com.br/api/ddd/v1/${d}`); cache.set(k, r); }
    res.json({ ok: true, tipo: 'ddd', data: r });
  } catch (e) { res.status(400).json({ ok: false, erro: e.message }); }
});

app.get('/api/diario', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ ok:false, erro:'q vazio' });
  try {
    const d = await getJSON('https://queridodiario.ok.org.br/api/gazettes?' + new URLSearchParams({ querystring: q, size: '20' }));
    res.json({ ok: true, tipo: 'diario', data: d });
  } catch (e) { res.status(400).json({ ok: false, erro: e.message }); }
});

app.post('/api/processos', async (req, res) => {
  const nome = String(req.body?.nome || '').trim();
  if (!nome) return res.status(400).json({ ok:false, erro:'nome vazio' });
  if (!CNJ_APIKEY) return res.json({ ok:true, tipo:'processos', data:{ aviso:'CNJ_APIKEY não configurada' } });
  try {
    const d = await getJSON('https://api-publica.datajud.cnj.jus.br/api_publica_tjsp/_search', {
      method: 'POST',
      headers: { 'Authorization': 'APIKey ' + CNJ_APIKEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { match: { partes: nome } }, size: 10 })
    });
    res.json({ ok: true, tipo: 'processos', data: d });
  } catch (e) { res.status(400).json({ ok: false, erro: e.message }); }
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')))if (require.main === module) {
  app.listen(PORT, () => console.log('77X BUSCAS em http://localhost:' + PORT));
}
module.exports = app;
