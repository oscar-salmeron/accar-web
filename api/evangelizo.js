import * as cheerio from 'cheerio';

const CACHE_ANTIFONAS = new Map();
const DAY_MS = 86400000;

async function descargarTextoSeguro(urlStr, timeoutMs = 3200, langHeader = 'es-ES,es;q=0.9,en-US;q=0.8,en;q=0.7') {
  if (!urlStr) return '';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(urlStr, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'Accept-Language': langHeader
      }
    });
    if (!resp.ok) return '';
    const ctype = String(resp.headers.get('content-type') || '').toLowerCase();
    const ab = await resp.arrayBuffer();
    const buf = Buffer.from(ab);
    let texto = ctype.includes('iso-8859-1') || ctype.includes('latin1') || ctype.includes('windows-1252')
      ? buf.toString('latin1')
      : buf.toString('utf8');
    if (texto.includes('\uFFFD')) {
      texto = buf.toString('latin1');
    }
    return texto;
  } catch (_) {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function limpiarCandidatoAntifona(raw) {
  if (!raw) return '';
  let s = String(raw)
    .replace(/^\[\[|\]\]$/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^(?:R\s*\/\.?|R\.|R:|℟\.?|Respuesta:?|Response:?)\s*/i, '')
    .replace(/^\((?:cf\.?\s*)?[0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ.,:\-\s]{1,48}\)\s*/, '')
    .replace(/^[0-9]{1,3}[a-d]?\s+/, '')
    .replace(/\s*(?:R\s*\/\.?|R\.|℟\.?)\s*$/i, '')
    .trim();

  if (s.length < 5 || s.length > 220) return '';
  if (/^(?:te alabamos|gloria a ti|demos gracias|alabanza a ti|thanks be to god|praise to you|palabra de|lectura de|a reading from|salmo\s*\d|salmo\s+responsorial|responsorial\s+psalm|psalm\s*\d|sal\.?\s*\d|\d+$)/i.test(s)) {
    return '';
  }
  if (/extra[íi]do de|copyright|derechos reservados|evangelizo|conferencia episcopal|libro del pueblo de dios|all rights reserved/i.test(s)) {
    return '';
  }
  if (!/[.!?»”'"]$/.test(s)) {
    s += '.';
  }
  return s;
}

function extraerAntifonaDeSalmoPuro(htmlCrudo) {
  if (!htmlCrudo) return '';

  // 0. Revisar si Evangelizo incluye el estribillo entre [[...]]
  const mCorchetes = String(htmlCrudo).match(/\[\[([^\]]{6,200})\]\]/);
  if (mCorchetes && mCorchetes[1]) {
    const candCorchetes = limpiarCandidatoAntifona(mCorchetes[1]);
    if (candCorchetes) return candCorchetes;
  }

  const normalizado = String(htmlCrudo)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d|tr)>/gi, '\n');

  const $ = cheerio.load(normalizado);
  const lineas = $.root().text()
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && !/extra[íi]do de|copyright|evangelizo|libro del pueblo de dios|todos los derechos|all rights reserved/i.test(l));

  for (const linea of lineas) {
    const m = linea.match(/^(?:R\s*\/\.?|R\.|R:|℟\.?)\s*(.+)$/i);
    if (m && m[1]) {
      const cand = limpiarCandidatoAntifona(m[1]);
      if (cand) return cand;
    }
  }

  const conteo = new Map();
  const originalPorClave = new Map();
  for (const linea of lineas) {
    const clave = linea
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (clave.length < 6) continue;
    conteo.set(clave, (conteo.get(clave) || 0) + 1);
    if (!originalPorClave.has(clave)) originalPorClave.set(clave, linea);
  }
  for (const [clave, num] of conteo.entries()) {
    if (num >= 2) {
      const cand = limpiarCandidatoAntifona(originalPorClave.get(clave));
      if (cand) return cand;
    }
  }

  const $raw = cheerio.load(String(htmlCrudo));
  const primerDestacado = $raw('b, strong, i, em').first().text().trim();
  if (primerDestacado) {
    const cand = limpiarCandidatoAntifona(primerDestacado);
    if (cand) return cand;
  }

  return '';
}

function extraerAntifonaDePaginaCompleta(htmlPagina) {
  if (!htmlPagina) return '';
  const $limpio = cheerio.load(String(htmlPagina));
  $limpio('script, style, noscript, nav, header, footer, aside').remove();

  const htmlSinRuido = $limpio.html() || '';
  const normalizado = htmlSinRuido
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h\d|tr|blockquote|section|article)>/gi, '\n');

  const $ = cheerio.load(normalizado);
  const lineas = $.root().text()
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  for (let i = 0; i < lineas.length; i++) {
    const lin = lineas[i];
    if (lin.length < 95 && /^(?:salmo(?:\s+responsorial)?\b|sal\.?\s*\d+|responsorial\s+psalm\b)/i.test(lin)) {
      const bloqueSalmo = [];
      for (let j = i; j < Math.min(lineas.length, i + 45); j++) {
        if (j > i && /^(?:segunda\s+lectura|2[ªa]\s+lectura|reading\s*2|reading\s*ii|evangelio\b|gospel\b|alleluia\b|lectura\s+del\s+santo\s+evangelio|aclamaci[óo]n\s+antes)/i.test(lineas[j])) {
          break;
        }
        bloqueSalmo.push(lineas[j]);
      }

      for (const bLin of bloqueSalmo) {
        const m = bLin.match(/^(?:R\s*\/\.?|R\.|R:|℟\.?)\s*(.+)$/i) || bLin.match(/(?:^|\s)(?:R\s*\/\.?|℟\.?)\s*(.+)$/i);
        if (m && m[1]) {
          const cand = limpiarCandidatoAntifona(m[1]);
          if (cand) return cand;
        }
      }

      const candRep = extraerAntifonaDeSalmoPuro(bloqueSalmo.join('\n'));
      if (candRep) return candRep;
    }
  }
  return '';
}

