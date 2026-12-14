/* ===========================================================================
   Formularios de cge-es.org → hoja de cálculo + aviso por correo
   ---------------------------------------------------------------------------
   Recibe los dos formularios de la web (contacto e inscripción de entidades),
   guarda cada envío como una fila y avisa por correo al Consejo.

   POR QUÉ UNA HOJA Y NO SOLO UN CORREO
   El formulario de inscripción alimenta el repertorio de entidades. Si los
   envíos viven únicamente en una bandeja de entrada, un correo borrado es una
   entidad perdida y no hay manera de saber que faltaba. En la hoja quedan
   todos, en orden y con fecha, y el correo pasa a ser solo el aviso.

   CÓMO SE INSTALA  (contado paso a paso en el README, punto 8)
     1. Crear una hoja de cálculo nueva en la cuenta del Consejo.
     2. Extensiones → Apps Script. Borrar lo que haya y pegar este archivo.
     3. Implementar → Nueva implementación → Aplicación web:
          Ejecutar como:        Yo (la cuenta del Consejo)
          Quién tiene acceso:   Cualquier usuario
        Esas dos opciones son las que permiten que la web escriba sin que el
        visitante tenga cuenta de Google. Con «Solo yo» no llega nada.
     4. Copiar la URL que acaba en /exec y pegarla en data-endpoint de
        contacto.html y de inscribir-entidad.html.

   AL CAMBIAR ESTE ARCHIVO: hay que volver a implementar (Implementar → Gestionar
   implementaciones → editar → Versión: Nueva). Guardar no basta; la URL
   seguiría sirviendo el código viejo.
   =========================================================================== */

/* A dónde llega el aviso. Si cambia el correo del Consejo se cambia aquí y se
   vuelve a implementar. */
var DESTINO = 'conseil.guineen.espagne@gmail.com';

/* Las columnas de cada hoja, en orden. La clave es el name= del campo en el
   HTML; el texto es la cabecera que se ve en la hoja. Para añadir un campo:
   ponerlo en el HTML y añadir su línea aquí. Un campo que llegue sin estar en
   esta lista no se pierde: se guarda al final, en «Otros». */
var COLUMNAS = {
  contacto: [
    ['nombre',     'Nombre y apellidos'],
    ['email',      'Correo electrónico'],
    ['telefono',   'Teléfono'],
    ['provincia',  'Provincia de residencia'],
    ['asociacion', 'Entidad a la que pertenece'],
    ['motivo',     'Motivo'],
    ['idioma',     'Idioma preferido'],
    ['mensaje',    'Mensaje']
  ],
  entidad: [
    ['entidad',    'Denominación completa'],
    ['sigla',      'Siglas'],
    ['nif',        'NIF'],
    ['tipo',       'Tipo de entidad'],
    ['creacion',   'Año de constitución'],
    ['organismo',  'Registro en el que está inscrita'],
    ['registro',   'Número de registro'],
    ['ambito',     'Ámbito de actuación'],
    ['provincia',  'Provincia'],
    ['municipio',  'Municipio'],
    ['webentidad', 'Web o red social'],
    ['nombre',     'Persona de contacto'],
    ['cargo',      'Cargo en la entidad'],
    ['email',      'Correo de contacto'],
    ['telefono',   'Teléfono de contacto'],
    ['mensaje',    'Observaciones']
  ]
};

var HOJA = { contacto: 'Contacto', entidad: 'Entidades' };

var ASUNTO = {
  contacto: 'Nueva consulta desde la web',
  entidad:  'Nueva solicitud de inscripción de entidad'
};


