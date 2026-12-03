import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc, deleteDoc, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const SPA_CONTAINER = document.getElementById('spa-content');

// ==========================================
// 1. INICIALIZACIÓN DE FIREBASE (MODULAR)
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyDSCSWYM5dgkIfVK-uBe1oWkeU7se4fvFg",
    authDomain: "accar-web.firebaseapp.com",
    projectId: "accar-web",
    storageBucket: "accar-web.firebasestorage.app",
    messagingSenderId: "249370548582",
    appId: "1:249370548582:web:6b35298df41771113910a7"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
const db = getFirestore(app);

// ==========================================
// 2. UTILIDADES DE INYECCIÓN DE SCRIPTS Y MOTOR BILINGÜE (ES | EN)
// ==========================================
const ACCAR_LANG_KEY = 'accar_lang';

function ensureAccarLangStyles() {
  if (document.getElementById('accar-i18n-core-style')) return;
  const st = document.createElement('style');
  st.id = 'accar-i18n-core-style';
  st.textContent = `
    html[data-lang="en"] [data-only-lang="es"],
    html[data-lang="es"] [data-only-lang="en"],
    html:not([data-lang]) [data-only-lang="en"] {
      display: none !important;
    }
  `;
  document.head.appendChild(st);
}

window.getAccarLang = function() {
  try {
    return localStorage.getItem(ACCAR_LANG_KEY) === 'en' ? 'en' : 'es';
  } catch (_) {
    return 'es';
  }
};

window.applyAccarTranslations = function(rootNode = document) {
  ensureAccarLangStyles();
  const lang = window.getAccarLang();
  document.documentElement.lang = lang;
  document.documentElement.setAttribute('data-lang', lang);
  if (document.body) document.body.setAttribute('data-lang', lang);

  const scope = rootNode || document;

  scope.querySelectorAll('[data-es][data-en]').forEach(el => {
    const val = el.getAttribute(lang === 'en' ? 'data-en' : 'data-es');
    if (val !== null) el.textContent = val;
  });

  scope.querySelectorAll('[data-html-es][data-html-en]').forEach(el => {
    const val = el.getAttribute(lang === 'en' ? 'data-html-en' : 'data-html-es');
    if (val !== null) el.innerHTML = val;
  });

  scope.querySelectorAll('[data-placeholder-es][data-placeholder-en]').forEach(el => {
    const val = el.getAttribute(lang === 'en' ? 'data-placeholder-en' : 'data-placeholder-es');
    if (val !== null) el.setAttribute('placeholder', val);
  });

  scope.querySelectorAll('[data-aria-es][data-aria-en]').forEach(el => {
    const val = el.getAttribute(lang === 'en' ? 'data-aria-en' : 'data-aria-es');
    if (val !== null) el.setAttribute('aria-label', val);
  });

  scope.querySelectorAll('[data-title-es][data-title-en]').forEach(el => {
    const val = el.getAttribute(lang === 'en' ? 'data-title-en' : 'data-title-es');
    if (val !== null) el.setAttribute('title', val);
  });

  document.querySelectorAll('[data-set-lang]').forEach(btn => {
    const isAct = btn.getAttribute('data-set-lang') === lang;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
  });
};

window.setAccarLang = function(nuevoLang) {
  const lang = nuevoLang === 'en' ? 'en' : 'es';
  try {
    localStorage.setItem(ACCAR_LANG_KEY, lang);
  } catch (_) {}
  window.applyAccarTranslations(document);
  if (typeof actualizarTituloDocumentoIdioma === 'function') {
    actualizarTituloDocumentoIdioma();
  }
  if (typeof actualizarTextoBotonCompartir === 'function') {
    actualizarTextoBotonCompartir();
  }
  window.dispatchEvent(new CustomEvent('accar:langchange', { detail: { lang } }));
};

function runScripts(container) {
  const scripts = container.querySelectorAll("script");
  scripts.forEach(oldScript => {
    const newScript = document.createElement("script");
    Array.from(oldScript.attributes).forEach(attr => {
      newScript.setAttribute(attr.name, attr.value);
    });
    if (!oldScript.src) newScript.textContent = oldScript.textContent;
    document.body.appendChild(newScript);
    oldScript.remove();
  });
}

async function loadComponent(id, url) {
  const res = await fetch(url, { cache: "no-cache" });
  const html = await res.text();
  const el = document.getElementById(id);
  el.innerHTML = html;
  runScripts(el);
  window.applyAccarTranslations(el);
}

// ==========================================
// 3. CONTROLADOR UNIVERSAL DE INTERFAZ
// ==========================================
window.toggleMaster = function(idBloque) {
    const bloque = document.getElementById(idBloque);
    if(!bloque) return;
    const icono = bloque.querySelector('.master-icon');
    if (bloque.classList.contains('active')) {
        bloque.classList.remove('active');
        icono.innerText = "+";
    } else {
        bloque.classList.add('active');
        icono.innerText = "-";
    }
};

window.toggleSub = function(idBloque) {
    const bloque = document.getElementById(idBloque);
    if(!bloque) return;
    const icono = bloque.querySelector('.sub-icon');
    if (bloque.classList.contains('active')) {
        bloque.classList.remove('active');
        icono.innerText = "+";
    } else {
        bloque.classList.add('active');
        icono.innerText = "-";
    }
};

window.toggleAccordion = function(idBloque) {
    const bloque = document.getElementById(idBloque);
    if(!bloque) return;
    const icono = bloque.querySelector('.icon-toggle');
    if (bloque.classList.contains('active')) {
        bloque.classList.remove('active');
        icono.innerText = "+";
        icono.style.transform = "rotate(0deg)";
    } else {
        bloque.classList.add('active');
        icono.innerText = "-";
        icono.style.transform = "rotate(180deg)";
    }
};

window.showTestament = function(testament) {
    const introCanon = document.getElementById('intro-canon');
    const introDir = document.getElementById('intro-directory');
    if(introCanon) introCanon.style.display = 'none';
    if(introDir) introDir.style.display = 'none';
    
    const otContainer = document.getElementById('ot-container');
    const ntContainer = document.getElementById('nt-container');
    
    if(otContainer) otContainer.style.display = testament === 'ot' ? 'flex' : 'none';
    if(ntContainer) ntContainer.style.display = testament === 'nt' ? 'flex' : 'none';
    
    localStorage.setItem('testamentoActivo', testament);
};

window.volverInicio = function() {
    const introCanon = document.getElementById('intro-canon');
    const introDir = document.getElementById('intro-directory');
    if(introCanon) introCanon.style.display = 'block';
    if(introDir) introDir.style.display = 'block';
    
    const otContainer = document.getElementById('ot-container');
    const ntContainer = document.getElementById('nt-container');
    if(otContainer) otContainer.style.display = 'none';
    if(ntContainer) ntContainer.style.display = 'none';
    
    localStorage.removeItem('testamentoActivo');
};

// ==========================================
// 4. SISTEMA UNIVERSAL DEL TEST INTERACTIVO
// ==========================================
let quizData = [];
let quizIndex = 0;
let quizScore = 0;

window.abrirModal = function() {
    if(quizData.length === 0) { alert("Test no disponible."); return; }
    quizIndex = 0; quizScore = 0;
    document.getElementById('quiz-view').style.display = 'block';
    document.getElementById('results-view').style.display = 'none';
    document.getElementById('quizModal').classList.add('active');
    window.cargarPregunta();
};

window.cerrarModal = function() { 
    document.getElementById('quizModal').classList.remove('active'); 
};

