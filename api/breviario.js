import * as cheerio from 'cheerio';

function fetchConTimeout(url, opciones = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...opciones, signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

function limpiarHtmlUniversalis(htmlCrudo) {
  const $ = cheerio.load(htmlCrudo || '');

  $('script, style, link, title, meta, noscript, iframe, svg, img, audio, video, canvas, form, button, input, select').remove();
  $('.noprint, .hidden, .popup, .menubar, .navbar, .toolbar, #menubar, #navbar, #toolbar, #header, #hdr, #footer, #ftr, #apps, #app-banner').remove();

  $('*').each(function () {
    const st = String($(this).attr('style') || '').toLowerCase().replace(/\s+/g, '');
    if ($(this).attr('hidden') !== undefined || st.includes('display:none')) {
      $(this).remove();
    }
  });

  // Conservar rúbricas en rojo litúrgico
  $('.r, .rubric').each(function () {
    const inner = $(this).html() || $(this).text();
    $(this).replaceWith(`<span class="accar-u-rubric" style="color:red">${inner}</span>`);
  });

  // Limpiar enlaces promocionales o controles interactivos
  $('a').each(function () {
    const href = String($(this).attr('href') || '');
    const txt = $(this).text().replace(/\s+/g, ' ').trim();
    if (
      /^(more[….]+|hide|show|listen|audio|buy|get the app|continue|click here|\(other days\)|spoken word|donate|tweet|show qr code)$/i.test(txt) ||
      /itunes\.apple|play\.google|amazon\.|windows|mac|android/i.test(href)
    ) {
      $(this).remove();
    } else {
      $(this).replaceWith($(this).html() || txt);
    }
  });

  // Desarmar tablas de adentro hacia afuera preservando sangrías de versos
  const tablas = $('table').get().reverse();
  tablas.forEach((tablaEl) => {
    const $tabla = $(tablaEl);
    const salida = [];

    $tabla.find('tr').each(function () {
      const celdas = [];
      $(this).children('th, td').each(function () {
        const rawTxt = $(this).text();
        const txtLimpio = rawTxt.replace(/[\u00a0\s]+/g, ' ').trim();
        if (txtLimpio.length > 0) {
          const tieneSangria = /^[\u00a0\s]{2,}/.test(rawTxt) || /indent|i[1-9]|v[2-9]/i.test($(this).attr('class') || '');
          celdas.push({
            txt: txtLimpio,
            tieneSangria,
            html: ($(this).html() || '').replace(/^(?:&nbsp;|\s)+|(?:&nbsp;|\s)+$/gi, '').trim()
          });
        }
      });

      if (celdas.length === 0) return;

      if (celdas.length === 2 && /^(V\u0304?\.?|R\u0304?\.?|℣\.?|℟\.?|Ant\.?\s*\d*[:.]?)$/i.test(celdas[0].txt)) {
        const marca = /^V|℣/i.test(celdas[0].txt) ? 'V.' : (/^R|℟/i.test(celdas[0].txt) ? 'R.' : celdas[0].txt);
        salida.push(`<p data-vr="1"><span style="color:red">${marca}</span> ${celdas[1].html}</p>`);
        return;
      }

      if (celdas.length === 2 && /^\d{1,3}[a-z]?\.?$/.test(celdas[0].txt)) {
        const attrIndent = celdas[1].tieneSangria ? ' data-indent="1"' : '';
        salida.push(`<p${attrIndent}><span style="color:red">${celdas[0].txt}</span> ${celdas[1].html}</p>`);
        return;
      }

      const attrIndent = celdas[0].tieneSangria ? ' data-indent="1"' : '';
      salida.push(`<p${attrIndent}>${celdas.map((c) => c.html).join(' ')}</p>`);
    });

    $tabla.replaceWith(salida.join('\n'));
  });

  $('hr, ul, ol').each(function () {
    if (this.tagName.toLowerCase() === 'hr') {
      $(this).remove();
    } else {
      $(this).replaceWith($(this).html() || '');
    }
  });

  // Aplanar contenedores div/li/blockquote hoja en párrafos <p>
  let huboCambio = true;
  let pasadas = 0;
  while (huboCambio && pasadas < 6) {
    huboCambio = false;
    pasadas++;
    $('div, li, blockquote').each(function () {
      if ($(this).find('p, div, li, blockquote, h1, h2, h3, h4').length === 0) {
        const raw = $(this).text() || '';
        const tieneSangria = /^[\u00a0\s]{2,}/.test(raw) || /indent|i[1-9]|p-indent/i.test(($(this).attr('class') || '') + ' ' + ($(this).attr('style') || ''));
        const h = ($(this).html() || '').trim();
        if (h) {
          $(this).replaceWith(`<p${tieneSangria ? ' data-indent="1"' : ''}>${h}</p>`);
        } else {
          $(this).remove();
        }
        huboCambio = true;
      }
    });
  }

  // Recolectar bloques planos en orden
  const nodosCrudos = [];
  $('body').find('h1, h2, h3, h4, p').each(function () {
    if ($(this).parents('p, h1, h2, h3, h4').length > 0) return;

    const tag = this.tagName.toLowerCase();
    const rawText = $(this).text() || '';
    const txt = rawText
      .replace(/V\u0304\.?|℣\.?/g, 'V.')
      .replace(/R\u0304\.?|℟\.?/g, 'R.')
      .replace(/[\u00a0\s]+/g, ' ')
      .trim();

    if (!txt) return;

    const cls = String($(this).attr('class') || '');
    const st = String($(this).attr('style') || '');
    const indent =
      $(this).attr('data-indent') === '1' ||
      /^[\u00a0\s]{2,}/.test(rawText) ||
      /\bi[1-9]\b|indent/i.test(cls) ||
      /margin-left|padding-left|text-indent/i.test(st);

    let html = ($(this).html() || '')
      .replace(/V\u0304\.?|℣\.?/g, '<span style="color:red">V.</span>')
      .replace(/R\u0304\.?|℟\.?/g, '<span style="color:red">R.</span>')
      .replace(/^(?:&nbsp;|\s)+|(?:&nbsp;|\s)+$/gi, '')
      .trim();

    const soloCursiva = (() => {
      const hijos = $(this).contents().filter((_, n) => !(n.type === 'text' && !$(n).text().trim()));
      if (hijos.length === 1 && (hijos[0].name === 'i' || hijos[0].name === 'em')) return true;
      return /\bant\b|antiphon/i.test(cls);
    })();

    const soloRubrica = $(this).find('.accar-u-rubric, [style*="color:red"]').text().replace(/\s+/g, ' ').trim() === txt;

    nodosCrudos.push({ tag, txt, html, indent, soloCursiva, soloRubrica });
  });

  // 1. Recortar cabecera de Universalis (todo hasta el <h1> del título de la Hora o hasta INTRODUCTION / INVITATORY)
  let indiceInicio = 0;
  const idxH1 = nodosCrudos.findIndex((n) =>
    n.tag === 'h1' ||
    /^(office of readings|morning prayer|mid-?morning prayer|midday prayer|mid-?afternoon prayer|daytime prayer|evening prayer|night prayer|lauds|terce|sext|none|vespers|compline)/i.test(n.txt)
  );
  const idxIntro = nodosCrudos.findIndex((n) =>
    /^(INTRODUCTION|INVITATORY|PENITENTIAL ACT|HYMN|PSALMODY|PSALMS OF THE DAY)$/i.test(n.txt)
  );

  if (idxIntro !== -1 && (idxH1 === -1 || idxIntro >= idxH1)) {
    indiceInicio = idxIntro;
  } else if (idxH1 !== -1) {
    indiceInicio = idxH1 + 1;
  }

  // 2. Filtrar bloques intermedios (saltar COMPLEMENTARY PSALMS, botones UI y cortar pie de página)
  const bloquesLimpios = [];
  let saltandoComplementarios = false;
  let seccionActual = 'INTRODUCTION';

  for (let i = indiceInicio; i < nodosCrudos.length; i++) {
    const n = nodosCrudos[i];
    const t = n.txt;

    // Corte definitivo al llegar al aviso legal o calendario inferior de Universalis
    if (
      /^(the psalms and canticles here|scripture readings from the|extracts from the|canticles from the|you can also get the hours|this page belongs to universalis|copyright\s*©|universalis publishing|dates$|other dates$|calendar used$|local calendars$)/i.test(t)
    ) {
      break;
    }

    // Descartar residuos de navegación si quedaran arriba
    if (
      /^(universalis$|using calendar:|pages$|links$|get universalis|—\s*and change your life|about today\s*[-·])/i.test(t) ||
      (/office of readings/i.test(t) && /morning prayer/i.test(t) && /evening prayer/i.test(t))
    ) {
      continue;
    }

    // Saltar salmodia complementaria opcional en Horas Intermedias hasta llegar a Lectura Breve / Conclusión
    if (/^(COMPLEMENTARY PSALMS|OR:\s*At the daytime hours)/i.test(t)) {
      saltandoComplementarios = true;
      continue;
    }

    if (saltandoComplementarios) {
      if (/^(CONCLUSION|SHORT READING|SCRIPTURE READING|READING|RESPONSORY|SHORT RESPONSORY|CONCLUDING PRAYER|LET US PRAY\.?)$/i.test(t) || /^Scripture Reading\b/i.test(t)) {
        saltandoComplementarios = false;
      } else {
        continue;
      }
    }

    // Descartar botones internos o notas de interfaz web de Universalis
    if (
      /^(psalms of the day|complementary psalms|continue|click here|show latin|hide latin|listen to this page)$/i.test(t) ||
      /^the psalms of the day are shown here\./i.test(t) ||
      (t.length < 48 && /\bhymnal\b$/i.test(t))
    ) {
      continue;
    }

    // Normalizar encabezados de secciones mayores
    if (/^PSALMS OF THE DAY$/i.test(t)) {
      seccionActual = 'PSALMODY';
      bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">PSALMODY</p>' });
      continue;
    }

    if (/^Scripture Reading\s+(.+)$/i.test(t)) {
      const mCita = t.match(/^Scripture Reading\s+(.+)$/i);
      if (bloquesLimpios.length > 0 && bloquesLimpios[bloquesLimpios.length - 1].esConclusionGenerica) {
        bloquesLimpios.pop();
      }
      seccionActual = 'READING';
      bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">SHORT READING</p>' });
      if (mCita && mCita[1]) {
        bloquesLimpios.push({ tipo: 'cita', html: `<p><span style="color:red">${mCita[1].trim()}</span></p>` });
      }
      continue;
    }

    if (/^(INTRODUCTION|INVITATORY|HYMN|PSALMODY|WORD OF GOD|FIRST READING|SECOND READING|SHORT READING|READING|RESPONSORY|SHORT RESPONSORY|CANTICLE|GOSPEL CANTICLE|INTERCESSIONS|PRAYERS|THE LORD['’]S PRAYER|CONCLUDING PRAYER|COLLECT|CONCLUSION|DISMISSAL|TE DEUM|MARIAN ANTIPHON)$/i.test(t)) {
      const upper = t.toUpperCase();
      if (upper === 'CONCLUSION') {
        seccionActual = 'CONCLUSION';
        bloquesLimpios.push({
          tipo: 'seccion',
          esConclusionGenerica: true,
          html: '<p class="accar-brev-seccion">CONCLUSION</p>'
        });
      } else {
        if (/READING/.test(upper)) seccionActual = 'READING';
        else if (/HYMN/.test(upper)) seccionActual = 'HYMN';
        else if (/PSALMODY|INVITATORY/.test(upper)) seccionActual = 'PSALMODY';
        else if (/CANTICLE/.test(upper)) seccionActual = 'CANTICLE';
        else if (/INTERCESSIONS|PRAYERS/.test(upper)) seccionActual = 'INTERCESSIONS';
        else if (/RESPONSORY/.test(upper)) seccionActual = 'RESPONSORY';
        else if (/CONCLUDING|COLLECT/.test(upper)) seccionActual = 'PRAYER';
        else seccionActual = upper;

        bloquesLimpios.push({ tipo: 'seccion', html: `<p class="accar-brev-seccion">${upper}</p>` });
      }
      continue;
    }

    // Detectar "Let us pray." para abrir sección CONCLUDING PRAYER si venía dentro de CONCLUSION
    if (/^Let us pray\.?$/i.test(t)) {
      if (seccionActual !== 'PRAYER') {
        seccionActual = 'PRAYER';
        bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">CONCLUDING PRAYER</p>' });
      }
      bloquesLimpios.push({ tipo: 'fijo', html: '<p><span style="color:red">Let us pray.</span></p>' });
      continue;
    }

    // Encabezados de Salmos y Cánticos (ej. Psalm 118(119): 17-24 o Canticle: Benedictus)
    if (
      (n.tag === 'h2' || n.tag === 'h3' || n.tag === 'h4' || n.soloRubrica) &&
      /^(Psalm\b|Canticle\b|Magnificat\b|Benedictus\b|Nunc dimittis\b)/i.test(t)
    ) {
      bloquesLimpios.push({
        tipo: 'pieza',
        html: `<p class="accar-brev-pieza"><span style="color:red">${n.html}</span></p>`
      });
      continue;
    }

    // Detectar Antífonas (con "Ant." explícito o en cursiva dentro de Salmodia / Cántico)
    if (/^(Ant\.?|Antiphon)\s*\d*[:.]?\s+/i.test(t)) {
      const limpioAnt = n.html.replace(/^(?:<[^>]+>)*(?:Ant\.?|Antiphon)\s*\d*[:.]?\s*/i, '');
      bloquesLimpios.push({
        tipo: 'antifona',
        html: `<p class="accar-brev-antifona"><span style="color:red">Ant.</span> ${limpioAnt}</p>`
      });
      continue;
    }

    if (
      (seccionActual === 'PSALMODY' || seccionActual === 'CANTICLE') &&
      n.soloCursiva &&
      !n.soloRubrica &&
      t.length >= 12 &&
      t.length <= 280 &&
      !/^([-–—]|V\.|R\.|Glory be|Lord, have mercy|Christ, have mercy|Amen)/i.test(t)
    ) {
      const sinTagI = n.html.replace(/^<(?:i|em)>|<\/(?:i|em)>$/gi, '').trim();
      bloquesLimpios.push({
        tipo: 'antifona',
        html: `<p class="accar-brev-antifona"><span style="color:red">Ant.</span> ${sinTagI}</p>`
      });
      continue;
    }

    // Versículos V. / R.
    if (/^(V\.|R\.)\s+/i.test(t)) {
      if (seccionActual === 'READING') {
        seccionActual = 'RESPONSORY';
        bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">SHORT RESPONSORY</p>' });
      }
      bloquesLimpios.push({ tipo: 'vr', txt: t, html: n.html });
      continue;
    }

    // Despedida final ("Let us praise the Lord." / "May the Lord bless us...")
    if (/^(Let us praise the Lord\.?|May the Lord bless us|May the all-powerful Lord)/i.test(t)) {
      if (seccionActual !== 'CONCLUSION') {
        seccionActual = 'CONCLUSION';
        bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">CONCLUSION</p>' });
      }
    }

    bloquesLimpios.push({
      tipo: 'linea',
      seccion: seccionActual,
      txt: t,
      html: n.html,
      indent: n.indent,
      soloRubrica: n.soloRubrica
    });
  }

  // 3. Agrupar versos cortos en estrofas poéticas limpias (sin tocar los párrafos largos de las lecturas)
  const htmlSalida = [];
  let i = 0;

  while (i < bloquesLimpios.length) {
    const b = bloquesLimpios[i];

    if (b.tipo === 'seccion' || b.tipo === 'pieza' || b.tipo === 'antifona' || b.tipo === 'cita' || b.tipo === 'fijo') {
      htmlSalida.push(b.html);
      i++;
      continue;
    }

    // Agrupar pares V. / R. consecutivos
    if (b.tipo === 'vr') {
      const grupoVR = [b.html];
      i++;
      while (i < bloquesLimpios.length && bloquesLimpios[i].tipo === 'vr') {
        grupoVR.push(bloquesLimpios[i].html);
        i++;
      }
      htmlSalida.push(`<p>${grupoVR.join('<br>')}</p>`);
      continue;
    }

    // Rúbricas sueltas
    if (b.soloRubrica) {
      htmlSalida.push(`<p>${b.html}</p>`);
      i++;
      continue;
    }

    // Lecturas bíblicas o patrísticas en prosa: mantener cada párrafo intacto
    if (b.seccion === 'READING') {
      htmlSalida.push(`<p>${b.html}</p>`);
      i++;
      continue;
    }

    // Doxología "Glory be to the Father..." -> unir completa hasta "Amen." / "Amen. Alleluia."
    if (/^Glory be to the Father/i.test(b.txt)) {
      const dox = [b.html];
      i++;
      while (i < bloquesLimpios.length && bloquesLimpios[i].tipo === 'linea' && !bloquesLimpios[i].soloRubrica && dox.length < 8) {
        const cur = bloquesLimpios[i];
        dox.push(cur.indent ? `&nbsp;&nbsp;${cur.html}` : cur.html);
        i++;
        if (/^Amen\b/i.test(cur.txt)) break;
      }
      htmlSalida.push(`<p class="accar-brev-estrofa">${dox.join('<br>')}</p>`);
      continue;
    }

    // Invocación inicial ("O God, come to our aid." + "O Lord, make haste to help us.")
    if (/^(O God, come to our aid|Lord, open my lips)/i.test(b.txt)) {
      const inv = [`<span style="color:red">V.</span> ${b.html}`];
      i++;
      if (i < bloquesLimpios.length && bloquesLimpios[i].tipo === 'linea') {
        inv.push(`<span style="color:red">R.</span> ${bloquesLimpios[i].html}`);
        i++;
      }
      htmlSalida.push(`<p>${inv.join('<br>')}</p>`);
      continue;
    }

    // Himnos: agrupar de 4 en 4 versos por estrofa
    if (b.seccion === 'HYMN' && b.txt.length < 95) {
      const versos = [b.html];
      i++;
      while (
        versos.length < 4 &&
        i < bloquesLimpios.length &&
        bloquesLimpios[i].tipo === 'linea' &&
        bloquesLimpios[i].seccion === 'HYMN' &&
        !bloquesLimpios[i].soloRubrica &&
        bloquesLimpios[i].txt.length < 95
      ) {
        versos.push(bloquesLimpios[i].html);
        i++;
      }
      htmlSalida.push(`<p class="accar-brev-estrofa">${versos.join('<br>')}</p>`);
      continue;
    }

    // Salmos y Cánticos: agrupar dísticos/tercetos en estrofas de ~4 líneas sin cortar líneas sangradas
    if ((b.seccion === 'PSALMODY' || b.seccion === 'CANTICLE') && b.txt.length < 115) {
      const estrofa = [b.indent ? `&nbsp;&nbsp;${b.html}` : b.html];
      i++;
      while (
        i < bloquesLimpios.length &&
        bloquesLimpios[i].tipo === 'linea' &&
        (bloquesLimpios[i].seccion === 'PSALMODY' || bloquesLimpios[i].seccion === 'CANTICLE') &&
        !bloquesLimpios[i].soloRubrica &&
        !/^Glory be to the Father/i.test(bloquesLimpios[i].txt) &&
        bloquesLimpios[i].txt.length < 115
      ) {
        const sig = bloquesLimpios[i];
        if (estrofa.length >= 4 && !sig.indent) break;
        if (estrofa.length >= 6) break;
        estrofa.push(sig.indent ? `&nbsp;&nbsp;${sig.html}` : sig.html);
        i++;
      }
      htmlSalida.push(`<p class="accar-brev-estrofa">${estrofa.join('<br>')}</p>`);
      continue;
    }

    // Oración conclusiva y despedida: unir renglones cortos consecutivos con elegancia
    if ((b.seccion === 'PRAYER' || b.seccion === 'CONCLUSION' || b.seccion === 'INTERCESSIONS') && b.txt.length < 110) {
      const grupo = [b.indent ? `&nbsp;&nbsp;${b.html}` : b.html];
      i++;
      while (
        grupo.length < 6 &&
        i < bloquesLimpios.length &&
        bloquesLimpios[i].tipo === 'linea' &&
        bloquesLimpios[i].seccion === b.seccion &&
        !bloquesLimpios[i].soloRubrica &&
        bloquesLimpios[i].txt.length < 110
      ) {
        const sig = bloquesLimpios[i];
        if (b.seccion === 'INTERCESSIONS' && grupo.length >= 2 && !sig.indent && !/^[-–—]/.test(sig.txt)) break;
        grupo.push(sig.indent ? `&nbsp;&nbsp;${sig.html}` : sig.html);
        i++;
        if (/^Amen\.?$/i.test(sig.txt)) break;
      }
      htmlSalida.push(`<p>${grupo.join('<br>')}</p>`);
      continue;
    }

    htmlSalida.push(`<p>${b.html}</p>`);
    i++;
  }

  return htmlSalida.join('\n').trim();
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const langParam = String(req.query?.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';
    const horaParam = req.query?.hora || 'laudi';

    const mapHorasEs = {
      ufficio: 'oficio',
      laudi: 'laudes',
      tercia: 'tercia',
      sexta: 'sexta',
      nona: 'nona',
      vespri: 'visperas',
      compieta: 'completas'
    };

    const mapHorasEn = {
      ufficio: 'readings',
      laudi: 'lauds',
      tercia: 'terce',
      sexta: 'sext',
      nona: 'none',
      vespri: 'vespers',
      compieta: 'compline'
    };

    const fechaParam = req.query?.fecha;
    let year, monthNumber, day;

    if (fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(String(fechaParam))) {
      const partesFecha = String(fechaParam).split('-');
      year = partesFecha[0];
      monthNumber = parseInt(partesFecha[1], 10);
      day = partesFecha[2];
    } else {
      const tzVisitante =
        req.query?.tz ||
        req.headers?.['x-vercel-ip-timezone'] ||
        (!process.env.VERCEL ? Intl.DateTimeFormat().resolvedOptions().timeZone : '') ||
        'America/Los_Angeles';

      let fechaHoy = '';
      try {
        fechaHoy = new Intl.DateTimeFormat('en-CA', { timeZone: tzVisitante }).format(new Date());
      } catch (_) {
        fechaHoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
      }

      const partesHoy = fechaHoy.split('-');
      year = partesHoy[0];
      monthNumber = parseInt(partesHoy[1], 10);
      day = partesHoy[2];
    }

    const monthPadded = String(monthNumber).padStart(2, '0');
    const dayPadded = String(day).padStart(2, '0');

    // 1. Modo Inglés (Universalis estructurado como Breviario Romano)
    if (langParam === 'en') {
      const slugEn = mapHorasEn[horaParam] || 'lauds';
      const ymd = `${year}${monthPadded}${dayPadded}`;
      const urlsEn = [
        `https://universalis.com/usa/${ymd}/${slugEn}.htm`,
        `https://universalis.com/${ymd}/${slugEn}.htm`
      ];

      for (const urlEn of urlsEn) {
        try {
          const respEn = await fetchConTimeout(
            urlEn,
            {
              method: 'GET',
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9'
              }
            },
            4200
          );

          if (!respEn.ok) continue;

          const ctype = String(respEn.headers.get('content-type') || '').toLowerCase();
          const arrayBuf = await respEn.arrayBuffer();
          const buf = Buffer.from(arrayBuf);
          let rawHtml = ctype.includes('iso-8859-1') || ctype.includes('windows-1252')
            ? buf.toString('latin1')
            : buf.toString('utf8');
          if (rawHtml.includes('\uFFFD')) {
            rawHtml = buf.toString('latin1');
          }

          const htmlLimpio = limpiarHtmlUniversalis(rawHtml);
          if (htmlLimpio && htmlLimpio.length > 80) {
            return res.status(200).json({ html: htmlLimpio, lang: 'en' });
          }
        } catch (errEn) {
          console.warn('Intento Universalis fallido:', errEn.message);
        }
      }
    }

    // 2. Modo Español (y respaldo automático)
    const horaWeb = mapHorasEs[horaParam] || 'laudes';
    const nombresMeses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    const mes = nombresMeses[monthNumber - 1];
    const targetUrl = `https://liturgiadelashoras.github.io/sync/${year}/${mes}/${dayPadded}/${horaWeb}.htm`;

    const response = await fetchConTimeout(
      targetUrl,
      {
        method: 'GET',
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
      },
      5000
    );

    if (!response.ok) {
      return res.status(200).json({ html: '', lang: 'es' });
    }

    const htmlCrudo = await response.text();
    const $ = cheerio.load(htmlCrudo);

    $('script, style, link, title, meta, img, table').remove();
    $('div[align="right"]').remove();

    $('a').each(function () {
      $(this).replaceWith($(this).html());
    });

    const contenido = $('body').html() || '';
    const textoFiltrado = contenido.replace(/Tamaño:\s*A\s*A\s*A/gi, '').trim();

    return res.status(200).json({ html: textoFiltrado, lang: 'es' });
  } catch (error) {
    console.error('Error en breviario.js:', error);
    return res.status(500).json({ error: error.message || 'Error interno en breviario' });
  }
}