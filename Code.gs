/* ======================================================
   RUTINAS GIMNASIO PERSONAL
   Backend Google Apps Script
   Google Sheets como base de datos
   Estructura final usada por la app local
====================================================== */

const CONFIG = {
  SPREADSHEET_ID: "1spjHci5hYZQ_MJTwuuTrLaPHUk83EOdJBOI7zCqbSmQ",
  APP_NAME: "Rutinas Gimnasio Personal",
  SHEETS: {
    CONFIG: "00 Config",
    RUTINAS: "01 Rutinas",
    EJERCICIOS: "02 Ejercicios",
    LINEAS: "03 Rutina Lineas",
    CAMPOS: "04 Campos Rutina",
    ARCHIVOS: "05 Archivos PDF"
  }
};

function doGet(e) {
  return handleRequest_(e, "GET");
}

function doPost(e) {
  return handleRequest_(e, "POST");
}

function handleRequest_(e, method) {
  try {
    const params = e && e.parameter ? e.parameter : {};
    const action = String(params.action || "health").trim();
    const callback = String(params.callback || "").trim();
    const payload = parsePayload_(e, method);

    let result;

    switch (action) {
      case "health":
        result = health_();
        break;

      case "getMasterData":
        result = getMasterData_();
        break;

      case "getRoutine":
        result = getRoutine_(payload.idRutina || params.idRutina);
        break;

      case "createRoutine":
        result = createRoutine_(payload);
        break;

      case "addExerciseLine":
        result = addExerciseLine_(payload);
        break;

      case "createExercise":
        result = createExercise_(payload);
        break;

      case "updateExercise":
        result = updateExercise_(payload);
        break;

      case "deactivateExercise":
      case "deleteExercise":
        result = deactivateExercise_(payload);
        break;

      case "updateLine":
        result = updateLine_(payload);
        break;

      case "deleteLine":
        result = deleteLine_(payload);
        break;

      case "generatePdf":
        result = generatePdf_(payload.idRutina || params.idRutina);
        break;

      default:
        throw new Error("Accion no soportada: " + action);
    }

    return output_({ ok: true, data: result }, callback);
  } catch (err) {
    return output_({ ok: false, error: String(err && err.message ? err.message : err) }, e && e.parameter ? e.parameter.callback : "");
  }
}

function parsePayload_(e, method) {
  const params = e && e.parameter ? e.parameter : {};

  if (method === "POST" && e && e.postData && e.postData.contents) {
    try {
      return JSON.parse(e.postData.contents);
    } catch (err) {
      throw new Error("El cuerpo POST no es JSON valido");
    }
  }

  if (params.payload) {
    try {
      return JSON.parse(params.payload);
    } catch (err) {
      throw new Error("El parametro payload no es JSON valido");
    }
  }

  return {};
}