async function resolverAntifonaSalmo(dateParam, dataEWTN) {
  const salmoObj = dataEWTN?.lecturas?.salmo || {};

  const directa = (
    salmoObj.antifona ||
    salmoObj.respuesta ||
    salmoObj.estribillo ||
    salmoObj.aclamacion ||
    salmoObj.r ||
    salmoObj.subtitulo ||
    dataEWTN?.antifona_salmo ||
    dataEWTN?.respuesta_salmo ||
    ''
  ).toString().trim();

  const directaLimpia = limpiarCandidatoAntifona(directa);
  if (directaLimpia) return directaLimpia;

  const primerBloque = Array.isArray(salmoObj.texto)
    ? salmoObj.texto[0]
    : String(salmoObj.texto || '').split(/\n|<br/i)[0];
  const mTexto = String(primerBloque || '').trim().match(/^(?:R\s*\/\.?|R\.|℟\.?)\s*(.+)$/i);
  if (mTexto && mTexto[1]) {
    const candLocal = limpiarCandidatoAntifona(mTexto[1]);
    if (candLocal) return candLocal;
  }

  const cacheKey = `es:${dateParam}`;
  if (CACHE_ANTIFONAS.has(cacheKey)) {
    return CACHE_ANTIFONAS.get(cacheKey);
  }

  const exigirNoVacio = async (fn) => {
    const res = await fn();
    if (res && res.trim()) return res.trim();
    throw new Error('vacio');
  };

  const [yyyy, mm, dd] = dateParam.split('-');
  const ymd = `${yyyy}${mm}${dd}`;
  const dNum = parseInt(dd, 10);
  const mNum = parseInt(mm, 10);

  try {
    const antifona = await Promise.race([
      Promise.any([
        exigirNoVacio(async () => {
          const rawJson = await descargarTextoSeguro(`https://publication.evangelizo.ws/SP/days/${dateParam}`, 2600);
          if (!rawJson) return '';
          const parsed = JSON.parse(rawJson);
          const lecturas = parsed?.data?.readings || parsed?.readings || [];
          const ps = lecturas.find((r) =>
            r?.type === 'psalm' ||
            /salmo|c[áa]ntico/i.test(String(r?.title || r?.liturgic_title || ''))
          );
          if (!ps) return '';
          return (
            limpiarCandidatoAntifona(ps.chorus || ps.refrain || ps.antiphon || '') ||
            (/^R\b/i.test(String(ps.liturgic_title || '').trim()) ? limpiarCandidatoAntifona(ps.liturgic_title) : '') ||
            extraerAntifonaDeSalmoPuro(ps.text || '')
          );
        }),
        exigirNoVacio(async () => {
          const html = await descargarTextoSeguro(`https://www.ciudadredonda.org/calendario-lecturas/evangelio-del-dia/?f=${dateParam}`, 2600);
          return extraerAntifonaDePaginaCompleta(html);
        }),
        exigirNoVacio(async () => {
          const html = await descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading&lang=SP&content=PS`, 2600);
          return extraerAntifonaDeSalmoPuro(html);
        }),
        exigirNoVacio(async () => {
          const html = await descargarTextoSeguro(`https://www.dominicos.org/predicacion/evangelio-del-dia/${dNum}-${mNum}-${yyyy}/`, 2600);
          return extraerAntifonaDePaginaCompleta(html);
        })
      ]),
      new Promise((resolve) => setTimeout(() => resolve(''), 2800))
    ]);

    if (antifona) {
      CACHE_ANTIFONAS.set(cacheKey, antifona);
      return antifona;
    }
  } catch (_) {}

  return '';
}

function toRoman(num) {
  const lookup = { XXX: 30, XX: 20, X: 10, IX: 9, V: 5, IV: 4, I: 1 };
  let n = num;
  let roman = '';
  for (const k in lookup) {
    while (n >= lookup[k]) {
      roman += k;
      n -= lookup[k];
    }
  }
  return roman;
}

const makeUTC = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
const addDaysUTC = (dt, days) => new Date(dt.getTime() + days * DAY_MS);
const diffDaysUTC = (a, b) => Math.round((a.getTime() - b.getTime()) / DAY_MS);

function getEasterUTC(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeUTC(year, month, day);
}

function getFirstSundayOfAdventUTC(year) {
  const christmas = makeUTC(year, 12, 25);
  const dow = christmas.getUTCDay();
  const offsetFourthSunday = dow === 0 ? 7 : dow;
  return addDaysUTC(christmas, -(offsetFourthSunday + 21));
}

function getBaptismSundayUTC(year) {
  const jan6 = makeUTC(year, 1, 6);
  const dow = jan6.getUTCDay();
  const daysToSunday = dow === 0 ? 7 : (7 - dow);
  return addDaysUTC(jan6, daysToSunday);
}

