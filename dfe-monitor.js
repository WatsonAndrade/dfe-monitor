#!/usr/bin/env node
// Monitor dos portais DFe da SVRS: avisos, notícias, documentos e legislação.
// Node 18+, sem dependências.
//
//   node dfe-monitor.js check [--out changes.md] [--sistemas nfe,cte] [--sem-salvar]
//
// Na primeira execução só grava a linha de base. Nas seguintes compara com
// state/estado.json, escreve o resumo em --out (se houver novidade) e atualiza o estado.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BASE = 'https://dfe-portal.svrs.rs.gov.br';
const STATE_DIR = path.join(__dirname, 'state');
const ESTADO = path.join(STATE_DIR, 'estado.json');
const RELATORIO = path.join(STATE_DIR, 'relatorio.md');

const SISTEMAS = {
  Nfe: 'NF-e', Nfce: 'NFC-e', Cte: 'CT-e', Mdfe: 'MDF-e', Bpe: 'BP-e', Dce: 'DC-e',
  Nf3e: 'NF3e', Nfcom: 'NFCom', Nfag: 'NFAg', Nfgas: 'NFGas', Nfabi: 'NF-e ABI',
  Nff: 'Nff', One: 'One', Pes: 'Pes', Cff: 'Cff', Difal: 'Difal',
};
// chave -> nome da página no portal (/<Sistema>/<Página>)
const SECOES = { avisos: 'Avisos', noticias: 'Noticias', documentos: 'Documentos', legislacao: 'Legislacao' };
const TITULOS = { avisos: 'Avisos', noticias: 'Notícias', documentos: 'Documentos', legislacao: 'Legislação' };
const CONCORRENCIA_PORTAIS = 4;
const CONCORRENCIA_HEAD = 8;
const LIMITE_ISSUE = 60000; // o GitHub aceita 65536 caracteres no corpo da issue
const RESUMO_MAX = 300;

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m);
const texto = (h) =>
  decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);
const dataIso = (br) => br.split('/').reverse().join('-');

async function get(url, opts = {}) {
  let ultimo;
  for (let i = 1; i <= 4; i++) {
    try {
      const r = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(30000),
        headers: { 'user-agent': 'dfe-monitor (acompanhamento de avisos públicos)' },
        ...opts,
      });
      if (r.status >= 500) throw new Error(`${r.status} em ${url}`);
      if (!r.ok) throw Object.assign(new Error(`${r.status} em ${url}`), { fatal: true });
      return r;
    } catch (e) {
      ultimo = e;
      if (e.fatal) break;
      await new Promise((ok) => setTimeout(ok, 800 * i));
    }
  }
  throw new Error(`${ultimo.message}${ultimo.cause ? ` (${ultimo.cause.code})` : ''}`);
}
const html = async (p) => (await get(BASE + p)).text();

async function pool(itens, n, fn) {
  const out = new Array(itens.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < itens.length) {
        const k = i++;
        out[k] = await fn(itens[k]);
      }
    })
  );
  return out;
}

