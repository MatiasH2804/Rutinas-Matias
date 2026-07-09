/* ======================================================
   RUTINAS GIMNASIO PERSONAL
   Frontend local HTML CSS JS
   API Google Apps Script mediante JSONP
====================================================== */

const API_URL = "https://script.google.com/macros/s/AKfycbxSYJS6SDcGZxh4cqscZZP5ZqFRxGyz6byqS0SjiEdVMFaCe6LxFj2l4tfmP5oPC8N8vQ/exec";

const DATA_CACHE_VERSION = "v2";

const CACHE_KEYS = {
  MASTER: "rutinas gimnasia master " + DATA_CACHE_VERSION,
  ROUTINE_PREFIX: "rutinas gimnasia rutina " + DATA_CACHE_VERSION + " "
};

const ROUTINE_CACHE_TTL = 10 * 60 * 1000;

const EXERCISE_GROUPS = [
  "Pecho",
  "Espalda",
  "Hombros",
  "Piernas",
  "Cuadriceps",
  "Isquios",
  "Gluteos",
  "Biceps",
  "Triceps",
  "Abdomen",
  "Gemelos",
  "Full Body",
  "Otro"
];

const state = {
  master: null,
  currentRoutineId: null,
  currentRoutine: null,
  currentView: "routines",
  routineRequestId: 0,
  exerciseSuggestionCell: null,
  busy: false
};

const dom = {};

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
  clearOldAppCaches();
  bindDom();
  bindEvents();
  loadMasterData();
  registerServiceWorker();
}

function bindDom() {
  dom.routinesSidebar = document.getElementById("routinesSidebar");
  dom.routinesView = document.getElementById("routinesView");
  dom.exercisesView = document.getElementById("exercisesView");
  dom.btnViewRoutines = document.getElementById("btnViewRoutines");
  dom.btnViewExercises = document.getElementById("btnViewExercises");
  dom.statusBar = document.getElementById("statusBar");
  dom.exerciseStatusBar = document.getElementById("exerciseStatusBar");
  dom.routineList = document.getElementById("routineList");
  dom.routineCount = document.getElementById("routineCount");
  dom.routineIdLabel = document.getElementById("routineIdLabel");
  dom.routineTitle = document.getElementById("routineTitle");
  dom.routineMeta = document.getElementById("routineMeta");
  dom.routineTableWrap = document.getElementById("routineTableWrap");
  dom.fieldLegend = document.getElementById("fieldLegend");

  dom.btnReload = document.getElementById("btnReload");
  dom.btnNewRoutine = document.getElementById("btnNewRoutine");
  dom.btnAddExercise = document.getElementById("btnAddExercise");
  dom.btnPrint = document.getElementById("btnPrint");

  dom.newRoutineModal = document.getElementById("newRoutineModal");
  dom.newRoutineForm = document.getElementById("newRoutineForm");
  dom.addExerciseModal = document.getElementById("addExerciseModal");
  dom.addExerciseForm = document.getElementById("addExerciseForm");
  dom.addExerciseDay = document.getElementById("addExerciseDay");
  dom.exerciseSelect = document.getElementById("exerciseSelect");
  dom.exerciseManual = document.getElementById("exerciseManual");
  dom.exercisesSection = document.getElementById("exercisesSection");
  dom.exerciseSearch = document.getElementById("exerciseSearch");
  dom.btnNewExercise = document.getElementById("btnNewExercise");
  dom.exerciseFormModal = document.getElementById("exerciseFormModal");
  dom.exerciseForm = document.getElementById("exerciseForm");
  dom.exerciseFormTitle = document.getElementById("exerciseFormTitle");
  dom.exerciseFormId = document.getElementById("exerciseFormId");
  dom.exerciseFormName = document.getElementById("exerciseFormName");
  dom.exerciseFormGroup = document.getElementById("exerciseFormGroup");
  dom.exerciseFormEquipment = document.getElementById("exerciseFormEquipment");
  dom.exerciseFormType = document.getElementById("exerciseFormType");
  dom.exerciseFormActive = document.getElementById("exerciseFormActive");
  dom.exerciseGroupOptions = document.getElementById("exerciseGroupOptions");
  dom.exerciseSuggestions = document.createElement("div");
  dom.exerciseSuggestions.className = "exerciseSuggestions";
  dom.exerciseSuggestions.hidden = true;
  document.body.appendChild(dom.exerciseSuggestions);
}

