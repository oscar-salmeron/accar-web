const langParam = String(req.query?.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';
  const horaParam = req.query.hora || 'laudi';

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

  // 1. Obtener la fecha solicitada o usar la medianoche de la zona horaria del visitante
  const fechaParam = req.query.fecha;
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

  // =========================================================
  // MODO INGLÉS: LITURGY OF THE HOURS (UNIVERSALIS)
  // =========================================================
  if (langParam === 'en') {
    const slugEn = mapHorasEn[horaParam] || 'lauds';
    const ymd = `${year}${monthPadded}${dayPadded}`;
    const urlsEn = [
      `https://universalis.com/usa/${ymd}/${slugEn}.htm`,
      `https://universalis.com/${ymd}/${slugEn}.htm`
    ];

    const limpiarHtmlUniversalis = (htmlCrudo) => {
      const $ = cheerio.load(htmlCrudo);

      $('script, style, link, title, meta, noscript, iframe, svg, img, audio, video, canvas, form, button, input, select').remove();
      $('[hidden], [style*="display:none"], [style*="display: none"], .noprint, .hidden, .popup, .menubar, .navbar, .toolbar, #menubar, #navbar, #toolbar, #header, #hdr, #footer, #ftr, #apps, #app-banner').remove();

      // Conservar rúbricas en rojo litúrgico
      $('.r, .rubric').each(function () {
        const inner = $(this).html() || $(this).text();
        $(this).replaceWith(`<span style="color:red">${inner}</span>`);
      });

      // Desenvolver enlaces y limpiar enlaces promocionales/controles
      $('a').each(function () {
        const href = String($(this).attr('href') || '');
        const txt = $(this).text().trim();
        if (
          /^(more[….]+|hide|show|listen|audio|buy|get the app)$/i.test(txt) ||
          /itunes\.apple|play\.google|amazon\./i.test(href)
        ) {
          $(this).remove();
        } else {
          $(this).replaceWith($(this).html() || txt);
        }
      });

      // Convertir tablas de salmos, responsorios y antífonas en párrafos limpios
      while ($('table').length > 0) {
        $('table').each(function () {
          if ($(this).find('table').length > 0) return;

          const salida = [];
          let estrofaActual = [];

          const cerrarEstrofa = () => {
            if (estrofaActual.length > 0) {
              salida.push(`<p>${estrofaActual.join('<br>')}</p>`);
              estrofaActual = [];
            }
          };

          $(this).find('tr').each(function () {
            const celdas = [];
            $(this).children('th, td').each(function () {
              const txtLimpio = $(this).text().replace(/\u00a0/g, ' ').trim();
              if (txtLimpio.length > 0) {
                celdas.push({
                  txt: txtLimpio,
                  html: ($(this).html() || '').replace(/^(?:&nbsp;|\s)+|(?:&nbsp;|\s)+$/gi, '').trim()
                });
              }
            });

            if (celdas.length === 0) {
              cerrarEstrofa();
              return;
            }

            if (celdas.length === 2 && /^(V\.?|R\.?|℣\.?|℟\.?|Ant\.?\s*\d*[:.]?)$/i.test(celdas[0].txt)) {
              cerrarEstrofa();
              salida.push(`<p><span style="color:red">${celdas[0].txt}</span> ${celdas[1].html}</p>`);
              return;
            }

            if (celdas.length === 2 && /^\d{1,3}[a-z]?\.?$/.test(celdas[0].txt)) {
              estrofaActual.push(`<span style="color:red">${celdas[0].txt}</span> ${celdas[1].html}`);
              return;
            }

            const lineaCombinada = celdas.map(c => c.html).join(' ');
            const textoPlano = celdas.map(c => c.txt).join(' ');

            if (
              /<br\s*\/?>/i.test(lineaCombinada) ||
              textoPlano.length > 140 ||
              /^(Ant\.?|Antiphon|Let us pray|Glory be)/i.test(textoPlano)
            ) {
              cerrarEstrofa();
              salida.push(`<p>${lineaCombinada}</p>`);
            } else {
              estrofaActual.push(lineaCombinada);
            }
          });

          cerrarEstrofa();
          $(this).replaceWith(salida.join('\n'));
        });
      }

      $('hr').remove();

      $('div').each(function () {
        if ($(this).find('p, div, h1, h2, h3, h4').length === 0) {
          const h = ($(this).html() || '').trim();
          if (h) $(this).replaceWith(`<p>${h}</p>`);
          else $(this).remove();
        }
      });

      // Podar navegación superior y pie de copyright
      let cortarResto = false;
      $('body').find('h1, h2, h3, h4, p').each(function () {
        if (cortarResto) {
          $(this).remove();
          return;
        }
        const txt = $(this).text().replace(/\s+/g, ' ').trim();
        if (!txt) {
          $(this).remove();
          return;
        }
        if (/copyright\s*©|universalis publishing|this page belongs to universalis|all rights reserved/i.test(txt)) {
          cortarResto = true;
          $(this).remove();
          return;
        }
        if (
          (/office of readings/i.test(txt) && /morning prayer|lauds/i.test(txt) && /vespers|evening prayer/i.test(txt)) ||
          /^(about today|calendar|change date|previous day|next day)$/i.test(txt)
        ) {
          $(this).remove();
        }
      });

      return ($('body').html() || '').trim();
    };

    for (const urlEn of urlsEn) {
      try {
        const respEn = await fetch(urlEn, {
          method: 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9'
          }
        });

        if (!respEn.ok) continue;

        const ctype = String(respEn.headers.get('content-type') || '').toLowerCase();
        const buf = await respEn.arrayBuffer();
        const decoder = new TextDecoder(
          ctype.includes('iso-8859-1') || ctype.includes('windows-1252') ? 'windows-1252' : 'utf-8'
        );
        const htmlLimpio = limpiarHtmlUniversalis(decoder.decode(buf));

        if (htmlLimpio && htmlLimpio.length > 80) {
          return res.status(200).json({ html: htmlLimpio, lang: 'en' });
        }
      } catch (errEn) {
        console.warn('Intento Universalis fallido:', errEn.message);
      }
    }
  }

  // =========================================================
  // MODO ESPAÑOL (Y RESPALDO): LITURGIA DE LAS HORAS
  // =========================================================
  const horaWeb = mapHorasEs[horaParam] || 'laudes';
  const nombresMeses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const mes = nombresMeses[monthNumber - 1];
  const targetUrl = `https://liturgiadelashoras.github.io/sync/${year}/${mes}/${dayPadded}/${horaWeb}.htm`;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });

    if (!response.ok) {
      throw new Error(`Liturgia no disponible en la fuente para la fecha (${dayPadded}/${mes}/${year}).`);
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
    console.error('Error en breviario.js:', error.message);
    return res.status(500).json({ error: error.message });
  }
}

  const horaParam = req.query.hora || 'laudi';
  const mapHoras = {
    'ufficio': 'oficio',
    'laudi': 'laudes',
    'tercia': 'tercia',
    'sexta': 'sexta',
    'nona': 'nona',
    'vespri': 'visperas',
    'compieta': 'completas'
  };
  const horaWeb = mapHoras[horaParam];

  // 1. Obtener la fecha solicitada o usar la medianoche de la zona horaria del visitante
  const fechaParam = req.query.fecha;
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

  // 2. Mapear el número del mes a las 3 letras exactas que usa GitHub Pages
  const nombresMeses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  const mes = nombresMeses[monthNumber - 1];

  // 3. Construir la URL exacta
  const targetUrl = `https://liturgiadelashoras.github.io/sync/${year}/${mes}/${day}/${horaWeb}.htm`;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    });

    if (!response.ok) {
        throw new Error(`Liturgia no disponible en la fuente para la fecha (${day}/${mes}/${year}). URL: ${targetUrl}`);
    }

    const htmlCrudo = await response.text();
    const $ = cheerio.load(htmlCrudo);

    // 4. Limpieza
    $('script, style, link, title, meta, img, table').remove();
    $('div[align="right"]').remove();
    
    $('a').each(function() {
      $(this).replaceWith($(this).html());
    });

    let contenido = $('body').html();
    let textoFiltrado = contenido.replace(/Tamaño:\s*A\s*A\s*A/gi, '').trim();

    res.status(200).json({ html: textoFiltrado });

  } catch (error) {
    console.error("Error en breviario.js:", error.message);
    res.status(500).json({ error: error.message });
  }
}