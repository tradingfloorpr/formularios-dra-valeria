/* Rellenador de PDFs de Dra. Valeria (lado del paciente, en el navegador).
 * Usa pdf-lib (CDN) y PDF_MAPA (pdf-map.js, generado desde pdf_map.py).
 * Escribe los datos del paciente SOBRE el PDF original: texto en las
 * líneas en blanco, X en las casillas ☐, imagen de la firma en la línea
 * de firma, iniciales en el pie. El resultado es el MISMO formulario que
 * la Doctora envió, listo para descargar e imprimir.
 *
 * Coordenadas del mapa: origen ARRIBA-IZQUIERDA (como PyMuPDF).
 * pdf-lib usa origen ABAJO-IZQUIERDA: y_bl = 792 - y_tl.
 * Página Letter: 612 x 792 puntos.
 */
var PDF_PAGE_H = 792;
var PDF_PAGE_W = 612;

function pdfNormKey(s) {
  // igual que _norm_key() en fill-pdf.py
  s = String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}
var PDF_COL_KEY = {
  nombre: "nombre", parentesco: "parentesco", telefono: "telefono",
  area: "area", unidades: "unidades", setratosino: "tratado",
  seusosino: "usado", concentracionasclera051: "concentracion",
  productobeloteroradiesse: "producto",
  ingrediente: "ingrediente", incluidohoysino: "incluido", dosis: "dosis",
  operacionotratamiento: "operacion", ano: "ano", comentarios: "comentarios",
  medicamentosuplemento: "medicamento", frecuencia: "frecuencia",
  alergicoaamedicamentoalimentolatexanestesicootro: "alergico",
  reaccionquelecausa: "reaccion"
};

/* Aplana las respuestas del formulario web a claves simples (igual que
 * normalize() en fill-pdf.py). respuestas: {campoId: valor}; valor puede
 * ser bool, string, lista (checks) o lista de filas {columna: valor}. */
function pdfNormalize(respuestas) {
  var flat = {};
  var k;
  for (k in respuestas) flat[k] = respuestas[k];
  for (k in respuestas) {
    var val = respuestas[k];
    if (!Array.isArray(val)) continue;
    val.forEach(function (row, i) {
      if (!row || typeof row !== "object") return;
      Object.keys(row).forEach(function (col) {
        var ck = PDF_COL_KEY[pdfNormKey(col)] || pdfNormKey(col);
        flat[k + "_" + i + "_" + ck] = row[col];
      });
    });
  }
  // (Los consentimientos nuevos —docs 9, 10, 12 y 13— ya no traen
  // tablas de áreas ni de ingredientes: aparecen como texto en el
  // propio documento. Los casos especiales que aplanaban esas tablas
  // se eliminaron; queda solo el aplanado genérico de filas, que es
  // el que usa el Historial Médico —doc 7—.)
  return flat;
}

function pdfIniciales(nombre) {
  if (!nombre) return "";
  var parts = String(nombre).trim().split(/\s+/).filter(function (p) {
    return ["de", "del", "la", "las", "y"].indexOf(p.toLowerCase()) < 0;
  });
  if (!parts.length) return "";
  return parts.map(function (p) { return p[0].toUpperCase(); }).join(".") + ".";
}

function pdfTruthy(v) {
  if (typeof v === "boolean") return v;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "string") {
    var t = v.trim().toLowerCase();
    return t === "sí" || t === "si" || t === "yes" || t === "true" || t === "x" || t.length > 0;
  }
  return !!v;
}
function pdfShouldCheck(val, want) {
  if (want === null || want === undefined) return pdfTruthy(val);
  if (Array.isArray(val)) return val.indexOf(want) >= 0;
  if (typeof val === "string") {
    var t = val.trim();
    return t === want || t.toLowerCase().indexOf(String(want).toLowerCase()) >= 0;
  }
  return val === want;
}

/* Recorta la imagen de la firma a su trazo (quita el blanco alrededor)
 * para que al colocarla sobre la línea se vea grande y legible. */
function pdfCropSignature(dataUrl) {
  return new Promise(function (resolve) {
    var img = new Image();
    img.onload = function () {
      try {
        var c = document.createElement("canvas");
        c.width = img.width; c.height = img.height;
        var ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0);
        var d = ctx.getImageData(0, 0, c.width, c.height).data;
        var x0 = c.width, x1 = -1, y0 = c.height, y1 = -1;
        for (var y = 0; y < c.height; y++) {
          for (var x = 0; x < c.width; x++) {
            var i = (y * c.width + x) * 4;
            var dark = d[i] < 200 || d[i + 1] < 200 || d[i + 2] < 200;
            if (d[i + 3] > 10 && dark) {
              if (x < x0) x0 = x; if (x > x1) x1 = x;
              if (y < y0) y0 = y; if (y > y1) y1 = y;
            }
          }
        }
        if (x1 < 0) { resolve(dataUrl); return; }
        var pad = 8;
        x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
        x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
        var c2 = document.createElement("canvas");
        c2.width = x1 - x0 + 1; c2.height = y1 - y0 + 1;
        var ctx2 = c2.getContext("2d");
        ctx2.drawImage(img, x0, y0, c2.width, c2.height, 0, 0, c2.width, c2.height);
        resolve(c2.toDataURL("image/png"));
      } catch (e) { resolve(dataUrl); }
    };
    img.onerror = function () { resolve(dataUrl); };
    img.src = dataUrl;
  });
}