window.cargarPregunta = function() {
    const q = quizData[quizIndex];
    document.getElementById('q-num').innerText = quizIndex + 1;
    const qTotalEl = document.getElementById('q-total-ui');
    if(qTotalEl) qTotalEl.innerText = quizData.length;
    
    document.getElementById('q-text').innerText = q.pregunta || q.question;
    
    const optionsBox = document.getElementById('options-box');
    optionsBox.innerHTML = '';
    document.getElementById('just-box').style.display = 'none';
    document.getElementById('next-btn').style.display = 'none';

    const opciones = q.opciones || q.options;
    opciones.forEach((opt, i) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn'; 
        btn.innerText = opt;
        btn.onclick = () => window.seleccionarRespuesta(i, btn);
        optionsBox.appendChild(btn);
    });
};

window.seleccionarRespuesta = function(seleccionado, btnEl) {
    const q = quizData[quizIndex];
    const correcta = q.correcta !== undefined ? q.correcta : q.correct;
    const botones = document.querySelectorAll('.option-btn');
    botones.forEach(b => b.disabled = true);

    if (seleccionado === correcta) {
        btnEl.classList.add('correct-ans'); 
        quizScore++;
    } else {
        btnEl.classList.add('wrong-ans');
        botones[correcta].classList.add('correct-ans');
    }

    document.getElementById('just-text').innerText = q.justificacion;
    document.getElementById('just-box').style.display = 'block';
    
    const btnNext = document.getElementById('next-btn');
    btnNext.innerText = (quizIndex === quizData.length - 1) ? "Ver Calificación Final" : "Siguiente Pregunta";
    btnNext.style.display = 'block';
};

window.siguientePregunta = function() {
    quizIndex++;
    if (quizIndex < quizData.length) {
        window.cargarPregunta();
    } else {
        window.mostrarResultados();
    }
};

window.mostrarResultados = function() {
    document.getElementById('quiz-view').style.display = 'none';
    document.getElementById('results-view').style.display = 'block';
    document.getElementById('final-score').innerText = quizScore;
    document.getElementById('total-q').innerText = quizData.length;
    
    const msg = document.getElementById('result-msg');
    if (quizScore === quizData.length) { 
        msg.innerHTML = "<strong>¡Excelente!</strong><br>Has demostrado una profunda asimilación de la doctrina."; 
        msg.style.color = "var(--success)"; 
    }
    else if (quizScore > 0) { 
        msg.innerHTML = "<strong>¡Buen esfuerzo!</strong><br>Te invitamos a repasar la lectura para consolidar los detalles teológicos."; 
        msg.style.color = "var(--primary-light)"; 
    }
    else { 
        msg.innerHTML = "Te sugerimos releer el documento con detenimiento para captar la verdad salvífica del texto."; 
        msg.style.color = "var(--error)"; 
    }
};

// ==========================================
// 5. CONTROLADORES DE VISTA (CANON)
// ==========================================
const ordenCanonico = [
    "genesis", "exodo", "levitico", "numeros", "deuteronomio",
    "josue", "jueces", "rut", "1samuel", "2samuel", "1reyes", "2reyes",
    "1cronicas", "2cronicas", "esdras", "nehemias", "tobias", "judit",
    "ester", "1macabeos", "2macabeos", "job", "salmos", "proverbios",
    "eclesiastes", "cantares", "sabiduria", "eclesiastico", "isaias",
    "jeremias", "lamentaciones", "baruc", "ezequiel", "daniel", "oseas",
    "joel", "amos", "abdias", "jonas", "miqueas", "nahum", "habacuc",
    "sofonias", "ageo", "zacarias", "malaquias"
];

const formatearTexto = (texto) => {
    if (!texto) return "";
    if (texto.includes('\n')) return `<p>${texto.replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>')}</p>`;
    return `<p>${texto}</p>`;
};

const formatearTextoPersonaje = (texto) => {
    if (!texto) return "";
    if (texto.includes('\n')) return `<p>${texto.replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>')}</p>`;
    const oraciones = texto.split(/\.\s+(?=[A-ZÁÉÍÓÚ¿¡])/);
    let html = "";
    let bloque = "";
    for (let i = 0; i < oraciones.length; i++) {
        bloque += oraciones[i] + ". ";
        if ((i + 1) % 2 === 0 || i === oraciones.length - 1) {
            html += `<p>${bloque.trim()}</p>`;
            bloque = "";
        }
    }
    return html.replace(/\.\.<\/p>/g, '.</p>');
};

async function initCanonView() {
    const testamentoGuardado = localStorage.getItem('testamentoActivo');
    if (testamentoGuardado) showTestament(testamentoGuardado);

    const grids = {
        "Pentateuco": document.getElementById('grid-pentateuco'),
        "Historicos_1": document.getElementById('grid-historicos-1'),
        "Historicos_2": document.getElementById('grid-historicos-2'),
        "Historicos_3": document.getElementById('grid-historicos-3'),
        "Historicos_4": document.getElementById('grid-historicos-4'),
        "Sapienciales": document.getElementById('grid-sapienciales'),
        "Profeticos_Mayores": document.getElementById('grid-profeticos-mayores'),
        "Profeticos_Menores": document.getElementById('grid-profeticos-menores'),
        "Evangelios": document.getElementById('grid-evangelios'),
        "Paulinas": document.getElementById('grid-paulinas'),
        "Catolicas": document.getElementById('grid-catolicas')
    };

    for (let key in grids) if (grids[key]) grids[key].innerHTML = "";

    try {
        const querySnapshot = await getDocs(collection(db, "canon_biblico", "libros", "registros"));
        if (querySnapshot.empty) {
            if(grids["Pentateuco"]) grids["Pentateuco"].innerHTML = `<p class="empty-text">Aún no se han subido libros al canon.</p>`;
        } else {
            const librosArray = [];
            querySnapshot.forEach((doc) => librosArray.push({ id: doc.id, data: doc.data() }));

            librosArray.sort((a, b) => {
                const indexA = ordenCanonico.indexOf(a.id);
                const indexB = ordenCanonico.indexOf(b.id);
                return (indexA === -1 ? 999 : indexA) - (indexB === -1 ? 999 : indexB);
            });

            librosArray.forEach((libroObj) => {
                const data = libroObj.data;
                const idLibro = libroObj.id;
                const imagen = `/assets/img/libro_${idLibro}.png`;
                const categoriaDestino = data.categoria || "Pentateuco";

                const tarjetaHTML = `
                    <a href="#" onclick="event.preventDefault(); localStorage.setItem('libroSeleccionado', '${idLibro}'); loadView('/views/canon_biblico/libro.html');" class="book-card">
                        <div class="book-cover"><img src="${imagen}" alt="Portada" onerror="this.src='https://placehold.co/120x180/09172d/d4af37?text=Libro+Sagrado'"></div>
                        <h2 class="book-title">${data.titulo || 'Libro'}</h2>
                        <div class="book-subtitle">${data.subtitulo_corto || ''}</div>
                    </a>`;

                if (grids[categoriaDestino]) grids[categoriaDestino].innerHTML += tarjetaHTML;
                else if (grids["Pentateuco"]) grids["Pentateuco"].innerHTML += tarjetaHTML;
            });

            for (let key in grids) {
                if (grids[key] && grids[key].innerHTML.trim() === "") {
                    grids[key].innerHTML = `<p class="empty-text">Próximamente se añadirán libros a esta sección.</p>`;
                }
            }
        }
    } catch (error) {
        console.error("Error obteniendo libros: ", error);
        if(grids["Pentateuco"]) grids["Pentateuco"].innerHTML = `<p class="loading-text" style="color: #f87171;">Error de conexión con la base de datos.</p>`;
    }
}