// Avisos, notícias e legislação usam o mesmo bloco <article class="conteudo-lista__item">.
function parseLista(h, sistema, secao) {
  const itens = [];
  for (const b of h.split(/<article class="conteudo-lista__item[^"]*">/).slice(1)) {
    const bloco = b.split('</article>')[0];
    const data = ((bloco.match(/datetime="\s*([\d/]+)"/) || [])[1] || '').trim();
    const h2 = (bloco.match(/conteudo-lista__item__titulo">([\s\S]*?)<\/h2>/) || [])[1] || '';
    const titulo = texto(h2);
    if (!titulo) continue;
    const idNum = (h2.match(/<a id="#(\d+)"/) || [])[1];
    const href = (h2.match(/href="([^"#][^"]*)"/) || [])[1] || '';
    const corpo = texto((bloco.match(/<\/header>([\s\S]*)$/) || [])[1] || '');
    itens.push({
      id: idNum || hash(titulo + data),
      data,
      titulo,
      categoria: texto((bloco.match(/label label-default[^>]*>([\s\S]*?)<\/a>/) || [])[1] || ''),
      resumo: corpo.slice(0, RESUMO_MAX),
      corpoHash: hash(corpo),
      url: href || (idNum ? `${BASE}/${sistema}/${secao}#${idNum}` : `${BASE}/${sistema}/${secao}`),
    });
  }
  return itens;
}

function parseDocumentos(h) {
  const docs = [];
  const re = /<a href="#" onclick="download_arquivo_estatico\('([^']+)',\s*(\d+),\s*'([^']+)'\);?"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(h))) {
    const [, sis, tipo, arquivoRaw, rotulo] = m;
    const arquivo = decode(arquivoRaw);
    docs.push({
      id: `${sis}/${tipo}/${arquivo}`,
      titulo: texto(rotulo),
      arquivo,
      url: `${BASE}/${sis}/DownloadArquivoEstatico/?sistema=${sis}&tipoArquivo=${tipo}&nomeArquivo=${encodeURIComponent(arquivo)}`,
      tamanho: '',
    });
  }
  const esperado = (h.match(/download_arquivo_estatico\(/g) || []).length - 1; // -1: definicao da funcao
  return { docs, esperado };
}

async function coletarSistema(chave) {
  const [av, no, dc, lg] = await Promise.all(Object.values(SECOES).map((s) => html(`/${chave}/${s}`)));
  const { docs, esperado } = parseDocumentos(dc);
  if (docs.length !== esperado) console.warn(`${chave}: a página tem ${esperado} downloads, li ${docs.length}`);
  return {
    avisos: parseLista(av, chave, 'Avisos'),
    noticias: parseLista(no, chave, 'Noticias'),
    documentos: docs,
    legislacao: parseLista(lg, chave, 'Legislacao'),
  };
}

async function tamanhoArquivo(url) {
  try {
    return (await get(url, { method: 'HEAD' })).headers.get('content-length') || '';
  } catch {
    return '';
  }
}

async function coletar(chaves, anterior) {
  const sistemas = {};
  const falhas = [];
  await pool(chaves, CONCORRENCIA_PORTAIS, async (chave) => {
    try {
      sistemas[chave] = await coletarSistema(chave);
    } catch (e) {
      falhas.push(`${chave}: ${e.message}`);
      if (anterior?.sistemas?.[chave]) sistemas[chave] = anterior.sistemas[chave];
    }
  });
  // tamanho de cada arquivo: um HEAD por URL, com o valor antigo de reserva se falhar
  const antigo = new Map();
  for (const d of Object.values(anterior?.sistemas || {})) for (const doc of d.documentos) antigo.set(doc.url, doc.tamanho);
  const todos = Object.entries(sistemas).filter(([c]) => !falhas.some((f) => f.startsWith(c + ':'))).flatMap(([, d]) => d.documentos);
  const urls = [...new Set(todos.map((d) => d.url))];
  const tamanhos = new Map();
  await pool(urls, CONCORRENCIA_HEAD, async (u) => tamanhos.set(u, (await tamanhoArquivo(u)) || antigo.get(u) || ''));
  for (const d of todos) d.tamanho = tamanhos.get(d.url);
  return { estado: { coletadoEm: new Date().toISOString(), sistemas }, falhas };
}

function indexar(estado, secao) {
  const mapa = new Map();
  for (const [sis, dados] of Object.entries(estado.sistemas)) {
    for (const item of dados[secao] || []) {
      const e = mapa.get(item.id);
      if (e) e.sistemas.push(sis);
      else mapa.set(item.id, { item, sistemas: [sis] });
    }
  }
  return mapa;
}

const textoMudou = (a, b) => a.titulo !== b.titulo || a.corpoHash !== b.corpoHash;
// documento só conta como trocado se os dois tamanhos são conhecidos
const arquivoMudou = (a, b) => Boolean(a.tamanho && b.tamanho && a.tamanho !== b.tamanho);
const mudou = { avisos: textoMudou, noticias: textoMudou, legislacao: textoMudou, documentos: arquivoMudou };

function diffSecao(secao, antes, depois) {
  const A = indexar(antes, secao);
  const B = indexar(depois, secao);
  const r = { novos: [], alterados: [], removidos: [] };
  for (const [id, b] of B) {
    const a = A.get(id);
    if (!a) r.novos.push(b);
    else if (mudou[secao](a.item, b.item)) r.alterados.push(b);
  }
  for (const [id, a] of A) if (!B.has(id)) r.removidos.push(a);
  return r;
}

const nomes = (sis) => sis.map((s) => SISTEMAS[s] || s).join(', ');
const porData = (x, y) => dataIso(y.item.data || '').localeCompare(dataIso(x.item.data || ''));

function linhaItem(e, secao) {
  const { item, sistemas } = e;
  if (secao === 'documentos') {
    const kb = item.tamanho ? ` (${Math.round(item.tamanho / 1024)} KB)` : '';
    return `- [${item.titulo}](${item.url})${kb} - ${nomes(sistemas)}\n  - arquivo: \`${item.arquivo}\``;
  }
  const resumo = item.resumo ? `\n  - ${item.resumo.replace(/\s+/g, ' ')}${item.resumo.length >= RESUMO_MAX ? '...' : ''}` : '';
  return `- **${item.data}** [${item.titulo}](${item.url}) - ${nomes(sistemas)}${resumo}`;
}

function montarResumo(diffs, falhas) {
  const L = [`# Novidades DFe - ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, ''];
  const rot = { novos: 'Novos', alterados: 'Alterados', removidos: 'Removidos' };
  const rotDoc = { novos: 'Novos', alterados: 'Arquivo substituído (mesmo nome, tamanho novo)', removidos: 'Removidos do portal' };
  for (const secao of Object.keys(SECOES)) {
    for (const tipo of ['novos', 'alterados', 'removidos']) {
      const lista = diffs[secao][tipo];
      if (!lista.length) continue;
      L.push(`## ${TITULOS[secao]} - ${(secao === 'documentos' ? rotDoc : rot)[tipo]} (${lista.length})`, '');
      for (const e of [...lista].sort(porData)) L.push(linhaItem(e, secao));
      L.push('');
    }
  }
  if (falhas.length) L.push('## Portais que falharam nesta checagem', '', ...falhas.map((f) => `- ${f}`), '');
  let out = L.join('\n');
  if (out.length > LIMITE_ISSUE) out = out.slice(0, LIMITE_ISSUE) + '\n\n... (cortado: muitas novidades)';
  return out;
}

function montarRelatorio(estado) {
  const L = ['# Estado do monitor DFe', '', `Coletado em: ${estado.coletadoEm}`, '',
    '| Portal | Avisos | Notícias | Documentos | Legislação | Último aviso |', '|---|---|---|---|---|---|'];
  for (const [chave, d] of Object.entries(estado.sistemas)) {
    const ult = [...d.avisos].sort((a, b) => dataIso(b.data).localeCompare(dataIso(a.data)))[0];
    L.push(`| ${SISTEMAS[chave] || chave} | ${d.avisos.length} | ${d.noticias.length} | ${d.documentos.length} | ${d.legislacao.length} | ${ult ? `${ult.data} - ${ult.titulo}` : '-'} |`);
  }
  return L.join('\n') + '\n';
}

function salvar(estado) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 1));
  fs.writeFileSync(RELATORIO, montarRelatorio(estado));
}

