/**
 * Intake de formularios + agendación web — Dra. Valeria González Oliveras
 * Backend para el portal público (Formularios Dra. Valeria Pacientes).
 *
 * v5 — AGENDACIÓN WEB: además del intake de formularios, doPost atiende
 * dos acciones PÚBLICAS para la pestaña "Agendar cita" del portal, con
 * las mismas reglas del calendario de Sofia (lunes, miércoles y viernes,
 * 10:00 a. m. a 2:30 p. m., tope diario de 150 minutos):
 *  - action "disponibilidad" {fecha, duracionMin}: devuelve SOLO las
 *    horas de inicio libres. No expone datos de pacientes ni de eventos.
 *  - action "agendar" {nombre, telefono, servicio, fecha, hora,
 *    duracionMin, correo?, servicioId?}: crea la cita en el calendario
 *    de la clínica (CalendarApp.getDefaultCalendar(), la misma cuenta)
 *    con el título "Cita - {nombre} - {servicio}" y la descripción
 *    terminada en "Agendada por la web.", avisa por correo a la Doctora
 *    y, si el paciente dejó su correo, le envía el enlace de los
 *    formularios ya prellenado con los datos de su cita (v6). No busca
 *    citas, no cancela y no muestra detalles de eventos.
 * El intake de formularios (petición sin "action") funciona exactamente
 * igual que antes.
 *
 * v8 — el enlace de formularios que se envía al paciente usa el dominio
 * nuevo del portal: dravaleriagonzalezoliveras.tuserviciospr.com
 * (antes formularios-dravaleria.tuserviciospr.com). Nada más cambia.
 *
 * v9 — RECORDATORIOS (MODO PRUEBA): un activador diario (8:00 a. m.)
 * revisa el calendario buscando citas "Cita - …" de los próximos 10 días
 * y anota en la hoja "Recordatorios" a quién le toca el mensaje con el
 * enlace de formularios 3 días antes de su cita (o al día siguiente de
 * agendar si la cita se hizo con menos aviso). En MODO PRUEBA no envía
 * ningún mensaje: solo registra (PROGRAMADO → PENDIENTE). El envío real
 * por SMS se activa cuando el número de Sofia tenga SMS y crédito en
 * Retell. Tras desplegar, ejecutar una vez instalarRecordatorios().
 *
 * DESPLIEGUE v9: actualizar el despliegue EXISTENTE (Administrar
 * implementaciones → editar → Nueva versión) para mantener la misma
 * URL /exec. No crear un despliegue nuevo.
 *
 * Cuenta: serviciosprdravaleriagonzalez@gmail.com (la misma del calendario).
 * Despliegue: Web app, acceso "Cualquier persona" (el portal público llama
 * con fetch POST, sin login del paciente). NO requiere BAA de Google para
 * funcionar, pero para HIPAA la cuenta debe ser Google Workspace con BAA.
 *
 * Qué hace:
 *  - Recibe un POST JSON con los datos del paciente y los PDFs ORIGINALES
 *    ya llenos (el navegador del paciente transcribe todo lo del link a
 *    los formularios originales con pdf-lib y los envía en base64).
 *  - Guarda cada PDF lleno en Drive (carpeta "Intake Dra Valeria") con el
 *    nombre original del formulario, para que la Doctora lo descargue e
 *    imprima tal como lo envió.
 *  - Envía un correo a la Doctora (serviciosprdravaleriagonzalez@gmail.com)
 *    con los PDFs llenos como ARCHIVOS ADJUNTOS, listos para descargar e
 *    imprimir. Nada en blanco: todo lo que el paciente puso en el link
 *    está transcrito a los formularios originales.
 *  - Guarda una fila en la hoja "Intake" (crea la hoja si no existe).
 *  - Devuelve JSON {ok:true, fileUrls, row}.
 *
 * Si no llegan PDFs llenos (navegador viejo o error al rellenar), guarda
 * el paquete HTML como respaldo y avisa en el correo que no llegaron los PDFs.
 *
 * NO incluye ninguna clave ni dato del paciente. No modificar el script del
 * calendario; este es un proyecto aparte.
 */