function output_(obj, callback) {
  const json = JSON.stringify(obj);

  if (callback && /^[A-Za-z_$][A-Za-z0-9_$\.]*$/.test(callback)) {
    return ContentService
      .createTextOutput(callback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function ss_() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function sheet_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) throw new Error("No existe la hoja: " + name);
  return sh;
}

function health_() {
  return {
    app: CONFIG.APP_NAME,
    spreadsheetId: CONFIG.SPREADSHEET_ID,
    time: new Date().toISOString(),
    status: "OK"
  };
}

/* ======================================================
   LECTURA GENERAL
====================================================== */

function getMasterData_() {
  return {
    config: readObjects_(CONFIG.SHEETS.CONFIG),
    rutinas: readObjects_(CONFIG.SHEETS.RUTINAS),
    ejercicios: readObjects_(CONFIG.SHEETS.EJERCICIOS),
    campos: readObjects_(CONFIG.SHEETS.CAMPOS),
    archivos: readObjects_(CONFIG.SHEETS.ARCHIVOS)
  };
}

function getRoutine_(idRutina) {
  idRutina = norm_(idRutina);
  if (!idRutina) throw new Error("Falta ID Rutina");

  const rutinas = readObjects_(CONFIG.SHEETS.RUTINAS);
  const campos = readObjects_(CONFIG.SHEETS.CAMPOS);
  const lineas = readObjects_(CONFIG.SHEETS.LINEAS);

  const rutina = rutinas.find(r => norm_(r["ID Rutina"]) === idRutina);
  if (!rutina) throw new Error("No se encontro la rutina " + idRutina);

  const camposRutina = campos.find(c => norm_(c["ID Rutina"]) === idRutina) || {
    "ID Rutina": idRutina,
    "C1 Label": "C1",
    "C2 Label": "C2",
    "C3 Label": "C3",
    "Nota Label": "Nota"
  };

  const lineasRutina = lineas
    .filter(l => norm_(l["ID Rutina"]) === idRutina)
    .sort((a, b) => {
      const od = toNumber_(a["Orden Dia"]) - toNumber_(b["Orden Dia"]);
      if (od !== 0) return od;
      return toNumber_(a["Orden Ejercicio"]) - toNumber_(b["Orden Ejercicio"]);
    });

  return {
    rutina: rutina,
    campos: camposRutina,
    semanas: buildWeeks_(toNumber_(rutina["Cantidad Semanas"] || 9)),
    lineas: lineasRutina
  };
}

function readObjects_(sheetName) {
  const sh = sheet_(sheetName);
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();

  if (lastRow < 1 || lastCol < 1) return [];

  const values = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const headers = values[0].map(h => String(h || "").trim());

  return values.slice(1)
    .filter(row => row.some(cell => String(cell || "").trim() !== ""))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => {
        if (h) obj[h] = row[i] !== undefined ? row[i] : "";
      });
      return obj;
    });
}

function buildWeeks_(count) {
  const total = Math.max(1, Math.min(9, Number(count || 9)));
  const semanas = [];

  for (let i = 1; i <= total; i++) {
    const key = "SEM " + String(i).padStart(2, "0");
    semanas.push({
      index: i,
      key: key,
      label: i === 5 ? "Semana 5" : "Semana " + i,
      c1: key + " C1",
      c2: key + " C2",
      c3: key + " C3",
      nota: key + " Nota"
    });
  }

  return semanas;
}

/* ======================================================
   CREACION DE RUTINA
====================================================== */

function createRoutine_(payload) {
  const nombre = clean_(payload.nombreRutina || payload.nombre || "Nueva Rutina");
  const persona = clean_(payload.persona || "Matias Henquin");
  const objetivo = clean_(payload.objetivo || "General");
  const cantidadSemanas = clamp_(toNumber_(payload.cantidadSemanas || 4), 1, 9);
  const cantidadDias = clamp_(toNumber_(payload.cantidadDias || 3), 1, 7);
  const c1 = clean_(payload.c1Label || "S");
  const c2 = clean_(payload.c2Label || "R");
  const c3 = clean_(payload.c3Label || "KG");
  const estado = clean_(payload.estado || "Activa");
  const observaciones = clean_(payload.observaciones || "Rutina creada desde la aplicacion");

  const idRutina = nextRoutineId_();

  appendObject_(CONFIG.SHEETS.RUTINAS, {
    "ID Rutina": idRutina,
    "Nombre Rutina": nombre,
    "Persona": persona,
    "Objetivo": objetivo,
    "Cantidad Semanas": String(cantidadSemanas),
    "Cantidad Dias": String(cantidadDias),
    "Formato Campos": [c1, c2, c3].join(" "),
    "Estado": estado,
    "Fecha Creacion": Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy"),
    "Observaciones": observaciones
  });

  appendObject_(CONFIG.SHEETS.CAMPOS, {
    "ID Rutina": idRutina,
    "C1 Label": c1,
    "C2 Label": c2,
    "C3 Label": c3,
    "Nota Label": "Nota",
    "Descripcion": "Campos personalizados de la rutina"
  });

  for (let d = 1; d <= cantidadDias; d++) {
    const idLinea = "LIN " + String(d).padStart(3, "0");
    appendRoutineLine_({
      "ID Rutina": idRutina,
      "ID Linea": idLinea,
      "Tipo Linea": "DIA",
      "Dia": "Dia " + d,
      "Orden Dia": String(d),
      "Orden Ejercicio": "0",
      "ID Ejercicio": "",
      "Ejercicio Manual": "Dia " + d,
      "Observacion": ""
    });
  }

  return getRoutine_(idRutina);
}