function opcao(nome) {
  const i = process.argv.indexOf(nome);
  return i > 0 ? process.argv[i + 1] : undefined;
}

async function check() {
  const filtro = opcao('--sistemas')?.split(',').map((s) => s.trim().toLowerCase());
  const chaves = Object.keys(SISTEMAS).filter((c) => !filtro || filtro.includes(c.toLowerCase()));
  if (!chaves.length) throw new Error('nenhum sistema válido em --sistemas');
  const out = opcao('--out');
  const semSalvar = process.argv.includes('--sem-salvar');

  const anterior = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : null;
  const { estado, falhas } = await coletar(chaves, anterior);
  if (falhas.length) falhas.forEach((f) => console.error('FALHA', f));
  if (falhas.length === chaves.length) throw new Error('todos os portais falharam');

  // sistemas que não rodaram agora (--sistemas ou falha) mantêm o estado antigo
  const novo = { coletadoEm: estado.coletadoEm, sistemas: { ...(anterior?.sistemas || {}), ...estado.sistemas } };
  const total = (s) => Object.values(novo.sistemas).reduce((n, d) => n + d[s].length, 0);
  const contagem = `${Object.keys(novo.sistemas).length} portais, ${total('avisos')} avisos, ${total('noticias')} notícias, ${total('documentos')} documentos, ${total('legislacao')} atos`;

  if (!anterior) {
    console.log(`Linha de base criada: ${contagem}.`);
    if (!semSalvar) salvar(novo);
    return;
  }

  // portal ainda sem estado entra como linha de base, não como novidade
  const base = { sistemas: { ...anterior.sistemas } };
  for (const c of Object.keys(novo.sistemas)) base.sistemas[c] ??= novo.sistemas[c];

  const diffs = {};
  let n = 0;
  for (const secao of Object.keys(SECOES)) {
    diffs[secao] = diffSecao(secao, base, novo);
    n += diffs[secao].novos.length + diffs[secao].alterados.length + diffs[secao].removidos.length;
  }

  if (!n) {
    console.log(`Nada novo. (${contagem})`);
    return;
  }
  const resumo = montarResumo(diffs, falhas);
  console.log(resumo);
  if (out) fs.writeFileSync(out, resumo);
  if (!semSalvar) salvar(novo);
}

(async () => {
  if (process.argv[2] !== 'check') {
    console.log('uso: node dfe-monitor.js check [--out arquivo.md] [--sistemas nfe,cte] [--sem-salvar]');
    process.exit(1);
  }
  await check();
})().catch((e) => {
  console.error('Erro:', e.message);
  process.exit(1);
});