var SHEET_NAME = 'Intake';
var FOLDER_NAME = 'Intake Dra Valeria';
var CLINIC_EMAIL = 'serviciosprdravaleriagonzalez@gmail.com';

function doPost(e) {
  try {
    var body = e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    // v5: acciones públicas de agendación web (pestaña "Agendar cita").
    if (body && body.action === 'disponibilidad') {
      return out(verificarDisponibilidad({ fecha: body.fecha, duracionMin: body.duracionMin }));
    }
    if (body && body.action === 'agendar') {
      return out(agendarCita(body));
    }
    if (!body || !body.paciente) {
      return out({ ok: false, error: 'falta paciente' });
    }
    var p = body.paciente || {};
    var forms = body.formularios || {};
    var fecha = new Date();
    var pdfs = body.pdfsLlenos || [];

    // 1) Guardar cada PDF lleno en Drive (el MISMO formulario original, con los datos).
    var folder = getFolder();
    var base = 'Formularios - ' + (p.nombre || 'Paciente') + ' - ' + fmtDate(fecha);
    var fileUrls = [];
    var attachments = [];
    for (var i = 0; i < pdfs.length; i++) {
      var item = pdfs[i];
      if (!item || !item.base64) continue;
      try {
        var bytes = Utilities.base64Decode(item.base64);
        var blob = Utilities.newBlob(bytes, 'application/pdf', item.filename || ('formulario-' + (item.formId || i) + '.pdf'));
        var file = folder.createFile(blob);
        // Nombre claro: "Formularios - PACIENTE - FECHA - <nombre original>.pdf"
        try { file.setName(base + ' - ' + (item.filename || ('formulario-' + (item.formId || i) + '.pdf'))); } catch (e2) {}
        fileUrls.push(file.getUrl());
        attachments.push(blob);
      } catch (pdfErr) {
        // Seguir con los demás PDFs; el correo avisará cuántos llegaron.
      }
    }

    // 2) Respaldo: si no llegaron PDFs llenos, guardar el paquete HTML.
    var fileUrl = fileUrls.length ? fileUrls[0] : '';
    if (!fileUrls.length && body.paqueteHtml) {
      try {
        var htmlBlob = Utilities.newBlob(body.paqueteHtml, 'text/html', base + '.html');
        var htmlFile = folder.createFile(htmlBlob);
        fileUrl = htmlFile.getUrl();
      } catch (e3) {}
    }

    // 3) Hoja: una fila por paciente
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      ss = SpreadsheetApp.create('Intake Dra Valeria');
    }
    var sheet = ss.getSheetByName(SHEET_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_NAME);
      sheet.appendRow(['Fecha', 'Paciente', 'Teléfono', 'Correo', 'Servicio', 'Código', 'Formularios', 'PDFs llenos', 'Doc URL', 'Pago']);
    } else {
      // La hoja ya existía sin la columna Pago: añadirla al encabezado.
      var h = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
      if (h.indexOf('Pago') === -1) {
        sheet.getRange(1, h.length + 1).setValue('Pago');
      }
    }
    var formNames = Object.keys(forms).join(', ');
    sheet.appendRow([
      fecha,
      p.nombre || '',
      p.telefono || '',
      p.correo || '',
      p.servicio || '',
      body.codigo || '',
      formNames,
      attachments.length,
      fileUrl,
      p.pago || ''
    ]);

    // 4) Correo a la Doctora con los PDFs llenos como ADJUNTOS.
    //    Ella los descarga desde su correo y los imprime: son los mismos
    //    formularios que envió, con los datos del paciente ya escritos.
    var subject = 'Formularios firmados — ' + (p.nombre || 'Paciente') + ' (' + (p.servicio || '') + ')';
    var bodyText = 'Hola, ' + (p.nombre || 'el paciente') + ' completó y firmó sus formularios (' + formNames + ')' +
      (p.servicio ? ' para ' + p.servicio : '') + '.\n' +
      'Teléfono: ' + (p.telefono || '') + '\n' +
      'Correo: ' + (p.correo || '') + '\n' +
      (p.cita ? 'Cita: ' + p.cita + '\n' : '') +
      (p.pago ? 'Pago: ' + p.pago + '\n' : '') +
      '\nLos formularios originales llenos van ADJUNTOS a este correo (' + attachments.length + ' PDF' +
      (attachments.length === 1 ? '' : 's') + '). Descárguelos e imprímalos tal como están.\n';
    if (!attachments.length) {
      bodyText += '\nAVISO: no llegaron los PDFs llenos en este envío. El paquete completo está aquí:\n' + fileUrl + '\n';
    } else if (fileUrl) {
      bodyText += '\nTambién están guardados en Drive:\n' + fileUrl + '\n';
    }
    try {
      var mail = {
        to: CLINIC_EMAIL,
        subject: subject,
        body: bodyText
      };
      if (attachments.length) mail.attachments = attachments;
      MailApp.sendEmail(mail);
    } catch (mailErr) {
      // Los PDFs ya quedaron guardados en Drive; el correo es el aviso.
    }

    return out({ ok: true, fileUrls: fileUrls, pdfs: attachments.length, row: sheet.getLastRow() });
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  }
}

