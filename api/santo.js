const CACHE_SANTOS_EN = new Map();
const CACHE_LIBROS_EN = new Map();
const CACHE_PERSONAJES_EN = new Map();
const CACHE_TEXTOS_EN = new Map();

const LIBROS_CANON_EN = {
  genesis: 'Genesis',
  exodo: 'Exodus',
  levitico: 'Leviticus',
  numeros: 'Numbers',
  deuteronomio: 'Deuteronomy',
  josue: 'Joshua',
  jueces: 'Judges',
  rut: 'Ruth',
  '1samuel': '1 Samuel',
  '1_samuel': '1 Samuel',
  '2samuel': '2 Samuel',
  '2_samuel': '2 Samuel',
  '1reyes': '1 Kings',
  '1_reyes': '1 Kings',
  '2reyes': '2 Kings',
  '2_reyes': '2 Kings',
  '1cronicas': '1 Chronicles',
  '1_cronicas': '1 Chronicles',
  '2cronicas': '2 Chronicles',
  '2_cronicas': '2 Chronicles',
  esdras: 'Ezra',
  nehemias: 'Nehemiah',
  tobias: 'Tobit',
  judit: 'Judith',
  ester: 'Esther',
  '1macabeos': '1 Maccabees',
  '1_macabeos': '1 Maccabees',
  '2macabeos': '2 Maccabees',
  '2_macabeos': '2 Maccabees',
  job: 'Job',
  salmos: 'Psalms',
  proverbios: 'Proverbs',
  eclesiastes: 'Ecclesiastes',
  cantares: 'Song of Songs',
  cantar: 'Song of Songs',
  sabiduria: 'Wisdom',
  eclesiastico: 'Sirach (Ecclesiasticus)',
  siracida: 'Sirach (Ecclesiasticus)',
  isaias: 'Isaiah',
  jeremias: 'Jeremiah',
  lamentaciones: 'Lamentations',
  baruc: 'Baruch',
  ezequiel: 'Ezekiel',
  daniel: 'Daniel',
  oseas: 'Hosea',
  joel: 'Joel',
  amos: 'Amos',
  abdias: 'Obadiah',
  jonas: 'Jonah',
  miqueas: 'Micah',
  nahum: 'Nahum',
  habacuc: 'Habakkuk',
  sofonias: 'Zephaniah',
  ageo: 'Haggai',
  zacarias: 'Zechariah',
  malaquias: 'Malachi',
  mateo: 'Matthew',
  marcos: 'Mark',
  lucas: 'Luke',
  juan: 'John',
  hechos: 'Acts of the Apostles',
  romanos: 'Romans',
  '1corintios': '1 Corinthians',
  '1_corintios': '1 Corinthians',
  '2corintios': '2 Corinthians',
  '2_corintios': '2 Corinthians',
  galatas: 'Galatians',
  efesios: 'Ephesians',
  filipenses: 'Philippians',
  colosenses: 'Colossians',
  '1tesalonicenses': '1 Thessalonians',
  '1_tesalonicenses': '1 Thessalonians',
  '2tesalonicenses': '2 Thessalonians',
  '2_tesalonicenses': '2 Thessalonians',
  '1timoteo': '1 Timothy',
  '1_timoteo': '1 Timothy',
  '2timoteo': '2 Timothy',
  '2_timoteo': '2 Timothy',
  tito: 'Titus',
  filemon: 'Philemon',
  hebreos: 'Hebrews',
  santiago: 'James',
  '1pedro': '1 Peter',
  '1_pedro': '1 Peter',
  '2pedro': '2 Peter',
  '2_pedro': '2 Peter',
  '1juan': '1 John',
  '1_juan': '1 John',
  '2juan': '2 John',
  '2_juan': '2 John',
  '3juan': '3 John',
  '3_juan': '3 John',
  judas: 'Jude',
  apocalipsis: 'Revelation'
};