function calcularCalendarioLiturgico(fechaISO) {
  const [yStr, mStr, dStr] = fechaISO.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  const day = parseInt(dStr, 10);
  const d = makeUTC(year, month, day);
  const dow = d.getUTCDay();
  const sundayOfWeek = addDaysUTC(d, -dow);

  const advent1 = getFirstSundayOfAdventUTC(year);
  const christmas = makeUTC(year, 12, 25);
  const baptismSunday = getBaptismSundayUTC(year);
  const easter = getEasterUTC(year);
  const ashWednesday = addDaysUTC(easter, -46);
  const lent1 = addDaysUTC(ashWednesday, 4);
  const palmSunday = addDaysUTC(easter, -7);
  const holyThursday = addDaysUTC(easter, -3);
  const goodFriday = addDaysUTC(easter, -2);
  const pentecost = addDaysUTC(easter, 49);
  const cristoRey = addDaysUTC(advent1, -7);

  const litYear = d >= advent1 ? year + 1 : year;
  const modCiclo = litYear % 3;
  const ciclo = modCiclo === 1 ? 'CICLO A' : (modCiclo === 2 ? 'CICLO B' : 'CICLO C');
  const anio = litYear % 2 === 1 ? 'AÑO I' : 'AÑO II';

  let tiempo = 'Tiempo Ordinario';
  let semana = '';
  let colorTiempo = 'VERDE';
  let tomo = 'TOMO III';
  let psalterWeek = 1;
  let esDiaSupremo = false;

  if (d >= advent1 && d < christmas) {
    tiempo = 'Adviento';
    const weekNum = Math.floor(diffDaysUTC(d, advent1) / 7) + 1;
    semana = `${toRoman(weekNum)} Semana de Adviento`;
    tomo = 'TOMO I';
    psalterWeek = ((weekNum - 1) % 4) + 1;
    colorTiempo = (dow === 0 && weekNum === 3) ? 'ROSADO' : 'MORADO';
    if (dow === 0) esDiaSupremo = true;
  } else if (d >= christmas || d <= baptismSunday) {
    tiempo = 'Navidad';
    colorTiempo = 'BLANCO';
    tomo = 'TOMO I';
    if (month === 12 || (month === 1 && day === 1)) {
      semana = 'Octava de Navidad';
      psalterWeek = 1;
      if (month === 12 && day === 25) esDiaSupremo = true;
    } else if (month === 1 && day < 6) {
      semana = 'Tiempo de Navidad';
      psalterWeek = 2;
    } else {
      semana = diffDaysUTC(d, baptismSunday) === 0
        ? 'Fiesta del Bautismo del Señor'
        : 'Tiempo de Navidad';
      psalterWeek = 1;
      if (diffDaysUTC(d, baptismSunday) === 0 || (month === 1 && day === 6)) esDiaSupremo = true;
    }
  } else if (d > baptismSunday && d < ashWednesday) {
    tiempo = 'Tiempo Ordinario';
    const weekNum = Math.max(1, Math.round(diffDaysUTC(sundayOfWeek, baptismSunday) / 7) + 1);
    semana = `${toRoman(weekNum)} Semana del Tiempo Ordinario`;
    colorTiempo = 'VERDE';
    tomo = 'TOMO III';
    psalterWeek = ((weekNum - 1) % 4) + 1;
  } else if (d >= ashWednesday && d < easter) {
    tomo = 'TOMO II';
    if (d < lent1) {
      tiempo = 'Cuaresma';
      semana = diffDaysUTC(d, ashWednesday) === 0 ? 'Miércoles de Ceniza' : 'Días después de Ceniza';
      colorTiempo = 'MORADO';
      psalterWeek = 4;
      if (diffDaysUTC(d, ashWednesday) === 0) esDiaSupremo = true;
    } else if (d < palmSunday) {
      tiempo = 'Cuaresma';
      const weekNum = Math.floor(diffDaysUTC(d, lent1) / 7) + 1;
      semana = `${toRoman(weekNum)} Semana de Cuaresma`;
      psalterWeek = ((weekNum - 1) % 4) + 1;
      colorTiempo = (dow === 0 && weekNum === 4) ? 'ROSADO' : 'MORADO';
      if (dow === 0) esDiaSupremo = true;
    } else {
      tiempo = 'Semana Santa';
      semana = 'Semana Santa';
      psalterWeek = 2;
      esDiaSupremo = true;
      if (diffDaysUTC(d, palmSunday) === 0 || diffDaysUTC(d, goodFriday) === 0) {
        colorTiempo = 'ROJO';
      } else if (diffDaysUTC(d, holyThursday) === 0) {
        colorTiempo = 'BLANCO';
      } else {
        colorTiempo = 'MORADO';
      }
    }
  } else if (d >= easter && d <= pentecost) {
    tiempo = 'Pascua';
    tomo = 'TOMO II';
    const weekNum = Math.floor(diffDaysUTC(d, easter) / 7) + 1;
    if (diffDaysUTC(d, pentecost) === 0) {
      semana = 'Domingo de Pentecostés';
      colorTiempo = 'ROJO';
      psalterWeek = 2;
      esDiaSupremo = true;
    } else if (weekNum === 1) {
      semana = 'Octava de Pascua';
      colorTiempo = 'BLANCO';
      psalterWeek = 1;
      esDiaSupremo = true;
    } else {
      semana = `${toRoman(weekNum)} Semana de Pascua`;
      colorTiempo = 'BLANCO';
      psalterWeek = ((weekNum - 1) % 4) + 1;
      if (dow === 0) esDiaSupremo = true;
    }
  } else {
    tiempo = 'Tiempo Ordinario';
    const diffWeeks = Math.round(diffDaysUTC(cristoRey, sundayOfWeek) / 7);
    let weekNum = 34 - diffWeeks;
    if (weekNum < 1) weekNum = 1;
    if (weekNum > 34) weekNum = 34;
    semana = `${toRoman(weekNum)} Semana del Tiempo Ordinario`;
    colorTiempo = 'VERDE';
    tomo = weekNum > 17 ? 'TOMO IV' : 'TOMO III';
    psalterWeek = ((weekNum - 1) % 4) + 1;
    if (diffDaysUTC(d, cristoRey) === 0) esDiaSupremo = true;
  }

  return {
    tiempo,
    semana,
    colorTiempo,
    ciclo,
    anio,
    tomo,
    salterio: `SALTERIO ${psalterWeek}ª SEMANA`,
    esDiaSupremo
  };
}

