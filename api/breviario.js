import * as cheerio from 'cheerio';

function fetchConTimeout(url, opciones = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...opciones, signal: controller.signal }).finally(() => {
    clearTimeout(timer);
  });
}

// =====================================================================
// FORMATEADOR EDITORIAL EN INGLÉS (UNIVERSALIS -> BREVIARIO ACCAR)
// =====================================================================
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

  $('.r, .rubric').each(function () {
    const inner = $(this).html() || $(this).text();
    $(this).replaceWith(`<span class="accar-u-rubric" style="color:red">${inner}</span>`);
  });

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

    const html = ($(this).html() || '')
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

  const bloquesLimpios = [];
  let saltandoComplementarios = false;
  let seccionActual = 'INTRODUCTION';

  for (let i = indiceInicio; i < nodosCrudos.length; i++) {
    const n = nodosCrudos[i];
    const t = n.txt;

    if (
      /^(the psalms and canticles here|scripture readings from the|extracts from the|canticles from the|you can also get the hours|this page belongs to universalis|copyright\s*©|universalis publishing|dates$|other dates$|calendar used$|local calendars$)/i.test(t)
    ) {
      break;
    }

    if (
      /^(universalis$|using calendar:|pages$|links$|get universalis|—\s*and change your life|about today\s*[-·])/i.test(t) ||
      (/office of readings/i.test(t) && /morning prayer/i.test(t) && /evening prayer/i.test(t))
    ) {
      continue;
    }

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

    if (
      /^(psalms of the day|complementary psalms|continue|click here|show latin|hide latin|listen to this page)$/i.test(t) ||
      /^the psalms of the day are shown here\./i.test(t) ||
      (t.length < 48 && /\bhymnal\b$/i.test(t))
    ) {
      continue;
    }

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

    if (/^Let us pray\.?$/i.test(t)) {
      if (seccionActual !== 'PRAYER') {
        seccionActual = 'PRAYER';
        bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">CONCLUDING PRAYER</p>' });
      }
      bloquesLimpios.push({ tipo: 'fijo', html: '<p><span style="color:red">Let us pray.</span></p>' });
      continue;
    }

    if (
      (n.tag === 'h2' || n.tag === 'h3' || n.tag === 'h4' || n.soloRubrica) &&
      /^(Psalm\b|Canticle\b|Magnificat\b|Benedictus\b|Nunc dimittis\b)/i.test(t)
    ) {
      bloquesLimpios.push({
        tipo: 'pieza',
        html: `<p class="accar-brev-pieza"><span style="color:red">${n.html.replace(/<br\s*\/?>/gi, ' — ')}</span></p>`
      });
      continue;
    }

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

    if (/^(V\.|R\.)\s+/i.test(t)) {
      if (seccionActual === 'READING') {
        seccionActual = 'RESPONSORY';
        bloquesLimpios.push({ tipo: 'seccion', html: '<p class="accar-brev-seccion">SHORT RESPONSORY</p>' });
      }
      bloquesLimpios.push({ tipo: 'vr', txt: t, html: n.html });
      continue;
    }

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

  const htmlSalida = [];
  let i = 0;

  while (i < bloquesLimpios.length) {
    const b = bloquesLimpios[i];

    if (b.tipo === 'seccion' || b.tipo === 'pieza' || b.tipo === 'antifona' || b.tipo === 'cita' || b.tipo === 'fijo') {
      htmlSalida.push(b.html);
      i++;
      continue;
    }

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

    if (b.soloRubrica) {
      htmlSalida.push(`<p>${b.html}</p>`);
      i++;
      continue;
    }

    if (b.seccion === 'READING') {
      htmlSalida.push(`<p>${b.html}</p>`);
      i++;
      continue;
    }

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

// =====================================================================
// FORMATEADOR EDITORIAL EN ESPAÑOL (MISMO ESTÁNDAR QUE EL INGLÉS)
// =====================================================================
function formatearGloriaEspanol(tieneAleluya) {
  return (
    '<p class="accar-brev-estrofa">' +
    'Gloria al Padre, y al Hijo,<br>' +
    '&nbsp;&nbsp;y al Espíritu Santo.<br>' +
    'Como era en el principio, ahora y siempre,<br>' +
    '&nbsp;&nbsp;por los siglos de los siglos.<br>' +
    (tieneAleluya ? 'Amén. Aleluya.' : 'Amén.') +
    '</p>'
  );
}

function realzarVRLinea(htmlLinea, cursivaRespuesta = false) {
  const limpio = String(htmlLinea || '').trim();
  const txtPlano = cheerio.load(limpio).root().text().replace(/\s+/g, ' ').trim();

  const mV = txtPlano.match(/^(?:V\/?\.?|℣\.?)\s*(.+)$/i);
  if (mV) {
    return `<span style="color:red">V.</span> ${mV[1].trim()}`;
  }

  const mR = txtPlano.match(/^(?:R\/?\.?|℟\.?)\s*(.+)$/i);
  if (mR) {
    const cuerpo = mR[1].trim();
    return `<span style="color:red">R.</span> ${cursivaRespuesta ? `<i>${cuerpo}</i>` : cuerpo}`;
  }

  return limpio
    .replace(/(^|\s)(V\/?\.|℣\.?)(?=\s)/g, '$1<span style="color:red">V.</span>')
    .replace(/(^|\s)(R\/?\.|℟\.?)(?=\s)/g, '$1<span style="color:red">R.</span>');
}

function estructurarOracionEspanol(lineasHtml) {
  const textoUnido = cheerio.load(lineasHtml.join(' ')).root().text().replace(/\s+/g, ' ').trim();
  if (!textoUnido) return '';

  // Separar petición central, conclusión trinitaria y Amén
  let cuerpo = textoUnido
    .replace(/^(?:Oremos[.:]?\s*)/i, '')
    .replace(/\s*(?:R\/?\.?|℟\.?)?\s*Am[ée]n\.?\s*$/i, '')
    .trim();

  let conclusionTrinitaria = '';
  const rxConclusion = /\s+((?:Por nuestro Se[ñn]or Jesucristo|Por Jesucristo,?\s*nuestro Se[ñn]or|[ÉE]l,?\s*que vive y reina|T[úu],?\s*que vives y reinas|Que vive y reina)[^.]+?\.)\s*$/i;
  const mConc = cuerpo.match(rxConclusion);
  if (mConc && mConc[1]) {
    conclusionTrinitaria = mConc[1].trim();
    cuerpo = cuerpo.slice(0, mConc.index).trim();
  }

  // Dividir oraciones muy largas por punto y coma o dos puntos para mantener elegancia de misal
  const renglonesCuerpo = cuerpo
    .split(/(?<=[;:])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const salida = [...renglonesCuerpo];
  if (conclusionTrinitaria) salida.push(conclusionTrinitaria);
  salida.push('<b>Amén.</b>');

  return `<p class="accar-brev-estrofa">${salida.join('<br>')}</p>`;
}

function limpiarHtmlBreviarioEs(htmlCrudo) {
  const preLimpio = String(htmlCrudo || '').replace(/Tamaño:\s*A\s*A\s*A/gi, '');
  const $ = cheerio.load(preLimpio);

  $('script, style, link, title, meta, noscript, iframe, svg, img, table, hr, div[align="right"]').remove();

  $('a').each(function () {
    $(this).replaceWith($(this).html() || $(this).text());
  });

  // Normalizar cualquier variante de color rojo litúrgico en <font> o <span>
  $('font, span').each(function () {
    const colorAttr = String($(this).attr('color') || '').toLowerCase().trim();
    const styleAttr = String($(this).attr('style') || '').toLowerCase().replace(/\s+/g, '');
    const clsAttr = String($(this).attr('class') || '').toLowerCase();

    const esRojo =
      /^(red|crimson|maroon|#ff0000|#cc0000|#990000|#800000|#aa0000|#bb0000|#dd0000|#d50000|#b71c1c|#c00|#f00|#900|#800)$/.test(colorAttr) ||
      /color:(red|crimson|maroon|#ff0000|#cc0000|#990000|#800000|#aa0000|#bb0000|#dd0000|#d50000|#b71c1c|#c00|#f00|#900|#800|rgb\(255,0,0\)|rgb\(204,0,0\)|rgb\(153,0,0\))/.test(styleAttr) ||
      /\b(red|rubric|rubrica)\b/.test(clsAttr);

    if (esRojo) {
      $(this).replaceWith(`<span class="accar-es-rubric" style="color:red">${$(this).html() || ''}</span>`);
    } else if (this.tagName.toLowerCase() === 'font') {
      $(this).replaceWith($(this).html() || '');
    }
  });

  // Convertir contenedores hoja en <p>
  let cambioDiv = true;
  let pasadas = 0;
  while (cambioDiv && pasadas < 6) {
    cambioDiv = false;
    pasadas++;
    $('div, blockquote, li').each(function () {
      if ($(this).find('p, div, blockquote, li, h1, h2, h3, h4').length === 0) {
        const h = ($(this).html() || '').trim();
        if (h) $(this).replaceWith(`<p>${h}</p>`);
        else $(this).remove();
        cambioDiv = true;
      }
    });
  }

  // Si el documento viniera sin <p>, envolver por dobles saltos <br><br>
  if ($('body').find('p, h1, h2, h3, h4').length === 0) {
    const fragmentos = ($('body').html() || '')
      .split(/(?:<br\s*\/?>\s*){2,}/i)
      .map((f) => f.trim())
      .filter(Boolean);
    $('body').html(fragmentos.map((f) => `<p>${f}</p>`).join('\n'));
  }

  // Partir cualquier <p> con dobles saltos <br><br> en párrafos independientes
  $('p').each(function () {
    const inner = $(this).html() || '';
    if (/(?:<br\s*\/?>\s*){2,}/i.test(inner)) {
      const partes = inner
        .split(/(?:<br\s*\/?>\s*){2,}/i)
        .map((s) => s.trim())
        .filter(Boolean);
      if (partes.length > 1) {
        $(this).replaceWith(partes.map((s) => `<p>${s}</p>`).join('\n'));
      }
    }
  });

  // Recolectar todos los bloques de primer nivel
  const parrafosCrudos = [];
  $('body').find('h1, h2, h3, h4, p').each(function () {
    if ($(this).parents('p, h1, h2, h3, h4').length > 0) return;
    const html = ($(this).html() || '').trim();
    const txt = $(this).text().replace(/[\u00a0\s]+/g, ' ').trim();
    if (!txt) return;
    parrafosCrudos.push({ tag: this.tagName.toLowerCase(), html, txt });
  });

  // Expandir encabezados pegados con <br> en la primera línea y separar doxologías "Gloria al Padre..."
  const unidades = [];
  const rxSeccionLinea = /^(INVOCACI[ÓO]N\s+INICIAL|INTRODUCCI[ÓO]N|INVITATORIO|EXAMEN\s+DE\s+CONCIENCIA|ACTO\s+PENITENCIAL|HIMNO|SALMODIA|(?:LECTURA\s+BREVE|PRIMERA\s+LECTURA|SEGUNDA\s+LECTURA)(?:\s*[:(\-–—]?\s*.+)?|RESPONSORIO(?:\s+BREVE|\s+DE\s+LA\s+PALABRA\s+DE\s+DIOS)?|C[ÁA]NTICO\s+EVANG[ÉE]LICO|C[ÁA]NTICO\s+DE\s+(?:ZACAR[ÍI]AS|MAR[ÍI]A|SIME[ÓO]N)|PRECES|PADRE\s+NUESTRO|ORACI[ÓO]N(?:\s+FINAL|\s+CONCLUSIVA)?|CONCLUSI[ÓO]N|TE\s+DEUM|ANT[ÍI]FONA\s+(?:FINAL|MARIANA).*)$/i;

  for (const item of parrafosCrudos) {
    let lineas = item.html
      .split(/<br\s*\/?>/i)
      .map((l) => l.replace(/^(?:&nbsp;|\s)+|(?:&nbsp;|\s)+$/gi, '').trim())
      .filter(Boolean);

    if (lineas.length === 0) continue;

    // Si la primera línea es un encabezado de sección pegado al resto con <br>, despegarla
    if (lineas.length > 1) {
      const txtPrimera = cheerio.load(lineas[0]).root().text().replace(/\s+/g, ' ').trim();
      if (txtPrimera.length < 95 && rxSeccionLinea.test(txtPrimera)) {
        unidades.push({ tag: item.tag, lineas: [lineas[0]], txt: txtPrimera });
        lineas = lineas.slice(1);
      }
    }

    // Si contiene "Gloria al Padre, y al Hijo..." pegado debajo de versículos, separarlo en su propio bloque
    const idxGloria = lineas.findIndex((l) => {
      const tl = cheerio.load(l).root().text().replace(/\s+/g, ' ').trim();
      return /^Gloria al Padre,?\s*y al Hijo/i.test(tl) && !/No se dice/i.test(tl);
    });

    if (idxGloria > 0) {
      const previas = lineas.slice(0, idxGloria);
      const gloriaLineas = lineas.slice(idxGloria);
      unidades.push({
        tag: 'p',
        lineas: previas,
        txt: cheerio.load(previas.join(' ')).root().text().replace(/\s+/g, ' ').trim()
      });
      unidades.push({
        tag: 'p',
        lineas: gloriaLineas,
        txt: cheerio.load(gloriaLineas.join(' ')).root().text().replace(/\s+/g, ' ').trim()
      });
    } else {
      unidades.push({
        tag: item.tag,
        lineas,
        txt: cheerio.load(lineas.join(' ')).root().text().replace(/\s+/g, ' ').trim()
      });
    }
  }

  // Saltar encabezado duplicado superior (fecha/título de la Hora) si aparece el inicio canónico en los primeros bloques
  let inicio = 0;
  const idxCanonico = unidades.findIndex((u, idx) =>
    idx <= 10 &&
    /^(INVOCACI[ÓO]N\s+INICIAL|INTRODUCCI[ÓO]N|INVITATORIO|HIMNO|(?:V\/?\.?|℣\.?)\s*(?:Dios m[íi]o,\s*ven|Se[ñn]or,\s*abre mis labios))/i.test(u.txt)
  );
  if (idxCanonico > 0) {
    inicio = idxCanonico;
  }

  const htmlFinal = [];
  let seccionActual = '';
  let tieneOremosEnOracion = false;
  let esperandoCitaLectura = false;
  let acumuladorOracion = [];

  const vaciarOracionAcumulada = () => {
    if (acumuladorOracion.length > 0) {
      if (!tieneOremosEnOracion) {
        htmlFinal.push('<p><span style="color:red">Oremos.</span></p>');
        tieneOremosEnOracion = true;
      }
      htmlFinal.push(estructurarOracionEspanol(acumuladorOracion));
      acumuladorOracion = [];
    }
  };

  for (let i = inicio; i < unidades.length; i++) {
    const u = unidades[i];
    const t = u.txt;

    if (/^(HORA\s+(?:TERCIA|SEXTA|NONA|INTERMEDIA)|OFICIO\s+DE\s+LECTURA|LAUDES|V[ÍI]SPERAS|COMPLETAS|Volver|[ÍI]ndice)$/i.test(t)) {
      continue;
    }

    // 1. Detectar cambio de sección mayor
    if (/^(INVOCACI[ÓO]N\s+INICIAL|INTRODUCCI[ÓO]N|INVITATORIO|EXAMEN\s+DE\s+CONCIENCIA|ACTO\s+PENITENCIAL)$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = /INVITATORIO/i.test(t) ? 'SALMODIA' : 'INTRODUCCION';
      htmlFinal.push(`<p class="accar-brev-seccion">${t.toUpperCase()}</p>`);
      continue;
    }

    if (/^HIMNO[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'HIMNO';
      htmlFinal.push('<p class="accar-brev-seccion">HIMNO</p>');
      continue;
    }

    if (/^SALMODIA[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'SALMODIA';
      htmlFinal.push('<p class="accar-brev-seccion">SALMODIA</p>');
      continue;
    }

    const mLectura = t.match(/^(LECTURA\s+BREVE|PRIMERA\s+LECTURA|SEGUNDA\s+LECTURA)\b(?:\s*[:(\-–—]?\s*(.+?)\)?\s*)?$/i);
    if (mLectura && t.length < 110) {
      vaciarOracionAcumulada();
      seccionActual = 'LECTURA';
      const nombreSec = mLectura[1].toUpperCase();
      htmlFinal.push(`<p class="accar-brev-seccion">${nombreSec}</p>`);
      if (mLectura[2] && mLectura[2].trim()) {
        const citaLimpia = mLectura[2].replace(/^\(|\)$/g, '').trim();
        htmlFinal.push(`<p><span style="color:red">${citaLimpia}</span></p>`);
        esperandoCitaLectura = false;
      } else {
        esperandoCitaLectura = true;
      }
      continue;
    }

    if (/^RESPONSORIO(?:\s+BREVE|\s+DE\s+LA\s+PALABRA\s+DE\s+DIOS)?[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'RESPONSORIO';
      const titResp = /BREVE/i.test(t) ? 'RESPONSORIO BREVE' : 'RESPONSORIO';
      htmlFinal.push(`<p class="accar-brev-seccion">${titResp}</p>`);
      continue;
    }

    if (/^(C[ÁA]NTICO\s+EVANG[ÉE]LICO|C[ÁA]NTICO\s+DE\s+(?:ZACAR[ÍI]AS|MAR[ÍI]A|SIME[ÓO]N))[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'CANTICO';
      htmlFinal.push('<p class="accar-brev-seccion">CÁNTICO EVANGÉLICO</p>');
      if (!/EVANG[ÉE]LICO/i.test(t)) {
        htmlFinal.push(`<p class="accar-brev-pieza"><span style="color:red">${t}</span></p>`);
      }
      continue;
    }

    if (/^PRECES[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'PRECES';
      htmlFinal.push('<p class="accar-brev-seccion">PRECES</p>');
      continue;
    }

    if (/^(PADRE\s+NUESTRO|ORACI[ÓO]N\s+DOMINICAL)[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'PADRENUESTRO';
      htmlFinal.push('<p class="accar-brev-seccion">PADRE NUESTRO</p>');
      continue;
    }

    if (/^ORACI[ÓO]N(?:\s+FINAL|\s+CONCLUSIVA)?[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'ORACION';
      tieneOremosEnOracion = false;
      htmlFinal.push('<p class="accar-brev-seccion">ORACIÓN</p>');
      continue;
    }

    if (/^(CONCLUSI[ÓO]N|DESPEDIDA)[:.]?$/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'CONCLUSION';
      htmlFinal.push('<p class="accar-brev-seccion">CONCLUSIÓN</p>');
      continue;
    }

    if (/^(TE\s+DEUM|ANT[ÍI]FONA\s+FINAL.*|ANT[ÍI]FONA\s+MARIANA.*)$/i.test(t) && t.length < 80) {
      vaciarOracionAcumulada();
      seccionActual = 'HIMNO';
      htmlFinal.push(`<p class="accar-brev-seccion">${t.toUpperCase()}</p>`);
      continue;
    }

    // Si empieza directamente con "V. Dios mío, ven en mi auxilio" sin título previo
    if (!seccionActual && /^(?:V\/?\.?|℣\.?)?\s*(?:Dios m[íi]o,\s*ven|Se[ñn]or,\s*abre mis labios)/i.test(t)) {
      seccionActual = 'INTRODUCCION';
      htmlFinal.push('<p class="accar-brev-seccion">INVOCACIÓN INICIAL</p>');
    }

    // Si aparece la fórmula de cierre sin que hubiera encabezado CONCLUSIÓN
    if (seccionActual !== 'CONCLUSION' && /^(?:V\/?\.?|℣\.?)?\s*(?:Bendigamos al Se[ñn]or|El Se[ñn]or nos bendiga|El Se[ñn]or todopoderoso)/i.test(t)) {
      vaciarOracionAcumulada();
      seccionActual = 'CONCLUSION';
      htmlFinal.push('<p class="accar-brev-seccion">CONCLUSIÓN</p>');
    }

    // 2. Manejo especial dentro de ORACIÓN
    if (seccionActual === 'ORACION') {
      if (/^Oremos[.:]?$/i.test(t)) {
        if (!tieneOremosEnOracion) {
          htmlFinal.push('<p><span style="color:red">Oremos.</span></p>');
          tieneOremosEnOracion = true;
        }
        continue;
      }
      acumuladorOracion.push(...u.lineas);
      if (/Am[ée]n\.?\s*$/i.test(t)) {
        vaciarOracionAcumulada();
      }
      continue;
    }

    // 3. Doxología "Gloria al Padre..." en cualquier parte del Oficio
    if (/^Gloria al Padre,?\s*y al Hijo/i.test(t) && !/No se dice/i.test(t) && t.length < 240) {
      const tieneAleluya = /Aleluya/i.test(t);
      htmlFinal.push(formatearGloriaEspanol(tieneAleluya));
      continue;
    }

    // 4. Antífonas
    if (/^Ant\.?\s*\d*[:.]?\s+/i.test(t)) {
      const mAnt = t.match(/^(Ant\.?\s*\d*[:.]?)\s+(.+)$/i);
      if (mAnt) {
        htmlFinal.push(`<p class="accar-brev-antifona"><span style="color:red">${mAnt[1]}</span> ${mAnt[2]}</p>`);
      } else {
        htmlFinal.push(`<p class="accar-brev-antifona">${u.lineas.join('<br>')}</p>`);
      }
      continue;
    }

    // 5. Títulos de Salmos, Cánticos e Himnos
    if (u.lineas.length <= 3 && t.length < 135 && /^(Salmo\s+\d+|C[áa]ntico\s+[A-Za-zÁÉÍÓÚÜÑ]|Himno:)/i.test(t)) {
      const textoPieza = u.lineas
        .map((l) => cheerio.load(l).root().text().replace(/\s+/g, ' ').trim())
        .join(' — ');
      htmlFinal.push(`<p class="accar-brev-pieza"><span style="color:red">${textoPieza}</span></p>`);
      continue;
    }

    // 6. Cita bíblica o patrística justo al abrir LECTURA
    if (seccionActual === 'LECTURA' && esperandoCitaLectura && u.lineas.length <= 2 && t.length < 115 && (/\d+\s*[,:]\s*\d+/.test(t) || /^(De |Del |Carta |Hechos |Apocalipsis )/i.test(t))) {
      htmlFinal.push(`<p><span style="color:red">${t}</span></p>`);
      esperandoCitaLectura = false;
      continue;
    }
    esperandoCitaLectura = false;

    // 7. Conclusión final con barra vertical izquierda y V./R. en rojo
    if (seccionActual === 'CONCLUSION') {
      const lineasConc = u.lineas.map((l) => realzarVRLinea(l, true));
      htmlFinal.push(`<p class="accar-brev-estrofa">${lineasConc.join('<br>')}</p>`);
      continue;
    }

    // 8. Invocación inicial y Responsorios con V. y R. en rojo
    if (/^(?:V\/?\.?|R\/?\.?|℣\.?|℟\.?)\s+/i.test(t)) {
      if (seccionActual === 'LECTURA') {
        seccionActual = 'RESPONSORIO';
        htmlFinal.push('<p class="accar-brev-seccion">RESPONSORIO</p>');
      }
      const cursivaR = seccionActual === 'INTRODUCCION';
      const lineasVR = u.lineas.map((l) => realzarVRLinea(l, cursivaR));
      htmlFinal.push(`<p>${lineasVR.join('<br>')}</p>`);
      continue;
    }

    // 9. Padre Nuestro estructurado con barra izquierda
    if (/^Padre nuestro,\s*que est[áa]s en el cielo/i.test(t)) {
      if (seccionActual !== 'PADRENUESTRO') {
        seccionActual = 'PADRENUESTRO';
        htmlFinal.push('<p class="accar-brev-seccion">PADRE NUESTRO</p>');
      }
      htmlFinal.push(
        '<p class="accar-brev-estrofa">' +
        'Padre nuestro, que estás en el cielo,<br>' +
        '&nbsp;&nbsp;santificado sea tu Nombre;<br>' +
        'venga a nosotros tu reino;<br>' +
        '&nbsp;&nbsp;hágase tu voluntad en la tierra como en el cielo.<br>' +
        'Danos hoy nuestro pan de cada día;<br>' +
        '&nbsp;&nbsp;perdona nuestras ofensas,<br>' +
        'como también nosotros perdonamos a los que nos ofenden;<br>' +
        '&nbsp;&nbsp;no nos dejes caer en la tentación,<br>' +
        'y líbranos del mal.' +
        '</p>'
      );
      continue;
    }

    // 10. Himnos, Salmos y Cánticos: asegurar barra vertical izquierda en todas las estrofas
    if (seccionActual === 'HIMNO' || seccionActual === 'SALMODIA' || seccionActual === 'CANTICO') {
      if (u.lineas.length >= 2) {
        htmlFinal.push(`<p class="accar-brev-estrofa">${u.lineas.join('<br>')}</p>`);
        continue;
      }
      // Si vinieran versos sueltos de 1 línea, agrupar hasta 4 versos por estrofa
      if (t.length < 115 && !/No se dice|Pausa|Silencio/i.test(t)) {
        const versosAgrupados = [u.lineas[0]];
        while (
          versosAgrupados.length < 4 &&
          i + 1 < unidades.length &&
          unidades[i + 1].lineas.length === 1 &&
          unidades[i + 1].txt.length < 115 &&
          !rxSeccionLinea.test(unidades[i + 1].txt) &&
          !/^(Ant\.?|Salmo\s+\d+|C[áa]ntico\b|Gloria al Padre|V\/?\.|R\/?\.|℣|℟)/i.test(unidades[i + 1].txt)
        ) {
          i++;
          versosAgrupados.push(unidades[i].lineas[0]);
        }
        htmlFinal.push(`<p class="accar-brev-estrofa">${versosAgrupados.join('<br>')}</p>`);
        continue;
      }
    }

    // 11. Preces: barra izquierda en cada invocación
    if (seccionActual === 'PRECES' && u.lineas.length >= 2) {
      htmlFinal.push(`<p class="accar-brev-estrofa">${u.lineas.map((l) => realzarVRLinea(l, true)).join('<br>')}</p>`);
      continue;
    }

    // 12. Párrafos en prosa (Lecturas bíblicas y patrísticas)
    htmlFinal.push(`<p>${u.lineas.join('<br>')}</p>`);
  }

  vaciarOracionAcumulada();
  return htmlFinal.join('\n').trim();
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

    // 1. Modo Inglés (Universalis)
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

    // 2. Modo Español (estructurado con el mismo diseño editorial)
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
    const textoEstructurado = limpiarHtmlBreviarioEs(htmlCrudo);

    return res.status(200).json({ html: textoEstructurado, lang: 'es' });
  } catch (error) {
    console.error('Error en breviario.js:', error);
    return res.status(500).json({ error: error.message || 'Error interno en breviario' });
  }
}