function limpiarEtiquetasHtmlTraducidas(str) {
  return String(str || '')
    .replace(/<\s*(\/?)\s*(strong|b|em|i|u|p|br|span)\b([^>]*)>/gi, (_, slash, tag, attrs) => {
      const cleanTag = tag.toLowerCase();
      if (cleanTag === 'br') return '<br>';
      if (cleanTag === 'span' && !slash && /heretic/i.test(attrs || '')) {
        return '<span class="accar-heretic-name">';
      }
      return `<${slash ? '/' : ''}${cleanTag}${slash ? '' : (attrs || '')}>`;
    })
    .replace(/&\s*nbsp\s*;/gi, ' ')
    .replace(/\(\s*CIC\s+(\d+)/g, '(CCC $1')
    .replace(/\bSantiago\s+the\s+Less(?:er)?\b/gi, 'Saint James the Less')
    .replace(/\bSantiago\b(?!\s+de\b)/g, 'James')
    .replace(/\bArrio\b/g, 'Arius')
    .replace(/\bOsio\s+de\s+C[óo]rdoba\b/gi, 'Hosius of Cordoba')
    .replace(/\bOsio\b/g, 'Hosius')
    .replace(/\bNicene\s+Symbol\b/gi, 'Nicene Creed')
    .replace(/\bSymbol\s+of\s+Nicaea\b/gi, 'Creed of Nicaea')
    .replace(/\bDogmatic\s+Symbol\b/gi, 'Dogmatic Creed')
    .replace(/\(Symbol\)/g, '(Creed)')
    .replace(/\bconsubstantial\s+to\s+the\s+Father\b/gi, 'consubstantial with the Father')
    .replace(/\b(?:generated|engendered),\s*not\s+made\b/gi, 'begotten, not made')
    .replace(/(\d)\s*d\.\s*C\./gi, '$1 AD')
    .replace(/(\d)\s*a\.\s*C\./gi, '$1 BC')
    .replace(/\bHch\s+(\d)/g, 'Acts $1')
    .replace(/\bG[áa]l\s+(\d)/g, 'Gal $1')
    .replace(/\bG[ée]n\s+(\d)/g, 'Gen $1')
    .replace(/\b[ÉE]x\s+(\d)/g, 'Exod $1')
    .replace(/\bFlp\s+(\d)/g, 'Phil $1')
    .replace(/\bMc\s+(\d)/g, 'Mark $1')
    .replace(/\bLc\s+(\d)/g, 'Luke $1')
    .replace(/\bJn\s+(\d)/g, 'John $1')
    .replace(/\b([12])\s*Pe\s+(\d)/g, '$1 Pet $2')
    .replace(/\s+([,.;:?!])/g, '$1')
    .trim();
}

function prepararNombreSantoEs(str) {
  return String(str || '')
    .replace(/,\s*papa\b/gi, ', Papa')
    .trim();
}

function pulirNombreSantoEn(str) {
  if (!str) return '';
  return String(str)
    .replace(/^(San|Santo|Santa)\s+/i, 'Saint ')
    .replace(/^(Santos|Santas)\s+/i, 'Saints ')
    .replace(/^(Beato|Beata)\s+/i, 'Blessed ')
    .replace(/^(Beatos|Beatas)\s+/i, 'Blesseds ')
    .replace(/\b(y|and)\s+(San|Santo|Santa)\s+/gi, 'and Saint ')
    .replace(/\b(y|and)\s+(Beato|Beata)\s+/gi, 'and Blessed ')
    .replace(/,\s*potato\b/gi, ', Pope')
    .trim();
}

async function traducirSegmentoGTX(texto) {
  if (!texto || !String(texto).trim()) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const params = new URLSearchParams();
    params.append('q', String(texto));

    const resp = await fetch(
      'https://translate.googleapis.com/translate_a/single?client=gtx&sl=es&tl=en&dt=t',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        body: params.toString(),
        signal: controller.signal
      }
    );

    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    if (!Array.isArray(json) || !Array.isArray(json[0])) return '';

    const traduccion = json[0]
      .map((parte) => (Array.isArray(parte) && typeof parte[0] === 'string' ? parte[0] : ''))
      .join('');

    return limpiarEtiquetasHtmlTraducidas(traduccion);
  } catch (_) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