function doPost(e) {
  try {
    var datos = (e && e.parameter) || {};

    /* Trampa antispam. El campo «website» está escondido fuera de la pantalla:
       una persona no lo ve y no lo rellena nunca. Si llega con algo, es un
       robot. Se le responde que todo ha ido bien para que no reintente, pero
       no se guarda nada ni se avisa a nadie. */
    if (datos.website) return json({ ok: true });

    var cual = datos._formulario === 'entidad' ? 'entidad' : 'contacto';

    /* Sin esto no hay nada que atender ni a quién responder. */
    if (!datos.nombre && !datos.entidad) return json({ ok: false, error: 'vacio' });
    if (!datos.email) return json({ ok: false, error: 'sin correo' });

    var fila = guardar(cual, datos);
    avisar(cual, datos, fila);
    return json({ ok: true });

  } catch (err) {
    /* Si algo falla —la hoja renombrada a mano, la cuota de correo agotada—
       queda escrito en «Ejecuciones», en el panel de Apps Script. El visitante
       ve el aviso de que no se ha podido enviar, con la dirección a la que
       escribir directamente. */
    console.error(err);
    return json({ ok: false, error: String(err) });
  }
}

/* Abrir la URL en el navegador no debe dar una pantalla de error: así se
   comprueba de un vistazo que la implementación está viva. */
function doGet() {
  return json({ ok: true, servicio: 'formularios cge-es.org' });
}


function guardar(cual, datos) {
  var hoja = hojaDe(cual);
  var cols = COLUMNAS[cual];

  var fila = [new Date()];
  for (var i = 0; i < cols.length; i++) fila.push(datos[cols[i][0]] || '');

  /* Lo que haya llegado sin columna propia, para que un campo nuevo en el HTML
     y un olvido en COLUMNAS no tiren un dato que alguien se tomó la molestia
     de escribir. */
  var conocidos = { website: 1, _formulario: 1, consentimiento: 1 };
  for (var j = 0; j < cols.length; j++) conocidos[cols[j][0]] = 1;
  var sobras = [];
  for (var k in datos) {
    if (!conocidos[k] && datos[k]) sobras.push(k + ': ' + datos[k]);
  }
  fila.push(sobras.join(' | '));
  fila.push(datos.consentimiento ? 'Sí' : 'NO');

  hoja.appendRow(fila);
  return hoja.getLastRow();
}

function hojaDe(cual) {
  var libro = SpreadsheetApp.getActiveSpreadsheet();
  var hoja = libro.getSheetByName(HOJA[cual]);

  if (!hoja) {
    hoja = libro.insertSheet(HOJA[cual]);
    var cabeceras = ['Fecha'];
    for (var i = 0; i < COLUMNAS[cual].length; i++) cabeceras.push(COLUMNAS[cual][i][1]);
    cabeceras.push('Otros');
    cabeceras.push('Consentimiento');
    hoja.appendRow(cabeceras);
    hoja.getRange(1, 1, 1, cabeceras.length).setFontWeight('bold');
    hoja.setFrozenRows(1);
  }
  return hoja;
}

function avisar(cual, datos, fila) {
  var cols = COLUMNAS[cual];
  var lineas = [];
  for (var i = 0; i < cols.length; i++) {
    var v = datos[cols[i][0]];
    if (v) lineas.push(cols[i][1] + ': ' + v);
  }

  var cuerpo =
    lineas.join('\n') + '\n\n' +
    '— — —\n' +
    'Enviado desde el formulario de ' +
    (cual === 'entidad' ? 'inscripción de entidades' : 'contacto') +
    ' de www.cge-es.org\n' +
    'Guardado en la hoja «' + HOJA[cual] + '», fila ' + fila + ':\n' +
    SpreadsheetApp.getActiveSpreadsheet().getUrl() + '\n\n' +
    'Al responder a este correo se contesta directamente a quien lo ha enviado.';

  var opciones = {
    to: DESTINO,
    subject: '[Web CGE-ES] ' + ASUNTO[cual] +
             (datos.entidad ? ' — ' + datos.entidad
                            : (datos.nombre ? ' — ' + datos.nombre : '')),
    body: cuerpo
  };

  /* Para contestar con el botón de responder, sin copiar la dirección a mano.
     Solo si parece un correo: una dirección inventada haría fallar el envío
     entero y entonces no llegaría ni el aviso. */
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.email || '')) opciones.replyTo = datos.email;

  MailApp.sendEmail(opciones);
}

function json(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