function bindEvents() {
  dom.btnViewRoutines.addEventListener("click", () => switchView("routines"));
  dom.btnViewExercises.addEventListener("click", () => switchView("exercises"));
  dom.btnReload.addEventListener("click", () => loadMasterData(true));
  dom.btnNewRoutine.addEventListener("click", () => openModal("newRoutineModal"));
  dom.btnAddExercise.addEventListener("click", openAddExerciseModal);
  dom.btnPrint.addEventListener("click", () => window.print());
  window.addEventListener("beforeprint", () => document.body.classList.add("printRoutineOnly"));
  window.addEventListener("afterprint", () => document.body.classList.remove("printRoutineOnly"));

  dom.newRoutineForm.addEventListener("submit", submitNewRoutine);
  dom.addExerciseForm.addEventListener("submit", submitAddExercise);
  dom.btnNewExercise.addEventListener("click", () => openExerciseForm());
  dom.exerciseSearch.addEventListener("input", renderExercisesSection);
  dom.exerciseForm.addEventListener("submit", submitExerciseForm);

  document.querySelectorAll("[data-close-modal]").forEach(btn => {
    btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
  });

  document.addEventListener("click", event => {
    const clickedExerciseCell = event.target && event.target.matches && event.target.matches('[data-field="Ejercicio Manual"]');
    if (!dom.exerciseSuggestions.hidden && !dom.exerciseSuggestions.contains(event.target) && !clickedExerciseCell) {
      hideExerciseSuggestions();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeModal("newRoutineModal");
      closeModal("addExerciseModal");
      closeModal("exerciseFormModal");
      hideExerciseSuggestions();
    }
  });
}

function switchView(view) {
  state.currentView = view === "exercises" ? "exercises" : "routines";
  const showExercises = state.currentView === "exercises";

  dom.routinesView.hidden = showExercises;
  dom.routinesSidebar.hidden = showExercises;
  dom.exercisesView.hidden = !showExercises;
  dom.btnViewRoutines.classList.toggle("active", !showExercises);
  dom.btnViewExercises.classList.toggle("active", showExercises);
  dom.btnNewRoutine.hidden = showExercises;

  if (showExercises) {
    renderExercisesSection();
  } else {
    hideExerciseSuggestions();
  }
}

/* ======================================================
   API JSONP
====================================================== */

