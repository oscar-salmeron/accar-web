# Manual Técnico y Editorial — El Santo del Día (ACCAR)

> **Propósito de este documento:** Servir como guía maestra de continuidad para cualquier sesión de trabajo en el proyecto *El Santo del Día* (`accar-web.firebaseapp.com`). Al iniciar o retomar una sesión tras una pausa, basta con adjuntar este archivo junto con `santoral-index.json` para continuar sin pérdida de estándar ni de contexto.

---

## 1. Arquitectura e Infraestructura del Proyecto

* **Sitio web:** ACCAR (`accar-web.firebaseapp.com`), portal católico bilingüe (ES | EN).
* **Base de datos:** Firebase Firestore, colección `santos`. El ID de cada documento debe coincidir **letra por letra** con el campo `"id"` registrado en `santoral-index.json`.
* **Índice maestro (`assets/data/santoral-index.json`):** Define los 365 días (`MM-DD`) con su `"id"`, `"color"` litúrgico y `"rango"` (`Solemnidad`, `Fiesta`, `Memoria`, `Memoria libre`, `Conmemoracion`, `Feria`). **Siempre se respeta estrictamente este índice** (además de la fiesta móvil `cristo-rey` calculada por script).
* **Cargador de datos (`cargador-datos.html`):** Utiliza `setDoc(docRef, datosSanto, { merge: true })`. Permite subir fichas completas o parches parciales (como `iconografia` o `rango`) sin borrar campos previos.
* **Ficha pública (`santo.html`):**
  * **Rango litúrgico visible:** Muestra obligatoriamente la etiqueta de rango del día (`Solemnidad`, `Fiesta`, `Memoria`, `Memoria libre`, `Conmemoración` o `Feria`) en la cabecera de la ficha, leyéndola del campo `rango` del JSON en Firestore (con respaldo automático en `santoral-index.json`).
  * Renderiza automáticamente el bloque **Iconografía del Retrato** (`iconografia` / `iconografia_en`).
  * Aplica el **marco atmosférico dorado con resplandor y partículas en canvas** exclusivamente a las **Solemnidades** (evitando videos pesados).
  * **Control estricto del tema mariano (`santo-tema-celeste`):** El fondo mariano combinado (celeste luminoso superior, azul real medio y azul marino profundo en la base) se activa **única y exclusivamente** cuando el titular real de la celebración es la Santísima Virgen María. Quedan excluidos explícitamente los santos, beatos, esposos o fundadores de órdenes marianas cuyo título mencione a María (como *Los Siete Santos Fundadores de los Siervos de María* o *San José, Esposo de la Virgen María*).
  * Soporta el tema litúrgico `negro` (`santo-tema-negro`) para la Conmemoración de Todos los Fieles Difuntos (`11-02`).
* **Imágenes:** Se guardan en `assets/img/santos/` en formato **`.png`**, con el nombre exacto del `id` en minúsculas y guiones medios (salvo excepciones históricas ya registradas en noviembre: `dedicacion-basilicas-pedro-pablo.png` y `virgen-medalla-milagrosa.png`).

---

## 2. Reglas de Trabajo e Interacción (Obligatorias)

1. **Proponer siempre la mejor solución:** No ofrecer listas de opciones abiertas para que el usuario elija; diagnosticar y ejecutar directamente la opción más viable en lo técnico, pastoral y estético.
2. **Orden estricto de entrega por día:** Cada entrega diaria debe incluir **siempre y sin omitir ninguna parte** los tres elementos en este orden exacto:
   1. **JSON completo** listo para pegar en `cargador-datos.html` (verificado contra `santoral-index.json`).
   2. **Nombre exacto del archivo** de imagen `.png` para `assets/img/santos/`.
   3. **Imagen al final**.
3. **Regla estricta para modificaciones de código:**
   * Para **reemplazar** código: entregar únicamente **Bloque malo** (lo que se debe borrar) y **Bloque bueno** (lo que se pone en su lugar). **No** agregar bloque de referencia en reemplazos.
   * Para **agregar** código nuevo sin borrar nada: entregar **Bloque de referencia** (no se borra) indicando con claridad si el **Bloque bueno** se pega **arriba** o **abajo** de esa referencia.
   * Si se reemplaza un archivo completo: indicarlo de forma explícita (`Ctrl + A`, borrar todo y pegar).
   * Nunca asumir el contenido actual de un archivo sin haberlo revisado.

---

## 3. Estándar Visual Diferenciado (Jerarquía Litúrgica)

### A. Memorias y Fiestas — Óleo Sacro Barroco en 2D
* **Encuadre obligatorio:** Retrato vertical de **cuerpo entero** (de pies a cabeza, mostrando vestiduras completas y calzado o pies sobre el suelo, con aire superior para la arquitectura). Nunca plano medio ni cortado en las piernas.
* **Iluminación y sello visual:** **Aureola circular fina y dorada** alrededor de la cabeza y **haz diagonal de luz celestial** entrando desde la esquina superior izquierda (salvo cuando la luz emana de la Virgen o del Niño en escenas de aparición).
* **Estilo pictórico:** Pintura barroca al óleo con claroscuro profundo, pincelada rica en texturas y paleta solemne (oros, carmesí, azul noche, piedra y tonos tierra).
* **Escenografía e individualidad:** Fondos arquitectónicos o paisajísticos fieles a la época y lugar del santo. **Prohibido clonar rostros, poses o vestiduras** entre santos distintos.
* **Rigor litúrgico e histórico en atributos:**
  * **Papas:** Férula papal **recta rematada en cruz** y **llaves de San Pedro** (exclusivos del Sumo Pontífice). En papas de los primeros siglos, usar vestiduras paleocristianas y cabeza descubierta (sin mitras ni tiaras medievales).
  * **Obispos y Arzobispos:** Báculo pastoral **curvado en voluta** (nunca férula recta papal).
  * **Santos modernos (siglos XIX–XXI):** Máxima fidelidad fisonómica a sus fotografías, daguerrotipos o retratos históricos reales.

