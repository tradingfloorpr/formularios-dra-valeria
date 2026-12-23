// Mapa de campos (verificado contra la geometría real de los PDF nuevos
// del 23-dic-2026: posición de cada línea en blanco, cada ☐ y cada línea
// de firma, extraídas con PyMuPDF — reglas horizontales, glifos ☐ y
// palabras). Coordenadas en puntos, origen ARRIBA-IZQUIERDA (como
// PyMuPDF). El rellenador JS las convierte a origen abajo-izquierda
// (pdf-lib).
//
// Convenciones (calibradas contra el mapa anterior):
//   text:  x = inicio de la línea + 2; y = línea − 3 (baseline).
//   check: x = x del glifo ☐; y = y del glifo ☐ + 4.
//   signature: rect (x línea + 2, y línea − 26, ancho línea − 6, 24).
//   doctor_signature: sello de la firma de la Doctora sobre los guiones
//     "Firma: ______" de la Declaración (solo consentimientos de
//     procedimiento, docs 9–13). Se dibuja SOLO si existe el archivo
//     assets/firma-doctora.png y el paciente firmó el documento.
//   initials: pie "Iniciales del paciente: ____" (x=505, base y=765).
var PDF_MAPA = {
 // ============ DOC 1 — Acuse de Recibo del Aviso (HIPAA/TPO) ============
 // 1 pág. Encabezado: líneas y=213.4 (Nombre 65–317.7, Nacimiento
 // 329.7–440.2, Hoy 452.2–547). Nombre impreso: línea y=543.2
 // (65–372.3; Parentesco 384.3–547, sin dato en el portal: se deja en
 // blanco). Firma: línea y=598.9 (65–372.3) + Fecha/Hora (384.3–547).
 // Sin casillas y sin línea de iniciales.
 "1_Consentimiento_HIPAA.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 210, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 332, "y": 210, "src": "paciente.nacimiento", "size": 11 },
  { "type": "text", "page": 0, "x": 454, "y": 210, "src": "fecha_hoy", "size": 11 },
  { "type": "text", "page": 0, "x": 67, "y": 540, "src": "paciente.nombre", "size": 11 },
  { "type": "signature", "page": 0, "x": 67, "y": 573, "w": 301, "h": 24 },
  { "type": "text", "page": 0, "x": 386, "y": 596, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 2 — Aviso de Prácticas de Privacidad ============
 // 2 págs. Documento informativo: sin casillas, sin líneas de datos del
 // paciente y sin línea de firma. Se entrega tal cual en el paquete.
 "2_Aviso_de_Practicas_de_Privacidad.pdf": [],
 // ============ DOC 3 — Orientación Conservación del Expediente ============
 // 1 pág. Nombre: línea y=485.0 (65–358.7; Parentesco 370.7–547, sin
 // dato en el portal). Firma: línea y=540.6 (65–358.7) + Fecha
 // (370.7–547). Sin casillas y sin línea de iniciales.
 "3_Orientacion_Conservacion_Expediente_Clinico.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 482, "src": "paciente.nombre", "size": 11 },
  { "type": "signature", "page": 0, "x": 67, "y": 515, "w": 288, "h": 24 },
  { "type": "text", "page": 0, "x": 373, "y": 538, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 4 — Consentimiento para Fotografías ============
 // 1 pág. Encabezado línea y=182.1 (Nombre 65–400.7, Fecha 412.7–547).
 // Parte A: ☐ (65.1,280.0) Sí / (150.0,280.0) No.
 // Redes: ☐ (392.1,370.3) Sí / (426.7,370.3) No.
 // Impresos: ☐ (392.1,392.3) Sí / (426.7,392.3) No.
 // Rostro: ☐ (65.1,432.0) / (198.9,432.0). Nombre: ☐ (65.1,449.4) /
 // (259.7,449.4). La versión nueva YA NO trae la sección de vigencia.
 // Firma: línea y=646.1. Iniciales en el pie.
 "4_Consentimiento_Fotografias.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 0, "x": 65, "y": 284, "src": "f4_parte_a", "value": "Sí autorizo" },
  { "type": "check", "page": 0, "x": 150, "y": 284, "src": "f4_parte_a", "value": "No autorizo" },
  { "type": "check", "page": 0, "x": 392, "y": 374, "src": "f4_redes", "value": "Sí" },
  { "type": "check", "page": 0, "x": 427, "y": 374, "src": "f4_redes", "value": "No" },
  { "type": "check", "page": 0, "x": 392, "y": 396, "src": "f4_impresos", "value": "Sí" },
  { "type": "check", "page": 0, "x": 427, "y": 396, "src": "f4_impresos", "value": "No" },
  { "type": "check", "page": 0, "x": 65, "y": 436, "src": "f4_rostro", "value": "Con mi rostro visible" },
  { "type": "check", "page": 0, "x": 199, "y": 436, "src": "f4_rostro", "value": "Sin mi rostro ni rasgos identificables" },
  { "type": "check", "page": 0, "x": 65, "y": 453, "src": "f4_nombre_publico", "value": "Puede usar/etiquetar mi nombre" },
  { "type": "check", "page": 0, "x": 260, "y": 453, "src": "f4_nombre_publico", "value": "Mantener mi nombre privado" },
  { "type": "signature", "page": 0, "x": 67, "y": 620, "w": 330, "h": 24 },
  { "type": "text", "page": 0, "x": 415, "y": 643, "src": "fecha_hoy", "size": 11 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 }
 ],
 // ============ DOC 5 — Consentimiento de Comunicaciones ============
 // 1 pág. Geometría idéntica a la versión anterior (verificado).
 // Encabezado líneas y=182: Nombre 65–251, Teléfono 263–386, Correo
 // 398–547. Canales y propósitos: mismas ☐. Firma: línea y=560.
 "5_Consentimiento_Comunicaciones.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 265, "y": 179, "src": "paciente.telefono", "size": 11 },
  { "type": "text", "page": 0, "x": 400, "y": 179, "src": "paciente.correo", "size": 11 },
  { "type": "check", "page": 0, "x": 65, "y": 250, "src": "f5_canales", "value": "Llamada" },
  { "type": "check", "page": 0, "x": 138, "y": 250, "src": "f5_canales", "value": "Texto (SMS)" },
  { "type": "check", "page": 0, "x": 230, "y": 250, "src": "f5_canales", "value": "WhatsApp" },
  { "type": "check", "page": 0, "x": 65, "y": 267, "src": "f5_canales", "value": "Correo electrónico" },
  { "type": "check", "page": 0, "x": 190, "y": 267, "src": "f5_canales", "value": "DM por redes sociales" },
  { "type": "check", "page": 0, "x": 65, "y": 318, "src": "f5_propositos", "value": "Citas: recordatorios, confirmaciones y cambios." },
  { "type": "check", "page": 0, "x": 65, "y": 335, "src": "f5_propositos", "value": "Seguimiento y administrativo: cómo se siente, recibos, documentos." },
  { "type": "check", "page": 0, "x": 65, "y": 352, "src": "f5_propositos", "value": "Promociones y noticias (opcional): ofertas y novedades. No es requisito para recibir servicios." },
  { "type": "signature", "page": 0, "x": 67, "y": 534, "w": 330, "h": 24 },
  { "type": "text", "page": 0, "x": 415, "y": 557, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 6 — Política de Citas, Pagos y Cancelaciones ============
 // 1 pág. Solo firma del paciente (línea y=622.0) + fecha. Sin campos
 // de datos y sin línea de iniciales.
 "6_Politica_Citas_Pagos_Cancelaciones.pdf": [
  { "type": "signature", "page": 0, "x": 67, "y": 596, "w": 330, "h": 24 },
  { "type": "text", "page": 0, "x": 415, "y": 619, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 7 — Historial Médico ============
 // Pág 1: encabezados líneas y=207.2 (Nombre 65–326.7, Nacimiento
 // 338.7–469.5, Edad 481.5–547), y=250.0 (Teléfono 65–212.2, Correo
 // 224.2–436.8, Hoy 448.8–547), y=292.7 (Contacto 65–316.7, Motivo
 // 328.8–547). Detalles de condiciones: línea y=475.5.
 // Condiciones: rejilla 3 columnas (☐ x=62.1/222.8/383.4; filas
 // y=344.5/361.9/379.3/396.7/414.1/431.5) — idéntica a la anterior.
 // Cirugías: tabla NUEVA de 4 filas (bordes y=526.8–623.7; bandas
 // 543.8/563.8/583.8/603.7/623.7 → bases 561/581/601/621; columnas
 // x=67/300/380 como antes: separadores 279.5 y 333.0).
 // Medicamentos: pág 1 UNA fila (banda 690.5–710.5 → base 707) y la
 // tabla continúa en la pág 2 con 5 filas (bandas 112.3–132.3,
 // 132.3–152.2, 152.2–172.2, 172.2–192.2, 192.2–212.2 → bases
 // 129/149/169/189/209; columnas x=67/300/380, separadores 268.8/375.9).
 // Pág 2: anticoagulante ☐ (65.1,213.2) / (326.3,213.2); sin alergias
 // ☐ (65.1,264.7); alergias: tabla NUEVA de 2 filas (bandas
 // 308.8–328.8 y 328.8–348.6 → bases 326/346; columnas x=67 y 329 —
 // separador real en 327.1; la versión anterior escribía la reacción
 // en x=300, dentro de la columna equivocada: corregido).
 // Preguntas Sí/No: ☐ x=438.3/472.9; filas y=407.2/428.2/449.2/
 // 470.2/491.2. Firma pág 2: línea y=600.0. Sin línea de iniciales.
 "7_Historial_Medico.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 204, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 341, "y": 204, "src": "paciente.nacimiento", "size": 11 },
  { "type": "text", "page": 0, "x": 484, "y": 204, "src": "f7_edad", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 247, "src": "paciente.telefono", "size": 11 },
  { "type": "text", "page": 0, "x": 226, "y": 247, "src": "paciente.correo", "size": 11 },
  { "type": "text", "page": 0, "x": 451, "y": 247, "src": "fecha_hoy", "size": 11 },
  { "type": "text", "page": 0, "x": 67, "y": 290, "src": "f7_contacto_emergencia", "size": 11 },
  { "type": "text", "page": 0, "x": 331, "y": 290, "src": "f7_motivo_visita", "size": 11 },
  { "type": "text", "page": 0, "x": 67, "y": 473, "src": "f7_condiciones_detalles", "size": 11 },
  { "type": "check", "page": 0, "x": 62, "y": 348, "src": "f7_condiciones", "value": "Presión alta" },
  { "type": "check", "page": 0, "x": 62, "y": 366, "src": "f7_condiciones", "value": "Diabetes" },
  { "type": "check", "page": 0, "x": 62, "y": 383, "src": "f7_condiciones", "value": "Enf. del corazón" },
  { "type": "check", "page": 0, "x": 62, "y": 401, "src": "f7_condiciones", "value": "Tiroides" },
  { "type": "check", "page": 0, "x": 62, "y": 418, "src": "f7_condiciones", "value": "Asma / respiratorio" },
  { "type": "check", "page": 0, "x": 62, "y": 435, "src": "f7_condiciones", "value": "Enf. renal o hepática" },
  { "type": "check", "page": 0, "x": 223, "y": 348, "src": "f7_condiciones", "value": "Colesterol alto" },
  { "type": "check", "page": 0, "x": 223, "y": 366, "src": "f7_condiciones", "value": "Sangra con facilidad" },
  { "type": "check", "page": 0, "x": 223, "y": 383, "src": "f7_condiciones", "value": "Autoinmune (lupus, AR)" },
  { "type": "check", "page": 0, "x": 223, "y": 401, "src": "f7_condiciones", "value": "Cáncer" },
  { "type": "check", "page": 0, "x": 223, "y": 418, "src": "f7_condiciones", "value": "Convulsiones" },
  { "type": "check", "page": 0, "x": 223, "y": 435, "src": "f7_condiciones", "value": "Depresión / ansiedad" },
  { "type": "check", "page": 0, "x": 383, "y": 348, "src": "f7_condiciones", "value": "Ovario poliquístico" },
  { "type": "check", "page": 0, "x": 383, "y": 366, "src": "f7_condiciones", "value": "Herpes labial" },
  { "type": "check", "page": 0, "x": 383, "y": 383, "src": "f7_condiciones", "value": "Queloides / cicatrización" },
  { "type": "check", "page": 0, "x": 383, "y": 401, "src": "f7_condiciones", "value": "Defensas bajas" },
  { "type": "check", "page": 0, "x": 383, "y": 418, "src": "f7_condiciones", "value": "Otra" },
  { "type": "check", "page": 0, "x": 383, "y": 435, "src": "f7_condiciones", "value": "Ninguna" },
  { "type": "text", "page": 0, "x": 268, "y": 404, "src": "f7_cancer_detalle", "size": 10 },
  { "type": "text", "page": 0, "x": 418, "y": 421, "src": "f7_otra_condicion", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 561, "src": "f7_cirugias_0_operacion", "size": 10 },
  { "type": "text", "page": 0, "x": 300, "y": 561, "src": "f7_cirugias_0_ano", "size": 10 },
  { "type": "text", "page": 0, "x": 380, "y": 561, "src": "f7_cirugias_0_comentarios", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 581, "src": "f7_cirugias_1_operacion", "size": 10 },
  { "type": "text", "page": 0, "x": 300, "y": 581, "src": "f7_cirugias_1_ano", "size": 10 },
  { "type": "text", "page": 0, "x": 380, "y": 581, "src": "f7_cirugias_1_comentarios", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 601, "src": "f7_cirugias_2_operacion", "size": 10 },
  { "type": "text", "page": 0, "x": 300, "y": 601, "src": "f7_cirugias_2_ano", "size": 10 },
  { "type": "text", "page": 0, "x": 380, "y": 601, "src": "f7_cirugias_2_comentarios", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 621, "src": "f7_cirugias_3_operacion", "size": 10 },
  { "type": "text", "page": 0, "x": 300, "y": 621, "src": "f7_cirugias_3_ano", "size": 10 },
  { "type": "text", "page": 0, "x": 380, "y": 621, "src": "f7_cirugias_3_comentarios", "size": 10 },
  { "type": "text", "page": 0, "x": 67, "y": 707, "src": "f7_medicamentos_0_medicamento", "size": 10 },
  { "type": "text", "page": 0, "x": 300, "y": 707, "src": "f7_medicamentos_0_dosis", "size": 10 },
  { "type": "text", "page": 0, "x": 380, "y": 707, "src": "f7_medicamentos_0_frecuencia", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 129, "src": "f7_medicamentos_1_medicamento", "size": 10 },
  { "type": "text", "page": 1, "x": 300, "y": 129, "src": "f7_medicamentos_1_dosis", "size": 10 },
  { "type": "text", "page": 1, "x": 380, "y": 129, "src": "f7_medicamentos_1_frecuencia", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 149, "src": "f7_medicamentos_2_medicamento", "size": 10 },
  { "type": "text", "page": 1, "x": 300, "y": 149, "src": "f7_medicamentos_2_dosis", "size": 10 },
  { "type": "text", "page": 1, "x": 380, "y": 149, "src": "f7_medicamentos_2_frecuencia", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 169, "src": "f7_medicamentos_3_medicamento", "size": 10 },
  { "type": "text", "page": 1, "x": 300, "y": 169, "src": "f7_medicamentos_3_dosis", "size": 10 },
  { "type": "text", "page": 1, "x": 380, "y": 169, "src": "f7_medicamentos_3_frecuencia", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 189, "src": "f7_medicamentos_4_medicamento", "size": 10 },
  { "type": "text", "page": 1, "x": 300, "y": 189, "src": "f7_medicamentos_4_dosis", "size": 10 },
  { "type": "text", "page": 1, "x": 380, "y": 189, "src": "f7_medicamentos_4_frecuencia", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 209, "src": "f7_medicamentos_5_medicamento", "size": 10 },
  { "type": "text", "page": 1, "x": 300, "y": 209, "src": "f7_medicamentos_5_dosis", "size": 10 },
  { "type": "text", "page": 1, "x": 380, "y": 209, "src": "f7_medicamentos_5_frecuencia", "size": 10 },
  { "type": "check", "page": 1, "x": 65, "y": 217, "src": "f7_anticoagulante", "value": "Sí, uso aspirina, antiinflamatorio o anticoagulante" },
  { "type": "check", "page": 1, "x": 326, "y": 217, "src": "f7_anticoagulante", "value": "Ninguno de estos" },
  { "type": "check", "page": 1, "x": 65, "y": 269, "src": "f7_sin_alergias", "value": null },
  { "type": "text", "page": 1, "x": 67, "y": 326, "src": "f7_alergias_0_alergico", "size": 10 },
  { "type": "text", "page": 1, "x": 329, "y": 326, "src": "f7_alergias_0_reaccion", "size": 10 },
  { "type": "text", "page": 1, "x": 67, "y": 346, "src": "f7_alergias_1_alergico", "size": 10 },
  { "type": "text", "page": 1, "x": 329, "y": 346, "src": "f7_alergias_1_reaccion", "size": 10 },
  { "type": "check", "page": 1, "x": 438, "y": 411, "src": "f7_embarazo", "value": "Sí" },
  { "type": "check", "page": 1, "x": 473, "y": 411, "src": "f7_embarazo", "value": "No" },
  { "type": "check", "page": 1, "x": 438, "y": 432, "src": "f7_fuma", "value": "Sí" },
  { "type": "check", "page": 1, "x": 473, "y": 432, "src": "f7_fuma", "value": "No" },
  { "type": "check", "page": 1, "x": 438, "y": 453, "src": "f7_isotretinoina", "value": "Sí" },
  { "type": "check", "page": 1, "x": 473, "y": 453, "src": "f7_isotretinoina", "value": "No" },
  { "type": "check", "page": 1, "x": 438, "y": 474, "src": "f7_infeccion", "value": "Sí" },
  { "type": "check", "page": 1, "x": 473, "y": 474, "src": "f7_infeccion", "value": "No" },
  { "type": "check", "page": 1, "x": 438, "y": 495, "src": "f7_reaccion_previa", "value": "Sí" },
  { "type": "check", "page": 1, "x": 473, "y": 495, "src": "f7_reaccion_previa", "value": "No" },
  { "type": "signature", "page": 1, "x": 67, "y": 574, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 597, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 8 — Cuidados Posteriores (solo neuromoduladores) ============
 // Geometría idéntica a la versión anterior (verificado): encabezado
 // líneas y=243 (Nombre 65–251, Tratamiento 263–435, Fecha 447–547).
 // Sin casillas, sin firma y sin línea de iniciales.
 "8_Cuidados_Posteriores.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 240, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 265, "y": 240, "src": "f8_tratamiento_realizado", "size": 11 },
  { "type": "text", "page": 0, "x": 449, "y": 240, "src": "fecha_hoy", "size": 11 }
 ],
 // ============ DOC 9 — Consentimiento · Neuromoduladores (Xeomin) ============
 // La versión nueva ELIMINÓ la tabla de áreas y la casilla "confirmo":
 // la sección 2 es ahora una declaración en texto. Pág 2: ☐ leí
 // (65.1,118.0), ☐ consiento (65.1,148.8); firma línea y=183.8;
 // Declaración de la Doctora con "Firma: ______" (guiones x=104.4–290.2,
 // línea de texto y=257.0–269.8). Iniciales en el pie de ambas páginas.
 "9_Consentimiento_Neuromoduladores_Xeomin.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 1, "x": 65, "y": 122, "src": "f9_lei", "value": null },
  { "type": "check", "page": 1, "x": 65, "y": 153, "src": "f9_consiento", "value": null },
  { "type": "signature", "page": 1, "x": 67, "y": 158, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 181, "src": "fecha_hoy", "size": 11 },
  { "type": "doctor_signature", "page": 1, "x": 104, "y": 244, "w": 186, "h": 24 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 },
  { "type": "initials", "page": 1, "x": 505, "y": 765, "size": 9 }
 ],
 // ============ DOC 10 — Consentimiento · Fillers / Bioestimuladores ============
 // La versión nueva ELIMINÓ la tabla de áreas y la casilla "confirmo".
 // Pág 2: ☐ leí (65.1,183.9), ☐ consiento (65.1,215.2); firma línea
 // y=268.6; Declaración con "Firma: ______" (guiones x=104.4–290.2,
 // texto y=341.9–354.6). Iniciales en ambas páginas.
 "10_Consentimiento_Fillers_Bioestimuladores.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 1, "x": 65, "y": 188, "src": "f10_lei", "value": null },
  { "type": "check", "page": 1, "x": 65, "y": 219, "src": "f10_consiento", "value": null },
  { "type": "signature", "page": 1, "x": 67, "y": 243, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 266, "src": "fecha_hoy", "size": 11 },
  { "type": "doctor_signature", "page": 1, "x": 104, "y": 329, "w": 186, "h": 24 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 },
  { "type": "initials", "page": 1, "x": 505, "y": 765, "size": 9 }
 ],
 // ============ DOC 11 — Consentimiento · Manejo de Peso (GLP-1) ============
 // Geometría idéntica a la versión anterior (verificado). Medicamento:
 // ☐ Semaglutide (65.1,~294), ☐ Tirzepatide (158,~294). Pág 2: ☐ leí
 // (65.1,260.5), ☐ consiento (65.1,291.8); firma línea y=345.2;
 // Declaración con "Firma: ______" (guiones x=104.4–290.2, texto
 // y=418.5–431.2). Iniciales en ambas páginas.
 "11_Consentimiento_Manejo_de_Peso_GLP1.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 0, "x": 65, "y": 298, "src": "f11_medicamento", "value": "Semaglutide" },
  { "type": "check", "page": 0, "x": 158, "y": 298, "src": "f11_medicamento", "value": "Tirzepatide" },
  { "type": "check", "page": 1, "x": 65, "y": 265, "src": "f11_lei", "value": null },
  { "type": "check", "page": 1, "x": 65, "y": 296, "src": "f11_consiento", "value": null },
  { "type": "signature", "page": 1, "x": 67, "y": 319, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 342, "src": "fecha_hoy", "size": 11 },
  { "type": "doctor_signature", "page": 1, "x": 104, "y": 405, "w": 186, "h": 24 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 },
  { "type": "initials", "page": 1, "x": 505, "y": 765, "size": 9 }
 ],
 // ============ DOC 12 — Consentimiento · Escleroterapia (Asclera) ============
 // La versión nueva ELIMINÓ la tabla de áreas y la casilla "confirmo".
 // Pág 2: ☐ leí (65.1,118.0), ☐ consiento (65.1,149.3); firma línea
 // y=202.7; Declaración con "Firma: ______" (guiones x=104.4–290.2,
 // texto y=275.9–288.7). Iniciales en ambas páginas.
 "12_Consentimiento_Escleroterapia_Asclera.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 1, "x": 65, "y": 122, "src": "f12_lei", "value": null },
  { "type": "check", "page": 1, "x": 65, "y": 153, "src": "f12_consiento", "value": null },
  { "type": "signature", "page": 1, "x": 67, "y": 177, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 200, "src": "fecha_hoy", "size": 11 },
  { "type": "doctor_signature", "page": 1, "x": 104, "y": 263, "w": 186, "h": 24 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 },
  { "type": "initials", "page": 1, "x": 505, "y": 765, "size": 9 }
 ],
 // ============ DOC 13 — Consentimiento · Sueroterapia ============
 // La versión nueva ELIMINÓ la tabla de ingredientes y la casilla
 // "confirmo": la sección 2 lista los ingredientes en texto. Pág 2:
 // ☐ leí (65.1,183.9), ☐ consiento (65.1,215.2); firma línea y=268.6;
 // Declaración con "Firma: ______" (guiones x=104.4–290.2, texto
 // y=341.9–354.6). Iniciales en ambas páginas.
 "13_Consentimiento_Sueroterapia.pdf": [
  { "type": "text", "page": 0, "x": 67, "y": 179, "src": "paciente.nombre", "size": 11 },
  { "type": "text", "page": 0, "x": 415, "y": 179, "src": "fecha_hoy", "size": 11 },
  { "type": "check", "page": 1, "x": 65, "y": 188, "src": "f13_lei", "value": null },
  { "type": "check", "page": 1, "x": 65, "y": 219, "src": "f13_consiento", "value": null },
  { "type": "signature", "page": 1, "x": 67, "y": 243, "w": 330, "h": 24 },
  { "type": "text", "page": 1, "x": 415, "y": 266, "src": "fecha_hoy", "size": 11 },
  { "type": "doctor_signature", "page": 1, "x": 104, "y": 329, "w": 186, "h": 24 },
  { "type": "initials", "page": 0, "x": 505, "y": 765, "size": 9 },
  { "type": "initials", "page": 1, "x": 505, "y": 765, "size": 9 }
 ]
};