function doGet(e) {
  return out({ ok: true, service: 'intake-dra-valeria', time: new Date().toISOString() });
}

function getFolder() {
  var it = DriveApp.getFoldersByName(FOLDER_NAME);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(FOLDER_NAME);
}

function fmtDate(d) {
  var m = d.getMonth() + 1;
  var day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}

function out(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* =====================================================================
 * v5 — AGENDACIÓN WEB (pestaña "Agendar cita" del portal)
 * Reglas portadas del script de calendario de Sofia (v16): mismos días
 * de trabajo, misma ventana (9:30 a. m. a 2:00 p. m.), mismo tope diario
 * de 150 minutos y una sola lectura del calendario por día. Solo se
 * exponen las horas de inicio libres y la creación de citas: nada de
 * buscar pacientes, cancelar ni ver detalles de eventos. Sin la lógica
 * de clave (SECRET) de v16: estas acciones son públicas a propósito,
 * igual que el intake de formularios.
 * ===================================================================== */
var DIAS_TRABAJO = [1, 3, 5]; // Lunes, miércoles, viernes (0=domingo).
var HORA_APERTURA = 10; // 10:00 a. m. (la primera cita empieza 10:00 a. m.)
var MINUTO_APERTURA = 0; // primera cita 10:00 a. m.
var HORA_CIERRE = 14; // 2:30 p. m.: el ultimo servicio termina a las 2:30 p. m.
var MINUTO_CIERRE = 30; // el cierre es a las 2:30 p. m.
var DURACION_MIN = 30; // duracion por defecto (Botox, manejo de peso, suero)
var DURACION_MAX_MIN = 150; // maximo por cita combinada: 2 horas y 30 minutos
var MINUTOS_MAX_DIA = 150; // TOPE DIARIO: la doctora atiende como máximo 150 minutos TOTALES por día en medicina estética. Cuando las citas del día suman 150 min, el día está lleno.
var DIAS_BUSCAR_PROXIMO = 10; // buscar el próximo día disponible hasta 10 días. El próximo día libre casi siempre está dentro de la semana; 10 días cubre ~4-5 días de trabajo.

var DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
var MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ===== Utilidades (portadas de v16) =====
function soloDigitos(s) {
  return String(s || '').replace(/\D/g, '');
}
function ultimos10(digitos) {
  return digitos.length > 10 ? digitos.slice(-10) : digitos;
}
function getCalendario() {
  // La cuenta del script es la de la clínica: su calendario por defecto.
  return CalendarApp.getDefaultCalendar();
}
// "2026-11-23" + "15:30" -> Date (Puerto Rico es UTC-4 todo el año, sin horario de verano).
function fechaHora(fecha, hora) {
  return new Date(fecha + 'T' + hora + ':00-04:00');
}
function horaTexto(fecha) {
  var h = fecha.getHours();
  var m = fecha.getMinutes();
  var ampm = h >= 12 ? 'p. m.' : 'a. m.';
  var h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ':' + ('0' + m).slice(-2) + ' ' + ampm;
}
function fechaTexto(fecha) {
  return DIAS_ES[fecha.getDay()] + ' ' + fecha.getDate() + ' de ' + MESES_ES[fecha.getMonth()] + ' de ' + fecha.getFullYear();
}
function fechaHoraTexto(fecha) {
  return fechaTexto(fecha) + ' a las ' + horaTexto(fecha);
}
function hhmm(fecha) {
  return ('0' + fecha.getHours()).slice(-2) + ':' + ('0' + fecha.getMinutes()).slice(-2);
}
function esDiaTrabajo(fecha) {
  return DIAS_TRABAJO.indexOf(fecha.getDay()) !== -1;
}
// ===== Una sola lectura del calendario por día (v16, velocidad) =====
function eventosDia(cal, fechaStr) {
  var inicioDia = fechaHora(fechaStr, '00:00');
  var finDia = fechaHora(fechaStr, '23:59');
  return cal.getEvents(inicioDia, finDia);
}
function minutosOcupadosEn(eventos) {
  var total = 0;
  eventos.forEach(function (ev) {
    if (String(ev.getTitle()).substring(0, 6) === 'Cita -') {
      total += (ev.getEndTime().getTime() - ev.getStartTime().getTime()) / (60 * 1000);
    }
  });
  return total;
}
function huecosLibresEn(eventos, fechaStr, duracionMin) {
  var dur = duracionMin || DURACION_MIN;
  var dia = fechaHora(fechaStr, '12:00');
  var inicioDia = fechaHora(fechaStr, '10:00');
  var finDia = fechaHora(fechaStr, '14:30');
  var ahora = new Date();
  var libres = [];
  var ini = new Date(inicioDia.getTime());
  while (ini.getTime() + dur * 60 * 1000 <= finDia.getTime()) {
    var fin = new Date(ini.getTime() + dur * 60 * 1000);
    if (ini > new Date(ahora.getTime() + 30 * 60 * 1000)) {
      var ocupado = eventos.some(function (ev) {
        return ini < ev.getEndTime() && fin > ev.getStartTime();
      });
      if (!ocupado) libres.push({ hora: hhmm(ini), horaTexto: horaTexto(ini) });
    }
    ini = new Date(ini.getTime() + 30 * 60 * 1000);
  }
  return { dia: dia, libres: libres, duracionMin: dur };
}

// ===== Próximo día con hueco =====
// Busca el próximo día de trabajo (desde el día siguiente a fechaStr, hasta
// DIAS_BUSCAR_PROXIMO días) en el que quepa un bloque de dur minutos dentro
// del tope diario y con al menos un hueco libre. Devuelve null si no hay.
function buscarProximoDia(cal, fechaStr, dur) {
  var base = fechaHora(fechaStr, '12:00');
  for (var i = 1; i <= DIAS_BUSCAR_PROXIMO; i++) {
    var d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    if (!esDiaTrabajo(d)) continue;
    var f = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    var eventos = eventosDia(cal, f); // UNA lectura por día candidato
    var ocupados = minutosOcupadosEn(eventos);
    var restantes = MINUTOS_MAX_DIA - ocupados;
    if (restantes >= dur) {
      var r = huecosLibresEn(eventos, f, dur);
      if (r.libres.length > 0) {
        return { fecha: f, fechaTexto: fechaTexto(d), duracionMin: dur,
          minutosOcupados: ocupados, minutosRestantes: restantes,
          huecos: r.libres, cantidad: r.libres.length };
      }
    }
  }
  return null;
}

// ===== action "disponibilidad" ({fecha: "YYYY-MM-DD", duracionMin}) =====
// duracionMin: 30 (Botox, manejo de peso, suero), 60 (filler, escleroterapia)
// o la suma de varios servicios (maximo 150). Devuelve las horas de inicio
// en las que cabe el bloque completo.
function verificarDisponibilidad(args) {
  var fechaStr = String((args && args.fecha) || '').trim();
  var m = fechaStr.match(/\d{4}-\d{2}-\d{2}/);
  if (m) fechaStr = m[0]; // acepta la fecha aunque venga con espacios o texto extra
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
    return { ok: false, error: 'no entendí la fecha recibida: ' + fechaStr };
  }
  var dur = parseInt(args.duracionMin, 10);
  if (!dur || dur < 30) dur = DURACION_MIN;
  if (dur > DURACION_MAX_MIN) {
    return { ok: false, error: 'la cita no puede pasar de 2 horas y 30 minutos (150 minutos)' };
  }
  if (dur % 30 !== 0) {
    return { ok: false, error: 'la duración debe ser múltiplo de 30 minutos' };
  }
  var dia = fechaHora(fechaStr, '12:00');
  var cal = getCalendario();
  if (!esDiaTrabajo(dia)) {
    var proxNoDia = buscarProximoDia(cal, fechaStr, dur);
    return { ok: true, esDiaTrabajo: false, fecha: fechaStr, fechaTexto: fechaTexto(dia),
      duracionMin: dur, huecos: [], cantidad: 0,
      mensaje: 'La doctora no atiende ese día. Atiende lunes, miércoles y viernes.',
      proximoDia: proxNoDia };
  }
  // TOPE DIARIO: la doctora atiende como máximo 150 minutos TOTALES por día.
  // UNA sola lectura del día; ocupados y huecos se calculan de esa lista.
  var eventos = eventosDia(cal, fechaStr);
  var ocupados = minutosOcupadosEn(eventos);
  var restantes = MINUTOS_MAX_DIA - ocupados;
  if (restantes < dur) {
    var proxLleno = buscarProximoDia(cal, fechaStr, dur);
    return { ok: true, esDiaTrabajo: true, fecha: fechaStr, fechaTexto: fechaTexto(dia),
      duracionMin: dur, huecos: [], cantidad: 0,
      diaLleno: true, minutosOcupados: ocupados, minutosRestantes: restantes,
      mensaje: 'Ese día ya está completo: la doctora atiende un máximo de 2 horas y 30 minutos de medicina estética por día.',
      proximoDia: proxLleno };
  }
  var r = huecosLibresEn(eventos, fechaStr, dur);
  return { ok: true, esDiaTrabajo: true, fecha: fechaStr, fechaTexto: fechaTexto(dia),
    duracionMin: dur, huecos: r.libres, cantidad: r.libres.length,
    diaLleno: false, minutosOcupados: ocupados, minutosRestantes: restantes };
}