### B. Solemnidades — Escultura / Escena 3D Natural y Cinematográfica
* **Jerarquía visual:** Reservado exclusivamente para las grandes Solemnidades (la Santísima Virgen María, Jesucristo y los grandes misterios litúrgicos).
* **Acabado obligatorio:** **3D natural y cinematográfico**, con volumen, profundidad y vida. **Prohibido** el aspecto rígido de yeso o figuras de tienda religiosa; **prohibido** encerrar la imagen en grutas, nichos recortados o pedestales.
* **Composición:** Figuras suspendidas sobre nubes reales iluminadas, paisajes históricos fieles (ej. cerro del Tepeyac con rosas para Guadalupe) o arquitectura noble/clásica según el misterio. El movimiento sutil lo aporta el marco atmosférico de `santo.html` (sin usar archivos de video pesados).

---

## 4. Estructura Obligatoria del JSON (Firestore)

Cada ficha debe seguir exactamente este esquema, con rigor histórico, teológico y apologético superior al de Wikipedia, **incluyendo siempre el rango litúrgico del día**:

```json
{
  "id-exacto-del-indice": {
    "nombre_completo": "Nombre completo y título litúrgico",
    "patronazgo": "Títulos principales, obra y patronazgos destacados",
    "imagen": "../../assets/img/santos/id-exacto-del-indice.png",
    "fecha_texto": "D de Mes",
    "rango": "Solemnidad | Fiesta | Memoria | Memoria libre | Conmemoracion | Feria",
    "color": "blanco | rojo | morado | verde | celeste | negro | gloria | realeza",
    "biografia": "4 párrafos sólidos separados por <br><br>. Debe incluir: (1) contexto histórico y vida con fechas reales; (2) obra, muerte y reconocimiento oficial (SIEMPRE incluir el Papa y el año de beatificación, canonización o confirmación en el Martirologio Romano); (3) párrafo dedicado que inicie con <strong>Apunte Apologético:</strong> defendiendo la fe católica frente a errores o distorsiones actuales; (4) cierre litúrgico y espiritual.",
    "iconografia": [
      "<strong>Elemento exacto visible en el retrato:</strong> Explicación catequética y simbólica fiel a la imagen generada (4 a 6 puntos)."
    ],
    "frase": "Cita directa, memorable y fiel al espíritu del santo.",
    "lecciones": [
      "<strong>Título de la lección 1:</strong> Aplicación moral y apologética clara.",
      "<strong>Título de la lección 2:</strong> Aplicación moral y apologética clara.",
      "<strong>Título de la lección 3:</strong> Aplicación moral y apologética clara."
    ],
    "cita_biblica": "Texto del pasaje bíblico.\n(Libro Capítulo, Versículo)",
    "meditacion": "3 párrafos profundos separados por <br><br> que interpelen al lector actual, lo lleven al examen de conciencia y despierten el deseo de santidad.",
    "oracion": "Plegaria solemne de estilo litúrgico con conclusión trinitaria completa (<br><br>Por nuestro Señor Jesucristo, tu Hijo, que vive y reina contigo en la unidad del Espíritu Santo, y es Dios por los siglos de los siglos.<br>Amén.).",
    "santos_adicionales": [
      "Lista de los demás santos y beatos conmemorados esa misma fecha en el Martirologio Romano (sin repetir al santo principal)."
    ]
  }
}
```

---

## 5. Control de Avance del Calendario (Actualizar al cerrar cada bloque)

* **Noviembre (`11-01` al `11-30`):** ✅ Completado al 100 % (incluyendo renovación del bloque `11-15` al `11-30`, `11-02` en color `negro`, `11-01` Todos los Santos en 3D natural y `cristo-rey` en 3D natural).
* **Diciembre (`12-01` al `12-31`):** ✅ Completado al 100 % (con `iconografia` integrada y Solemnidades en 3D: Inmaculada Concepción `12-08`, Guadalupe `12-12` y Natividad `12-25`).
* **Enero (`01-01` al `01-31`):** ✅ Completado al 100 % (con `iconografia` integrada, `01-30` corregido a `santa-martina` y Solemnidades en 3D: Santa María Madre de Dios `01-01` y Epifanía `01-06`).
* **Febrero (`02-01` al `02-28`):** ✅ Completado al 100 % (todos los días integrados con JSON e imágenes barrocas en `assets/img/santos/`, incluyendo `02-17` Los Siete Santos Fundadores con tema `crema` corregido en `santo.html`, `02-18` San Juan Pedro Néel, `02-19` Beato Álvaro de Córdoba, `02-20` Santos Francisco y Jacinta Marto, `02-22` La Cátedra de San Pedro y `02-28` San Leandro de Sevilla).
  * *Nota para años bisiestos (`02-29`, próximo en 2028):* Pendiente opcional agregar `"02-29"` (`san-hilario-papa`, `blanco`, `Memoria libre`) a `santoral-index.json` y Firebase.
* **Marzo (`03-01` al `03-31`):** 🔄 En progreso.
  * ✅ `03-01`: San David de Gales (`san-david-de-gales`, `blanco`, `Memoria libre`).
  * ➡️ **Próximo día a generar:** `03-02` — Santa Inés de Praga (`santa-ines-de-praga`, `blanco`, `Memoria libre`).
* **Abril a Octubre (`04-01` al `10-31`):** ⏳ Pendientes según `santoral-index.json`.