async function traducirTextoLargo(texto) {
  const limpio = String(texto || '').trim();
  if (!limpio) return '';
  if (CACHE_TEXTOS_EN.has(limpio)) return CACHE_TEXTOS_EN.get(limpio);

  let resultado = '';
  if (limpio.length <= 3600) {
    resultado = (await traducirSegmentoGTX(limpio)) || limpio;
  } else {
    const parrafos = limpio.split(/\n\s*\n/);
    const bloques = [];
    let actual = '';

    for (const p of parrafos) {
      if ((actual + '\n\n' + p).length > 3400 && actual) {
        bloques.push(actual);
        actual = p;
      } else {
        actual = actual ? `${actual}\n\n${p}` : p;
      }
    }
    if (actual) bloques.push(actual);

    const traducidos = await Promise.all(bloques.map((b) => traducirSegmentoGTX(b)));
    resultado = traducidos.map((t, i) => t || bloques[i]).join('\n\n');
  }

  if (resultado && resultado !== limpio && CACHE_TEXTOS_EN.size < 4000) {
    CACHE_TEXTOS_EN.set(limpio, resultado);
  }
  return resultado;
}

async function traducirChunkUnido(valores) {
  if (!valores.length) return [];
  if (valores.length === 1) {
    return [(await traducirTextoLargo(valores[0])) || valores[0]];
  }

  const SEP = '\n\n[[9482]]\n\n';
  const unido = valores.join(SEP);
  const resUnido = await traducirSegmentoGTX(unido);

  if (resUnido) {
    const partes = resUnido.split(/\s*\[\s*\[\s*9482\s*\]\s*\]\s*/);
    if (partes.length === valores.length) {
      return partes.map((p, idx) => p.trim() || valores[idx]);
    }
  }

  return Promise.all(valores.map(async (v) => (await traducirTextoLargo(v)) || v));
}

async function traducirListaTextos(lista) {
  if (!Array.isArray(lista) || lista.length === 0) return [];
  const limpios = lista.map((x) => String(x || '').trim());
  const salida = [...limpios];

  const pendientesIdx = [];
  const pendientesVal = [];

  limpios.forEach((val, idx) => {
    if (!val) return;
    if (CACHE_TEXTOS_EN.has(val)) {
      salida[idx] = CACHE_TEXTOS_EN.get(val);
    } else {
      pendientesIdx.push(idx);
      pendientesVal.push(val);
    }
  });

  if (pendientesVal.length === 0) return salida;

  const chunksVal = [];
  const chunksIdx = [];
  let actualVal = [];
  let actualIdx = [];
  let largoActual = 0;

  for (let i = 0; i < pendientesVal.length; i++) {
    const txt = pendientesVal[i];
    const extra = txt.length + 14;
    if (actualVal.length > 0 && (largoActual + extra > 2800 || actualVal.length >= 25)) {
      chunksVal.push(actualVal);
      chunksIdx.push(actualIdx);
      actualVal = [];
      actualIdx = [];
      largoActual = 0;
    }
    actualVal.push(txt);
    actualIdx.push(pendientesIdx[i]);
    largoActual += extra;
  }

  if (actualVal.length > 0) {
    chunksVal.push(actualVal);
    chunksIdx.push(actualIdx);
  }

  const resultadosChunks = await Promise.all(chunksVal.map((c) => traducirChunkUnido(c)));

  resultadosChunks.forEach((tradChunk, cIdx) => {
    tradChunk.forEach((textoTrad, i) => {
      const origIdx = chunksIdx[cIdx][i];
      const origTxt = chunksVal[cIdx][i];
      const finalTxt = textoTrad || origTxt;
      salida[origIdx] = finalTxt;
      if (finalTxt && finalTxt !== origTxt && CACHE_TEXTOS_EN.size < 4000) {
        CACHE_TEXTOS_EN.set(origTxt, finalTxt);
      }
    });
  });

  return salida;
}

