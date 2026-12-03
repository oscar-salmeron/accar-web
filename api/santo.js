const CACHE_SANTOS_EN = new Map();

function limpiarEtiquetasHtmlTraducidas(str) {
  return String(str || '')
    .replace(/<\s*(\/?)\s*(strong|b|em|i|u|p|br|span)\b([^>]*)>/gi, (_, slash, tag, attrs) => {
      const cleanTag = tag.toLowerCase();
      if (cleanTag === 'br') return '<br>';
      return `<${slash ? '/' : ''}${cleanTag}${attrs || ''}>`;
    })
    .replace(/&\s*nbsp\s*;/gi, ' ')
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
  const timer = setTimeout(() => controller.abort(), 5500);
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
  if (limpio.length <= 3600) {
    return (await traducirSegmentoGTX(limpio)) || limpio;
  }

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
  return traducidos.map((t, i) => t || bloques[i]).join('\n\n');
}

async function traducirListaTextos(lista) {
  if (!Array.isArray(lista) || lista.length === 0) return [];
  const limpios = lista.map((x) => String(x || '').trim());
  const indicesNoVacios = [];
  const valoresNoVacios = [];

  limpios.forEach((val, idx) => {
    if (val) {
      indicesNoVacios.push(idx);
      valoresNoVacios.push(val);
    }
  });

  if (valoresNoVacios.length === 0) return limpios;

  const SEP = '\n\n[[9482]]\n\n';
  const unido = valoresNoVacios.join(SEP);

  let traducidos = [];
  if (unido.length <= 3500) {
    const resUnido = await traducirSegmentoGTX(unido);
    if (resUnido) {
      const partes = resUnido.split(/\s*\[\s*\[\s*9482\s*\]\s*\]\s*/);
      if (partes.length === valoresNoVacios.length) {
        traducidos = partes.map((p) => p.trim());
      }
    }
  }

  if (traducidos.length !== valoresNoVacios.length) {
    traducidos = await Promise.all(
      valoresNoVacios.map(async (v) => (await traducirTextoLargo(v)) || v)
    );
  }

  const salida = [...limpios];
  indicesNoVacios.forEach((origIdx, i) => {
    salida[origIdx] = traducidos[i] || valoresNoVacios[i];
  });
  return salida;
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
  const leccionesEs = extraerArrayStrings(fields, 'lecciones');
  const adicionalesEs = extraerArrayStrings(fields, 'santos_adicionales').map(prepararNombreSantoEs);

  // Respetar campos en inglés si algún documento en Firestore ya los tuviera cargados manualmente
  const nombreManual = extraerString(fields, 'nombre_completo_en') || extraerString(fields, 'nombre_en');
  const patronazgoManual = extraerString(fields, 'patronazgo_en');
  const biografiaManual = extraerString(fields, 'biografia_en');
  const fraseManual = extraerString(fields, 'frase_en');
  const citaManual = extraerString(fields, 'cita_biblica_en');
  const meditacionManual = extraerString(fields, 'meditacion_en');
  const oracionManual = extraerString(fields, 'oracion_en');
  const leccionesManual = extraerArrayStrings(fields, 'lecciones_en');
  const adicionalesManual = extraerArrayStrings(fields, 'santos_adicionales_en');

  const [loteCortos, bioTrad, medTrad, oraTrad, lecTrad, adicTrad] = await Promise.all([
    traducirListaTextos([
      nombreManual ? '' : nombreEs,
      patronazgoManual ? '' : patronazgoEs,
      fraseManual ? '' : fraseEs,
      citaManual ? '' : citaEs
    ]),
    biografiaManual ? Promise.resolve(biografiaManual) : traducirTextoLargo(biografiaEs),
    meditacionManual ? Promise.resolve(meditacionManual) : traducirTextoLargo(meditacionEs),
    oracionManual ? Promise.resolve(oracionManual) : traducirTextoLargo(oracionEs),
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
    lecciones_en: Array.isArray(lecTrad) && lecTrad.length ? lecTrad : leccionesEs,
    santos_adicionales_en: (Array.isArray(adicTrad) && adicTrad.length ? adicTrad : adicionalesEs).map(pulirNombreSantoEn)
  };

  if (resultado.biografia_en || resultado.nombre_completo_en) {
    CACHE_SANTOS_EN.set(id, resultado);
  }

  return resultado;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const BASE_URL = 'https://www.apologeticaccar.com';
  const PROJECT_ID = 'accar-web';

  const rawId = req.query?.id || '';
  const id = String(rawId).replace(/[^a-zA-Z0-9_-]/g, '');
  const formatParam = String(req.query?.format || '').toLowerCase();
  const langParam = String(req.query?.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';

  // =========================================================
  // MODO 1: API JSON DE TRADUCCIÓN HAGIOGRÁFICA (ES -> EN)
  // =========================================================
  if (formatParam === 'json') {
    if (!id) {
      return res.status(400).json({ error: 'ID requerido' });
    }

    try {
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
      console.error('Error traduciendo ficha del santo:', err.message);
      return res.status(500).json({ error: 'No fue posible traducir la ficha del santo' });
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