function inferirColorCelebracion(fiestaStr, colorEwtn, colorTiempoBase) {
  const f = String(fiestaStr || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();

  if (!f || f === 'FERIA' || /\bWEEKDAY\b/.test(f)) {
    return { colorMisa: colorTiempoBase, colorSanto: colorTiempoBase };
  }
  if (/\b(GAUDETE|LAETARE)\b/.test(f)) {
    return { colorMisa: 'ROSADO', colorSanto: 'ROSADO' };
  }
  if (/\b(MARTIR|MARTIRES|MARTYR|MARTYRS|APOSTOL|APOSTOLES|APOSTLE|APOSTLES|EVANGELISTA|EVANGELIST|EXALTACION DE LA SANTA CRUZ|EXALTATION OF THE HOLY CROSS|PRECIOSISIMA SANGRE|PENTECOSTES|PENTECOST|DOMINGO DE RAMOS|PALM SUNDAY|VIERNES SANTO|GOOD FRIDAY)\b/.test(f)) {
    return { colorMisa: 'ROJO', colorSanto: 'ROJO' };
  }
  if (/\b(VIRGEN MARIA|BLESSED VIRGIN MARY|SANTISIMA VIRGEN|NUESTRA SENORA|OUR LADY|MADRE DE DIOS|MOTHER OF GOD|INMACULADA CONCEPCION|IMMACULATE CONCEPTION|ASUNCION|ASSUMPTION|GUADALUPE|LOURDES|FATIMA|CARMEN|CARMEL|MEDALLA MILAGROSA|PRESENTACION DE LA VIRGEN|NATIVIDAD DE LA VIRGEN|VISITACION|VISITATION|SANTA MARIA)\b/.test(f)) {
    return { colorMisa: 'BLANCO', colorSanto: 'CELESTE' };
  }
  if (/\b(FIELES DIFUNTOS|FAITHFUL DEPARTED|ALL SOULS)\b/.test(f)) {
    return { colorMisa: 'MORADO', colorSanto: 'MORADO' };
  }
  if (/\b(ADVIENTO|ADVENT|CUARESMA|LENT|CENIZA|ASH WEDNESDAY)\b/.test(f)) {
    return { colorMisa: colorTiempoBase, colorSanto: colorTiempoBase };
  }
  if (/\b(VIRGEN|VIRGIN|OBISPO|BISHOP|PAPA|POPE|PRESBITERO|PRIEST|SACERDOTE|ABAD|ABBOT|RELIGIOSO|RELIGIOUS|DOCTOR|CONFESOR|ANGEL|ARCANGEL|ARCHANGEL|SENOR|LORD|JESUCRISTO|CHRIST|SANTISIMA TRINIDAD|HOLY TRINITY|CORPUS CHRISTI|BAUTISMO|BAPTISM|TRANSFIGURACION|TRANSFIGURATION|ASCENSION|TODOS LOS SANTOS|ALL SAINTS|DEDICACION|DEDICATION|SAGRADO CORAZON|SACRED HEART|SAGRADA FAMILIA|HOLY FAMILY|NATIVIDAD|NATIVITY|EPIFANIA|EPIPHANY|SAN |SANTA |SANTOS |SANTAS |SAINT |SAINTS |ST\. )\b/.test(f)) {
    return { colorMisa: 'BLANCO', colorSanto: 'BLANCO' };
  }

  const fallback = String(colorEwtn || colorTiempoBase).toUpperCase();
  return { colorMisa: fallback, colorSanto: fallback };
}

function limpiarTextoEvangelizoEn(htmlRaw) {
  if (!htmlRaw) return '';
  const conSaltos = String(htmlRaw)
    .replace(/\[\[[^\]]*\]\]/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n\n');
  const $ = cheerio.load(conSaltos);
  return $.root().text()
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && !/copyright|evangelizo|all rights reserved|extra[íi]do de/i.test(l))
    .join('\n\n')
    .trim();
}

function embellecerCitaIngles(rawRef) {
  let s = String(rawRef || '').replace(/\s+/g, ' ').replace(/\.$/, '').trim();
  if (!s) return '';

  const mapaAbrev = [
    [/^Gn\b|^Gen\b/i, 'Genesis'],
    [/^Ex\b/i, 'Exodus'],
    [/^Lv\b|^Lev\b/i, 'Leviticus'],
    [/^Nm\b|^Num\b/i, 'Numbers'],
    [/^Dt\b|^Deut\b/i, 'Deuteronomy'],
    [/^Jos\b/i, 'Joshua'],
    [/^Jgs\b|^Judg\b/i, 'Judges'],
    [/^1\s*Sm\b|^1\s*Sam\b/i, '1 Samuel'],
    [/^2\s*Sm\b|^2\s*Sam\b/i, '2 Samuel'],
    [/^1\s*Kgs\b|^1\s*Ki\b/i, '1 Kings'],
    [/^2\s*Kgs\b|^2\s*Ki\b/i, '2 Kings'],
    [/^Is\b|^Isa\b/i, 'Isaiah'],
    [/^Jer\b|^Jr\b/i, 'Jeremiah'],
    [/^Ez\b|^Ezek\b/i, 'Ezekiel'],
    [/^Dn\b|^Dan\b/i, 'Daniel'],
    [/^Hos\b/i, 'Hosea'],
    [/^Am\b/i, 'Amos'],
    [/^Mi\b|^Mic\b/i, 'Micah'],
    [/^Zep\b|^Zeph\b/i, 'Zephaniah'],
    [/^Zec\b|^Zech\b/i, 'Zechariah'],
    [/^Mal\b/i, 'Malachi'],
    [/^Wis\b/i, 'Wisdom'],
    [/^Sir\b/i, 'Sirach'],
    [/^Ps\b|^Pss\b/i, 'Psalm'],
    [/^Mt\b|^Matt\b/i, 'Matthew'],
    [/^Mk\b|^Mrk\b/i, 'Mark'],
    [/^Lk\b|^Luk\b/i, 'Luke'],
    [/^Jn\b|^Jhn\b/i, 'John'],
    [/^Rom\b|^Rm\b/i, 'Romans'],
    [/^1\s*Cor\b/i, '1 Corinthians'],
    [/^2\s*Cor\b/i, '2 Corinthians'],
    [/^Gal\b/i, 'Galatians'],
    [/^Eph\b/i, 'Ephesians'],
    [/^Phil\b/i, 'Philippians'],
    [/^Col\b/i, 'Colossians'],
    [/^1\s*Thes\b|^1\s*Th\b/i, '1 Thessalonians'],
    [/^2\s*Thes\b|^2\s*Th\b/i, '2 Thessalonians'],
    [/^1\s*Tm\b|^1\s*Tim\b/i, '1 Timothy'],
    [/^2\s*Tm\b|^2\s*Tim\b/i, '2 Timothy'],
    [/^Heb\b/i, 'Hebrews'],
    [/^Jas\b|^Jm\b/i, 'James'],
    [/^1\s*Pt\b|^1\s*Pet\b/i, '1 Peter'],
    [/^2\s*Pt\b|^2\s*Pet\b/i, '2 Peter'],
    [/^1\s*Jn\b/i, '1 John'],
    [/^Rv\b|^Rev\b|^Apoc\b/i, 'Revelation']
  ];

  for (const [rx, full] of mapaAbrev) {
    if (rx.test(s)) {
      s = s.replace(rx, full);
      break;
    }
  }
  return s.replace(/,(\S)/g, ', $1');
}