function api(action, payload = {}) {
  return new Promise((resolve, reject) => {
    const callbackName = "__rutinasCallback" + Date.now() + Math.floor(Math.random() * 100000);
    const script = document.createElement("script");
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Tiempo de espera agotado al consultar Apps Script"));
    }, 25000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = response => {
      cleanup();
      if (!response || response.ok !== true) {
        reject(new Error(response && response.error ? response.error : "Respuesta inválida de la API"));
        return;
      }
      resolve(response.data);
    };

    const url = new URL(API_URL);
    url.searchParams.set("action", action);
    url.searchParams.set("callback", callbackName);
    url.searchParams.set("payload", JSON.stringify(payload));
    url.searchParams.set("t", String(Date.now()));

    script.onerror = () => {
      cleanup();
      reject(new Error("No se pudo conectar con Apps Script"));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

/* ======================================================
   CARGA PRINCIPAL
====================================================== */

async function loadMasterData(force = false) {
  setBusy(true, "Cargando datos principales...");

  try {
    if (!force) {
      const cached = readCache(CACHE_KEYS.MASTER);
      if (cached) {
        state.master = cached;
        renderRoutineList();
        renderExercisesSection();
      }
    }

    const data = await api("getMasterData");
    state.master = data;
    writeCache(CACHE_KEYS.MASTER, data);
    renderRoutineList();
    renderExercisesSection();

    const firstId = state.currentRoutineId || getFirstRoutineId();
    if (firstId) await selectRoutine(firstId);
    preloadRoutineCaches();

    setStatus("Datos cargados correctamente", "ok");
  } catch (error) {
    const cached = readCache(CACHE_KEYS.MASTER);
    if (cached) {
      state.master = cached;
      renderRoutineList();
      renderExercisesSection();
      setStatus("Sin conexión directa. Mostrando datos guardados localmente.", "warn");
    } else {
      setStatus("Error al cargar datos: " + error.message, "error");
    }
  } finally {
    setBusy(false);
  }
}

function renderRoutineList() {
  const rutinas = getRutinas();
  dom.routineCount.textContent = rutinas.length;

  if (!rutinas.length) {
    dom.routineList.innerHTML = `<div class="emptySmall">No hay rutinas cargadas.</div>`;
    return;
  }

  dom.routineList.innerHTML = rutinas.map(r => {
    const id = r["ID Rutina"] || "";
    const active = id === state.currentRoutineId ? " active" : "";
    return `
      <button class="routineItem${active}" data-routine-id="${escapeAttr(id)}">
        <strong>${escapeHtml(r["Nombre Rutina"] || id)}</strong>
        <span>${escapeHtml(id)} · ${escapeHtml(r["Cantidad Semanas"] || "")} semanas · ${escapeHtml(r["Cantidad Dias"] || "")} días</span>
      </button>
    `;
  }).join("");

  dom.routineList.querySelectorAll("[data-routine-id]").forEach(btn => {
    btn.addEventListener("click", () => selectRoutine(btn.dataset.routineId));
  });
}

function renderExercisesSection() {
  if (!dom.exercisesSection) return;

  const query = normalizeText(dom.exerciseSearch ? dom.exerciseSearch.value : "");
  const ejercicios = getEjercicios()
    .filter(e => !query || normalizeText(e["Nombre Ejercicio"]).includes(query))
    .sort((a, b) => String(a["Nombre Ejercicio"] || "").localeCompare(String(b["Nombre Ejercicio"] || ""), "es"));

  const groups = {};
  ejercicios.forEach(e => {
    const group = e["Grupo Muscular"] || "Otro";
    if (!groups[group]) groups[group] = [];
    groups[group].push(e);
  });

  const groupNames = Object.keys(groups).sort((a, b) => a.localeCompare(b, "es"));
  renderExerciseGroupOptions();

  if (!groupNames.length) {
    dom.exercisesSection.innerHTML = `<div class="emptySmall">No hay ejercicios para mostrar.</div>`;
    return;
  }

  dom.exercisesSection.innerHTML = groupNames.map(group => `
    <section class="exerciseGroup">
      <div class="exerciseGroupHeader">
        <h3>${escapeHtml(group)}</h3>
        <span class="pill">${groups[group].length}</span>
      </div>
      <div class="exerciseCards">
        ${groups[group].map(e => {
          const id = e["ID Ejercicio"] || "";
          const active = isExerciseActive(e);
          return `
            <article class="exerciseCard${active ? "" : " inactive"}">
              <div>
                <strong>${escapeHtml(e["Nombre Ejercicio"] || "Sin nombre")}</strong>
                <span>${escapeHtml(e["Equipamiento"] || "Sin equipamiento")} ${escapeHtml(e["Tipo"] ? " - " + e["Tipo"] : "")}</span>
              </div>
              <div class="exerciseCardActions">
                <span class="exerciseState">${active ? "Activo" : "Inactivo"}</span>
                <button type="button" class="btn btnSecondary btnSmall" data-edit-exercise="${escapeAttr(id)}">Editar</button>
                <button type="button" class="miniDanger" data-deactivate-exercise="${escapeAttr(id)}">Desactivar</button>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    </section>
  `).join("");

  bindExerciseEvents();
}

function bindExerciseEvents() {
  dom.exercisesSection.querySelectorAll("[data-edit-exercise]").forEach(btn => {
    btn.addEventListener("click", () => {
      const exercise = getEjercicios().find(e => e["ID Ejercicio"] === btn.dataset.editExercise);
      openExerciseForm(exercise);
    });
  });

  dom.exercisesSection.querySelectorAll("[data-deactivate-exercise]").forEach(btn => {
    btn.addEventListener("click", () => deactivateExercise(btn.dataset.deactivateExercise));
  });
}

function openExerciseForm(exercise) {
  const data = exercise || {};
  dom.exerciseForm.reset();
  dom.exerciseFormTitle.textContent = data["ID Ejercicio"] ? "Editar ejercicio" : "Nuevo ejercicio";
  dom.exerciseFormId.value = data["ID Ejercicio"] || "";
  dom.exerciseFormName.value = data["Nombre Ejercicio"] || "";
  dom.exerciseFormGroup.value = data["Grupo Muscular"] || "";
  dom.exerciseFormEquipment.value = data["Equipamiento"] || "";
  dom.exerciseFormType.value = data["Tipo"] || "";
  dom.exerciseFormActive.value = normalizeBoolValue(data["Activo"], true);
  renderExerciseGroupOptions();
  openModal("exerciseFormModal");
  dom.exerciseFormName.focus();
}

async function submitExerciseForm(event) {
  event.preventDefault();
  const payload = formToObject(dom.exerciseForm);
  const idEjercicio = payload.idEjercicio;

  try {
    setBusy(true, idEjercicio ? "Actualizando ejercicio..." : "Creando ejercicio...");
    if (idEjercicio) {
      await updateExercise(idEjercicio, payload);
    } else {
      await createExercise(payload);
    }
    closeModal("exerciseFormModal");
    await refreshMasterKeepingRoutine();
    switchView("exercises");
    setStatus("CatÃ¡logo de ejercicios actualizado", "ok");
  } catch (error) {
    setStatus("No se pudo guardar el ejercicio: " + error.message, "error");
  } finally {
    setBusy(false);
  }
}

function createExercise(payload) {
  return api("createExercise", {
    nombreEjercicio: payload.nombreEjercicio,
    grupoMuscular: payload.grupoMuscular,
    equipamiento: payload.equipamiento,
    tipo: payload.tipo,
    activo: payload.activo || "TRUE"
  });
}

function updateExercise(idEjercicio, payload) {
  return api("updateExercise", {
    idEjercicio,
    updates: {
      "Nombre Ejercicio": payload.nombreEjercicio,
      "Grupo Muscular": payload.grupoMuscular,
      "Equipamiento": payload.equipamiento,
      "Tipo": payload.tipo,
      "Activo": payload.activo || "TRUE"
    }
  });
}

async function deactivateExercise(idEjercicio) {
  if (!idEjercicio) return;
  const ok = confirm("Â¿Desactivar este ejercicio?");
  if (!ok) return;

  try {
    setBusy(true, "Desactivando ejercicio...");
    await api("deactivateExercise", { idEjercicio });
    await refreshMasterKeepingRoutine();
    switchView("exercises");
    setStatus("Ejercicio desactivado", "ok");
  } catch (error) {
    setStatus("No se pudo desactivar: " + error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function refreshMasterKeepingRoutine() {
  const currentId = state.currentRoutineId;
  const data = await api("getMasterData");
  state.master = data;
  writeCache(CACHE_KEYS.MASTER, data);
  renderRoutineList();
  renderExercisesSection();
  if (currentId && state.currentRoutineId !== currentId) {
    state.currentRoutineId = currentId;
  }
}

async function selectRoutine(idRutina, force = false) {
  if (!idRutina) return;

  const requestId = ++state.routineRequestId;
  state.currentRoutineId = idRutina;
  renderRoutineList();
  hideExerciseSuggestions();

  const cached = readRoutineCache(idRutina);
  if (cached && cached.data) {
    setBusy(false);
    state.currentRoutine = cached.data;
    renderCurrentRoutine();
    setStatus(isRoutineCacheFresh(cached) && !force ? "Rutina cargada: " + idRutina : "Rutina cargada. Actualizando en segundo plano...", "ok");
  } else {
    setBusy(true, "Cargando rutina " + idRutina + "...");
  }

  if (cached && isRoutineCacheFresh(cached) && !force) return;

  try {
    const data = await api("getRoutine", { idRutina });

    if (requestId !== state.routineRequestId || state.currentRoutineId !== idRutina) return;

    const currentJson = safeStringify(state.currentRoutine);
    const remoteJson = safeStringify(data);
    writeRoutineCache(idRutina, data);

    if (currentJson !== remoteJson) {
      state.currentRoutine = data;
      renderCurrentRoutine();
    }

    setStatus("Rutina cargada: " + idRutina, "ok");
  } catch (error) {
    if (requestId === state.routineRequestId) {
      setStatus(cached ? "No se pudo actualizar. Mostrando cache local." : "Error al cargar rutina: " + error.message, cached ? "warn" : "error");
    }
  } finally {
    if (!cached && requestId === state.routineRequestId) setBusy(false);
  }
}

function renderCurrentRoutine() {
  const data = state.currentRoutine;
  if (!data || !data.rutina) return;

  const rutina = data.rutina;
  const campos = data.campos || {};
  const semanas = data.semanas || [];
  const lineas = data.lineas || [];

  dom.routineIdLabel.textContent = rutina["ID Rutina"] || "";
  dom.routineTitle.textContent = rutina["Nombre Rutina"] || "Rutina sin nombre";
  dom.routineMeta.textContent = `${rutina["Objetivo"] || "Sin objetivo"} · ${rutina["Cantidad Semanas"] || semanas.length} semanas · ${rutina["Cantidad Dias"] || ""} días · ${rutina["Formato Campos"] || ""}`;

  dom.btnAddExercise.disabled = false;
  dom.btnPrint.disabled = false;

  dom.fieldLegend.innerHTML = `
    <span>${escapeHtml(campos["C1 Label"] || "C1")}</span>
    <span>${escapeHtml(campos["C2 Label"] || "C2")}</span>
    <span>${escapeHtml(campos["C3 Label"] || "C3")}</span>
    <span>${escapeHtml(campos["Nota Label"] || "Nota")}</span>
  `;

  if (!lineas.length) {
    dom.routineTableWrap.className = "tableWrap emptyState";
    dom.routineTableWrap.textContent = "Esta rutina no tiene líneas cargadas.";
    return;
  }

  dom.routineTableWrap.className = "tableWrap";
  dom.routineTableWrap.innerHTML = buildRoutineTable(data);
  bindEditableCells();
  bindDeleteButtons();
}

function buildRoutineTable(data) {
  const campos = data.campos || {};
  const semanas = data.semanas || [];
  const lineas = data.lineas || [];

  const grupos = [];
  let grupoActual = null;

  lineas.forEach(linea => {
    const tipo = String(linea["Tipo Linea"] || "").toUpperCase();

    if (tipo === "DIA") {
      grupoActual = {
        dia: linea["Dia"] || linea["Ejercicio Manual"] || "Dia",
        observacion: linea["Observacion"] || "",
        ejercicios: []
      };
      grupos.push(grupoActual);
      return;
    }

    if (!grupoActual) {
      grupoActual = {
        dia: linea["Dia"] || "Dia",
        observacion: "",
        ejercicios: []
      };
      grupos.push(grupoActual);
    }

    grupoActual.ejercicios.push(linea);
  });

  let html = `<table class="routineTable excelRoutineTable">`;
  html += `<tbody>`;

  grupos.forEach((grupo, index) => {
    const cantidadEjercicios = Math.max(grupo.ejercicios.length, 1);
    const rowspanDia = cantidadEjercicios + 2;
    const cantidadSeparadoresSemana = Math.max(semanas.length - 1, 0);
    const visibleColumnCount = 2 + semanas.length * 3 + cantidadSeparadoresSemana;
    html += `<tr class="excelWeekRow">`;
    html += `
      <td class="excelDayCell" rowspan="${rowspanDia}">
        <span>${escapeHtml(grupo.dia)}</span>
      </td>
    `;
    html += `<th class="excelExerciseHead">EJERCICIO</th>`;

        semanas.forEach((sem, semanaIndex) => {
      html += `<th class="excelWeekHead" colspan="3">${escapeHtml(sem.label)}</th>`;

      if (semanaIndex < semanas.length - 1) {
        html += `<th class="excelWeekSpacer" rowspan="2"></th>`;
      }
    });

    html += `</tr>`;

    html += `<tr class="excelSubHeaderRow">`;
    html += `<th class="excelExerciseSpacer"></th>`;

        semanas.forEach(() => {
      html += `<th>${escapeHtml(campos["C1 Label"] || "C1")}</th>`;
      html += `<th>${escapeHtml(campos["C2 Label"] || "C2")}</th>`;
      html += `<th>${escapeHtml(campos["C3 Label"] || "C3")}</th>`;
    });

    html += `</tr>`;

    if (!grupo.ejercicios.length) {
      html += `<tr>`;
      html += `<td class="excelEmptyExercise">Sin ejercicios cargados</td>`;

            semanas.forEach((sem, semanaIndex) => {
        html += `<td></td><td></td><td></td>`;

        if (semanaIndex < semanas.length - 1) {
          html += `<td class="excelWeekSpacerCell"></td>`;
        }
      });

      html += `</tr>`;
    } else {
      grupo.ejercicios.forEach(linea => {
        const idLinea = linea["ID Linea"] || "";

        html += `<tr class="excelExerciseRow" data-line-id="${escapeAttr(idLinea)}">`;
        html += editableCell(linea, "Ejercicio Manual", "excelExerciseName");

                semanas.forEach((sem, semanaIndex) => {
          const notaSemana = linea[sem.nota] || "";

          html += editableCell(linea, sem.c1, "excelValueCell", notaSemana);
          html += editableCell(linea, sem.c2, "excelValueCell", notaSemana);
          html += editableCell(linea, sem.c3, "excelValueCell", notaSemana);

          if (semanaIndex < semanas.length - 1) {
            html += `<td class="excelWeekSpacerCell"></td>`;
          }
        });

        html += `</tr>`;
      });
    }

    if (index < grupos.length - 1) {
      html += `<tr class="excelDayGapRow"><td colspan="${visibleColumnCount}"></td></tr>`;
    }
  });

  html += `</tbody>`;
  html += `</table>`;

  return html;
}

function editableCell(linea, field, extraClass = "", title = "") {
  const idLinea = linea["ID Linea"] || "";
  const value = linea[field] || "";
  const titleAttr = title ? ` title="${escapeAttr(title)}"` : "";

  return `
    <td class="editable ${extraClass}" contenteditable="true"
      data-line-id="${escapeAttr(idLinea)}"
      data-field="${escapeAttr(field)}"
      data-original="${escapeAttr(value)}"${titleAttr}>${escapeHtml(value)}</td>
  `;
}

function bindEditableCells() {
  dom.routineTableWrap.querySelectorAll(".editable").forEach(cell => {
    cell.addEventListener("focus", () => {
      cell.dataset.original = cell.textContent.trim();
      if (isExerciseNameCell(cell)) showExerciseSuggestions(cell);
    });

    cell.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        hideExerciseSuggestions();
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        cell.blur();
      }
    });

    cell.addEventListener("input", () => {
      if (isExerciseNameCell(cell)) showExerciseSuggestions(cell);
    });

    cell.addEventListener("blur", () => {
      setTimeout(() => {
        if (state.exerciseSuggestionCell === cell) hideExerciseSuggestions();
        saveCell(cell);
      }, 120);
    });
  });
}

function buildExerciseSuggestions(term) {
  const value = normalizeText(term);
  if (!value) return [];

  return getEjercicios()
    .filter(isExerciseActive)
    .filter(e => {
      const name = normalizeText(e["Nombre Ejercicio"]);
      return name.startsWith(value) || name.includes(value);
    })
    .sort((a, b) => {
      const aName = normalizeText(a["Nombre Ejercicio"]);
      const bName = normalizeText(b["Nombre Ejercicio"]);
      const aStarts = aName.startsWith(value) ? 0 : 1;
      const bStarts = bName.startsWith(value) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return aName.localeCompare(bName, "es");
    })
    .slice(0, 8);
}

function showExerciseSuggestions(cell) {
  if (!isExerciseNameCell(cell)) return;

  const suggestions = buildExerciseSuggestions(cell.textContent.trim());
  state.exerciseSuggestionCell = cell;

  if (!suggestions.length) {
    hideExerciseSuggestions();
    return;
  }

  dom.exerciseSuggestions.innerHTML = suggestions.map(e => `
    <button type="button" class="exerciseSuggestionItem" data-exercise-id="${escapeAttr(e["ID Ejercicio"] || "")}">
      <strong>${escapeHtml(e["Nombre Ejercicio"] || "")}</strong>
      <span>${escapeHtml(e["Grupo Muscular"] || "Sin grupo")}${escapeHtml(e["Equipamiento"] ? " - " + e["Equipamiento"] : "")}</span>
    </button>
  `).join("");

  const rect = cell.getBoundingClientRect();
  dom.exerciseSuggestions.style.left = rect.left + window.scrollX + "px";
  dom.exerciseSuggestions.style.top = rect.bottom + window.scrollY + 4 + "px";
  dom.exerciseSuggestions.style.minWidth = Math.max(rect.width, 260) + "px";
  dom.exerciseSuggestions.hidden = false;

  dom.exerciseSuggestions.querySelectorAll("[data-exercise-id]").forEach(btn => {
    btn.addEventListener("mousedown", event => event.preventDefault());
    btn.addEventListener("click", () => {
      const exercise = getEjercicios().find(e => e["ID Ejercicio"] === btn.dataset.exerciseId);
      if (exercise) applyExerciseSuggestion(cell, exercise);
    });
  });
}

function hideExerciseSuggestions() {
  if (!dom.exerciseSuggestions) return;
  dom.exerciseSuggestions.hidden = true;
  dom.exerciseSuggestions.innerHTML = "";
  state.exerciseSuggestionCell = null;
}

async function applyExerciseSuggestion(cell, exercise) {
  const idRutina = state.currentRoutineId;
  const idLinea = cell.dataset.lineId;
  const name = exercise["Nombre Ejercicio"] || "";
  const idEjercicio = exercise["ID Ejercicio"] || "";

  hideExerciseSuggestions();
  cell.textContent = name;
  cell.classList.add("saving");

  try {
    await api("updateLine", {
      idRutina,
      idLinea,
      updates: {
        "Ejercicio Manual": name,
        "ID Ejercicio": idEjercicio
      }
    });

    updateLocalLine(idLinea, "Ejercicio Manual", name);
    updateLocalLine(idLinea, "ID Ejercicio", idEjercicio);
    cell.dataset.original = name;
    cell.classList.remove("saving");
    cell.classList.add("saved");
    setTimeout(() => cell.classList.remove("saved"), 900);
    setStatus("Ejercicio vinculado y guardado", "ok");
  } catch (error) {
    cell.classList.remove("saving");
    cell.classList.add("errorCell");
    setStatus("No se pudo guardar la sugerencia: " + error.message, "error");
  }
}

async function saveCell(cell) {
  const newValue = cell.textContent.trim();
  const oldValue = cell.dataset.original || "";
  if (newValue === oldValue) return;

  const idRutina = state.currentRoutineId;
  const idLinea = cell.dataset.lineId;
  const field = cell.dataset.field;

  cell.classList.add("saving");

  try {
    await api("updateLine", {
      idRutina,
      idLinea,
      updates: { [field]: newValue }
    });

    updateLocalLine(idLinea, field, newValue);
    cell.dataset.original = newValue;
    cell.classList.remove("saving");
    cell.classList.add("saved");
    setTimeout(() => cell.classList.remove("saved"), 900);
    setStatus("Cambio guardado", "ok");
  } catch (error) {
    cell.classList.remove("saving");
    cell.classList.add("errorCell");
    setStatus("No se pudo guardar: " + error.message, "error");
  }
}

function updateLocalLine(idLinea, field, value) {
  if (!state.currentRoutine || !state.currentRoutine.lineas) return;
  const line = state.currentRoutine.lineas.find(l => l["ID Linea"] === idLinea);
  if (line) {
    line[field] = value;
    writeRoutineCache(state.currentRoutineId, state.currentRoutine);
  }
}

function bindDeleteButtons() {
  dom.routineTableWrap.querySelectorAll("[data-delete-line]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const idLinea = btn.dataset.deleteLine;
      const ok = confirm("¿Borrar esta línea de ejercicio?");
      if (!ok) return;

      try {
        setBusy(true, "Borrando línea...");
        await api("deleteLine", { idRutina: state.currentRoutineId, idLinea });
        await selectRoutine(state.currentRoutineId, true);
        setStatus("Línea borrada", "ok");
      } catch (error) {
        setStatus("No se pudo borrar: " + error.message, "error");
      } finally {
        setBusy(false);
      }
    });
  });
}

/* ======================================================
   NUEVA RUTINA
====================================================== */

async function submitNewRoutine(event) {
  event.preventDefault();
  const payload = formToObject(dom.newRoutineForm);

  try {
    setBusy(true, "Creando rutina...");
    const routineData = await api("createRoutine", payload);
    closeModal("newRoutineModal");
    dom.newRoutineForm.reset();
    await loadMasterData(true);
    await selectRoutine(routineData.rutina["ID Rutina"], true);
    setStatus("Rutina creada correctamente", "ok");
  } catch (error) {
    setStatus("No se pudo crear rutina: " + error.message, "error");
  } finally {
    setBusy(false);
  }
}

/* ======================================================
   AGREGAR EJERCICIO
====================================================== */

function openAddExerciseModal() {
  if (!state.currentRoutine) return;

  const dias = getRoutineDays();
  dom.addExerciseDay.innerHTML = dias.map(d => `
    <option value="${escapeAttr(d.dia)}" data-orden-dia="${escapeAttr(d.ordenDia)}">${escapeHtml(d.dia)} ${escapeHtml(d.obs ? "· " + d.obs : "")}</option>
  `).join("");

  const ejercicios = getEjercicios();
  dom.exerciseSelect.innerHTML = `<option value="">Sin catálogo</option>` + ejercicios.map(e => `
    <option value="${escapeAttr(e["ID Ejercicio"] || "")}" data-name="${escapeAttr(e["Nombre Ejercicio"] || "")}">${escapeHtml(e["Nombre Ejercicio"] || "")}</option>
  `).join("");

  dom.exerciseSelect.onchange = () => {
    const selected = dom.exerciseSelect.selectedOptions[0];
    if (selected && selected.dataset.name) {
      dom.exerciseManual.value = selected.dataset.name;
    }
  };

  openModal("addExerciseModal");
}

async function submitAddExercise(event) {
  event.preventDefault();

  const payload = formToObject(dom.addExerciseForm);
  const selectedDay = dom.addExerciseDay.selectedOptions[0];
  payload.idRutina = state.currentRoutineId;
  payload.ordenDia = selectedDay ? selectedDay.dataset.ordenDia : "1";

  if (!payload.ejercicioManual) {
    const selectedExercise = dom.exerciseSelect.selectedOptions[0];
    payload.ejercicioManual = selectedExercise ? selectedExercise.dataset.name : "Nuevo ejercicio";
  }

  try {
    setBusy(true, "Agregando ejercicio...");
    await api("addExerciseLine", payload);
    closeModal("addExerciseModal");
    dom.addExerciseForm.reset();
    await selectRoutine(state.currentRoutineId, true);
    setStatus("Ejercicio agregado", "ok");
  } catch (error) {
    setStatus("No se pudo agregar ejercicio: " + error.message, "error");
  } finally {
    setBusy(false);
  }
}

function getRoutineDays() {
  if (!state.currentRoutine || !state.currentRoutine.lineas) return [];

  return state.currentRoutine.lineas
    .filter(l => String(l["Tipo Linea"] || "").toUpperCase() === "DIA")
    .map(l => ({
      dia: l["Dia"] || l["Ejercicio Manual"] || "Dia",
      ordenDia: l["Orden Dia"] || "1",
      obs: l["Observacion"] || ""
    }));
}

/* ======================================================
   HELPERS
====================================================== */

function getRutinas() {
  return state.master && Array.isArray(state.master.rutinas) ? state.master.rutinas : [];
}

function getEjercicios() {
  return state.master && Array.isArray(state.master.ejercicios) ? state.master.ejercicios : [];
}

function getFirstRoutineId() {
  const first = getRutinas()[0];
  return first ? first["ID Rutina"] : null;
}

function isExerciseNameCell(cell) {
  return cell && cell.dataset && cell.dataset.field === "Ejercicio Manual";
}

function isExerciseActive(exercise) {
  const value = normalizeBoolValue(exercise && exercise["Activo"], true);
  return value !== "FALSE";
}

function normalizeBoolValue(value, defaultActive) {
  const raw = String(value === null || value === undefined ? "" : value).trim().toUpperCase();
  if (!raw) return defaultActive ? "TRUE" : "FALSE";
  if (["FALSE", "NO", "0", "INACTIVO"].includes(raw)) return "FALSE";
  return "TRUE";
}

function normalizeText(value) {
  return String(value === null || value === undefined ? "" : value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function renderExerciseGroupOptions() {
  if (!dom.exerciseGroupOptions) return;
  const existing = getEjercicios().map(e => e["Grupo Muscular"]).filter(Boolean);
  const groups = Array.from(new Set(EXERCISE_GROUPS.concat(existing))).sort((a, b) => a.localeCompare(b, "es"));
  dom.exerciseGroupOptions.innerHTML = groups.map(g => `<option value="${escapeAttr(g)}"></option>`).join("");
}

function formToObject(form) {
  const fd = new FormData(form);
  const obj = {};
  fd.forEach((value, key) => obj[key] = String(value).trim());
  return obj;
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.hidden = false;
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.hidden = true;
}

function setBusy(value, message) {
  state.busy = value;
  document.body.classList.toggle("isBusy", value);
  if (message) setStatus(message, "neutral");
}

function setStatus(message, type = "neutral") {
  dom.statusBar.textContent = message;
  dom.statusBar.className = "statusBar " + type;
  if (dom.exerciseStatusBar) {
    dom.exerciseStatusBar.textContent = message;
    dom.exerciseStatusBar.className = "statusBar " + type;
  }
}

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Cache local opcional.
  }
}

function clearOldAppCaches() {
  try {
    const oldMasterKey = "rutinas gimnasia master v1";
    const oldRoutinePrefix = "rutinas gimnasia rutina ";

    localStorage.removeItem(oldMasterKey);
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith(oldRoutinePrefix) && !key.startsWith(CACHE_KEYS.ROUTINE_PREFIX)) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    // Limpieza opcional: nunca debe bloquear la app.
  }
}

function readRoutineCache(idRutina) {
  const raw = readCache(CACHE_KEYS.ROUTINE_PREFIX + idRutina);
  if (!raw) return null;
  if (raw.data && raw.cachedAt) return raw;
  return { data: raw, cachedAt: 0 };
}

function writeRoutineCache(idRutina, data) {
  writeCache(CACHE_KEYS.ROUTINE_PREFIX + idRutina, {
    cachedAt: Date.now(),
    data
  });
}

function isRoutineCacheFresh(cached) {
  return !!cached && Date.now() - Number(cached.cachedAt || 0) < ROUTINE_CACHE_TTL;
}

function preloadRoutineCaches() {
  getRutinas()
    .slice(0, 3)
    .forEach(r => {
      const idRutina = r["ID Rutina"];
      const cached = readRoutineCache(idRutina);
      if (!idRutina || isRoutineCacheFresh(cached)) return;

      api("getRoutine", { idRutina })
        .then(data => writeRoutineCache(idRutina, data))
        .catch(() => {
          // Precarga opcional y silenciosa.
        });
    });
}

function safeStringify(value) {
  try {
    return JSON.stringify(value);
  } catch (error) {
    return "";
  }
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .then(registration => {
        if (registration.waiting) {
          registration.waiting.postMessage({ type: "SKIP_WAITING" });
        }
      })
      .catch(error => {
        console.warn("Service worker no registrado:", error);
      });
  });
}

function escapeHtml(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}