// ===== action "agendar" ({nombre, telefono, servicio, fecha, hora, duracionMin}) =====
// Crea la cita en el calendario de la clínica y avisa por correo a la
// Doctora. La descripción dice "Agendada por la web." para distinguirla
// de las de Sofia.
function agendarCita(args) {
  var nombre = String(args.nombre || '').trim();
  var telefono = ultimos10(soloDigitos(args.telefono));
  var servicio = String(args.servicio || '').trim();
  var fechaStr = String((args && args.fecha) || '').trim();
  var m = fechaStr.match(/\d{4}-\d{2}-\d{2}/);
  if (m) fechaStr = m[0];
  var horaStr = String((args && args.hora) || '').trim();
  if (!nombre || telefono.length !== 10 || !servicio || !fechaStr || !horaStr) {
    return { ok: false, error: 'faltan datos: nombre, telefono de 10 dígitos, servicio, fecha y hora' };
  }
  var dur = parseInt(args.duracionMin, 10);
  if (!dur || dur < 30) dur = DURACION_MIN;
  if (dur > DURACION_MAX_MIN) {
    return { ok: false, error: 'la cita no puede pasar de 2 horas y 30 minutos (150 minutos)' };
  }
  if (dur % 30 !== 0) {
    return { ok: false, error: 'la duración debe ser múltiplo de 30 minutos' };
  }
  var inicio = fechaHora(fechaStr, horaStr);
  var dia = fechaHora(fechaStr, '12:00');
  if (!esDiaTrabajo(dia)) {
    return { ok: false, error: 'la doctora no atiende ese día (lunes, miércoles y viernes)' };
  }
  var inicioMin = inicio.getHours() * 60 + inicio.getMinutes();
  var aperturaMin = HORA_APERTURA * 60 + MINUTO_APERTURA; // 10:00 a. m.
  var cierreMin = HORA_CIERRE * 60 + MINUTO_CIERRE; // 2:30 p. m.
  if (inicioMin < aperturaMin || inicioMin + dur > cierreMin) {
    return { ok: false, error: 'hora fuera del horario (10:00 a. m. a 2:30 p. m.; el servicio debe terminar a las 2:30 p. m.)' };
  }
  var fin = new Date(inicio.getTime() + dur * 60 * 1000);
  var cal = getCalendario();
  // TOPE DIARIO (segunda barrera): la cita nueva no puede hacer que el día
  // pase de 150 minutos totales en medicina estética.
  // UNA sola lectura del día; tope y choque se comprueban en esa lista.
  var eventos = eventosDia(cal, fechaStr);
  var ocupadosDia = minutosOcupadosEn(eventos);
  if (ocupadosDia + dur > MINUTOS_MAX_DIA) {
    return { ok: false, error: 'ese día ya está completo: la doctora atiende un máximo de 2 horas y 30 minutos de medicina estética por día (' + ocupadosDia + ' minutos ya agendados, quedan ' + (MINUTOS_MAX_DIA - ocupadosDia) + ')' };
  }
  var choques = eventos.some(function (ev) { return inicio < ev.getEndTime() && fin > ev.getStartTime(); });
  if (choques) {
    return { ok: false, error: 'ese hueco ya no está libre', huecoOcupado: true };
  }
  var titulo = 'Cita - ' + nombre + ' - ' + servicio;
  var descripcion = 'Paciente: ' + nombre + '\nTeléfono: ' + telefono +
    '\nMotivo: ' + servicio + '\nDuración: ' + dur + ' minutos' +
    '\nAgendada por la web.';
  var ev = cal.createEvent(titulo, inicio, fin, { description: descripcion });
  // Aviso a la Doctora por correo (la cita ya quedó creada en el calendario).
  var correoEnviado = false;
  try {
    MailApp.sendEmail({
      to: CLINIC_EMAIL,
      subject: 'Nueva cita por la web — ' + nombre + ' (' + servicio + ')',
      body: 'Se agendó una nueva cita desde el portal web de formularios.\n' +
        'Paciente: ' + nombre + '\n' +
        'Teléfono: ' + telefono + '\n' +
        'Servicio: ' + servicio + '\n' +
        'Fecha y hora: ' + fechaHoraTexto(inicio) + '\n' +
        'Duración: ' + dur + ' minutos\n'
    });
    correoEnviado = true;
  } catch (mailErr) {
    // La cita ya quedó en el calendario; el correo es solo el aviso.
  }
  // Envío al paciente del enlace de sus formularios, ya con los datos de
  // la cita (la página entra directo a Formularios con todo prellenado).
  var pacienteCorreo = false;
  var correoPaciente = String(args.correo || '').trim();
  if (correoPaciente && /.+@.+\..+/.test(correoPaciente)) {
    try {
      var link = 'https://dravaleriagonzalezoliveras.tuserviciospr.com/?nombre=' + encodeURIComponent(nombre) +
        '&telefono=' + encodeURIComponent(telefono) +
        '&fecha=' + encodeURIComponent(fechaStr) +
        '&hora=' + encodeURIComponent(horaStr) +
        '&servicio=' + encodeURIComponent(String(args.servicioId || ''));
      MailApp.sendEmail({
        to: correoPaciente,
        subject: 'Sus formularios — cita del ' + fechaHoraTexto(inicio),
        body: 'Hola, ' + nombre + ':\n\n' +
          'Su cita quedó agendada: ' + servicio + ', el ' + fechaHoraTexto(inicio) + '.\n\n' +
          'Complete sus formularios antes de su visita en este enlace (ya trae los datos de su cita):\n' + link + '\n\n' +
          'Recuerde que el depósito de $50 se paga por ATH Móvil.\n' +
          'Si necesita cambiar su cita, llame a la clínica al 787-516-6400.\n\n' +
          'Clínica de la Dra. Valeria González Oliveras\n' +
          'Carr. 156 Km 17.1, Bo. Quebrada Grande, Barranquitas, PR 00794'
      });
      pacienteCorreo = true;
    } catch (mailErr2) {
      // La cita ya quedó en el calendario; este correo es un envío adicional.
    }
  }
  return { ok: true, eventId: ev.getId(), titulo: titulo,
    duracionMin: dur, inicioTexto: fechaHoraTexto(inicio),
    finTexto: horaTexto(fin), correoEnviado: correoEnviado,
    pacienteCorreo: pacienteCorreo };
}