function traducirCitaEspanolAIngles(refEs) {
  if (!refEs) return '';
  let s = String(refEs).trim();
  const reemplazos = [
    [/\bGénesis\b/gi, 'Genesis'],
    [/\bÉxodo\b/gi, 'Exodus'],
    [/\bLevítico\b/gi, 'Leviticus'],
    [/\bNúmeros\b/gi, 'Numbers'],
    [/\bDeuteronomio\b/gi, 'Deuteronomy'],
    [/\bJosué\b/gi, 'Joshua'],
    [/\bJueces\b/gi, 'Judges'],
    [/\bReyes\b/gi, 'Kings'],
    [/\bCrónicas\b/gi, 'Chronicles'],
    [/\bSabiduría\b/gi, 'Wisdom'],
    [/\bEclesiástico\b|\bSirácida\b/gi, 'Sirach'],
    [/\bIsaías\b/gi, 'Isaiah'],
    [/\bJeremías\b/gi, 'Jeremiah'],
    [/\bEzequiel\b/gi, 'Ezekiel'],
    [/\bOseas\b/gi, 'Hosea'],
    [/\bAmós\b/gi, 'Amos'],
    [/\bJonás\b/gi, 'Jonah'],
    [/\bMiqueas\b/gi, 'Micah'],
    [/\bSofonías\b/gi, 'Zephaniah'],
    [/\bAgeo\b/gi, 'Haggai'],
    [/\bZacarías\b/gi, 'Zechariah'],
    [/\bMalaquías\b/gi, 'Malachi'],
    [/\bSalmo\b|\bSalmos\b|\bSal\b/gi, 'Psalm'],
    [/\bMateo\b/gi, 'Matthew'],
    [/\bMarcos\b/gi, 'Mark'],
    [/\bLucas\b/gi, 'Luke'],
    [/\bJuan\b/gi, 'John'],
    [/\bHechos(?:\s+de\s+los\s+Apóstoles)?\b/gi, 'Acts'],
    [/\bRomanos\b/gi, 'Romans'],
    [/\bCorintios\b/gi, 'Corinthians'],
    [/\bGálatas\b/gi, 'Galatians'],
    [/\bEfesios\b/gi, 'Ephesians'],
    [/\bFilipenses\b/gi, 'Philippians'],
    [/\bColosenses\b/gi, 'Colossians'],
    [/\bTesalonicenses\b/gi, 'Thessalonians'],
    [/\bTimoteo\b/gi, 'Timothy'],
    [/\bTito\b/gi, 'Titus'],
    [/\bFilemón\b/gi, 'Philemon'],
    [/\bHebreos\b/gi, 'Hebrews'],
    [/\bSantiago\b/gi, 'James'],
    [/\bPedro\b/gi, 'Peter'],
    [/\bJudas\b/gi, 'Jude'],
    [/\bApocalipsis\b/gi, 'Revelation']
  ];
  for (const [rx, enBook] of reemplazos) {
    s = s.replace(rx, enBook);
  }
  s = s.replace(/(\d+)\s*,\s*(\d+)/g, '$1:$2').replace(/\.\s*(\d+)/g, ', $1');
  return s;
}

function extraerTextoSeguroJson(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    return val.replace(/\[object Object\]\s*[-·–—:]*\s*/gi, '').trim();
  }
  if (typeof val === 'object') {
    const candidatos = [val.name, val.full_name, val.author, val.title, val.source, val.label, val.text];
    for (const c of candidatos) {
      if (typeof c === 'string' && c.trim() && !/\[object Object\]/i.test(c)) {
        return c.trim();
      }
    }
    for (const v of Object.values(val)) {
      if (typeof v === 'string' && v.trim().length > 2 && v.trim().length < 160 && !/\[object Object\]|^https?:/i.test(v)) {
        return v.trim();
      }
    }
  }
  return '';
}

