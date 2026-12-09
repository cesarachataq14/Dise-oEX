(function (global) {
  "use strict";

  var STORAGE_KEY = "mod_ext_mto_state_v4";

  var VIEW_META = {
    catalogos: {
      title: "Catálogos y parámetros",
      subtitle: "Servicios, repuestos, protocolos por etapas, reglas y políticas"
    },
    batch: {
      title: "Batch de generación de tickets",
      subtitle: "Generación de lotes y turnos por ventana operativa, isla y técnico"
    },
    venta: {
      title: "Venta y reserva online",
      subtitle: "Cotización de solo lectura, reserva, pago y anulación en línea"
    },
    taller: {
      title: "Trazabilidad en taller",
      subtitle: "Registro de acciones, control de sensores, consumo de repuestos y cierre"
    },
    consulta: {
      title: "Consulta crítica",
      subtitle: "Estado de cliente, equipos y tickets vigentes en una sola vista"
    },
    indicadores: {
      title: "Indicadores",
      subtitle: "Dashboard mensual de KPIs Batch por periodo"
    }
  };

  var state = loadState();

  var ui = {
    activeView: "catalogos",
    catalogosTab: "servicios",
    filtrosServicios: { familia: "", tipo: "", estado: "", codigo: "" },
    servicioEditando: null,
    filtrosRepuestos: { familia: "", estado: "", texto: "" },
    protocoloSeleccionado: "PROT01",
    batchForm: {
      fecha_proceso: "20261025",
      fecha_inicio: "20261026",
      fecha_fin: "20261027",
      cod_serv: "",
      tip_cola: ""
    },
    batchLoteSeleccionado: "",
    venta: {
      canalActivo: "CAN1A",
      tipo_doc: "01",
      cod_cliente: "45892134",
      fecha_deseada: "20261025",
      cod_serv: "SRV002",
      nro_serie: "CEL001",
      cod_familia: "CEL",
      cotizacion: null,
      cotizacionFirma: "",
      cotizacionInvalida: false,
      liveViewerOpen: false,
      liveTab: "lotes",
      liveCanalFilter: "TODOS"
    },
    taller: {
      busqueda: "1000000107",
      ticketActivo: "1000000107",
      cod_accion: "ACC-01",
      cod_isla: "ISL1",
      cod_tecnico: "100001",
      duracion_seg: 1200,
      lectura_sensor: "62.50",
      cod_regla: "RGL-TEMP",
      observacion: "Apertura controlada dentro de umbral.",
      cod_repuesto: "REP001",
      cant_repuesto: 1,
      desc_falla_adicional: ""
    },
    consulta: {
      modo: "documento",
      tipo_doc: "01",
      cod_cliente: "45892134",
      nro_serie: "CEL001",
      criterioActivo: { modo: "documento", tipo_doc: "01", cod_cliente: "45892134", nro_serie: "CEL001" },
      resultado: null
    },
    indicadores: {
      periodo: "202610",
      tab: "tiempo"
    }
  };

  // ============================================================================
  // Persistencia y motor transaccional único
  // ============================================================================

  function safeGetStorage(key) {
    try {
      if (global.localStorage) return global.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
    return null;
  }

  function safeSetStorage(key, value) {
    try {
      if (global.localStorage) global.localStorage.setItem(key, value);
    } catch (e) {
      // Fallback en memoria
    }
  }

  function syncCatalogSeed(savedState) {
    if (!savedState || typeof global.createInitialState !== "function") return false;
    var seed = global.createInitialState();
    var changed = false;

    if (!Array.isArray(savedState.CATALOGO_FAMILIAS)) {
      savedState.CATALOGO_FAMILIAS = clone(seed.CATALOGO_FAMILIAS || []);
      changed = true;
    } else if (Array.isArray(seed.CATALOGO_FAMILIAS)) {
      var famIndex = {};
      for (var f = 0; f < savedState.CATALOGO_FAMILIAS.length; f++) {
        famIndex[savedState.CATALOGO_FAMILIAS[f].cod_familia] = true;
      }
      for (var sf = 0; sf < seed.CATALOGO_FAMILIAS.length; sf++) {
        var fam = seed.CATALOGO_FAMILIAS[sf];
        if (!famIndex[fam.cod_familia]) {
          savedState.CATALOGO_FAMILIAS.push(clone(fam));
          famIndex[fam.cod_familia] = true;
          changed = true;
        }
      }
    }

    if (!Array.isArray(savedState.CATALOGO_REPUESTOS)) {
      savedState.CATALOGO_REPUESTOS = clone(seed.CATALOGO_REPUESTOS || []);
      changed = true;
    } else if (Array.isArray(seed.CATALOGO_REPUESTOS)) {
      var repIndex = {};
      for (var r = 0; r < savedState.CATALOGO_REPUESTOS.length; r++) {
        repIndex[savedState.CATALOGO_REPUESTOS[r].cod_repuesto] = true;
      }
      for (var sr = 0; sr < seed.CATALOGO_REPUESTOS.length; sr++) {
        var rep = seed.CATALOGO_REPUESTOS[sr];
        if (!repIndex[rep.cod_repuesto]) {
          savedState.CATALOGO_REPUESTOS.push(clone(rep));
          repIndex[rep.cod_repuesto] = true;
          changed = true;
        }
      }
    }

    if (!Array.isArray(savedState.CATALOGO_SERVICIOS)) {
      savedState.CATALOGO_SERVICIOS = clone(seed.CATALOGO_SERVICIOS || []);
      changed = true;
    } else if (Array.isArray(seed.CATALOGO_SERVICIOS)) {
      var srvIndex = {};
      for (var s = 0; s < savedState.CATALOGO_SERVICIOS.length; s++) {
        srvIndex[savedState.CATALOGO_SERVICIOS[s].cod_serv] = true;
      }
      for (var ss = 0; ss < seed.CATALOGO_SERVICIOS.length; ss++) {
        var srv = seed.CATALOGO_SERVICIOS[ss];
        if (!srvIndex[srv.cod_serv]) {
          savedState.CATALOGO_SERVICIOS.push(clone(srv));
          srvIndex[srv.cod_serv] = true;
          changed = true;
        }
      }
    }

    if (!Array.isArray(savedState.CATALOGO_PROTOCOLOS)) {
      savedState.CATALOGO_PROTOCOLOS = clone(seed.CATALOGO_PROTOCOLOS || []);
      changed = true;
    } else if (Array.isArray(seed.CATALOGO_PROTOCOLOS)) {
      var protIndex = {};
      for (var p = 0; p < savedState.CATALOGO_PROTOCOLOS.length; p++) {
        protIndex[savedState.CATALOGO_PROTOCOLOS[p].cod_protocolo] = true;
      }
      for (var sp = 0; sp < seed.CATALOGO_PROTOCOLOS.length; sp++) {
        var prot = seed.CATALOGO_PROTOCOLOS[sp];
        if (!protIndex[prot.cod_protocolo]) {
          savedState.CATALOGO_PROTOCOLOS.push(clone(prot));
          protIndex[prot.cod_protocolo] = true;
          changed = true;
        }
      }
    }

    var kpiTables = ["HIST_KPI_TIEMPO", "HIST_KPI_TECNICO", "HIST_KPI_CAPACIDAD"];
    for (var kt = 0; kt < kpiTables.length; kt++) {
      var tblName = kpiTables[kt];
      if (!Array.isArray(savedState[tblName])) {
        savedState[tblName] = clone(seed[tblName] || []);
        changed = true;
      } else if (Array.isArray(seed[tblName])) {
        var perIndex = {};
        for (var pi = 0; pi < savedState[tblName].length; pi++) {
          perIndex[savedState[tblName][pi].periodo] = true;
        }
        for (var sk = 0; sk < seed[tblName].length; sk++) {
          var kRec = seed[tblName][sk];
          if (kRec && kRec.periodo && !perIndex[kRec.periodo]) {
            savedState[tblName].push(clone(kRec));
            perIndex[kRec.periodo] = true;
            changed = true;
          }
        }
      }
    }

    return changed;
  }

  function loadState() {
    var raw = safeGetStorage(STORAGE_KEY);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.CUENTA_MANTENIMIENTO && parsed.BITACORA_ACCIONES_MTO && parsed.BITACORA_MOV_CANAL) {
          if (syncCatalogSeed(parsed)) {
            safeSetStorage(STORAGE_KEY, JSON.stringify(parsed));
          }
          return parsed;
        }
      } catch (e) {
        // Ignorar caché inválida
      }
    }
    var fresh = global.createInitialState();
    safeSetStorage(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function validateInvariants(draft) {
    for (var i = 0; i < draft.MAESTRA_LOTE_TICKETS.length; i++) {
      var lote = draft.MAESTRA_LOTE_TICKETS[i];
      var suma = lote.tot_disp + lote.tot_res + lote.tot_vend;
      if (lote.tot_prog !== suma) {
        return "Invariante roto en lote " + lote.cod_lote + ": tot_prog (" + lote.tot_prog + ") != tot_disp + tot_res + tot_vend (" + suma + ").";
      }
      if (lote.tot_disp < 0 || lote.tot_res < 0 || lote.tot_vend < 0 || lote.tot_canc < 0 || lote.tot_ejec < 0) {
        return "Contador negativo detectado en lote " + lote.cod_lote + ".";
      }
      if (lote.tot_ejec > lote.tot_vend) {
        return "Invariante roto en lote " + lote.cod_lote + ": tot_ejec (" + lote.tot_ejec + ") > tot_vend (" + lote.tot_vend + ").";
      }
      var ticketsLote = draft.MAESTRA_TICKETS.filter(function (t) { return t.cod_lote === lote.cod_lote; });
      var cntD = ticketsLote.filter(function (t) { return t.estado_ticket === "D"; }).length;
      var cntR = ticketsLote.filter(function (t) { return t.estado_ticket === "R"; }).length;
      var cntVE = ticketsLote.filter(function (t) { return t.estado_ticket === "V" || t.estado_ticket === "E"; }).length;
      var cntE = ticketsLote.filter(function (t) { return t.estado_ticket === "E"; }).length;
      if (cntD !== lote.tot_disp || cntR !== lote.tot_res || cntVE !== lote.tot_vend || cntE !== lote.tot_ejec) {
        return "Descuadre de tickets en lote " + lote.cod_lote + ".";
      }
    }

    for (var c = 0; c < draft.CUENTA_MANTENIMIENTO.length; c++) {
      var cta = draft.CUENTA_MANTENIMIENTO[c];
      if (cta.tot_act_pend < 0 || cta.tot_act_pend !== cta.tot_act_prog - cta.tot_act_realiz) {
        return "Cuadre inválido en CUENTA_MANTENIMIENTO " + cta.cod_cta_mto + ".";
      }
    }

    for (var r = 0; r < draft.CATALOGO_REPUESTOS.length; r++) {
      if (draft.CATALOGO_REPUESTOS[r].stock_actual < 0) {
        return "Stock negativo en repuesto " + draft.CATALOGO_REPUESTOS[r].cod_repuesto + ".";
      }
    }
    return null;
  }

  function refreshActiveConsulta() {
    if (ui.consulta && ui.consulta.criterioActivo) {
      var res = searchCritical(ui.consulta.criterioActivo);
      ui.consulta.resultado = res.ok ? res.consulta : null;
    }
  }

  function commitTransaction(mutator) {
    var draft = clone(state);
    var result;
    try {
      result = mutator(draft);
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
    if (result && result.ok === false) {
      return result;
    }
    var invariantError = validateInvariants(draft);
    if (invariantError) {
      return { ok: false, error: invariantError };
    }
    state = draft;
    safeSetStorage(STORAGE_KEY, JSON.stringify(state));
    refreshActiveConsulta();
    return result || { ok: true };
  }

  function resetDemo() {
    state = global.createInitialState();
    safeSetStorage(STORAGE_KEY, JSON.stringify(state));
    ui.servicioEditando = null;
    ui.batchLoteSeleccionado = "";
    ui.venta.cotizacion = null;
    ui.venta.cotizacionFirma = "";
    ui.venta.cotizacionInvalida = false;
    ui.taller.ticketActivo = "1000000107";
    ui.taller.busqueda = "1000000107";
    ui.consulta.criterioActivo = { modo: ui.consulta.modo, tipo_doc: ui.consulta.tipo_doc, cod_cliente: ui.consulta.cod_cliente, nro_serie: ui.consulta.nro_serie };
    refreshActiveConsulta();
    return { ok: true, message: "Estado de la demo restablecido a los valores iniciales." };
  }

  // ============================================================================
  // Utilidades de formato y consulta de catálogo
  // ============================================================================

  function esc(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(amount) {
    if (amount === null || amount === undefined || isNaN(amount)) return "—";
    return "S/ " + Number(amount).toFixed(2).replace(".", ",");
  }

  function formatPct(val) {
    if (val === null || val === undefined || isNaN(val)) return "Pendiente";
    return Number(val).toFixed(2).replace(".", ",") + " %";
  }

  function timeToMinutes(hhmm) {
    var s = String(hhmm || "").padStart(4, "0");
    return parseInt(s.slice(0, 2), 10) * 60 + parseInt(s.slice(2, 4), 10);
  }

  function minutesToTime(totalMin) {
    var h = Math.floor(totalMin / 60);
    var m = totalMin % 60;
    return String(h).padStart(2, "0") + String(m).padStart(2, "0");
  }

  function formatHourRange(ini, fin) {
    return esc(ini) + "–" + esc(fin);
  }

  function formatDateDisplay(yyyymmdd) {
    var s = String(yyyymmdd || "").trim();
    if (/^\d{8}$/.test(s)) {
      return s.slice(6, 8) + "/" + s.slice(4, 6) + "/" + s.slice(0, 4);
    }
    return s || "—";
  }

  function formatTimeDisplay(hhmmOr6) {
    var s = String(hhmmOr6 || "").trim();
    if (/^\d{4}$/.test(s)) {
      return s.slice(0, 2) + ":" + s.slice(2, 4);
    }
    if (/^\d{6}$/.test(s)) {
      return s.slice(0, 2) + ":" + s.slice(2, 4) + ":" + s.slice(4, 6);
    }
    return s || "—";
  }

  function formatHourRangeDisplay(ini, fin) {
    return esc(formatTimeDisplay(ini) + "–" + formatTimeDisplay(fin));
  }

  function formatTimestampDisplay(ts17) {
    var s = String(ts17 || "").trim();
    if (/^\d{14,17}$/.test(s)) {
      return formatDateDisplay(s.slice(0, 8)) + " " + formatTimeDisplay(s.slice(8, 14));
    }
    return s || "—";
  }

  function formatPeriodDisplay(yyyymm) {
    var s = String(yyyymm || "").trim();
    if (/^\d{6}$/.test(s)) {
      return s.slice(4, 6) + "/" + s.slice(0, 4);
    }
    return s || "—";
  }

  function normalizeDateInput(val) {
    var s = String(val || "").trim();
    if (/^\d{8}$/.test(s)) return s;
    var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return m[3] + m[2] + m[1];
    return s;
  }

  function nowTimestamp17() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    var ss = String(d.getSeconds()).padStart(2, "0");
    var ms = String(d.getMilliseconds()).padStart(3, "0");
    return global.DEMO_META.fechaDemo + hh + mm + ss + ms;
  }

  function nowHorMov6() {
    var d = new Date();
    return String(d.getHours()).padStart(2, "0") + String(d.getMinutes()).padStart(2, "0") + String(d.getSeconds()).padStart(2, "0");
  }

  function originBadge(origen, pendiente) {
    var html = origen === "PDF"
      ? '<span class="badge badge-pdf">Ref. PDF</span>'
      : '<span class="badge badge-demo">Demo aux.</span>';
    if (pendiente) html += ' <span class="badge badge-pending">Pendiente validar</span>';
    return html;
  }

  function getProtocolDuration(protocol) {
    if (!protocol || !protocol.etapas) return 0;
    var sum = 0;
    for (var i = 0; i < protocol.etapas.length; i++) {
      sum += Number(protocol.etapas[i].dur_etapa_min || 0);
    }
    return sum;
  }

  function getServiceByCode(draft, codServ) {
    for (var i = 0; i < draft.CATALOGO_SERVICIOS.length; i++) {
      if (draft.CATALOGO_SERVICIOS[i].cod_serv === codServ) return draft.CATALOGO_SERVICIOS[i];
    }
    return null;
  }

  function getProtocolByCode(draft, codProt) {
    for (var i = 0; i < draft.CATALOGO_PROTOCOLOS.length; i++) {
      if (draft.CATALOGO_PROTOCOLOS[i].cod_protocolo === codProt) return draft.CATALOGO_PROTOCOLOS[i];
    }
    return null;
  }

  function getClientRegisteredAssets(draft, tipoDoc, codCliente) {
    var tDoc = String(tipoDoc || "01").trim();
    var cCli = String(codCliente || "").trim();
    var cliente = draft && Array.isArray(draft.MAESTRA_CLIENTES)
      ? draft.MAESTRA_CLIENTES.find(function (c) {
        return c.tipo_doc === tDoc && c.cod_cliente === cCli;
      })
      : null;
    var esFiel = !!(cliente && cliente.cat_cliente === "F");
    var activos = (esFiel && Array.isArray(draft.MAESTRA_ACTIVOS))
      ? draft.MAESTRA_ACTIVOS.filter(function (a) {
        return a.tipo_doc === tDoc && a.cod_cliente === cCli && a.estado !== "I";
      })
      : [];
    return { cliente: cliente, esFiel: esFiel, activos: activos };
  }

  function getFamilyName(draft, codFamilia) {
    if (!codFamilia) return "";
    var fams = draft && Array.isArray(draft.CATALOGO_FAMILIAS) ? draft.CATALOGO_FAMILIAS : [];
    for (var i = 0; i < fams.length; i++) {
      if (fams[i].cod_familia === codFamilia) {
        return fams[i].nom_familia || codFamilia;
      }
    }
    return codFamilia;
  }

  function getFamilyLabel(draft, codFamilia) {
    if (!codFamilia) return "";
    var nom = getFamilyName(draft, codFamilia);
    return nom && nom !== codFamilia ? (codFamilia + " · " + nom) : codFamilia;
  }

  function getCatalogFamilyOptions(draft, items) {
    var present = {};
    var extras = [];
    var arr = Array.isArray(items) ? items : [];
    for (var i = 0; i < arr.length; i++) {
      var code = arr[i] && arr[i].cod_familia ? String(arr[i].cod_familia) : "";
      if (code && !present[code]) {
        present[code] = true;
        extras.push(code);
      }
    }
    var options = [];
    var added = {};
    var fams = draft && Array.isArray(draft.CATALOGO_FAMILIAS) ? draft.CATALOGO_FAMILIAS : [];
    for (var f = 0; f < fams.length; f++) {
      var fc = fams[f].cod_familia;
      if (fc && present[fc] && !added[fc]) {
        added[fc] = true;
        options.push({
          cod_familia: fc,
          nom_familia: fams[f].nom_familia || fc,
          label: getFamilyLabel(draft, fc)
        });
      }
    }
    for (var e = 0; e < extras.length; e++) {
      var ec = extras[e];
      if (!added[ec]) {
        added[ec] = true;
        options.push({
          cod_familia: ec,
          nom_familia: getFamilyName(draft, ec),
          label: getFamilyLabel(draft, ec)
        });
      }
    }
    return options;
  }

  function getTicketEquipmentFamily(draft, ticket, commInfo) {
    if (!ticket) return "";
    var cuenta = (commInfo && commInfo.cuenta) || getCuentaByTicket(draft, ticket.cod_lote, ticket.cod_ticket);
    var nroSerie = (commInfo && commInfo.nro_serie) || (cuenta && cuenta.nro_serie) || "";
    if (nroSerie && Array.isArray(draft.MAESTRA_ACTIVOS)) {
      var activo = draft.MAESTRA_ACTIVOS.find(function (a) { return a.nro_serie === nroSerie; });
      if (activo && activo.cod_familia) return activo.cod_familia;
    }
    var lote = Array.isArray(draft.MAESTRA_LOTE_TICKETS)
      ? draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; })
      : null;
    var srv = lote ? getServiceByCode(draft, lote.cod_serv) : null;
    return srv && srv.cod_familia ? srv.cod_familia : "";
  }

  function getCuentaByTicket(draft, codLote, codTicket) {
    var lote = codTicket ? codLote : null;
    var tkt = codTicket || codLote;
    var matches = draft.CUENTA_MANTENIMIENTO.filter(function (c) {
      return c.cod_ticket === tkt && (!lote || c.cod_lote === lote) && c.estado_mto !== "X";
    });
    if (!matches.length) return null;
    matches.sort(function (a, b) { return String(a.cod_cta_mto).localeCompare(String(b.cod_cta_mto)); });
    return matches[matches.length - 1];
  }

  /**
   * Recorre BITACORA_MOV_CANAL entre TODOS los canales y obtiene el último movimiento
   * de cada ticket por clave compuesta (cod_lote|cod_ticket).
   */
  function compareCanalMovements(a, b) {
    var fa = String(a.fec_mov || "");
    var fb = String(b.fec_mov || "");
    if (fa !== fb) return fa < fb ? -1 : 1;
    var ha = String(a.hor_mov || "");
    var hb = String(b.hor_mov || "");
    if (ha !== hb) return ha < hb ? -1 : 1;
    var va = String(a.cod_venta || "");
    var vb = String(b.cod_venta || "");
    if (va !== vb) return va < vb ? -1 : 1;
    var ca = String(a.corr || "");
    var cb = String(b.corr || "");
    if (ca !== cb) return ca < cb ? -1 : 1;
    return 0;
  }

  function getLastTicketMovementMap(draft) {
    var map = {};
    for (var i = 0; i < draft.BITACORA_MOV_CANAL.length; i++) {
      var mov = draft.BITACORA_MOV_CANAL[i];
      if (!mov || mov.estado_trx === "L" || !mov.cod_lote || !mov.cod_ticket) continue;
      var key = mov.cod_lote + "|" + mov.cod_ticket;
      var prev = map[key];
      if (!prev || compareCanalMovements(prev, mov) <= 0) {
        map[key] = mov;
      }
    }
    return map;
  }

  /**
   * Resuelve tipo_doc, cod_cliente y nro_serie de un ticket a partir de BITACORA_MOV_CANAL
   * (último movimiento entre todos los canales) y, si no tiene movimientos online (datos semilla),
   * desde CUENTA_MANTENIMIENTO + MAESTRA_ACTIVOS.
   */
  function getTicketCommercialInfo(draft, codLote, codTicket, lastMovMap) {
    var map = lastMovMap || getLastTicketMovementMap(draft);
    var key = codLote + "|" + codTicket;
    var lastMov = map[key] || null;
    var cuenta = getCuentaByTicket(draft, codLote, codTicket);

    if (lastMov) {
      if (lastMov.estado_trx === "A") {
        return {
          activo: false,
          tipo_doc: "",
          cod_cliente: "",
          nro_serie: "",
          cod_venta: "",
          estado_trx: "A",
          ultimo_mov: lastMov,
          cuenta: null
        };
      }
      return {
        activo: true,
        tipo_doc: lastMov.tipo_doc || "",
        cod_cliente: lastMov.cod_cliente || "",
        nro_serie: lastMov.nro_serie || "",
        cod_venta: lastMov.cod_venta || "",
        estado_trx: lastMov.estado_trx,
        ultimo_mov: lastMov,
        cuenta: cuenta
      };
    }

    if (cuenta) {
      var activoRef = draft.MAESTRA_ACTIVOS.find(function (a) { return a.nro_serie === cuenta.nro_serie; });
      return {
        activo: true,
        tipo_doc: activoRef ? activoRef.tipo_doc : "",
        cod_cliente: activoRef ? activoRef.cod_cliente : "",
        nro_serie: cuenta.nro_serie || "",
        cod_venta: "",
        estado_trx: "",
        ultimo_mov: null,
        cuenta: cuenta
      };
    }

    return {
      activo: false,
      tipo_doc: "",
      cod_cliente: "",
      nro_serie: "",
      cod_venta: "",
      estado_trx: "",
      ultimo_mov: null,
      cuenta: null
    };
  }

  function getNextFreeCorrelative(draft, codCanal) {
    for (var i = 0; i < draft.BITACORA_MOV_CANAL.length; i++) {
      var row = draft.BITACORA_MOV_CANAL[i];
      if (row.cod_canal === codCanal && row.estado_trx === "L") return row;
    }
    return null;
  }

  function evaluateSensorRule(regla, lectura) {
    var val = Number(lectura);
    var thr = Number(regla.valor_umbral);
    var passes = false;
    if (regla.operador_comp === "<=") passes = val <= thr;
    else if (regla.operador_comp === "<") passes = val < thr;
    else if (regla.operador_comp === ">=") passes = val >= thr;
    else if (regla.operador_comp === ">") passes = val > thr;
    else if (regla.operador_comp === "=") passes = val === thr;
    return {
      cumple: passes,
      estado_sensor: passes ? "N" : "A"
    };
  }

  function validateDocument(tipoDoc, codCliente) {
    var doc = String(codCliente || "").trim();
    if (tipoDoc === "01") {
      if (!/^\d{8}$/.test(doc)) return "Para tipo_doc 01 (DNI), el documento debe tener exactamente 8 dígitos numéricos.";
    } else if (tipoDoc === "06") {
      if (!/^\d{11}$/.test(doc)) return "Para tipo_doc 06 (RUC), el documento debe tener exactamente 11 dígitos numéricos.";
    } else {
      return "Tipo de documento no válido. Usa 01 (DNI) o 06 (RUC).";
    }
    return null;
  }

  function buildQuoteSignature(params) {
    return [
      String(params.tipo_doc || "").trim(),
      String(params.cod_cliente || "").trim(),
      String(params.nro_serie || "").trim().toUpperCase(),
      String(params.cod_familia || "").trim().toUpperCase(),
      String(params.cod_serv || "").trim(),
      String(params.fecha_deseada || "").trim()
    ].join("|");
  }

  // ============================================================================
  // Generación Batch sin superposición de isla/técnico y validación por etapa
  // ============================================================================

  function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
    return aStart < bEnd && bStart < aEnd;
  }

  function buildOccupancyIndex(draft) {
    var islaMap = {};
    var tecMap = {};

    function addOcc(map, key, startMin, endMin, refTicket) {
      if (!map[key]) map[key] = [];
      map[key].push({ start: startMin, end: endMin, ticket: refTicket });
    }

    for (var i = 0; i < draft.MAESTRA_TICKETS.length; i++) {
      var tk = draft.MAESTRA_TICKETS[i];
      if (tk.etapas_programadas && tk.etapas_programadas.length > 0) {
        for (var j = 0; j < tk.etapas_programadas.length; j++) {
          var ep = tk.etapas_programadas[j];
          var sM = timeToMinutes(ep.hora_inicio);
          var eM = timeToMinutes(ep.hora_fin);
          addOcc(islaMap, tk.fecha + "|" + ep.cod_isla, sM, eM, tk.cod_ticket);
          addOcc(tecMap, tk.fecha + "|" + ep.cod_tecnico, sM, eM, tk.cod_ticket);
        }
      } else {
        var sT = timeToMinutes(tk.hora_inicio);
        var eT = timeToMinutes(tk.hora_fin);
        var islas = String(tk.ruta_islas || tk.cod_isla || "").split("->").map(function (x) { return x.trim(); }).filter(Boolean);
        for (var k = 0; k < islas.length; k++) {
          addOcc(islaMap, tk.fecha + "|" + islas[k], sT, eT, tk.cod_ticket);
        }
        addOcc(tecMap, tk.fecha + "|" + tk.cod_tecnico, sT, eT, tk.cod_ticket);
      }
    }

    return {
      islaMap: islaMap,
      tecMap: tecMap,
      isFree: function (map, fecha, codigo, startMin, endMin) {
        var list = map[fecha + "|" + codigo] || [];
        for (var x = 0; x < list.length; x++) {
          if (intervalsOverlap(startMin, endMin, list[x].start, list[x].end)) {
            return { free: false, conflictTicket: list[x].ticket };
          }
        }
        return { free: true };
      },
      reserve: function (fecha, codIsla, codTecnico, startMin, endMin, refTicket) {
        addOcc(islaMap, fecha + "|" + codIsla, startMin, endMin, refTicket);
        addOcc(tecMap, fecha + "|" + codTecnico, startMin, endMin, refTicket);
      }
    };
  }

  function updateService(params) {
    var codServ = String(params.cod_serv || "").trim();
    var descServ = String(params.desc_serv || "").trim();
    var codTipo = String(params.cod_tipo_mant || "").trim().toUpperCase();
    var unidadMetrica = String(params.unidad_metrica || "No aplica").trim();
    var valorRaw = params.valor_metrica;
    var duracionMin = parseInt(params.duracion_min, 10);
    var tarifa = Number(params.tarifa);
    var estado = String(params.estado || "A").trim().toUpperCase();

    if (!descServ) return { ok: false, error: "La descripción del servicio no puede estar vacía." };
    if (codTipo !== "P" && codTipo !== "C" && codTipo !== "E") {
      return { ok: false, error: "Tipo de mantenimiento inválido (use P, C o E)." };
    }
    if (isNaN(duracionMin) || duracionMin <= 0) {
      return { ok: false, error: "La duración en minutos debe ser mayor a 0." };
    }
    if (isNaN(tarifa) || tarifa < 0) {
      return { ok: false, error: "La tarifa debe ser un número mayor o igual a 0." };
    }
    if (estado !== "A" && estado !== "I") {
      return { ok: false, error: "El estado del servicio debe ser A (Activo) o I (Inactivo)." };
    }

    var valorFinal = null;
    var unidadFinal = unidadMetrica || "No aplica";
    if (codTipo === "P" && unidadFinal !== "No aplica") {
      var vNum = Number(valorRaw);
      if (isNaN(vNum) || vNum <= 0) {
        return { ok: false, error: "Indica un valor numérico positivo para la métrica preventiva." };
      }
      valorFinal = vNum;
    } else {
      unidadFinal = "No aplica";
      valorFinal = null;
    }

    return commitTransaction(function (draft) {
      var srv = getServiceByCode(draft, codServ);
      if (!srv) return { ok: false, error: "Servicio " + codServ + " no encontrado." };
      srv.desc_serv = descServ;
      srv.cod_tipo_mant = codTipo;
      srv.unidad_metrica = unidadFinal;
      srv.valor_metrica = valorFinal;
      srv.duracion_min = duracionMin;
      srv.tarifa = Number(tarifa.toFixed(2));
      srv.estado = estado;
      return { ok: true, servicio: clone(srv) };
    });
  }

  function toggleServiceStatus(codServ, nextEstado) {
    var code = String(codServ || "").trim();
    return commitTransaction(function (draft) {
      var srv = getServiceByCode(draft, code);
      if (!srv) return { ok: false, error: "Servicio " + code + " no encontrado." };
      var target = nextEstado ? String(nextEstado).trim().toUpperCase() : (srv.estado === "A" ? "I" : "A");
      if (target !== "A" && target !== "I") {
        return { ok: false, error: "Estado objetivo inválido." };
      }
      srv.estado = target;
      return { ok: true, servicio: clone(srv) };
    });
  }

  function runBatch(params) {
    var fechaProceso = normalizeDateInput(params.fecha_proceso || "");
    var fechaInicio = normalizeDateInput(params.fecha_inicio || "");
    var fechaFin = normalizeDateInput(params.fecha_fin || "");
    var filtroServ = String(params.cod_serv || "").trim();
    var filtroCola = String(params.tip_cola || "").trim();

    if (!/^\d{8}$/.test(fechaProceso) || !/^\d{8}$/.test(fechaInicio) || !/^\d{8}$/.test(fechaFin)) {
      return { ok: false, error: "Las fechas de proceso, inicio y fin deben tener formato DD/MM/AAAA o AAAAMMDD." };
    }
    if (fechaInicio > fechaFin) {
      return { ok: false, error: "La fecha de inicio no puede ser mayor que la fecha de fin." };
    }

    return commitTransaction(function (draft) {
      var slotsEnRango = draft.CALENDARIO_BATCH_DEMO.filter(function (slot) {
        if (slot.fecha < fechaInicio || slot.fecha > fechaFin) return false;
        if (filtroServ && slot.cod_serv !== filtroServ) return false;
        if (filtroCola && slot.tip_cola !== filtroCola) return false;
        return true;
      });

      var occ = buildOccupancyIndex(draft);
      var lotesNuevos = [];
      var ticketsNuevos = [];
      var excluidos = [];
      var omitidosExistentes = [];
      var islasAsignadas = {};

      for (var i = 0; i < slotsEnRango.length; i++) {
        var slot = slotsEnRango[i];
        var srv = getServiceByCode(draft, slot.cod_serv);
        if (!srv || srv.estado !== "A") {
          excluidos.push({ slot: slot.cod_slot, motivo: "Servicio inactivo o inexistente." });
          continue;
        }
        if (slot.excluir_por_conflicto) {
          excluidos.push({ slot: slot.cod_slot, fecha: slot.fecha, cod_serv: slot.cod_serv, motivo: slot.motivo_exclusion });
          continue;
        }

        var prot = getProtocolByCode(draft, srv.cod_protocolo);
        if (!prot || !prot.etapas || prot.etapas.length === 0) {
          excluidos.push({ slot: slot.cod_slot, fecha: slot.fecha, cod_serv: slot.cod_serv, motivo: "Protocolo sin etapas definidas." });
          continue;
        }

        var winMin = timeToMinutes(slot.hora_fin) - timeToMinutes(slot.hora_inicio);
        if (winMin < srv.duracion_min) {
          excluidos.push({
            slot: slot.cod_slot,
            fecha: slot.fecha,
            cod_serv: slot.cod_serv,
            motivo: "Ventana de " + winMin + " min menor a duración del servicio (" + srv.duracion_min + " min)."
          });
          continue;
        }

        var yaExiste = draft.MAESTRA_LOTE_TICKETS.some(function (l) {
          return l.cod_serv === slot.cod_serv &&
            l.fecha === slot.fecha &&
            l.hora_inicio === slot.hora_inicio &&
            l.hora_fin === slot.hora_fin;
        });
        if (yaExiste) {
          omitidosExistentes.push({
            cod_serv: slot.cod_serv,
            fecha: slot.fecha,
            horario: slot.hora_inicio + "–" + slot.hora_fin
          });
          continue;
        }

        var nroBloques = Math.floor(winMin / srv.duracion_min);
        var startM = timeToMinutes(slot.hora_inicio);
        var ticketsDelLote = [];
        var codLoteCandidate = String(draft.secuenciaLote);

        for (var b = 0; b < nroBloques; b++) {
          var bStart = startM + b * srv.duracion_min;
          var bEnd = startM + (b + 1) * srv.duracion_min;
          var cursorMin = bStart;
          var asignacionesEtapas = [];
          var conflictoEtapa = null;

          // Comprobar disponibilidad etapa por etapa (soporta múltiples islas como ISL1 -> ISL3)
          for (var e = 0; e < prot.etapas.length; e++) {
            var etapa = prot.etapas[e];
            var etStart = cursorMin;
            var etEnd = cursorMin + Number(etapa.dur_etapa_min);
            cursorMin = etEnd;

            var islasCandidatas = draft.RECURSOS_ISLAS.filter(function (isl) {
              if (isl.estado !== "A") return false;
              if (etapa.cod_isla_sug) return isl.cod_isla === etapa.cod_isla_sug;
              return isl.cod_esp === etapa.cod_esp;
            });

            var islaLibre = null;
            for (var ic = 0; ic < islasCandidatas.length; ic++) {
              if (occ.isFree(occ.islaMap, slot.fecha, islasCandidatas[ic].cod_isla, etStart, etEnd).free) {
                islaLibre = islasCandidatas[ic];
                break;
              }
            }

            var tecnicosCandidatos = draft.RECURSOS_TECNICOS.filter(function (tc) {
              return tc.estado === "A" && tc.cod_esp === etapa.cod_esp;
            });
            var tecnicoLibre = null;
            for (var tcIdx = 0; tcIdx < tecnicosCandidatos.length; tcIdx++) {
              if (occ.isFree(occ.tecMap, slot.fecha, tecnicosCandidatos[tcIdx].cod_tecnico, etStart, etEnd).free) {
                tecnicoLibre = tecnicosCandidatos[tcIdx];
                break;
              }
            }

            if (!islaLibre || !tecnicoLibre) {
              conflictoEtapa = {
                etapa: etapa.nro_etapa,
                cod_accion: etapa.cod_accion,
                horario: minutesToTime(etStart) + "–" + minutesToTime(etEnd),
                razon: !islaLibre
                  ? "Isla ocupada/superpuesta para etapa " + etapa.nro_etapa + " (" + (etapa.cod_isla_sug || etapa.cod_esp) + ")"
                  : "Técnico ocupado/superpuesto para etapa " + etapa.nro_etapa + " (" + etapa.cod_esp + ")"
              };
              break;
            }

            asignacionesEtapas.push({
              nro_etapa: etapa.nro_etapa,
              cod_accion: etapa.cod_accion,
              cod_esp: etapa.cod_esp,
              cod_isla: islaLibre.cod_isla,
              cod_tecnico: tecnicoLibre.cod_tecnico,
              hora_inicio: minutesToTime(etStart),
              hora_fin: minutesToTime(etEnd),
              startMin: etStart,
              endMin: etEnd,
              maquinaria: etapa.maquinaria_herramienta || islaLibre.maquinaria
            });
          }

          if (conflictoEtapa) {
            excluidos.push({
              slot: slot.cod_slot,
              fecha: slot.fecha,
              cod_serv: slot.cod_serv,
              motivo: "Bloque " + minutesToTime(bStart) + "–" + minutesToTime(bEnd) + " rechazado por superposición: " + conflictoEtapa.razon + " en " + conflictoEtapa.horario + "."
            });
            continue;
          }

          // Confirmar reservas de intervalo por cada etapa del ticket
          var codTicket = String(draft.secuenciaTicket);
          draft.secuenciaTicket += 1;

          var rutaIslasArr = [];
          var rutaTecArr = [];
          var maqList = [];
          for (var a = 0; a < asignacionesEtapas.length; a++) {
            var asig = asignacionesEtapas[a];
            occ.reserve(slot.fecha, asig.cod_isla, asig.cod_tecnico, asig.startMin, asig.endMin, codTicket);
            islasAsignadas[asig.cod_isla] = true;
            if (rutaIslasArr.indexOf(asig.cod_isla) === -1) rutaIslasArr.push(asig.cod_isla);
            if (rutaTecArr.indexOf(asig.cod_tecnico) === -1) rutaTecArr.push(asig.cod_tecnico);
            if (asig.maquinaria && maqList.indexOf(asig.maquinaria) === -1) maqList.push(asig.maquinaria);
          }

          var nuevoTicket = {
            cod_lote: codLoteCandidate,
            cod_ticket: codTicket,
            cod_isla: asignacionesEtapas[0].cod_isla,
            ruta_islas: rutaIslasArr.join(" -> "),
            cod_tecnico: asignacionesEtapas[0].cod_tecnico,
            ruta_tecnicos: rutaTecArr.join(" -> "),
            fecha: slot.fecha,
            hora_inicio: minutesToTime(bStart),
            hora_fin: minutesToTime(bEnd),
            tip_cola: slot.tip_cola || "N",
            estado_ticket: "D",
            maquinaria_herramienta: maqList.join(" / "),
            etapas_programadas: asignacionesEtapas.map(function (x) {
              return {
                nro_etapa: x.nro_etapa,
                cod_accion: x.cod_accion,
                cod_isla: x.cod_isla,
                cod_tecnico: x.cod_tecnico,
                hora_inicio: x.hora_inicio,
                hora_fin: x.hora_fin
              };
            }),
            falla_adicional: null,
            origen: "DEMO"
          };

          draft.MAESTRA_TICKETS.push(nuevoTicket);
          ticketsDelLote.push(nuevoTicket);
          ticketsNuevos.push(nuevoTicket);
        }

        if (ticketsDelLote.length > 0) {
          draft.secuenciaLote += 1;
          var nuevoLote = {
            cod_lote: codLoteCandidate,
            cod_serv: slot.cod_serv,
            fecha: slot.fecha,
            hora_inicio: slot.hora_inicio,
            hora_fin: slot.hora_fin,
            tot_prog: ticketsDelLote.length,
            tot_res: 0,
            tot_vend: 0,
            tot_disp: ticketsDelLote.length,
            tot_canc: 0,
            tot_ejec: 0,
            estado_lote: "A",
            nota_lote: "Generado por Batch el " + fechaProceso + " (" + slot.cod_slot + ").",
            origen: "DEMO"
          };
          draft.MAESTRA_LOTE_TICKETS.push(nuevoLote);
          lotesNuevos.push(nuevoLote);
        }
      }

      var recursosSinEmparejar = [];
      for (var r = 0; r < draft.RECURSOS_ISLAS.length; r++) {
        var isl = draft.RECURSOS_ISLAS[r];
        if (!islasAsignadas[isl.cod_isla]) {
          recursosSinEmparejar.push({
            tipo: "Isla",
            codigo: isl.cod_isla,
            cod_esp: isl.cod_esp,
            motivo: "Sin técnico adicional libre o sin turnos asignados en esta corrida."
          });
        }
      }

      var sumaProg = lotesNuevos.reduce(function (acc, l) { return acc + l.tot_prog; }, 0);
      var corrida = {
        fecha_proceso: fechaProceso,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        filtro_serv: filtroServ || "Todos",
        lotes_generados: lotesNuevos.map(function (l) { return l.cod_lote; }),
        tickets_generados: ticketsNuevos.map(function (t) { return t.cod_ticket; }),
        suma_tot_prog: sumaProg,
        total_tickets_d: ticketsNuevos.length,
        cuadre_ok: sumaProg === ticketsNuevos.length,
        excluidos: excluidos,
        omitidos_existentes: omitidosExistentes,
        recursos_sin_emparejar: recursosSinEmparejar
      };
      draft.ultimaCorridaBatch = corrida;
      return { ok: true, corrida: corrida };
    });
  }

  // ============================================================================
  // Cotización, Reserva, Pago y Anulación online
  // ============================================================================

  function getQuote(params) {
    var tipoDoc = String(params.tipo_doc || "01").trim();
    var codCliente = String(params.cod_cliente || "").trim();
    var fechaDeseada = normalizeDateInput(params.fecha_deseada || "");
    var codServ = String(params.cod_serv || "").trim();
    var nroSerie = String(params.nro_serie || "").trim().toUpperCase();
    var codFamilia = String(params.cod_familia || "CEL").trim().toUpperCase();

    var docErr = validateDocument(tipoDoc, codCliente);
    if (docErr) return { ok: false, error: docErr };
    if (!/^\d{8}$/.test(fechaDeseada)) {
      return { ok: false, error: "La fecha deseada debe tener formato DD/MM/AAAA o AAAAMMDD." };
    }

    var clientInfo = getClientRegisteredAssets(state, tipoDoc, codCliente);
    var clienteExistente = clientInfo.cliente;
    var esFiel = clientInfo.esFiel;
    var activosCliente = clientInfo.activos;

    var serieElegida = nroSerie;
    var familiaElegida = codFamilia || "CEL";
    var activoSeleccionado = null;
    if (esFiel && activosCliente.length > 0) {
      activoSeleccionado = activosCliente.find(function (a) { return a.nro_serie === serieElegida; }) || null;
      if (!activoSeleccionado && !serieElegida) {
        activoSeleccionado = activosCliente[0];
      }
      if (activoSeleccionado) {
        serieElegida = activoSeleccionado.nro_serie;
        familiaElegida = activoSeleccionado.cod_familia;
      }
    }
    if (!serieElegida) {
      return { ok: false, error: "Debes seleccionar o ingresar el número de serie del equipo para cotizar." };
    }

    var reglaPrev = state.CATALOGO_REGLAS.find(function (r) { return r.cod_regla === "RGL-PREV"; });
    var recomendaciones = [];
    if (esFiel && activoSeleccionado && reglaPrev) {
      var evalPrev = evaluateSensorRule(reglaPrev, activoSeleccionado.metrica_acum);
      if (evalPrev.cumple) {
        recomendaciones.push({
          nro_serie: activoSeleccionado.nro_serie,
          metrica_acum: activoSeleccionado.metrica_acum,
          umbral: reglaPrev.valor_umbral,
          cod_serv_sugerido: "SRV002",
          mensaje: "El equipo " + activoSeleccionado.nro_serie + " acumula " + activoSeleccionado.metrica_acum + " horas (>= " + reglaPrev.valor_umbral + " h): corresponde preventivo SRV002 (Cambio de batería)."
        });
      }
    }

    var servicio = getServiceByCode(state, codServ);
    if (!servicio) return { ok: false, error: "Servicio no encontrado en el catálogo." };
    if (servicio.estado !== "A") {
      return { ok: false, error: "El servicio " + servicio.cod_serv + " está dado de baja lógica (I) y no admite nuevas cotizaciones." };
    }
    if (servicio.cod_familia && familiaElegida && servicio.cod_familia !== familiaElegida) {
      return {
        ok: false,
        error: "Servicio incompatible: " + servicio.cod_serv + " pertenece a " + getFamilyLabel(state, servicio.cod_familia) + " y el equipo seleccionado corresponde a " + getFamilyLabel(state, familiaElegida) + "."
      };
    }

    var lotesExactos = state.MAESTRA_LOTE_TICKETS.filter(function (l) {
      return l.cod_serv === servicio.cod_serv && l.fecha === fechaDeseada && l.tot_disp > 0;
    });
    var lotesAlternativos = state.MAESTRA_LOTE_TICKETS.filter(function (l) {
      return l.cod_serv === servicio.cod_serv && l.fecha !== fechaDeseada && l.tot_disp > 0;
    });

    var lotesConTickets = (lotesExactos.length > 0 ? lotesExactos : lotesAlternativos).map(function (lote) {
      var ticketsDisp = state.MAESTRA_TICKETS.filter(function (t) {
        return t.cod_lote === lote.cod_lote && t.estado_ticket === "D";
      });
      return {
        lote: lote,
        coincide_fecha: lote.fecha === fechaDeseada,
        tickets_disponibles: ticketsDisp
      };
    });

    var firma = buildQuoteSignature({
      tipo_doc: tipoDoc,
      cod_cliente: codCliente,
      nro_serie: serieElegida,
      cod_familia: familiaElegida,
      cod_serv: servicio.cod_serv,
      fecha_deseada: fechaDeseada
    });

    return {
      ok: true,
      firma: firma,
      cotizacion: {
        tipo_doc: tipoDoc,
        cod_cliente: codCliente,
        categoria: esFiel ? "F" : "N",
        cliente_registrado: !!clienteExistente,
        cliente: clienteExistente || {
          tipo_doc: tipoDoc,
          cod_cliente: codCliente,
          razon_nombre: "Cliente nuevo / sin registro previo",
          cat_cliente: "N",
          monto_total_actual: 0,
          nro_total_serv_solic: 0,
          nro_total_serv_rlz: 0,
          nro_total_serv_pend: 0,
          nro_total_serv_anu: 0
        },
        activos: activosCliente,
        activo_seleccionado: activoSeleccionado,
        recomendaciones: recomendaciones,
        nro_serie: serieElegida,
        cod_familia: familiaElegida,
        fecha_deseada: fechaDeseada,
        servicio: servicio,
        coincidencia_exacta: lotesExactos.length > 0,
        lotes_disponibles: lotesConTickets,
        firma: firma
      }
    };
  }

  function reserveTicket(params) {
    var codCanal = String(params.cod_canal || "").trim();
    var codLote = String(params.cod_lote || "").trim();
    var tipoDoc = String(params.tipo_doc || "01").trim();
    var codCliente = String(params.cod_cliente || "").trim();
    var nroSerie = String(params.nro_serie || "").trim().toUpperCase();

    var docErr = validateDocument(tipoDoc, codCliente);
    if (docErr) return { ok: false, error: docErr };
    if (!nroSerie) return { ok: false, error: "Debes indicar el nro_serie del equipo para reservar." };

    return commitTransaction(function (draft) {
      var filaLibre = getNextFreeCorrelative(draft, codCanal);
      if (!filaLibre) {
        return {
          ok: false,
          error: "El canal " + codCanal + " agotó sus filas libres preformateadas en BITACORA_MOV_CANAL. Operación sin aplicar."
        };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === codLote; });
      if (!lote) return { ok: false, error: "Lote " + codLote + " no encontrado." };
      if (lote.tot_disp <= 0) return { ok: false, error: "El lote " + codLote + " no tiene disponibilidad." };

      var ticket = draft.MAESTRA_TICKETS.find(function (t) {
        return t.cod_lote === codLote && t.estado_ticket === "D";
      });
      if (!ticket) return { ok: false, error: "No existen tickets en estado D en el lote " + codLote + "." };

      var srv = getServiceByCode(draft, lote.cod_serv);
      var tarifa = srv ? srv.tarifa : 0;
      var codVenta = global.DEMO_META.fechaDemo + String(draft.secuenciaVenta).padStart(7, "0");
      draft.secuenciaVenta += 1;

      ticket.estado_ticket = "R";

      lote.tot_disp -= 1;
      lote.tot_res += 1;
      if (lote.tot_disp === 0) lote.estado_lote = "G";

      filaLibre.cod_venta = codVenta;
      filaLibre.tipo_doc = tipoDoc;
      filaLibre.cod_cliente = codCliente;
      filaLibre.cod_lote = lote.cod_lote;
      filaLibre.cod_ticket = ticket.cod_ticket;
      filaLibre.nro_serie = nroSerie;
      filaLibre.cod_serv = lote.cod_serv;
      filaLibre.mto_operac = tarifa;
      filaLibre.fec_mov = global.DEMO_META.fechaDemo;
      filaLibre.hor_mov = nowHorMov6();
      filaLibre.estado_trx = "R";

      draft.ultimoCambioLive = {
        cod_lote: lote.cod_lote,
        cod_ticket: ticket.cod_ticket,
        cod_canal: filaLibre.cod_canal,
        corr: filaLibre.corr,
        cod_venta: codVenta,
        evento: "Reserva (D -> R)"
      };

      return { ok: true, cod_ticket: ticket.cod_ticket, cod_lote: lote.cod_lote, movimiento: clone(filaLibre) };
    });
  }

  function confirmPayment(params) {
    var codCanal = String(params.cod_canal || "").trim();
    var codTicket = String(params.cod_ticket || "").trim();

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket) return { ok: false, error: "Ticket " + codTicket + " no encontrado." };
      if (ticket.estado_ticket !== "R") {
        return {
          ok: false,
          error: "Solo se puede confirmar pago sobre un ticket en estado R (Reservado). Estado actual: " + ticket.estado_ticket + "."
        };
      }

      var filaLibre = getNextFreeCorrelative(draft, codCanal);
      if (!filaLibre) {
        return {
          ok: false,
          error: "El canal " + codCanal + " agotó sus filas libres preformateadas en BITACORA_MOV_CANAL. Pago no aplicado."
        };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; });
      if (!lote || lote.tot_res <= 0) {
        return { ok: false, error: "Inconsistencia en contador de reservas del lote " + ticket.cod_lote + "." };
      }

      var srv = getServiceByCode(draft, lote.cod_serv);
      var prot = srv ? getProtocolByCode(draft, srv.cod_protocolo) : null;
      var totalEtapas = prot && prot.etapas ? prot.etapas.length : 0;
      var tarifa = srv ? srv.tarifa : 0;

      var codVenta = global.DEMO_META.fechaDemo + String(draft.secuenciaVenta).padStart(7, "0");
      draft.secuenciaVenta += 1;

      var codCtaMto = String(draft.secuenciaCuentaMto).padStart(10, "0");
      draft.secuenciaCuentaMto += 1;

      var commInfo = getTicketCommercialInfo(draft, ticket.cod_lote, ticket.cod_ticket);
      if (!commInfo.activo || !commInfo.cod_cliente || !commInfo.nro_serie) {
        return { ok: false, error: "No existe reserva vigente en BITACORA_MOV_CANAL para el ticket " + ticket.cod_ticket + "." };
      }

      // R -> V y apertura de CUENTA_MANTENIMIENTO en P
      ticket.estado_ticket = "V";

      draft.CUENTA_MANTENIMIENTO.push({
        cod_cta_mto: codCtaMto,
        cod_lote: lote.cod_lote,
        cod_ticket: ticket.cod_ticket,
        nro_serie: commInfo.nro_serie,
        cod_tecnico: ticket.cod_tecnico,
        cod_isla: ticket.cod_isla,
        fec_mto: ticket.fecha,
        duracion_real_seg: 0,
        tot_act_prog: totalEtapas,
        tot_act_realiz: 0,
        tot_act_pend: totalEtapas,
        tot_act_fall: 0,
        mto_repuestos: 0.00,
        ptr_ult_accion: "0000000",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "P",
        origen: "DEMO"
      });

      lote.tot_res -= 1;
      lote.tot_vend += 1;

      filaLibre.cod_venta = codVenta;
      filaLibre.tipo_doc = commInfo.tipo_doc;
      filaLibre.cod_cliente = commInfo.cod_cliente;
      filaLibre.cod_lote = lote.cod_lote;
      filaLibre.cod_ticket = ticket.cod_ticket;
      filaLibre.nro_serie = commInfo.nro_serie;
      filaLibre.cod_serv = lote.cod_serv;
      filaLibre.mto_operac = tarifa;
      filaLibre.fec_mov = global.DEMO_META.fechaDemo;
      filaLibre.hor_mov = nowHorMov6();
      filaLibre.estado_trx = "V";

      var comprobante = {
        cod_venta: codVenta,
        corr: filaLibre.corr,
        cod_ticket: ticket.cod_ticket,
        cod_cta_mto: codCtaMto,
        cod_serv: lote.cod_serv,
        mto_operac: tarifa,
        fec_mov: filaLibre.fec_mov,
        hor_mov: filaLibre.hor_mov,
        cod_canal: codCanal
      };
      draft.ultimoComprobanteVenta = comprobante;
      draft.ultimoCambioLive = {
        cod_lote: lote.cod_lote,
        cod_ticket: ticket.cod_ticket,
        cod_canal: filaLibre.cod_canal,
        corr: filaLibre.corr,
        cod_venta: codVenta,
        evento: "Confirmación de pago (R -> V)"
      };

      return { ok: true, comprobante: comprobante, movimiento: clone(filaLibre) };
    });
  }

  function cancelTicket(params) {
    var codCanal = String(params.cod_canal || "").trim();
    var codTicket = String(params.cod_ticket || "").trim();

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket) return { ok: false, error: "Ticket " + codTicket + " no encontrado." };

      if (ticket.estado_ticket !== "R" && ticket.estado_ticket !== "V") {
        return {
          ok: false,
          error: "Solo se permite anular tickets en estado R o V. Estado actual: " + ticket.estado_ticket + "."
        };
      }

      var commInfo = getTicketCommercialInfo(draft, ticket.cod_lote, ticket.cod_ticket);
      var cuenta = commInfo.cuenta || getCuentaByTicket(draft, ticket.cod_lote, ticket.cod_ticket);

      // Bloquear anulación online si ya tiene repuestos consumidos
      var tieneRepuestosEnDetalle = cuenta && draft.DETALLE_TICKET_REPUESTOS.some(function (d) {
        return d.cod_cta_mto === cuenta.cod_cta_mto && d.cantidad > 0;
      });
      if (tieneRepuestosEnDetalle || (cuenta && cuenta.mto_repuestos > 0)) {
        return {
          ok: false,
          error: "Anulación bloqueada: el ticket " + ticket.cod_ticket + " ya tiene repuestos consumidos en taller (cargos pendientes por " + formatMoney(cuenta.mto_repuestos) + ")."
        };
      }

      // Política POL-001: bloquear si tiene acciones ejecutadas o cuenta cerrada
      var tieneAcciones = cuenta && draft.BITACORA_ACCIONES_MTO.some(function (a) {
        return a.cod_cta_mto === cuenta.cod_cta_mto;
      });
      if (tieneAcciones || (cuenta && cuenta.estado_mto === "C")) {
        return {
          ok: false,
          error: "POL-001: El ticket " + ticket.cod_ticket + " ya registra ejecución en taller y no admite anulación online."
        };
      }

      var filaLibre = getNextFreeCorrelative(draft, codCanal);
      if (!filaLibre) {
        return {
          ok: false,
          error: "El canal " + codCanal + " agotó sus filas libres preformateadas en BITACORA_MOV_CANAL. Anulación no aplicada."
        };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; });
      if (!lote) return { ok: false, error: "Lote " + ticket.cod_lote + " no encontrado." };

      var srv = getServiceByCode(draft, lote.cod_serv);
      var tarifa = srv ? srv.tarifa : 0;
      var estadoPrevio = ticket.estado_ticket;

      var tipoDocPrev = commInfo.tipo_doc;
      var codClientePrev = commInfo.cod_cliente;
      var nroSeriePrev = commInfo.nro_serie;

      if (estadoPrevio === "R") {
        if (lote.tot_res <= 0) return { ok: false, error: "Contador tot_res insuficiente." };
        lote.tot_res -= 1;
      } else {
        if (lote.tot_vend <= 0) return { ok: false, error: "Contador tot_vend insuficiente." };
        lote.tot_vend -= 1;
      }
      lote.tot_disp += 1;
      lote.tot_canc += 1;
      if (lote.estado_lote === "G" && lote.tot_disp > 0) lote.estado_lote = "A";

      if (cuenta) {
        cuenta.estado_mto = "X"; // Suspendido por anulación antes de iniciar taller
      }

      ticket.estado_ticket = "D";

      var codVenta = global.DEMO_META.fechaDemo + String(draft.secuenciaVenta).padStart(7, "0");
      draft.secuenciaVenta += 1;

      filaLibre.cod_venta = codVenta;
      filaLibre.tipo_doc = tipoDocPrev;
      filaLibre.cod_cliente = codClientePrev;
      filaLibre.cod_lote = lote.cod_lote;
      filaLibre.cod_ticket = ticket.cod_ticket;
      filaLibre.nro_serie = nroSeriePrev;
      filaLibre.cod_serv = lote.cod_serv;
      filaLibre.mto_operac = tarifa;
      filaLibre.fec_mov = global.DEMO_META.fechaDemo;
      filaLibre.hor_mov = nowHorMov6();
      filaLibre.estado_trx = "A";

      draft.ultimoCambioLive = {
        cod_lote: lote.cod_lote,
        cod_ticket: ticket.cod_ticket,
        cod_canal: filaLibre.cod_canal,
        corr: filaLibre.corr,
        cod_venta: codVenta,
        evento: "Anulación (" + estadoPrevio + " -> D)"
      };

      return { ok: true, transicion: estadoPrevio + " -> D", movimiento: clone(filaLibre) };
    });
  }

  // ============================================================================
  // Trazabilidad en taller con CUENTA_MANTENIMIENTO, cadena PRR y cierre V -> E
  // ============================================================================

  function findWorkshopTicket(query) {
    var q = String(query || "").trim().toUpperCase();
    if (!q) return null;
    var lastMovMap = getLastTicketMovementMap(state);
    return state.MAESTRA_TICKETS.find(function (t) {
      if (t.estado_ticket !== "V" && t.estado_ticket !== "E") return false;
      var comm = getTicketCommercialInfo(state, t.cod_lote, t.cod_ticket, lastMovMap);
      return t.cod_ticket === q || String(comm.nro_serie || "").toUpperCase() === q;
    }) || null;
  }

  function computeProtocolStatus(draft, cuenta, prot) {
    var acciones = draft.BITACORA_ACCIONES_MTO.filter(function (a) { return a.cod_cta_mto === cuenta.cod_cta_mto; });
    var ultEstadoPorAccion = {};
    var totalFallas = 0;
    for (var i = 0; i < acciones.length; i++) {
      var base = acciones[i].cod_accion.replace(/R\d*$/, "");
      ultEstadoPorAccion[base] = acciones[i].estado_accion;
      if (acciones[i].estado_accion === "F") totalFallas += 1;
    }

    var etapas = prot && prot.etapas ? prot.etapas : [];
    var completadas = [];
    var pendientes = [];
    var fallidas = [];
    for (var e = 0; e < etapas.length; e++) {
      var et = etapas[e];
      var st = ultEstadoPorAccion[et.cod_accion];
      if (st === "R") completadas.push(et.cod_accion);
      else if (st === "F") fallidas.push(et.cod_accion);
      else pendientes.push(et.cod_accion);
    }

    // También capturar fallas sin resolver de acciones fuera de catálogo
    Object.keys(ultEstadoPorAccion).forEach(function (k) {
      if (ultEstadoPorAccion[k] === "F" && fallidas.indexOf(k) === -1) {
        fallidas.push(k);
      }
    });

    return {
      totalEtapas: etapas.length,
      completadas: completadas,
      pendientes: pendientes,
      fallidas: fallidas,
      totalFallasHist: totalFallas
    };
  }

  function registerWorkshopAction(params) {
    var codTicket = String(params.cod_ticket || "").trim();
    var codAccion = String(params.cod_accion || "").trim().toUpperCase();
    var codIsla = String(params.cod_isla || "").trim();
    var codTecnico = String(params.cod_tecnico || "").trim();
    var duracionSeg = Number(params.duracion_seg || 0);
    var estadoSolicitado = String(params.estado_accion || params.estado || "R").trim();
    var esReproceso = !!params.es_reproceso;
    var observacion = String(params.observacion || "").trim();
    var lecturaRaw = params.lectura_sensor;
    var codRegla = String(params.cod_regla || "").trim();

    if (!codAccion) return { ok: false, error: "Debes indicar el código de acción (ej. ACC-01, ACC-03, ACC-03R)." };
    if (duracionSeg <= 0) return { ok: false, error: "La duración en segundos debe ser mayor a cero." };

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket || ticket.estado_ticket !== "V") {
        return { ok: false, error: "El ticket debe existir y estar en estado V (Vendido) para registrar acciones en taller." };
      }

      var cuenta = getCuentaByTicket(draft, ticket.cod_lote, ticket.cod_ticket);
      if (!cuenta) {
        return { ok: false, error: "No existe CUENTA_MANTENIMIENTO activa para el ticket " + codTicket + "." };
      }
      if (cuenta.estado_mto === "C") {
        return { ok: false, error: "La cuenta " + cuenta.cod_cta_mto + " ya está cerrada (C)." };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; });
      var srv = lote ? getServiceByCode(draft, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(draft, srv.cod_protocolo) : null;

      var baseAccion = codAccion.replace(/R\d*$/, "");
      var etapaMatch = prot && prot.etapas ? prot.etapas.find(function (e) { return e.cod_accion === baseAccion; }) : null;
      var codTransaccion = etapaMatch ? etapaMatch.cod_transaccion : ("TRX-" + String((draft.BITACORA_ACCIONES_MTO.filter(function (a) { return a.cod_cta_mto === cuenta.cod_cta_mto; }).length + 1)).padStart(2, "0"));

      var estadoFinalAccion = estadoSolicitado;
      var lecturaCreada = null;
      var ts17 = nowTimestamp17();

      if (lecturaRaw !== "" && lecturaRaw !== null && lecturaRaw !== undefined && !isNaN(Number(lecturaRaw))) {
        var regla = draft.CATALOGO_REGLAS.find(function (r) { return r.cod_regla === codRegla; });
        if (!regla) return { ok: false, error: "Regla de sensor " + codRegla + " no encontrada." };
        var evalRes = evaluateSensorRule(regla, Number(lecturaRaw));
        if (!evalRes.cumple) estadoFinalAccion = "F";

        var prrMon = String(draft.secuenciaPrrMonitoreo).padStart(7, "0");
        draft.secuenciaPrrMonitoreo += 1;
        var antMon = cuenta.ptr_ult_monitoreo || "0000000";
        cuenta.ptr_ult_monitoreo = prrMon;

        lecturaCreada = {
          prr: prrMon,
          cod_cta_mto: cuenta.cod_cta_mto,
          cod_accion: codAccion,
          cod_regla: regla.cod_regla,
          fec_hora_lect: ts17,
          lectura_sensor: Number(lecturaRaw),
          unidad: regla.unidad,
          valor_umbral: regla.valor_umbral,
          estado_lectura: evalRes.estado_sensor,
          ant_monitoreo: antMon,
          origen: "DEMO"
        };
        draft.BITACORA_MONITOREO_SENSORES.push(lecturaCreada);
      }

      var prrAcc = String(draft.secuenciaPrrAccion).padStart(7, "0");
      draft.secuenciaPrrAccion += 1;
      var antAcc = cuenta.ptr_ult_accion || "0000000";
      cuenta.ptr_ult_accion = prrAcc;

      var evento = {
        prr: prrAcc,
        cod_cta_mto: cuenta.cod_cta_mto,
        cod_transaccion: codTransaccion,
        cod_accion: codAccion,
        fec_hora_fin: ts17,
        duracion_seg: duracionSeg,
        estado_accion: estadoFinalAccion,
        ant_accion_cta: antAcc,
        es_reproceso: esReproceso,
        cod_isla: codIsla || ticket.cod_isla,
        cod_tecnico: codTecnico || ticket.cod_tecnico,
        observacion: observacion || (esReproceso ? "Reproceso ejecutado sobre falla previa." : "Ejecución registrada en taller."),
        origen: "DEMO"
      };
      draft.BITACORA_ACCIONES_MTO.push(evento);

      cuenta.duracion_real_seg += duracionSeg;
      var status = computeProtocolStatus(draft, cuenta, prot);
      cuenta.tot_act_realiz = status.completadas.length;
      cuenta.tot_act_pend = Math.max(0, cuenta.tot_act_prog - cuenta.tot_act_realiz);
      cuenta.tot_act_fall = status.totalFallasHist;

      return { ok: true, evento: evento, lectura: lecturaCreada, cuenta: clone(cuenta) };
    });
  }

  function consumePart(params) {
    var codTicket = String(params.cod_ticket || "").trim();
    var codRepuesto = String(params.cod_repuesto || "").trim();
    var cantidad = parseInt(params.cantidad, 10);

    if (isNaN(cantidad) || cantidad <= 0) {
      return { ok: false, error: "La cantidad a consumir debe ser un entero positivo." };
    }

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket || ticket.estado_ticket !== "V") {
        return { ok: false, error: "Solo se pueden consumir repuestos en tickets vendidos (V)." };
      }
      var cuenta = getCuentaByTicket(draft, ticket.cod_lote, ticket.cod_ticket);
      if (!cuenta || cuenta.estado_mto === "C") {
        return { ok: false, error: "La cuenta de mantenimiento no está en proceso (P)." };
      }

      var rep = draft.CATALOGO_REPUESTOS.find(function (r) { return r.cod_repuesto === codRepuesto; });
      if (!rep) return { ok: false, error: "Repuesto " + codRepuesto + " no encontrado." };
      var commInfo = getTicketCommercialInfo(draft, ticket.cod_lote, ticket.cod_ticket);
      var familiaEquipo = getTicketEquipmentFamily(draft, ticket, commInfo);
      if (familiaEquipo && rep.cod_familia !== familiaEquipo) {
        return {
          ok: false,
          error: "Repuesto incompatible: " + rep.cod_repuesto + " (" + getFamilyLabel(draft, rep.cod_familia) + ") no corresponde a la familia del equipo (" + getFamilyLabel(draft, familiaEquipo) + ")."
        };
      }
      if (rep.estado !== "A") return { ok: false, error: "El repuesto " + codRepuesto + " está inactivo." };
      if (rep.stock_actual < cantidad) {
        return {
          ok: false,
          error: "Stock insuficiente para " + rep.cod_repuesto + " (disponible: " + rep.stock_actual + ", solicitado: " + cantidad + ")."
        };
      }

      rep.stock_actual -= cantidad;
      var subtotal = Number((rep.precio_unit * cantidad).toFixed(2));
      cuenta.mto_repuestos = Number(((cuenta.mto_repuestos || 0) + subtotal).toFixed(2));

      // PK compuesta (cod_cta_mto, cod_repuesto) en DETALLE_TICKET_REPUESTOS
      var detalle = draft.DETALLE_TICKET_REPUESTOS.find(function (d) {
        return d.cod_cta_mto === cuenta.cod_cta_mto && d.cod_repuesto === rep.cod_repuesto;
      });
      if (detalle) {
        detalle.cantidad += cantidad;
        detalle.precio_unit = rep.precio_unit;
      } else {
        detalle = {
          cod_cta_mto: cuenta.cod_cta_mto,
          cod_repuesto: rep.cod_repuesto,
          cantidad: cantidad,
          precio_unit: rep.precio_unit,
          origen: "DEMO"
        };
        draft.DETALLE_TICKET_REPUESTOS.push(detalle);
      }

      return { ok: true, consumo: clone(detalle), nuevo_stock: rep.stock_actual, mto_repuestos: cuenta.mto_repuestos };
    });
  }

  function registerAdditionalFailure(params) {
    var codTicket = String(params.cod_ticket || "").trim();
    var descripcion = String(params.descripcion || "").trim();
    if (!descripcion) return { ok: false, error: "Describe la falla adicional detectada." };

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket || (ticket.estado_ticket !== "V" && ticket.estado_ticket !== "E")) {
        return { ok: false, error: "Ticket vendido o en atención no encontrado." };
      }
      ticket.falla_adicional = {
        descripcion: descripcion,
        requiere_autorizacion: true,
        requiere_ticket_separado: true,
        fec_registro: nowTimestamp17()
      };
      return { ok: true, falla_adicional: ticket.falla_adicional };
    });
  }

  function closeWorkshopTicket(codTicket) {
    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket) return { ok: false, error: "Ticket " + codTicket + " no encontrado." };
      if (ticket.estado_ticket === "E") {
        return { ok: false, error: "El ticket " + codTicket + " ya fue ejecutado y cerrado (estado E)." };
      }
      if (ticket.estado_ticket !== "V") {
        return { ok: false, error: "Solo se puede cerrar un ticket en estado V (Vendido)." };
      }

      var cuenta = getCuentaByTicket(draft, ticket.cod_lote, ticket.cod_ticket);
      if (!cuenta) return { ok: false, error: "CUENTA_MANTENIMIENTO no encontrada para el ticket " + codTicket + "." };
      if (cuenta.estado_mto === "C") {
        return { ok: false, error: "La cuenta " + cuenta.cod_cta_mto + " ya está cerrada (C)." };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; });
      var srv = lote ? getServiceByCode(draft, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(draft, srv.cod_protocolo) : null;

      var status = computeProtocolStatus(draft, cuenta, prot);
      if (status.fallidas.length > 0) {
        return {
          ok: false,
          error: "Cierre bloqueado: existen fallas sin resolver (" + status.fallidas.join(", ") + "). Registra el reproceso exitoso antes de cerrar."
        };
      }
      if (status.pendientes.length > 0 || cuenta.tot_act_pend > 0) {
        return {
          ok: false,
          error: "Cierre bloqueado: faltan etapas pendientes del protocolo (" + status.pendientes.join(", ") + ")."
        };
      }

      // Al completar todo el protocolo: ticket -> E, cuenta -> C, tot_ejec += 1 una sola vez
      cuenta.estado_mto = "C";
      ticket.estado_ticket = "E";
      if (lote) lote.tot_ejec += 1;

      var activo = draft.MAESTRA_ACTIVOS.find(function (a) { return a.nro_serie === cuenta.nro_serie; });
      if (activo) {
        activo.fec_ult_mto = cuenta.fec_mto;
        activo.ult_cod_cta_mto = cuenta.cod_cta_mto;
      }

      return { ok: true, ticket: clone(ticket), cuenta: clone(cuenta), lote: clone(lote) };
    });
  }

  // ============================================================================
  // Consulta crítica por último movimiento en BITACORA_MOV_CANAL
  // ============================================================================

  function searchCritical(params) {
    var modo = params.modo || "documento";
    var tipoDoc = String(params.tipo_doc || "01").trim();
    var codCliente = String(params.cod_cliente || "").trim();
    var nroSerie = String(params.nro_serie || "").trim().toUpperCase();

    // 1. Determinar primero el último movimiento de cada ticket entre TODOS los canales
    var lastMovMap = getLastTicketMovementMap(state);

    var cliente = null;
    var activos = [];

    if (modo === "serie") {
      if (!nroSerie) return { ok: false, error: "Ingresa un número de serie para consultar." };
      var activoBase = state.MAESTRA_ACTIVOS.find(function (a) {
        return a.nro_serie.toUpperCase() === nroSerie;
      });
      if (activoBase) {
        cliente = state.MAESTRA_CLIENTES.find(function (c) {
          return c.tipo_doc === activoBase.tipo_doc && c.cod_cliente === activoBase.cod_cliente;
        }) || null;
        activos = state.MAESTRA_ACTIVOS.filter(function (a) {
          return a.tipo_doc === activoBase.tipo_doc && a.cod_cliente === activoBase.cod_cliente;
        });
      } else {
        // Si la serie pertenece a un equipo nuevo sin registro previo en MAESTRA_ACTIVOS,
        // localizar al cliente a partir del último movimiento vigente de esa serie en BITACORA_MOV_CANAL
        var movSerieVigente = Object.keys(lastMovMap)
          .map(function (k) { return lastMovMap[k]; })
          .find(function (m) { return m.estado_trx !== "A" && String(m.nro_serie || "").toUpperCase() === nroSerie; });
        if (movSerieVigente) {
          cliente = state.MAESTRA_CLIENTES.find(function (c) {
            return c.tipo_doc === movSerieVigente.tipo_doc && c.cod_cliente === movSerieVigente.cod_cliente;
          }) || {
            tipo_doc: movSerieVigente.tipo_doc,
            cod_cliente: movSerieVigente.cod_cliente,
            razon_nombre: "Cliente nuevo / sin ficha preconsolidada",
            cat_cliente: "N",
            monto_total_actual: 0,
            nro_total_serv_solic: 0,
            nro_total_serv_rlz: 0,
            nro_total_serv_pend: 0,
            nro_total_serv_anu: 0
          };
        }
      }
    } else {
      var docErr = validateDocument(tipoDoc, codCliente);
      if (docErr) return { ok: false, error: docErr };
      cliente = state.MAESTRA_CLIENTES.find(function (c) {
        return c.tipo_doc === tipoDoc && c.cod_cliente === codCliente;
      }) || null;
      activos = state.MAESTRA_ACTIVOS.filter(function (a) {
        return a.tipo_doc === tipoDoc && a.cod_cliente === codCliente;
      });
    }

    // 2. Relacionar cada ticket con cliente y equipo vía BITACORA_MOV_CANAL (último movimiento)
    //    y cruzar con MAESTRA_TICKETS por (cod_lote, cod_ticket) para horario y estado del turno.
    var ticketsResueltos = [];
    for (var ti = 0; ti < state.MAESTRA_TICKETS.length; ti++) {
      var t = state.MAESTRA_TICKETS[ti];
      if (t.estado_ticket !== "R" && t.estado_ticket !== "V" && t.estado_ticket !== "E") continue;
      var comm = getTicketCommercialInfo(state, t.cod_lote, t.cod_ticket, lastMovMap);
      if (!comm.activo) continue; // Si el último movimiento es 'A' (Anulado) o no está vigente, no aparece

      ticketsResueltos.push({
        ticket: t,
        tipo_doc: comm.tipo_doc,
        cod_cliente: comm.cod_cliente,
        nro_serie: comm.nro_serie,
        ultimo_mov: comm.ultimo_mov,
        cuenta: comm.cuenta
      });
    }

    // 3. Filtrar por cliente (documento) o por serie después de resolver el último movimiento
    var ticketsFiltrados = ticketsResueltos.filter(function (entry) {
      if (modo === "serie") {
        return String(entry.nro_serie || "").toUpperCase() === nroSerie;
      }
      return entry.tipo_doc === tipoDoc && entry.cod_cliente === codCliente;
    });

    // Movimientos históricos del canal (auditoría del día por documento o serie)
    var movimientosOnline = state.BITACORA_MOV_CANAL.filter(function (m) {
      if (m.estado_trx === "L") return false;
      if (modo === "serie") {
        return String(m.nro_serie || "").toUpperCase() === nroSerie;
      }
      return m.tipo_doc === tipoDoc && m.cod_cliente === codCliente;
    });

    if (!cliente && activos.length === 0 && ticketsFiltrados.length === 0 && movimientosOnline.length === 0) {
      return { ok: false, error: "No se encontraron registros para el criterio consultado." };
    }

    var reglaPrev = state.CATALOGO_REGLAS.find(function (r) { return r.cod_regla === "RGL-PREV"; });
    var motivosAlerta = [];

    var activosDetalle = activos.map(function (a) {
      var vencido = reglaPrev ? evaluateSensorRule(reglaPrev, a.metrica_acum).cumple : false;
      if (vencido) {
        motivosAlerta.push("Activo " + a.nro_serie + ": preventivo vencido (" + a.metrica_acum + " h >= " + reglaPrev.valor_umbral + " h).");
      }
      return {
        activo: a,
        preventivo_vencido: vencido
      };
    });

    var ticketsDetalle = ticketsFiltrados.map(function (entry) {
      var t = entry.ticket;
      var lote = state.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === t.cod_lote; });
      var srv = lote ? getServiceByCode(state, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(state, srv.cod_protocolo) : null;
      var cuenta = entry.cuenta;
      var totalEtapas = cuenta ? cuenta.tot_act_prog : (prot && prot.etapas ? prot.etapas.length : 0);

      var acciones = cuenta
        ? state.BITACORA_ACCIONES_MTO.filter(function (m) { return m.cod_cta_mto === cuenta.cod_cta_mto; })
        : [];
      var ultAccion = acciones.length ? acciones[acciones.length - 1] : null;
      var cantCompletadas = cuenta ? cuenta.tot_act_realiz : 0;
      var avancePct = totalEtapas > 0 ? Math.round((cantCompletadas / totalEtapas) * 100) : null;

      var lecturas = cuenta
        ? state.BITACORA_MONITOREO_SENSORES.filter(function (s) { return s.cod_cta_mto === cuenta.cod_cta_mto; })
        : [];
      var ultSensor = lecturas.length ? lecturas[lecturas.length - 1] : null;

      if (ultSensor && ultSensor.estado_lectura === "A") {
        motivosAlerta.push("Ticket " + t.cod_ticket + " (" + entry.nro_serie + "): última lectura de sensor en alerta (" + ultSensor.lectura_sensor + " " + ultSensor.unidad + " > " + ultSensor.valor_umbral + ").");
      }
      if (ultAccion && ultAccion.estado_accion === "F") {
        motivosAlerta.push("Ticket " + t.cod_ticket + ": última acción " + ultAccion.cod_accion + " en estado Fallida (pendiente reproceso).");
      }
      if (t.falla_adicional) {
        motivosAlerta.push("Ticket " + t.cod_ticket + ": falla adicional reportada («" + t.falla_adicional.descripcion + "»).");
      }

      var horaEstimada = t.hora_fin || "Pendiente validar";
      if (srv && t.hora_inicio) {
        horaEstimada = minutesToTime(timeToMinutes(t.hora_inicio) + srv.duracion_min);
      }

      return {
        ticket: t,
        tipo_doc: entry.tipo_doc,
        cod_cliente: entry.cod_cliente,
        nro_serie: entry.nro_serie,
        ultimo_mov: entry.ultimo_mov,
        cuenta: cuenta,
        servicio: srv,
        etapa_actual: ultAccion
          ? (ultAccion.cod_transaccion + " · " + ultAccion.cod_accion + " (" + ultAccion.estado_accion + ")")
          : (t.estado_ticket === "R" ? "Reservado (sin cuenta en taller)" : "En espera de inicio"),
        ultimo_sensor: ultSensor,
        avance_pct: avancePct,
        etapas_texto: totalEtapas > 0 ? (cantCompletadas + " / " + totalEtapas + " etapas") : "Sin protocolo",
        hora_estimada: horaEstimada
      };
    });

    var ticketsVigentes = ticketsDetalle.filter(function (td) {
      return td.ticket.estado_ticket === "R" || td.ticket.estado_ticket === "V";
    });
    var ticketsEjecutados = ticketsDetalle.filter(function (td) {
      return td.ticket.estado_ticket === "E";
    });

    // 4. Proyección del día sobre acumulados preconsolidados (sin doble conteo ni mutar MAESTRA_CLIENTES)
    function computeProjectedClientMetrics() {
      var fecCorte = cliente && cliente.fec_ult_act ? String(cliente.fec_ult_act) : "";
      var baseMonto = cliente ? Number(cliente.monto_total_actual || 0) : 0;
      var baseSolic = cliente ? Number(cliente.nro_total_serv_solic || 0) : 0;
      var baseRlz = cliente ? Number(cliente.nro_total_serv_rlz || 0) : 0;
      var basePend = cliente ? Number(cliente.nro_total_serv_pend || 0) : 0;
      var baseAnu = cliente ? Number(cliente.nro_total_serv_anu || 0) : 0;

      var targetTipo = cliente ? cliente.tipo_doc : (modo === "documento" ? tipoDoc : "");
      var targetCli = cliente ? cliente.cod_cliente : (modo === "documento" ? codCliente : "");

      // Reconstruir ciclos cronológicos por ticket para que R -> V cuente 1 solicitud y R -> V -> A netee el pendiente/monto
      var movsOrdenados = state.BITACORA_MOV_CANAL
        .filter(function (m) { return m && m.estado_trx !== "L" && m.cod_lote && m.cod_ticket; })
        .slice()
        .sort(compareCanalMovements);

      var openCycleByKey = {};
      var cycles = [];
      for (var mi = 0; mi < movsOrdenados.length; mi++) {
        var mv = movsOrdenados[mi];
        var tKey = mv.cod_lote + "|" + mv.cod_ticket;
        var cy = openCycleByKey[tKey];
        if (!cy || mv.estado_trx === "R") {
          cy = {
            key: tKey,
            cod_lote: mv.cod_lote,
            cod_ticket: mv.cod_ticket,
            tipo_doc: mv.tipo_doc,
            cod_cliente: mv.cod_cliente,
            last_fec: mv.fec_mov || "",
            last_estado: mv.estado_trx,
            mto_operac: mv.mto_operac !== null ? Number(mv.mto_operac) : 0
          };
          cycles.push(cy);
          openCycleByKey[tKey] = cy;
        } else {
          cy.last_fec = mv.fec_mov || cy.last_fec;
          cy.last_estado = mv.estado_trx;
          if (mv.mto_operac !== null && mv.mto_operac !== undefined) {
            cy.mto_operac = Number(mv.mto_operac);
          }
          if (mv.estado_trx === "A") {
            delete openCycleByKey[tKey];
          }
        }
      }

      var deltaSolic = 0;
      var deltaRlz = 0;
      var deltaPend = 0;
      var deltaAnu = 0;
      var deltaMonto = 0;
      var seenSeedKeys = {};

      for (var ci = 0; ci < cycles.length; ci++) {
        var cItem = cycles[ci];
        if (targetCli) {
          if (cItem.tipo_doc !== targetTipo || cItem.cod_cliente !== targetCli) continue;
        } else {
          var matchesSerieCycle = ticketsDetalle.some(function (td) {
            return (td.ticket.cod_lote + "|" + td.ticket.cod_ticket) === cItem.key;
          });
          if (!matchesSerieCycle) continue;
        }
        if (fecCorte && cItem.last_fec && cItem.last_fec <= fecCorte) continue;

        seenSeedKeys[cItem.key] = true;
        deltaSolic += 1;

        var tkObj = state.MAESTRA_TICKETS.find(function (tk) {
          return tk.cod_lote === cItem.cod_lote && tk.cod_ticket === cItem.cod_ticket;
        });
        var ctaObj = getCuentaByTicket(state, cItem.cod_lote, cItem.cod_ticket);
        var repMto = ctaObj ? Number(ctaObj.mto_repuestos || 0) : 0;

        if (cItem.last_estado === "A") {
          deltaAnu += 1;
        } else if (cItem.last_estado === "R") {
          deltaPend += 1;
        } else if (cItem.last_estado === "V") {
          if (tkObj && tkObj.estado_ticket === "E") {
            deltaRlz += 1;
          } else {
            deltaPend += 1;
          }
          deltaMonto += cItem.mto_operac + repMto;
        }
      }

      // Incluir tickets semilla posteriores al corte sin movimientos en bitácora (ej. 1000000107 del día demo)
      for (var si = 0; si < ticketsDetalle.length; si++) {
        var td = ticketsDetalle[si];
        var sKey = td.ticket.cod_lote + "|" + td.ticket.cod_ticket;
        if (seenSeedKeys[sKey] || td.ultimo_mov) continue;
        if (fecCorte && td.ticket.fecha && td.ticket.fecha <= fecCorte) continue;

        deltaSolic += 1;
        var sTarifa = td.servicio ? Number(td.servicio.tarifa || 0) : 0;
        var sRep = td.cuenta ? Number(td.cuenta.mto_repuestos || 0) : 0;
        if (td.ticket.estado_ticket === "E") {
          deltaRlz += 1;
          deltaMonto += sTarifa + sRep;
        } else if (td.ticket.estado_ticket === "V") {
          deltaPend += 1;
          deltaMonto += sTarifa + sRep;
        } else if (td.ticket.estado_ticket === "R") {
          deltaPend += 1;
        }
      }

      return {
        fec_corte_base: fecCorte,
        base_monto: baseMonto,
        base_solic: baseSolic,
        base_rlz: baseRlz,
        base_pend: basePend,
        base_anu: baseAnu,
        delta_solic: deltaSolic,
        delta_rlz: deltaRlz,
        delta_pend: deltaPend,
        delta_anu: deltaAnu,
        delta_monto: Number(deltaMonto.toFixed(2)),
        monto_proyectado: Number((baseMonto + deltaMonto).toFixed(2)),
        solic_proyectado: baseSolic + deltaSolic,
        rlz_proyectado: baseRlz + deltaRlz,
        pend_proyectado: basePend + deltaPend,
        anu_proyectado: baseAnu + deltaAnu
      };
    }

    var acumuladosProyectados = computeProjectedClientMetrics();

    return {
      ok: true,
      consulta: {
        criterio: modo === "serie" ? ("Serie " + nroSerie) : ("Doc. " + tipoDoc + " - " + codCliente),
        situacion: motivosAlerta.length > 0 ? "ALERTA" : "OK",
        motivos_alerta: motivosAlerta,
        cliente: cliente,
        acumulados_proyectados: acumuladosProyectados,
        activos: activosDetalle,
        tickets_vigentes: ticketsVigentes,
        tickets_ejecutados: ticketsEjecutados,
        movimientos_online: movimientosOnline
      }
    };
  }

  // ============================================================================
  // Indicadores Batch mensuales (solo lectura de históricos separados por periodo)
  // ============================================================================

  function getAvailableKpiPeriods(draft) {
    var src = draft || state;
    var map = {};
    var tables = [src.HIST_KPI_TIEMPO, src.HIST_KPI_TECNICO, src.HIST_KPI_CAPACIDAD];
    for (var t = 0; t < tables.length; t++) {
      var list = Array.isArray(tables[t]) ? tables[t] : [];
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].periodo) map[String(list[i].periodo)] = true;
      }
    }
    return Object.keys(map).sort(function (a, b) { return b.localeCompare(a); });
  }

  function getKpiData(periodo) {
    var per = String(periodo || "").trim();
    var tList = Array.isArray(state.HIST_KPI_TIEMPO) ? state.HIST_KPI_TIEMPO : [];
    var eList = Array.isArray(state.HIST_KPI_TECNICO) ? state.HIST_KPI_TECNICO : [];
    var cList = Array.isArray(state.HIST_KPI_CAPACIDAD) ? state.HIST_KPI_CAPACIDAD : [];

    var tiempo = tList.find(function (r) { return String(r.periodo) === per; }) || null;
    var tecnico = eList.find(function (r) { return String(r.periodo) === per; }) || null;
    var capacidad = cList.find(function (r) { return String(r.periodo) === per; }) || null;

    return {
      periodo: per,
      periodos_disponibles: getAvailableKpiPeriods(state),
      tiempo: tiempo,
      tecnico: tecnico,
      capacidad: capacidad
    };
  }

  // ============================================================================
  // Renderizado de interfaz
  // ============================================================================

  function showToast(message, kind) {
    if (typeof document === "undefined") return;
    var region = document.getElementById("global-toast");
    if (!region) return;
    if (!message) {
      region.innerHTML = "";
      return;
    }
    var cls = "toast toast-" + (kind || "info");
    region.innerHTML =
      '<div class="' + cls + '">' +
      '<span>' + esc(message) + '</span>' +
      '<button type="button" class="btn btn-sm btn-ghost" onclick="this.parentElement.remove()">Cerrar</button>' +
      '</div>';
  }

  function renderTopbar() {
    var canal = ui.venta.canalActivo;
    var libre = getNextFreeCorrelative(state, canal);
    var elCanal = document.getElementById("topbar-canal");
    var elCorr = document.getElementById("topbar-corr");
    var elFecha = document.getElementById("topbar-fecha");
    if (elCanal) elCanal.textContent = canal;
    if (elCorr) elCorr.textContent = libre ? libre.corr : "Agotado";
    if (elFecha) elFecha.textContent = formatDateDisplay(global.DEMO_META.fechaDemo);

    var meta = VIEW_META[ui.activeView];
    var titleEl = document.getElementById("view-title");
    var subEl = document.getElementById("view-subtitle");
    if (titleEl && meta) titleEl.textContent = meta.title;
    if (subEl && meta) subEl.textContent = meta.subtitle;
  }

  function renderAll() {
    if (typeof document === "undefined") return;
    renderTopbar();

    var navItems = document.querySelectorAll("#sidebar-nav .nav-item");
    for (var i = 0; i < navItems.length; i++) {
      navItems[i].classList.toggle("active", navItems[i].getAttribute("data-view") === ui.activeView);
    }
    var panels = document.querySelectorAll(".view-panel");
    for (var j = 0; j < panels.length; j++) {
      panels[j].classList.toggle("active", panels[j].id === "view-" + ui.activeView);
    }

    if (ui.activeView === "catalogos") renderCatalogos();
    else if (ui.activeView === "batch") renderBatch();
    else if (ui.activeView === "venta") renderVenta();
    else if (ui.activeView === "taller") renderTaller();
    else if (ui.activeView === "consulta") renderConsulta();
    else if (ui.activeView === "indicadores") renderIndicadores();
  }

  // --- 1. Catálogos y parámetros ---
  function renderCatalogos() {
    var tabButtons = document.querySelectorAll("#catalogos-tabs .tab-btn");
    for (var i = 0; i < tabButtons.length; i++) {
      tabButtons[i].classList.toggle("active", tabButtons[i].getAttribute("data-tab") === ui.catalogosTab);
    }

    var body = document.getElementById("catalogos-body");
    if (!body) return;

    if (ui.catalogosTab === "servicios") {
      var f = ui.filtrosServicios;
      var filtrados = state.CATALOGO_SERVICIOS.filter(function (s) {
        if (f.familia && s.cod_familia !== f.familia) return false;
        if (f.tipo && s.cod_tipo_mant !== f.tipo) return false;
        if (f.estado && s.estado !== f.estado) return false;
        if (f.codigo && s.cod_serv.toUpperCase().indexOf(f.codigo.toUpperCase()) === -1 &&
          s.desc_serv.toUpperCase().indexOf(f.codigo.toUpperCase()) === -1) return false;
        return true;
      });

      var tipoLabel = { P: "Preventivo (P)", C: "Correctivo (C)", E: "Emergencia (E)" };
      var rows = filtrados.map(function (s) {
        var metricaTxt = s.valor_metrica ? (s.valor_metrica + " " + s.unidad_metrica) : s.unidad_metrica;
        var toggleLabel = s.estado === "A" ? "Baja lógica" : "Reactivar";
        return (
          '<tr>' +
          '<td class="mono strong">' + esc(s.cod_serv) + '</td>' +
          '<td>' + esc(s.desc_serv) + (s.flujo_esp ? '<div class="subtle">Ruta: <span class="mono">' + esc(s.flujo_esp) + '</span></div>' : '') + '</td>' +
          '<td class="mono">' + esc(s.cod_familia) + '</td>' +
          '<td><span class="badge ' + (s.cod_tipo_mant === "E" ? "badge-danger" : s.cod_tipo_mant === "P" ? "badge-info" : "badge-neutral") + '">' + esc(tipoLabel[s.cod_tipo_mant] || s.cod_tipo_mant) + '</span></td>' +
          '<td class="mono">' + esc(s.cod_esp) + '</td>' +
          '<td class="mono">' + esc(s.cod_protocolo) + '</td>' +
          '<td>' + esc(metricaTxt) + '</td>' +
          '<td class="num">' + esc(s.duracion_min) + ' min</td>' +
          '<td class="num">' + esc(formatMoney(s.tarifa)) + '</td>' +
          '<td><span class="badge ' + (s.estado === "A" ? "badge-ok" : "badge-neutral") + '">' + (s.estado === "A" ? "A · Activo" : "I · Inactivo") + '</span></td>' +
          '<td>' + originBadge(s.origen, false) + '</td>' +
          '<td><div class="btn-row">' +
          '<button type="button" class="btn btn-sm btn-srv-edit" data-serv="' + esc(s.cod_serv) + '">Editar</button>' +
          '<button type="button" class="btn btn-sm btn-srv-toggle" data-serv="' + esc(s.cod_serv) + '" data-next="' + (s.estado === "A" ? "I" : "A") + '">' + toggleLabel + '</button>' +
          '</div></td>' +
          '</tr>'
        );
      }).join("");

      var srvEditTarget = ui.servicioEditando ? getServiceByCode(state, ui.servicioEditando) : null;
      var editPanelHtml = srvEditTarget
        ? '<div id="srv-edit-form" class="inline-edit-panel">' +
          '<h4>Editar servicio <span class="mono">' + esc(srvEditTarget.cod_serv) + '</span></h4>' +
          '<div class="form-grid">' +
          '<div class="field"><label>Descripción</label><input id="edt-srv-desc" type="text" value="' + esc(srvEditTarget.desc_serv) + '"></div>' +
          '<div class="field"><label>Tipo mant.</label><select id="edt-srv-tipo">' +
          '<option value="P"' + (srvEditTarget.cod_tipo_mant === "P" ? " selected" : "") + '>P · Preventivo</option>' +
          '<option value="C"' + (srvEditTarget.cod_tipo_mant === "C" ? " selected" : "") + '>C · Correctivo</option>' +
          '<option value="E"' + (srvEditTarget.cod_tipo_mant === "E" ? " selected" : "") + '>E · Emergencia</option>' +
          '</select></div>' +
          '<div class="field"><label>Unidad métrica</label><select id="edt-srv-um">' +
          '<option value="No aplica"' + (srvEditTarget.unidad_metrica === "No aplica" ? " selected" : "") + '>No aplica</option>' +
          '<option value="MES"' + (srvEditTarget.unidad_metrica === "MES" ? " selected" : "") + '>MES</option>' +
          '<option value="MESES"' + (srvEditTarget.unidad_metrica === "MESES" ? " selected" : "") + '>MESES</option>' +
          '<option value="HORAS"' + (srvEditTarget.unidad_metrica === "HORAS" ? " selected" : "") + '>HORAS</option>' +
          '</select></div>' +
          '<div class="field"><label>Valor métrica</label><input id="edt-srv-vm" class="mono" type="number" min="0" value="' + (srvEditTarget.valor_metrica !== null && srvEditTarget.valor_metrica !== undefined ? esc(srvEditTarget.valor_metrica) : "") + '"></div>' +
          '<div class="field"><label>Duración (min)</label><input id="edt-srv-dur" class="mono" type="number" min="1" value="' + esc(srvEditTarget.duracion_min) + '"></div>' +
          '<div class="field"><label>Tarifa (S/)</label><input id="edt-srv-tarifa" class="mono" type="number" step="0.01" min="0" value="' + Number(srvEditTarget.tarifa).toFixed(2) + '"></div>' +
          '<div class="field"><label>Estado</label><select id="edt-srv-estado"><option value="A"' + (srvEditTarget.estado === "A" ? " selected" : "") + '>A · Activo</option><option value="I"' + (srvEditTarget.estado === "I" ? " selected" : "") + '>I · Inactivo</option></select></div>' +
          '</div>' +
          '<div class="btn-row" style="margin-top:10px">' +
          '<button type="button" id="btn-srv-save" class="btn btn-primary btn-sm">Guardar cambios</button>' +
          '<button type="button" id="btn-srv-cancel" class="btn btn-sm">Cancelar</button>' +
          '</div></div>'
        : "";

      var srvFamiliaOptions = getCatalogFamilyOptions(state, state.CATALOGO_SERVICIOS).map(function (opt) {
        return '<option value="' + esc(opt.cod_familia) + '"' + (f.familia === opt.cod_familia ? " selected" : "") + '>' + esc(opt.label) + '</option>';
      }).join("");

      body.innerHTML =
        '<div class="card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">CATALOGO_SERVICIOS</h3>' +
        '<span class="counter-chip">Mostrando <strong class="mono">' + filtrados.length + '</strong> de <strong class="mono">' + state.CATALOGO_SERVICIOS.length + '</strong> servicios</span>' +
        '</div>' +
        '<div class="card-body">' +
        editPanelHtml +
        '<div class="filter-bar">' +
        '<div class="field"><label>Familia</label><select id="flt-srv-familia"><option value="">Todas</option>' + srvFamiliaOptions + '</select></div>' +
        '<div class="field"><label>Tipo mant.</label><select id="flt-srv-tipo"><option value="">Todos</option><option value="P"' + (f.tipo === "P" ? " selected" : "") + '>P · Preventivo</option><option value="C"' + (f.tipo === "C" ? " selected" : "") + '>C · Correctivo</option><option value="E"' + (f.tipo === "E" ? " selected" : "") + '>E · Emergencia</option></select></div>' +
        '<div class="field"><label>Estado</label><select id="flt-srv-estado"><option value="">Todos</option><option value="A"' + (f.estado === "A" ? " selected" : "") + '>A · Activo</option><option value="I"' + (f.estado === "I" ? " selected" : "") + '>I · Inactivo</option></select></div>' +
        '<div class="field"><label>Código o descripción</label><input id="flt-srv-codigo" class="mono" type="text" placeholder="Ej. SRV001" value="' + esc(f.codigo) + '"></div>' +
        '<button type="button" id="btn-srv-clear" class="btn btn-sm">Limpiar</button>' +
        '</div>' +
        (filtrados.length === 0
          ? '<div class="empty-state">No hay servicios que coincidan con los filtros actuales.</div>'
          : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
            '<th>cod_serv</th><th>desc_serv</th><th>cod_familia</th><th>cod_tipo_mant</th><th>cod_esp</th><th>cod_protocolo</th><th>métrica</th><th class="num">duracion_min</th><th class="num">tarifa</th><th>estado</th><th>Origen</th><th>Acciones</th>' +
            '</tr></thead><tbody>' + rows + '</tbody></table></div>') +
        '</div></div>';

      document.getElementById("flt-srv-familia").onchange = function (e) { ui.filtrosServicios.familia = e.target.value; renderCatalogos(); };
      document.getElementById("flt-srv-tipo").onchange = function (e) { ui.filtrosServicios.tipo = e.target.value; renderCatalogos(); };
      document.getElementById("flt-srv-estado").onchange = function (e) { ui.filtrosServicios.estado = e.target.value; renderCatalogos(); };
      document.getElementById("flt-srv-codigo").oninput = function (e) {
        var pos = e.target.selectionStart;
        ui.filtrosServicios.codigo = e.target.value;
        renderCatalogos();
        var inp = document.getElementById("flt-srv-codigo");
        if (inp && typeof inp.focus === "function") {
          inp.focus();
          if (typeof pos === "number" && typeof inp.setSelectionRange === "function") inp.setSelectionRange(pos, pos);
        }
      };
      document.getElementById("btn-srv-clear").onclick = function () { ui.filtrosServicios = { familia: "", tipo: "", estado: "", codigo: "" }; renderCatalogos(); };

      var editBtns = body.querySelectorAll(".btn-srv-edit");
      for (var eb = 0; eb < editBtns.length; eb++) {
        editBtns[eb].onclick = function () {
          ui.servicioEditando = this.getAttribute("data-serv");
          renderCatalogos();
        };
      }
      var toggleBtns = body.querySelectorAll(".btn-srv-toggle");
      for (var tb = 0; tb < toggleBtns.length; tb++) {
        toggleBtns[tb].onclick = function () {
          var code = this.getAttribute("data-serv");
          var next = this.getAttribute("data-next");
          var resT = toggleServiceStatus(code, next);
          if (!resT.ok) showToast(resT.error, "danger");
          else {
            if (ui.servicioEditando === code && next === "I") ui.servicioEditando = null;
            showToast("Servicio " + code + (next === "I" ? " dado de baja lógica (I)." : " reactivado (A)."), next === "I" ? "warn" : "ok");
          }
          renderAll();
        };
      }
      if (srvEditTarget) {
        document.getElementById("btn-srv-save").onclick = function () {
          var resU = updateService({
            cod_serv: srvEditTarget.cod_serv,
            desc_serv: document.getElementById("edt-srv-desc").value,
            cod_tipo_mant: document.getElementById("edt-srv-tipo").value,
            unidad_metrica: document.getElementById("edt-srv-um").value,
            valor_metrica: document.getElementById("edt-srv-vm").value,
            duracion_min: document.getElementById("edt-srv-dur").value,
            tarifa: document.getElementById("edt-srv-tarifa").value,
            estado: document.getElementById("edt-srv-estado").value
          });
          if (!resU.ok) {
            showToast(resU.error, "danger");
          } else {
            ui.servicioEditando = null;
            showToast("Servicio " + srvEditTarget.cod_serv + " actualizado.", "ok");
          }
          renderAll();
        };
        document.getElementById("btn-srv-cancel").onclick = function () {
          ui.servicioEditando = null;
          renderCatalogos();
        };
      }
    } else if (ui.catalogosTab === "repuestos") {
      var fr = ui.filtrosRepuestos;
      var repFiltrados = state.CATALOGO_REPUESTOS.filter(function (r) {
        if (fr.familia && r.cod_familia !== fr.familia) return false;
        if (fr.estado && r.estado !== fr.estado) return false;
        if (fr.texto && r.cod_repuesto.toUpperCase().indexOf(fr.texto.toUpperCase()) === -1 &&
          r.nro_parte.toUpperCase().indexOf(fr.texto.toUpperCase()) === -1 &&
          r.desc_repuesto.toUpperCase().indexOf(fr.texto.toUpperCase()) === -1) return false;
        return true;
      });

      var repFamiliaOptions = getCatalogFamilyOptions(state, state.CATALOGO_REPUESTOS).map(function (opt) {
        return '<option value="' + esc(opt.cod_familia) + '"' + (fr.familia === opt.cod_familia ? " selected" : "") + '>' + esc(opt.label) + '</option>';
      }).join("");

      var repRows = repFiltrados.map(function (r) {
        return (
          '<tr>' +
          '<td class="mono strong">' + esc(r.cod_repuesto) + '</td>' +
          '<td class="mono">' + esc(r.cod_familia) + '</td>' +
          '<td class="mono">' + esc(r.nro_parte) + '</td>' +
          '<td>' + esc(r.desc_repuesto) + '</td>' +
          '<td class="num">' + esc(formatMoney(r.precio_unit)) + '</td>' +
          '<td class="num strong">' + esc(r.stock_actual) + '</td>' +
          '<td><span class="badge ' + (r.estado === "A" ? "badge-ok" : "badge-neutral") + '">' + (r.estado === "A" ? "A · Activo" : "I · Inactivo") + '</span></td>' +
          '<td>' + originBadge(r.origen, false) + '</td>' +
          '</tr>'
        );
      }).join("");

      body.innerHTML =
        '<div class="card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">CATALOGO_REPUESTOS</h3>' +
        '<span class="counter-chip" id="repuestos-counter">Filas visibles: <strong class="mono">' + repFiltrados.length + '</strong></span>' +
        '</div>' +
        '<div class="card-body">' +
        '<div class="filter-bar">' +
        '<div class="field"><label>Familia</label><select id="flt-rep-familia"><option value="">Todas</option>' + repFamiliaOptions + '</select></div>' +
        '<div class="field"><label>Estado</label><select id="flt-rep-estado"><option value="">Todos</option><option value="A"' + (fr.estado === "A" ? " selected" : "") + '>A · Activo</option><option value="I"' + (fr.estado === "I" ? " selected" : "") + '>I · Inactivo</option></select></div>' +
        '<div class="field"><label>Buscar código / nro_parte / descripción</label><input id="flt-rep-texto" class="mono" type="text" placeholder="Ej. REPLA001, B156HAN02.1 o rodillo" value="' + esc(fr.texto) + '"></div>' +
        '<button type="button" id="btn-rep-clear" class="btn btn-sm">Limpiar</button>' +
        '</div>' +
        (repFiltrados.length === 0
          ? '<div class="empty-state">No hay repuestos para los filtros seleccionados (0 filas).</div>'
          : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
            '<th>cod_repuesto</th><th>cod_familia</th><th>nro_parte</th><th>Descripción (aux.)</th><th class="num">precio_unit</th><th class="num">stock_actual</th><th>estado</th><th>Origen</th>' +
            '</tr></thead><tbody>' + repRows + '</tbody></table></div>') +
        '</div></div>';

      document.getElementById("flt-rep-familia").onchange = function (e) { ui.filtrosRepuestos.familia = e.target.value; renderCatalogos(); };
      document.getElementById("flt-rep-estado").onchange = function (e) { ui.filtrosRepuestos.estado = e.target.value; renderCatalogos(); };
      document.getElementById("flt-rep-texto").oninput = function (e) {
        var pos = e.target.selectionStart;
        ui.filtrosRepuestos.texto = e.target.value;
        renderCatalogos();
        var inp = document.getElementById("flt-rep-texto");
        if (inp && typeof inp.focus === "function") {
          inp.focus();
          if (typeof pos === "number" && typeof inp.setSelectionRange === "function") inp.setSelectionRange(pos, pos);
        }
      };
      document.getElementById("btn-rep-clear").onclick = function () { ui.filtrosRepuestos = { familia: "", estado: "", texto: "" }; renderCatalogos(); };
    } else if (ui.catalogosTab === "protocolos") {
      var protSel = getProtocolByCode(state, ui.protocoloSeleccionado) || state.CATALOGO_PROTOCOLOS[0];
      var protRows = state.CATALOGO_PROTOCOLOS.map(function (p) {
        var total = getProtocolDuration(p);
        var selected = protSel && protSel.cod_protocolo === p.cod_protocolo;
        return (
          '<tr class="clickable' + (selected ? ' selected' : '') + '" data-prot="' + esc(p.cod_protocolo) + '">' +
          '<td class="mono strong">' + esc(p.cod_protocolo) + '</td>' +
          '<td>' + esc(p.nom_protocolo) + '<div class="subtle">' + esc(p.desc_protocolo) + '</div></td>' +
          '<td class="num">' + p.etapas.length + '</td>' +
          '<td class="num strong">' + total + ' min</td>' +
          '<td><span class="badge ' + (p.estado === "A" ? "badge-ok" : "badge-neutral") + '">' + (p.estado === "A" ? "A · Activo" : "I") + '</span></td>' +
          '<td>' + originBadge(p.origen, false) + '</td>' +
          '</tr>'
        );
      }).join("");

      var etapasHtml = "";
      if (protSel) {
        var sumaProt = getProtocolDuration(protSel);
        var etapasRows = protSel.etapas.map(function (et) {
          return (
            '<tr>' +
            '<td class="num strong">' + et.nro_etapa + '</td>' +
            '<td class="mono">' + esc(et.cod_transaccion) + '</td>' +
            '<td class="mono">' + esc(et.cod_accion) + '</td>' +
            '<td class="mono">' + esc(et.cod_esp) + (et.cod_isla_sug ? ' (' + esc(et.cod_isla_sug) + ')' : '') + '</td>' +
            '<td>' + esc(et.desc_etapa) + '</td>' +
            '<td class="num">' + et.dur_etapa_min + ' min</td>' +
            '<td class="mono">' + (et.cod_repuesto ? esc(et.cod_repuesto) : '—') + '</td>' +
            '<td class="num">' + et.cant_rep_req + '</td>' +
            '<td>' + (et.maquinaria_herramienta ? esc(et.maquinaria_herramienta) : '<span class="subtle">No definida</span>') + '</td>' +
            '<td>' + originBadge(et.origen || protSel.origen, false) + '</td>' +
            '</tr>'
          );
        }).join("");

        etapasHtml =
          '<div class="card">' +
          '<div class="card-header">' +
          '<h3 class="card-title">Etapas de <span class="mono">' + esc(protSel.cod_protocolo) + '</span> — ' + esc(protSel.nom_protocolo) + '</h3>' +
          '<span class="counter-chip">Duración calculada (Σ etapas): <strong class="mono">' + sumaProt + ' min</strong></span>' +
          '</div>' +
          '<div class="card-body">' +
          '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th class="num">nro_etapa</th><th>cod_transaccion</th><th>cod_accion</th><th>cod_esp</th><th>desc_etapa</th><th class="num">dur_etapa_min</th><th>cod_repuesto</th><th class="num">cant_rep_req</th><th>Maquinaria / herramienta</th><th>Origen</th>' +
          '</tr></thead><tbody>' + etapasRows + '</tbody></table></div>' +
          '</div></div>';
      }

      body.innerHTML =
        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">CATALOGO_PROTOCOLOS</h3><span class="subtle">Haz clic en un protocolo para ver sus etapas y suma de duración</span></div>' +
        '<div class="card-body">' +
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_protocolo</th><th>nom_protocolo / desc_protocolo</th><th class="num">num_transacciones</th><th class="num">duracion_total</th><th>estado</th><th>Origen</th>' +
        '</tr></thead><tbody>' + protRows + '</tbody></table></div>' +
        '</div></div>' + etapasHtml;

      var clickRows = body.querySelectorAll("tr[data-prot]");
      for (var k = 0; k < clickRows.length; k++) {
        clickRows[k].onclick = function () {
          ui.protocoloSeleccionado = this.getAttribute("data-prot");
          renderCatalogos();
        };
      }
    } else if (ui.catalogosTab === "reglas") {
      var reglasRows = state.CATALOGO_REGLAS.map(function (r) {
        return (
          '<tr>' +
          '<td class="mono strong">' + esc(r.cod_regla) + '</td>' +
          '<td>' + esc(r.desc_regla) + '</td>' +
          '<td class="mono">' + esc(r.operador_comp) + '</td>' +
          '<td class="num">' + Number(r.valor_umbral).toFixed(2) + ' ' + esc(r.unidad) + '</td>' +
          '<td>' + esc(r.accion_verdad) + '</td>' +
          '<td>' + esc(r.accion_falso) + '</td>' +
          '<td><span class="badge ' + (r.estado === "A" ? "badge-ok" : "badge-neutral") + '">' + (r.estado === "A" ? "A · Activa" : "I · Inactiva") + '</span></td>' +
          '<td>' + originBadge(r.origen, r.pendiente_validacion) + '</td>' +
          '</tr>'
        );
      }).join("");

      var politicasRows = state.CATALOGO_POLITICAS.map(function (p) {
        return (
          '<tr>' +
          '<td class="mono strong">' + esc(p.cod_politica) + '</td>' +
          '<td>' + esc(p.nom_politica) + '</td>' +
          '<td>' + esc(p.desc_politica) + '</td>' +
          '<td><span class="badge ' + (p.estado === "A" ? "badge-ok" : "badge-warn") + '">' + (p.estado === "A" ? "A · Vigente" : "P · Pendiente") + '</span></td>' +
          '<td>' + originBadge(p.origen, p.pendiente_validacion) + '</td>' +
          '</tr>'
        );
      }).join("");

      body.innerHTML =
        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">CATALOGO_REGLAS</h3></div>' +
        '<div class="card-body"><div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_regla</th><th>desc_regla</th><th>operador_comp</th><th class="num">valor_umbral</th><th>accion_verdad</th><th>accion_falso</th><th>estado</th><th>Origen / Validación</th>' +
        '</tr></thead><tbody>' + reglasRows + '</tbody></table></div></div></div>' +
        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">CATALOGO_POLITICAS</h3></div>' +
        '<div class="card-body"><div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_politica</th><th>nom_politica</th><th>desc_politica</th><th>estado</th><th>Origen / Validación</th>' +
        '</tr></thead><tbody>' + politicasRows + '</tbody></table></div></div></div>';
    }
  }

  // --- 2. Batch de generación de tickets ---
  function renderBatch() {
    var body = document.getElementById("batch-body");
    if (!body) return;
    var bf = ui.batchForm;
    var corrida = state.ultimaCorridaBatch;

    var loteRows = state.MAESTRA_LOTE_TICKETS.map(function (l) {
      var selected = ui.batchLoteSeleccionado === l.cod_lote;
      var esNuevo = corrida && corrida.lotes_generados.indexOf(l.cod_lote) !== -1;
      return (
        '<tr class="clickable' + (selected ? ' selected' : '') + (esNuevo ? ' row-highlight' : '') + '" data-lote="' + esc(l.cod_lote) + '">' +
        '<td class="mono strong">' + esc(l.cod_lote) + '</td>' +
        '<td class="mono">' + esc(l.cod_serv) + '</td>' +
        '<td class="mono">' + esc(formatDateDisplay(l.fecha)) + '</td>' +
        '<td class="mono">' + formatHourRangeDisplay(l.hora_inicio, l.hora_fin) + '</td>' +
        '<td class="num strong">' + l.tot_prog + '</td>' +
        '<td class="num">' + l.tot_res + '</td>' +
        '<td class="num">' + l.tot_vend + '</td>' +
        '<td class="num">' + l.tot_disp + '</td>' +
        '<td class="num">' + l.tot_canc + '</td>' +
        '<td class="num">' + l.tot_ejec + '</td>' +
        '<td><span class="badge ' + (l.estado_lote === "A" ? "badge-ok" : l.estado_lote === "G" ? "badge-warn" : "badge-neutral") + '">' + esc(l.estado_lote) + '</span></td>' +
        '<td>' + originBadge(l.origen, false) + (l.nota_lote ? '<div class="subtle">' + esc(l.nota_lote) + '</div>' : '') + '</td>' +
        '</tr>'
      );
    }).join("");

    var ticketsFiltrados = ui.batchLoteSeleccionado
      ? state.MAESTRA_TICKETS.filter(function (t) { return t.cod_lote === ui.batchLoteSeleccionado; })
      : state.MAESTRA_TICKETS;

    var ticketRows = ticketsFiltrados.map(function (t) {
      var esNuevo = corrida && corrida.tickets_generados.indexOf(t.cod_ticket) !== -1;
      var estBadge = t.estado_ticket === "D" ? "badge-ok" : t.estado_ticket === "R" ? "badge-warn" : t.estado_ticket === "E" ? "badge-neutral" : "badge-info";
      var etapaTxt = t.etapas_programadas && t.etapas_programadas.length
        ? '<div class="subtle">' + t.etapas_programadas.map(function (e) { return esc(e.cod_isla + "·" + e.cod_tecnico + " (" + formatTimeDisplay(e.hora_inicio) + "–" + formatTimeDisplay(e.hora_fin) + ")"); }).join(" → ") + '</div>'
        : '';
      return (
        '<tr class="' + (esNuevo ? 'row-highlight' : '') + '">' +
        '<td class="mono">' + esc(t.cod_lote) + '</td>' +
        '<td class="mono strong">' + esc(t.cod_ticket) + '</td>' +
        '<td class="mono">' + esc(t.ruta_islas || t.cod_isla) + etapaTxt + '</td>' +
        '<td class="mono">' + esc(t.ruta_tecnicos || t.cod_tecnico) + '</td>' +
        '<td class="mono">' + esc(formatDateDisplay(t.fecha)) + '</td>' +
        '<td class="mono">' + formatHourRangeDisplay(t.hora_inicio, t.hora_fin) + '</td>' +
        '<td><span class="badge ' + (t.tip_cola === "E" ? "badge-danger" : t.tip_cola === "P" ? "badge-info" : "badge-neutral") + '">' + esc(t.tip_cola) + '</span></td>' +
        '<td><span class="badge ' + estBadge + '">' + esc(t.estado_ticket) + '</span></td>' +
        '<td>' + esc(t.maquinaria_herramienta || "—") + '</td>' +
        '</tr>'
      );
    }).join("");

    var corridaHtml = "";
    if (corrida) {
      var exclHtml = corrida.excluidos.length
        ? '<ul>' + corrida.excluidos.map(function (ex) {
          return '<li><span class="mono">' + esc(ex.slot || "") + '</span> ' + (ex.fecha ? '<span class="mono">' + esc(formatDateDisplay(ex.fecha)) + '</span> ' : '') + esc(ex.motivo) + '</li>';
        }).join("") + '</ul>'
        : '<div class="subtle">Sin exclusiones ni conflictos de superposición en el rango ejecutado.</div>';

      var unpHtml = corrida.recursos_sin_emparejar.length
        ? '<ul>' + corrida.recursos_sin_emparejar.map(function (u) {
          return '<li><span class="mono strong">' + esc(u.codigo) + '</span> (' + esc(u.cod_esp) + '): ' + esc(u.motivo) + '</li>';
        }).join("") + '</ul>'
        : '<div class="subtle">Todos los recursos tuvieron asignación en la corrida.</div>';

      corridaHtml =
        '<div class="card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">Cuadre de última corrida Batch</h3>' +
        '<span class="badge ' + (corrida.cuadre_ok ? "badge-ok" : "badge-danger") + '">' + (corrida.cuadre_ok ? "Cuadre exacto OK" : "Diferencia en cuadre") + '</span>' +
        '</div>' +
        '<div class="card-body">' +
        '<div class="stat-grid">' +
        '<div class="stat-box"><div class="stat-label">Lotes creados</div><div class="stat-value mono">' + corrida.lotes_generados.length + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Σ tot_prog (corrida)</div><div class="stat-value mono">' + corrida.suma_tot_prog + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Tickets nuevos en D</div><div class="stat-value mono">' + corrida.total_tickets_d + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Omitidos por duplicado</div><div class="stat-value mono">' + corrida.omitidos_existentes.length + '</div></div>' +
        '</div>' +
        '<div class="grid-2">' +
        '<div><strong>Exclusiones / conflictos por superposición de isla o técnico</strong>' + exclHtml + '</div>' +
        '<div><strong>Recursos sin emparejar</strong>' + unpHtml + '</div>' +
        '</div>' +
        '</div></div>';
    }

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Parámetros de corrida Batch</h3><span class="subtle">Valida capacidad, islas y técnicos por etapa</span></div>' +
      '<div class="card-body">' +
      '<div class="form-grid">' +
      '<div class="field"><label>Fecha proceso</label><input id="batch-fec-proc" class="mono" type="text" maxlength="10" value="' + esc(formatDateDisplay(bf.fecha_proceso)) + '"></div>' +
      '<div class="field"><label>Fecha inicio</label><input id="batch-fec-ini" class="mono" type="text" maxlength="10" value="' + esc(formatDateDisplay(bf.fecha_inicio)) + '"></div>' +
      '<div class="field"><label>Fecha fin</label><input id="batch-fec-fin" class="mono" type="text" maxlength="10" value="' + esc(formatDateDisplay(bf.fecha_fin)) + '"></div>' +
      '<div class="field"><label>Servicio activo (opcional)</label><select id="batch-serv">' +
      '<option value="">Todos</option>' +
      state.CATALOGO_SERVICIOS.filter(function (s) { return s.estado === "A"; }).map(function (s) {
        return '<option value="' + esc(s.cod_serv) + '"' + (bf.cod_serv === s.cod_serv ? " selected" : "") + '>' + esc(s.cod_serv + " · " + s.desc_serv) + '</option>';
      }).join("") +
      '</select></div>' +
      '<div class="field"><label>Cola (opcional)</label><select id="batch-cola">' +
      '<option value="">Todas</option>' +
      '<option value="N"' + (bf.tip_cola === "N" ? " selected" : "") + '>N · Normal</option>' +
      '<option value="P"' + (bf.tip_cola === "P" ? " selected" : "") + '>P · Preferencial</option>' +
      '<option value="E"' + (bf.tip_cola === "E" ? " selected" : "") + '>E · Emergencia</option>' +
      '</select></div>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" id="btn-run-batch" class="btn btn-primary">Ejecutar generación Batch</button>' +
      '<button type="button" id="btn-batch-rango-pdf" class="btn btn-sm">Rango 05/10/2026–27/10/2026</button>' +
      '</div>' +
      '</div></div>' +
      corridaHtml +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Lotes y capacidad programada</h3><span class="subtle">Haz clic en un lote para filtrar sus tickets</span></div>' +
      '<div class="card-body"><div class="table-wrap"><table class="compact-table"><thead><tr>' +
      '<th>cod_lote</th><th>cod_serv</th><th>fecha</th><th>horario</th><th class="num">tot_prog</th><th class="num">tot_res</th><th class="num">tot_vend</th><th class="num">tot_disp</th><th class="num">tot_canc</th><th class="num">tot_ejec</th><th>estado</th><th>Origen / Nota</th>' +
      '</tr></thead><tbody>' + loteRows + '</tbody></table></div></div></div>' +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Tickets generados y recursos asignados</h3>' +
      '<div class="btn-row">' +
      '<span class="counter-chip">' + (ui.batchLoteSeleccionado ? ('Filtro lote: <strong class="mono">' + esc(ui.batchLoteSeleccionado) + '</strong> (' + ticketsFiltrados.length + ')') : ('Total tickets: <strong class="mono">' + ticketsFiltrados.length + '</strong>')) + '</span>' +
      (ui.batchLoteSeleccionado ? '<button type="button" id="btn-clear-lote-filter" class="btn btn-sm">Ver todos</button>' : '') +
      '</div></div>' +
      '<div class="card-body"><div class="table-wrap"><table class="compact-table"><thead><tr>' +
      '<th>cod_lote</th><th>cod_ticket</th><th>isla / ruta etapas</th><th>cod_tecnico</th><th>fecha</th><th>horario</th><th>tip_cola</th><th>estado_ticket</th><th>maquinaria / herramienta</th>' +
      '</tr></thead><tbody>' + ticketRows + '</tbody></table></div></div></div>';

    document.getElementById("btn-run-batch").onclick = function () {
      ui.batchForm.fecha_proceso = normalizeDateInput(document.getElementById("batch-fec-proc").value);
      ui.batchForm.fecha_inicio = normalizeDateInput(document.getElementById("batch-fec-ini").value);
      ui.batchForm.fecha_fin = normalizeDateInput(document.getElementById("batch-fec-fin").value);
      ui.batchForm.cod_serv = document.getElementById("batch-serv").value;
      ui.batchForm.tip_cola = document.getElementById("batch-cola").value;
      var res = runBatch(ui.batchForm);
      if (!res.ok) showToast(res.error, "danger");
      else {
        var c = res.corrida;
        showToast("Batch ejecutado: " + c.lotes_generados.length + " lote(s) nuevo(s), " + c.total_tickets_d + " ticket(s) en D, " + c.excluidos.length + " exclusión/conflicto(s).", "ok");
      }
      renderAll();
    };

    document.getElementById("btn-batch-rango-pdf").onclick = function () {
      ui.batchForm.fecha_inicio = "20261005";
      ui.batchForm.fecha_fin = "20261027";
      renderBatch();
    };

    var loteClick = body.querySelectorAll("tr[data-lote]");
    for (var i = 0; i < loteClick.length; i++) {
      loteClick[i].onclick = function () {
        var code = this.getAttribute("data-lote");
        ui.batchLoteSeleccionado = ui.batchLoteSeleccionado === code ? "" : code;
        renderBatch();
      };
    }

    var clearBtn = document.getElementById("btn-clear-lote-filter");
    if (clearBtn) {
      clearBtn.onclick = function () {
        ui.batchLoteSeleccionado = "";
        renderBatch();
      };
    }
  }

  // --- 3. Venta y reserva online ---
  function invalidateQuoteStrict() {
    var v = ui.venta;
    if (!v.cotizacion) return;
    v.cotizacionFirma = "";
    v.cotizacionInvalida = true;

    var warnEl = document.getElementById("venta-cot-invalid-banner");
    if (warnEl) {
      warnEl.style.display = "block";
    }
    var reserveBtns = document.querySelectorAll(".btn-reservar-lote");
    for (var i = 0; i < reserveBtns.length; i++) {
      reserveBtns[i].disabled = true;
    }
  }

  function renderVenta() {
    var body = document.getElementById("venta-body");
    if (!body) return;
    var v = ui.venta;
    var libre = getNextFreeCorrelative(state, v.canalActivo);

    if (v.cotizacion) {
      v.cotizacionInvalida = buildQuoteSignature(v) !== v.cotizacionFirma;
    }

    var clienteInfoVenta = getClientRegisteredAssets(state, v.tipo_doc, v.cod_cliente);
    var tieneSelectorEquipos = clienteInfoVenta.esFiel && clienteInfoVenta.activos.length > 0;
    if (tieneSelectorEquipos) {
      var activoElegidoVenta = clienteInfoVenta.activos.find(function (a) { return a.nro_serie === v.nro_serie; });
      if (!activoElegidoVenta) {
        activoElegidoVenta = clienteInfoVenta.activos[0];
        v.nro_serie = activoElegidoVenta.nro_serie;
      }
      if (activoElegidoVenta.cod_familia) {
        v.cod_familia = activoElegidoVenta.cod_familia;
      }
    }

    var lastMovMapVenta = getLastTicketMovementMap(state);
    var ticketsGestion = state.MAESTRA_TICKETS.filter(function (t) {
      return t.estado_ticket === "R" || t.estado_ticket === "V";
    }).map(function (t) {
      return {
        ticket: t,
        comm: getTicketCommercialInfo(state, t.cod_lote, t.cod_ticket, lastMovMapVenta)
      };
    });

    var cotHtml = "";
    if (v.cotizacion) {
      var q = v.cotizacion;
      var recHtml = q.recomendaciones.length
        ? q.recomendaciones.map(function (r) {
          return '<div class="callout callout-warn"><strong>Recomendación preventiva:</strong> ' + esc(r.mensaje) + '</div>';
        }).join("")
        : "";

      var equipoDetalleHtml = esc(q.nro_serie) +
        (q.activo_seleccionado && q.activo_seleccionado.modelo
          ? ' <span class="subtle">(' + esc(q.activo_seleccionado.modelo + " · " + q.cod_familia) + ')</span>'
          : ' <span class="subtle">(' + esc(q.cod_familia) + ')</span>');

      var lotesDispHtml = q.lotes_disponibles.length === 0
        ? '<div class="empty-state">No hay lotes con tickets disponibles (D) para el servicio ' + esc(q.servicio.cod_serv) + '.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_lote</th><th>fecha</th><th>horario</th><th class="num">tot_disp</th><th>Coincidencia</th><th>Acción</th></tr></thead><tbody>' +
          q.lotes_disponibles.map(function (item) {
            var l = item.lote;
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(l.cod_lote) + '</td>' +
              '<td class="mono">' + esc(formatDateDisplay(l.fecha)) + '</td>' +
              '<td class="mono">' + formatHourRangeDisplay(l.hora_inicio, l.hora_fin) + '</td>' +
              '<td class="num strong">' + l.tot_disp + '</td>' +
              '<td>' + (item.coincide_fecha ? '<span class="badge badge-ok">Fecha deseada</span>' : '<span class="badge badge-info">Alternativa disponible</span>') + '</td>' +
              '<td><button type="button" class="btn btn-primary btn-sm btn-reservar-lote" data-lote="' + esc(l.cod_lote) + '"' + (v.cotizacionInvalida ? ' disabled' : '') + '>Reservar primer D</button></td>' +
              '</tr>'
            );
          }).join("") + '</tbody></table></div>';

      cotHtml =
        '<div class="card" id="venta-cotizacion-box">' +
        '<div class="card-header">' +
        '<h3 class="card-title">Resultado de cotización (solo lectura)</h3>' +
        '<span class="badge ' + (q.categoria === "F" ? "badge-info" : "badge-neutral") + '">' + (q.categoria === "F" ? "Cliente Fiel (F)" : "Cliente Nuevo (N)") + '</span>' +
        '</div>' +
        '<div class="card-body">' +
        '<div id="venta-cot-invalid-banner" class="callout callout-danger" style="display:' + (v.cotizacionInvalida ? "block" : "none") + '">' +
        '<strong>Cotización desactualizada:</strong> cambiaste el cliente, equipo, servicio o fecha. Vuelve a hacer clic en <strong>Cotizar (solo lectura)</strong> para habilitar la reserva.' +
        '</div>' +
        recHtml +
        '<div class="kv-grid" style="margin-bottom:10px">' +
        '<div class="kv-item"><span class="kv-label">Equipo seleccionado</span><span class="kv-val mono strong">' + equipoDetalleHtml + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Servicio</span><span class="kv-val"><span class="mono">' + esc(q.servicio.cod_serv) + '</span> · ' + esc(q.servicio.desc_serv) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Tarifa</span><span class="kv-val mono strong">' + esc(formatMoney(q.servicio.tarifa)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Duración</span><span class="kv-val mono strong">' + q.servicio.duracion_min + ' min</span></div>' +
        '</div>' +
        '<div style="margin-bottom:6px"><strong>Horarios disponibles</strong> <span class="subtle">(fecha deseada: <span class="mono">' + esc(formatDateDisplay(q.fecha_deseada)) + '</span>)</span></div>' +
        lotesDispHtml +
        '</div></div>';
    }

    var compHtml = "";
    if (state.ultimoComprobanteVenta) {
      var cp = state.ultimoComprobanteVenta;
      compHtml =
        '<div class="receipt-box">' +
        '<h4>Comprobante de pago confirmado</h4>' +
        '<div class="kv-grid">' +
        '<div class="kv-item"><span class="kv-label">cod_venta</span><span class="kv-val mono strong">' + esc(cp.cod_venta) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">corr</span><span class="kv-val mono">' + esc(cp.cod_canal + "-" + cp.corr) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">cod_ticket</span><span class="kv-val mono">' + esc(cp.cod_ticket) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">cod_cta_mto</span><span class="kv-val mono">' + esc(cp.cod_cta_mto) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">cod_serv / mto_operac</span><span class="kv-val mono strong">' + esc(cp.cod_serv) + ' · ' + esc(formatMoney(cp.mto_operac)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Fecha y hora</span><span class="kv-val mono">' + esc(formatDateDisplay(cp.fec_mov) + " " + formatTimeDisplay(cp.hor_mov)) + '</span></div>' +
        '</div></div>';
    }

    // Visor de Tablas en Vivo
    var liveContent = "";
    var hl = state.ultimoCambioLive;
    if (v.liveTab === "lotes") {
      liveContent =
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_lote</th><th>cod_serv</th><th>fecha</th><th>horario</th><th class="num">tot_prog</th><th class="num">tot_disp</th><th class="num">tot_res</th><th class="num">tot_vend</th><th class="num">tot_canc</th><th class="num">tot_ejec</th><th>estado_lote</th>' +
        '</tr></thead><tbody>' +
        state.MAESTRA_LOTE_TICKETS.map(function (l) {
          var isHl = hl && hl.cod_lote === l.cod_lote;
          return (
            '<tr class="' + (isHl ? 'row-highlight' : '') + '">' +
            '<td class="mono strong">' + esc(l.cod_lote) + '</td>' +
            '<td class="mono">' + esc(l.cod_serv) + '</td>' +
            '<td class="mono">' + esc(l.fecha) + '</td>' +
            '<td class="mono">' + formatHourRange(l.hora_inicio, l.hora_fin) + '</td>' +
            '<td class="num strong">' + l.tot_prog + '</td>' +
            '<td class="num">' + l.tot_disp + '</td>' +
            '<td class="num">' + l.tot_res + '</td>' +
            '<td class="num">' + l.tot_vend + '</td>' +
            '<td class="num">' + l.tot_canc + '</td>' +
            '<td class="num">' + l.tot_ejec + '</td>' +
            '<td><span class="badge ' + (l.estado_lote === "A" ? "badge-ok" : "badge-warn") + '">' + esc(l.estado_lote) + '</span></td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div>';
    } else if (v.liveTab === "tickets") {
      liveContent =
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_lote</th><th>cod_ticket</th><th>cod_isla</th><th>cod_tecnico</th><th>fecha</th><th>horario</th><th>tip_cola</th><th>estado_ticket</th>' +
        '</tr></thead><tbody>' +
        state.MAESTRA_TICKETS.map(function (t) {
          var isHl = hl && hl.cod_ticket === t.cod_ticket;
          var stCls = t.estado_ticket === "D" ? "badge-ok" : t.estado_ticket === "R" ? "badge-warn" : t.estado_ticket === "E" ? "badge-neutral" : "badge-info";
          return (
            '<tr class="' + (isHl ? 'row-highlight' : '') + '">' +
            '<td class="mono">' + esc(t.cod_lote) + '</td>' +
            '<td class="mono strong">' + esc(t.cod_ticket) + '</td>' +
            '<td class="mono">' + esc(t.cod_isla) + '</td>' +
            '<td class="mono">' + esc(t.cod_tecnico) + '</td>' +
            '<td class="mono">' + esc(t.fecha) + '</td>' +
            '<td class="mono">' + formatHourRange(t.hora_inicio, t.hora_fin) + '</td>' +
            '<td><span class="badge ' + (t.tip_cola === "E" ? "badge-danger" : t.tip_cola === "P" ? "badge-info" : "badge-neutral") + '">' + esc(t.tip_cola) + '</span></td>' +
            '<td><span class="badge ' + stCls + '">' + esc(t.estado_ticket) + '</span></td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div>';
    } else if (v.liveTab === "cuentas") {
      liveContent =
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_cta_mto</th><th>cod_ticket</th><th>nro_serie</th><th>estado_mto</th><th class="num">prog / real / pend</th><th class="num">mto_repuestos</th><th>ptr_ult_accion</th><th>ptr_ult_monitoreo</th>' +
        '</tr></thead><tbody>' +
        state.CUENTA_MANTENIMIENTO.map(function (c) {
          var stCls = c.estado_mto === "C" ? "badge-ok" : c.estado_mto === "X" ? "badge-danger" : "badge-warn";
          return (
            '<tr>' +
            '<td class="mono strong">' + esc(c.cod_cta_mto) + '</td>' +
            '<td class="mono">' + esc(c.cod_ticket) + '</td>' +
            '<td class="mono">' + esc(c.nro_serie) + '</td>' +
            '<td><span class="badge ' + stCls + '">' + esc(c.estado_mto) + '</span></td>' +
            '<td class="num">' + c.tot_act_prog + ' / ' + c.tot_act_realiz + ' / ' + c.tot_act_pend + '</td>' +
            '<td class="num">' + esc(formatMoney(c.mto_repuestos)) + '</td>' +
            '<td class="mono">' + esc(c.ptr_ult_accion) + '</td>' +
            '<td class="mono">' + esc(c.ptr_ult_monitoreo) + '</td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div>';
    } else {
      var bitFiltrada = state.BITACORA_MOV_CANAL.filter(function (m) {
        return v.liveCanalFilter === "TODOS" || m.cod_canal === v.liveCanalFilter;
      });
      liveContent =
        '<div class="btn-row" style="margin-bottom:8px">' +
        '<span class="subtle">Filtrar canal:</span>' +
        ["TODOS", "CAN1A", "CAN1B", "CAN1C"].map(function (c) {
          return '<button type="button" class="btn btn-sm ' + (v.liveCanalFilter === c ? "btn-primary" : "") + ' btn-live-canal" data-canal="' + c + '">' + c + '</button>';
        }).join("") +
        '</div>' +
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>cod_canal</th><th>corr</th><th>estado_trx</th><th>cod_venta</th><th>cod_cliente</th><th>cod_ticket</th><th>nro_serie</th><th class="num">mto_operac</th><th>fec_mov / hor_mov</th>' +
        '</tr></thead><tbody>' +
        bitFiltrada.map(function (m) {
          var isHl = hl && hl.cod_canal === m.cod_canal && hl.corr === m.corr;
          var estadoBadge = m.estado_trx === "L"
            ? '<span class="badge badge-neutral">L · Libre</span>'
            : '<span class="badge ' + (m.estado_trx === "V" ? "badge-ok" : m.estado_trx === "R" ? "badge-warn" : "badge-danger") + '">' + esc(m.estado_trx) + ' · Ocupado</span>';
          return (
            '<tr class="' + (isHl ? 'row-highlight' : '') + '">' +
            '<td class="mono">' + esc(m.cod_canal) + '</td>' +
            '<td class="mono strong">' + esc(m.corr) + '</td>' +
            '<td>' + estadoBadge + '</td>' +
            '<td class="mono">' + (m.cod_venta || "—") + '</td>' +
            '<td class="mono">' + (m.cod_cliente ? esc(m.tipo_doc + "-" + m.cod_cliente) : "—") + '</td>' +
            '<td class="mono">' + (m.cod_ticket || "—") + '</td>' +
            '<td class="mono">' + (m.nro_serie || "—") + '</td>' +
            '<td class="num">' + (m.mto_operac !== null ? esc(formatMoney(m.mto_operac)) : "—") + '</td>' +
            '<td class="mono">' + (m.fec_mov ? esc(m.fec_mov + " " + m.hor_mov) : "—") + '</td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div>';
    }

      var ventaFamilias = getCatalogFamilyOptions(state, state.CATALOGO_SERVICIOS);
      if (!v.cod_familia && ventaFamilias.length > 0) {
        v.cod_familia = ventaFamilias[0].cod_familia;
      }
      var ventaServiciosFiltrados = state.CATALOGO_SERVICIOS.filter(function (s) {
        return s.estado === "A" && (!v.cod_familia || s.cod_familia === v.cod_familia);
      });
      if (!ventaServiciosFiltrados.some(function (s) { return s.cod_serv === v.cod_serv; })) {
        v.cod_serv = ventaServiciosFiltrados.length > 0 ? ventaServiciosFiltrados[0].cod_serv : "";
      }

      var visorPanelHtml =
        '<div class="card" id="venta-live-visor">' +
        '<div class="card-header"><h3 class="card-title">Visor de Tablas en Vivo</h3>' +
        '<div class="btn-row">' +
        (hl ? '<span class="badge badge-info">Último cambio: ' + esc(hl.evento) + '</span>' : '') +
        '<button type="button" id="btn-toggle-live-viewer" class="btn btn-sm">' + (v.liveViewerOpen ? "Ocultar visor" : "Mostrar visor") + '</button>' +
        '</div></div>' +
        (v.liveViewerOpen
          ? '<div class="card-body">' +
            '<div class="tabs-bar">' +
            '<button type="button" class="tab-btn ' + (v.liveTab === "lotes" ? "active" : "") + '" data-livetab="lotes">Lotes</button>' +
            '<button type="button" class="tab-btn ' + (v.liveTab === "tickets" ? "active" : "") + '" data-livetab="tickets">Tickets</button>' +
            '<button type="button" class="tab-btn ' + (v.liveTab === "movimientos" ? "active" : "") + '" data-livetab="movimientos">BITACORA_MOV_CANAL</button>' +
            '<button type="button" class="tab-btn ' + (v.liveTab === "cuentas" ? "active" : "") + '" data-livetab="cuentas">CUENTA_MANTENIMIENTO</button>' +
            '</div>' +
            liveContent +
            '</div>'
          : '') +
        '</div>';

      body.innerHTML =
      '<div class="split-layout' + (v.liveViewerOpen ? '' : ' live-collapsed') + '">' +
      '<div>' +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Canal y cotización</h3>' +
      '<div class="btn-row">' +
      '<div class="counter-chip">Siguiente correlativo libre: <strong class="mono">' + (libre ? esc(libre.cod_canal + "-" + libre.corr) : "Agotado") + '</strong></div>' +
      '</div></div>' +
      '<div class="card-body">' +
      '<div class="btn-row" style="margin-bottom:10px">' +
      '<span class="subtle">Atajos:</span>' +
      '<button type="button" id="btn-preset-fiel" class="btn btn-sm">Cliente fiel 45892134</button>' +
      '<button type="button" id="btn-preset-nuevo" class="btn btn-sm">Cliente nuevo 10984312</button>' +
      '<button type="button" id="btn-preset-diag" class="btn btn-sm">Diagnóstico (SRV003)</button>' +
      '</div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Canal activo</label><select id="venta-canal">' +
      global.DEMO_META.canales.map(function (c) {
        return '<option value="' + c.cod_canal + '"' + (v.canalActivo === c.cod_canal ? " selected" : "") + '>' + c.cod_canal + ' · ' + c.nombre + '</option>';
      }).join("") +
      '</select></div>' +
      '<div class="field"><label>tipo_doc</label><select id="venta-tipodoc"><option value="01"' + (v.tipo_doc === "01" ? " selected" : "") + '>01 · DNI (8 dígitos)</option><option value="06"' + (v.tipo_doc === "06" ? " selected" : "") + '>06 · RUC (11 dígitos)</option></select></div>' +
      '<div class="field"><label>cod_cliente</label><input id="venta-cliente" class="mono" type="text" value="' + esc(v.cod_cliente) + '"></div>' +
      '<div class="field"><label>Fecha deseada</label><input id="venta-fecha" class="mono" type="text" maxlength="10" value="' + esc(formatDateDisplay(v.fecha_deseada)) + '"></div>' +
      '<div class="field"><label>Servicio</label><select id="venta-serv">' +
      (ventaServiciosFiltrados.length > 0
        ? ventaServiciosFiltrados.map(function (s) {
          return '<option value="' + esc(s.cod_serv) + '"' + (v.cod_serv === s.cod_serv ? " selected" : "") + '>' + esc(s.cod_serv + " · " + s.desc_serv) + '</option>';
        }).join("")
        : '<option value="">Sin servicios activos para esta familia</option>') +
      '</select></div>' +
      '<div class="field"><label>' + (tieneSelectorEquipos ? 'Equipos registrados del cliente (nro_serie)' : 'nro_serie (equipo)') + '</label>' +
      (tieneSelectorEquipos
        ? '<select id="venta-serie" class="mono">' +
          clienteInfoVenta.activos.map(function (a) {
            return '<option value="' + esc(a.nro_serie) + '"' + (v.nro_serie === a.nro_serie ? " selected" : "") + '>' + esc(a.nro_serie + (a.modelo ? " · " + a.modelo : "") + " (" + a.cod_familia + ")") + '</option>';
          }).join("") +
          '</select>'
        : '<input id="venta-serie" class="mono" type="text" placeholder="Ej. CEL900" value="' + esc(v.nro_serie) + '">') +
      '</div>' +
      '<div class="field"><label>cod_familia</label><select id="venta-familia">' +
      ventaFamilias.map(function (opt) {
        return '<option value="' + esc(opt.cod_familia) + '"' + (v.cod_familia === opt.cod_familia ? " selected" : "") + '>' + esc(opt.label) + '</option>';
      }).join("") +
      '</select></div>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" id="btn-cotizar" class="btn btn-primary">Cotizar (solo lectura)</button>' +
      '</div>' +
      '</div></div>' +
      cotHtml +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Tickets reservados o vendidos (Confirmar pago / Anular)</h3></div>' +
      '<div class="card-body">' +
      (ticketsGestion.length === 0
        ? '<div class="empty-state">No hay tickets en estado R o V actualmente.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_ticket</th><th>lote</th><th>estado</th><th>cliente</th><th>serie</th><th>repuestos</th><th>Acciones</th></tr></thead><tbody>' +
          ticketsGestion.map(function (item) {
            var t = item.ticket;
            var comm = item.comm;
            var mtoRep = comm.cuenta ? comm.cuenta.mto_repuestos : 0;
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(t.cod_ticket) + '</td>' +
              '<td class="mono">' + esc(t.cod_lote) + '</td>' +
              '<td><span class="badge ' + (t.estado_ticket === "R" ? "badge-warn" : "badge-info") + '">' + esc(t.estado_ticket) + '</span></td>' +
              '<td class="mono">' + (comm.cod_cliente ? esc(comm.tipo_doc + "-" + comm.cod_cliente) : "—") + '</td>' +
              '<td class="mono">' + esc(comm.nro_serie || "—") + '</td>' +
              '<td class="num">' + esc(formatMoney(mtoRep)) + '</td>' +
              '<td><div class="btn-row">' +
              (t.estado_ticket === "R" ? '<button type="button" class="btn btn-primary btn-sm btn-confirm-pago" data-ticket="' + esc(t.cod_ticket) + '">Confirmar pago</button>' : '') +
              '<button type="button" class="btn btn-sm btn-anular-ticket" data-ticket="' + esc(t.cod_ticket) + '">Anular</button>' +
              '</div></td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>') +
      compHtml +
      '</div></div>' +
      '</div>' +
      '<div>' +
      visorPanelHtml +
      '</div>' +
      '</div>';

    document.getElementById("btn-toggle-live-viewer").onclick = function () {
      ui.venta.liveViewerOpen = !ui.venta.liveViewerOpen;
      renderVenta();
    };
    document.getElementById("venta-canal").onchange = function (e) { ui.venta.canalActivo = e.target.value; renderAll(); };

    var renderedClientKey = v.tipo_doc + "|" + v.cod_cliente;
    var renderedWasSelector = tieneSelectorEquipos;

    function onQuoteFieldChange() {
      ui.venta.tipo_doc = document.getElementById("venta-tipodoc").value;
      ui.venta.cod_cliente = document.getElementById("venta-cliente").value.trim();
      ui.venta.fecha_deseada = normalizeDateInput(document.getElementById("venta-fecha").value);
      ui.venta.cod_serv = document.getElementById("venta-serv").value;
      ui.venta.nro_serie = document.getElementById("venta-serie").value.trim().toUpperCase();
      ui.venta.cod_familia = document.getElementById("venta-familia").value;
      invalidateQuoteStrict();
    }

    function onClientIdentityChange(restoreClientFocus, cursorPos) {
      ui.venta.tipo_doc = document.getElementById("venta-tipodoc").value;
      ui.venta.cod_cliente = document.getElementById("venta-cliente").value.trim();
      ui.venta.fecha_deseada = normalizeDateInput(document.getElementById("venta-fecha").value);
      ui.venta.cod_serv = document.getElementById("venta-serv").value;
      ui.venta.cod_familia = document.getElementById("venta-familia").value;
      invalidateQuoteStrict();

      var nextClientKey = ui.venta.tipo_doc + "|" + ui.venta.cod_cliente;
      var nextInfo = getClientRegisteredAssets(state, ui.venta.tipo_doc, ui.venta.cod_cliente);
      var nextIsSelector = nextInfo.esFiel && nextInfo.activos.length > 0;
      if (nextIsSelector !== renderedWasSelector || (nextIsSelector && nextClientKey !== renderedClientKey)) {
        if (nextIsSelector) {
          var matchAct = nextInfo.activos.find(function (a) { return a.nro_serie === ui.venta.nro_serie; }) || nextInfo.activos[0];
          ui.venta.nro_serie = matchAct.nro_serie;
          if (matchAct.cod_familia) ui.venta.cod_familia = matchAct.cod_familia;
        } else if (renderedWasSelector) {
          ui.venta.nro_serie = "";
        }
        renderVenta();
        invalidateQuoteStrict();
        if (restoreClientFocus) {
          var cliInp = document.getElementById("venta-cliente");
          if (cliInp && typeof cliInp.focus === "function") {
            cliInp.focus();
            if (typeof cursorPos === "number" && typeof cliInp.setSelectionRange === "function") {
              cliInp.setSelectionRange(cursorPos, cursorPos);
            }
          }
        }
      }
    }

    document.getElementById("venta-tipodoc").onchange = function () { onClientIdentityChange(false); };
    document.getElementById("venta-cliente").oninput = function (e) {
      var pos = e && e.target ? e.target.selectionStart : null;
      onClientIdentityChange(true, pos);
    };
    document.getElementById("venta-fecha").oninput = onQuoteFieldChange;
    document.getElementById("venta-serv").onchange = onQuoteFieldChange;
    if (tieneSelectorEquipos) {
      document.getElementById("venta-serie").onchange = function () {
        var serieSel = document.getElementById("venta-serie").value.trim().toUpperCase();
        var actObj = clienteInfoVenta.activos.find(function (a) { return a.nro_serie === serieSel; });
        var familiaCambio = !!(actObj && actObj.cod_familia && actObj.cod_familia !== ui.venta.cod_familia);
        onQuoteFieldChange();
        if (familiaCambio) {
          ui.venta.cod_familia = actObj.cod_familia;
          var srvComp = state.CATALOGO_SERVICIOS.find(function (s) {
            return s.estado === "A" && s.cod_familia === ui.venta.cod_familia;
          });
          ui.venta.cod_serv = srvComp ? srvComp.cod_serv : "";
          renderVenta();
          invalidateQuoteStrict();
        }
      };
    } else {
      document.getElementById("venta-serie").oninput = onQuoteFieldChange;
    }
    document.getElementById("venta-familia").onchange = function (e) {
      ui.venta.tipo_doc = document.getElementById("venta-tipodoc").value;
      ui.venta.cod_cliente = document.getElementById("venta-cliente").value.trim();
      ui.venta.fecha_deseada = normalizeDateInput(document.getElementById("venta-fecha").value);
      ui.venta.nro_serie = document.getElementById("venta-serie").value.trim().toUpperCase();
      ui.venta.cod_familia = e.target.value;
      var compatibleSrv = state.CATALOGO_SERVICIOS.find(function (s) {
        return s.estado === "A" && s.cod_familia === ui.venta.cod_familia;
      });
      ui.venta.cod_serv = compatibleSrv ? compatibleSrv.cod_serv : "";
      invalidateQuoteStrict();
      renderVenta();
    };

    document.getElementById("btn-preset-fiel").onclick = function () {
      ui.venta.tipo_doc = "01";
      ui.venta.cod_cliente = "45892134";
      ui.venta.nro_serie = "CEL001";
      ui.venta.cod_familia = "CEL";
      ui.venta.cod_serv = "SRV002";
      ui.venta.fecha_deseada = "20261005";
      invalidateQuoteStrict();
      renderVenta();
    };
    document.getElementById("btn-preset-nuevo").onclick = function () {
      ui.venta.tipo_doc = "01";
      ui.venta.cod_cliente = "10984312";
      ui.venta.nro_serie = "CEL900";
      ui.venta.cod_familia = "CEL";
      ui.venta.cod_serv = "SRV003";
      ui.venta.fecha_deseada = "20261025";
      invalidateQuoteStrict();
      renderVenta();
    };
    document.getElementById("btn-preset-diag").onclick = function () {
      ui.venta.cod_familia = "CEL";
      ui.venta.cod_serv = "SRV003";
      ui.venta.fecha_deseada = "20261025";
      invalidateQuoteStrict();
      renderVenta();
    };

    document.getElementById("btn-cotizar").onclick = function () {
      ui.venta.tipo_doc = document.getElementById("venta-tipodoc").value;
      ui.venta.cod_cliente = document.getElementById("venta-cliente").value.trim();
      ui.venta.fecha_deseada = normalizeDateInput(document.getElementById("venta-fecha").value);
      ui.venta.cod_serv = document.getElementById("venta-serv").value;
      ui.venta.nro_serie = document.getElementById("venta-serie").value.trim().toUpperCase();
      ui.venta.cod_familia = document.getElementById("venta-familia").value;
      var qRes = getQuote(ui.venta);
      if (!qRes.ok) {
        showToast(qRes.error, "danger");
        ui.venta.cotizacion = null;
        ui.venta.cotizacionFirma = "";
        ui.venta.cotizacionInvalida = false;
      } else {
        ui.venta.cotizacion = qRes.cotizacion;
        ui.venta.cotizacionFirma = qRes.firma;
        ui.venta.cotizacionInvalida = false;
        showToast("Cotización vigente (solo lectura).", "info");
      }
      renderVenta();
    };

    var resBtns = body.querySelectorAll(".btn-reservar-lote");
    for (var i = 0; i < resBtns.length; i++) {
      resBtns[i].onclick = function () {
        if (!ui.venta.cotizacion || ui.venta.cotizacionInvalida || buildQuoteSignature(ui.venta) !== ui.venta.cotizacionFirma) {
          showToast("La cotización fue invalidada por cambios recientes. Vuelve a cotizar antes de reservar.", "warn");
          invalidateQuoteStrict();
          return;
        }
        var codLote = this.getAttribute("data-lote");
        var res = reserveTicket({
          cod_canal: ui.venta.canalActivo,
          cod_lote: codLote,
          tipo_doc: ui.venta.cotizacion.tipo_doc,
          cod_cliente: ui.venta.cotizacion.cod_cliente,
          nro_serie: ui.venta.cotizacion.nro_serie
        });
        if (!res.ok) {
          showToast(res.error, "danger");
        } else {
          showToast("Ticket " + res.cod_ticket + " reservado (D -> R) con movimiento " + res.movimiento.cod_canal + "-" + res.movimiento.corr + ".", "ok");
          var qRefresh = getQuote(ui.venta);
          if (qRefresh.ok) {
            ui.venta.cotizacion = qRefresh.cotizacion;
            ui.venta.cotizacionFirma = qRefresh.firma;
            ui.venta.cotizacionInvalida = false;
          }
        }
        renderAll();
      };
    }

    var payBtns = body.querySelectorAll(".btn-confirm-pago");
    for (var j = 0; j < payBtns.length; j++) {
      payBtns[j].onclick = function () {
        var codT = this.getAttribute("data-ticket");
        var res = confirmPayment({ cod_canal: ui.venta.canalActivo, cod_ticket: codT });
        if (!res.ok) showToast(res.error, "danger");
        else showToast("Pago confirmado para ticket " + codT + " (R -> V). Cuenta " + res.comprobante.cod_cta_mto + " creada.", "ok");
        renderAll();
      };
    }

    var cancelBtns = body.querySelectorAll(".btn-anular-ticket");
    for (var k = 0; k < cancelBtns.length; k++) {
      cancelBtns[k].onclick = function () {
        var codT = this.getAttribute("data-ticket");
        var res = cancelTicket({ cod_canal: ui.venta.canalActivo, cod_ticket: codT });
        if (!res.ok) {
          showToast(res.error, "danger");
        } else {
          showToast("Ticket " + codT + " anulado (" + res.transicion + "). Movimiento " + res.movimiento.cod_canal + "-" + res.movimiento.corr + ".", "warn");
          if (ui.venta.cotizacion && !ui.venta.cotizacionInvalida) {
            var qRefresh = getQuote(ui.venta);
            if (qRefresh.ok) {
              ui.venta.cotizacion = qRefresh.cotizacion;
              ui.venta.cotizacionFirma = qRefresh.firma;
            }
          }
        }
        renderAll();
      };
    }

    var liveTabs = body.querySelectorAll("[data-livetab]");
    for (var l = 0; l < liveTabs.length; l++) {
      liveTabs[l].onclick = function () { ui.venta.liveTab = this.getAttribute("data-livetab"); renderVenta(); };
    }

    var canalFilters = body.querySelectorAll(".btn-live-canal");
    for (var m = 0; m < canalFilters.length; m++) {
      canalFilters[m].onclick = function () { ui.venta.liveCanalFilter = this.getAttribute("data-canal"); renderVenta(); };
    }
  }

  // --- 4. Trazabilidad en taller ---
  function renderTaller() {
    var body = document.getElementById("taller-body");
    if (!body) return;
    var tl = ui.taller;

    var lastMovMapTaller = getLastTicketMovementMap(state);
    var atendibles = state.MAESTRA_TICKETS.filter(function (t) { return t.estado_ticket === "V" || t.estado_ticket === "E"; });
    var ticket = state.MAESTRA_TICKETS.find(function (t) {
      return t.cod_ticket === tl.ticketActivo && (t.estado_ticket === "V" || t.estado_ticket === "E");
    }) || atendibles.find(function (t) { return t.estado_ticket === "V"; }) || atendibles[0] || null;
    if (ticket) tl.ticketActivo = ticket.cod_ticket;

    var detalleHtml = "";
    if (!ticket) {
      detalleHtml = '<div class="empty-state">No hay tickets vendidos (V) o ejecutados (E) para consultar en taller.</div>';
    } else {
      var lote = state.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === ticket.cod_lote; });
      var srv = lote ? getServiceByCode(state, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(state, srv.cod_protocolo) : null;
      var commT = getTicketCommercialInfo(state, ticket.cod_lote, ticket.cod_ticket, lastMovMapTaller);
      var cuenta = commT.cuenta || getCuentaByTicket(state, ticket.cod_lote, ticket.cod_ticket);
      var nroSerieT = commT.nro_serie || (cuenta ? cuenta.nro_serie : "");
      var eventos = cuenta ? state.BITACORA_ACCIONES_MTO.filter(function (m) { return m.cod_cta_mto === cuenta.cod_cta_mto; }) : [];
      var sensores = cuenta ? state.BITACORA_MONITOREO_SENSORES.filter(function (s) { return s.cod_cta_mto === cuenta.cod_cta_mto; }) : [];
      var consumos = cuenta ? state.DETALLE_TICKET_REPUESTOS.filter(function (c) { return c.cod_cta_mto === cuenta.cod_cta_mto; }) : [];
      var status = cuenta ? computeProtocolStatus(state, cuenta, prot) : { pendientes: [], fallidas: [], completadas: [] };
      var cerrado = ticket.estado_ticket === "E" || (cuenta && cuenta.estado_mto === "C");

      var checklistHtml = prot && prot.etapas
        ? '<div class="pill-list" style="margin-top:8px">' + prot.etapas.map(function (et) {
          var isDone = status.completadas.indexOf(et.cod_accion) !== -1;
          var isFail = status.fallidas.indexOf(et.cod_accion) !== -1;
          var cls = isDone ? "badge-ok" : isFail ? "badge-danger" : "badge-neutral";
          var lbl = isDone ? "Realizada" : isFail ? "Fallida" : "Pendiente";
          return '<span class="badge ' + cls + '">' + esc(et.cod_transaccion + " · " + et.cod_accion + ": " + lbl) + '</span>';
        }).join("") + '</div>'
        : '';

      var headerCard =
        '<div class="card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">CUENTA_MANTENIMIENTO — Ticket <span class="mono">' + esc(ticket.cod_ticket) + '</span></h3>' +
        '<div class="btn-row">' +
        '<span class="badge ' + (ticket.estado_ticket === "E" ? "badge-ok" : "badge-info") + '">Ticket: ' + (ticket.estado_ticket === "E" ? "E · Ejecutado" : "V · Vendido") + '</span>' +
        (cuenta ? '<span class="badge ' + (cuenta.estado_mto === "C" ? "badge-ok" : "badge-warn") + '">Cuenta: ' + (cuenta.estado_mto === "C" ? "C · Cerrado" : "P · En Proceso") + '</span>' : '') +
        '</div></div>' +
        '<div class="card-body">' +
        '<div class="kv-grid">' +
        '<div class="kv-item"><span class="kv-label">cod_cta_mto</span><span class="kv-val mono strong">' + (cuenta ? esc(cuenta.cod_cta_mto) : "—") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">cod_lote / tot_ejec</span><span class="kv-val mono">' + esc(ticket.cod_lote) + (lote ? " (tot_ejec: " + lote.tot_ejec + ")" : "") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">nro_serie / cod_serv</span><span class="kv-val mono">' + esc((nroSerieT || "—") + " · " + (srv ? srv.cod_serv : "—")) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">tot_act_prog / realiz / pend / fall</span><span class="kv-val mono strong">' + (cuenta ? (cuenta.tot_act_prog + " / " + cuenta.tot_act_realiz + " / " + cuenta.tot_act_pend + " / " + cuenta.tot_act_fall) : "—") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">duracion_real_seg</span><span class="kv-val mono">' + (cuenta ? cuenta.duracion_real_seg + " s" : "—") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">mto_repuestos</span><span class="kv-val mono strong">' + esc(formatMoney(cuenta ? cuenta.mto_repuestos : 0)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">ptr_ult_accion / monitoreo</span><span class="kv-val mono">' + (cuenta ? esc(cuenta.ptr_ult_accion + " / " + cuenta.ptr_ult_monitoreo) : "—") + '</span></div>' +
        '</div>' +
        checklistHtml +
        (ticket.falla_adicional
          ? '<div class="callout callout-danger" style="margin-top:10px;margin-bottom:0"><strong>Falla adicional registrada:</strong> ' + esc(ticket.falla_adicional.descripcion) + ' · Requiere autorización y ticket separado (POL-003).</div>'
          : '') +
        '</div></div>';

      var stageButtonsHtml = (prot && prot.etapas ? prot.etapas.map(function (et) {
        return '<button type="button" class="btn btn-sm btn-tl-etapa" data-accion="' + esc(et.cod_accion) + '" data-regla="' + esc(et.cod_regla_sensor || "") + '" data-dur="' + (Number(et.dur_etapa_min || 15) * 60) + '" data-desc="' + esc(et.desc_etapa) + '">' + esc(et.cod_accion) + '</button>';
      }).join("") : "");

      var familiaEquipo = getTicketEquipmentFamily(state, ticket, commT);
      var repuestosCompatibles = familiaEquipo
        ? state.CATALOGO_REPUESTOS.filter(function (r) { return r.cod_familia === familiaEquipo; })
        : state.CATALOGO_REPUESTOS;
      var repSeleccionadoValido = repuestosCompatibles.some(function (r) { return r.cod_repuesto === tl.cod_repuesto; });
      if (!repSeleccionadoValido) {
        var repDefault = repuestosCompatibles.find(function (r) { return r.estado === "A" && r.stock_actual > 0; }) || repuestosCompatibles[0] || null;
        tl.cod_repuesto = repDefault ? repDefault.cod_repuesto : "";
      }
      var repSelectOptionsHtml = repuestosCompatibles.length > 0
        ? repuestosCompatibles.map(function (r) {
          return '<option value="' + esc(r.cod_repuesto) + '"' + (tl.cod_repuesto === r.cod_repuesto ? " selected" : "") + '>' + esc(r.cod_repuesto + " · " + r.desc_repuesto + " (stock " + r.stock_actual + ")") + '</option>';
        }).join("")
        : '<option value="">Sin repuestos compatibles para ' + esc(getFamilyLabel(state, familiaEquipo) || "esta familia") + '</option>';
      var sinCompatibles = repuestosCompatibles.length === 0;

      var formsCard =
        '<div class="grid-2">' +
        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">Registrar acción / sensor / reproceso / cierre</h3></div>' +
        '<div class="card-body">' +
        '<div class="btn-row" style="margin-bottom:10px">' +
        '<span class="subtle">Etapas / ejemplos PDF:</span>' +
        stageButtonsHtml +
        '<button type="button" id="btn-ex-acc01" class="btn btn-sm">ACC-01 (62.50 °C)</button>' +
        '<button type="button" id="btn-ex-acc03-fail" class="btn btn-sm">ACC-03 Falla (285.40 kPa)</button>' +
        '<button type="button" id="btn-ex-acc03r" class="btn btn-sm">ACC-03R Reproceso (215.00 kPa)</button>' +
        '</div>' +
        '<div class="form-grid">' +
        '<div class="field"><label>cod_accion</label><input id="tl-accion" class="mono" type="text" value="' + esc(tl.cod_accion) + '"></div>' +
        '<div class="field"><label>cod_isla</label><input id="tl-isla" class="mono" type="text" value="' + esc(tl.cod_isla) + '"></div>' +
        '<div class="field"><label>cod_tecnico</label><input id="tl-tecnico" class="mono" type="text" value="' + esc(tl.cod_tecnico) + '"></div>' +
        '<div class="field"><label>duracion_seg</label><input id="tl-duracion" class="mono" type="number" value="' + tl.duracion_seg + '"></div>' +
        '<div class="field"><label>cod_regla (sensor)</label><select id="tl-regla">' +
        '<option value="">Sin lectura de sensor</option>' +
        state.CATALOGO_REGLAS.filter(function (r) { return r.cod_regla === "RGL-TEMP" || r.cod_regla === "RGL-PRES"; }).map(function (r) {
          return '<option value="' + esc(r.cod_regla) + '"' + (tl.cod_regla === r.cod_regla ? " selected" : "") + '>' + esc(r.cod_regla + " (" + r.operador_comp + " " + r.valor_umbral + " " + r.unidad + ")") + '</option>';
        }).join("") +
        '</select></div>' +
        '<div class="field"><label>lectura_sensor</label><input id="tl-lectura" class="mono" type="number" step="0.01" value="' + esc(tl.lectura_sensor) + '"></div>' +
        '</div>' +
        '<div class="field" style="margin-top:8px"><label>Observación</label><input id="tl-obs" type="text" value="' + esc(tl.observacion) + '"></div>' +
        '<div class="btn-row" style="margin-top:10px">' +
        '<button type="button" id="btn-reg-accion" class="btn btn-primary"' + (cerrado ? " disabled" : "") + '>Registrar acción</button>' +
        '<button type="button" id="btn-reg-reproceso" class="btn"' + (cerrado ? " disabled" : "") + '>Registrar como reproceso</button>' +
        '<button type="button" id="btn-cerrar-taller" class="btn btn-sm"' + (cerrado ? " disabled" : "") + '>Cerrar atención (V -> E)</button>' +
        '</div>' +
        '</div></div>' +

        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">DETALLE_TICKET_REPUESTOS y falla adicional</h3></div>' +
        '<div class="card-body">' +
        '<div class="form-grid">' +
        '<div class="field"><label>Repuesto compatible' + (familiaEquipo ? ' (' + esc(getFamilyLabel(state, familiaEquipo)) + ')' : '') + '</label><select id="tl-repuesto"' + (sinCompatibles ? " disabled" : "") + '>' +
        repSelectOptionsHtml +
        '</select></div>' +
        '<div class="field"><label>Cantidad</label><input id="tl-rep-cant" class="mono" type="number" min="1" value="' + tl.cant_repuesto + '"></div>' +
        '</div>' +
        '<div class="btn-row" style="margin-top:10px"><button type="button" id="btn-consumir-rep" class="btn btn-primary btn-sm"' + ((cerrado || sinCompatibles) ? " disabled" : "") + '>Registrar consumo</button></div>' +
        '<hr class="divider">' +
        '<div class="field"><label>Registrar falla adicional (POL-003)</label><input id="tl-falla-adic" type="text" placeholder="Ej. Daño en flex de carga, requiere ticket separado" value="' + esc(tl.desc_falla_adicional) + '"></div>' +
        '<div class="btn-row" style="margin-top:8px"><button type="button" id="btn-reg-falla-adic" class="btn btn-sm">Reportar falla adicional</button></div>' +
        '</div></div>' +
        '</div>';

      var historialCard =
        '<div class="grid-2">' +
        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">BITACORA_ACCIONES_MTO (cadena PRR)</h3><span class="counter-chip mono">' + eventos.length + ' evento(s)</span></div>' +
        '<div class="card-body">' +
        (eventos.length === 0
          ? '<div class="empty-state">Sin acciones registradas aún para esta cuenta.</div>'
          : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>prr</th><th>cod_transaccion</th><th>cod_accion</th><th>fec_hora_fin</th><th class="num">duracion_seg</th><th>estado_accion</th><th>ant_accion_cta</th></tr></thead><tbody>' +
            eventos.map(function (ev) {
              return (
                '<tr>' +
                '<td class="mono strong">' + esc(ev.prr) + '</td>' +
                '<td class="mono">' + esc(ev.cod_transaccion) + '</td>' +
                '<td class="mono strong">' + esc(ev.cod_accion) + (ev.es_reproceso ? ' <span class="badge badge-info">Reproceso</span>' : '') + '<div class="subtle">' + esc(ev.observacion) + '</div></td>' +
                '<td class="mono">' + esc(ev.fec_hora_fin) + '</td>' +
                '<td class="num">' + ev.duracion_seg + '</td>' +
                '<td><span class="badge ' + (ev.estado_accion === "R" ? "badge-ok" : "badge-danger") + '">' + (ev.estado_accion === "R" ? "R · Realizada" : "F · Fallida") + '</span></td>' +
                '<td class="mono">' + esc(ev.ant_accion_cta) + '</td>' +
                '</tr>'
              );
            }).join("") +
            '</tbody></table></div>') +
        '</div></div>' +

        '<div class="card">' +
        '<div class="card-header"><h3 class="card-title">BITACORA_MONITOREO_SENSORES y DETALLE_TICKET_REPUESTOS</h3><span class="counter-chip mono">' + sensores.length + ' lectura(s)</span></div>' +
        '<div class="card-body">' +
        (sensores.length === 0
          ? '<div class="empty-state" style="margin-bottom:10px">Sin lecturas de sensores registradas.</div>'
          : '<div class="table-wrap" style="margin-bottom:12px"><table class="compact-table"><thead><tr><th>prr</th><th>cod_accion</th><th>cod_regla</th><th class="num">lectura</th><th class="num">umbral</th><th>estado_lectura</th><th>ant_monitoreo</th></tr></thead><tbody>' +
            sensores.map(function (s) {
              return (
                '<tr>' +
                '<td class="mono strong">' + esc(s.prr) + '</td>' +
                '<td class="mono">' + esc(s.cod_accion) + '</td>' +
                '<td class="mono">' + esc(s.cod_regla) + '</td>' +
                '<td class="num strong">' + Number(s.lectura_sensor).toFixed(2) + ' ' + esc(s.unidad) + '</td>' +
                '<td class="num">' + Number(s.valor_umbral).toFixed(2) + ' ' + esc(s.unidad) + '</td>' +
                '<td><span class="badge ' + (s.estado_lectura === "N" ? "badge-ok" : "badge-danger") + '">' + (s.estado_lectura === "N" ? "N · Normal" : "A · Alerta") + '</span></td>' +
                '<td class="mono">' + esc(s.ant_monitoreo) + '</td>' +
                '</tr>'
              );
            }).join("") +
            '</tbody></table></div>') +
        '<div style="margin-bottom:6px"><strong>DETALLE_TICKET_REPUESTOS</strong></div>' +
        (consumos.length === 0
          ? '<div class="subtle">Sin consumo de repuestos registrado en esta cuenta.</div>'
          : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_cta_mto</th><th>cod_repuesto</th><th class="num">cantidad</th><th class="num">precio_unit</th><th class="num">subtotal</th></tr></thead><tbody>' +
            consumos.map(function (c) {
              return '<tr><td class="mono">' + esc(c.cod_cta_mto) + '</td><td class="mono strong">' + esc(c.cod_repuesto) + '</td><td class="num">' + c.cantidad + '</td><td class="num">' + esc(formatMoney(c.precio_unit)) + '</td><td class="num strong">' + esc(formatMoney(c.cantidad * c.precio_unit)) + '</td></tr>';
            }).join("") +
            '</tbody></table></div>') +
        '</div></div>' +
        '</div>';

      detalleHtml = headerCard + formsCard + historialCard;
    }

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Seleccionar ticket en taller (V: En proceso / E: Ejecutado)</h3></div>' +
      '<div class="card-body">' +
      '<div class="filter-bar">' +
      '<div class="field"><label>Tickets atendibles</label><select id="tl-select-ticket" class="mono">' +
      atendibles.map(function (t) {
        var commOpt = getTicketCommercialInfo(state, t.cod_lote, t.cod_ticket, lastMovMapTaller);
        return '<option value="' + esc(t.cod_ticket) + '"' + (tl.ticketActivo === t.cod_ticket ? " selected" : "") + '>' + esc(t.cod_ticket + " · " + (commOpt.nro_serie || "Sin serie") + " · " + t.estado_ticket) + '</option>';
      }).join("") +
      '</select></div>' +
      '<div class="field"><label>Buscar por ticket o serie</label><input id="tl-buscar-input" class="mono" type="text" placeholder="Ej. 1000000107 o CEL003" value="' + esc(tl.busqueda) + '"></div>' +
      '<button type="button" id="btn-tl-buscar" class="btn btn-sm">Buscar</button>' +
      '</div></div></div>' +
      detalleHtml;

    var selTicket = document.getElementById("tl-select-ticket");
    if (selTicket) {
      selTicket.onchange = function (e) {
        ui.taller.ticketActivo = e.target.value;
        ui.taller.busqueda = e.target.value;
        renderTaller();
      };
    }
    document.getElementById("btn-tl-buscar").onclick = function () {
      var q = document.getElementById("tl-buscar-input").value.trim();
      ui.taller.busqueda = q;
      var found = findWorkshopTicket(q);
      if (!found) showToast("No se encontró un ticket V o E con código o serie «" + q + "».", "warn");
      else ui.taller.ticketActivo = found.cod_ticket;
      renderTaller();
    };

    if (ticket) {
      var etapaBtns = body.querySelectorAll(".btn-tl-etapa");
      for (var eb = 0; eb < etapaBtns.length; eb++) {
        etapaBtns[eb].onclick = function () {
          var reglaEt = this.getAttribute("data-regla") || "";
          ui.taller.cod_accion = this.getAttribute("data-accion");
          ui.taller.cod_regla = reglaEt;
          ui.taller.lectura_sensor = reglaEt === "RGL-TEMP" ? "62.50" : reglaEt === "RGL-PRES" ? "215.00" : "";
          ui.taller.duracion_seg = Number(this.getAttribute("data-dur") || 900);
          ui.taller.observacion = this.getAttribute("data-desc") || "Etapa ejecutada conforme.";
          renderTaller();
        };
      }
      document.getElementById("btn-ex-acc01").onclick = function () {
        ui.taller.cod_accion = "ACC-01";
        ui.taller.cod_regla = "RGL-TEMP";
        ui.taller.lectura_sensor = "62.50";
        ui.taller.duracion_seg = 1200;
        ui.taller.observacion = "Temperatura normal dentro del umbral de 80.00 °C.";
        renderTaller();
      };
      document.getElementById("btn-ex-acc03-fail").onclick = function () {
        ui.taller.cod_accion = "ACC-03";
        ui.taller.cod_regla = "RGL-PRES";
        ui.taller.lectura_sensor = "285.40";
        ui.taller.duracion_seg = 900;
        ui.taller.observacion = "Sobrepresión detectada por encima de 250.00 kPa.";
        renderTaller();
      };
      document.getElementById("btn-ex-acc03r").onclick = function () {
        ui.taller.cod_accion = "ACC-03R";
        ui.taller.cod_regla = "RGL-PRES";
        ui.taller.lectura_sensor = "215.00";
        ui.taller.duracion_seg = 840;
        ui.taller.observacion = "Reproceso de sellado y prueba de presión conforme.";
        renderTaller();
      };

      function submitAction(esReproceso) {
        ui.taller.cod_accion = document.getElementById("tl-accion").value.trim().toUpperCase();
        ui.taller.cod_isla = document.getElementById("tl-isla").value.trim();
        ui.taller.cod_tecnico = document.getElementById("tl-tecnico").value.trim();
        ui.taller.duracion_seg = Number(document.getElementById("tl-duracion").value);
        ui.taller.cod_regla = document.getElementById("tl-regla").value;
        ui.taller.lectura_sensor = document.getElementById("tl-lectura").value.trim();
        ui.taller.observacion = document.getElementById("tl-obs").value.trim();

        var res = registerWorkshopAction({
          cod_ticket: ticket.cod_ticket,
          cod_accion: ui.taller.cod_accion,
          cod_isla: ui.taller.cod_isla,
          cod_tecnico: ui.taller.cod_tecnico,
          duracion_seg: ui.taller.duracion_seg,
          cod_regla: ui.taller.cod_regla,
          lectura_sensor: ui.taller.lectura_sensor,
          observacion: ui.taller.observacion,
          es_reproceso: esReproceso
        });
        if (!res.ok) showToast(res.error, "danger");
        else if (res.evento.estado_accion === "F") showToast("Alerta de sensor en " + res.evento.cod_accion + ": acción marcada como F (Fallida), requiere reproceso.", "warn");
        else showToast((esReproceso ? "Reproceso " : "Acción ") + res.evento.cod_accion + " registrado (PRR " + res.evento.prr + ").", "ok");
        renderAll();
      }

      document.getElementById("btn-reg-accion").onclick = function () { submitAction(false); };
      document.getElementById("btn-reg-reproceso").onclick = function () { submitAction(true); };

      document.getElementById("btn-consumir-rep").onclick = function () {
        ui.taller.cod_repuesto = document.getElementById("tl-repuesto").value;
        ui.taller.cant_repuesto = Number(document.getElementById("tl-rep-cant").value);
        var res = consumePart({
          cod_ticket: ticket.cod_ticket,
          cod_repuesto: ui.taller.cod_repuesto,
          cantidad: ui.taller.cant_repuesto
        });
        if (!res.ok) showToast(res.error, "danger");
        else showToast("Repuesto " + res.consumo.cod_repuesto + " consumido. Stock restante: " + res.nuevo_stock + ".", "ok");
        renderAll();
      };

      document.getElementById("btn-reg-falla-adic").onclick = function () {
        var desc = document.getElementById("tl-falla-adic").value.trim();
        ui.taller.desc_falla_adicional = desc;
        var res = registerAdditionalFailure({ cod_ticket: ticket.cod_ticket, descripcion: desc });
        if (!res.ok) showToast(res.error, "danger");
        else showToast("Falla adicional registrada. Requiere autorización y ticket separado.", "warn");
        renderAll();
      };

      document.getElementById("btn-cerrar-taller").onclick = function () {
        var res = closeWorkshopTicket(ticket.cod_ticket);
        if (!res.ok) showToast(res.error, "danger");
        else showToast("Atención cerrada (C). Ticket " + ticket.cod_ticket + " pasó a estado E y lote " + res.lote.cod_lote + " incrementó tot_ejec a " + res.lote.tot_ejec + ".", "ok");
        renderAll();
      };
    }
  }

  // --- 5. Consulta crítica (siempre sincronizada con el estado actual) ---
  function renderConsulta() {
    var body = document.getElementById("consulta-body");
    if (!body) return;
    var cs = ui.consulta;

    if (cs.criterioActivo) {
      var liveRes = searchCritical(cs.criterioActivo);
      cs.resultado = liveRes.ok ? liveRes.consulta : null;
    }

    var resHtml = "";
    if (cs.resultado) {
      var r = cs.resultado;
      var sitClass = r.situacion === "OK" ? "callout-ok" : "callout-danger";
      var sitBadge = r.situacion === "OK" ? "badge-ok" : "badge-danger";

      var ap = r.acumulados_proyectados;
      var clienteBlock = r.cliente
        ? '<div class="kv-grid">' +
          '<div class="kv-item"><span class="kv-label">Cliente / Documento</span><span class="kv-val">' + esc(r.cliente.razon_nombre) + ' (<span class="mono">' + esc(r.cliente.tipo_doc + "-" + r.cliente.cod_cliente) + '</span>)</span></div>' +
          '<div class="kv-item"><span class="kv-label">Categoría</span><span class="kv-val mono strong">' + esc(r.cliente.cat_cliente) + '</span></div>' +
          '<div class="kv-item"><span class="kv-label">Monto acumulado proyectado</span><span class="kv-val mono strong">' + esc(formatMoney(ap.monto_proyectado)) + '</span><span class="subtle">Base cierre ' + esc(formatDateDisplay(ap.fec_corte_base)) + ': ' + esc(formatMoney(ap.base_monto)) + '</span></div>' +
          '<div class="kv-item"><span class="kv-label">Servicios proyectados (solic / rlz / pend / anu)</span><span class="kv-val mono strong">' + ap.solic_proyectado + ' / ' + ap.rlz_proyectado + ' / ' + ap.pend_proyectado + ' / ' + ap.anu_proyectado + '</span><span class="subtle">Preconsolidado ' + ap.base_solic + '/' + ap.base_rlz + '/' + ap.base_pend + '/' + ap.base_anu + ' + mov. del día</span></div>' +
          '</div>'
        : '<div class="kv-grid">' +
          '<div class="kv-item"><span class="kv-label">Cliente</span><span class="kv-val">Sin ficha preconsolidada en MAESTRA_CLIENTES</span></div>' +
          '<div class="kv-item"><span class="kv-label">Movimientos del día (monto / solic / pend / anu)</span><span class="kv-val mono">' + esc(formatMoney(ap.monto_proyectado)) + ' · ' + ap.solic_proyectado + ' / ' + ap.pend_proyectado + ' / ' + ap.anu_proyectado + '</span></div>' +
          '</div>';

      var activosBlock = r.activos.length === 0
        ? '<div class="empty-state">Sin activos registrados.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>nro_serie</th><th>familia</th><th class="num">metrica_acum</th><th>Último mto.</th><th>Condición preventiva</th></tr></thead><tbody>' +
          r.activos.map(function (item) {
            var a = item.activo;
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(a.nro_serie) + '</td>' +
              '<td class="mono">' + esc(a.cod_familia) + '</td>' +
              '<td class="num strong">' + a.metrica_acum + ' ' + esc(a.unidad_metrica) + '</td>' +
              '<td class="mono">' + esc(formatDateDisplay(a.fec_ult_mto)) + '</td>' +
              '<td>' + (item.preventivo_vencido ? '<span class="badge badge-danger">Preventivo vencido</span>' : '<span class="badge badge-ok">Vigente</span>') + '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>';

      function renderTicketsTable(lista, emptyMsg) {
        if (lista.length === 0) return '<div class="empty-state">' + esc(emptyMsg) + '</div>';
        return '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_ticket</th><th>lote / serv</th><th>fecha / horario</th><th>hora estimada</th><th>serie</th><th>estado / cuenta</th><th>último mov. canal</th><th>etapa / avance</th><th>último sensor</th></tr></thead><tbody>' +
          lista.map(function (td) {
            var tk = td.ticket;
            var senTxt = td.ultimo_sensor
              ? '<span class="badge ' + (td.ultimo_sensor.estado_lectura === "N" ? "badge-ok" : "badge-danger") + '">' + esc(td.ultimo_sensor.estado_lectura) + ' · ' + Number(td.ultimo_sensor.lectura_sensor).toFixed(2) + ' ' + esc(td.ultimo_sensor.unidad) + '</span>'
              : '<span class="subtle">Sin lecturas</span>';
            var ctaTxt = td.cuenta ? ("Cta " + td.cuenta.cod_cta_mto + " (" + td.cuenta.estado_mto + ")") : "";
            var movTxt = td.ultimo_mov ? (td.ultimo_mov.cod_canal + "-" + td.ultimo_mov.corr + " (" + td.ultimo_mov.estado_trx + ")") : "Histórico semilla";
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(tk.cod_ticket) + '</td>' +
              '<td class="mono">' + esc(tk.cod_lote + " · " + (td.servicio ? td.servicio.cod_serv : "")) + '</td>' +
              '<td class="mono">' + esc(formatDateDisplay(tk.fecha)) + ' ' + formatHourRangeDisplay(tk.hora_inicio, tk.hora_fin) + '</td>' +
              '<td class="mono strong">' + esc(formatTimeDisplay(td.hora_estimada)) + '</td>' +
              '<td class="mono">' + esc(td.nro_serie || "—") + '</td>' +
              '<td><span class="badge ' + (tk.estado_ticket === "R" ? "badge-warn" : tk.estado_ticket === "E" ? "badge-ok" : "badge-info") + '">' + esc(tk.estado_ticket) + '</span><div class="subtle mono">' + esc(ctaTxt) + '</div></td>' +
              '<td class="mono">' + esc(movTxt) + '</td>' +
              '<td>' + esc(td.etapa_actual) + '<div class="subtle">' + esc(td.etapas_texto) + (td.avance_pct !== null ? ' (' + td.avance_pct + '%)' : '') + '</div></td>' +
              '<td>' + senTxt + '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>';
      }

      var ticketsBlock = renderTicketsTable(r.tickets_vigentes, "No hay tickets vigentes (R o V) para esta consulta.");
      var ejecutadosBlock = (r.tickets_ejecutados && r.tickets_ejecutados.length > 0)
        ? '<div class="card"><div class="card-header"><h3 class="card-title">Tickets ejecutados (E)</h3></div><div class="card-body">' +
          renderTicketsTable(r.tickets_ejecutados, "") + '</div></div>'
        : '';

      var movBlock = r.movimientos_online.length === 0
        ? '<div class="subtle">Sin movimientos online del día registrados para este criterio.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>canal-corr</th><th>estado_trx</th><th>cod_ticket</th><th>nro_serie</th><th class="num">mto_operac</th><th>fecha / hora</th></tr></thead><tbody>' +
          r.movimientos_online.map(function (m) {
            return '<tr><td class="mono">' + esc(m.cod_canal + "-" + m.corr) + '</td><td><span class="badge badge-info">' + esc(m.estado_trx) + ' · Ocupado</span></td><td class="mono">' + esc(m.cod_ticket) + '</td><td class="mono">' + esc(m.nro_serie) + '</td><td class="num">' + esc(formatMoney(m.mto_operac)) + '</td><td class="mono">' + esc(formatDateDisplay(m.fec_mov) + " " + formatTimeDisplay(m.hor_mov)) + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';

      resHtml =
        '<div class="callout ' + sitClass + '">' +
        '<div class="btn-row" style="justify-content:space-between">' +
        '<div><strong>Situación general:</strong> <span class="badge ' + sitBadge + '">' + esc(r.situacion) + '</span> · Criterio: <span class="mono">' + esc(r.criterio) + '</span></div>' +
        '</div>' +
        (r.motivos_alerta.length
          ? '<ul style="margin:6px 0 0 18px">' + r.motivos_alerta.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join("") + '</ul>'
          : '<div style="margin-top:4px">Sin incidencias ni preventivos vencidos detectados.</div>') +
        '</div>' +
        '<div class="card"><div class="card-header"><h3 class="card-title">Ficha del cliente (corte nocturno + movimientos del día)</h3></div><div class="card-body">' + clienteBlock + '</div></div>' +
        '<div class="grid-2">' +
        '<div class="card"><div class="card-header"><h3 class="card-title">Equipos registrados</h3></div><div class="card-body">' + activosBlock + '</div></div>' +
        '<div class="card"><div class="card-header"><h3 class="card-title">Movimientos del día</h3></div><div class="card-body">' + movBlock + '</div></div>' +
        '</div>' +
        '<div class="card"><div class="card-header"><h3 class="card-title">Tickets vigentes (R / V)</h3></div><div class="card-body">' + ticketsBlock + '</div></div>' +
        ejecutadosBlock;
    }

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Buscador unificado (por documento o por serie)</h3><span class="subtle">Actualizado automáticamente con cada movimiento</span></div>' +
      '<div class="card-body">' +
      '<div class="btn-row" style="margin-bottom:10px">' +
      '<span class="subtle">Consultas rápidas:</span>' +
      '<button type="button" id="btn-cs-doc-fiel" class="btn btn-sm">Doc. 01-45892134</button>' +
      '<button type="button" id="btn-cs-doc-7210" class="btn btn-sm">Doc. 01-72104598</button>' +
      '<button type="button" id="btn-cs-serie-cel001" class="btn btn-sm">Serie CEL001</button>' +
      '<button type="button" id="btn-cs-serie-cel003" class="btn btn-sm">Serie CEL003</button>' +
      '</div>' +
      '<div class="form-grid">' +
      '<div class="field"><label>Modo de búsqueda</label><select id="cs-modo"><option value="documento"' + (cs.modo === "documento" ? " selected" : "") + '>Por documento (tipo_doc + cod_cliente)</option><option value="serie"' + (cs.modo === "serie" ? " selected" : "") + '>Por serie (nro_serie)</option></select></div>' +
      '<div class="field"><label>tipo_doc</label><select id="cs-tipodoc"' + (cs.modo === "serie" ? " disabled" : "") + '><option value="01"' + (cs.tipo_doc === "01" ? " selected" : "") + '>01 · DNI</option><option value="06"' + (cs.tipo_doc === "06" ? " selected" : "") + '>06 · RUC</option></select></div>' +
      '<div class="field"><label>cod_cliente</label><input id="cs-cliente" class="mono" type="text" value="' + esc(cs.cod_cliente) + '"' + (cs.modo === "serie" ? " disabled" : "") + '></div>' +
      '<div class="field"><label>nro_serie</label><input id="cs-serie" class="mono" type="text" value="' + esc(cs.nro_serie) + '"' + (cs.modo === "documento" ? " disabled" : "") + '></div>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px"><button type="button" id="btn-cs-buscar" class="btn btn-primary">Consultar</button></div>' +
      '</div></div>' +
      resHtml;

    document.getElementById("cs-modo").onchange = function (e) { ui.consulta.modo = e.target.value; renderConsulta(); };
    document.getElementById("btn-cs-buscar").onclick = function () {
      ui.consulta.modo = document.getElementById("cs-modo").value;
      ui.consulta.tipo_doc = document.getElementById("cs-tipodoc").value;
      ui.consulta.cod_cliente = document.getElementById("cs-cliente").value.trim();
      ui.consulta.nro_serie = document.getElementById("cs-serie").value.trim().toUpperCase();
      ui.consulta.criterioActivo = {
        modo: ui.consulta.modo,
        tipo_doc: ui.consulta.tipo_doc,
        cod_cliente: ui.consulta.cod_cliente,
        nro_serie: ui.consulta.nro_serie
      };
      var res = searchCritical(ui.consulta.criterioActivo);
      if (!res.ok) {
        showToast(res.error, "warn");
        ui.consulta.resultado = null;
      } else {
        ui.consulta.resultado = res.consulta;
      }
      renderConsulta();
    };
    document.getElementById("btn-cs-doc-fiel").onclick = function () {
      ui.consulta.modo = "documento";
      ui.consulta.tipo_doc = "01";
      ui.consulta.cod_cliente = "45892134";
      ui.consulta.criterioActivo = { modo: "documento", tipo_doc: "01", cod_cliente: "45892134", nro_serie: ui.consulta.nro_serie };
      renderConsulta();
    };
    document.getElementById("btn-cs-doc-7210").onclick = function () {
      ui.consulta.modo = "documento";
      ui.consulta.tipo_doc = "01";
      ui.consulta.cod_cliente = "72104598";
      ui.consulta.criterioActivo = { modo: "documento", tipo_doc: "01", cod_cliente: "72104598", nro_serie: ui.consulta.nro_serie };
      renderConsulta();
    };
    document.getElementById("btn-cs-serie-cel001").onclick = function () {
      ui.consulta.modo = "serie";
      ui.consulta.nro_serie = "CEL001";
      ui.consulta.criterioActivo = { modo: "serie", tipo_doc: ui.consulta.tipo_doc, cod_cliente: ui.consulta.cod_cliente, nro_serie: "CEL001" };
      renderConsulta();
    };
    document.getElementById("btn-cs-serie-cel003").onclick = function () {
      ui.consulta.modo = "serie";
      ui.consulta.nro_serie = "CEL003";
      ui.consulta.criterioActivo = { modo: "serie", tipo_doc: ui.consulta.tipo_doc, cod_cliente: ui.consulta.cod_cliente, nro_serie: "CEL003" };
      renderConsulta();
    };
  }

  // --- 6. Indicadores ---
  function renderIndicadores() {
    var body = document.getElementById("indicadores-body");
    if (!body) return;
    var ind = ui.indicadores;
    var periodosDisp = getAvailableKpiPeriods(state);
    if (periodosDisp.length > 0 && periodosDisp.indexOf(ind.periodo) === -1) {
      ind.periodo = periodosDisp[0];
    }
    var kpi = getKpiData(ind.periodo);

    var tabHtml = "";
    if (ind.tab === "tiempo") {
      var tp = kpi.tiempo;
      if (!tp || !Array.isArray(tp.filas) || tp.filas.length === 0) {
        tabHtml =
          '<div class="empty-state"><strong>Sin datos históricos para este periodo</strong>' +
          '<div class="subtle" style="margin-top:6px">HIST_KPI_TIEMPO aún no cuenta con cifras ni rangos oficiales de PC4 confirmados para el periodo ' + esc(formatPeriodDisplay(ind.periodo)) + '.</div>' +
          '</div>';
      } else {
        var tpCtrl = tp.control || {};
        tabHtml =
          '<div class="callout callout-info">' +
          (tp.formula ? '<strong>Fórmula:</strong> <span class="mono">' + esc(tp.formula) + '</span> · ' : '') +
          '<strong>Rangos:</strong> ' + esc(tp.rangos || "Por definir") +
          '</div>' +
          '<div class="stat-grid">' +
          '<div class="stat-box"><div class="stat-label">Cuadro de control</div><div class="stat-value mono">' + (tpCtrl.cerrados_totales !== undefined && tpCtrl.cerrados_totales !== null ? tpCtrl.cerrados_totales : 0) + ' = ' + (tpCtrl.dentro_duracion || 0) + ' + ' + (tpCtrl.fuera_duracion || 0) + '</div><div class="subtle">cerrados = dentro + fuera</div></div>' +
          '</div>' +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_serv</th><th>Servicio</th><th class="num">duracion_min</th><th class="num">Dentro</th><th class="num">Fuera</th><th class="num">% Cumpl.</th><th>Nivel</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          tp.filas.map(function (f) {
            var bCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : f.nivel === "Bajo" ? "badge-danger" : "badge-pending";
            return '<tr><td class="mono strong">' + esc(f.cod_serv) + '</td><td>' + esc(f.desc_serv) + '</td><td class="num">' + f.duracion_min + ' min</td><td class="num">' + (f.dentro_tiempo !== null && f.dentro_tiempo !== undefined ? f.dentro_tiempo : "—") + '</td><td class="num">' + (f.fuera_tiempo !== null && f.fuera_tiempo !== undefined ? f.fuera_tiempo : "—") + '</td><td class="num strong">' + esc(formatPct(f.porcentaje)) + '</td><td><span class="badge ' + bCls + '">' + esc(f.nivel || "—") + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    } else if (ind.tab === "tecnico") {
      var tc = kpi.tecnico;
      if (!tc || !Array.isArray(tc.filas) || tc.filas.length === 0) {
        tabHtml = '<div class="empty-state"><strong>Sin datos históricos para este periodo</strong></div>';
      } else {
        tabHtml =
          '<div class="callout callout-info"><strong>Fórmula:</strong> <span class="mono">' + esc(tc.formula) + '</span> · <strong>Rangos:</strong> ' + esc(tc.rangos) + '</div>' +
          '<div class="stat-grid">' +
          '<div class="stat-box"><div class="stat-label">Cuadro control lotes/descarga</div><div class="stat-value mono">' + tc.control.descargados + ' = ' + tc.control.excluidos + ' + ' + tc.control.rechazados + ' + ' + tc.control.procesados + '</div><div class="subtle">descargados = excl. + rech. + proc.</div></div>' +
          '<div class="stat-box"><div class="stat-label">Cuadro control acciones</div><div class="stat-value mono">' + tc.control.acciones_totales + ' = ' + tc.control.realizadas + ' + ' + tc.control.fallidas + '</div><div class="subtle">acciones = realizadas + fallidas</div></div>' +
          '</div>' +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_tecnico</th><th>Técnico</th><th class="num">Realizadas</th><th class="num">Fallidas</th><th class="num">Efectividad</th><th>Nivel</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          tc.filas.map(function (f) {
            var tCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
            return '<tr><td class="mono strong">' + esc(f.cod_tecnico) + '</td><td>' + esc(f.nom_tecnico) + '</td><td class="num">' + f.realizadas + '</td><td class="num">' + f.fallidas + '</td><td class="num strong">' + esc(formatPct(f.efectividad)) + '</td><td><span class="badge ' + tCls + '">' + esc(f.nivel) + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    } else {
      var cp = kpi.capacidad;
      if (!cp || !Array.isArray(cp.filas) || cp.filas.length === 0) {
        tabHtml = '<div class="empty-state"><strong>Sin datos históricos para este periodo</strong></div>';
      } else {
        tabHtml =
          '<div class="callout callout-info"><strong>Fórmula:</strong> <span class="mono">' + esc(cp.formula) + '</span> · <strong>Rangos:</strong> ' + esc(cp.rangos) + '</div>' +
          '<div class="stat-grid">' +
          '<div class="stat-box"><div class="stat-label">Cuadro control lotes</div><div class="stat-value mono">' + cp.control.lotes_totales + ' = ' + cp.control.lotes_excluidos + ' + ' + cp.control.lotes_rechazados + ' + ' + cp.control.lotes_procesados + '</div><div class="subtle">lotes = excl. + rech. + proc.</div></div>' +
          '<div class="stat-box"><div class="stat-label">Cuadro control tickets</div><div class="stat-value mono">' + cp.control.programados_totales + ' = ' + cp.control.ejecutados_totales + ' + ' + cp.control.no_ejecutados_totales + '</div><div class="subtle">programados = ejecutados + no ejecutados</div></div>' +
          '</div>' +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_serv</th><th>Servicio</th><th class="num">Ejecutados</th><th class="num">Programados</th><th class="num">Aprovechamiento</th><th>Nivel</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          cp.filas.map(function (f) {
            var bCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
            return '<tr><td class="mono strong">' + esc(f.cod_serv) + '</td><td>' + esc(f.desc_serv) + '</td><td class="num">' + f.ejecutados + '</td><td class="num">' + f.programados + '</td><td class="num strong">' + esc(formatPct(f.aprovechamiento)) + '</td><td><span class="badge ' + bCls + '">' + esc(f.nivel) + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    }

    var periodoOptsHtml = periodosDisp.length > 0
      ? periodosDisp.map(function (p) {
        return '<option value="' + esc(p) + '"' + (ind.periodo === p ? " selected" : "") + '>' + esc(formatPeriodDisplay(p) + " (" + p + ")") + '</option>';
      }).join("")
      : '<option value="' + esc(ind.periodo) + '">' + esc(formatPeriodDisplay(ind.periodo) + " (" + ind.periodo + ")") + '</option>';

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Dashboard de KPIs mensuales</h3>' +
      '<div class="btn-row">' +
      '<label class="subtle" for="ind-periodo">Periodo</label>' +
      '<select id="ind-periodo" class="mono">' + periodoOptsHtml + '</select>' +
      '</div></div>' +
      '<div class="card-body">' +
      '<div class="tabs-bar">' +
      '<button type="button" class="tab-btn ' + (ind.tab === "tiempo" ? "active" : "") + '" data-indtab="tiempo">Tiempo estimado</button>' +
      '<button type="button" class="tab-btn ' + (ind.tab === "tecnico" ? "active" : "") + '" data-indtab="tecnico">Efectividad por técnico</button>' +
      '<button type="button" class="tab-btn ' + (ind.tab === "capacidad" ? "active" : "") + '" data-indtab="capacidad">Aprovechamiento de capacidad</button>' +
      '</div>' +
      tabHtml +
      '</div></div>';

    document.getElementById("ind-periodo").onchange = function (e) { ui.indicadores.periodo = e.target.value; renderIndicadores(); };
    var tabs = body.querySelectorAll("[data-indtab]");
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].onclick = function () { ui.indicadores.tab = this.getAttribute("data-indtab"); renderIndicadores(); };
    }
  }

  // ============================================================================
  // Inicialización DOM y API pública
  // ============================================================================

  function setMobileMenuOpen(isOpen) {
    if (typeof document === "undefined") return;
    var sidebar = document.getElementById("app-sidebar");
    var backdrop = document.getElementById("sidebar-backdrop");
    var toggleBtn = document.getElementById("btn-menu-toggle");
    if (sidebar && sidebar.classList) sidebar.classList.toggle("open", !!isOpen);
    if (backdrop && backdrop.classList) backdrop.classList.toggle("open", !!isOpen);
    if (toggleBtn && typeof toggleBtn.setAttribute === "function") {
      toggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    }
  }

  function bindGlobalEvents() {
    var menuToggle = document.getElementById("btn-menu-toggle");
    if (menuToggle) {
      menuToggle.onclick = function () {
        var sidebar = document.getElementById("app-sidebar");
        var isOpen = sidebar && sidebar.classList && sidebar.classList.contains("open");
        setMobileMenuOpen(!isOpen);
      };
    }

    var backdrop = document.getElementById("sidebar-backdrop");
    if (backdrop) {
      backdrop.onclick = function () { setMobileMenuOpen(false); };
    }

    var navBtns = document.querySelectorAll("#sidebar-nav .nav-item");
    for (var i = 0; i < navBtns.length; i++) {
      navBtns[i].onclick = function () {
        ui.activeView = this.getAttribute("data-view");
        showToast("", "info");
        setMobileMenuOpen(false);
        renderAll();
      };
    }

    var catTabs = document.querySelectorAll("#catalogos-tabs .tab-btn");
    for (var j = 0; j < catTabs.length; j++) {
      catTabs[j].onclick = function () {
        ui.catalogosTab = this.getAttribute("data-tab");
        renderCatalogos();
      };
    }

    var resetBtn = document.getElementById("btn-reset-demo");
    if (resetBtn) {
      resetBtn.onclick = function () {
        var r = resetDemo();
        showToast(r.message, "info");
        renderAll();
      };
    }
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", function () {
      bindGlobalEvents();
      renderAll();
    });
  }

  global.AppEngine = {
    getState: function () { return state; },
    getUi: function () { return ui; },
    resetDemo: resetDemo,
    renderAll: renderAll,
    getProtocolDuration: getProtocolDuration,
    updateService: updateService,
    toggleServiceStatus: toggleServiceStatus,
    runBatch: runBatch,
    getQuote: getQuote,
    reserveTicket: reserveTicket,
    confirmPayment: confirmPayment,
    cancelTicket: cancelTicket,
    findWorkshopTicket: findWorkshopTicket,
    registerWorkshopAction: registerWorkshopAction,
    consumePart: consumePart,
    registerAdditionalFailure: registerAdditionalFailure,
    closeWorkshopTicket: closeWorkshopTicket,
    searchCritical: searchCritical,
    getAvailableKpiPeriods: getAvailableKpiPeriods,
    getKpiData: getKpiData,
    evaluateSensorRule: evaluateSensorRule
  };
})(window);