function nextRoutineId_() {
  const rutinas = readObjects_(CONFIG.SHEETS.RUTINAS);
  let max = 0;

  rutinas.forEach(r => {
    const id = String(r["ID Rutina"] || "");
    const m = id.match(/RUT\s+(\d+)/i);
    if (m) max = Math.max(max, Number(m[1]));
  });

  return "RUT " + String(max + 1).padStart(3, "0");
}

/* ======================================================
   CATALOGO DE EJERCICIOS
====================================================== */

function createExercise_(payload) {
  const nombre = clean_(payload.nombreEjercicio || payload["Nombre Ejercicio"]);
  if (!nombre) throw new Error("Falta Nombre Ejercicio");

  const obj = {
    "ID Ejercicio": nextExerciseId_(),
    "Nombre Ejercicio": nombre,
    "Grupo Muscular": clean_(payload.grupoMuscular || payload["Grupo Muscular"] || "Otro"),
    "Equipamiento": clean_(payload.equipamiento || payload["Equipamiento"] || ""),
    "Tipo": clean_(payload.tipo || payload["Tipo"] || ""),
    "Activo": normalizeActive_(payload.activo || payload["Activo"] || "TRUE")
  };

  appendObject_(CONFIG.SHEETS.EJERCICIOS, obj, true);
  return obj;
}

function updateExercise_(payload) {
  const idEjercicio = norm_(payload.idEjercicio || payload["ID Ejercicio"]);
  const updates = payload.updates || {};
  ["Nombre Ejercicio", "Grupo Muscular", "Equipamiento", "Tipo", "Activo"].forEach(key => {
    if (updates[key] === undefined && payload[key] !== undefined) updates[key] = payload[key];
  });

  if (!idEjercicio) throw new Error("Falta ID Ejercicio");

  const sh = sheet_(CONFIG.SHEETS.EJERCICIOS);
  const data = sh.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h || "").trim());
  const colId = headers.indexOf("ID Ejercicio");

  if (colId < 0) throw new Error("Falta encabezado ID Ejercicio");

  let targetRow = -1;
  for (let i = 1; i < data.length; i++) {
    if (norm_(data[i][colId]) === idEjercicio) {
      targetRow = i + 1;
      break;
    }
  }

  if (targetRow < 0) throw new Error("No se encontro el ejercicio " + idEjercicio);

  const allowed = ["Nombre Ejercicio", "Grupo Muscular", "Equipamiento", "Tipo", "Activo"];
  allowed.forEach(key => {
    if (updates[key] === undefined) return;
    const col = headers.indexOf(key);
    if (col >= 0) {
      const value = key === "Activo" ? normalizeActive_(updates[key]) : clean_(updates[key]);
      const cell = sh.getRange(targetRow, col + 1);
      cell.setNumberFormat("@");
      cell.setValue(value);
    }
  });

  return { idEjercicio: idEjercicio, updates: updates };
}

function deactivateExercise_(payload) {
  const idEjercicio = norm_(payload.idEjercicio || payload["ID Ejercicio"]);
  if (!idEjercicio) throw new Error("Falta ID Ejercicio");

  return updateExercise_({
    idEjercicio: idEjercicio,
    updates: { "Activo": "FALSE" }
  });
}