async function traducirArregloTest(testArr) {
  if (!Array.isArray(testArr) || testArr.length === 0) return [];

  const plano = [];
  const mapa = [];

  testArr.forEach((q) => {
    const opciones = Array.isArray(q?.opciones)
      ? q.opciones
      : Array.isArray(q?.options)
      ? q.options
      : [];

    const idxPregunta = plano.length;
    plano.push(String(q?.pregunta || q?.question || ''));

    const idxJust = plano.length;
    plano.push(String(q?.justificacion || ''));

    const idxOpciones = opciones.map((opt) => {
      const pos = plano.length;
      plano.push(String(opt || ''));
      return pos;
    });

    mapa.push({
      correcta: q?.correcta !== undefined ? q.correcta : q?.correct,
      idxPregunta,
      idxJust,
      idxOpciones
    });
  });

  const traducidos = await traducirListaTextos(plano);

  return mapa.map((m) => ({
    pregunta: traducidos[m.idxPregunta] || plano[m.idxPregunta],
    opciones: m.idxOpciones.map((pos) => traducidos[pos] || plano[pos]),
    correcta: m.correcta,
    justificacion: traducidos[m.idxJust] || plano[m.idxJust]
  }));
}

function firestoreValueToJs(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue?.values;
    return Array.isArray(arr) ? arr.map(firestoreValueToJs) : [];
  }
  if ('mapValue' in val) {
    const f = val.mapValue?.fields || {};
    const out = {};
    for (const k of Object.keys(f)) {
      out[k] = firestoreValueToJs(f[k]);
    }
    return out;
  }
  return null;
}

function firestoreDocToJs(docData) {
  const fields = docData?.fields || {};
  const out = {};
  for (const k of Object.keys(fields)) {
    out[k] = firestoreValueToJs(fields[k]);
  }
  return out;
}

function extraerString(fields, key) {
  return fields?.[key]?.stringValue || '';
}

function extraerArrayStrings(fields, key) {
  const vals = fields?.[key]?.arrayValue?.values;
  if (!Array.isArray(vals)) return [];
  return vals.map((v) => v?.stringValue || '').filter(Boolean);
}

async function construirTraduccionSanto(id, fields) {
  if (CACHE_SANTOS_EN.has(id)) {
    return CACHE_SANTOS_EN.get(id);
  }

  const nombreEs = prepararNombreSantoEs(extraerString(fields, 'nombre_completo'));
  const patronazgoEs = extraerString(fields, 'patronazgo');
  const biografiaEs = extraerString(fields, 'biografia');
  const fraseEs = extraerString(fields, 'frase');
  const citaEs = extraerString(fields, 'cita_biblica');
  const meditacionEs = extraerString(fields, 'meditacion');
  const oracionEs = extraerString(fields, 'oracion');
  const iconografiaEs = extraerArrayStrings(fields, 'iconografia');
  const leccionesEs = extraerArrayStrings(fields, 'lecciones');
  const adicionalesEs = extraerArrayStrings(fields, 'santos_adicionales').map(prepararNombreSantoEs);

  const nombreManual = extraerString(fields, 'nombre_completo_en') || extraerString(fields, 'nombre_en');
  const patronazgoManual = extraerString(fields, 'patronazgo_en');
  const biografiaManual = extraerString(fields, 'biografia_en');
  const fraseManual = extraerString(fields, 'frase_en');
  const citaManual = extraerString(fields, 'cita_biblica_en');
  const meditacionManual = extraerString(fields, 'meditacion_en');
  const oracionManual = extraerString(fields, 'oracion_en');
  const iconografiaManual = extraerArrayStrings(fields, 'iconografia_en');
  const leccionesManual = extraerArrayStrings(fields, 'lecciones_en');
  const adicionalesManual = extraerArrayStrings(fields, 'santos_adicionales_en');

  const [loteCortos, bioTrad, medTrad, oraTrad, icoTrad, lecTrad, adicTrad] = await Promise.all([
    traducirListaTextos([
      nombreManual ? '' : nombreEs,
      patronazgoManual ? '' : patronazgoEs,
      fraseManual ? '' : fraseEs,
      citaManual ? '' : citaEs
    ]),
    biografiaManual ? Promise.resolve(biografiaManual) : traducirTextoLargo(biografiaEs),
    meditacionManual ? Promise.resolve(meditacionManual) : traducirTextoLargo(meditacionEs),
    oracionManual ? Promise.resolve(oracionManual) : traducirTextoLargo(oracionEs),
    iconografiaManual.length ? Promise.resolve(iconografiaManual) : traducirListaTextos(iconografiaEs),
    leccionesManual.length ? Promise.resolve(leccionesManual) : traducirListaTextos(leccionesEs),
    adicionalesManual.length ? Promise.resolve(adicionalesManual) : traducirListaTextos(adicionalesEs)
  ]);

  const resultado = {
    id,
    nombre_completo_en: pulirNombreSantoEn(nombreManual || loteCortos[0] || nombreEs),
    patronazgo_en: patronazgoManual || loteCortos[1] || patronazgoEs,
    biografia_en: bioTrad || biografiaEs,
    frase_en: fraseManual || loteCortos[2] || fraseEs,
    cita_biblica_en: citaManual || loteCortos[3] || citaEs,
    meditacion_en: medTrad || meditacionEs,
    oracion_en: oraTrad || oracionEs,
    iconografia_en: Array.isArray(icoTrad) && icoTrad.length ? icoTrad : iconografiaEs,
    lecciones_en: Array.isArray(lecTrad) && lecTrad.length ? lecTrad : leccionesEs,
    santos_adicionales_en: (Array.isArray(adicTrad) && adicTrad.length ? adicTrad : adicionalesEs).map(pulirNombreSantoEn)
  };

  if (resultado.biografia_en || resultado.nombre_completo_en) {
    CACHE_SANTOS_EN.set(id, resultado);
  }

  return resultado;
}