/* ================= Recordatorios de formularios (v9) =================
 * MODO PRUEBA activo (REC_MODO_PRUEBA = true): NO se envía ningún
 * mensaje. El activador diario solo detecta las citas y las anota en la
 * hoja "Recordatorios" de la hoja de cálculo "Intake Dra Valeria":
 *   - PROGRAMADO: todavía no toca enviar (faltan más de 3 días).
 *   - PENDIENTE (modo prueba): ya tocaría enviar el mensaje.
 * Cuando el número de Sofia tenga SMS y crédito en Retell, el envío se
 * añade a recordatoriosDiarios() y el estado pasará a ENVIADO.
 */
var REC_SHEET = 'Recordatorios';
var REC_DIAS_ANTES = 3;
var REC_MODO_PRUEBA = true;
var REC_PORTAL = 'https://dravaleriagonzalezoliveras.tuserviciospr.com/';
var REC_TZ = 'America/Puerto_Rico';

function recSpreadsheet() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('REC_SS_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* se busca de nuevo */ }
  }
  var files = DriveApp.searchFiles("title = 'Intake Dra Valeria' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false");
  var ss = null;
  while (files.hasNext()) { ss = files.next(); break; }
  if (!ss) {
    var created = SpreadsheetApp.create('Intake Dra Valeria');
    props.setProperty('REC_SS_ID', created.getId());
    return created;
  }
  var opened = SpreadsheetApp.openById(ss.getId());
  props.setProperty('REC_SS_ID', opened.getId());
  return opened;
}