function nextExerciseId_() {
  const ejercicios = readObjects_(CONFIG.SHEETS.EJERCICIOS);
  let max = 0;

  ejercicios.forEach(e => {
    const id = String(e["ID Ejercicio"] || "");
    const m = id.match(/EJ\s+(\d+)/i);
    if (m) max = Math.max(max, Number(m[1]));
  });

  return "EJ " + String(max + 1).padStart(3, "0");
}

function normalizeActive_(value) {
  const raw = String(value === null || value === undefined ? "" : value).trim().toUpperCase();
  if (["FALSE", "NO", "0", "INACTIVO"].indexOf(raw) >= 0) return "FALSE";
  return "TRUE";
}

/* ======================================================
   LINEAS DE RUTINA
====================================================== */

function addExerciseLine_(payload) {
  const idRutina = norm_(payload.idRutina);
  if (!idRutina) throw new Error("Falta ID Rutina");

  const dia = clean_(payload.dia || "Dia 1");
  const ordenDia = String(toNumber_(payload.ordenDia || guessOrdenDia_(idRutina, dia) || 1));
  const ordenEjercicio = String(nextExerciseOrder_(idRutina, dia));
  const idLinea = nextLineId_(idRutina);
  const idEjercicio = clean_(payload.idEjercicio || "");
  const ejercicioManual = clean_(payload.ejercicioManual || payload.nombreEjercicio || "Nuevo ejercicio");
  const observacion = clean_(payload.observacion || "");

  const line = appendRoutineLine_({
    "ID Rutina": idRutina,
    "ID Linea": idLinea,
    "Tipo Linea": "EJERCICIO",
    "Dia": dia,
    "Orden Dia": ordenDia,
    "Orden Ejercicio": ordenEjercicio,
    "ID Ejercicio": idEjercicio,
    "Ejercicio Manual": ejercicioManual,
    "Observacion": observacion
  });

  return line;
}

function appendRoutineLine_(baseObj) {
  const obj = Object.assign({}, baseObj);

  for (let s = 1; s <= 9; s++) {
    const key = "SEM " + String(s).padStart(2, "0");
    obj[key + " C1"] = obj[key + " C1"] || "";
    obj[key + " C2"] = obj[key + " C2"] || "";
    obj[key + " C3"] = obj[key + " C3"] || "";
    obj[key + " Nota"] = obj[key + " Nota"] || "";
  }

  appendObject_(CONFIG.SHEETS.LINEAS, obj, true);
  return obj;
}

function updateLine_(payload) {
  const idRutina = norm_(payload.idRutina);
  const idLinea = norm_(payload.idLinea);
  const updates = payload.updates || {};

  if (!idRutina) throw new Error("Falta ID Rutina");
  if (!idLinea) throw new Error("Falta ID Linea");

  const sh = sheet_(CONFIG.SHEETS.LINEAS);
  const data = sh.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h || "").trim());
  const colRutina = headers.indexOf("ID Rutina");
  const colLinea = headers.indexOf("ID Linea");

  if (colRutina < 0 || colLinea < 0) throw new Error("Faltan encabezados ID Rutina o ID Linea");

  let targetRow = -1;
  for (let i = 1; i < data.length; i++) {
    if (norm_(data[i][colRutina]) === idRutina && norm_(data[i][colLinea]) === idLinea) {
      targetRow = i + 1;
      break;
    }
  }

  if (targetRow < 0) throw new Error("No se encontro la linea " + idLinea + " en " + idRutina);

  Object.keys(updates).forEach(key => {
    const col = headers.indexOf(key);
    if (col >= 0) {
      const cell = sh.getRange(targetRow, col + 1);
      cell.setNumberFormat("@");
      cell.setValue(clean_(updates[key]));
    }
  });

  return { idRutina: idRutina, idLinea: idLinea, updates: updates };
}