async function initLibroView() {
    const libroId = localStorage.getItem('libroSeleccionado') || 'genesis'; 
    try {
        const docRef = doc(db, "canon_biblico", "libros", "registros", libroId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const l = docSnap.data();
            const tituloEl = document.getElementById('titulo-libro');
            const subEl = document.getElementById('subtitulo-libro');
            const imgEl = document.getElementById('img-portada');
            
            if(tituloEl) tituloEl.innerText = l.titulo || "Libro Sagrado";
            if(subEl) subEl.innerText = l.subtitulo_corto || "";
            if(imgEl) imgEl.src = `/assets/img/libro_${libroId}.png`;

            const f_autoria = (l.ficha_tecnica && l.ficha_tecnica.autoria) ? l.ficha_tecnica.autoria : "No disponible";
            const f_fecha = (l.ficha_tecnica && l.ficha_tecnica.fecha) ? l.ficha_tecnica.fecha : "No disponible";
            const f_dest = (l.ficha_tecnica && l.ficha_tecnica.destinatarios) ? l.ficha_tecnica.destinatarios : "No disponible";
            const f_generos = (l.ficha_tecnica && l.ficha_tecnica.generos) ? l.ficha_tecnica.generos : "No disponible";

            let htmlContent = `
                <h2>1. Ficha Técnica y Visión General</h2>
                <div class="ficha-tecnica">
                    <ul><li><strong>Autoría:</strong> ${f_autoria}</li><li><strong>Fecha:</strong> ${f_fecha}</li><li><strong>Destinatarios:</strong> ${f_dest}</li><li><strong>Géneros:</strong> ${f_generos}</li></ul>
                </div>`;
            if (l.contexto_proposito) htmlContent += `<h2>2. Contexto y Propósito Divino</h2>${formatearTexto(l.contexto_proposito)}`;
            if (l.exegesis_hermeneutica) htmlContent += `<h2>3. Exégesis y Hermenéutica Católica</h2>${formatearTexto(l.exegesis_hermeneutica)}`;
            if (l.sentido_tipologico) htmlContent += `<h2>4. Sentido Tipológico y Cristológico</h2>${formatearTexto(l.sentido_tipologico)}`;
            if (l.uso_liturgico) htmlContent += `<h2>5. Uso Litúrgico y Fruto Espiritual</h2>${formatearTexto(l.uso_liturgico)}`;
            if (l.versiculos_clave) htmlContent += `<h2>6. Versículos Clave</h2><div class="versiculos-box">${l.versiculos_clave}</div>`;

            const mainContent = document.getElementById('main-content');
            if(mainContent) mainContent.innerHTML = htmlContent;

            if (l.test && l.test.length > 0) {
                quizData = l.test;
                const btnCta = document.getElementById('cta-test');
                if(btnCta) btnCta.style.display = 'block';
            }
        } else {
            const mainContent = document.getElementById('main-content');
            if(mainContent) mainContent.innerHTML = `<p style="color: var(--error); text-align: center;">Documento no encontrado.</p>`;
        }
    } catch (error) {
        console.error("Error al cargar libro:", error);
        const mainContent = document.getElementById('main-content');
        if(mainContent) mainContent.innerHTML = `<p style="color: var(--error); text-align: center;">Error de conexión.</p>`;
    }
}

// ==========================================
// 6. CONTROLADORES DE VISTA (PERSONAJES)
// ==========================================
async function initDirectorioPersonajesView() {
    const testamentoGuardado = localStorage.getItem('testamentoActivo');
    if (testamentoGuardado) showTestament(testamentoGuardado);

    const grids = {
        "Genesis": document.getElementById('grid-genesis'), "Exodo": document.getElementById('grid-exodo'),
        "Levitico": document.getElementById('grid-levitico'), "Numeros": document.getElementById('grid-numeros'),
        "Deuteronomio": document.getElementById('grid-deuteronomio'), "Josue": document.getElementById('grid-josue'),
        "Jueces": document.getElementById('grid-jueces'), "Rut": document.getElementById('grid-rut'),
        "1 Samuel": document.getElementById('grid-1_samuel'), "2 Samuel": document.getElementById('grid-2_samuel'),
        "1 Reyes": document.getElementById('grid-1_reyes'), "2 Reyes": document.getElementById('grid-2_reyes'),
        "1 Cronicas": document.getElementById('grid-1_cronicas'), "2 Cronicas": document.getElementById('grid-2_cronicas'),
        "Esdras": document.getElementById('grid-esdras'), "Nehemias": document.getElementById('grid-nehemias'),
        "Tobias": document.getElementById('grid-tobias'), "Judit": document.getElementById('grid-judit'),
        "Ester": document.getElementById('grid-ester'), "1 Macabeos": document.getElementById('grid-1_macabeos'),
        "2 Macabeos": document.getElementById('grid-2_macabeos'), "Job": document.getElementById('grid-job'),
        "Salmos": document.getElementById('grid-salmos'), "Proverbios": document.getElementById('grid-proverbios'),
        "Eclesiastes": document.getElementById('grid-eclesiastes'), "Cantar": document.getElementById('grid-cantar'),
        "Sabiduria": document.getElementById('grid-sabiduria'), "Eclesiastico": document.getElementById('grid-eclesiastico'),
        "Isaias": document.getElementById('grid-isaias'), "Jeremias": document.getElementById('grid-jeremias'),
        "Lamentaciones": document.getElementById('grid-lamentaciones'), "Baruc": document.getElementById('grid-baruc'),
        "Ezequiel": document.getElementById('grid-ezequiel'), "Daniel": document.getElementById('grid-daniel'),
        "Oseas": document.getElementById('grid-oseas'), "Joel": document.getElementById('grid-joel'),
        "Amos": document.getElementById('grid-amos'), "Abdias": document.getElementById('grid-abdias'),
        "Jonas": document.getElementById('grid-jonas'), "Miqueas": document.getElementById('grid-miqueas'),
        "Nahum": document.getElementById('grid-nahum'), "Habacuc": document.getElementById('grid-habacuc'),
        "Sofonias": document.getElementById('grid-sofonias'), "Ageo": document.getElementById('grid-ageo'),
        "Zacarias": document.getElementById('grid-zacarias'), "Malaquias": document.getElementById('grid-malaquias'),
        "Sinopticos": document.getElementById('grid-sinopticos'), "Juan": document.getElementById('grid-juan'),
        "Hechos": document.getElementById('grid-hechos'), "Paulinas": document.getElementById('grid-paulinas'),
        "Hebreos": document.getElementById('grid-hebreos'), "Cartas Catolicas": document.getElementById('grid-cartas-catolicas'),
        "Apocalipsis": document.getElementById('grid-apocalipsis')
    };

    const aparicionesExtra = {
        "moises": ["Levitico", "Numeros", "Deuteronomio"], "aaron": ["Levitico", "Numeros", "Deuteronomio"],
        "nadab": ["Levitico"], "abiu": ["Levitico"], "eleazar": ["Levitico", "Numeros", "Deuteronomio", "Josue"],
        "itamar": ["Levitico", "Numeros"], "josue": ["Numeros", "Deuteronomio", "Josue"], "caleb": ["Numeros", "Deuteronomio", "Josue"],
        "maria": ["Numeros"], "finees": ["Numeros", "Josue", "Jueces"], "mala": ["Numeros", "Josue"], "noa": ["Numeros", "Josue"],
        "hogla": ["Numeros", "Josue"], "milca": ["Numeros", "Josue"], "tirsa": ["Numeros", "Josue"], "otoniel": ["Jueces"],
        "david_rey": ["1 Reyes", "1 Cronicas"], "salomon": ["2 Samuel", "1 Cronicas", "2 Cronicas"],
        "natan": ["1 Reyes", "1 Cronicas"], "elias": ["2 Reyes"], "eliseo": ["1 Reyes"], "esdras": ["Nehemias"]
    };

    for (let key in grids) if (grids[key]) grids[key].innerHTML = ""; 

    try {
        const querySnapshot = await getDocs(collection(db, "directorio_biblico", "personajes", "registros"));

        if (querySnapshot.empty) {
            if(grids["Genesis"]) grids["Genesis"].innerHTML = `<p class="empty-text">No se encontraron registros.</p>`;
        } else {
            querySnapshot.forEach((doc) => {
                const data = doc.data();
                const idPersonaje = doc.id;
                const imagen = `/assets/img/${idPersonaje}.png`;
                const libroDestino = data.libro ? data.libro : "Genesis"; 
                const estiloExtra = idPersonaje === 'rafael' ? 'transform: scale(1.35) translateY(28px); transform-origin: bottom center;' : '';

                const tarjetaHTML = `
                    <a href="#" onclick="event.preventDefault(); localStorage.setItem('personajeSeleccionado', '${idPersonaje}'); loadView('/views/directorio_biblico/personaje.html');" class="accar-portrait-card">
                        <div class="portrait-frame">
                            <img src="${imagen}" alt="${data.nombre || 'Personaje'}" style="${estiloExtra}" onerror="this.src='https://placehold.co/180x280/050b1a/d4af37?text=Sin+Imagen'">
                        </div>
                        <h2 class="portrait-name">${data.nombre || 'Desconocido'}</h2>
                    </a>`;

                if (grids[libroDestino]) grids[libroDestino].innerHTML += tarjetaHTML;
                else if(grids["Genesis"]) grids["Genesis"].innerHTML += tarjetaHTML;

                if (aparicionesExtra[idPersonaje]) {
                    aparicionesExtra[idPersonaje].forEach(libroExtra => {
                        if (grids[libroExtra]) grids[libroExtra].innerHTML += tarjetaHTML;
                    });
                }
            });
            
            for (let key in grids) {
                if (grids[key] && grids[key].innerHTML.trim() === "") {
                    grids[key].innerHTML = `<p class="empty-text">No hay registros disponibles en esta sección por el momento.</p>`;
                }
            }
        }
    } catch (error) {
        console.error("Error obteniendo personajes: ", error);
        if(grids["Genesis"]) grids["Genesis"].innerHTML = `<p class="loading-text" style="color: #f87171;">Error de conexión.</p>`;
    }
}

