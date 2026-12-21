export default async function handler(req, res) {
  const BASE_URL = 'https://www.apologeticaccar.com';
  const PROJECT_ID = 'accar-web';
  const PORTADA_REL = 'assets/img/portada-accar.jpg';
  const PORTADA_OFICIAL = `${BASE_URL}/${PORTADA_REL}`;

  const lang = String(req.query.lang || 'es').toLowerCase() === 'en' ? 'en' : 'es';
  const esEn = lang === 'en';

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

  const recortar = (texto = '', max = 185) =>
    texto.length > max ? `${texto.slice(0, max - 3).replace(/\s+\S*$/, '')}...` : texto;

  const fetchJsonConLimite = async (url, ms = 3200) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { signal: ctrl.signal });
      return r.ok ? await r.json() : null;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  // Cálculo instantáneo (0 ms) del Tiempo Litúrgico sin ensuciar la URL compartida
  const calcularSemanaLiturgicaOg = (fechaISO, en) => {
    try {
      const DAY = 86400000;
      const romanos = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
      const [y, m, d] = fechaISO.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

      const a = y % 19, b = Math.floor(y / 100), c = y % 100;
      const d4 = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
      const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d4 - g + 15) % 30;
      const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
      const mE = Math.floor((a + 11 * h + 22 * l) / 451);
      const eMonth = Math.floor((h + l - 7 * mE + 114) / 31);
      const eDay = ((h + l - 7 * mE + 114) % 31) + 1;
      const easter = new Date(Date.UTC(y, eMonth - 1, eDay, 12, 0, 0));

      const xmas = new Date(Date.UTC(y, 11, 25, 12, 0, 0));
      const xDow = xmas.getUTCDay();
      const advent1 = new Date(xmas.getTime() - ((xDow === 0 ? 7 : xDow) + 21) * DAY);

      const jan6 = new Date(Date.UTC(y, 0, 6, 12, 0, 0));
      const jDow = jan6.getUTCDay();
      const baptism = new Date(jan6.getTime() + (jDow === 0 ? 7 : 7 - jDow) * DAY);

      const ashWed = new Date(easter.getTime() - 46 * DAY);
      const lent1 = new Date(ashWed.getTime() + 4 * DAY);
      const palmSun = new Date(easter.getTime() - 7 * DAY);
      const pentecost = new Date(easter.getTime() + 49 * DAY);

      if (dt >= advent1 && dt < xmas) {
        const w = Math.min(4, Math.max(1, Math.floor(Math.round((dt - advent1) / DAY) / 7) + 1));
        return en ? `Week ${romanos[w]} of Advent` : `${romanos[w]} Semana de Adviento`;
      }
      if (dt >= xmas || dt <= baptism) {
        return en ? 'Christmas Time' : 'Tiempo de Navidad';
      }
      if (dt >= ashWed && dt < palmSun) {
        if (dt < lent1) return en ? 'Season of Lent' : 'Tiempo de Cuaresma';
        const w = Math.min(5, Math.max(1, Math.floor(Math.round((dt - lent1) / DAY) / 7) + 1));
        return en ? `Week ${romanos[w]} of Lent` : `${romanos[w]} Semana de Cuaresma`;
      }
      if (dt >= palmSun && dt < easter) {
        return en ? 'Holy Week' : 'Semana Santa';
      }
      if (dt >= easter && dt <= pentecost) {
        if (Math.round((pentecost - dt) / DAY) === 0) return en ? 'Pentecost Sunday' : 'Domingo de Pentecostés';
        const w = Math.min(7, Math.max(1, Math.floor(Math.round((dt - easter) / DAY) / 7) + 1));
        return en ? `Week ${romanos[w]} of Easter` : `${romanos[w]} Semana de Pascua`;
      }
      return en ? 'Ordinary Time' : 'Tiempo Ordinario';
    } catch (_) {
      return '';
    }
  };

  const obtenerFechaHoy = () => {
    const tz = req.headers?.['x-vercel-ip-timezone'] || 'America/Los_Angeles';
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    } catch (_) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
    }
  };

  const normalizarRutaRecurso = (rawSrc = '', vistaRelativa = '') => {
    const src = String(rawSrc || '').trim();
    if (!src || src.startsWith('data:')) return '';
    if (/^https?:\/\//i.test(src)) return src;

    let sinSubidas = src.replace(/^(\.\.\/|\.\/|\/)+/, '');
    try { sinSubidas = decodeURI(sinSubidas); } catch (_) {}

    if (/^(assets|media|bodega|IMG)\//i.test(sinSubidas)) return sinSubidas;

    const carpetaVista = vistaRelativa.includes('/')
      ? vistaRelativa.slice(0, vistaRelativa.lastIndexOf('/'))
      : '';
    return carpetaVista ? `${carpetaVista}/${sinSubidas}` : sinSubidas;
  };

  const elegirModoPorImagen = (src = '', vistaRelativa = '') => {
    const bajo = `${src} ${vistaRelativa}`.toLowerCase();
    if (/(icono|logo-accar|escudo_santa_sede)/.test(bajo)) return 'medallon';
    if (/(libro_|portada_canon|portada_antiguo|portada_nuevo)/.test(bajo)) return 'libro';
    if (/(santos\/|directorio_padres|papas|_s_|personaje)/.test(bajo)) return 'cuadrado';
    if (/\.(webp|jpg|jpeg)(\?|$)/.test(src.toLowerCase()) || /ytimg\.com/.test(bajo)) return 'cover';
    return 'cuadrado';
  };

  // Miniaturas optimizadas (< 80 KB) con respaldo automático para que WhatsApp jamás omita la imagen
  const construirOgImagen = (rutaRelativa, modo = 'cover', fallbackRel = PORTADA_REL) => {
    if (!rutaRelativa) return { url: PORTADA_OFICIAL, width: '1200', height: '630' };

    const limpia = normalizarRutaRecurso(rutaRelativa);
    if (!limpia || limpia === PORTADA_REL) {
      return { url: PORTADA_OFICIAL, width: '1200', height: '630' };
    }

    const originalUrl = /^https?:\/\//i.test(limpia) ? limpia : `${BASE_URL}/${encodeURI(limpia)}`;
    const fallbackUrl = `${BASE_URL}/${encodeURI(normalizarRutaRecurso(fallbackRel) || PORTADA_REL)}`;
    const baseWsrv = `https://wsrv.nl/?url=${encodeURIComponent(originalUrl)}&default=${encodeURIComponent(fallbackUrl)}`;

    if (modo === 'libro') {
      return { url: `${baseWsrv}&w=600&h=600&fit=contain&bg=061024&output=jpg&q=80`, width: '600', height: '600' };
    }
    if (modo === 'cuadrado' || modo === 'medallon') {
      return { url: `${baseWsrv}&w=600&h=600&fit=cover&a=top&bg=061024&output=jpg&q=80`, width: '600', height: '600' };
    }
    return { url: `${baseWsrv}&w=900&h=472&fit=cover&bg=061024&output=jpg&q=80`, width: '900', height: '472' };
  };

  const inspeccionarVistaHTML = async (vistaRelativa) => {
    try {
      const limpia = vistaRelativa.replace(/^\/+/, '');
      const r = await fetch(`${BASE_URL}/${encodeURI(limpia)}`);
      if (!r.ok) return { titulo: '', descripcion: '', imagen: '', modo: '' };

      const html = await r.text();
      if (!html || html.includes('id="spa-content"')) return { titulo: '', descripcion: '', imagen: '', modo: '' };

      const sinScript = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
      const attrLang = esEn ? 'data-en' : 'data-es';

      let titulo = '';
      const hAttrMatch = sinScript.match(new RegExp(`<h[12][^>]*\\s${attrLang}=["']([^"']+)["']`, 'i'));
      if (hAttrMatch?.[1]) {
        titulo = limpiarTexto(hAttrMatch[1]);
      } else {
        const hMatch = sinScript.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i);
        if (hMatch?.[1]) {
          const t = limpiarTexto(hMatch[1]);
          if (t.length > 2 && !/cargando|abriendo|loading/i.test(t)) titulo = t;
        }
      }

      let descripcion = '';
      if (esEn) {
        const pEn = sinScript.match(/<p[^>]*\s(?:data-en|data-html-en)=["']([^"']{28,})["']/i);
        if (pEn?.[1]) descripcion = limpiarTexto(pEn[1]);
      }
      if (!descripcion) {
        for (const m of sinScript.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
          const p = limpiarTexto(m[1]);
          if (p.length >= 28 && !/cargando|conectando|abriendo|loading/i.test(p)) {
            descripcion = p;
            break;
          }
        }
      }

      let imagenHallada = '';
      for (const m of sinScript.matchAll(/<img[^>]*\ssrc=["']([^"']+)["'][^>]*>/gi)) {
        const s = (m[1] || '').trim();
        if (!s || /logo-accar|escudo_santa_sede|watermark|placeholder|placehold\.co/i.test(s)) continue;
        imagenHallada = normalizarRutaRecurso(s, limpia);
        if (imagenHallada) break;
      }

      if (!imagenHallada) {
        const yt = html.match(/(?:youtube\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
        if (yt?.[1]) imagenHallada = `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`;
      }

      return { titulo, descripcion, imagen: imagenHallada, modo: imagenHallada ? elegirModoPorImagen(imagenHallada, limpia) : '' };
    } catch (_) {
      return { titulo: '', descripcion: '', imagen: '', modo: '' };
    }
  };

  const SECCIONES = {
    'inicio': {
      titulo: 'ACCAR - Apologética Católica Cristiana Apostólica Romana',
      tituloEn: 'ACCAR - Christian Catholic Roman Apostolic Apologetics',
      descripcion: 'Defensa y formación en la fe católica en fidelidad a la Sagrada Escritura, la Tradición y el Magisterio.',
      descripcionEn: 'Defense and formation in the Catholic faith in fidelity to Sacred Scripture, Sacred Tradition, and the Magisterium.',
      imagen: PORTADA_REL, modo: 'cover'
    },
    'apologetica': {
      titulo: 'Apologética Católica | ACCAR', tituloEn: 'Catholic Apologetics | ACCAR',
      descripcion: 'Defensa razonada y fiel de la fe católica desde la Sagrada Escritura, la Tradición y el Magisterio.',
      descripcionEn: 'Reasoned and faithful defense of the Catholic faith grounded in Scripture, Tradition, and the Magisterium.',
      imagen: 'assets/img/bg_apologetica.webp', modo: 'cover'
    },
    'preguntas-frecuentes': {
      titulo: 'Preguntas Frecuentes | ACCAR', tituloEn: 'Frequently Asked Questions | ACCAR',
      descripcion: 'Respuestas claras y fundamentadas a las objeciones más comunes contra la fe católica.',
      descripcionEn: 'Clear and well-founded answers to the most common objections against the Catholic faith.',
      imagen: 'assets/img/bg_apologetica.webp', modo: 'cover'
    },
    'formacion': {
      titulo: 'Formación Católica | ACCAR', tituloEn: 'Catholic Formation | ACCAR',
      descripcion: 'Doctrina, Sagrada Escritura, Sacramentos, Biblioteca, Apologética Litúrgica y Santoral.',
      descripcionEn: 'Doctrine, Sacred Scripture, Sacraments, Catholic Library, Liturgical Apologetics, and Saints Calendar.',
      imagen: PORTADA_REL, modo: 'cover'
    },
    'doctrina': {
      titulo: 'Doctrina Católica | ACCAR', tituloEn: 'Catholic Doctrine | ACCAR',
      descripcion: 'Exposición clara y rigurosa del depósito de la fe custodiado por la Santa Madre Iglesia.',
      descripcionEn: 'Clear and rigorous exposition of the Deposit of Faith guarded by Holy Mother Church.',
      imagen: 'assets/img/icono_doctrina.png', modo: 'medallon'
    },
    'sagrada-escritura': {
      titulo: 'Sagrada Escritura | ACCAR', tituloEn: 'Sacred Scripture | ACCAR',
      descripcion: 'Estudio bíblico católico, Canon Bíblico de 73 libros, exégesis y directorio de personajes de la Salvación.',
      descripcionEn: 'Catholic biblical study, the 73-book Biblical Canon, exegesis, and Salvation History figures.',
      imagen: 'assets/img/icono_escrituras.png', modo: 'medallon'
    },
    'canon-biblico': {
      titulo: 'Canon Bíblico Católico | ACCAR', tituloEn: 'Catholic Biblical Canon | ACCAR',
      descripcion: 'Explora los 73 libros de la Sagrada Escritura con ficha técnica, exégesis católica, sentido tipológico y test.',
      descripcionEn: 'Explore all 73 books of Sacred Scripture with technical profiles, Catholic exegesis, typology, and quizzes.',
      imagen: 'assets/img/icono-canon.png', modo: 'medallon'
    },
    'directorio-personajes': {
      titulo: 'Directorio de Personajes Bíblicos | ACCAR', tituloEn: 'Biblical Figures Directory | ACCAR',
      descripcion: 'Conoce a los patriarcas, profetas, apóstoles y figuras clave de la Historia de la Salvación.',
      descripcionEn: 'Discover the patriarchs, prophets, apostles, and key figures of Salvation History.',
      imagen: 'assets/img/icono-personajes.png', modo: 'medallon'
    },
    'sacramentos': {
      titulo: 'Los Siete Sacramentos | ACCAR', tituloEn: 'The Seven Sacraments | ACCAR',
      descripcion: 'Signos eficaces de la gracia instituidos por Nuestro Señor Jesucristo y confiados a su Iglesia.',
      descripcionEn: 'Efficacious signs of grace instituted by Our Lord Jesus Christ and entrusted to His Church.',
      imagen: 'assets/img/icono_sacramentos.png', modo: 'medallon'
    },
    'biblioteca': {
      titulo: 'Biblioteca Católica | ACCAR', tituloEn: 'Catholic Library | ACCAR',
      descripcion: 'Documentos del Magisterio, textos clásicos y recursos doctrinales para el estudio de la fe.',
      descripcionEn: 'Magisterial documents, classic texts, and doctrinal resources for studying the Catholic faith.',
      imagen: 'assets/img/icono_biblioteca.png', modo: 'medallon'
    },
    'apologetica-liturgica': {
      titulo: 'Apologética Litúrgica | ACCAR', tituloEn: 'Liturgical Apologetics | ACCAR',
      descripcion: 'Custodia litúrgica, norma, sentido sagrado y corrección fiel al rito y al Magisterio de la Iglesia.',
      descripcionEn: 'Liturgical reverence, sacred norms, and faithful adherence to the Roman Rite and the Magisterium.',
      imagen: 'assets/img/icono_apologetica_liturgica.png', modo: 'medallon'
    },
    'santoral': {
      titulo: 'Santoral Católico | ACCAR', tituloEn: 'Catholic Saints Calendar | ACCAR',
      descripcion: 'Martirologio diario, biografías espirituales, lecciones apologéticas y oraciones de los santos.',
      descripcionEn: 'Daily Roman Martyrology, spiritual biographies, apologetics lessons, and prayers of the saints.',
      imagen: 'assets/img/icono_santoral.png', modo: 'medallon'
    },
    'lecturas': {
      titulo: 'Evangelio y Lecturas del Día | ACCAR', tituloEn: 'Daily Gospel & Mass Readings | ACCAR',
      descripcion: 'Lee el Evangelio, las lecturas y el Salmo responsorial de la Santa Misa de hoy en ACCAR.',
      descripcionEn: 'Read today’s Gospel, Mass readings, and Responsorial Psalm on ACCAR.',
      imagen: PORTADA_REL, modo: 'cover'
    },
    'breviario': {
      titulo: 'Liturgia de las Horas | ACCAR', tituloEn: 'Liturgy of the Hours | ACCAR',
      descripcion: 'Únete a la oración oficial de la Iglesia: Oficio de Lectura, Laudes, Hora Intermedia, Vísperas y Completas.',
      descripcionEn: 'Join the official prayer of the Church: Office of Readings, Lauds, Daytime Prayer, Vespers, and Compline.',
      imagen: 'assets/img/og_liturgia_horas_es.webp',
      imagenEn: 'assets/img/og_liturgia_horas_en.webp',
      fallback: 'assets/img/og_liturgia_horas_es.webp',
      modo: 'cover'
    },
    'calendario-liturgico': {
      titulo: 'Calendario Litúrgico Perpetuo | ACCAR', tituloEn: 'Perpetual Liturgical Calendar | ACCAR',
      descripcion: 'Explora los tiempos litúrgicos, solemnidades, colores y ciclos del Rito Romano.',
      descripcionEn: 'Explore the liturgical seasons, solemnities, colors, and cycles of the Roman Rite.',
      imagen: 'assets/img/icono_calendario_oro.png', modo: 'medallon'
    },
    'historia': {
      titulo: 'Historia de la Iglesia | ACCAR', tituloEn: 'Church History | ACCAR',
      descripcion: 'Recorrido histórico por los Papas, Concilios Ecuménicos y Padres de la Iglesia.',
      descripcionEn: 'Historical journey through the Popes, Ecumenical Councils, and Fathers of the Church.',
      imagen: 'assets/img/icono-historia.png', modo: 'medallon'
    },
    'papas': {
      titulo: 'Directorio Pontificio | ACCAR', tituloEn: 'Papal Directory | ACCAR',
      descripcion: 'Sucesión apostólica ininterrumpida desde San Pedro hasta nuestros días.',
      descripcionEn: 'Unbroken Apostolic Succession from Saint Peter to the present day.',
      imagen: 'assets/img/01_s_pietro.png', modo: 'medallon'
    },
    'concilios': {
      titulo: 'Concilios Ecuménicos | ACCAR', tituloEn: 'Ecumenical Councils | ACCAR',
      descripcion: 'Los grandes concilios donde el Magisterio definió y custodió los dogmas de la fe católica.',
      descripcionEn: 'The great councils where the Magisterium defined and guarded the dogmas of the Catholic faith.',
      imagen: 'assets/img/fondo_concilios.webp', modo: 'cover'
    },
    'padres-iglesia': {
      titulo: 'Padres de la Iglesia | ACCAR', tituloEn: 'Fathers of the Church | ACCAR',
      descripcion: 'Testigos privilegiados de la Tradición Apostólica y pilares de la teología católica.',
      descripcionEn: 'Privileged witnesses of Apostolic Tradition and pillars of Catholic theology.',
      imagen: 'assets/img/bg_padres_iglesia_acccar.png', modo: 'cover'
    },
    'adoracion': {
      titulo: 'Adoración al Santísimo Sacramento | ACCAR', tituloEn: 'Eucharistic Adoration | ACCAR',
      descripcion: 'Permanece en presencia de Nuestro Señor Jesucristo y une tu oración a la adoración perpetua de la Iglesia.',
      descripcionEn: 'Remain in the presence of Our Lord Jesus Christ and unite your prayer to the perpetual adoration of the Church.',
      imagen: 'https://i.ytimg.com/vi/Orc7lHFSqNY/hqdefault.jpg', modo: 'cover'
    },
    'peliculas': {
      titulo: 'Películas Católicas | ACCAR', tituloEn: 'Catholic Films | ACCAR',
      descripcion: 'Selección multimedia de cine católico, vidas de santos y formación audiovisual.',
      descripcionEn: 'Curated Catholic cinema, lives of the saints, and audiovisual formation.',
      imagen: PORTADA_REL, modo: 'cover'
    },
    'actualidad': {
      titulo: 'Actualidad de la Iglesia | ACCAR', tituloEn: 'Church News | ACCAR',
      descripcion: 'Noticias eclesiales, actividad del Santo Padre y cobertura oficial de la Santa Sede.',
      descripcionEn: 'Ecclesial news, activity of the Holy Father, and official Holy See coverage.',
      imagen: 'assets/img/footer_bg_iglesia.webp', modo: 'cover'
    },
    'contacto': {
      titulo: 'Contacto | ACCAR', tituloEn: 'Contact | ACCAR',
      descripcion: 'Comunícate con el equipo de Apologética Católica Cristiana Apostólica Romana.',
      descripcionEn: 'Get in touch with the Christian Catholic Roman Apostolic Apologetics team.',
      imagen: PORTADA_REL, modo: 'cover'
    },
    'construccion': {
      titulo: 'Sección en Preparación | ACCAR', tituloEn: 'Section in Preparation | ACCAR',
      descripcion: 'Defensa y formación en la fe católica en fidelidad a la Escritura, la Tradición y el Magisterio.',
      descripcionEn: 'Defense and formation in the Catholic faith in fidelity to Scripture, Tradition, and the Magisterium.',
      imagen: PORTADA_REL, modo: 'cover'
    }
  };

  const HORAS_NOMBRES = {
    ufficio:  { es: 'Oficio de Lectura', en: 'Office of Readings' },
    laudi:    { es: 'Laudes', en: 'Lauds · Morning Prayer' },
    tercia:   { es: 'Hora Intermedia · Tercia', en: 'Daytime Prayer · Terce' },
    sexta:    { es: 'Hora Intermedia · Sexta', en: 'Daytime Prayer · Sext' },
    nona:     { es: 'Hora Intermedia · Nona', en: 'Daytime Prayer · None' },
    vespri:   { es: 'Vísperas', en: 'Vespers · Evening Prayer' },
    compieta: { es: 'Completas', en: 'Compline · Night Prayer' }
  };

  const LECTURAS_NOMBRES = {
    evangelio: { es: 'Evangelio del Día', en: 'Daily Gospel' },
    primera:   { es: 'Primera Lectura', en: 'First Reading' },
    salmo:     { es: 'Salmo Responsorial', en: 'Responsorial Psalm' },
    segunda:   { es: 'Segunda Lectura', en: 'Second Reading' },
    reflexion: { es: 'Reflexión del Día', en: 'Daily Reflection' }
  };

  const anexarQuery = (base, pares) => {
    const qs = new URLSearchParams();
    Object.entries(pares).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const str = qs.toString();
    return str ? `${base}${base.includes('?') ? '&' : '?'}${str}` : base;
  };

  const tipo = String(req.query.tipo || 'seccion').toLowerCase();
  const paramCrudo = req.query.id || req.query.ver || req.query.libro || req.query.personaje || req.query.santo || req.query.vista || '';
  const rawId = Array.isArray(paramCrudo) ? paramCrudo.join('/') : String(paramCrudo);

  let title = esEn ? 'ACCAR - Catholic Apologetics' : 'ACCAR - Apologética Católica';
  let description = esEn
    ? 'Catholic Apologetics, Daily Saints, Gospel, and Liturgy of the Hours.'
    : 'Defensa de la fe católica, Santoral diario, Evangelio y Liturgia de las Horas.';
  let imgInfo = { url: PORTADA_OFICIAL, width: '1200', height: '630' };
  let shareUrl = `${BASE_URL}/`;
  let redirectUrl = `${BASE_URL}/`;

  try {
    if (tipo === 'libro') {
      const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
      if (id) {
        shareUrl = anexarQuery(`${BASE_URL}/libro/${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });
        redirectUrl = anexarQuery(`${BASE_URL}/?libro=${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });
        imgInfo = construirOgImagen(`assets/img/libro_${id}.png`, 'libro');

        if (esEn) {
          const tr = await fetchJsonConLimite(`${BASE_URL}/api/santo?tipo=libro&id=${encodeURIComponent(id)}&format=json&lang=en`);
          if (tr && !tr.error) {
            if (tr.titulo) title = `${tr.titulo} | Biblical Canon - ACCAR`;
            const dEn = limpiarTexto(tr.subtitulo_corto || tr.contexto_proposito || '');
            if (dEn) description = recortar(dEn);
          }
        } else {
          const docRes = await fetchJsonConLimite(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/canon_biblico/libros/registros/${encodeURIComponent(id)}`);
          const f = docRes?.fields || {};
          if (f.titulo?.stringValue) title = `${f.titulo.stringValue} | Canon Bíblico - ACCAR`;
          const dEs = limpiarTexto(f.subtitulo_corto?.stringValue || f.contexto_proposito?.stringValue || '');
          if (dEs) description = recortar(dEs);
        }
      }
    } else if (tipo === 'personaje') {
      const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
      if (id) {
        shareUrl = anexarQuery(`${BASE_URL}/personaje/${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });
        redirectUrl = anexarQuery(`${BASE_URL}/?personaje=${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });
        imgInfo = construirOgImagen(`assets/img/${id}.png`, 'cuadrado');

        if (esEn) {
          const tr = await fetchJsonConLimite(`${BASE_URL}/api/santo?tipo=personaje&id=${encodeURIComponent(id)}&format=json&lang=en`);
          if (tr && !tr.error) {
            const nomEn = tr.titulo || tr.nombre || '';
            if (nomEn) title = `${nomEn} | Biblical Directory - ACCAR`;
            const dEn = limpiarTexto(tr.subtitulo || tr.relato_biblico || '');
            if (dEn) description = recortar(dEn);
          }
        } else {
          const docRes = await fetchJsonConLimite(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/directorio_biblico/personajes/registros/${encodeURIComponent(id)}`);
          const f = docRes?.fields || {};
          const nomEs = f.titulo?.stringValue || f.nombre?.stringValue || '';
          if (nomEs) title = `${nomEs} | Directorio Bíblico - ACCAR`;
          const dEs = limpiarTexto(f.subtitulo?.stringValue || f.relato_biblico?.stringValue || '');
          if (dEs) description = recortar(dEs);
        }
      }
    } else if (tipo === 'pelicula') {
      const slug = rawId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
      if (slug) {
        shareUrl = anexarQuery(`${BASE_URL}/pelicula/${encodeURIComponent(slug)}`, { lang: esEn ? 'en' : '' });
        redirectUrl = anexarQuery(`${BASE_URL}/?pelicula=${encodeURIComponent(slug)}`, { lang: esEn ? 'en' : '' });

        try {
          const rDb = await fetch(`${BASE_URL}/assets/data/db-peliculas.js`);
          if (rDb.ok) {
            const jsCode = await rDb.text();
            const sandbox = {};
            new Function('window', jsCode)(sandbox);
            const dbPelis = sandbox.dbMultimedia || {};
            const catsEs = sandbox.titulosCategorias || {};
            const catsEn = sandbox.titulosCategoriasEn || {};

            const obtenerSlugPeli = (it, cId, idx) => {
              const base = String(it?.imagen || '').replace(/\.[a-z0-9]+$/i, '').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
              return base || `${cId}_${idx}`;
            };

            let hallada = null;
            let catHallada = '';
            for (const cId of Object.keys(dbPelis)) {
              const arr = dbPelis[cId] || [];
              for (let i = 0; i < arr.length; i++) {
                if (obtenerSlugPeli(arr[i], cId, i) === slug) {
                  hallada = arr[i];
                  catHallada = cId;
                  break;
                }
              }
              if (hallada) break;
            }

            if (hallada) {
              const titPeli = esEn ? (hallada.titulo_en || hallada.titulo || '') : (hallada.titulo || '');
              const sinPeli = limpiarTexto(esEn ? (hallada.sinopsis_en || hallada.sinopsis || '') : (hallada.sinopsis || ''));
              const nomCat = esEn ? (catsEn[catHallada] || 'Catholic Cinema') : (catsEs[catHallada] || 'Cine Católico');

              if (titPeli) title = `${titPeli} | ACCAR`;
              if (sinPeli) {
                description = recortar(`✠ ${nomCat} · ${sinPeli}`, 190);
              }
              if (hallada.imagen) {
                imgInfo = construirOgImagen(`assets/img/${hallada.imagen}`, 'libro');
              }
            }
          }
        } catch (ePeli) {
          console.warn('Aviso leyendo db-peliculas en compartir.js:', ePeli.message);
        }
      }
    } else if (tipo === 'santo') {
      const id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
      if (id) {
        shareUrl = anexarQuery(`${BASE_URL}/santo/${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });
        redirectUrl = anexarQuery(`${BASE_URL}/?santo=${encodeURIComponent(id)}`, { lang: esEn ? 'en' : '' });

        const [docRes, trEn] = await Promise.all([
          fetchJsonConLimite(`https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/santos/${encodeURIComponent(id)}`),
          esEn ? fetchJsonConLimite(`${BASE_URL}/api/santo?id=${encodeURIComponent(id)}&format=json&lang=en`) : Promise.resolve(null)
        ]);

        const f = docRes?.fields || {};
        const nombre = esEn
          ? (trEn?.nombre_completo_en || f.nombre_completo_en?.stringValue || f.nombre_en?.stringValue || f.nombre_completo?.stringValue || '')
          : (f.nombre_completo?.stringValue || '');
        const patronazgo = esEn
          ? (trEn?.patronazgo_en || f.patronazgo_en?.stringValue || f.patronazgo?.stringValue || '')
          : (f.patronazgo?.stringValue || '');
        const bio = esEn
          ? (trEn?.biografia_en || f.biografia_en?.stringValue || f.biografia?.stringValue || '')
          : (f.biografia?.stringValue || '');
        const fechaTxt = esEn
          ? (f.fecha_texto_en?.stringValue || f.fecha_texto?.stringValue || '')
          : (f.fecha_texto?.stringValue || '');
        const imagen = f.imagen?.stringValue || '';

        if (nombre) title = `${nombre} | ACCAR`;
        const cuerpo = limpiarTexto(patronazgo || bio);
        const descCompleta = fechaTxt ? `✠ ${fechaTxt} · ${cuerpo}` : cuerpo;
        if (descCompleta) description = recortar(descCompleta, 190);
        if (imagen) imgInfo = construirOgImagen(normalizarRutaRecurso(imagen), 'cuadrado');
      }
    } else if (tipo === 'vista') {
      let rutaExtraida = rawId.replace(/,/g, '/').replace(/^\/+/, '');
      if (!rutaExtraida && req.url) {
        const mUrl = req.url.match(/\/vista\/([^?]+)/);
        if (mUrl?.[1]) rutaExtraida = decodeURIComponent(mUrl[1]);
      }
      rutaExtraida = rutaExtraida.replace(/^vista\//, '');
      if (rutaExtraida && !rutaExtraida.startsWith('views/')) rutaExtraida = `views/${rutaExtraida}`;
      if (rutaExtraida && !rutaExtraida.endsWith('.html')) rutaExtraida = `${rutaExtraida}.html`;

      if (/^views\/[a-zA-Z0-9/_-]+\.html$/.test(rutaExtraida)) {
        const nombreArchivo = rutaExtraida.split('/').pop().replace('.html', '');
        const tituloAuto = nombreArchivo.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        const infoVista = await inspeccionarVistaHTML(rutaExtraida);

        title = `${infoVista.titulo || tituloAuto} | ACCAR`;
        if (infoVista.descripcion) description = recortar(infoVista.descripcion);
        if (infoVista.imagen) imgInfo = construirOgImagen(infoVista.imagen, infoVista.modo || 'cuadrado');
        shareUrl = anexarQuery(`${BASE_URL}/vista/${rutaExtraida}`, { lang: esEn ? 'en' : '' });
        redirectUrl = anexarQuery(`${BASE_URL}/?vista=${encodeURIComponent(rutaExtraida)}`, { lang: esEn ? 'en' : '' });
      }
    } else {
      const slug = rawId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'inicio';
      const sec = SECCIONES[slug];
      if (sec) {
        title = esEn ? (sec.tituloEn || sec.titulo) : sec.titulo;
        description = esEn ? (sec.descripcionEn || sec.descripcion) : sec.descripcion;
        const rutaImg = (esEn && sec.imagenEn) ? sec.imagenEn : sec.imagen;
        imgInfo = construirOgImagen(rutaImg, sec.modo || 'cover', sec.fallback || PORTADA_REL);

        const horaParam = String(req.query.hora || '').replace(/[^a-z]/gi, '').toLowerCase();
        const lecParam = String(req.query.lec || '').replace(/[^a-z]/gi, '').toLowerCase();
        const fechaParam = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.fecha || '')) ? String(req.query.fecha) : '';
        const fechaEfectiva = fechaParam || obtenerFechaHoy();
        const semanaAuto = calcularSemanaLiturgicaOg(fechaEfectiva, esEn);

        if (slug === 'breviario') {
          const infoH = HORAS_NOMBRES[horaParam];
          if (infoH) {
            title = esEn ? `${infoH.en} · Liturgy of the Hours | ACCAR` : `${infoH.es} · Liturgia de las Horas | ACCAR`;
          }
          if (semanaAuto) description = recortar(`✠ ${semanaAuto} · ${description}`, 190);
        } else if (slug === 'lecturas') {
          const infoL = LECTURAS_NOMBRES[lecParam];
          if (infoL) {
            title = esEn ? `${infoL.en} · Mass Readings | ACCAR` : `${infoL.es} · Santa Misa | ACCAR`;
          }
          if (semanaAuto) description = recortar(`✠ ${semanaAuto} · ${description}`, 190);
        }

        const catParam = slug === 'peliculas' ? String(req.query.cat || '').replace(/[^a-z]/gi, '').toLowerCase() : '';
        const CATS_MM_OG = {
          dios:         { es: 'Nuestro Señor Jesucristo', en: 'Our Lord Jesus Christ', img: 'assets/img/cat_madre_dios_eucaristia.jpg' },
          maria:        { es: 'Santa María Madre de Dios', en: 'Holy Mary, Mother of God', img: 'assets/img/cat_madre_santa_maria.jpg' },
          santos:       { es: 'Vida de los Santos', en: 'Lives of the Saints', img: 'assets/img/cat_madre_vida_santos.jpg' },
          iglesia:      { es: 'Iglesia, Fe y Vocación', en: 'Church, Faith & Vocation', img: 'assets/img/cat_madre_iglesia_fe.jpg' },
          biblia:       { es: 'Personajes de la Biblia', en: 'Biblical Figures', img: 'assets/img/cat_madre_personajes_biblia.jpg' },
          documentales: { es: 'Series y Documentales', en: 'Series & Documentaries', img: 'assets/img/cat_madre_series_documentales.jpg' },
          papas:        { es: 'Sucesores de Pedro (Papas)', en: 'Successors of Peter (Popes)', img: 'assets/img/cat_madre_sucesores_pedro.jpg' },
          catequesis:   { es: 'Catequesis Respuestas', en: 'Catechesis & Answers', img: 'assets/img/cat_madre_catequesis_respuestas.jpg' },
          apologetica:  { es: 'Apologética Católica', en: 'Catholic Apologetics', img: 'assets/img/cat_madre_apologetica_catolica.jpg' }
        };
        if (slug === 'peliculas' && CATS_MM_OG[catParam]) {
          const infoC = CATS_MM_OG[catParam];
          title = esEn ? `${infoC.en} · Multimedia Catalog | ACCAR` : `${infoC.es} · Catálogo Multimedia | ACCAR`;
          imgInfo = construirOgImagen(infoC.img, 'libro');
        }

        const cleanParams = {
          hora: slug === 'breviario' ? horaParam : '',
          lec: slug === 'lecturas' ? lecParam : '',
          fecha: (slug === 'breviario' || slug === 'lecturas') ? fechaParam : '',
          cat: (slug === 'peliculas' && CATS_MM_OG[catParam]) ? catParam : '',
          lang: esEn ? 'en' : ''
        };

        shareUrl = anexarQuery(`${BASE_URL}/ver/${encodeURIComponent(slug)}`, cleanParams);
        redirectUrl = slug === 'inicio'
          ? anexarQuery(`${BASE_URL}/`, { lang: esEn ? 'en' : '' })
          : anexarQuery(`${BASE_URL}/?ver=${encodeURIComponent(slug)}`, cleanParams);
      }
    }
  } catch (error) {
    console.error('Error en api/compartir.js:', error.message);
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');

  res.status(200).send(`<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(shareUrl)}">

  <meta property="og:locale" content="${esEn ? 'en_US' : 'es_ES'}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${esEn ? 'ACCAR - Catholic Apologetics' : 'ACCAR - Apologética Católica'}">
  <meta property="og:url" content="${escapeHtml(shareUrl)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(imgInfo.url)}">
  <meta property="og:image:secure_url" content="${escapeHtml(imgInfo.url)}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="${escapeHtml(imgInfo.width)}">
  <meta property="og:image:height" content="${escapeHtml(imgInfo.height)}">
  <meta property="og:image:alt" content="${escapeHtml(title)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(imgInfo.url)}">
</head>
<body style="margin:0;background:#09172d;color:#f8efd3;font-family:Georgia,serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;">
  <div>
    <p style="color:#d4af37;font-size:18px;margin-bottom:12px;">${esEn ? 'Opening ACCAR...' : 'Cargando contenido de ACCAR...'}</p>
    <p><a href="${escapeHtml(redirectUrl)}" style="color:#f8efd3;">${esEn ? 'Click here if you are not redirected automatically' : 'Haz clic aquí si no eres redirigido automáticamente'}</a></p>
  </div>
  <script>
    (function(){
      var destino = ${JSON.stringify(redirectUrl)};
      if (document.visibilityState === 'hidden') {
        document.addEventListener('visibilitychange', function() {
          if (document.visibilityState === 'visible') window.location.replace(destino);
        });
        setTimeout(function() { window.location.replace(destino); }, 2800);
      } else {
        window.location.replace(destino);
      }
    })();
  </script>
</body>
</html>`);
}