function deleteLine_(payload) {
  const idRutina = norm_(payload.idRutina);
  const idLinea = norm_(payload.idLinea);

  if (!idRutina) throw new Error("Falta ID Rutina");
  if (!idLinea) throw new Error("Falta ID Linea");

  const sh = sheet_(CONFIG.SHEETS.LINEAS);
  const data = sh.getDataRange().getDisplayValues();
  const headers = data[0].map(h => String(h || "").trim());
  const colRutina = headers.indexOf("ID Rutina");
  const colLinea = headers.indexOf("ID Linea");

  for (let i = 1; i < data.length; i++) {
    if (norm_(data[i][colRutina]) === idRutina && norm_(data[i][colLinea]) === idLinea) {
      sh.deleteRow(i + 1);
      return { deleted: true, idRutina: idRutina, idLinea: idLinea };
    }
  }

  throw new Error("No se encontro la linea para borrar");
}

function nextLineId_(idRutina) {
  const lineas = readObjects_(CONFIG.SHEETS.LINEAS).filter(l => norm_(l["ID Rutina"]) === idRutina);
  let max = 0;

  lineas.forEach(l => {
    const m = String(l["ID Linea"] || "").match(/LIN\s+(\d+)/i);
    if (m) max = Math.max(max, Number(m[1]));
  });

  return "LIN " + String(max + 1).padStart(3, "0");
}

function nextExerciseOrder_(idRutina, dia) {
  const lineas = readObjects_(CONFIG.SHEETS.LINEAS)
    .filter(l => norm_(l["ID Rutina"]) === idRutina && clean_(l["Dia"]) === clean_(dia));

  let max = 0;
  lineas.forEach(l => {
    max = Math.max(max, toNumber_(l["Orden Ejercicio"]));
  });

  return max + 1;
}

function guessOrdenDia_(idRutina, dia) {
  const lineas = readObjects_(CONFIG.SHEETS.LINEAS)
    .filter(l => norm_(l["ID Rutina"]) === idRutina && clean_(l["Dia"]) === clean_(dia));

  if (lineas.length) return toNumber_(lineas[0]["Orden Dia"]);

  const m = String(dia || "").match(/(\d+)/);
  return m ? Number(m[1]) : 1;
}

/* ======================================================
   PDF EN DRIVE
====================================================== */

function generatePdf_(idRutina) {
  idRutina = norm_(idRutina);
  if (!idRutina) throw new Error("Falta ID Rutina");

  const data = getRoutine_(idRutina);
  const html = buildPdfHtml_(data);
  const safeName = cleanFileName_(data.rutina["Nombre Rutina"] || idRutina);
  const fileName = safeName + " " + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd HHmm") + ".pdf";

  const htmlBlob = Utilities.newBlob(html, "text/html", safeName + ".html");
  const pdfBlob = htmlBlob.getAs(MimeType.PDF).setName(fileName);
  const file = DriveApp.createFile(pdfBlob);

  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    // Si la cuenta no permite cambiar permisos, igual se devuelve el archivo creado.
  }

  const idArchivo = "PDF " + String(readObjects_(CONFIG.SHEETS.ARCHIVOS).length + 1).padStart(3, "0");

  appendObject_(CONFIG.SHEETS.ARCHIVOS, {
    "ID Archivo": idArchivo,
    "ID Rutina": idRutina,
    "Tipo Archivo": "PDF",
    "Nombre Archivo": fileName,
    "URL": file.getUrl(),
    "Fecha Creacion": Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"),
    "Observacion": "PDF generado desde Apps Script"
  });

  return {
    idArchivo: idArchivo,
    fileName: fileName,
    url: file.getUrl()
  };
}