async function initFichaPersonajeView() {
    const personajeId = localStorage.getItem('personajeSeleccionado') || 'abraham'; 
    try {
        const docRef = doc(db, "directorio_biblico", "personajes", "registros", personajeId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const p = docSnap.data();
            const heroH1 = document.querySelector('.hero-text h1');
            const heroSub = document.querySelector('.hero-text .subtitle');
            const heroImg = document.querySelector('.hero-image img');

            if(heroH1) heroH1.innerText = p.titulo || p.nombre || "Personaje";
            if(heroSub) heroSub.innerText = p.subtitulo || '';
            if(heroImg) heroImg.src = `/assets/img/${personajeId}.png`;

            const f_nombre = (p.ficha_tecnica && p.ficha_tecnica.nombre) ? p.ficha_tecnica.nombre : (p.nombre || "No disponible");
            const f_significado = (p.ficha_tecnica && p.ficha_tecnica.significado) ? p.ficha_tecnica.significado : "No disponible";
            const f_linaje = (p.ficha_tecnica && p.ficha_tecnica.linaje) ? p.ficha_tecnica.linaje : "No disponible";
            const f_referencia = (p.ficha_tecnica && p.ficha_tecnica.referencia) ? p.ficha_tecnica.referencia : "No disponible";
            
            const relato = p.relato_biblico || "Relato no disponible.";
            let importancia = p.importancia_teologica || "Importancia no disponible.";

            importancia = importancia.replace(/(Cristológicamente:)/g, '<span style="color: var(--primary);">$1</span>');
            importancia = importancia.replace(/(Mariológicamente:)/g, '<span style="color: var(--primary);">$1</span>');
            importancia = importancia.replace(/(Eclesiológicamente:)/g, '<span style="color: var(--primary);">$1</span>');

            const mainContent = document.getElementById('main-content');
            if(mainContent) {
                mainContent.innerHTML = `
                    <h2>1. Ficha Técnica</h2>
                    <div class="ficha-tecnica">
                        <ul>
                            <li><strong>Nombre:</strong> ${f_nombre}</li>
                            <li><strong>Significado Espiritual:</strong> ${f_significado}</li>
                            <li><strong>Linaje:</strong> ${f_linaje}</li>
                            <li><strong>Capítulos Claves:</strong> ${f_referencia}</li>
                        </ul>
                    </div>
                    <h2>2. El Relato Bíblico (Hechos Históricos)</h2>
                    ${formatearTextoPersonaje(relato)}
                    <h2>3. Importancia en el Plan de Salvación</h2>
                    ${formatearTextoPersonaje(importancia)}
                `;
            }

            if (p.test && p.test.length > 0) {
                quizData = p.test;
                const ctaBtn = document.querySelector('.cta-invitation');
                if(ctaBtn) ctaBtn.style.display = 'block';
            }
        } else {
            const mainContent = document.getElementById('main-content');
            if(mainContent) mainContent.innerHTML = `<p style="color: var(--error); text-align: center;">No se encontró el documento.</p>`;
        }
    } catch (error) {
        console.error("Error al cargar personaje:", error);
        const mainContent = document.getElementById('main-content');
        if(mainContent) mainContent.innerHTML = `<p style="color: var(--error); text-align: center;">Error al conectar con la base de datos.</p>`;
    }
}

// ==========================================
// 7. MOTOR DE RUTEO (Router SPA Universal)
// ==========================================
const BASE_PUBLIC_URL = 'https://www.apologeticaccar.com';
let vistaActualPath = 'views/inicio.html';

const VISTA_A_SLUG = {
  'views/inicio.html': '',
  'views/apologetica.html': 'apologetica',
  'views/apologetica-preguntas-frecuentes.html': 'preguntas-frecuentes',
  'views/formacion.html': 'formacion',
  'views/doctrina.html': 'doctrina',
  'views/sagrada-escritura.html': 'sagrada-escritura',
  'views/canon_biblico/canon.html': 'canon-biblico',
  'views/directorio_biblico/directorio_personajes.html': 'directorio-personajes',
  'views/sacramentos.html': 'sacramentos',
  'views/biblioteca.html': 'biblioteca',
  'views/formacion-apologetica-liturgica.html': 'apologetica-liturgica',
  'views/santos/inicio-santos.html': 'santoral',
  'views/inicio-lecturas.html': 'lecturas',
  'views/inicio-breviario.html': 'breviario',
  'views/calendario-liturgico.html': 'calendario-liturgico',
  'views/historia.html': 'historia',
  'views/historia-lista-de-papas.html': 'papas',
  'views/historia-lista-de-concilios.html': 'concilios',
  'views/historia-lista-de-padres.html': 'padres-iglesia',
  'views/adoracion.html': 'adoracion',
  'views/multimedia/peliculas.html': 'peliculas',
  'views/actualidad.html': 'actualidad',
  'views/contacto.html': 'contacto',
  'views/construccion.html': 'construccion',
  'views/admin-estadisticas.html': 'admin-estadisticas'
};

const TITULOS_SECCION = {
  'apologetica': 'Apologética Católica | ACCAR',
  'preguntas-frecuentes': 'Preguntas Frecuentes | ACCAR',
  'formacion': 'Formación Católica | ACCAR',
  'doctrina': 'Doctrina Católica | ACCAR',
  'sagrada-escritura': 'Sagrada Escritura | ACCAR',
  'canon-biblico': 'Canon Bíblico Católico | ACCAR',
  'directorio-personajes': 'Directorio de Personajes Bíblicos | ACCAR',
  'sacramentos': 'Los Siete Sacramentos | ACCAR',
  'biblioteca': 'Biblioteca Católica | ACCAR',
  'apologetica-liturgica': 'Apologética Litúrgica | ACCAR',
  'santoral': 'Santoral Católico | ACCAR',
  'lecturas': 'Evangelio y Lecturas del Día | ACCAR',
  'breviario': 'Liturgia de las Horas | ACCAR',
  'calendario-liturgico': 'Calendario Litúrgico Perpetuo | ACCAR',
  'historia': 'Historia de la Iglesia | ACCAR',
  'papas': 'Lista de los Papas | ACCAR',
  'concilios': 'Concilios Ecuménicos | ACCAR',
  'padres-iglesia': 'Padres de la Iglesia | ACCAR',
  'adoracion': 'Adoración al Santísimo Sacramento | ACCAR',
  'peliculas': 'Películas Católicas | ACCAR',
  'actualidad': 'Actualidad de la Iglesia | ACCAR',
  'contacto': 'Contacto | ACCAR',
  'admin-estadisticas': 'Observatorio Estadístico Privado | ACCAR'
};