async function construirTraduccionLibro(id, docJs) {
  if (CACHE_LIBROS_EN.has(id)) {
    return CACHE_LIBROS_EN.get(id);
  }

  const ft = docJs.ficha_tecnica || {};
  const claveLibro = String(id || '').toLowerCase();
  const tituloCanon = LIBROS_CANON_EN[claveLibro] || '';

  const [cortos, contextoEn, exegesisEn, tipologicoEn, liturgicoEn, versiculosEn, testEn] = await Promise.all([
    traducirListaTextos([
      tituloCanon ? '' : String(docJs.titulo || ''),
      String(docJs.subtitulo_corto || ''),
      String(ft.autoria || ''),
      String(ft.fecha || ''),
      String(ft.destinatarios || ''),
      String(ft.generos || '')
    ]),
    traducirTextoLargo(docJs.contexto_proposito || ''),
    traducirTextoLargo(docJs.exegesis_hermeneutica || ''),
    traducirTextoLargo(docJs.sentido_tipologico || ''),
    traducirTextoLargo(docJs.uso_liturgico || ''),
    traducirTextoLargo(docJs.versiculos_clave || ''),
    traducirArregloTest(docJs.test || [])
  ]);

  const resultado = {
    id,
    titulo: tituloCanon || cortos[0] || docJs.titulo || '',
    subtitulo_corto: cortos[1] || docJs.subtitulo_corto || '',
    ficha_tecnica: {
      autoria: cortos[2] || ft.autoria || '',
      fecha: cortos[3] || ft.fecha || '',
      destinatarios: cortos[4] || ft.destinatarios || '',
      generos: cortos[5] || ft.generos || ''
    },
    contexto_proposito: contextoEn || docJs.contexto_proposito || '',
    exegesis_hermeneutica: exegesisEn || docJs.exegesis_hermeneutica || '',
    sentido_tipologico: tipologicoEn || docJs.sentido_tipologico || '',
    uso_liturgico: liturgicoEn || docJs.uso_liturgico || '',
    versiculos_clave: versiculosEn || docJs.versiculos_clave || '',
    test: testEn
  };

  CACHE_LIBROS_EN.set(id, resultado);
  return resultado;
}