function recSheet() {
  var ss = recSpreadsheet();
  var sh = ss.getSheetByName(REC_SHEET);
  if (!sh) {
    sh = ss.insertSheet(REC_SHEET);
    sh.appendRow(['Detectado', 'Paciente', 'Teléfono', 'Fecha de la cita', 'Hora', 'Servicio', 'Envío toca', 'Estado', 'Enlace formularios', 'Evento ID']);
  }
  return sh;
}

function recDiaStr(d) {
  return Utilities.formatDate(d, REC_TZ, 'yyyy-MM-dd');
}
function recSumarDias(d, n) {
  return new Date(d.getTime() + n * 86400000);
}
// El texto libre del servicio ("Botox (neuromoduladores)", "Manejo de peso"…)
// se convierte a los IDs que entiende el portal (botox, fillers, …).
function recServicioIds(texto) {
  var t = String(texto || '').toLowerCase();
  var ids = [];
  if (t.indexOf('botox') >= 0 || t.indexOf('neuromodul') >= 0 || t.indexOf('xeomin') >= 0) ids.push('botox');
  if (t.indexOf('relleno') >= 0 || t.indexOf('filler') >= 0 || t.indexOf('bioestimul') >= 0) ids.push('fillers');
  if (t.indexOf('esclero') >= 0) ids.push('escleroterapia');
  if (t.indexOf('suero') >= 0) ids.push('sueros');
  if (t.indexOf('peso') >= 0 || t.indexOf('glp') >= 0) ids.push('peso');
  return ids.join(',');
}
function recCampo(desc, etiqueta) {
  var m = String(desc || '').match(new RegExp(etiqueta + ':\\s*([^\\n]+)'));
  return m ? m[1].trim() : '';
}