const TITULOS_SECCION_EN = {
  'apologetica': 'Catholic Apologetics | ACCAR',
  'preguntas-frecuentes': 'Frequently Asked Questions | ACCAR',
  'formacion': 'Catholic Formation | ACCAR',
  'doctrina': 'Catholic Doctrine | ACCAR',
  'sagrada-escritura': 'Sacred Scripture | ACCAR',
  'canon-biblico': 'Catholic Biblical Canon | ACCAR',
  'directorio-personajes': 'Biblical Figures Directory | ACCAR',
  'sacramentos': 'The Seven Sacraments | ACCAR',
  'biblioteca': 'Catholic Library | ACCAR',
  'apologetica-liturgica': 'Liturgical Apologetics | ACCAR',
  'santoral': 'Lives of the Saints | ACCAR',
  'lecturas': 'Daily Gospel & Readings | ACCAR',
  'breviario': 'Liturgy of the Hours | ACCAR',
  'calendario-liturgico': 'Perpetual Liturgical Calendar | ACCAR',
  'historia': 'Church History | ACCAR',
  'papas': 'List of the Popes | ACCAR',
  'concilios': 'Ecumenical Councils | ACCAR',
  'padres-iglesia': 'Fathers of the Church | ACCAR',
  'adoracion': 'Eucharistic Adoration | ACCAR',
  'peliculas': 'Catholic Films | ACCAR',
  'actualidad': 'Church News | ACCAR',
  'contacto': 'Contact | ACCAR',
  'admin-estadisticas': 'Observatorio Estadístico Privado | ACCAR'
};

function actualizarTituloDocumentoIdioma() {
  if (vistaActualPath && vistaActualPath.includes('santo.html')) return;
  const esEn = window.getAccarLang() === 'en';
  const dicc = esEn ? TITULOS_SECCION_EN : TITULOS_SECCION;
  const defecto = esEn ? 'ACCAR - Catholic Apologetics' : 'ACCAR - Apologética Católica';
  const slugActual = VISTA_A_SLUG[vistaActualPath];
  document.title = (slugActual && dicc[slugActual]) ? dicc[slugActual] : defecto;
}

const SLUG_A_VISTA = Object.fromEntries(
  Object.entries(VISTA_A_SLUG)
    .filter(([, slug]) => slug)
    .map(([vista, slug]) => [slug, `/${vista}`])
);

function calcularUrlNavegador(cleanPath) {
  if (cleanPath === 'views/inicio.html') return '/';
  if (cleanPath.includes('santo.html')) {
    return window.santoID ? `/santo/${encodeURIComponent(window.santoID)}` : '/ver/santoral';
  }
  if (cleanPath.includes('libro.html')) {
    const libroId = localStorage.getItem('libroSeleccionado') || 'genesis';
    return `/libro/${encodeURIComponent(libroId)}`;
  }
  if (cleanPath.includes('personaje.html')) {
    const personajeId = localStorage.getItem('personajeSeleccionado') || 'abraham';
    return `/personaje/${encodeURIComponent(personajeId)}`;
  }
  if (VISTA_A_SLUG[cleanPath]) {
    return `/ver/${VISTA_A_SLUG[cleanPath]}`;
  }
  return `/vista/${cleanPath}`;
}