async function construirTraduccionPersonaje(id, docJs) {
  if (CACHE_PERSONAJES_EN.has(id)) {
    return CACHE_PERSONAJES_EN.get(id);
  }

  const ft = docJs.ficha_tecnica || {};

  const [cortos, relatoEn, importanciaEn, testEn] = await Promise.all([
    traducirListaTextos([
      String(docJs.nombre || ''),
      String(docJs.titulo || ''),
      String(docJs.subtitulo || ''),
      String(ft.nombre || ''),
      String(ft.significado || ''),
      String(ft.linaje || ''),
      String(ft.referencia || '')
    ]),
    traducirTextoLargo(docJs.relato_biblico || ''),
    traducirTextoLargo(docJs.importancia_teologica || ''),
    traducirArregloTest(docJs.test || [])
  ]);

  const resultado = {
    id,
    nombre: cortos[0] || docJs.nombre || '',
    titulo: cortos[1] || docJs.titulo || cortos[0] || '',
    subtitulo: cortos[2] || docJs.subtitulo || '',
    ficha_tecnica: {
      nombre: cortos[3] || ft.nombre || '',
      significado: cortos[4] || ft.significado || '',
      linaje: cortos[5] || ft.linaje || '',
      referencia: cortos[6] || ft.referencia || ''
    },
    relato_biblico: relatoEn || docJs.relato_biblico || '',
    importancia_teologica: importanciaEn || docJs.importancia_teologica || '',
    test: testEn
  };

  CACHE_PERSONAJES_EN.set(id, resultado);
  return resultado;
}

