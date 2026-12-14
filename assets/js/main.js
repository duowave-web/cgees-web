/* ==========================================================================
   CGE-ES — Lógica del sitio
   --------------------------------------------------------------------------
   Orden de carga en el HTML:
     1. layout.js     → datos de la entidad, cabecera y pie
     2. contenido.js  → noticias
     3. i18n.js       → traducciones a francés e inglés
     4. main.js       → este archivo
   ========================================================================== */

(function () {
  'use strict';

  var IDIOMAS   = ['es', 'fr'];
  var POR_DEFECTO = 'es';
  var CLAVE_LS  = 'cge-idioma';

  /* Textos originales en español, guardados antes de traducir */
  var originales = new Map();
  var idiomaActual = POR_DEFECTO;

  /* ========================================================================
     1. Idioma
     ====================================================================== */

  function detectarIdioma() {
    var url = new URLSearchParams(window.location.search).get('lang');
    if (url && IDIOMAS.indexOf(url) !== -1) return url;

    try {
      var guardado = localStorage.getItem(CLAVE_LS);
      if (guardado && IDIOMAS.indexOf(guardado) !== -1) return guardado;
    } catch (e) { /* modo privado sin localStorage */ }

    var nav = (navigator.language || '').slice(0, 2).toLowerCase();
    if (IDIOMAS.indexOf(nav) !== -1) return nav;

    return POR_DEFECTO;
  }

  function traducir(clave) {
    var dic = window.CGE_I18N && window.CGE_I18N[idiomaActual];
    return dic && dic[clave] ? dic[clave] : null;
  }

  function aplicarIdioma(idioma) {
    idiomaActual = IDIOMAS.indexOf(idioma) !== -1 ? idioma : POR_DEFECTO;
    document.documentElement.lang = idiomaActual;

    /* Contenido de los elementos */
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var clave = el.getAttribute('data-i18n');
      if (!originales.has(el)) originales.set(el, el.innerHTML);

      var t = traducir(clave);
      el.innerHTML = (idiomaActual === 'es' || !t) ? originales.get(el) : t;
    });

    /* Atributos traducibles: data-i18n-attr="content:clave,placeholder:clave" */
    document.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr').split(',').forEach(function (par) {
        var t2 = par.split(':');
        var attr = t2[0].trim();
        var clave = t2[1].trim();
        var guardaEn = 'data-orig-' + attr;

        if (!el.hasAttribute(guardaEn)) el.setAttribute(guardaEn, el.getAttribute(attr) || '');

        var t = traducir(clave);
        el.setAttribute(attr, (idiomaActual === 'es' || !t) ? el.getAttribute(guardaEn) : t);
      });
    });

    /* Enlaces cuya DIRECCIÓN cambia de idioma, no solo el texto: las sedes
       oficiales que tienen una ruta por idioma, como el buscador del RECEX.
       Se declara con data-href-fr y el href de serie es el español. */
    document.querySelectorAll('[data-href-fr]').forEach(function (el) {
      if (!el.hasAttribute('data-href-es')) el.setAttribute('data-href-es', el.getAttribute('href') || '');
      el.setAttribute('href', el.getAttribute('data-href-' + idiomaActual) || el.getAttribute('data-href-es'));
    });

    /* Botones del selector */
    document.querySelectorAll('.selector-idioma__btn').forEach(function (b) {
      b.setAttribute('aria-current', b.getAttribute('data-idioma') === idiomaActual ? 'true' : 'false');
    });

    /* Vuelve a pintar lo que se genera por JS */
    pintarNoticias();
    pintarLogros();
    pintarDocumentos();
    pintarNoticiaDetalle();
    pintarEventoDetalle();
    pintarMapaEntidades();
    pintarArchivoDocumentos();
    pintarDirectorio();

    document.dispatchEvent(new CustomEvent('cge:idioma', { detail: { idioma: idiomaActual } }));
  }

  function cambiarIdioma(idioma) {
    try { localStorage.setItem(CLAVE_LS, idioma); } catch (e) { /* noop */ }

    var url = new URL(window.location.href);
    if (idioma === POR_DEFECTO) url.searchParams.delete('lang');
    else url.searchParams.set('lang', idioma);
    history.replaceState(null, '', url);

    aplicarIdioma(idioma);
  }

  /* ========================================================================
     2. Navegación
     ====================================================================== */

  function initNavegacion() {
    var nav   = document.getElementById('nav-principal');
    var boton = document.querySelector('.hamburguesa');
    var velo  = document.querySelector('.velo');
    if (!nav || !boton) return;

    function cerrar() {
      nav.classList.remove('abierto');
      boton.setAttribute('aria-expanded', 'false');
      boton.setAttribute('aria-label', 'Abrir menú');
      document.body.classList.remove('nav-abierto');
      if (velo) { velo.classList.remove('visible'); velo.hidden = true; }
    }

    function abrir() {
      nav.classList.add('abierto');
      boton.setAttribute('aria-expanded', 'true');
      boton.setAttribute('aria-label', 'Cerrar menú');
      document.body.classList.add('nav-abierto');
      if (velo) { velo.hidden = false; requestAnimationFrame(function () { velo.classList.add('visible'); }); }
    }

    boton.addEventListener('click', function () {
      nav.classList.contains('abierto') ? cerrar() : abrir();
    });

    if (velo) velo.addEventListener('click', cerrar);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('abierto')) { cerrar(); boton.focus(); }
    });

    /* Con el visor abierto, + y - hacen zoom y 0 lo devuelve al 100 %. */
    document.addEventListener('keydown', function (e) {
      if (!visorDoc || !visorDoc.hasAttribute('open')) return;
      if (visorDoc.querySelector('[data-visor-opciones]').hidden) return;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); aplicarZoom(1); }
      if (e.key === '-') { e.preventDefault(); aplicarZoom(-1); }
      if (e.key === '0') { e.preventDefault(); visorZoom = 2; visorVista = 'ancho'; pintarEstadoVisor(); }
    });

    /* En móvil, el enlace con submenú despliega en lugar de navegar */
    nav.querySelectorAll('.nav__item--desplegable > .nav__enlace').forEach(function (enlace) {
      enlace.addEventListener('click', function (e) {
        if (window.matchMedia('(max-width: 900px)').matches) {
          e.preventDefault();
          enlace.parentElement.classList.toggle('abierto');
        }
      });
    });

    /* Al pulsar cualquier otro enlace del menú, se cierra */
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        if (!a.parentElement.classList.contains('nav__item--desplegable')) cerrar();
      });
    });

    window.addEventListener('resize', function () {
      if (!window.matchMedia('(max-width: 900px)').matches) cerrar();
    });
  }

  /* Empujón al vídeo de fondo del hero.

     `autoplay muted` basta en condiciones normales, pero no siempre arranca:
     un documento oculto —pestaña en segundo plano, ventana minimizada— no
     reproduce vídeo, y algunos modos de ahorro de datos rechazan el play().
     Cuando eso pasa se queda el primer fotograma congelado y parece que el
     vídeo no está.

     Así que se reintenta cuando la pestaña se hace visible y al primer gesto
     del usuario. Si el play() se rechaza igualmente, queda el `poster`, que
     es una imagen del propio vídeo: el fondo nunca se ve vacío. */
  function initVideoHero() {
    var v = document.querySelector('.hero__video');
    if (!v) return;
    /* Si el sistema pide menos animación, el CSS lo esconde: no se toca. */
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var intentos = 0;
    function arrancar() {
      if (!v.paused || intentos > 6) return;
      intentos++;
      var p = v.play();
      if (p && p.catch) p.catch(function () { /* queda el poster */ });
    }

    arrancar();
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') arrancar();
    });
    window.addEventListener('pageshow', arrancar);
    /* Un gesto cualquiera desbloquea el play en los navegadores que lo piden */
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, arrancar, { once: true, passive: true });
    });
  }

  function initCabeceraFija() {
    var cabecera = document.querySelector('.cabecera');
    if (!cabecera) return;
    var ultimo = -1;

    function comprobar() {
      var fija = window.scrollY > 8;
      if (fija !== ultimo) {
        cabecera.classList.toggle('esta-fija', fija);
        ultimo = fija;
      }
    }
    comprobar();
    window.addEventListener('scroll', comprobar, { passive: true });
  }

  /* ========================================================================
     3. Acordeón
     ====================================================================== */

  function initAcordeon() {
    document.querySelectorAll('[data-acordeon] .acordeon__boton').forEach(function (boton) {
      var panel = boton.nextElementSibling;
      if (!panel) return;

      var id = 'panel-' + Math.random().toString(36).slice(2, 9);
      panel.id = id;
      boton.setAttribute('aria-controls', id);

      boton.addEventListener('click', function () {
        var abierto = boton.getAttribute('aria-expanded') === 'true';
        boton.setAttribute('aria-expanded', abierto ? 'false' : 'true');
        panel.setAttribute('data-abierto', abierto ? 'false' : 'true');
      });
    });
  }

  /* ========================================================================
     4. Aparición al hacer scroll
     ====================================================================== */

  function initRevelar() {
    var elementos = document.querySelectorAll('.revelar');
    if (!elementos.length) return;

    if (!('IntersectionObserver' in window)) {
      elementos.forEach(function (el) { el.classList.add('visible'); });
      return;
    }

    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('visible'); obs.unobserve(e.target); }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });

    elementos.forEach(function (el) { obs.observe(el); });
  }

  /* ========================================================================
     5. Noticias
     ====================================================================== */

  var filtroActivo = 'todas';

  function formatearFecha(iso) {
    var loc = { es: 'es-ES', fr: 'fr-FR' }[idiomaActual];
    try {
      return new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'long', year: 'numeric' })
        .format(new Date(iso + 'T00:00:00'));
    } catch (e) { return iso; }
  }

  function tarjetaNoticia(n) {
    var C = window.CGE_CONTENIDO;
    var cat = C.categorias[n.categoria] || {};
    var txt = n[idiomaActual] || n.es;
    var etiqueta = cat[idiomaActual] || cat.es || n.categoria;

    /* Solo se ofrece «leer más» si la ficha tiene cuerpo escrito. Un enlace
       que lleva a una página vacía es peor que no tener enlace. */
    var flecha = '';
    var destino = enlaceNoticia(n);
    if (destino) {
      flecha = '<a class="enlace-flecha" href="' + destino + '">' +
        (traducir('comun.leermas') || 'Leer más') +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>';
    }

    var etiquetaHTML = '<span class="etiqueta ' + (cat.clase || '') + '">' + etiqueta + '</span>';

    return '' +
      '<article class="noticia" data-categoria="' + n.categoria + '">' +
        /* Con portada, la etiqueta y el titular van SOBRE la imagen, con un
           velo oscuro por encima para que se lean: una foto de un acto no
           tiene un sitio previsible donde el texto contraste. Sin portada,
           se queda la banda con el emblema y el titular debajo. */
        (n.portada
          ? '<div class="noticia__portada">' +
              '<img src="' + n.portada + '" alt="" loading="lazy">' +
              '<div class="noticia__sobreimpreso">' +
                '<div class="noticia__meta">' + etiquetaHTML +
                  (n.fecha ? '<time datetime="' + n.fecha + '">' + formatearFecha(n.fecha) + '</time>' : '') +
                  (n.proximo ? '<span class="etiqueta etiqueta--oro">' + (traducir('ev.proximo') || 'Próximo') + '</span>' : '') +
                '</div>' +
                '<h3>' + (destino ? '<a href="' + destino + '">' + txt.titulo + '</a>' : txt.titulo) + '</h3>' +
              '</div>' +
            '</div>' +
            '<div class="noticia__cuerpo">' +
              '<p>' + txt.resumen + '</p>' +
              (flecha ? '<div style="margin-top:auto;padding-top:14px">' + flecha + '</div>' : '') +
            '</div>'
          : '<div class="noticia__media">' +
              '<img src="assets/img/logo-192.png" alt="" width="192" height="192" loading="lazy">' +
            '</div>' +
            '<div class="noticia__cuerpo">' +
              '<div class="noticia__meta">' + etiquetaHTML +
                /* La fecha es opcional: sin ella, no se pinta el <time> */
                (n.fecha
                  ? '<time class="noticia__fecha" datetime="' + n.fecha + '">' + formatearFecha(n.fecha) + '</time>'
                  : '') +
                (n.proximo ? '<span class="etiqueta etiqueta--oro">' + (traducir('ev.proximo') || 'Próximo') + '</span>' : '') +
              '</div>' +
              '<h3>' + (destino ? '<a href="' + destino + '">' + txt.titulo + '</a>' : txt.titulo) + '</h3>' +
              '<p>' + txt.resumen + '</p>' +
              (flecha ? '<div style="margin-top:auto;padding-top:18px">' + flecha + '</div>' : '') +
            '</div>') +
      '</article>';
  }

  /* Devuelve la URL de la noticia, o '' si no hay nada que abrir.
     `enlace` sigue funcionando por si algún día se apunta a algo externo. */
  function enlaceNoticia(n) {
    if (n.enlace) return n.enlace;
    if (n.tipo === 'logro' || !n.id) return '';
    /* Un evento siempre tiene página: aunque no haya cuerpo escrito, hay
       fotos o documentos que enseñar. */
    if (n.tipo === 'evento') return 'evento.html?id=' + encodeURIComponent(n.id);
    var txt = n[idiomaActual] || n.es;
    var cuerpo = txt && txt.cuerpo;
    if (!cuerpo || !cuerpo.length) return '';
    return 'noticia.html?id=' + encodeURIComponent(n.id);
  }

  /* `oculto: true` deja una ficha fuera de la web sin borrarla, para lo que
     todavía no tiene material. Se filtra aquí, en un solo sitio, para que no
     se cuele en la portada, en Actualidad ni en los logros. */
  function visible(n) { return !n.oculto; }

  function soloNoticias(lista) {
    return lista.filter(function (n) { return n.tipo !== 'logro' && visible(n); });
  }

  function pintarNoticias() {
    var C = window.CGE_CONTENIDO;
    if (!C) return;

    /* Se respeta el orden del archivo contenido.js: lo primero de la lista es
       lo primero que se ve. Así no hace falta que todo tenga fecha.
       Los logros se quedan fuera: viven en «El Consejo». */
    var lista = soloNoticias(C.noticias);

    var home = document.querySelector('[data-noticias-home]');
    if (home) home.innerHTML = lista.slice(0, 3).map(tarjetaNoticia).join('');

    var todas = document.querySelector('[data-noticias-todas]');
    if (todas) {
      var filtradas = filtroActivo === 'todas'
        ? lista
        : lista.filter(function (n) { return n.categoria === filtroActivo; });

      todas.innerHTML = filtradas.map(tarjetaNoticia).join('');

      var vacio = document.querySelector('[data-sin-resultados]');
      if (vacio) vacio.hidden = filtradas.length > 0;
    }

    var aviso = document.querySelector('[data-aviso-ejemplo]');
    if (aviso) aviso.hidden = !C.noticiasDeEjemplo;
  }

  /* ========================================================================
     5 pre. Documentos de origen y su visor
     ------------------------------------------------------------------------
     Los documentos se sirven como imágenes por página, no como PDF (ver
     contenido.js → documentos). El visor las muestra en una capa sobre la
     página y se cierra con la ✕, con Escape o pulsando fuera.

     Las imágenes se crean al abrir, no al cargar la página: son 35 y pesan
     4,6 MB en total, así que cargarlas de entrada por si acaso sería
     regalar el ancho de banda de todo el que entre en esta página.
     ====================================================================== */

  var visorDoc = null;      // el <dialog> una vez creado
  var visorFoco = null;     // a quién devolver el foco al cerrar

  /* Zoom y modo de vista del visor.

     El zoom no usa transform: scale() porque entonces la hoja se sale del
     contenedor y el scroll no la alcanza. Se cambia el ANCHO de la hoja, que
     es lo que reflowea de verdad y deja el scroll funcionando. */
  var ZOOMS = [50, 75, 100, 125, 150, 200, 300];
  var visorZoom = 2;        // índice en ZOOMS: 100%
  var visorVista = 'ancho'; // 'ancho' | 'pagina' | 'doble'

  function pintarEstadoVisor() {
    if (!visorDoc) return;
    var hojas = visorDoc.querySelector('.visor__hojas');
    hojas.setAttribute('data-vista', visorVista);
    hojas.style.setProperty('--zoom', ZOOMS[visorZoom] + '%');
    visorDoc.querySelector('[data-visor-nivel]').textContent = ZOOMS[visorZoom] + '%';
    visorDoc.querySelectorAll('[data-vista]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-vista') === visorVista ? 'true' : 'false');
    });
    /* En «página completa» el zoom lo manda la altura, así que los botones
       de ampliar y reducir no pintan nada y se apagan. */
    visorDoc.querySelectorAll('[data-zoom]').forEach(function (b) {
      b.disabled = visorVista === 'pagina';
    });
  }

  function aplicarZoom(delta) {
    visorZoom = Math.max(0, Math.min(ZOOMS.length - 1, visorZoom + delta));
    if (visorVista === 'pagina') visorVista = 'ancho';
    pintarEstadoVisor();
  }

  function aplicarVista(v) {
    visorVista = v;
    if (v === 'pagina' || v === 'doble') visorZoom = 2;
    pintarEstadoVisor();
  }

  function formatearFechaDoc(f) {
    if (!f) return '';
    var partes = f.split('-');
    var meses = idiomaActual === 'fr'
      ? ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre']
      : ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
    var mes = meses[parseInt(partes[1], 10) - 1] || '';
    /* Algunos documentos solo llevan mes y año: no se inventa un día. */
    if (partes.length < 3) return mes + ' ' + partes[0];
    var dia = partes[2].replace(/^0/, '');
    /* En francés la fecha no lleva preposiciones: «25 août 2023», no
       «25 de août de 2023», que es como salía al calcar el español. */
    return idiomaActual === 'fr'
      ? dia + ' ' + mes + ' ' + partes[0]
      : dia + ' de ' + mes + ' de ' + partes[0];
  }

  /* La fuente casi siempre es la misma en los dos idiomas (MATD, MAEIAGE,
     CGE-ES). Solo la Embajada cambia, así que lleva `fuenteFr`. */
  function fuenteDe(d) {
    return (idiomaActual === 'fr' && d.fuenteFr) ? d.fuenteFr : d.fuente;
  }

  function pintarDocumentos() {
    var caja = document.querySelector('[data-documentos]');
    if (!caja) return;

    /* Solo los de origen. Los documentos de los eventos están en el mismo
       array, pero se ven en la página de su evento: aquí desordenaban una
       lista que es la de los papeles que amparan la creación del Consejo. */
    var lista = ((window.CGE_CONTENIDO && window.CGE_CONTENIDO.documentos) || [])
      .filter(function (d) { return d.origen; });
    if (!lista.length) { caja.innerHTML = ''; return; }

    /* En «El Consejo» van en rejilla, para ver los diez de un vistazo. En la
       página de un evento son uno o tres y se quedan en lista. */
    var enRejilla = caja.hasAttribute('data-documentos');

    /* El contador del resumen: plegado y sin número, nadie lo abre. */
    var cuenta = document.querySelector('[data-documentos-cuenta]');
    if (cuenta) cuenta.textContent = '(' + lista.length + ')';

    caja.innerHTML = '<ul class="docs' + (enRejilla ? ' docs--rejilla' : '') + '">' + lista.map(function (d) {
      var titulo = d[idiomaActual] || d.es;
      var hojas = d.paginas + ' ' + (d.paginas === 1
        ? (traducir('doc.pagina') || 'página')
        : (traducir('doc.paginas') || 'páginas'));
      return '' +
        '<li>' +
          '<button class="docs__item" type="button" data-abrir-doc="' + d.id + '">' +
            '<span class="docs__icono" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>' +
            '</span>' +
            '<span class="docs__texto">' +
              '<span class="docs__titulo">' + titulo + '</span>' +
              '<span class="docs__meta">' + fuenteDe(d) + ' · ' + formatearFechaDoc(d.fecha) + ' · ' + hojas + '</span>' +
            '</span>' +
          '</button>' +
        '</li>';
    }).join('') + '</ul>';
  }

  function crearVisor() {
    if (visorDoc) return visorDoc;
    var d = document.createElement('dialog');
    d.className = 'visor';
    d.innerHTML =
      '<div class="visor__barra">' +
        '<div class="visor__titulo"></div>' +
        '<div class="visor__opciones" data-visor-opciones>' +
          '<button class="visor__op" type="button" data-zoom="-1" aria-label="' + (traducir('vis.menos') || 'Reducir') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h14"/></svg>' +
          '</button>' +
          '<span class="visor__nivel" data-visor-nivel>100%</span>' +
          '<button class="visor__op" type="button" data-zoom="1" aria-label="' + (traducir('vis.mas') || 'Ampliar') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>' +
          '</button>' +
          '<span class="visor__sep" aria-hidden="true"></span>' +
          '<button class="visor__op visor__op--txt" type="button" data-vista="ancho">' +
            (traducir('vis.ancho') || 'Ajustar al ancho') + '</button>' +
          '<button class="visor__op visor__op--txt" type="button" data-vista="pagina">' +
            (traducir('vis.pagina') || 'Página completa') + '</button>' +
          '<button class="visor__op visor__op--txt" type="button" data-vista="doble">' +
            (traducir('vis.doble') || 'Dos columnas') + '</button>' +
        '</div>' +
        '<button class="visor__cerrar" type="button" aria-label="Cerrar">&times;</button>' +
      '</div>' +
      '<div class="visor__hojas"></div>';
    document.body.appendChild(d);

    d.querySelector('.visor__cerrar').addEventListener('click', function () { cerrarVisor(); });

    d.querySelector('[data-visor-opciones]').addEventListener('click', function (e) {
      var z = e.target.closest('[data-zoom]');
      if (z) { aplicarZoom(parseInt(z.getAttribute('data-zoom'), 10)); return; }
      var v = e.target.closest('[data-vista]');
      if (v) aplicarVista(v.getAttribute('data-vista'));
    });
    /* Pulsar el fondo cierra. Se compara con el propio <dialog> porque el
       ::backdrop no recibe eventos: el click de fuera aterriza en él. */
    d.addEventListener('click', function (e) { if (e.target === d) cerrarVisor(); });
    d.addEventListener('cancel', function (e) { e.preventDefault(); cerrarVisor(); });
    visorDoc = d;
    return d;
  }

  function abrirVisor(id) {
    var lista = (window.CGE_CONTENIDO && window.CGE_CONTENIDO.documentos) || [];
    var doc = lista.filter(function (x) { return x.id === id; })[0];
    if (!doc) return;

    var d = crearVisor();
    var titulo = doc[idiomaActual] || doc.es;

    d.querySelector('.visor__titulo').innerHTML =
      '<strong>' + titulo + '</strong>' +
      '<span>' + fuenteDe(doc) + ' · ' + formatearFechaDoc(doc.fecha) + '</span>';

    var hojas = '';
    for (var i = 1; i <= doc.paginas; i++) {
      hojas += '<figure><img src="assets/img/docs/' + doc.id + '-' + i + '.webp"' +
               ' alt="' + titulo + ' — ' + (traducir('doc.pagina') || 'página') + ' ' + i + '"' +
               ' loading="' + (i === 1 ? 'eager' : 'lazy') + '" draggable="false">' +
               '<figcaption>' + i + ' / ' + doc.paginas + '</figcaption></figure>';
    }
    d.classList.remove('visor--foto');
    d.querySelector('.visor__hojas').className = 'visor__hojas';
    d.querySelector('.visor__hojas').innerHTML = hojas;
    d.querySelector('.visor__hojas').scrollTop = 0;

    /* El CSS le da a cada hoja el hueco de un A4 para que no midan cero
       antes de cargar. Una vez cargada, se le quita y vale la proporción
       real del archivo, que no siempre es A4. */
    d.querySelectorAll('.visor__hojas img').forEach(function (img) {
      if (img.complete && img.naturalWidth) { img.style.aspectRatio = 'auto'; return; }
      img.addEventListener('load', function () { img.style.aspectRatio = 'auto'; }, { once: true });
    });
    d.querySelector('[data-visor-opciones]').hidden = false;
    visorZoom = 2; visorVista = 'ancho';
    pintarEstadoVisor();

    visorFoco = document.activeElement;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    document.body.classList.add('visor-abierto');
    d.querySelector('.visor__cerrar').focus();
  }

  /* El mismo <dialog> se reutiliza para ampliar una foto del carrusel: es
     la misma capa, la misma ✕ y el mismo Escape. */
  /* Pide pantalla completa de verdad, no solo un modal que ocupa el
     hueco. Puede fallar —algunos navegadores lo niegan si no viene de un
     gesto, y en iPhone no existe para elementos que no sean vídeo—, así
     que si falla no pasa nada: queda el modal, que ya cubre la pantalla. */
  function aPantallaCompleta(el) {
    var f = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!f) return;
    try {
      var r = f.call(el);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* se queda en modal */ }
  }

  function salirDePantallaCompleta() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) return;
    var s = document.exitFullscreen || document.webkitExitFullscreen;
    if (!s) return;
    try {
      var r = s.call(document);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* nada */ }
  }

  function abrirFoto(src, alt, pos) {
    var d = crearVisor();
    /* Una foto se abre LIMPIA: sin título ni pie. El texto descriptivo
       sigue en el alt de la imagen, que es donde le sirve a quien usa un
       lector de pantalla, pero no se pinta encima de la foto. */
    d.querySelector('.visor__titulo').innerHTML = '';
    /* Para una foto suelta la barra no tiene sentido: no hay páginas ni
       columnas, y el navegador ya deja ampliarla. */
    d.querySelector('[data-visor-opciones]').hidden = true;
    d.querySelector('.visor__hojas').className = 'visor__hojas visor__hojas--foto';
    d.querySelector('.visor__hojas').innerHTML =
      '<figure><img src="' + src + '" alt="' + (alt || '') + '" draggable="false"></figure>';
    visorFoco = document.activeElement;
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    document.body.classList.add('visor-abierto');
    d.classList.add('visor--foto');
    aPantallaCompleta(d);
    d.querySelector('.visor__cerrar').focus();
  }

  function cerrarVisor() {
    salirDePantallaCompleta();
    if (visorDoc) visorDoc.classList.remove('visor--foto');
    if (!visorDoc) return;
    if (typeof visorDoc.close === 'function') visorDoc.close(); else visorDoc.removeAttribute('open');
    document.body.classList.remove('visor-abierto');
    /* Se vacía al cerrar para que el navegador suelte las imágenes. */
    visorDoc.querySelector('.visor__hojas').innerHTML = '';
    if (visorFoco && visorFoco.focus) visorFoco.focus();
  }

  function initDocumentos() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-abrir-doc]');
      if (b) { e.preventDefault(); abrirVisor(b.getAttribute('data-abrir-doc')); }
    });
  }

  /* ========================================================================
     5 quater. Página de un evento (evento.html?id=...)
     ------------------------------------------------------------------------
     Una plantilla que se rellena con el evento que pida la URL: cabecera con
     la portada, el texto, el carrusel de fotos y los documentos, que se
     abren en el mismo visor que los de origen.
     ====================================================================== */

  var carrusel = { fotos: [], i: 0, titulo: '' };

  function pintarCarrusel() {
    var caja = document.querySelector('[data-carrusel]');
    if (!caja || !carrusel.fotos.length) return;
    var total = carrusel.fotos.length;
    var i = carrusel.i;
    caja.querySelector('.carrusel__imagen img').src = carrusel.fotos[i];
    caja.querySelector('.carrusel__cuenta').textContent = (i + 1) + ' / ' + total;
    /* Con una sola foto no hay nada que pasar: se esconden las flechas. */
    caja.querySelectorAll('.carrusel__paso').forEach(function (b) { b.hidden = total < 2; });
    var puntos = caja.querySelector('.carrusel__puntos');
    if (puntos) {
      puntos.innerHTML = total < 2 ? '' : carrusel.fotos.map(function (_, k) {
        return '<button type="button" class="carrusel__punto' + (k === i ? ' es-actual' : '') +
               '" data-ir="' + k + '" aria-label="' + (k + 1) + '"></button>';
      }).join('');
    }
  }

  function moverCarrusel(delta) {
    var total = carrusel.fotos.length;
    if (!total) return;
    carrusel.i = (carrusel.i + delta + total) % total;
    pintarCarrusel();
  }

  function pintarEventoDetalle() {
    var caja = document.querySelector('[data-evento-detalle]');
    if (!caja) return;

    var C = window.CGE_CONTENIDO;
    var id = new URLSearchParams(window.location.search).get('id');
    var ev = ((C && C.noticias) || []).filter(function (x) {
      return x.id === id && x.tipo === 'evento' && visible(x);
    })[0];

    if (!ev) {
      caja.innerHTML =
        '<div class="panel-nota">' +
          '<strong>' + (traducir('ev.nohay.t') || 'No encontramos ese evento') + '</strong>' +
          '<span>' + (traducir('ev.nohay.p') || 'Puede que el enlace esté mal escrito o que ya no esté publicado.') + '</span>' +
        '</div>' +
        '<p style="margin-top:22px"><a class="btn btn--primario" href="actualidad.html">' +
          (traducir('noti.volver') || 'Volver a Actualidad') + '</a></p>';
      document.title = (traducir('ev.nohay.t') || 'Evento no encontrado') + ' · CGE-ES';
      return;
    }

    var txt = ev[idiomaActual] || ev.es;
    var cat = (C.categorias && C.categorias[ev.categoria]) || {};
    var etiqueta = cat[idiomaActual] || cat.es || ev.categoria;

    var meta = '<span class="etiqueta ' + (cat.clase || '') + '">' + etiqueta + '</span>';
    if (ev.fecha) meta += '<time datetime="' + ev.fecha + '">' + formatearFecha(ev.fecha) + '</time>';
    if (ev.proximo) meta += '<span class="etiqueta etiqueta--oro">' + (traducir('ev.proximo') || 'Próximo') + '</span>';

    var html = '';

    /* Cabecera. Con portada va sobre la foto con velo; sin ella, sobre el
       fondo navy de siempre, que es lo que hay cuando no hay fotos. */
    html += '<header class="ev-cabecera' + (ev.portada ? ' ev-cabecera--foto' : '') + '"' +
      (ev.portada ? ' style="background-image:url(' + ev.portada + ')"' : '') + '>' +
      '<div class="ev-cabecera__inner">' +
        '<div class="ev-cabecera__meta">' + meta + '</div>' +
        '<h1>' + txt.titulo + '</h1>' +
        '<p>' + txt.resumen + '</p>' +
      '</div>' +
    '</header>';

    html += '<div class="ev-cuerpo">';

    var cuerpo = (txt.cuerpo || []);
    if (cuerpo.length) {
      html += cuerpo.map(function (par) { return '<p>' + par + '</p>'; }).join('');
    }

    /* Vídeo. `preload="none"`: no se descargan los 4,9 MB hasta que alguien
       le da al play. El poster es una imagen de 28 KB. */
    if (ev.video) {
      html += '<section class="ev-video">' +
        '<h2 class="ev-subtitulo">' + (traducir('ev.video') || 'Vídeo') + '</h2>' +
        '<video controls preload="none" playsinline' +
          (ev.videoPoster ? ' poster="' + ev.videoPoster + '"' : '') + '>' +
          '<source src="' + ev.video + '" type="video/mp4">' +
        '</video>' +
      '</section>';
    }

    /* Carrusel */
    if (ev.fotos && ev.fotos.length) {
      html += '<section class="carrusel" data-carrusel aria-roledescription="carrusel">' +
        '<h2 class="ev-subtitulo">' + (traducir('ev.fotos') || 'Imágenes') + '</h2>' +
        '<div class="carrusel__marco">' +
          '<button class="carrusel__paso carrusel__paso--atras" type="button" data-carrusel-paso="-1"' +
            ' aria-label="' + (traducir('ev.anterior') || 'Anterior') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>' +
          '</button>' +
          '<button class="carrusel__imagen" type="button" data-ampliar' +
            ' aria-label="' + (traducir('ev.ampliar') || 'Ampliar') + '">' +
            '<img src="" alt="' + txt.titulo + '" draggable="false">' +
          '</button>' +
          '<button class="carrusel__paso carrusel__paso--adelante" type="button" data-carrusel-paso="1"' +
            ' aria-label="' + (traducir('ev.siguiente') || 'Siguiente') + '">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>' +
          '</button>' +
          '<span class="carrusel__cuenta"></span>' +
        '</div>' +
        '<div class="carrusel__puntos"></div>' +
      '</section>';
    }

    /* Documentos del evento, en el visor de siempre */
    var docsEv = (ev.documentos || []).map(function (did) {
      return ((C.documentos || []).filter(function (d) { return d.id === did; })[0]);
    }).filter(Boolean);

    if (docsEv.length) {
      html += '<section class="ev-docs">' +
        '<h2 class="ev-subtitulo">' + (traducir('ev.docs') || 'Documentos de referencia') + '</h2>' +
        '<ul class="docs">' + docsEv.map(function (d) {
          var titulo = d[idiomaActual] || d.es;
          var hojas = d.paginas + ' ' + (d.paginas === 1
            ? (traducir('doc.pagina') || 'página')
            : (traducir('doc.paginas') || 'páginas'));
          return '<li><button class="docs__item" type="button" data-abrir-doc="' + d.id + '">' +
            '<span class="docs__icono" aria-hidden="true">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>' +
            '</span>' +
            '<span class="docs__texto">' +
              '<span class="docs__titulo">' + titulo + '</span>' +
              '<span class="docs__meta">' + fuenteDe(d) + ' · ' + formatearFechaDoc(d.fecha) + ' · ' + hojas + '</span>' +
            '</span>' +
          '</button></li>';
        }).join('') + '</ul>' +
      '</section>';
    }

    /* Paso de un evento a otro por orden cronológico. El array de
       contenido va del más reciente al más antiguo, así que «anterior en
       el tiempo» es el siguiente del array. Se cuentan solo los visibles:
       una ficha oculta no puede ser el destino de una flecha. */
    var serie = ((C && C.noticias) || []).filter(function (x) {
      return x.tipo === 'evento' && visible(x);
    }).slice().sort(function (a, b) { return (b.fecha || '').localeCompare(a.fecha || ''); });
    var pos = serie.map(function (x) { return x.id; }).indexOf(ev.id);
    var masAntiguo = serie[pos + 1];
    var masNuevo   = serie[pos - 1];

    html += '<nav class="ev-paso" aria-label="' +
      (traducir('ev.paso.nav') || 'Navegación entre eventos') + '">';
    html += masAntiguo
      ? '<a class="ev-paso__a" href="evento.html?id=' + masAntiguo.id + '">' +
          '<span class="ev-paso__flecha" aria-hidden="true">&#8592;</span>' +
          '<span class="ev-paso__texto"><span class="ev-paso__et">' +
            (traducir('ev.paso.ant') || 'Evento anterior') + '</span>' +
          '<span class="ev-paso__tit">' +
            ((masAntiguo[idiomaActual] || masAntiguo.es).titulo) + '</span></span></a>'
      : '<span></span>';
    html += masNuevo
      ? '<a class="ev-paso__a ev-paso__a--der" href="evento.html?id=' + masNuevo.id + '">' +
          '<span class="ev-paso__texto"><span class="ev-paso__et">' +
            (traducir('ev.paso.sig') || 'Evento siguiente') + '</span>' +
          '<span class="ev-paso__tit">' +
            ((masNuevo[idiomaActual] || masNuevo.es).titulo) + '</span></span>' +
          '<span class="ev-paso__flecha" aria-hidden="true">&#8594;</span></a>'
      : '<span></span>';
    html += '</nav>';

    html += '<p class="noticia-detalle__volver"><a class="enlace-flecha" href="actualidad.html">' +
      (traducir('noti.volver') || 'Volver a Actualidad') + '</a></p>';
    html += '</div>';

    caja.innerHTML = html;

    carrusel = { fotos: (ev.fotos || []).slice(), i: 0, titulo: txt.titulo };
    pintarCarrusel();

    document.title = txt.titulo + ' · CGE-ES';
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', txt.resumen);
  }

  function initEvento() {
    /* Pulsar el vídeo lo pone a pantalla completa y lo arranca. Los
       controles propios del navegador siguen funcionando: el clic en la
       barra de controles no llega hasta aquí. */
    document.addEventListener('click', function (e) {
      var vid = e.target.closest('.ev-video video');
      if (vid) {
        aPantallaCompleta(vid);
        if (vid.paused) { var p = vid.play(); if (p && p.catch) p.catch(function () {}); }
      }
    });

    document.addEventListener('click', function (e) {
      var paso = e.target.closest('[data-carrusel-paso]');
      if (paso) { moverCarrusel(parseInt(paso.getAttribute('data-carrusel-paso'), 10)); return; }
      var punto = e.target.closest('[data-ir]');
      if (punto) { carrusel.i = parseInt(punto.getAttribute('data-ir'), 10); pintarCarrusel(); return; }
      /* El cartel de la Fiesta se amplía en el mismo visor, para poder
         escanear el QR desde la pantalla. */
      /* Vale para el cartel de la Fiesta y para cualquier otra foto suelta
         que quiera poder ampliarse: la del grupo en «El Consejo», por
         ejemplo, que tiene veinte caras y se agradece verla grande. */
      var cartel = e.target.closest('[data-ampliar-cartel], [data-ampliar-imagen]');
      if (cartel) {
        var img = cartel.querySelector('img');
        abrirFoto(img.getAttribute('src'), img.getAttribute('alt') || '');
        return;
      }
      var ampliar = e.target.closest('[data-ampliar]');
      if (ampliar && carrusel.fotos.length) {
        abrirFoto(carrusel.fotos[carrusel.i], carrusel.titulo,
                  (carrusel.i + 1) + ' / ' + carrusel.fotos.length);
      }
    });

    /* Flechas del teclado, pero solo si el visor está cerrado: con él
       abierto las flechas son para desplazar la imagen. */
    document.addEventListener('keydown', function (e) {
      if (!carrusel.fotos.length) return;
      if (visorDoc && visorDoc.hasAttribute('open')) return;
      if (e.key === 'ArrowLeft') moverCarrusel(-1);
      if (e.key === 'ArrowRight') moverCarrusel(1);
    });
  }

  /* ========================================================================
     5 bis. Logros
     ------------------------------------------------------------------------
     Las fichas con tipo: 'logro' de contenido.js. No se abren: son cortas
     a propósito, para que la lista se lea de un vistazo.
     ====================================================================== */

  function pintarLogros() {
    var caja = document.querySelector('[data-logros]');
    if (!caja) return;

    var C = window.CGE_CONTENIDO;
    var lista = ((C && C.noticias) || []).filter(function (n) { return n.tipo === 'logro' && visible(n); });

    if (!lista.length) { caja.innerHTML = ''; return; }

    /* Dos marcas distintas: el tick es para lo conseguido, la estrella para
       los actos y los hitos. Meterlo todo bajo el mismo tick daba a entender
       que todo son logros, y no lo es. */
    var MARCA = {
      logro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
      acto:  '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="m12 3 2.6 5.6 6.1.8-4.5 4.2 1.2 6.1L12 16.8 6.6 19.7l1.2-6.1L3.3 9.4l6.1-.8z"/></svg>'
    };

    function insignia(n, grande) {
      var txt = n[idiomaActual] || n.es;
      var cat = (C.categorias && C.categorias[n.categoria]) || {};
      var etiqueta = cat[idiomaActual] || cat.es || n.categoria;
      var clase = n.clase === 'acto' ? 'acto' : 'logro';
      return '' +
        '<article class="insignia insignia--' + clase + (grande ? ' insignia--destacada' : '') + ' revelar">' +
          '<span class="insignia__marca" aria-hidden="true">' + (MARCA[clase] || MARCA.logro) + '</span>' +
          '<div class="insignia__cuerpo">' +
            '<div class="insignia__meta">' +
              '<span class="etiqueta ' + (cat.clase || '') + '">' + etiqueta + '</span>' +
              (n.fecha ? '<time datetime="' + n.fecha + '">' + formatearFecha(n.fecha) + '</time>' : '') +
            '</div>' +
            '<h3>' + txt.titulo + '</h3>' +
            '<p>' + txt.resumen + '</p>' +
          '</div>' +
        '</article>';
    }

    var destacado = lista.filter(function (n) { return n.destacado; })[0];
    var resto = lista.filter(function (n) { return n !== destacado; });

    caja.innerHTML =
      (destacado ? insignia(destacado, true) : '') +
      (resto.length ? '<div class="insignias">' + resto.map(function (n) {
        return insignia(n, false);
      }).join('') + '</div>' : '');
  }

  /* ========================================================================
     5 ter. Noticia completa (noticia.html?id=...)
     ------------------------------------------------------------------------
     No hay generador de sitio: la página es una sola plantilla que se
     rellena con la ficha que pida la URL. Si el id no existe o la ficha no
     tiene cuerpo, se avisa y se ofrece volver a Actualidad en lugar de
     dejar la página en blanco.
     ====================================================================== */

  function pintarNoticiaDetalle() {
    var caja = document.querySelector('[data-noticia-detalle]');
    if (!caja) return;

    var C = window.CGE_CONTENIDO;
    var id = new URLSearchParams(window.location.search).get('id');
    var n = ((C && C.noticias) || []).filter(function (x) {
      return x.id === id && x.tipo !== 'logro' && visible(x);
    })[0];

    var txt = n && (n[idiomaActual] || n.es);
    var cuerpo = txt && txt.cuerpo;

    if (!n || !cuerpo || !cuerpo.length) {
      caja.innerHTML =
        '<div class="panel-nota">' +
          '<strong>' + (traducir('noti.nohay.t') || 'No encontramos esa noticia') + '</strong>' +
          '<span>' + (traducir('noti.nohay.p') || 'Puede que el enlace esté mal escrito o que la noticia ya no esté publicada.') + '</span>' +
        '</div>' +
        '<p style="margin-top:24px"><a class="btn btn--primario" href="actualidad.html">' +
          (traducir('noti.volver') || 'Volver a Actualidad') + '</a></p>';
      document.title = (traducir('noti.nohay.t') || 'Noticia no encontrada') + ' · CGE-ES';
      return;
    }

    var cat = (C.categorias && C.categorias[n.categoria]) || {};
    var etiqueta = cat[idiomaActual] || cat.es || n.categoria;

    var meta = '<span class="etiqueta ' + (cat.clase || '') + '">' + etiqueta + '</span>';
    if (n.fecha) meta += '<time datetime="' + n.fecha + '">' + formatearFecha(n.fecha) + '</time>';
    if (n.autor) meta += '<span class="noticia-detalle__autor">' + n.autor + '</span>';

    var fotos = n.fotos || [];
    var portada = fotos.length
      ? '<figure class="noticia-detalle__portada"><img src="' + fotos[0] + '" alt=""></figure>'
      : '';
    var galeria = fotos.length > 1
      ? '<div class="noticia-detalle__galeria">' + fotos.slice(1).map(function (f) {
          return '<figure><img src="' + f + '" alt="" loading="lazy"></figure>';
        }).join('') + '</div>'
      : '';

    caja.innerHTML =
      '<div class="noticia-detalle__meta">' + meta + '</div>' +
      '<h1>' + txt.titulo + '</h1>' +
      '<p class="entradilla">' + txt.resumen + '</p>' +
      portada +
      cuerpo.map(function (par) { return '<p>' + par + '</p>'; }).join('') +
      galeria +
      '<p class="noticia-detalle__volver"><a class="enlace-flecha" href="actualidad.html">' +
        (traducir('noti.volver') || 'Volver a Actualidad') + '</a></p>';

    document.title = txt.titulo + ' · CGE-ES';
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', txt.resumen);
  }

  /* ========================================================================
     5 bis. Repertorio de asociaciones federadas
     ====================================================================== */


  /* ── El mapa de España ─────────────────────────────────────────────
     Las fronteras las trae assets/js/mapa-ccaa.js, que genera
     dev/generar-mapa-ccaa.py a partir de un GeoJSON público. Aquí solo se
     pinta y se le pone el número encima.

     Antes esto era un mosaico de casillas cuadradas puestas con la forma
     aproximada de España. Funcionaba, pero obligaba a leer abreviaturas:
     con las fronteras de verdad la comunidad se reconoce sin leer nada.

     El mapa lo usan dos sitios:
       · el de entidades, donde cada comunidad se puede pulsar para
         filtrar el listado;
       · el de población del INE, que es solo de lectura.

     Dos decisiones que conviene conocer antes de tocarlo:

     · LA CIFRA. Va dentro de la comunidad cuando cabe, y cuando no cabe
       sale fuera con una línea que la une a su sitio. Si cabe o no se
       calcula de verdad: mapa-ccaa.js trae, para cada comunidad, cuánto
       hueco hay alrededor del punto donde iría, y aquí se compara con lo
       que ocupa el número. Por eso una cifra de dos dígitos cabe en
       Cantabria y una de cuatro no.

     · EL COLOR. Cuatro tonos del azul de la carta, del más claro al
       propio azul, y nada más: así el mapa se lee de un vistazo sin
       inventar colores nuevos. Los dos claros llevan la cifra en azul y
       los dos oscuros en blanco; esas cuatro parejas se midieron y todas
       pasan de 5:1 de contraste. Si se añade un tono hay que volver a
       medirlo. */

  var comunidadElegida = '';

  /* Los miles, separados como toca en cada idioma: en español «11.162» y
     en francés «11 162». No es un capricho tipográfico: un francés que lee
     «11.162» entiende once coma ciento sesenta y dos.

     Y sí, en español 1434 va sin punto: la norma solo agrupa a partir de
     cinco cifras. Lo hace toLocaleString solo. */
  function cifra(n) {
    return Number(n).toLocaleString(idiomaActual === 'fr' ? 'fr-FR' : 'es-ES');
  }

  /* Cuánto ocupa el número, a ojo de buen cubero pero suficiente: el
     ancho de un dígito de la Montserrat en negrita ronda el 0,58 del
     cuerpo. Se devuelve el radio que necesitaría para caber. */
  function huecoQuePide(texto, cuerpo) {
    var ancho = String(texto).length * 0.58 * cuerpo;
    var alto = cuerpo * 0.72;
    return Math.sqrt(ancho * ancho + alto * alto) / 2 + 3;
  }

  function nivelDeColor(n, tope) {
    if (!n) return 0;
    if (!tope) return 1;
    var t = n / tope;
    return t > 0.75 ? 4 : t > 0.5 ? 3 : t > 0.25 ? 2 : 1;
  }

  /* Cómo se lee en alto «Aragón: 8». Va con su singular: «1 entidades» en
     el texto alternativo de un mapa queda fatal, y en francés además hay
     que concordar. */
  function cuentaConPalabra(n, clave) {
    return cifra(n) + ' ' + (traducir(clave + (n === 1 ? '.uno' : '.varios')) ||
      (n === 1 ? 'entidad' : 'entidades'));
  }

  /* op.pulsable  cada comunidad es un botón que filtra el listado
     op.cifras    escribe el número encima del mapa
     op.cuenta    clave de i18n con la que se nombra el dato en voz alta */
  function dibujarMapa(cuentaDe, op) {
    op = op || {};
    var M = window.CGE_MAPA;
    if (!M) return '';

    var datos = M.ccaa.map(function (c) {
      return { c: c, n: cuentaDe(c.n) || 0 };
    });
    var tope = datos.reduce(function (m, d) { return Math.max(m, d.n); }, 0);

    var CUERPO = 30;
    var zonas = '', cifras = '';

    datos.forEach(function (d) {
      var c = d.c, n = d.n;
      var nivel = nivelDeColor(n, tope);
      var etiqueta = cifra(n);
      var elegida = op.pulsable && mismaComunidad(comunidadElegida, c.n);
      var pulsable = op.pulsable && n > 0;
      var nombrado = c.n + ': ' + cuentaConPalabra(n, op.cuenta);

      /* Ceuta y Melilla son dos manchas de un píxel: se dibujan como un
         punto, y encima lleva un círculo invisible bastante más grande
         para que se puedan pulsar con el dedo. */
      var minuscula = c.r < 4;
      var mando = (pulsable
        ? ' data-comunidad="' + c.n + '" role="button" tabindex="0"' +
          ' aria-pressed="' + (elegida ? 'true' : 'false') + '"'
        : '');

      if (minuscula) {
        /* El círculo grande solo recoge el dedo y va sin `data-nivel`: con
           él puesto gana la regla del color —misma especificidad, pero va
           antes— y en vez de ser invisible se pintaba como un pegote del
           tamaño de media provincia. */
        zonas += '<circle class="mapa-ccaa__punto" data-nivel="' + nivel + '"' +
                 ' cx="' + c.x + '" cy="' + c.y + '" r="9"></circle>' +
                 '<circle class="mapa-ccaa__zona mapa-ccaa__zona--punto' +
                 (elegida ? ' es-actual' : '') + '"' + mando +
                 ' cx="' + c.x + '" cy="' + c.y + '" r="26">' +
                 '<title>' + nombrado + '</title></circle>';
      } else {
        zonas += '<path class="mapa-ccaa__zona' + (elegida ? ' es-actual' : '') + '"' +
                 ' data-nivel="' + nivel + '"' + mando + ' d="' + c.d + '">' +
                 '<title>' + nombrado + '</title></path>';
      }

      if (!op.cifras) return;

      /* Dentro si cabe; si no, fuera con su línea. Las minúsculas van
         siempre fuera, y las de fuera llevan la abreviatura delante:
         una cifra suelta en mitad del mar no dice de quién es. */
      if (!minuscula && huecoQuePide(etiqueta, CUERPO) <= c.r) {
        cifras += '<text class="mapa-ccaa__cifra' + (elegida ? ' es-actual' : '') +
          '" data-nivel="' + nivel + '"' +
          ' x="' + c.x + '" y="' + c.y + '">' + etiqueta + '</text>';
      } else {
        var texto = c.a + ' ' + etiqueta;
        var ancho = texto.length * 0.58 * 24 + 16;
        cifras +=
          '<line class="mapa-ccaa__hilo" x1="' + c.x + '" y1="' + c.y +
            '" x2="' + c.fx + '" y2="' + c.fy + '"></line>' +
          '<rect class="mapa-ccaa__globo" x="' + (c.fx - ancho / 2) + '" y="' + (c.fy - 17) +
            '" width="' + ancho + '" height="34" rx="17"></rect>' +
          '<text class="mapa-ccaa__cifra mapa-ccaa__cifra--fuera" x="' + c.fx + '" y="' + c.fy + '">' +
            texto + '</text>';
      }
    });

    var r = M.recuadroCanarias;
    op.datos = datos;      /* se los queda quien llama, para la lista */
    op.tope = tope;
    return '<svg class="mapa-ccaa__svg" viewBox="' + M.viewBox + '" role="img"' +
      ' aria-label="' + (op.alt || '') + '">' +
      '<g class="mapa-ccaa__zonas">' + zonas + '</g>' +
      '<rect class="mapa-ccaa__inset" x="' + r.x + '" y="' + r.y +
        '" width="' + r.ancho + '" height="' + r.alto + '" rx="4"></rect>' +
      '<g class="mapa-ccaa__cifras">' + cifras + '</g>' +
    '</svg>';
  }

  /* La tabla de comunidades, debajo del mapa: cuántas entidades hay en cada
     una y cuánta población guineana vive en ella según el INE.

     Las dos cifras van juntas a propósito. Es la comparación que el Consejo
     necesita: dónde hay comunidad pero todavía no hay entidad que la
     represente. En dos tablas separadas había que ir y venir con el dedo
     para compararlas.

     Y no es un adorno del mapa ni una repetición: en un móvil el dibujo
     mide unos 330 píxeles de ancho, y a esa escala una cifra escrita encima
     se queda en diez píxeles de alto. Por eso en pantalla estrecha las
     cifras del mapa se ocultan y es la tabla la que lleva el dato. De paso
     resuelve dos cosas más: se pulsa con el dedo sin tener que acertar en
     La Rioja, y es por donde un lector de pantalla recorre el mapa.

     El nombre de la comunidad es el mismo `data-comunidad` que lleva el
     mapa, así que filtra igual sin una línea más de código. */
  function tablaMapa(datos, poblacion) {
    var filas = datos.slice().sort(function (a, b) {
      return b.n - a.n ||
        (poblacion[b.c.n] || 0) - (poblacion[a.c.n] || 0) ||
        a.c.n.localeCompare(b.c.n, 'es');
    }).map(function (d) {
      var elegida = mismaComunidad(comunidadElegida, d.c.n);
      var nombre = d.n
        ? '<button type="button" data-comunidad="' + d.c.n + '"' +
            ' aria-pressed="' + (elegida ? 'true' : 'false') + '"' +
            (elegida ? ' class="es-actual"' : '') + '>' + d.c.n + '</button>'
        : '<span>' + d.c.n + '</span>';
      return '<tr' + (d.n ? '' : ' class="es-vacia"') + '>' +
        '<th scope="row">' + nombre + '</th>' +
        '<td>' + cifra(d.n) + '</td>' +
        '<td>' + (poblacion[d.c.n] === undefined ? '—' : cifra(poblacion[d.c.n])) + '</td>' +
      '</tr>';
    }).join('');

    return '<table class="mapa-ccaa__tabla">' +
      '<thead><tr>' +
        '<th scope="col">' + (traducir('asoc.mapa.col.ca') || 'Comunidad autónoma') + '</th>' +
        '<th scope="col">' + (traducir('asoc.mapa.col.ent') || 'Entidades') + '</th>' +
        '<th scope="col">' + (traducir('asoc.mapa.col.pob') || 'Población guineana') + '</th>' +
      '</tr></thead>' +
      '<tbody>' + filas + '</tbody>' +
    '</table>';
  }

  /* La leyenda de los cuatro tonos. Un mapa de color sin leyenda obliga a
     adivinar, y los tramos salen del dato, no de un número redondo. */
  function leyendaMapa(tope) {
    if (!tope) return '';
    /* Los cortes tienen que ser los mismos que usa nivelDeColor, que
       sube de tono cuando la proporción PASA del cuarto, de la mitad o de
       tres cuartos. Con `ceil` la leyenda decía que el segundo tono
       empezaba en 1021 cuando en el mapa empezaba en 1020. */
    var cortes = [1, Math.floor(tope * 0.25) + 1, Math.floor(tope * 0.5) + 1,
                  Math.floor(tope * 0.75) + 1];
    var html = '<span class="mapa-ccaa__leyenda-cero"><i data-nivel="0"></i>0</span>';
    for (var i = 0; i < 4; i++) {
      var hasta = i < 3 ? cortes[i + 1] - 1 : tope;
      if (cortes[i] > hasta) continue;   /* con pocos datos hay tramos vacíos */
      html += '<span><i data-nivel="' + (i + 1) + '"></i>' +
        (cortes[i] === hasta ? cifra(cortes[i]) : cifra(cortes[i]) + '–' + cifra(hasta)) +
        '</span>';
    }
    return '<div class="mapa-ccaa__leyenda" aria-hidden="true">' + html + '</div>';
  }

  /* Los nombres de la hoja no siempre coinciden letra a letra con los
     oficiales —«Comunidad Valenciana» y «Comunitat Valenciana», por
     ejemplo—, así que se comparan normalizados y por la raíz. */
  function mismaComunidad(a, b) {
    a = normalizar(a || ''); b = normalizar(b || '');
    if (!a || !b) return false;
    return a === b || a.indexOf(b) !== -1 || b.indexOf(a) !== -1;
  }

  /* ── El mapa y la tabla de comunidades ─────────────────────────────
     Un solo bloque con las dos cifras: las entidades inscritas en cada
     comunidad —que es lo que se puede filtrar pulsando el mapa— y la
     población guineana que vive en ella según el INE.

     El año del dato del INE va siempre visible: una cifra de población sin
     año no dice nada, y esta tarda en actualizarse. */
  function pintarMapaEntidades() {
    var caja = document.querySelector('[data-mapa-entidades]');
    if (!caja) return;
    var C = window.CGE_CONTENIDO || {};
    var todas = C.asociaciones || [];
    if (!todas.length) { caja.innerHTML = ''; return; }
    var ine = C.poblacionINE || {};
    var porCa = ine.porCa || {};

    function cuantas(nombre) {
      return todas.filter(function (a) { return mismaComunidad(a.ca, nombre); }).length;
    }

    /* dibujarMapa deja en `op` los datos que ha usado, y con ellos se monta
       la tabla sin volver a contar nada. */
    var op = {
      pulsable: true,
      cifras: true,
      cuenta: 'asoc.mapa.entidad',
      alt: traducir('asoc.mapa.alt') ||
        'Mapa de España con el número de entidades inscritas en cada comunidad autónoma.'
    };

    caja.innerHTML =
      '<div class="mapa-ccaa">' +
        '<div class="mapa-ccaa__cabecera">' +
          '<span class="eyebrow">' +
            (traducir('asoc.mapa.t') || 'Dónde están') + '</span>' +
          '<p>' + (traducir('asoc.mapa.p') ||
            'Entidades por comunidad autónoma. Pulsa una para filtrar el listado.') +
            (porCa && ine.total
              ? ' ' + (traducir('asoc.mapa.ine') ||
                  'La última columna es la población guineana empadronada en cada una, según el INE:') +
                ' <strong>' + cifra(ine.total) + '</strong> ' +
                (traducir('asoc.ine.total') || 'en toda España') + '.'
              : '') +
          '</p>' +
        '</div>' +
        dibujarMapa(cuantas, op) +
        leyendaMapa(op.tope) +
        tablaMapa(op.datos, porCa) +
        '<p class="mapa-ccaa__pie" aria-live="polite">' +
          (comunidadElegida
            ? '<strong>' + comunidadElegida + '</strong>: ' +
              cuentaConPalabra(cuantas(comunidadElegida), 'asoc.mapa.entidad') +
              ' <button type="button" class="btn btn--contorno btn--sm" data-mapa-todas>' +
                (traducir('asoc.mapa.todas') || 'Ver todas') + '</button>'
            : (traducir('asoc.mapa.ayuda') ||
               'Las comunidades sin entidad inscrita aparecen en gris.')) +
        '</p>' +
        (ine.anio
          ? '<p class="mapa-ccaa__fuente">' +
              (traducir('asoc.ine.fuente') || 'Fuente de la población') + ': INE, ' +
              '<a href="' + ine.fuente + '" target="_blank" rel="noopener">' +
                (traducir('asoc.ine.tabla') || 'padrón de población extranjera') + '</a>' +
              ' · ' + (traducir('asoc.ine.datos') || 'datos de') + ' ' + ine.anio +
            '</p>'
          : '') +
      '</div>';
  }

  function initMapaEntidades() {
    /* Las zonas del mapa son botones de verdad —role y tabindex—, pero un
       elemento de SVG no responde solo al teclado: hay que traducir Intro
       y la barra a una pulsación. */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var z = e.target.closest && e.target.closest('.mapa-ccaa__zona[data-comunidad]');
      if (!z) return;
      e.preventDefault();
      z.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    document.addEventListener('click', function (e) {
      var celda = e.target.closest && e.target.closest('[data-comunidad]');
      if (celda) {
        var c = celda.getAttribute('data-comunidad');
        comunidadElegida = mismaComunidad(comunidadElegida, c) ? '' : c;
        pintarMapaEntidades();
        pintarDirectorio();
        return;
      }
      if (e.target.closest('[data-mapa-todas]')) {
        comunidadElegida = '';
        pintarMapaEntidades();
        pintarDirectorio();
      }
    });
  }


  /* ── Archivo de documentos ─────────────────────────────────────────
     La misma lista mirada de dos maneras: por año, que es la cronología,
     y por evento, que es qué papeles sostienen cada acto. Los documentos
     que no cuelgan de ningún evento se agrupan aparte: los diez del
     origen del Consejo y, si quedara alguno suelto, «otros».

     Se reutiliza el visor de siempre: ningún documento se descarga. */
  var vistaDocs = 'anio';

  function itemDoc(d) {
    var titulo = d[idiomaActual] || d.es;
    var hojas = d.paginas + ' ' + (d.paginas === 1
      ? (traducir('doc.pagina') || 'página')
      : (traducir('doc.paginas') || 'páginas'));
    return '<li><button class="docs__item" type="button" data-abrir-doc="' + d.id + '">' +
      '<span class="docs__icono" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg>' +
      '</span>' +
      '<span class="docs__texto">' +
        '<span class="docs__titulo">' + titulo + '</span>' +
        '<span class="docs__meta">' + fuenteDe(d) + ' · ' + formatearFechaDoc(d.fecha) +
          ' · ' + hojas + '</span>' +
      '</span>' +
    '</button></li>';
  }

  function grupoDocs(titulo, docs, enlace, etiquetaEnlace) {
    if (!docs.length) return '';
    return '<section class="archivo__grupo">' +
      '<h2 class="archivo__titulo">' + titulo +
        '<span class="archivo__cuenta">' + docs.length + '</span>' +
        (enlace ? '<a class="archivo__ir" href="' + enlace + '">' +
          (etiquetaEnlace || traducir('docs.ver') || 'Ver el evento') + '</a>' : '') +
      '</h2>' +
      '<ul class="docs docs--rejilla">' + docs.map(itemDoc).join('') + '</ul>' +
    '</section>';
  }

  function pintarArchivoDocumentos() {
    var caja = document.querySelector('[data-archivo-docs]');
    if (!caja) return;
    var C = window.CGE_CONTENIDO || {};
    var docs = (C.documentos || []).slice();
    if (!docs.length) { caja.innerHTML = ''; return; }

    var html = '';

    if (vistaDocs === 'anio') {
      var anios = {};
      docs.forEach(function (d) {
        var a = (d.fecha || '').slice(0, 4) || '—';
        (anios[a] = anios[a] || []).push(d);
      });
      Object.keys(anios).sort().reverse().forEach(function (a) {
        anios[a].sort(function (x, y) { return (y.fecha || '').localeCompare(x.fecha || ''); });
        html += grupoDocs(a, anios[a], '');
      });
    } else {
      var usados = {};
      (C.noticias || []).filter(function (n) {
        return n.tipo === 'evento' && visible(n) && n.documentos && n.documentos.length;
      }).sort(function (a, b) {
        return (b.fecha || '').localeCompare(a.fecha || '');
      }).forEach(function (ev) {
        var suyos = ev.documentos.map(function (id) {
          return docs.filter(function (d) { return d.id === id; })[0];
        }).filter(Boolean);
        suyos.forEach(function (d) { usados[d.id] = true; });
        var txt = ev[idiomaActual] || ev.es;
        html += grupoDocs(txt.titulo, suyos, 'evento.html?id=' + ev.id);
      });

      /* Los del origen van juntos y al final: no cuelgan de un evento,
         son los que amparan la creación del Consejo. */
      var origen = docs.filter(function (d) { return d.origen && !usados[d.id]; });
      origen.forEach(function (d) { usados[d.id] = true; });
      /* Este grupo no es un evento, así que su enlace no dice «ver el
         evento» sino a dónde va de verdad. */
      html += grupoDocs(traducir('docs.origen') || 'Origen del Consejo', origen,
                        'quienes-somos.html#documentos',
                        traducir('docs.ver.consejo') || 'Ver en El Consejo');

      var sueltos = docs.filter(function (d) { return !usados[d.id]; });
      html += grupoDocs(traducir('docs.otros') || 'Otros documentos', sueltos, '');
    }

    caja.innerHTML = html;

    document.querySelectorAll('[data-vista-docs]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-vista-docs') === vistaDocs ? 'true' : 'false');
    });
  }

  function initArchivoDocumentos() {
    if (!document.querySelector('[data-archivo-docs]')) return;
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-vista-docs]');
      if (!b) return;
      vistaDocs = b.getAttribute('data-vista-docs');
      pintarArchivoDocumentos();
    });
  }

  function pintarDirectorio() {
    var caja = document.querySelector('[data-directorio]');
    if (!caja) return;

    var todas = (window.CGE_CONTENIDO && window.CGE_CONTENIDO.asociaciones) || [];
    if (comunidadElegida) {
      todas = todas.filter(function (a) { return mismaComunidad(a.ca, comunidadElegida); });
    }
    var lista = filtrarEntidades(todas, busquedaEntidades);

    /* El contador y el aviso de «sin resultados» solo tienen sentido si hay
       algo cargado: si el repertorio entero está vacío se enseña el aviso de
       «en construcción» de más abajo. */
    var contador = document.querySelector('[data-entidades-total]');
    if (contador) {
      contador.textContent = todas.length
        ? (lista.length === todas.length
            ? todas.length + ' ' + (traducir('asoc.dir.entidades') || 'entidades')
            : lista.length + ' / ' + todas.length)
        : '';
    }

    if (todas.length && !lista.length) {
      caja.innerHTML =
        '<p class="directorio__vacio">' +
          (traducir('asoc.dir.nada') || 'Ninguna entidad coincide con esa búsqueda.') +
        '</p>';
      return;
    }

    if (!lista.length) {
      caja.innerHTML =
        '<div class="directorio__vacio">' +
          '<strong style="display:block;color:var(--navy);margin-bottom:6px">' +
            (traducir('asoc.dir.vacio.t') || 'Repertorio en construcción') + '</strong>' +
          (traducir('asoc.dir.vacio.p') ||
            'Estamos completando el censo de asociaciones guineanas en España. ' +
            'Si representas a una, escríbenos y la incorporamos.') +
        '</div>';
      return;
    }

    caja.innerHTML = '<div class="directorio">' + lista.map(function (a) {
      /* Las tres entidades que el registro trae sin NIF se publican, pero
         solo con nombre y provincia: sin NIF no hay nada que podamos dar
         por comprobado, así que no se les monta ficha. */
      if (a.ficha === false) {
        return '<div class="directorio__item directorio__item--simple">' +
          '<span class="directorio__sigla">' +
            (a.sigla || (a.nombre.trim()[0] || '·').toUpperCase()) + '</span>' +
          '<span><span class="directorio__nombre">' + a.nombre + '</span>' +
            (a.provincia ? '<span class="directorio__meta" style="display:block">' +
              a.provincia + '</span>' : '') +
          '</span>' +
          '<span class="etiqueta">' +
            (traducir('asoc.dir.sinnif') || 'Sin NIF en el registro') + '</span>' +
        '</div>';
      }

      /* Las siglas NO se inventan: muchas entidades no tienen. Si el campo
         viene vacío se pone la inicial del nombre y ya está. Antes se
         fabricaban juntando iniciales y salían siglas que nadie usa. */
      var sigla = a.sigla || (a.nombre.trim()[0] || '·').toUpperCase();

      var lugar = [a.ciudad, a.provincia].filter(Boolean);
      if (lugar.length === 2 && lugar[0] === lugar[1]) lugar = [lugar[0]];
      var meta = [
        a.tipo || '',
        lugar.join(' (') + (lugar.length === 2 ? ')' : ''),
        a.desde ? (traducir('asoc.dir.desde') || 'Desde') + ' ' + a.desde : ''
      ].filter(Boolean).join(' · ');

      /* La segunda línea son los datos registrales, que es lo que permite
         comprobar la entidad por fuera: NIF y número de registro. Van en
         una línea aparte para no cargar la primera. */
      var registral = [
        a.nif ? 'NIF ' + a.nif : '',
        a.registro ? (traducir('asoc.dir.reg') || 'Registro') + ' ' + a.registro : ''
      ].filter(Boolean).join(' · ');

      /* El ámbito puede llevar varios valores separados por comas */
      var ambitos = (a.ambito || '').split(',')
        .map(function (s) { return s.trim(); })
        .filter(Boolean)
        .map(function (s) { return '<span class="etiqueta etiqueta--oro">' + s + '</span>'; })
        .join('');

      var accion;
      if (a.web) {
        accion = '<a class="enlace-flecha" href="' + a.web + '" target="_blank" rel="noopener">' +
          (traducir('asoc.dir.web') || 'Sitio web') +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg></a>';
      } else if (a.email) {
        accion = '<a class="directorio__email" href="mailto:' + a.email + '">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/></svg>' +
          '<span>' + a.email + '</span></a>';
      } else {
        accion = '<span class="etiqueta etiqueta--verde">' +
          (traducir('asoc.dir.registrada') || 'Registrada') + '</span>';
      }

      /* `cotejada: false` = todavía no hemos comprobado NIF, denominación
         oficial y número de registro. Se muestra igualmente, pero apagada y
         sin acción, para no dar por bueno un dato que no lo está. */
      var sinCotejar = a.cotejada === false;
      if (sinCotejar) {
        accion = '<span class="etiqueta">' +
          (traducir('asoc.dir.sincotejar') || 'Datos por verificar') + '</span>';
      }

      return '<div class="directorio__item' + (sinCotejar ? ' directorio__item--sincotejar' : '') + '">' +
        '<span class="directorio__sigla">' + sigla + '</span>' +
        '<span><span class="directorio__nombre">' + a.nombre + '</span>' +
          (meta ? '<span class="directorio__meta" style="display:block">' + meta + '</span>' : '') +
          (registral ? '<span class="directorio__registral">' + registral + '</span>' : '') +
          (ambitos ? '<span class="directorio__ambitos">' + ambitos + '</span>' : '') +
        '</span>' +
        accion +
      '</div>';
    }).join('') + '</div>';
  }

  /* Búsqueda del repertorio. Se normaliza quitando acentos para que
     «Coordinacion» encuentre «Coordinación», y se exige que TODAS las
     palabras aparezcan, que es como la gente espera que busque. */
  var busquedaEntidades = '';

  function normalizar(t) {
    return String(t || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function filtrarEntidades(lista, texto) {
    var palabras = normalizar(texto).split(/\s+/).filter(Boolean);
    if (!palabras.length) return lista.slice();

    return lista.filter(function (a) {
      var heno = normalizar([
        a.sigla, a.nombre, a.tipo, a.ciudad, a.provincia, a.ca, a.desde,
        a.ambito, a.nif, a.registro
      ].filter(Boolean).join(' '));
      return palabras.every(function (w) { return heno.indexOf(w) !== -1; });
    });
  }

  function initBuscadorEntidades() {
    var campo = document.querySelector('[data-buscar-entidades]');
    if (!campo) return;

    var limpiar = document.querySelector('[data-limpiar-busqueda]');

    function aplicar() {
      busquedaEntidades = campo.value;
      if (limpiar) limpiar.hidden = !campo.value;
      pintarDirectorio();
    }

    campo.addEventListener('input', aplicar);
    /* Enter en un campo suelto no debe recargar la página */
    campo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') e.preventDefault();
      if (e.key === 'Escape' && campo.value) { campo.value = ''; aplicar(); }
    });
    if (limpiar) {
      limpiar.hidden = true;
      limpiar.addEventListener('click', function () { campo.value = ''; aplicar(); campo.focus(); });
    }
  }

  function initFiltros() {
    var caja = document.querySelector('[data-filtros]');
    if (!caja) return;

    caja.addEventListener('click', function (e) {
      var b = e.target.closest('[data-filtro]');
      if (!b) return;

      filtroActivo = b.getAttribute('data-filtro');
      caja.querySelectorAll('[data-filtro]').forEach(function (x) {
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      pintarNoticias();
    });
  }

  /* ========================================================================
     6. Formulario de contacto
     ====================================================================== */

  var NL = String.fromCharCode(10);

  function initFormulario() {
    var form = document.querySelector('[data-formulario]');
    if (!form) return;

    var aviso = form.querySelector('[data-aviso]');

    function msg(clave, respaldo) {
      return traducir(clave) || respaldo;
    }

    function mostrarError(campo, texto) {
      campo.setAttribute('aria-invalid', 'true');
      var caja = form.querySelector('[data-error-de="' + campo.id + '"]');
      if (caja) caja.textContent = texto;
    }

    function limpiarError(campo) {
      campo.removeAttribute('aria-invalid');
      var caja = form.querySelector('[data-error-de="' + campo.id + '"]');
      if (caja) caja.textContent = '';
    }

    function validar() {
      var ok = true;
      var primero = null;

      form.querySelectorAll('input, select, textarea').forEach(limpiarError);

      /* Obligatorio es lo que el HTML marque como `required`, no una lista
         escrita aquí: así el formulario de inscripción no necesita tocar
         este archivo. La casilla del RGPD se comprueba aparte, más abajo. */
      form.querySelectorAll('[required]').forEach(function (c) {
        if (c.type === 'checkbox') return;
        if (!c.value.trim()) {
          mostrarError(c, msg('form.err.vacio', 'Este campo es obligatorio.'));
          ok = false;
          if (!primero) primero = c;
        }
      });

      var email = document.getElementById('f-email');
      if (email && email.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) {
        mostrarError(email, msg('form.err.email', 'Introduce una dirección de correo válida.'));
        ok = false;
        if (!primero) primero = email;
      }

      var mensaje = document.getElementById('f-mensaje');
      if (mensaje && mensaje.value.trim() && mensaje.value.trim().length < 20) {
        mostrarError(mensaje, msg('form.err.corto', 'Cuéntanos un poco más (mínimo 20 caracteres).'));
        ok = false;
        if (!primero) primero = mensaje;
      }

      var rgpd = document.getElementById('f-rgpd');
      if (rgpd && !rgpd.checked) {
        mostrarError(rgpd, msg('form.err.rgpd', 'Debes aceptar la política de privacidad.'));
        ok = false;
        if (!primero) primero = rgpd;
      }

      if (primero) primero.focus();
      return ok;
    }

    function textoDelSelect(id) {
      var s = document.getElementById(id);
      if (!s) return '';
      return s.options[s.selectedIndex] ? s.options[s.selectedIndex].text : s.value;
    }

    /* El cuerpo se arma recorriendo los campos del formulario y usando el
       texto de su etiqueta. Antes iba una lista fija de ids, y con dos
       formularios distintos —contacto e inscripción de entidades— eso
       obligaba a mantener dos listas y a acordarse de las dos. */
    function cuerpoMensaje() {
      var lineas = [], largos = [];
      form.querySelectorAll('input, select, textarea').forEach(function (c) {
        if (c.type === 'hidden' || c.type === 'checkbox' || c.name === 'website') return;
        var etiqueta = form.querySelector('label[for="' + c.id + '"]');
        var nombre = etiqueta
          ? etiqueta.textContent.replace(/\s*\*\s*$/, '').trim()
          : (c.name || c.id);
        var valor = c.tagName === 'SELECT' ? textoDelSelect(c.id) : c.value.trim();
        if (c.tagName === 'TEXTAREA') {
          if (valor) largos.push(nombre + ':' + NL + valor);
        } else {
          lineas.push(nombre + ': ' + (valor || '\u2014'));
        }
      });
      return lineas.concat(largos.length ? [''].concat(largos) : []).join(NL);
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      /* Trampa antispam: si está rellena, es un bot */
      var trampa = document.getElementById('f-web');
      if (trampa && trampa.value) return;

      if (!validar()) {
        aviso.setAttribute('data-estado', 'error');
        aviso.textContent = msg('form.err.general', 'Revisa los campos marcados antes de enviar.');
        return;
      }

      var endpoint = form.getAttribute('data-endpoint');
      var boton = form.querySelector('button[type="submit"]');

      /* --- Sin endpoint configurado: abrir el cliente de correo --- */
      if (!endpoint) {
        var destino  = (window.CGE && window.CGE.SITIO.email) || 'conseil.guineen.espagne@gmail.com';
        var asunto   = '[Web CGE-ES] ' +
          (form.getAttribute('data-asunto') || textoDelSelect('f-motivo'));
        window.location.href = 'mailto:' + destino +
          '?subject=' + encodeURIComponent(asunto) +
          '&body='    + encodeURIComponent(cuerpoMensaje());

        /* `mailto:` no avisa de si ha funcionado. En un móvil sin app de
           correo configurada —que es medio público— no pasa absolutamente
           nada, y el visitante se queda creyendo que ha escrito. Así que
           el texto no da por hecho que se haya abierto, y se ofrece copiar
           el mensaje para pegarlo donde sea. */
        aviso.setAttribute('data-estado', 'ok');
        aviso.innerHTML = '';
        var linea = document.createElement('span');
        linea.textContent = msg('form.ok.mailto',
          'Hemos preparado el mensaje en tu programa de correo. Si no se ha abierto, ' +
          'copia el mensaje y envíalo a ' + destino + '.');
        aviso.appendChild(linea);

        var copiar = document.createElement('button');
        copiar.type = 'button';
        copiar.className = 'btn btn--contorno btn--sm';
        copiar.style.marginTop = '12px';
        copiar.textContent = msg('form.copiar', 'Copiar el mensaje');
        copiar.addEventListener('click', function () {
          var texto = 'Para: ' + destino + NL +
                      'Asunto: ' + asunto + NL + NL + cuerpoMensaje();

          function hecho() {
            copiar.textContent = msg('form.copiado', 'Mensaje copiado');
            copiar.disabled = true;
          }

          /* Si no se puede copiar —el navegador lo bloquea, o la página no
             va por https— se enseña el mensaje en un cuadro y se
             selecciona entero, para copiarlo a mano. Lo que no puede pasar
             es que el botón no haga nada y el visitante no se entere. */
          function aMano() {
            var ta = document.createElement('textarea');
            ta.className = 'campo__area-copiar';
            ta.readOnly = true;
            ta.rows = 6;
            ta.value = texto;
            ta.style.cssText = 'width:100%;margin-top:10px';
            copiar.replaceWith(ta);
            ta.focus();
            ta.select();
          }

          function conExecCommand() {
            var ta = document.createElement('textarea');
            ta.value = texto;
            ta.style.cssText = 'position:fixed;top:-9999px';
            document.body.appendChild(ta);
            ta.select();
            var ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            document.body.removeChild(ta);
            return ok;
          }

          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(texto).then(hecho, function () {
              if (conExecCommand()) hecho(); else aMano();
            });
          } else if (conExecCommand()) {
            hecho();
          } else {
            aMano();
          }
        });
        aviso.appendChild(document.createElement('br'));
        aviso.appendChild(copiar);
        return;
      }

      /* --- Con endpoint: envío en segundo plano --- */
      boton.disabled = true;
      aviso.removeAttribute('data-estado');

      /* Se manda urlencoded y no FormData a propósito. Apps Script solo
         rellena `e.parameter` con urlencoded: con multipart llega todo vacío.
         Y las dos cuentan como petición «simple», así que el navegador no
         manda un OPTIONS previo, que Apps Script no sabe contestar. */
      var cuerpo = new URLSearchParams();
      new FormData(form).forEach(function (v, k) { cuerpo.append(k, v); });

      fetch(endpoint, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: cuerpo
      })
        .then(function (r) {
          if (!r.ok) throw new Error('respuesta ' + r.status);
          /* Apps Script contesta 200 aunque haya fallado por dentro —no puede
             devolver otro código—, así que el resultado viene en el JSON. Los
             servicios tipo Formspree devuelven otra cosa: ahí no hay ningún
             `ok:false` que mirar y el 200 ya vale. */
          return r.json().catch(function () { return null; });
        })
        .then(function (d) {
          if (d && d.ok === false) throw new Error(d.error || 'rechazado');
          form.reset();
          aviso.setAttribute('data-estado', 'ok');
          aviso.textContent = msg('form.ok',
            'Hemos recibido tu consulta. Te responderemos lo antes posible. Gracias por escribirnos.');
        })
        .catch(function () {
          aviso.setAttribute('data-estado', 'error');
          aviso.textContent = msg('form.err.envio',
            'No hemos podido enviar el mensaje. Escríbenos directamente a ' +
            ((window.CGE && window.CGE.SITIO.email) || 'conseil.guineen.espagne@gmail.com') + '.');
        })
        .then(function () { boton.disabled = false; });
    });

    /* Limpiar el error de un campo al corregirlo */
    form.addEventListener('input', function (e) {
      if (e.target.hasAttribute('aria-invalid')) limpiarError(e.target);
    });
    form.addEventListener('change', function (e) {
      if (e.target.hasAttribute('aria-invalid')) limpiarError(e.target);
    });
  }

  /* ========================================================================
     7. Arranque
     ====================================================================== */

  function iniciar() {
    if (window.CGE && window.CGE.render) window.CGE.render();

    initNavegacion();
    initCabeceraFija();
    initVideoHero();
    initAcordeon();
    initFiltros();
    initBuscadorEntidades();
    initMapaEntidades();
    initArchivoDocumentos();
    initDocumentos();
    initEvento();
    initFormulario();

    aplicarIdioma(detectarIdioma());

    document.addEventListener('click', function (e) {
      var b = e.target.closest('.selector-idioma__btn');
      if (b) cambiarIdioma(b.getAttribute('data-idioma'));
    });

    initRevelar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