// ==========================================
// 8. BOTÓN FLOTANTE UNIVERSAL DE COMPARTIR
// ==========================================
function inicializarBotonCompartirUniversal() {
  if (document.getElementById('accar-share-fab')) return;

  const style = document.createElement('style');
  style.id = 'accar-share-fab-style';
  style.textContent = `
    #accar-share-fab {
      position: fixed;
      right: 22px;
      bottom: 22px;
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 12px 18px;
      border-radius: 999px;
      background: linear-gradient(135deg, #09172d 0%, #030736 100%);
      color: #f8efd3;
      border: 1px solid #d4af37;
      font-family: Georgia, "Times New Roman", serif;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.6px;
      text-transform: uppercase;
      cursor: pointer;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.55), 0 0 12px rgba(212, 175, 55, 0.25);
      transition: transform 0.25s ease, box-shadow 0.25s ease, color 0.25s ease;
    }
    #accar-share-fab:hover {
      transform: translateY(-3px);
      color: #d4af37;
      box-shadow: 0 14px 32px rgba(0, 0, 0, 0.72), 0 0 18px rgba(212, 175, 55, 0.45);
    }
    #accar-share-fab svg {
      width: 15px;
      height: 15px;
      flex-shrink: 0;
    }
    @media (max-width: 900px) {
      #accar-share-fab.accar-share-hide-mobile {
        display: none !important;
      }
      #accar-share-fab {
        right: 14px;
        bottom: 16px;
        padding: 11px 15px;
        font-size: 12px;
      }
    }
  `;
  document.head.appendChild(style);

  const btn = document.createElement('button');
  btn.id = 'accar-share-fab';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Compartir esta página');
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3"></circle>
      <circle cx="6" cy="12" r="3"></circle>
      <circle cx="18" cy="19" r="3"></circle>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
    </svg>
    <span class="accar-share-fab-label">Compartir</span>
  `;

  btn.addEventListener('click', () => window.compartirPaginaActual(btn));
  document.body.appendChild(btn);
  actualizarTextoBotonCompartir();
}

function actualizarTextoBotonCompartir() {
  const btn = document.getElementById('accar-share-fab');
  if (!btn) return;
  const esEn = window.getAccarLang() === 'en';
  btn.setAttribute('aria-label', esEn ? 'Share this page' : 'Compartir esta página');
  const lbl = btn.querySelector('.accar-share-fab-label');
  if (lbl && !lbl.dataset.copying) {
    lbl.textContent = esEn ? 'Share' : 'Compartir';
  }
}

function actualizarVisibilidadBotonCompartir(cleanPath) {
  const btn = document.getElementById('accar-share-fab');
  if (!btn) return;
  const esVistaPrivada = cleanPath.includes('admin-estadisticas.html');
  btn.style.display = esVistaPrivada ? 'none' : '';
  const tieneBarraMovilPropia = cleanPath.includes('inicio-lecturas.html') || cleanPath.includes('inicio-breviario.html');
  btn.classList.toggle('accar-share-hide-mobile', tieneBarraMovilPropia);
}

let cacheMetaCompartir = { path: '', title: '' };

function calcularRutaCompartir(cleanPath) {
  if (cleanPath === 'views/inicio.html') return '/ver/inicio';
  return calcularUrlNavegador(cleanPath);
}

// Precalienta en segundo plano el HTML de vista previa y la miniatura JPEG para que WhatsApp muestre la tarjeta al instante
function precalentarVistaCompartir(cleanPath) {
  try {
    const rutaShare = calcularRutaCompartir(cleanPath);
    cacheMetaCompartir = { path: rutaShare, title: '' };

    fetch(rutaShare, { method: 'GET', credentials: 'omit' })
      .then(r => (r.ok ? r.text() : ''))
      .then(html => {
        if (!html) return;
        const matchTitle = html.match(/property="og:title"\s+content="([^"]+)"/i);
        if (matchTitle && matchTitle[1]) {
          const limpio = matchTitle[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
          if (cacheMetaCompartir.path === rutaShare) {
            cacheMetaCompartir.title = limpio;
          }
        }
        const matchImg = html.match(/property="og:image"\s+content="([^"]+)"/i);
        if (matchImg && matchImg[1]) {
          const imgUrl = matchImg[1].replace(/&amp;/g, '&');
          const preImg = new Image();
          preImg.src = imgUrl;
        }
      })
      .catch(() => {});
  } catch (_) {}
}

window.compartirPaginaActual = async function(btn) {
  const esEn = window.getAccarLang() === 'en';
  const rutaShare = calcularRutaCompartir(vistaActualPath);
  const shareUrl = `${BASE_PUBLIC_URL}${rutaShare}`;
  const diccTitulos = esEn ? TITULOS_SECCION_EN : TITULOS_SECCION;

  let shareTitle = (!esEn && cacheMetaCompartir.path === rutaShare && cacheMetaCompartir.title)
    ? cacheMetaCompartir.title
    : (document.title || (esEn ? 'ACCAR - Catholic Apologetics' : 'ACCAR - Apologética Católica'));
  let shareText = esEn
    ? 'I share with you this Catholic Apologetics resource on ACCAR:'
    : 'Te comparto este contenido de Apologética Católica en ACCAR:';

  if (vistaActualPath === 'views/inicio.html') {
    shareTitle = esEn
      ? 'ACCAR - Christian Catholic Roman Apostolic Apologetics'
      : 'ACCAR - Apologética Católica Cristiana Apostólica Romana';
    shareText = esEn
      ? 'Visit the portal for Catholic Apologetics, Saints, Daily Gospel, and Eucharistic Adoration on ACCAR:'
      : 'Visita el portal de Apologética Católica, Santoral, Evangelio y Adoración en ACCAR:';
  } else if (vistaActualPath.includes('libro.html')) {
    const tituloLibro = document.getElementById('titulo-libro')?.innerText?.trim();
    if (tituloLibro && !/cargando|loading/i.test(tituloLibro)) {
      shareTitle = esEn ? `${tituloLibro} | Biblical Canon - ACCAR` : `${tituloLibro} | Canon Bíblico - ACCAR`;
      shareText = esEn
        ? `Study the Book of ${tituloLibro} through Catholic exegesis on ACCAR:`
        : `Estudia el libro de ${tituloLibro} desde la exégesis católica en ACCAR:`;
    }
  } else if (vistaActualPath.includes('personaje.html')) {
    const nombrePers = document.querySelector('.hero-text h1')?.innerText?.trim();
    if (nombrePers && !/cargando|loading/i.test(nombrePers)) {
      shareTitle = esEn ? `${nombrePers} | Biblical Directory - ACCAR` : `${nombrePers} | Directorio Bíblico - ACCAR`;
      shareText = esEn
        ? `Discover the history and theological meaning of ${nombrePers} on ACCAR:`
        : `Conoce la historia y el sentido teológico de ${nombrePers} en ACCAR:`;
    }
  } else if (vistaActualPath.includes('santo.html')) {
    const nodoSanto = document.querySelector('.accar-santo-title') || document.querySelector('.santo-nombre');
    const nombreSanto = nodoSanto?.innerText?.trim() || shareTitle.replace(/\s*\|\s*ACCAR$/i, '');
    if (nombreSanto && !/martirologio|santoral|saints/i.test(nombreSanto)) {
      shareTitle = `${nombreSanto} | ACCAR`;
      shareText = esEn
        ? `Discover the life, apologetics lessons, and prayer of ${nombreSanto} on ACCAR:`
        : `Conoce la vida, lecciones apologéticas y oración de ${nombreSanto} en ACCAR:`;
    }
  } else if (VISTA_A_SLUG[vistaActualPath] && diccTitulos[VISTA_A_SLUG[vistaActualPath]]) {
    shareTitle = diccTitulos[VISTA_A_SLUG[vistaActualPath]];
    shareText = esEn
      ? `${shareTitle.replace(' | ACCAR', '')} on ACCAR:`
      : `${shareTitle.replace(' | ACCAR', '')} en ACCAR:`;
  } else {
    const h1Interno = document.querySelector('#spa-content h1')?.innerText?.trim();
    if (h1Interno && !/cargando|abriendo|loading/i.test(h1Interno)) {
      shareTitle = `${h1Interno} | ACCAR`;
      shareText = esEn ? `${h1Interno} on ACCAR:` : `${h1Interno} en ACCAR:`;
    }
  }

  if (navigator.share) {
    try {
      await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }

  try {
    await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
    const label = btn?.querySelector('.accar-share-fab-label');
    if (label) {
      label.dataset.copying = '1';
      label.textContent = esEn ? '✓ Link copied' : '✓ Enlace copiado';
      setTimeout(() => {
        delete label.dataset.copying;
        actualizarTextoBotonCompartir();
      }, 2500);
    }
  } catch (err) {
    prompt(esEn ? 'Copy this link to share:' : 'Copia este enlace para compartir:', `${shareText} ${shareUrl}`);
  }
};

window.loadView = async function(url, pushHistory = true) {
  try {
      const normalizedUrl = url.replace(/\/?views\/preguntas-frecuentes\.html$/, 'views/apologetica-preguntas-frecuentes.html');
      const fetchUrl = normalizedUrl.startsWith('/') ? normalizedUrl : `/${normalizedUrl}`;
      const cleanPath = fetchUrl.replace(/^\/+/, '');
      vistaActualPath = cleanPath;

      const res = await fetch(fetchUrl);
      const html = await res.text();
      SPA_CONTAINER.innerHTML = html;
      
      runScripts(SPA_CONTAINER);
      window.applyAccarTranslations(SPA_CONTAINER);

      // Distribuir el controlador correcto según la vista cargada
      if (cleanPath.includes('canon.html')) {
          initCanonView();
      } else if (cleanPath.includes('libro.html')) {
          initLibroView();
      } else if (cleanPath.includes('directorio_personajes.html')) {
          initDirectorioPersonajesView();
      } else if (cleanPath.includes('personaje.html')) {
          initFichaPersonajeView();
      }
      
      const mobileMenuToggle = document.getElementById('accarMobileMenuToggle');
      const mobileNavPanel = document.getElementById('accarMobileNavPanel');
      if (mobileNavPanel && mobileNavPanel.classList.contains('active')) {
        mobileMenuToggle.classList.remove('active');
        mobileNavPanel.classList.remove('active');
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
        document.querySelectorAll('#accarGlobalHeader .accar-mobile-dropdown').forEach(item => item.classList.remove('open'));
      }

      if (document.activeElement) document.activeElement.blur();

      if (!cleanPath.includes('santo.html')) {
        document.body.classList.remove('theme-rojo', 'theme-blanco', 'theme-verde', 'theme-morado', 'theme-celeste', 'theme-negro', 'theme-realeza', 'theme-gloria');
        actualizarTituloDocumentoIdioma();
      }
      const nuevaUrl = calcularUrlNavegador(cleanPath);
      const urlActual = window.location.pathname + window.location.search;
      if (urlActual !== nuevaUrl) {
        if (pushHistory) {
          window.history.pushState({ url: fetchUrl }, '', nuevaUrl);
        } else {
          window.history.replaceState({ url: fetchUrl }, '', nuevaUrl);
        }
      }

      actualizarVisibilidadBotonCompartir(cleanPath);
      if (!cleanPath.includes('admin-estadisticas.html')) {
        precalentarVistaCompartir(cleanPath);
        setTimeout(() => registrarEventoAnaliticaAccar(cleanPath, false), 700);
      }

      if (cleanPath.includes('inicio.html')) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const offsetTop = SPA_CONTAINER.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: offsetTop, behavior: "smooth" });
      }
  } catch (error) {
      console.error("Error al cargar la vista: ", error);
  }
};

// ==========================================
// 9. MOTOR SILENCIOSO DE ANALÍTICA GEOGRÁFICA (SOLO ADMIN)
// ==========================================
const ZONA_HORARIA_RESPALDO = {
  'America/Los_Angeles': ['US', 'Costa Oeste (Pacífico)'],
  'America/Denver': ['US', 'Región Montañosa'],
  'America/Chicago': ['US', 'Centro (EE. UU.)'],
  'America/New_York': ['US', 'Costa Este (EE. UU.)'],
  'America/Phoenix': ['US', 'Arizona'],
  'America/Mexico_City': ['MX', 'Centro de México'],
  'America/Monterrey': ['MX', 'Noreste de México'],
  'America/Tijuana': ['MX', 'Baja California'],
  'America/Cancun': ['MX', 'Quintana Roo'],
  'America/Bogota': ['CO', 'Colombia'],
  'America/Lima': ['PE', 'Perú'],
  'America/Santiago': ['CL', 'Chile'],
  'America/Argentina/Buenos_Aires': ['AR', 'Buenos Aires'],
  'America/Buenos_Aires': ['AR', 'Buenos Aires'],
  'America/Managua': ['NI', 'Nicaragua'],
  'America/Guatemala': ['GT', 'Guatemala'],
  'America/El_Salvador': ['SV', 'El Salvador'],
  'America/Tegucigalpa': ['HN', 'Honduras'],
  'America/Costa_Rica': ['CR', 'Costa Rica'],
  'America/Panama': ['PA', 'Panamá'],
  'America/Santo_Domingo': ['DO', 'República Dominicana'],
  'America/Puerto_Rico': ['PR', 'Puerto Rico'],
  'America/Havana': ['CU', 'Cuba'],
  'America/Caracas': ['VE', 'Venezuela'],
  'America/Guayaquil': ['EC', 'Ecuador'],
  'America/La_Paz': ['BO', 'Bolivia'],
  'America/Asuncion': ['PY', 'Paraguay'],
  'America/Montevideo': ['UY', 'Uruguay'],
  'America/Sao_Paulo': ['BR', 'Brasil'],
  'Europe/Madrid': ['ES', 'España Peninsular'],
  'Atlantic/Canary': ['ES', 'Islas Canarias'],
  'Europe/Rome': ['IT', 'Italia / Vaticano'],
  'Europe/Warsaw': ['PL', 'Polonia'],
  'Europe/Paris': ['FR', 'Francia'],
  'Europe/Berlin': ['DE', 'Alemania'],
  'Europe/London': ['GB', 'Reino Unido']
};

const TRADUCTOR_PAIS_ES = (typeof Intl !== 'undefined' && Intl.DisplayNames)
  ? new Intl.DisplayNames(['es'], { type: 'region' })
  : null;

function obtenerNombrePaisEspanol(codigo, respaldo) {
  const cc = String(codigo || '').toUpperCase().trim();
  if (!cc || cc === 'XX') return respaldo || 'País no identificado';
  if (cc === 'US') return 'Estados Unidos';
  if (cc === 'VA') return 'Ciudad del Vaticano';
  try {
    const traducido = TRADUCTOR_PAIS_ES ? TRADUCTOR_PAIS_ES.of(cc) : '';
    if (traducido && traducido.toUpperCase() !== cc) return traducido;
  } catch (_) {}
  return respaldo || cc;
}

function claveSeguraFirestore(texto) {
  const limpio = String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return limpio || 'general';
}

function clasificarSeccionAccar(cleanPath) {
  const p = String(cleanPath || '').toLowerCase();
  if (p.includes('inicio-lecturas')) return 'lecturas_dia';
  if (p.includes('inicio-breviario')) return 'liturgia_horas';
  if (p.includes('calendario-liturgico')) return 'calendario_liturgico';
  if (p.includes('inicio.html')) return 'inicio';
  if (p.includes('preguntas-frecuentes')) return 'preguntas_frecuentes';
  if (p.includes('apologetica-liturgica')) return 'apologetica_liturgica';
  if (p.includes('apologetica.html')) return 'apologetica';
  if (p.includes('adoracion.html')) return 'adoracion';
  if (p.includes('mariologia')) return 'mariologia';
  if (p.includes('biblioteca')) return 'biblioteca';
  if (p.includes('santo')) return 'santoral';
  if (p.includes('canon') || p.includes('libro.html')) return 'canon_biblico';
  if (p.includes('personaje')) return 'personajes_biblicos';
  if (p.includes('sacramentos')) return 'sacramentos';
  if (p.includes('doctrina')) return 'doctrina';
  if (p.includes('sagrada-escritura')) return 'sagrada_escritura';
  if (p.includes('formacion')) return 'formacion';
  if (p.includes('historia') || p.includes('papas') || p.includes('concilios') || p.includes('padres')) return 'historia_iglesia';
  if (p.includes('peliculas') || p.includes('multimedia')) return 'multimedia';
  if (p.includes('actualidad')) return 'actualidad';
  if (p.includes('contacto')) return 'contacto';
  return 'otras_salas';
}

function detectarDispositivoAccar() {
  const ua = navigator.userAgent || '';
  const esIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (esIPad || /Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
    return 'tablet';
  }
  if (/Mobi|Android|iPhone|iPod/i.test(ua) || window.innerWidth <= 680) {
    return 'movil';
  }
  return 'escritorio';
}

async function consultarJsonConLimite(url, ms = 3400) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, credentials: 'omit' });
    if (!r.ok) return null;
    return await r.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function obtenerGeografiaVisitante() {
  try {
    const guardado = sessionStorage.getItem('accar_geo_session_v1');
    if (guardado) {
      const parsed = JSON.parse(guardado);
      if (parsed && parsed.countryCode) return parsed;
    }
  } catch (_) {}

  let geo = null;

  const d1 = await consultarJsonConLimite('https://ipwho.is/?lang=es');
  if (d1 && d1.success !== false && d1.country_code) {
    geo = {
      countryCode: String(d1.country_code).toUpperCase(),
      countryName: obtenerNombrePaisEspanol(d1.country_code, d1.country),
      region: String(d1.region || '').trim() || 'Región general',
      city: String(d1.city || '').trim()
    };
  }

  if (!geo) {
    const d2 = await consultarJsonConLimite('https://ipapi.co/json/');
    if (d2 && d2.country_code) {
      geo = {
        countryCode: String(d2.country_code).toUpperCase(),
        countryName: obtenerNombrePaisEspanol(d2.country_code, d2.country_name),
        region: String(d2.region || '').trim() || 'Región general',
        city: String(d2.city || '').trim()
      };
    }
  }

  if (!geo) {
    const d3 = await consultarJsonConLimite('https://freeipapi.com/api/json');
    if (d3 && d3.countryCode) {
      geo = {
        countryCode: String(d3.countryCode).toUpperCase(),
        countryName: obtenerNombrePaisEspanol(d3.countryCode, d3.countryName),
        region: String(d3.regionName || '').trim() || 'Región general',
        city: String(d3.cityName || '').trim()
      };
    }
  }

  if (!geo) {
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) {}
    const par = ZONA_HORARIA_RESPALDO[tz];
    if (par) {
      geo = {
        countryCode: par[0],
        countryName: obtenerNombrePaisEspanol(par[0], par[0]),
        region: par[1],
        city: ''
      };
    } else {
      geo = {
        countryCode: 'XX',
        countryName: 'País no identificado',
        region: 'Región general',
        city: ''
      };
    }
  }

  try {
    sessionStorage.setItem('accar_geo_session_v1', JSON.stringify(geo));
  } catch (_) {}
  return geo;
}

async function registrarEventoAnaliticaAccar(cleanPath, forzarPrueba = false) {
  try {
    if (!forzarPrueba) {
      if (cleanPath.includes('admin-estadisticas.html')) return false;
      if (localStorage.getItem('accar_excluir_admin') === '1') return false;
      const ua = navigator.userAgent || '';
      if (navigator.webdriver || /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|headless/i.test(ua)) {
        return false;
      }
    }

    const hoyISO = obtenerFechaLocalApp();
    const ahoraISO = new Date().toISOString();
    const seccion = clasificarSeccionAccar(cleanPath || 'views/inicio.html');
    const dispositivo = detectarDispositivoAccar();

    const esNuevoVisitanteGlobal = forzarPrueba ? true : !localStorage.getItem('accar_vid_v1');
    const esNuevoVisitanteHoy = forzarPrueba ? true : (localStorage.getItem('accar_vday_v1') !== hoyISO);
    const esNuevaSesion = forzarPrueba ? true : !sessionStorage.getItem('accar_sid_v1');

    if (!forzarPrueba) {
      try {
        if (esNuevoVisitanteGlobal) localStorage.setItem('accar_vid_v1', hoyISO);
        if (esNuevoVisitanteHoy) localStorage.setItem('accar_vday_v1', hoyISO);
        if (esNuevaSesion) sessionStorage.setItem('accar_sid_v1', '1');
      } catch (_) {}
    }

    const geo = await obtenerGeografiaVisitante();
    const cc = geo.countryCode || 'XX';
    const nombrePais = geo.countryName || 'País no identificado';
    const nombreRegion = geo.region || 'Región general';
    const nombreCiudad = geo.city || '';
    const regKey = claveSeguraFirestore(nombreRegion);
    const cityKey = nombreCiudad ? claveSeguraFirestore(nombreCiudad) : '';

    // 1. Resumen global
    const payloadGlobal = {
      paginasVistas: increment(1),
      actualizadoEn: ahoraISO,
      secciones: { [seccion]: increment(1) }
    };
    if (esNuevoVisitanteGlobal) payloadGlobal.visitantes = increment(1);
    if (esNuevaSesion) {
      payloadGlobal.sesiones = increment(1);
      payloadGlobal.dispositivos = { [dispositivo]: increment(1) };
      payloadGlobal.ultimaVisita = {
        fecha: ahoraISO,
        codigo: cc,
        pais: nombrePais,
        region: nombreRegion,
        ciudad: nombreCiudad,
        dispositivo,
        seccion
      };
    }

    // 2. Documento por país con desglose interno de regiones y ciudades
    const regionObj = {
      nombre: nombreRegion,
      paginasVistas: increment(1)
    };
    if (esNuevaSesion) {
      regionObj.sesiones = increment(1);
      regionObj.ultimaVisita = ahoraISO;
      if (cityKey) {
        regionObj.ciudades = {
          [cityKey]: { nombre: nombreCiudad, sesiones: increment(1) }
        };
      }
    }
    if (esNuevoVisitanteGlobal) regionObj.visitantes = increment(1);

    const payloadPais = {
      codigo: cc,
      nombre: nombrePais,
      paginasVistas: increment(1),
      ultimaVisita: ahoraISO,
      regiones: { [regKey]: regionObj }
    };
    if (esNuevaSesion) payloadPais.sesiones = increment(1);
    if (esNuevoVisitanteGlobal) payloadPais.visitantes = increment(1);

    // 3. Documento diario para filtros por Hoy, 7 días y 30 días
    const payloadDia = {
      fecha: hoyISO,
      paginasVistas: increment(1),
      secciones: { [seccion]: increment(1) },
      paises: {
        [cc]: {
          codigo: cc,
          nombre: nombrePais,
          paginasVistas: increment(1),
          ...(esNuevaSesion ? { sesiones: increment(1) } : {}),
          ...(esNuevoVisitanteHoy ? { visitantes: increment(1) } : {})
        }
      },
      regiones: {
        [`${cc}__${regKey}`]: {
          codigo: cc,
          pais: nombrePais,
          region: nombreRegion,
          paginasVistas: increment(1),
          ...(esNuevaSesion ? { sesiones: increment(1) } : {}),
          ...(esNuevoVisitanteHoy ? { visitantes: increment(1) } : {})
        }
      }
    };
    if (esNuevaSesion) {
      payloadDia.sesiones = increment(1);
      payloadDia.dispositivos = { [dispositivo]: increment(1) };
    }
    if (esNuevoVisitanteHoy) payloadDia.visitantes = increment(1);

    await Promise.all([
      setDoc(doc(db, 'accar_estadisticas', 'resumen_global'), payloadGlobal, { merge: true }),
      setDoc(doc(db, 'accar_estadisticas_paises', cc), payloadPais, { merge: true }),
      setDoc(doc(db, 'accar_estadisticas_dias', hoyISO), payloadDia, { merge: true })
    ]);

    return true;
  } catch (err) {
    console.warn('Aviso estadístico ACCAR:', err?.code || err?.message || err);
    return false;
  }
}

window.__accarStatsApi = {
  db,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  enviarVisitaPrueba: () => registrarEventoAnaliticaAccar('views/inicio.html', true)
};

function cargarVistaDesdeURL() {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname.replace(/\/+$/, '');

  let santoParam = params.get('santo');
  let libroParam = params.get('libro');
  let personajeParam = params.get('personaje');
  let verParam = params.get('ver');
  let vistaParam = params.get('vista');

  if (!santoParam && path.startsWith('/santo/')) santoParam = decodeURIComponent(path.slice(7));
  if (!libroParam && path.startsWith('/libro/')) libroParam = decodeURIComponent(path.slice(7));
  if (!personajeParam && path.startsWith('/personaje/')) personajeParam = decodeURIComponent(path.slice(11));
  if (!verParam && path.startsWith('/ver/')) verParam = decodeURIComponent(path.slice(5));
  if (!vistaParam && path.startsWith('/vista/')) vistaParam = decodeURIComponent(path.slice(7));

  if (santoParam) {
    window.santoID = santoParam;
    loadView('/views/santos/santo.html', false);
  } else if (libroParam) {
    localStorage.setItem('libroSeleccionado', libroParam);
    loadView('/views/canon_biblico/libro.html', false);
  } else if (personajeParam) {
    localStorage.setItem('personajeSeleccionado', personajeParam);
    loadView('/views/directorio_biblico/personaje.html', false);
  } else if (verParam && SLUG_A_VISTA[verParam]) {
    loadView(SLUG_A_VISTA[verParam], false);
  } else if (vistaParam && /^\/?views\/[a-zA-Z0-9/_-]+\.html$/.test(vistaParam)) {
    loadView(vistaParam, false);
  } else {
    loadView('/views/inicio.html', false);
  }
}
window.addEventListener("popstate", cargarVistaDesdeURL);

function obtenerFechaLocalApp() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

document.addEventListener("DOMContentLoaded", async () => {
  let fechaActivaApp = obtenerFechaLocalApp();

  await Promise.all([
    loadComponent('siteHeader', '/components/header.html'),
    loadComponent('siteFooter', '/components/footer.html')
  ]);
  inicializarBotonCompartirUniversal();
  cargarVistaDesdeURL();

  // Atajo secreto solo para el Administrador: 5 toques seguidos sobre la línea de copyright del pie de página
  let toquesAdmin = 0;
  let timerToquesAdmin = null;
  document.getElementById('siteFooter')?.addEventListener('click', (e) => {
    if (!e.target.closest('.footer-legal-copy')) return;
    toquesAdmin++;
    clearTimeout(timerToquesAdmin);
    if (toquesAdmin >= 5) {
      toquesAdmin = 0;
      window.loadView('views/admin-estadisticas.html');
      return;
    }
    timerToquesAdmin = setTimeout(() => { toquesAdmin = 0; }, 1800);
  });

  // Cambio automático del encabezado y portada a las 12:00 de la medianoche local de cada país
  setInterval(async () => {
    const nuevaFecha = obtenerFechaLocalApp();
    if (nuevaFecha !== fechaActivaApp) {
      fechaActivaApp = nuevaFecha;
      await loadComponent('siteHeader', '/components/header.html');
      if (vistaActualPath === 'views/inicio.html') {
        window.loadView('views/inicio.html', false);
      }
    }
  }, 30000);
});