async function leerBodyJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch (_) {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (_) {
    return {};
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const BASE_URL = 'https://www.apologeticaccar.com';
  const PROJECT_ID = 'accar-web';

  const formatParam = String(req.query?.format || '').toLowerCase();
  const tipoParam = String(req.query?.tipo || 'santo').toLowerCase();
  const langParam = String(req.query?.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';

  // =========================================================
  // MODO 0: TRADUCCIÓN POR LOTES (POST ?format=translate)
  // =========================================================
  if (req.method === 'POST' && formatParam === 'translate') {
    try {
      const body = await leerBodyJson(req);
      const texts = Array.isArray(body?.texts) ? body.texts.slice(0, 250) : [];
      const translations = await traducirListaTextos(texts);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
      return res.status(200).json({ translations });
    } catch (err) {
      console.error('Error en traducción por lotes:', err.message);
      return res.status(500).json({ error: 'Error traduciendo lote de textos' });
    }
  }

  const rawId = req.query?.id || '';
  const id = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '');

  // =========================================================
  // MODO 1: API JSON DE TRADUCCIÓN DOCTRINAL / HAGIOGRÁFICA
  // =========================================================
  if (formatParam === 'json') {
    if (!id) {
      return res.status(400).json({ error: 'ID requerido' });
    }

    try {
      // 1A. Libro del Canon Bíblico
      if (tipoParam === 'libro') {
        if (CACHE_LIBROS_EN.has(id)) {
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
          return res.status(200).json(CACHE_LIBROS_EN.get(id));
        }

        const libroUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/canon_biblico/libros/registros/${encodeURIComponent(id)}`;
        const resp = await fetch(libroUrl);
        if (!resp.ok) return res.status(404).json({ error: 'Libro no encontrado' });

        const docData = await resp.json();
        const traduccion = await construirTraduccionLibro(id, firestoreDocToJs(docData));
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
        return res.status(200).json(traduccion);
      }

      // 1B. Personaje Bíblico
      if (tipoParam === 'personaje') {
        if (CACHE_PERSONAJES_EN.has(id)) {
          res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
          return res.status(200).json(CACHE_PERSONAJES_EN.get(id));
        }

        const persUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/directorio_biblico/personajes/registros/${encodeURIComponent(id)}`;
        const resp = await fetch(persUrl);
        if (!resp.ok) return res.status(404).json({ error: 'Personaje no encontrado' });

        const docData = await resp.json();
        const traduccion = await construirTraduccionPersonaje(id, firestoreDocToJs(docData));
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
        return res.status(200).json(traduccion);
      }

      // 1C. Santo del Día / Santoral
      if (langParam === 'en' && CACHE_SANTOS_EN.has(id)) {
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
        return res.status(200).json(CACHE_SANTOS_EN.get(id));
      }

      const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/santos/${encodeURIComponent(id)}`;
      const response = await fetch(firestoreUrl);

      if (!response.ok) {
        return res.status(404).json({ error: 'Santo no encontrado' });
      }

      const docData = await response.json();
      const fields = docData.fields || {};
      const traduccion = await construirTraduccionSanto(id, fields);

      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000');
      return res.status(200).json(traduccion);
    } catch (err) {
      console.error('Error traduciendo documento:', err.message);
      return res.status(500).json({ error: 'No fue posible traducir el documento solicitado' });
    }
  }

  // =========================================================
  // MODO 2: TARJETA OPEN GRAPH (WHATSAPP / REDES) Y REDIRECCIÓN
  // =========================================================
  if (!id) {
    res.writeHead(302, { Location: `${BASE_URL}/` });
    res.end();
    return;
  }

  const escapeHtml = (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const limpiarTexto = (html = '') =>
    String(html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  let title = langParam === 'en' ? 'Catholic Saints Calendar | ACCAR' : 'Santoral Católico | ACCAR';
  let description = langParam === 'en'
    ? 'Discover the spiritual biography, lessons, meditation, and prayer of the Saint of the Day on ACCAR.'
    : 'Conoce la vida, lecciones apologéticas, meditación y oración del santo del día en ACCAR.';
  let imageUrl = `${BASE_URL}/assets/img/portada-accar.jpg`;
  let imageType = 'image/jpeg';
  let imageWidth = '1200';
  let imageHeight = '630';

  try {
    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/santos/${encodeURIComponent(id)}`;
    const response = await fetch(firestoreUrl);

    if (response.ok) {
      const docData = await response.json();
      const fields = docData.fields || {};

      let nombre = extraerString(fields, 'nombre_completo');
      let patronazgo = extraerString(fields, 'patronazgo');
      let biografia = extraerString(fields, 'biografia');
      const imagen = extraerString(fields, 'imagen');

      if (langParam === 'en') {
        const tr = await construirTraduccionSanto(id, fields);
        nombre = tr.nombre_completo_en || nombre;
        patronazgo = tr.patronazgo_en || patronazgo;
        biografia = tr.biografia_en || biografia;
      }

      if (nombre) {
        title = `${nombre} | ACCAR`;
      }

      const bioLimpia = limpiarTexto(biografia);
      const patronazgoLimpio = limpiarTexto(patronazgo);

      if (bioLimpia) {
        description = bioLimpia.length > 180
          ? `${bioLimpia.slice(0, 177).replace(/\s+\S*$/, '')}...`
          : bioLimpia;
      } else if (patronazgoLimpio) {
        description = patronazgoLimpio;
      }

      if (imagen) {
        const cleanImg = imagen.replace(/^(\.\.\/|\.\/|\/)+/, '');
        const originalUrl = /^https?:\/\//i.test(cleanImg)
          ? cleanImg
          : `${BASE_URL}/${encodeURI(cleanImg)}`;

        imageUrl = `https://wsrv.nl/?url=${encodeURIComponent(originalUrl)}&w=600&h=600&fit=cover&a=top&output=jpg&q=80`;
        imageType = 'image/jpeg';
        imageWidth = '600';
        imageHeight = '600';
      }
    }
  } catch (error) {
    console.error('Error obteniendo santo para Open Graph:', error.message);
  }

  const shareUrl = `${BASE_URL}/santo/${encodeURIComponent(id)}`;
  const redirectUrl = `${BASE_URL}/?santo=${encodeURIComponent(id)}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  res.status(200).send(`<!DOCTYPE html>
<html lang="${langParam}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">

  <meta property="og:type" content="article">
  <meta property="og:site_name" content="ACCAR - Apologética Católica">
  <meta property="og:url" content="${escapeHtml(shareUrl)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:secure_url" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:type" content="${escapeHtml(imageType)}">
  <meta property="og:image:width" content="${escapeHtml(imageWidth)}">
  <meta property="og:image:height" content="${escapeHtml(imageHeight)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">
</head>
<body style="margin:0;background:#09172d;color:#f8efd3;font-family:Georgia,serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;">
  <div>
    <p style="color:#d4af37;font-size:18px;margin-bottom:12px;">${langParam === 'en' ? 'Opening the ACCAR Roman Martyrology...' : 'Abriendo el Martirologio de ACCAR...'}</p>
    <p><a href="${escapeHtml(redirectUrl)}" style="color:#f8efd3;">${langParam === 'en' ? 'Click here if you are not redirected automatically' : 'Haz clic aquí si no eres redirigido automáticamente'}</a></p>
  </div>
  <script>window.location.replace(${JSON.stringify(redirectUrl)});</script>
</body>
</html>`);
}