function recordatoriosDiarios() {
  var cal = getCalendario();
  var ahora = new Date();
  var desde = fechaHora(recDiaStr(ahora), '00:00');
  var hasta = recSumarDias(desde, 10);
  var eventos = cal.getEvents(desde, hasta);
  var sh = recSheet();
  var datos = sh.getDataRange().getValues();
  var filaPorEvento = {};
  for (var i = 1; i < datos.length; i++) {
    if (datos[i][9]) filaPorEvento[String(datos[i][9])] = i + 1; // fila (1-based)
  }
  var hoyStr = recDiaStr(ahora);
  eventos.forEach(function(ev) {
    var titulo = ev.getTitle() || '';
    if (titulo.indexOf('Cita - ') !== 0) return; // las notas "Mensaje -" no son citas
    var inicio = ev.getStartTime();
    if (inicio <= ahora) return; // citas ya pasadas no reciben recordatorio
    var desc = ev.getDescription() || '';
    var nombre = recCampo(desc, 'Paciente');
    var telefono = recCampo(desc, 'Teléfono') || recCampo(desc, 'Telefono');
    var servicio = recCampo(desc, 'Motivo');
    if (!nombre) {
      var partes = titulo.split(' - ');
      if (partes.length >= 2) nombre = partes[1];
    }
    if (!servicio) {
      var partes2 = titulo.split(' - ');
      if (partes2.length >= 3) servicio = partes2.slice(2).join(' - ');
    }
    if (!telefono) return; // sin teléfono no hay a dónde enviar: no se registra
    var fechaStr = recDiaStr(inicio);
    var horaStr = Utilities.formatDate(inicio, REC_TZ, 'HH:mm');
    var envioStr = recDiaStr(recSumarDias(inicio, -REC_DIAS_ANTES));
    var estado = (envioStr <= hoyStr)
      ? (REC_MODO_PRUEBA ? 'PENDIENTE (modo prueba)' : 'PENDIENTE')
      : 'PROGRAMADO';
    var link = REC_PORTAL + '?nombre=' + encodeURIComponent(nombre) +
      '&telefono=' + encodeURIComponent(telefono) +
      '&fecha=' + encodeURIComponent(fechaStr) +
      '&hora=' + encodeURIComponent(horaStr) +
      '&servicio=' + encodeURIComponent(recServicioIds(servicio));
    var evId = String(ev.getId());
    if (filaPorEvento[evId]) {
      var fila = filaPorEvento[evId];
      var estadoActual = String(sh.getRange(fila, 8).getValue() || '');
      if (estadoActual.indexOf('ENVIADO') !== 0 && estadoActual !== estado) {
        sh.getRange(fila, 8).setValue(estado);
      }
    } else {
      sh.appendRow([recDiaStr(ahora) + ' ' + Utilities.formatDate(ahora, REC_TZ, 'HH:mm'),
        nombre, telefono, fechaStr, horaStr, servicio, envioStr, estado, link, evId]);
      filaPorEvento[evId] = sh.getLastRow();
    }
  });
}

// Ejecutar UNA vez desde el editor tras desplegar v9: crea la hoja
// "Recordatorios", instala el activador diario (8:00 a. m.) y hace la
// primera revisión.
function instalarRecordatorios() {
  recSheet();
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(t) {
    if (t.getHandlerFunction() === 'recordatoriosDiarios') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('recordatoriosDiarios').timeBased().everyDays(1).atHour(8).create();
  recordatoriosDiarios();
}