function buildPdfHtml_(data) {
  const rutina = data.rutina;
  const campos = data.campos;
  const semanas = data.semanas;
  const lineas = data.lineas;

  let html = "";
  html += "<!doctype html><html><head><meta charset='UTF 8'>";
  html += "<style>";
  html += "body{font-family:Arial,sans-serif;font-size:11px;color:#222}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:10px 0 5px;background:#e8f0fe;padding:6px}.meta{margin-bottom:12px;color:#555}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #777;padding:4px;text-align:center;vertical-align:middle;word-wrap:break-word}th{background:#4285f4;color:#fff}.exercise{text-align:left;font-weight:bold}.day{background:#e8f0fe;font-weight:bold;text-align:left}.note{color:#666}small{font-size:9px;color:#555}";
  html += "</style></head><body>";
  html += "<h1>" + esc_(rutina["Nombre Rutina"] || rutina["ID Rutina"]) + "</h1>";
  html += "<div class='meta'>Objetivo: " + esc_(rutina["Objetivo"] || "") + " | Semanas: " + esc_(rutina["Cantidad Semanas"] || "") + " | Dias: " + esc_(rutina["Cantidad Dias"] || "") + "</div>";

  html += "<table>";
  html += "<thead><tr><th rowspan='2' style='width:18%'>Ejercicio</th>";
  semanas.forEach(s => html += "<th colspan='4'>" + esc_(s.label) + "</th>");
  html += "</tr><tr>";
  semanas.forEach(() => {
    html += "<th>" + esc_(campos["C1 Label"] || "C1") + "</th>";
    html += "<th>" + esc_(campos["C2 Label"] || "C2") + "</th>";
    html += "<th>" + esc_(campos["C3 Label"] || "C3") + "</th>";
    html += "<th>Nota</th>";
  });
  html += "</tr></thead><tbody>";

  lineas.forEach(l => {
    if (String(l["Tipo Linea"] || "").toUpperCase() === "DIA") {
      html += "<tr><td class='day' colspan='" + (1 + semanas.length * 4) + "'>" + esc_(l["Ejercicio Manual"] || l["Dia"] || "Dia") + " " + esc_(l["Observacion"] || "") + "</td></tr>";
      return;
    }

    html += "<tr><td class='exercise'>" + esc_(l["Ejercicio Manual"] || "") + "<br><small>" + esc_(l["Observacion"] || "") + "</small></td>";
    semanas.forEach(s => {
      html += "<td>" + esc_(l[s.c1] || "") + "</td>";
      html += "<td>" + esc_(l[s.c2] || "") + "</td>";
      html += "<td>" + esc_(l[s.c3] || "") + "</td>";
      html += "<td class='note'>" + esc_(l[s.nota] || "") + "</td>";
    });
    html += "</tr>";
  });

  html += "</tbody></table></body></html>";
  return html;
}

/* ======================================================
   ESCRITURA GENERICA
====================================================== */

function appendObject_(sheetName, obj, forceText) {
  const sh = sheet_(sheetName);
  const lastCol = sh.getLastColumn();
  const headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h || "").trim());
  const row = headers.map(h => obj[h] !== undefined ? obj[h] : "");
  const targetRow = sh.getLastRow() + 1;

  if (forceText) {
    sh.getRange(targetRow, 1, 1, lastCol).setNumberFormat("@");
  }

  sh.getRange(targetRow, 1, 1, lastCol).setValues([row]);
  return obj;
}

/* ======================================================
   UTILIDADES
====================================================== */

function norm_(value) {
  return String(value || "").trim().replace(/\s+/g, " ").toUpperCase();
}

function clean_(value) {
  return String(value === null || value === undefined ? "" : value).trim().replace(/\s+/g, " ");
}

function toNumber_(value) {
  if (value instanceof Date) return 0;
  const n = Number(String(value || "0").replace(",", "."));
  return isNaN(n) ? 0 : n;
}

function clamp_(n, min, max) {
  return Math.max(min, Math.min(max, Number(n || min)));
}

function esc_(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function cleanFileName_(value) {
  return clean_(value).replace(/[\\\/:*?"<>|]/g, " ").replace(/\s+/g, " ").trim() || "Rutina";
}

/* ======================================================
   MENU EN GOOGLE SHEETS
====================================================== */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Rutinas")
    .addItem("Probar API", "probarApiRutinas")
    .addToUi();
}

function probarApiRutinas() {
  const result = getMasterData_();
  SpreadsheetApp.getUi().alert("API OK. Rutinas encontradas: " + result.rutinas.length);
}