function extraerCitaDeObjetoLectura(r) {
  if (!r || typeof r !== 'object') return '';
  const directos = [r.reference, r.ref, r.short_title, r.citation, r.verses];
  for (const c of directos) {
    if (typeof c === 'string' && /\d/.test(c)) return embellecerCitaIngles(c);
  }
  if (typeof r.liturgic_title === 'string' && /\d/.test(r.liturgic_title)) {
    return embellecerCitaIngles(r.liturgic_title);
  }
  return '';
}

function parsearPaginaUSCCB(htmlUsccb) {
  if (!htmlUsccb) return null;
  const $ = cheerio.load(htmlUsccb);
  const bloques = $('.b-verse, .innerblock, .wr-block');
  if (bloques.length === 0) return null;

  const fiestaEn = $('.b-lectionary h2, main h1, h1').first().text().replace(/\s+/g, ' ').trim();
  const mapa = {};

  const extraerProsaUSCCB = (bodyEl) => {
    const parrafos = [];
    bodyEl.find('p').each((_, p) => {
      const htmlP = ($(p).html() || '').replace(/<br\s*\/?>/gi, ' ');
      const t = cheerio.load(htmlP).root().text().replace(/\s+/g, ' ').trim();
      if (t) parrafos.push(t);
    });
    return parrafos.length > 0 ? parrafos.join('\n\n') : limpiarTextoEvangelizoEn(bodyEl.html());
  };

  bloques.each((_, el) => {
    const nombre = $(el).find('.content-header .name, h3.name, h2.name, h3').first().text().replace(/\s+/g, ' ').trim();
    const ref = $(el).find('.content-header .address, .address').first().text().replace(/\s+/g, ' ').trim();
    const bodyEl = $(el).find('.content-body').first();
    if (!nombre || bodyEl.length === 0) return;

    if (/^reading\s*(1|i)\b/i.test(nombre) && !mapa.FR) {
      const texto = extraerProsaUSCCB(bodyEl);
      if (texto) mapa.FR = { type: 'FR', title: 'First Reading', referencia: ref, text: texto };
    } else if (/^responsorial\s+psalm|^psalm\b/i.test(nombre) && !mapa.PS) {
      let antifona = '';
      const estrofas = [];

      bodyEl.find('p').each((idx, p) => {
        const htmlP = ($(p).html() || '').replace(/<br\s*\/?>/gi, '\n');
        const lineas = cheerio.load(htmlP).root().text()
          .split('\n')
          .map((l) => l.replace(/\s+/g, ' ').trim())
          .filter(Boolean);

        if (lineas.length === 0) return;

        if (idx === 0 && /^R\.?\b/i.test(lineas[0])) {
          antifona = limpiarCandidatoAntifona(lineas[0]);
          return;
        }

        const versosEstrofa = [];
        for (const lin of lineas) {
          if (/^(?:or:?|R\.?\s)/i.test(lin)) break;
          versosEstrofa.push(lin);
        }
        if (versosEstrofa.length > 0) {
          estrofas.push(versosEstrofa.join('<br>'));
        }
      });

      if (estrofas.length > 0) {
        mapa.PS = {
          type: 'PS',
          title: 'Responsorial Psalm',
          referencia: ref,
          antifona,
          text: estrofas.join('\n\n')
        };
      }
    } else if (/^reading\s*(2|ii)\b/i.test(nombre) && !mapa.SR) {
      const texto = extraerProsaUSCCB(bodyEl);
      if (texto) mapa.SR = { type: 'SR', title: 'Second Reading', referencia: ref, text: texto };
    } else if (/^gospel\b/i.test(nombre) && !mapa.GSP) {
      const texto = extraerProsaUSCCB(bodyEl);
      if (texto) mapa.GSP = { type: 'GSP', title: 'Gospel', referencia: ref, text: texto };
    }
  });

  if (!mapa.GSP && !mapa.FR) return null;
  return { fiestaEn, mapa };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const rawDate = req.query?.date || req.url?.split('date=')[1]?.split('&')[0];
    const langParam = String(req.query?.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';

    const rawTz =
      req.query?.tz ||
      req.headers?.['x-vercel-ip-timezone'] ||
      (!process.env.VERCEL ? Intl.DateTimeFormat().resolvedOptions().timeZone : '') ||
      'America/Los_Angeles';

    let hoyVisitante = '';
    try {
      hoyVisitante = new Intl.DateTimeFormat('en-CA', { timeZone: rawTz }).format(new Date());
    } catch (_) {
      hoyVisitante = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    }

    const dateParam = /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate || ''))
      ? rawDate
      : hoyVisitante;

    const cal = calcularCalendarioLiturgico(dateParam);
    const targetUrlEs = `https://raw.githubusercontent.com/oscar-salmeron/accar-leccionario-script/refs/heads/main/datos/${dateParam}.json`;

    // =========================================================
    // 1. MODO INGLÉS (USCCB + EVANGELIZO AM + CITAS COMPLETAS)
    // =========================================================
    if (langParam === 'en') {
      try {
        const [yyyy, mm, dd] = dateParam.split('-');
        const yy = yyyy.slice(-2);
        const ymd = `${yyyy}${mm}${dd}`;

        const limpiarTagSimple = (raw) =>
          cheerio.load(raw || '').root().text().replace(/\s+/g, ' ').trim();

        const [usccbRes, evJsonRes, esJsonRes, feedMetaRes] = await Promise.allSettled([
          (async () => {
            let html = await descargarTextoSeguro(`https://bible.usccb.org/bible/readings/${mm}${dd}${yy}.cfm`, 3400, 'en-US,en;q=0.9');
            let parsed = parsearPaginaUSCCB(html);
            if (!parsed) {
              html = await descargarTextoSeguro(`https://bible.usccb.org/bible/readings/${mm}${dd}${yy}-day.cfm`, 2800, 'en-US,en;q=0.9');
              parsed = parsearPaginaUSCCB(html);
            }
            return parsed;
          })(),
          (async () => {
            const raw = await descargarTextoSeguro(`https://publication.evangelizo.ws/AM/days/${dateParam}`, 3500, 'en-US,en;q=0.9');
            return raw ? JSON.parse(raw) : null;
          })(),
          (async () => {
            const rawEs = await descargarTextoSeguro(targetUrlEs, 2500);
            return rawEs ? JSON.parse(rawEs) : null;
          })(),
          (async () => {
            const [refFR, refPS, refSR, refGSP, psHtmlFeed, commA, commS] = await Promise.all([
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading_st&lang=AM&content=FR`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading_st&lang=AM&content=PS`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading_st&lang=AM&content=SR`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading_st&lang=AM&content=GSP`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=reading&lang=AM&content=PS`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=comment_a&lang=AM`, 2600, 'en-US,en;q=0.9'),
              descargarTextoSeguro(`https://feed.evangelizo.org/v2/reader.php?date=${ymd}&type=comment_s&lang=AM`, 2600, 'en-US,en;q=0.9')
            ]);
            return {
              FR: embellecerCitaIngles(limpiarTagSimple(refFR)),
              PS: embellecerCitaIngles(limpiarTagSimple(refPS)),
              SR: embellecerCitaIngles(limpiarTagSimple(refSR)),
              GSP: embellecerCitaIngles(limpiarTagSimple(refGSP)),
              antifonaFeed: extraerAntifonaDeSalmoPuro(psHtmlFeed),
              commAuthor: limpiarTagSimple(commA),
              commSource: limpiarTagSimple(commS)
            };
          })()
        ]);

        const usccbData = usccbRes.status === 'fulfilled' ? usccbRes.value : null;
        const evPayload = evJsonRes.status === 'fulfilled' && evJsonRes.value
          ? (evJsonRes.value.data || evJsonRes.value)
          : null;
        const dataEs = esJsonRes.status === 'fulfilled' ? esJsonRes.value : null;
        const feedMeta = feedMetaRes.status === 'fulfilled' && feedMetaRes.value ? feedMetaRes.value : {};

        const lecEs = dataEs?.lecturas || {};
        const citasRespaldoEs = {
          FR: traducirCitaEspanolAIngles(lecEs.primera?.referencia || ''),
          PS: traducirCitaEspanolAIngles(lecEs.salmo?.referencia || ''),
          SR: traducirCitaEspanolAIngles(lecEs.segunda?.referencia || ''),
          GSP: traducirCitaEspanolAIngles(lecEs.evangelio?.referencia || '')
        };

        const mapaFinal = { ...(usccbData?.mapa || {}) };
        const fiestaNombreEn = usccbData?.fiestaEn || extraerTextoSeguroJson(evPayload?.liturgic_title) || '';

        // Clasificar todas las lecturas de Evangelizo AM respetando First Reading ("reading"), Second Reading, Psalm y Gospel
        if (evPayload && Array.isArray(evPayload.readings)) {
          evPayload.readings.forEach((r) => {
            const tipoRaw = String(r?.type || '').toLowerCase();
            const titRaw = extraerTextoSeguroJson(r?.title || r?.liturgic_title);
            const refObj = extraerCitaDeObjetoLectura(r);

            if (tipoRaw === 'gospel' || /\bgospel\b/i.test(titRaw)) {
              if (!mapaFinal.GSP) {
                mapaFinal.GSP = {
                  type: 'GSP',
                  title: 'Gospel',
                  referencia: refObj || feedMeta.GSP || citasRespaldoEs.GSP || titRaw,
                  text: limpiarTextoEvangelizoEn(r.text)
                };
              }
            } else if (tipoRaw === 'psalm' || tipoRaw === 'canticle' || /\bpsalm|\bcanticle/i.test(titRaw)) {
              if (!mapaFinal.PS) {
                const ant =
                  limpiarCandidatoAntifona(extraerTextoSeguroJson(r.chorus || r.refrain || r.antiphon)) ||
                  extraerAntifonaDeSalmoPuro(r.text || '') ||
                  feedMeta.antifonaFeed ||
                  '';
                const estrofasEv = String(r.text || '')
                  .replace(/\[\[[^\]]*\]\]/g, '')
                  .split(/<br\s*\/?>\s*<br\s*\/?>|\n\s*\n/i)
                  .map((b) =>
                    b
                      .replace(/\r?\n/g, '<br>')
                      .split('<br>')
                      .map((lin) => lin.replace(/\s+/g, ' ').trim())
                      .filter((lin) => lin && !/^R\.?\s+/i.test(lin))
                      .join('<br>')
                  )
                  .filter(Boolean)
                  .join('\n\n');

                mapaFinal.PS = {
                  type: 'PS',
                  title: 'Responsorial Psalm',
                  referencia: refObj || feedMeta.PS || citasRespaldoEs.PS || 'Responsorial Psalm',
                  antifona: ant,
                  text: estrofasEv
                };
              }
            } else {
              // Primera lectura (y Segunda lectura cuando es domingo o solemnidad)
              const textoLimpio = limpiarTextoEvangelizoEn(r.text);
              if (!textoLimpio) return;

              if (!mapaFinal.FR && !/second\s+reading|reading\s*2|reading\s*ii/i.test(tipoRaw + ' ' + titRaw)) {
                mapaFinal.FR = {
                  type: 'FR',
                  title: 'First Reading',
                  referencia: refObj || feedMeta.FR || citasRespaldoEs.FR || titRaw,
                  text: textoLimpio
                };
              } else if (!mapaFinal.SR) {
                mapaFinal.SR = {
                  type: 'SR',
                  title: 'Second Reading',
                  referencia: refObj || feedMeta.SR || citasRespaldoEs.SR || titRaw,
                  text: textoLimpio
                };
              }
            }
          });
        }

        // Asegurar citas completas con capítulo y versículo y antífona del Salmo
        ['FR', 'PS', 'SR', 'GSP'].forEach((cod) => {
          if (mapaFinal[cod]) {
            if (!/\d/.test(String(mapaFinal[cod].referencia || ''))) {
              mapaFinal[cod].referencia = feedMeta[cod] || citasRespaldoEs[cod] || mapaFinal[cod].referencia;
            }
          }
        });

        if (mapaFinal.PS && !mapaFinal.PS.antifona && feedMeta.antifonaFeed) {
          mapaFinal.PS.antifona = feedMeta.antifonaFeed;
        }

        // Comentario / Reflexión patrística sin "[object Object]"
        const comm = evPayload?.commentary;
        if (comm && (comm.description || comm.text)) {
          const autorLimpio = feedMeta.commAuthor || extraerTextoSeguroJson(comm.author);
          const fuenteLimpia = feedMeta.commSource || extraerTextoSeguroJson(comm.source);
          const tituloComm = extraerTextoSeguroJson(comm.title);
          const refComentario = [autorLimpio, fuenteLimpia].filter(Boolean).join(' · ') || tituloComm || 'Patristic Commentary';

          mapaFinal.RE = {
            type: 'RE',
            title: tituloComm || 'Reflection',
            referencia: refComentario.replace(/\[object Object\]\s*[-·–—:]*\s*/gi, '').trim(),
            text: limpiarTextoEvangelizoEn(comm.description || comm.text)
          };
        }

        const readingsEn = ['FR', 'PS', 'SR', 'GSP', 'RE']
          .map((k) => mapaFinal[k])
          .filter((item) => item && item.text);

        if (readingsEn.length > 0) {
          const inferidoEn = inferirColorCelebracion(fiestaNombreEn || dataEs?.fiesta || '', dataEs?.color || '', cal.colorTiempo);
          const colorMisaEn = cal.esDiaSupremo ? cal.colorTiempo : inferidoEn.colorMisa;
          return res.status(200).json({
            fiestas: [{
              tiempo: cal.tiempo,
              semana: cal.semana,
              santo: fiestaNombreEn || 'Feria',
              color: colorMisaEn,
              colorTiempo: cal.colorTiempo,
              colorCelebracion: inferidoEn.colorSanto,
              esDiaSupremo: cal.esDiaSupremo,
              ciclo: cal.ciclo,
              anio: cal.anio,
              tomo: cal.tomo,
              salterio: cal.salterio
            }],
            readings: readingsEn,
            lang: 'en'
          });
        }
      } catch (errEn) {
        console.warn('Respaldo español activado en evangelizo.js:', errEn.message);
      }
    }

    // =========================================================
    // 2. MODO ESPAÑOL (Y RESPALDO AUTOMÁTICO)
    // =========================================================
    const rawEs = await descargarTextoSeguro(targetUrlEs, 4000);
    if (!rawEs) {
      return res.status(200).json({
        fiestas: [{
          tiempo: cal.tiempo,
          semana: cal.semana,
          santo: 'Feria',
          color: cal.colorTiempo,
          colorTiempo: cal.colorTiempo,
          colorCelebracion: cal.colorTiempo,
          esDiaSupremo: cal.esDiaSupremo,
          ciclo: cal.ciclo,
          anio: cal.anio,
          tomo: cal.tomo,
          salterio: cal.salterio
        }],
        readings: [],
        sinLecturas: true
      });
    }

    const dataEWTN = JSON.parse(rawEs);
    const fiestaRaw = String(dataEWTN.fiesta || '').trim();
    const inferido = inferirColorCelebracion(fiestaRaw, dataEWTN.color, cal.colorTiempo);
    const colorMisa = cal.esDiaSupremo ? cal.colorTiempo : inferido.colorMisa;
    const colorSanto = inferido.colorSanto;

    const lec = dataEWTN.lecturas || {};
    const antifonaSalmo = lec.salmo ? await resolverAntifonaSalmo(dateParam, dataEWTN) : '';
    const readings = [];
    if (lec.primera) readings.push({ type: 'FR', title: lec.primera.titulo, referencia: lec.primera.referencia, text: lec.primera.texto });
    if (lec.salmo) readings.push({ type: 'PS', title: lec.salmo.titulo, referencia: lec.salmo.referencia, antifona: antifonaSalmo, text: lec.salmo.texto });
    if (lec.segunda) readings.push({ type: 'SR', title: lec.segunda.titulo, referencia: lec.segunda.referencia, text: lec.segunda.texto });
    if (lec.evangelio) readings.push({ type: 'GSP', title: lec.evangelio.titulo, referencia: lec.evangelio.referencia, text: lec.evangelio.texto });
    if (lec.reflexion) readings.push({ type: 'RE', title: lec.reflexion.titulo, referencia: lec.reflexion.referencia, text: lec.reflexion.texto });

    return res.status(200).json({
      fiestas: [{
        tiempo: cal.tiempo,
        semana: cal.semana,
        santo: fiestaRaw !== '' ? fiestaRaw : 'Feria',
        color: colorMisa,
        colorTiempo: cal.colorTiempo,
        colorCelebracion: colorSanto,
        esDiaSupremo: cal.esDiaSupremo,
        ciclo: cal.ciclo,
        anio: cal.anio,
        tomo: cal.tomo,
        salterio: cal.salterio
      }],
      readings,
      lang: 'es'
    });
  } catch (error) {
    console.error('Error en evangelizo.js:', error);
    return res.status(500).json({ error: error.message || 'Error interno en evangelizo' });
  }
}