/* Rellena UN PDF original. pdfBytes: ArrayBuffer del PDF original.
 * datos: {paciente:{nombre,nacimiento,telefono,correo}, fechaHoy, firmaImagen, respuestas}
 * Devuelve los bytes del PDF lleno (Uint8Array). */
async function pdfFillOne(pdfBytes, datos, pdfLib) {
  var PDFLib = pdfLib || window.PDFLib;
  var doc = await PDFLib.PDFDocument.load(pdfBytes);
  var font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  var flat = pdfNormalize(datos.respuestas || {});
  var paciente = datos.paciente || {};
  var fechaHoy = datos.fechaHoy || "";
  var init = pdfIniciales(paciente.nombre || "");
  var sigImg = null;
  if (datos.firmaImagen) {
    try {
      var cropped = await pdfCropSignature(datos.firmaImagen);
      sigImg = await doc.embedPng(cropped);
    } catch (e) { sigImg = null; }
  }
  // Firma de la Doctora (sello automático en la Declaración de los
  // consentimientos de procedimiento): solo se prepara si la página
  // envió la imagen (assets/firma-doctora.png). Sin el archivo,
  // datos.firmaDoctora es null y el flujo sigue igual que siempre.
  var docImg = null;
  if (datos.firmaDoctora) {
    try {
      var croppedDoc = await pdfCropSignature(datos.firmaDoctora);
      docImg = await doc.embedPng(croppedDoc);
    } catch (e) { docImg = null; }
  }
  var patientSignedHere = false;
  // El nombre del archivo se deduce del contenido: usamos el mapa por
  // el nombre que nos pasa el llamador (datos.formFile).
  var placements = (window.PDF_MAPA || {})[datos.formFile] || [];
  placements.forEach(function (pl) {
    var page = doc.getPage(pl.page);
    if (!page) return;
    if (pl.type === "text") {
      var val;
      if (pl.src.indexOf("paciente.") === 0) val = paciente[pl.src.split(".")[1]] || "";
      else if (pl.src === "fecha_hoy") val = fechaHoy;
      else if (pl.src === "firma_nombre") val = datos.firmaNombre || "";
      else val = flat[pl.src];
      if (val === null || val === undefined) return;
      if (Array.isArray(val)) val = val.join("; ");
      val = String(val);
      if (!val.trim()) return;
      var size = pl.size || 11;
      var maxX = 545;
      while (size > 7 && pl.x + font.widthOfTextAtSize(val, size) > maxX) size -= 0.5;
      page.drawText(val, {
        x: pl.x, y: PDF_PAGE_H - pl.y, size: size, font: font, color: PDFLib.rgb(0, 0, 0)
      });
    } else if (pl.type === "check") {
      var v = flat[pl.src];
      if (pdfShouldCheck(v, pl.value === undefined ? null : pl.value)) {
        // X centrada en la casilla: en PyMuPDF la base va en (x-1, y+4).
        page.drawText("X", {
          x: pl.x - 1, y: PDF_PAGE_H - (pl.y + 4), size: 13, font: font, color: PDFLib.rgb(0, 0, 0)
        });
      }
    } else if (pl.type === "initials") {
      if (init) {
        page.drawText(init, {
          x: pl.x, y: PDF_PAGE_H - pl.y, size: pl.size || 9, font: font, color: PDFLib.rgb(0, 0, 0)
        });
      }
    } else if (pl.type === "signature") {
      if (sigImg) {
        // El rectángulo del mapa es (x, y_arriba, w, h) origen arriba.
        // pdf-lib: y_abajo = 792 - (y_arriba + h).
        var dims = sigImg.scale(1);
        var rectW = pl.w, rectH = pl.h;
        var scale = Math.min(rectW / dims.width, rectH / dims.height);
        var w = dims.width * scale, h = dims.height * scale;
        var x = pl.x + (rectW - w) / 2;
        var yBottom = PDF_PAGE_H - (pl.y + rectH) + (rectH - h) / 2;
        page.drawImage(sigImg, { x: x, y: yBottom, width: w, height: h });
        patientSignedHere = true;
      }
    }
  });
  // Sello de la firma de la Doctora: se aplica SOLO si (a) el paciente
  // firmó este documento (su firma quedó estampada arriba) y (b) la
  // imagen de la firma de la Doctora existe y se pudo cargar.
  if (docImg && patientSignedHere) {
    placements.forEach(function (pl) {
      if (pl.type !== "doctor_signature") return;
      var page = doc.getPage(pl.page);
      if (!page) return;
      var dims = docImg.scale(1);
      var scale = Math.min(pl.w / dims.width, pl.h / dims.height);
      var w = dims.width * scale, h = dims.height * scale;
      var x = pl.x + (pl.w - w) / 2;
      var yBottom = PDF_PAGE_H - (pl.y + pl.h) + (pl.h - h) / 2;
      page.drawImage(docImg, { x: x, y: yBottom, width: w, height: h });
    });
  }
  return await doc.save();
}
