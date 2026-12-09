(function (global) {
  "use strict";

  var STORAGE_KEY = "mod_ext_mto_state_v4";
  var SESSION_KEY = "mod_ext_mto_session_v1";
  var WEB_CANAL_CODE = "CAN1A";

  var DEMO_ACCOUNTS = {
    gerente: {
      username: "gerente",
      password: "GerenteDemo26!",
      role: "gerente",
      label: "Gerente",
      displayName: "Gerente de Operaciones"
    },
    cliente: {
      username: "cliente",
      password: "ClienteDemo26!",
      role: "cliente",
      label: "Cliente",
      displayName: "Lucía Paredes",
      tipo_doc: "01",
      cod_cliente: "45892134"
    },
    operario: {
      username: "operario",
      password: "OperarioDemo26!",
      role: "operario",
      label: "Operario",
      displayName: "Operario de Taller"
    }
  };

  var ROLE_CONFIG = {
    cliente: {
      defaultView: "consulta",
      nav: [
        { view: "consulta", label: "Posición Consolidada del Cliente" },
        { view: "venta", label: "Venta y reserva online" }
      ]
    },
    gerente: {
      defaultView: "catalogos",
      nav: [
        { view: "catalogos", label: "Catálogos y parámetros" },
        { view: "clientes_tecnicos", label: "Clientes y técnicos" },
        { view: "indicadores", label: "KPIs" }
      ]
    },
    operario: {
      defaultView: "visor_vivo",
      nav: [
        { view: "visor_vivo", label: "Visor de tablas en vivo" },
        { view: "monitoreo_tecnicos", label: "Monitoreo de técnicos" },
        { view: "taller", label: "Trazabilidad en taller" }
      ]
    }
  };

  var VIEW_META = {
    catalogos: {
      title: "Catálogos y parámetros",
      subtitle: "Servicios, repuestos, protocolos por etapas, reglas y políticas"
    },
    clientes_tecnicos: {
      title: "Clientes y técnicos",
      subtitle: "Consulta maestra de MAESTRA_CLIENTES y MAESTRA_TECNICOS"
    },
    venta: {
      title: "Venta y reserva online",
      subtitle: "Cotización de solo lectura, reserva, seguimiento de servicios y comprobantes en línea"
    },
    mis_servicios: {
      title: "Mis servicios",
      subtitle: "Seguimiento de reservas, servicios en proceso y servicios ejecutados"
    },
    taller: {
      title: "Trazabilidad en taller",
      subtitle: "Registro de acciones, control de sensores, consumo de repuestos y cierre"
    },
    visor_vivo: {
      title: "Visor de tablas en vivo",
      subtitle: "Lotes, tickets, bitácora de movimientos y CUENTA_MANTENIMIENTO en tiempo real"
    },
    monitoreo_tecnicos: {
      title: "Monitoreo de técnicos",
      subtitle: "Historial operativo por técnico (sin datos personales del cliente)"
    },
    consulta: {
      title: "Posición Consolidada del Cliente",
      subtitle: "Resumen situacional de la cuenta y estado consolidado de equipos en una sola vista"
    },
    batch: {
      title: "Batch de generación de tickets",
      subtitle: "Generación de lotes y turnos por ventana operativa, isla y técnico"
    },
    indicadores: {
      title: "KPIs",
      subtitle: "Indicadores mensuales calculados por el Batch (solo lectura gerencial)"
    }
  };

  function getLimaTomorrowYmd() {
    return typeof global.getLimaDateYmd === "function" ? global.getLimaDateYmd(1) : "20261026";
  }

  function getLimaTodayYmd() {
    return typeof global.getLimaDateYmd === "function" ? global.getLimaDateYmd(0) : "20261025";
  }

  function getLimaTomorrowIso() {
    return typeof global.getLimaDateIso === "function" ? global.getLimaDateIso(1) : "2026-10-26";
  }
  var state = loadState();
  var currentSession = loadSession();

  var ui = {
    activeView: currentSession ? ROLE_CONFIG[currentSession.role].defaultView : "login",
    catalogosTab: "servicios",
    filtrosServicios: { familia: "", tipo: "", estado: "", codigo: "" },
    servicioEditando: null,
    filtrosRepuestos: { familia: "", estado: "", texto: "" },
    protocoloSeleccionado: "PROT01",
    clientesTecnicos: {
      entidad: "clientes",
      busqueda: ""
    },
    batchForm: {
      fecha_proceso: "20261025",
      fecha_inicio: "20261026",
      fecha_fin: "20261027",
      cod_serv: "",
      tip_cola: ""
    },
    batchLoteSeleccionado: "",
    venta: {
      canalActivo: WEB_CANAL_CODE,
      tipo_doc: "01",
      cod_cliente: "",
      fecha_deseada: "",
      cod_serv: "",
      nro_serie: "",
      cod_familia: "",
      cotizacion: null,
      cotizacionFirma: "",
      cotizacionInvalida: false,
      pagoPendienteTicket: null,
      comprobanteSeleccionado: null,
      servicioIncompatibleMsg: "",
      registroEquipo: {
        abierto: false,
        cod_familia: "LAP1",
        modelo: ""
      }
    },
    misServicios: {
      ticketSeleccionado: null,
      filtroEstado: "",
      comprobanteSeleccionado: null
    },
    visorVivo: {
      liveTab: "lotes"
    },
    monitoreoTecnicos: {
      cod_tecnico: "100001"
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
      periodo: "202611",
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
      // Normalizar tipos de mantenimiento en servicios guardados (solo P y C) y reclasificar SRV004
      for (var si = 0; si < savedState.CATALOGO_SERVICIOS.length; si++) {
        var sSaved = savedState.CATALOGO_SERVICIOS[si];
        if (sSaved.cod_tipo_mant === "E") {
          sSaved.cod_tipo_mant = "C";
          changed = true;
        }
        if (sSaved.cod_serv === "SRV004" && sSaved.desc_serv === "Atención de emergencia por cortocircuito") {
          sSaved.desc_serv = "Atención correctiva por cortocircuito";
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
          perIndex[savedState[tblName][pi].periodo] = savedState[tblName][pi];
        }
        for (var sk = 0; sk < seed[tblName].length; sk++) {
          var kRec = seed[tblName][sk];
          if (kRec && kRec.periodo) {
            if (!perIndex[kRec.periodo]) {
              savedState[tblName].push(clone(kRec));
              perIndex[kRec.periodo] = savedState[tblName][savedState[tblName].length - 1];
              changed = true;
            } else {
              var existingKpi = perIndex[kRec.periodo];
              if (existingKpi.formula !== kRec.formula) { existingKpi.formula = kRec.formula; changed = true; }
              if (existingKpi.rangos !== kRec.rangos) { existingKpi.rangos = kRec.rangos; changed = true; }
              if (kRec.etiqueta_origen && existingKpi.etiqueta_origen !== kRec.etiqueta_origen) { existingKpi.etiqueta_origen = kRec.etiqueta_origen; changed = true; }
              if (Array.isArray(existingKpi.filas) && existingKpi.filas.length === 0 && Array.isArray(kRec.filas) && kRec.filas.length > 0) {
                existingKpi.filas = clone(kRec.filas);
                existingKpi.control = clone(kRec.control);
                changed = true;
              }
            }
          }
        }
      }
    }

    // Migrar técnicos y clientes según Tablas (2).pdf sin duplicar códigos existentes
    if (!Array.isArray(savedState.RECURSOS_TECNICOS)) {
      savedState.RECURSOS_TECNICOS = clone(seed.RECURSOS_TECNICOS || []);
      changed = true;
    } else if (Array.isArray(seed.RECURSOS_TECNICOS)) {
      var tecIndex = {};
      for (var ti = 0; ti < savedState.RECURSOS_TECNICOS.length; ti++) {
        var existingTec = savedState.RECURSOS_TECNICOS[ti];
        tecIndex[existingTec.cod_tecnico] = existingTec;
      }
      for (var st = 0; st < seed.RECURSOS_TECNICOS.length; st++) {
        var seedTec = seed.RECURSOS_TECNICOS[st];
        var savedTec = tecIndex[seedTec.cod_tecnico];
        if (!savedTec) {
          savedState.RECURSOS_TECNICOS.push(clone(seedTec));
          changed = true;
        } else {
          var tecFields = ["tipo_tecnico", "fec_ingreso", "tot_serv_realiz", "tot_serv_fall", "fec_ult_act", "nivel"];
          for (var tf = 0; tf < tecFields.length; tf++) {
            var fld = tecFields[tf];
            if (savedTec[fld] === undefined || savedTec[fld] === null || savedTec[fld] === "") {
              savedTec[fld] = seedTec[fld];
              changed = true;
            }
          }
          if (!savedTec.nom_tecnico || savedTec.nom_tecnico === "Técnico Sénior E01" || savedTec.nom_tecnico === "Técnico Sénior E02") {
            savedTec.nom_tecnico = seedTec.nom_tecnico;
            changed = true;
          }
        }
      }
    }

    if (!Array.isArray(savedState.MAESTRA_CLIENTES)) {
      savedState.MAESTRA_CLIENTES = clone(seed.MAESTRA_CLIENTES || []);
      changed = true;
    } else if (Array.isArray(seed.MAESTRA_CLIENTES)) {
      var cliIndex = {};
      for (var ci = 0; ci < savedState.MAESTRA_CLIENTES.length; ci++) {
        var savedCli = savedState.MAESTRA_CLIENTES[ci];
        if (savedCli.monto_total === undefined || savedCli.monto_total === null) {
          savedCli.monto_total = Number(savedCli.monto_total_actual || 0);
          changed = true;
        }
        cliIndex[savedCli.tipo_doc + "|" + savedCli.cod_cliente] = savedCli;
      }
      for (var sc = 0; sc < seed.MAESTRA_CLIENTES.length; sc++) {
        var seedCli = seed.MAESTRA_CLIENTES[sc];
        var cliKey = seedCli.tipo_doc + "|" + seedCli.cod_cliente;
        if (!cliIndex[cliKey]) {
          savedState.MAESTRA_CLIENTES.push(clone(seedCli));
          cliIndex[cliKey] = true;
          changed = true;
        }
      }
    }

    if (Array.isArray(seed.MAESTRA_ACTIVOS) && Array.isArray(savedState.MAESTRA_ACTIVOS)) {
      var actIndex = {};
      for (var ai = 0; ai < savedState.MAESTRA_ACTIVOS.length; ai++) {
        actIndex[savedState.MAESTRA_ACTIVOS[ai].nro_serie] = true;
      }
      for (var sa = 0; sa < seed.MAESTRA_ACTIVOS.length; sa++) {
        if (!actIndex[seed.MAESTRA_ACTIVOS[sa].nro_serie]) {
          savedState.MAESTRA_ACTIVOS.push(clone(seed.MAESTRA_ACTIVOS[sa]));
          changed = true;
        }
      }
    }

    // Incorporar lotes/tickets/cuentas/acciones demo nuevos sin duplicar ni colisionar secuencias
    if (Array.isArray(seed.MAESTRA_LOTE_TICKETS) && Array.isArray(savedState.MAESTRA_LOTE_TICKETS)) {
      var loteIndex = {};
      for (var li = 0; li < savedState.MAESTRA_LOTE_TICKETS.length; li++) {
        loteIndex[savedState.MAESTRA_LOTE_TICKETS[li].cod_lote] = true;
      }
      var ticketIndex = {};
      for (var tki = 0; tki < savedState.MAESTRA_TICKETS.length; tki++) {
        ticketIndex[savedState.MAESTRA_TICKETS[tki].cod_ticket] = true;
      }
      var ctaIndex = {};
      for (var cti = 0; cti < savedState.CUENTA_MANTENIMIENTO.length; cti++) {
        ctaIndex[savedState.CUENTA_MANTENIMIENTO[cti].cod_cta_mto] = true;
      }
      var prrMax = 0;
      for (var api = 0; api < savedState.BITACORA_ACCIONES_MTO.length; api++) {
        prrMax = Math.max(prrMax, parseInt(savedState.BITACORA_ACCIONES_MTO[api].prr, 10) || 0);
      }

      var demoLoteIds = ["20260004", "20260006", "20260007", "20260101", "20260102", "20260103", "20260104", "20260105", "20260106", "20260107"];
      var todayDemo = getLimaTodayYmd();
      var futureDemoOffsets = {
        "20260101": 1,
        "20260102": 1,
        "20260103": 1,
        "20260104": 1,
        "20260105": 1,
        "20260106": 3,
        "20260107": 3
      };
      for (var dl = 0; dl < demoLoteIds.length; dl++) {
        var dlId = demoLoteIds[dl];
        var seedLote = seed.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === dlId; });
        if (!seedLote) continue;
        if (loteIndex[dlId]) {
          if (futureDemoOffsets[dlId]) {
            var existingLote = savedState.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === dlId; });
            var targetFutureYmd = typeof global.getLimaDateYmd === "function" ? global.getLimaDateYmd(futureDemoOffsets[dlId]) : getLimaTomorrowYmd();
            if (existingLote && existingLote.tot_res === 0 && existingLote.tot_vend === 0 && existingLote.tot_disp === 1 && existingLote.fecha <= todayDemo) {
              existingLote.fecha = targetFutureYmd;
              var existingTk = savedState.MAESTRA_TICKETS.find(function (t) { return t.cod_lote === dlId && t.estado_ticket === "D"; });
              if (existingTk) existingTk.fecha = targetFutureYmd;
              changed = true;
            }
          }
          continue;
        }
        var seedTk = seed.MAESTRA_TICKETS.find(function (t) { return t.cod_lote === dlId; });
        var seedCta = seed.CUENTA_MANTENIMIENTO.find(function (c) { return c.cod_lote === dlId; });
        if (!seedTk || ticketIndex[seedTk.cod_ticket] || (seedCta && ctaIndex[seedCta.cod_cta_mto])) continue;

        savedState.MAESTRA_LOTE_TICKETS.push(clone(seedLote));
        savedState.MAESTRA_TICKETS.push(clone(seedTk));
        if (seedCta) {
          var ctaCopy = clone(seedCta);
          var seedAccs = (seed.BITACORA_ACCIONES_MTO || []).filter(function (a) { return a.cod_cta_mto === seedCta.cod_cta_mto; });
          var lastAddedPrr = "0000000";
          for (var sak = 0; sak < seedAccs.length; sak++) {
            prrMax += 1;
            var accCopy = clone(seedAccs[sak]);
            accCopy.ant_accion_cta = lastAddedPrr;
            accCopy.prr = String(prrMax).padStart(7, "0");
            lastAddedPrr = accCopy.prr;
            savedState.BITACORA_ACCIONES_MTO.push(accCopy);
          }
          ctaCopy.ptr_ult_accion = lastAddedPrr;
          savedState.CUENTA_MANTENIMIENTO.push(ctaCopy);
        }
        changed = true;
      }

      savedState.secuenciaLote = Math.max(Number(savedState.secuenciaLote || 0), Number(seed.secuenciaLote || 0));
      savedState.secuenciaTicket = Math.max(Number(savedState.secuenciaTicket || 0), Number(seed.secuenciaTicket || 0));
      savedState.secuenciaCuentaMto = Math.max(Number(savedState.secuenciaCuentaMto || 0), Number(seed.secuenciaCuentaMto || 0));
      savedState.secuenciaPrrAccion = Math.max(Number(savedState.secuenciaPrrAccion || 0), prrMax + 1);
    }

    if (!savedState.SUP_CONSULTA_CRITICA_CLIENTE || !savedState.SUP_CONSULTA_CRITICA_CLIENTE.byKey || !savedState.SUP_CONSULTA_CRITICA_CLIENTE.watermark) {
      if (typeof global.buildSupConsultaSnapshot === "function") {
        savedState.SUP_CONSULTA_CRITICA_CLIENTE = global.buildSupConsultaSnapshot(savedState, "20261024");
        changed = true;
      }
    }

    return changed;
  }

  function loadSession() {
    var raw = safeGetStorage(SESSION_KEY);
    if (!raw) return null;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && parsed.username && DEMO_ACCOUNTS[parsed.username] && ROLE_CONFIG[DEMO_ACCOUNTS[parsed.username].role]) {
        var acct = DEMO_ACCOUNTS[parsed.username];
        return {
          username: acct.username,
          role: acct.role,
          label: acct.label,
          displayName: acct.displayName,
          tipo_doc: acct.tipo_doc || "",
          cod_cliente: acct.cod_cliente || ""
        };
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  function saveSession(session) {
    if (session) safeSetStorage(SESSION_KEY, JSON.stringify(session));
    else {
      try {
        if (global.localStorage) global.localStorage.removeItem(SESSION_KEY);
      } catch (e) {
        // Ignorar
      }
    }
  }

  function getSession() {
    return currentSession ? clone(currentSession) : null;
  }

  function canAccessView(viewId, sessionOverride) {
    var sess = sessionOverride !== undefined ? sessionOverride : currentSession;
    if (!sess || !ROLE_CONFIG[sess.role]) return false;
    return ROLE_CONFIG[sess.role].nav.some(function (item) { return item.view === viewId; });
  }

  function applyRoleDefaults(sess) {
    if (!sess || !ROLE_CONFIG[sess.role]) return;
    ui.activeView = ROLE_CONFIG[sess.role].defaultView;
    if (sess.role === "cliente") {
      ui.venta.tipo_doc = "01";
      ui.venta.cod_cliente = "";
      ui.venta.fecha_deseada = "";
      ui.venta.nro_serie = "";
      ui.venta.cod_familia = "";
      ui.venta.cod_serv = "";
      ui.venta.cotizacion = null;
      ui.venta.cotizacionFirma = "";
      ui.venta.cotizacionInvalida = false;
      ui.venta.pagoPendienteTicket = null;
      ui.venta.comprobanteSeleccionado = null;
      ui.venta.servicioIncompatibleMsg = "";
      ui.venta.registroEquipo = { abierto: false, cod_familia: "LAP1", modelo: "" };
      ui.misServicios.ticketSeleccionado = null;
      ui.misServicios.comprobanteSeleccionado = null;
      ui.consulta.modo = "documento";
      ui.consulta.tipo_doc = sess.tipo_doc;
      ui.consulta.cod_cliente = sess.cod_cliente;
      ui.consulta.nro_serie = "CEL001";
      ui.consulta.criterioActivo = {
        modo: "documento",
        tipo_doc: sess.tipo_doc,
        cod_cliente: sess.cod_cliente,
        nro_serie: "CEL001"
      };
      refreshActiveConsulta();
    } else if (sess.role === "gerente") {
      ui.catalogosTab = "servicios";
      ui.servicioEditando = null;
      var kpiPeriods = getAvailableKpiPeriods(state);
      ui.indicadores.periodo = kpiPeriods[0] || "202611";
      ui.indicadores.tab = "tiempo";
    } else if (sess.role === "operario") {
      ui.visorVivo.liveTab = "lotes";
    }
  }

  function login(username, password) {
    var userKey = String(username || "").trim().toLowerCase();
    var pass = String(password || "");
    var acct = DEMO_ACCOUNTS[userKey];
    if (!acct || acct.password !== pass) {
      return { ok: false, error: "Usuario o contraseña incorrectos." };
    }
    currentSession = {
      username: acct.username,
      role: acct.role,
      label: acct.label,
      displayName: acct.displayName,
      tipo_doc: acct.tipo_doc || "",
      cod_cliente: acct.cod_cliente || ""
    };
    saveSession(currentSession);
    applyRoleDefaults(currentSession);
    showToast("", "info");
    renderAll();
    return { ok: true, session: getSession() };
  }

  function logout() {
    currentSession = null;
    saveSession(null);
    ui.activeView = "login";
    ui.venta.cotizacion = null;
    ui.venta.cotizacionFirma = "";
    ui.venta.cotizacionInvalida = false;
    ui.venta.pagoPendienteTicket = null;
    ui.venta.comprobanteSeleccionado = null;
    ui.venta.servicioIncompatibleMsg = "";
    ui.venta.registroEquipo = { abierto: false, cod_familia: "LAP1", modelo: "" };
    ui.misServicios.ticketSeleccionado = null;
    ui.misServicios.comprobanteSeleccionado = null;
    showToast("", "info");
    renderAll();
    return { ok: true };
  }

  function navigateTo(viewId) {
    if (!currentSession) {
      return { ok: false, error: "Debes iniciar sesión primero." };
    }
    if (!canAccessView(viewId)) {
      return { ok: false, error: "Acceso restringido: tu perfil no tiene permiso para abrir esta vista." };
    }
    ui.activeView = viewId;
    showToast("", "info");
    renderAll();
    return { ok: true, activeView: ui.activeView };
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
    ui.venta.tipo_doc = "01";
    ui.venta.cod_cliente = "";
    ui.venta.fecha_deseada = "";
    ui.venta.nro_serie = "";
    ui.venta.cod_familia = "";
    ui.venta.cod_serv = "";
    ui.venta.cotizacion = null;
    ui.venta.cotizacionFirma = "";
    ui.venta.cotizacionInvalida = false;
    ui.venta.pagoPendienteTicket = null;
    ui.venta.comprobanteSeleccionado = null;
    ui.venta.servicioIncompatibleMsg = "";
    ui.venta.registroEquipo = { abierto: false, cod_familia: "LAP1", modelo: "" };
    ui.misServicios.ticketSeleccionado = null;
    ui.misServicios.comprobanteSeleccionado = null;
    ui.taller.ticketActivo = "1000000107";
    ui.taller.busqueda = "1000000107";
    var resetKpiPeriods = getAvailableKpiPeriods(state);
    ui.indicadores.periodo = resetKpiPeriods[0] || "202611";
    ui.indicadores.tab = "tiempo";
    if (currentSession && currentSession.role === "cliente") {
      applyRoleDefaults(currentSession);
    } else {
      ui.consulta.criterioActivo = { modo: ui.consulta.modo, tipo_doc: ui.consulta.tipo_doc, cod_cliente: ui.consulta.cod_cliente, nro_serie: ui.consulta.nro_serie };
      refreshActiveConsulta();
    }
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

  function formatDateIso(yyyymmdd) {
    var s = normalizeDateInput(yyyymmdd);
    if (/^\d{8}$/.test(s)) {
      return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6, 8);
    }
    return "";
  }

  function normalizeDateInput(val) {
    var s = String(val || "").trim();
    if (/^\d{8}$/.test(s)) return s;
    var iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) return iso[1] + iso[2] + iso[3];
    var m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return m[3] + m[2] + m[1];
    return s;
  }

  function isValidCalendarYmd(ymd) {
    if (!/^\d{8}$/.test(ymd)) return false;
    var y = parseInt(ymd.slice(0, 4), 10);
    var m = parseInt(ymd.slice(4, 6), 10);
    var d = parseInt(ymd.slice(6, 8), 10);
    var dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
  }

  function validateFutureDateLima(fechaVal) {
    var ymd = normalizeDateInput(fechaVal);
    if (!isValidCalendarYmd(ymd)) {
      return "Ingresa una fecha deseada válida desde el calendario.";
    }
    var tomorrowYmd = getLimaTomorrowYmd();
    if (ymd < tomorrowYmd) {
      return "La fecha deseada debe ser a partir de mañana (" + formatDateDisplay(tomorrowYmd) + ", hora de Lima). Hoy y fechas anteriores no están permitidas.";
    }
    return null;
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
      if (!/^\d{8}$/.test(doc)) return "Para DNI, el número de documento debe tener exactamente 8 dígitos numéricos.";
    } else if (tipoDoc === "06") {
      if (!/^\d{11}$/.test(doc)) return "Para RUC, el número de documento debe tener exactamente 11 dígitos numéricos.";
    } else if (tipoDoc === "04") {
      if (!/^[A-Z0-9]{9,12}$/i.test(doc)) return "Para Carné de extranjería, el número de documento debe tener entre 9 y 12 caracteres alfanuméricos.";
    } else {
      return "Tipo de documento no válido. Elige DNI, RUC o Carné de extranjería.";
    }
    return null;
  }

  function validateVentaDocument(tipoDoc, codCliente) {
    var doc = String(codCliente || "").trim();
    if (tipoDoc === "01") {
      if (!/^\d{7}$/.test(doc)) return "Para DNI, ingresa exactamente 7 dígitos numéricos.";
    } else if (tipoDoc === "06") {
      if (!/^\d{11}$/.test(doc)) return "Para RUC, ingresa exactamente 11 dígitos numéricos.";
    } else if (tipoDoc === "04") {
      if (!/^\d{8}$/.test(doc)) return "Para Carné de extranjería, ingresa exactamente 8 dígitos numéricos.";
    } else {
      return "Tipo de documento no válido. Elige DNI, RUC o Carné de extranjería.";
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
    if (codTipo !== "P" && codTipo !== "C") {
      return { ok: false, error: "Tipo de mantenimiento inválido (use P · Preventivo o C · Correctivo)." };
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

  function findAnyAssetBySerial(draft, nroSerie) {
    var serie = String(nroSerie || "").trim().toUpperCase();
    if (!serie || !Array.isArray(draft && draft.MAESTRA_ACTIVOS)) return null;
    return draft.MAESTRA_ACTIVOS.find(function (a) {
      return a.estado !== "I" && String(a.nro_serie || "").toUpperCase() === serie;
    }) || null;
  }

  function registerClientAsset(params) {
    var p = params || {};
    var serie = String(p.nro_serie || "").trim().toUpperCase();
    var codFamilia = String(p.cod_familia || "").trim().toUpperCase();
    var modelo = String(p.modelo || "").trim();

    if (!/^[A-Z0-9-]{3,20}$/.test(serie)) {
      return { ok: false, error: "Ingresa un número de serie válido (entre 3 y 20 caracteres alfanuméricos o guiones)." };
    }

    var ownerTipo = (currentSession && currentSession.role === "cliente")
      ? currentSession.tipo_doc
      : String(p.tipo_doc || "01").trim();
    var ownerCli = (currentSession && currentSession.role === "cliente")
      ? currentSession.cod_cliente
      : String(p.cod_cliente || "").trim();

    if (!ownerTipo || !ownerCli) {
      return { ok: false, error: "No se identificó la cuenta propietaria para registrar el equipo." };
    }

    return commitTransaction(function (draft) {
      var fam = (draft.CATALOGO_FAMILIAS || []).find(function (f) {
        return f.cod_familia === codFamilia && f.estado !== "I";
      });
      if (!fam) {
        return { ok: false, error: "Selecciona una categoría de equipo válida." };
      }

      var existing = findAnyAssetBySerial(draft, serie);
      if (existing) {
        if (existing.tipo_doc === ownerTipo && existing.cod_cliente === ownerCli) {
          return { ok: false, error: "El equipo " + serie + " ya está registrado en tu cuenta." };
        }
        return { ok: false, error: "Este número de serie ya está registrado en otra cuenta." };
      }

      var lastMovMap = getLastTicketMovementMap(draft);
      var foreignMov = Object.keys(lastMovMap).some(function (k) {
        var m = lastMovMap[k];
        return m && m.estado_trx !== "A" && String(m.nro_serie || "").toUpperCase() === serie &&
          (m.tipo_doc !== ownerTipo || m.cod_cliente !== ownerCli);
      });
      if (foreignMov) {
        return { ok: false, error: "Este número de serie ya tiene un turno vigente en otra cuenta." };
      }

      var nuevoActivo = {
        nro_serie: serie,
        cod_familia: fam.cod_familia,
        tipo_doc: ownerTipo,
        cod_cliente: ownerCli,
        modelo: modelo || (fam.nom_familia + " · " + serie),
        metrica_acum: 0,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 0,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "",
        ult_cod_cta_mto: "",
        estado: "A",
        origen: "DEMO"
      };
      draft.MAESTRA_ACTIVOS.push(nuevoActivo);
      return { ok: true, activo: clone(nuevoActivo) };
    });
  }

  function isClientOwnedAsset(draft, tipoDoc, codCliente, nroSerie) {
    var tDoc = String(tipoDoc || "").trim();
    var cCli = String(codCliente || "").trim();
    var serie = String(nroSerie || "").trim().toUpperCase();
    if (!serie || !tDoc || !cCli) return false;

    if (Array.isArray(draft.MAESTRA_ACTIVOS) && draft.MAESTRA_ACTIVOS.some(function (a) {
      return a.tipo_doc === tDoc && a.cod_cliente === cCli && String(a.nro_serie || "").toUpperCase() === serie;
    })) {
      return true;
    }

    var lastMovMap = getLastTicketMovementMap(draft);
    return Object.keys(lastMovMap).some(function (k) {
      var m = lastMovMap[k];
      return m && m.estado_trx !== "A" && m.tipo_doc === tDoc && m.cod_cliente === cCli && String(m.nro_serie || "").toUpperCase() === serie;
    });
  }

  function getAvailableLotsForService(codServ, fechaYmdOptional) {
    var srvCode = String(codServ || "").trim();
    if (!srvCode) return [];
    var minYmd = getLimaTomorrowYmd();
    var targetFecha = normalizeDateInput(fechaYmdOptional || "");
    if (targetFecha && validateFutureDateLima(targetFecha)) return [];

    var matched = state.MAESTRA_LOTE_TICKETS.filter(function (l) {
      if (l.cod_serv !== srvCode || l.tot_disp <= 0 || l.fecha < minYmd) return false;
      if (targetFecha && l.fecha !== targetFecha) return false;
      return state.MAESTRA_TICKETS.some(function (t) {
        return t.cod_lote === l.cod_lote && t.estado_ticket === "D";
      });
    });

    matched.sort(function (a, b) {
      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
      if (a.hora_inicio !== b.hora_inicio) return a.hora_inicio < b.hora_inicio ? -1 : 1;
      return String(a.cod_lote).localeCompare(String(b.cod_lote));
    });

    return matched.map(function (lote) {
      var ticketsDisp = state.MAESTRA_TICKETS.filter(function (t) {
        return t.cod_lote === lote.cod_lote && t.estado_ticket === "D";
      });
      return {
        lote: lote,
        coincide_fecha: !!targetFecha,
        tickets_disponibles: ticketsDisp
      };
    });
  }

  function getQuote(params) {
    var tipoDoc = String(params.tipo_doc || "01").trim();
    var codCliente = String(params.cod_cliente || "").trim();
    var fechaDeseada = normalizeDateInput(params.fecha_deseada || "");
    var codServ = String(params.cod_serv || "").trim();
    var nroSerie = String(params.nro_serie || "").trim().toUpperCase();
    var codFamilia = String(params.cod_familia || "CEL").trim().toUpperCase();

    var docErr = validateVentaDocument(tipoDoc, codCliente);
    if (docErr) return { ok: false, error: docErr };
    if (fechaDeseada) {
      var dateErr = validateFutureDateLima(fechaDeseada);
      if (dateErr) return { ok: false, error: dateErr };
    }

    var isClienteSession = !!(currentSession && currentSession.role === "cliente");
    var ownerTipo = isClienteSession ? currentSession.tipo_doc : tipoDoc;
    var ownerCli = isClienteSession ? currentSession.cod_cliente : codCliente;

    var clientInfo = getClientRegisteredAssets(state, ownerTipo, ownerCli);
    var clienteExistente = clientInfo.cliente;
    var esFiel = clientInfo.esFiel;
    var activosCliente = clientInfo.activos;

    if (!nroSerie) {
      return { ok: false, error: "Debes seleccionar o ingresar el número de serie del equipo para cotizar." };
    }

    var assetAny = findAnyAssetBySerial(state, nroSerie);
    if (assetAny && (assetAny.tipo_doc !== ownerTipo || assetAny.cod_cliente !== ownerCli)) {
      return { ok: false, error: "Acceso restringido: el número de serie " + nroSerie + " pertenece a otra cuenta." };
    }
    var lastMovQuoteMap = getLastTicketMovementMap(state);
    var movAjeno = Object.keys(lastMovQuoteMap).some(function (k) {
      var m = lastMovQuoteMap[k];
      return m && m.estado_trx !== "A" && String(m.nro_serie || "").toUpperCase() === nroSerie &&
        (m.tipo_doc !== ownerTipo || m.cod_cliente !== ownerCli);
    });
    if (movAjeno) {
      return { ok: false, error: "Acceso restringido: el número de serie " + nroSerie + " pertenece a otra cuenta." };
    }

    var serieElegida = nroSerie;
    var familiaElegida = codFamilia || "CEL";
    var activoSeleccionado = activosCliente.find(function (a) { return String(a.nro_serie || "").toUpperCase() === serieElegida; }) || null;

    if (activoSeleccionado) {
      serieElegida = activoSeleccionado.nro_serie;
      familiaElegida = activoSeleccionado.cod_familia;
    } else if (isClienteSession) {
      return {
        ok: false,
        error: "El equipo " + serieElegida + " aún no está registrado. Usa «Registrar equipo» para guardar su categoría antes de cotizar."
      };
    }

    var reglaPrev = state.CATALOGO_REGLAS.find(function (r) { return r.cod_regla === "RGL-PREV"; });
    var recomendaciones = [];
    if (esFiel && activoSeleccionado && reglaPrev && activoSeleccionado.cod_familia === "CEL") {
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

    if (!codServ) {
      return { ok: false, error: "Selecciona un servicio compatible con la categoría del equipo." };
    }
    var servicio = getServiceByCode(state, codServ);
    if (!servicio) return { ok: false, error: "Servicio no encontrado en el catálogo." };
    if (servicio.estado !== "A") {
      return { ok: false, error: "El servicio " + servicio.cod_serv + " está inactivo y no admite nuevas cotizaciones." };
    }
    if (servicio.cod_familia && familiaElegida && servicio.cod_familia !== familiaElegida) {
      return {
        ok: false,
        error: "El servicio elegido no corresponde a la categoría " + getFamilyName(state, familiaElegida) + ". Elige un servicio compatible."
      };
    }

    var lotesConTickets = getAvailableLotsForService(servicio.cod_serv, fechaDeseada);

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
        owner_tipo_doc: ownerTipo,
        owner_cod_cliente: ownerCli,
        categoria: esFiel ? "F" : "N",
        cliente_registrado: !!clienteExistente,
        cliente: clienteExistente || {
          tipo_doc: ownerTipo,
          cod_cliente: ownerCli,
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
        sin_fecha: !fechaDeseada,
        servicio: servicio,
        coincidencia_exacta: lotesConTickets.length > 0,
        lotes_disponibles: lotesConTickets,
        firma: firma
      }
    };
  }

  function reserveTicket(params) {
    var codCanal = String((params && params.cod_canal) || WEB_CANAL_CODE).trim() || WEB_CANAL_CODE;
    var codLote = String(params.cod_lote || "").trim();
    var tipoDoc = String(params.tipo_doc || "01").trim();
    var codCliente = String(params.cod_cliente || "").trim();
    var nroSerie = String(params.nro_serie || "").trim().toUpperCase();
    var fechaDeseadaParam = normalizeDateInput(params.fecha_deseada || "");
    var codServParam = String(params.cod_serv || "").trim();

    var docErr = validateVentaDocument(tipoDoc, codCliente);
    if (docErr) return { ok: false, error: docErr };
    if (fechaDeseadaParam) {
      var dateErr = validateFutureDateLima(fechaDeseadaParam);
      if (dateErr) return { ok: false, error: dateErr };
    }
    if (!nroSerie) return { ok: false, error: "Debes elegir el número de serie del equipo para reservar." };

    var isClienteSession = !!(currentSession && currentSession.role === "cliente");
    var ownerTipo = isClienteSession ? currentSession.tipo_doc : tipoDoc;
    var ownerCli = isClienteSession ? currentSession.cod_cliente : codCliente;

    if (isClienteSession && !isClientOwnedAsset(state, ownerTipo, ownerCli, nroSerie)) {
      return { ok: false, error: "Acceso restringido: el equipo " + nroSerie + " no está registrado en tu cuenta." };
    }

    return commitTransaction(function (draft) {
      var filaLibre = getNextFreeCorrelative(draft, codCanal);
      if (!filaLibre) {
        return {
          ok: false,
          error: "No hay correlativos libres disponibles para registrar la reserva."
        };
      }

      var lote = draft.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === codLote; });
      if (!lote) return { ok: false, error: "El turno seleccionado ya no está disponible. Vuelve a cotizar." };
      var loteDateErr = validateFutureDateLima(lote.fecha);
      if (loteDateErr) return { ok: false, error: loteDateErr };
      if (fechaDeseadaParam && lote.fecha !== fechaDeseadaParam) {
        return { ok: false, error: "El horario elegido no corresponde a la fecha deseada. Vuelve a cotizar." };
      }
      if (codServParam && lote.cod_serv !== codServParam) {
        return { ok: false, error: "El horario elegido no corresponde al servicio seleccionado. Vuelve a cotizar." };
      }
      if (lote.tot_disp <= 0) {
        return { ok: false, error: "El horario seleccionado ya no tiene cupos disponibles. Vuelve a cotizar para verificar turnos." };
      }

      var ticket = draft.MAESTRA_TICKETS.find(function (t) {
        return t.cod_lote === codLote && t.estado_ticket === "D";
      });
      if (!ticket) {
        return { ok: false, error: "El horario seleccionado ya no está disponible. Vuelve a cotizar para verificar turnos." };
      }

      var srv = getServiceByCode(draft, lote.cod_serv);
      var tarifa = srv ? srv.tarifa : 0;
      var codVenta = global.DEMO_META.fechaDemo + String(draft.secuenciaVenta).padStart(7, "0");
      draft.secuenciaVenta += 1;

      ticket.estado_ticket = "R";

      lote.tot_disp -= 1;
      lote.tot_res += 1;
      if (lote.tot_disp === 0) lote.estado_lote = "G";

      filaLibre.cod_venta = codVenta;
      filaLibre.tipo_doc = ownerTipo;
      filaLibre.cod_cliente = ownerCli;
      filaLibre.doc_operacion_tipo = tipoDoc;
      filaLibre.doc_operacion_nro = codCliente;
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
    var codCanal = String((params && params.cod_canal) || WEB_CANAL_CODE).trim() || WEB_CANAL_CODE;
    var codTicket = String(params.cod_ticket || "").trim();

    return commitTransaction(function (draft) {
      var ticket = draft.MAESTRA_TICKETS.find(function (t) { return t.cod_ticket === codTicket; });
      if (!ticket) return { ok: false, error: "Ticket " + codTicket + " no encontrado." };
      if (ticket.estado_ticket !== "R") {
        return {
          ok: false,
          error: (ticket.estado_ticket === "V" || ticket.estado_ticket === "E")
            ? ("El ticket " + ticket.cod_ticket + " ya fue pagado y cuenta con comprobante registrado.")
            : ("Solo se puede pagar una reserva pendiente de pago (estado R). Estado actual: " + ticket.estado_ticket + ".")
        };
      }

      var filaLibre = getNextFreeCorrelative(draft, codCanal);
      if (!filaLibre) {
        return {
          ok: false,
          error: "Se agotaron los correlativos libres disponibles en bitácora. Pago no aplicado."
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
      if (!commInfo.activo || !commInfo.cod_cliente || !commInfo.nro_serie || !commInfo.ultimo_mov || commInfo.ultimo_mov.estado_trx !== "R") {
        return { ok: false, error: "No existe reserva pendiente de pago vigente en BITACORA_MOV_CANAL para el ticket " + ticket.cod_ticket + "." };
      }
      if (currentSession && currentSession.role === "cliente" &&
        (commInfo.tipo_doc !== currentSession.tipo_doc || commInfo.cod_cliente !== currentSession.cod_cliente)) {
        return { ok: false, error: "Acceso restringido: el ticket " + ticket.cod_ticket + " no pertenece a tu cuenta." };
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
        cod_lote: lote.cod_lote,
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
    var codCanal = String((params && params.cod_canal) || WEB_CANAL_CODE).trim() || WEB_CANAL_CODE;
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
      if (currentSession && currentSession.role === "cliente") {
        if (!commInfo.activo || commInfo.tipo_doc !== currentSession.tipo_doc || commInfo.cod_cliente !== currentSession.cod_cliente) {
          return { ok: false, error: "Acceso restringido: el ticket " + ticket.cod_ticket + " no pertenece a tu cuenta." };
        }
        if (ticket.estado_ticket !== "R") {
          return {
            ok: false,
            error: "Solo puedes anular tus reservas pendientes de pago (estado R). El ticket " + ticket.cod_ticket + " ya fue pagado."
          };
        }
      }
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
          error: "Se agotaron los correlativos libres disponibles en bitácora. Anulación no aplicada."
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
  // Posición Consolidada del Cliente (SUP_CONSULTA_CRITICA_CLIENTE + delta del día)
  // ============================================================================

  function hasUnresolvedActionFailureList(acciones) {
    if (!Array.isArray(acciones) || acciones.length === 0) return false;
    for (var i = 0; i < acciones.length; i++) {
      if (acciones[i].estado_accion !== "F") continue;
      var baseA = String(acciones[i].cod_accion || "").replace(/R\d*$/, "");
      var prrA = parseInt(acciones[i].prr, 10) || 0;
      var resolved = false;
      for (var j = 0; j < acciones.length; j++) {
        var baseB = String(acciones[j].cod_accion || "").replace(/R\d*$/, "");
        var prrB = parseInt(acciones[j].prr, 10) || 0;
        if (baseB === baseA && acciones[j].estado_accion === "R" && prrB > prrA) {
          resolved = true;
          break;
        }
      }
      if (!resolved) return true;
    }
    return false;
  }

  function resolveSupTicketPhaseAndState(srcState, ticket, cuenta, acciones, sensores, srv, fallbackFecha, canalEstado) {
    var prot = srv ? getProtocolByCode(srcState, srv.cod_protocolo) : null;
    var ultAcc = acciones && acciones.length ? acciones[acciones.length - 1] : null;
    var ultSen = sensores && sensores.length ? sensores[sensores.length - 1] : null;
    var closed = (ticket && ticket.estado_ticket === "E") || (cuenta && cuenta.estado_mto === "C");
    var hasFail = !closed && (
      hasUnresolvedActionFailureList(acciones) ||
      (ultSen && ultSen.estado_lectura === "A") ||
      !!(ticket && ticket.falla_adicional)
    );

    var faseEvt = 0;
    var estOp = "R";
    var fecEvt = fallbackFecha || "0";

    if (closed) {
      faseEvt = 6;
      estOp = "C";
      fecEvt = ultAcc ? String(ultAcc.fec_hora_fin).slice(0, 8) : ((cuenta && cuenta.fec_mto) || (ticket && ticket.fecha) || fecEvt);
    } else if (hasFail) {
      estOp = "F";
      fecEvt = ultAcc ? String(ultAcc.fec_hora_fin).slice(0, 8) : ((cuenta && cuenta.fec_mto) || fecEvt);
      if (ultAcc && prot && Array.isArray(prot.etapas)) {
        var idxF = prot.etapas.findIndex(function (et) { return et.cod_accion === String(ultAcc.cod_accion).replace(/R\d*$/, ""); });
        faseEvt = idxF >= 0 ? Math.min(5, idxF + 1) : 1;
      } else {
        faseEvt = 1;
      }
    } else if (acciones && acciones.length > 0) {
      estOp = "R";
      fecEvt = String(ultAcc.fec_hora_fin).slice(0, 8) || fecEvt;
      if (prot && Array.isArray(prot.etapas)) {
        var idxE = prot.etapas.findIndex(function (et) { return et.cod_accion === String(ultAcc.cod_accion).replace(/R\d*$/, ""); });
        faseEvt = idxE >= 0 ? Math.min(5, idxE + 1) : Math.min(5, acciones.length);
      } else {
        faseEvt = Math.min(5, acciones.length);
      }
    } else if (canalEstado === "V" || (ticket && ticket.estado_ticket === "V")) {
      estOp = "V";
      faseEvt = 0;
    } else {
      estOp = "R";
      faseEvt = 0;
    }

    return { fec_evt: fecEvt || "0", fase_evt: faseEvt, estado_op: estOp, closed: closed };
  }

  function projectSupRecordWithDelta(srcState, baseRec, watermark, maxFechaYmd) {
    var src = srcState || state;
    var wm = watermark || { fec_corte: "20261024", max_corr_num: 0, max_prr_accion: 0, max_prr_monitoreo: 0, ticket_states: {} };
    var wmTickets = wm.ticket_states || {};
    var fecCorte = String(wm.fec_corte || "");
    var maxCorr = Number(wm.max_corr_num || 0);
    var maxPrrAcc = Number(wm.max_prr_accion || 0);
    var maxPrrMon = Number(wm.max_prr_monitoreo || 0);

    var rec = clone(baseRec);
    var tipoDoc = rec.tipo_doc;
    var codCliente = rec.cod_cliente;
    var nextTicketStates = clone(wmTickets);
    var ajustesAplicados = 0;
    var movimientosClienteDia = [];

    // Sincronizar activos vigentes en MAESTRA_ACTIVOS (sin perder los consolidados)
    var actBySerie = {};
    for (var ai = 0; ai < rec.activos.length; ai++) {
      var ax = rec.activos[ai];
      var ma = (src.MAESTRA_ACTIVOS || []).find(function (m) {
        return m.estado !== "I" && String(m.nro_serie || "").toUpperCase() === String(ax.nro_serie || "").toUpperCase();
      });
      if (ma) ax.metrica_acum = Number(ma.metrica_acum || 0);
      actBySerie[String(ax.nro_serie || "").toUpperCase()] = ax;
    }
    var cliAssetsNow = (src.MAESTRA_ACTIVOS || []).filter(function (a) {
      return a.estado !== "I" && a.tipo_doc === tipoDoc && a.cod_cliente === codCliente;
    });
    for (var cai = 0; cai < cliAssetsNow.length; cai++) {
      var ca = cliAssetsNow[cai];
      var sKeyNow = String(ca.nro_serie || "").toUpperCase();
      if (!actBySerie[sKeyNow]) {
        var famObj = (src.CATALOGO_FAMILIAS || []).find(function (f) { return f.cod_familia === ca.cod_familia; });
        var nuevoActSup = {
          nro_serie: ca.nro_serie,
          nom_familia: famObj ? famObj.nom_familia : ca.cod_familia,
          metrica_acum: Number(ca.metrica_acum || 0),
          fec_ult_mto: ca.fec_ult_mto || "0",
          tot_mto_realiz: 0,
          tot_mto_pend: 0,
          tot_fallas_hist: 0,
          cod_ticket_act: "0",
          desc_serv_act: " ",
          ult_fec_evt: "0",
          ult_fase_evt: 0,
          ult_estado_op: " ",
          situacion_act: "O"
        };
        rec.activos.push(nuevoActSup);
        actBySerie[sKeyNow] = nuevoActSup;
        ajustesAplicados += 1;
      }
    }
    rec.cant_activos = rec.activos.length;

    // Construir ciclos cronológicos de BITACORA_MOV_CANAL
    var movsValid = (src.BITACORA_MOV_CANAL || [])
      .filter(function (m) {
        if (!m || m.estado_trx === "L" || !m.cod_lote || !m.cod_ticket) return false;
        if (maxFechaYmd && m.fec_mov && m.fec_mov > maxFechaYmd) return false;
        return true;
      })
      .slice()
      .sort(compareCanalMovements);

    var openCycleByKey = {};
    var seqByKey = {};
    var cyclesAll = [];
    for (var mi = 0; mi < movsValid.length; mi++) {
      var mv = movsValid[mi];
      var tKey = mv.cod_lote + "|" + mv.cod_ticket;
      var corrNum = parseInt(mv.corr, 10) || 0;
      var cy = openCycleByKey[tKey];
      if (!cy || mv.estado_trx === "R") {
        seqByKey[tKey] = (seqByKey[tKey] || 0) + 1;
        cy = {
          key: tKey,
          cycle_key: tKey + "#" + seqByKey[tKey],
          cod_lote: mv.cod_lote,
          cod_ticket: mv.cod_ticket,
          tipo_doc: mv.tipo_doc,
          cod_cliente: mv.cod_cliente,
          nro_serie: mv.nro_serie,
          cod_serv: mv.cod_serv,
          first_fec: mv.fec_mov || "",
          last_fec: mv.fec_mov || "",
          last_estado: mv.estado_trx,
          mto_operac: mv.mto_operac !== null && mv.mto_operac !== undefined ? Number(mv.mto_operac) : 0,
          movs: [mv],
          has_post_wm_mov: (mv.fec_mov > fecCorte) || (mv.fec_mov === fecCorte && corrNum > maxCorr)
        };
        cyclesAll.push(cy);
        openCycleByKey[tKey] = cy;
      } else {
        cy.last_fec = mv.fec_mov || cy.last_fec;
        cy.last_estado = mv.estado_trx;
        if (mv.mto_operac !== null && mv.mto_operac !== undefined) {
          cy.mto_operac = Number(mv.mto_operac);
        }
        cy.movs.push(mv);
        if ((mv.fec_mov > fecCorte) || (mv.fec_mov === fecCorte && corrNum > maxCorr)) {
          cy.has_post_wm_mov = true;
        }
        if (mv.estado_trx === "A") {
          delete openCycleByKey[tKey];
        }
      }
      if (mv.tipo_doc === tipoDoc && mv.cod_cliente === codCliente &&
        ((mv.fec_mov > fecCorte) || (mv.fec_mov === fecCorte && corrNum > maxCorr))) {
        movimientosClienteDia.push(mv);
      }
    }

    var activeEventByAsset = {};
    var assetHadCancellation = {};
    var activeCycleTicketKeys = {};

    function applyTicketDelta(stateKey, serieStr, currentMetrics, currentEvt, hadPostWmActivity) {
      var prev = wmTickets[stateKey] || {
        estado_corte: "NONE",
        mto_incluido: 0,
        pend_incluido: 0,
        rlz_incluido: 0,
        anu_incluido: 0,
        fallas_incluido: 0
      };

      var dRlz = currentMetrics.rlz - (prev.rlz_incluido || 0);
      var dPend = currentMetrics.pend - (prev.pend_incluido || 0);
      var dAnu = currentMetrics.anu - (prev.anu_incluido || 0);
      var dMto = Number((currentMetrics.mto - (prev.mto_incluido || 0)).toFixed(2));
      var dFallas = currentMetrics.fallas - (prev.fallas_incluido || 0);

      var changed = (dRlz !== 0 || dPend !== 0 || dAnu !== 0 || dMto !== 0 || dFallas !== 0 || hadPostWmActivity || prev.estado_corte !== currentMetrics.estado_actual);
      if (changed) {
        ajustesAplicados += 1;
        rec.nro_total_serv_rlz = Math.max(0, rec.nro_total_serv_rlz + dRlz);
        rec.nro_total_serv_pend = Math.max(0, rec.nro_total_serv_pend + dPend);
        rec.nro_total_serv_anu = Math.max(0, rec.nro_total_serv_anu + dAnu);
        rec.monto_total = Number(Math.max(0, rec.monto_total + dMto).toFixed(2));

        var actTarget = serieStr ? actBySerie[serieStr] : null;
        if (actTarget) {
          actTarget.tot_mto_realiz = Math.max(0, actTarget.tot_mto_realiz + dRlz);
          actTarget.tot_mto_pend = Math.max(0, actTarget.tot_mto_pend + dPend);
          actTarget.tot_fallas_hist = Math.max(0, actTarget.tot_fallas_hist + dFallas);
          if (currentMetrics.closed && currentEvt && currentEvt.fec_evt && currentEvt.fec_evt !== "0") {
            if (!actTarget.fec_ult_mto || actTarget.fec_ult_mto === "0" || currentEvt.fec_evt > actTarget.fec_ult_mto) {
              actTarget.fec_ult_mto = currentEvt.fec_evt;
            }
          }
        }
      }

      if (serieStr) {
        if (currentMetrics.estado_actual === "A") {
          assetHadCancellation[serieStr] = true;
        } else if (currentEvt) {
          if (!activeEventByAsset[serieStr]) activeEventByAsset[serieStr] = [];
          activeEventByAsset[serieStr].push(currentEvt);
        }
      }

      nextTicketStates[stateKey] = {
        estado_corte: currentMetrics.estado_actual,
        mto_incluido: currentMetrics.mto,
        pend_incluido: currentMetrics.pend,
        rlz_incluido: currentMetrics.rlz,
        anu_incluido: currentMetrics.anu,
        fallas_incluido: currentMetrics.fallas,
        nro_serie: serieStr,
        tipo_doc: tipoDoc,
        cod_cliente: codCliente
      };
    }

    // 1) Evaluar todos los ciclos de canal del cliente
    for (var cyi = 0; cyi < cyclesAll.length; cyi++) {
      var cyObj = cyclesAll[cyi];
      if (cyObj.tipo_doc !== tipoDoc || cyObj.cod_cliente !== codCliente) continue;
      if (cyObj.last_estado !== "A") {
        activeCycleTicketKeys[cyObj.key] = true;
      }

      var serieUp = String(cyObj.nro_serie || "").toUpperCase();
      var tkObj = (src.MAESTRA_TICKETS || []).find(function (t) {
        return t.cod_lote === cyObj.cod_lote && t.cod_ticket === cyObj.cod_ticket;
      }) || null;
      var ctaObj = cyObj.last_estado !== "A" ? getCuentaByTicket(src, cyObj.cod_lote, cyObj.cod_ticket) : null;
      if (ctaObj && ctaObj.estado_mto === "X") ctaObj = null;

      var accList = ctaObj ? (src.BITACORA_ACCIONES_MTO || []).filter(function (a) {
        if (a.cod_cta_mto !== ctaObj.cod_cta_mto) return false;
        if (maxFechaYmd && String(a.fec_hora_fin || "").slice(0, 8) > maxFechaYmd) return false;
        return true;
      }) : [];
      var senList = ctaObj ? (src.BITACORA_MONITOREO_SENSORES || []).filter(function (s) {
        if (s.cod_cta_mto !== ctaObj.cod_cta_mto) return false;
        if (maxFechaYmd && String(s.fec_hora_lect || "").slice(0, 8) > maxFechaYmd) return false;
        return true;
      }) : [];

      var hasPostAcc = accList.some(function (a) {
        var fA = String(a.fec_hora_fin || "").slice(0, 8);
        return (parseInt(a.prr, 10) || 0) > maxPrrAcc || (fA && fA > fecCorte);
      });
      var hasPostSen = senList.some(function (s) {
        var fS = String(s.fec_hora_lect || "").slice(0, 8);
        return (parseInt(s.prr, 10) || 0) > maxPrrMon || (fS && fS > fecCorte);
      });

      var loteObj = (src.MAESTRA_LOTE_TICKETS || []).find(function (l) { return l.cod_lote === cyObj.cod_lote; });
      var srvObj = getServiceByCode(src, loteObj ? loteObj.cod_serv : cyObj.cod_serv);
      var descSrv = srvObj ? srvObj.desc_serv : " ";

      var rlzC = 0;
      var pendC = 0;
      var anuC = 0;
      var mtoC = 0;
      var fallasC = 0;
      var estadoActual = cyObj.last_estado;
      var evtObj = null;
      var isClosed = false;

      if (cyObj.last_estado === "A") {
        anuC = 1;
      } else if (cyObj.last_estado === "R") {
        pendC = 1;
        evtObj = {
          cod_ticket: cyObj.cod_ticket,
          desc_serv: descSrv,
          fec_evt: cyObj.last_fec || "0",
          fase_evt: 0,
          estado_op: "R",
          active: true
        };
      } else if (cyObj.last_estado === "V") {
        var repMto = ctaObj ? Number(ctaObj.mto_repuestos || 0) : 0;
        mtoC = cyObj.mto_operac + repMto;
        fallasC = accList.filter(function (a) { return a.estado_accion === "F"; }).length + (tkObj && tkObj.falla_adicional ? 1 : 0);
        var resolved = resolveSupTicketPhaseAndState(src, tkObj, ctaObj, accList, senList, srvObj, cyObj.last_fec, "V");
        isClosed = resolved.closed;
        if (isClosed) {
          rlzC = 1;
          estadoActual = "E";
        } else {
          pendC = 1;
        }
        evtObj = {
          cod_ticket: cyObj.cod_ticket,
          desc_serv: descSrv,
          fec_evt: resolved.fec_evt,
          fase_evt: resolved.fase_evt,
          estado_op: resolved.estado_op,
          active: true
        };
      }

      applyTicketDelta(
        cyObj.cycle_key,
        serieUp,
        {
          estado_actual: estadoActual,
          rlz: rlzC,
          pend: pendC,
          anu: anuC,
          mto: mtoC,
          fallas: fallasC,
          closed: isClosed
        },
        evtObj,
        cyObj.has_post_wm_mov || hasPostAcc || hasPostSen
      );
    }

    // 2) Evaluar cuentas semilla sin ciclo de canal (#0, ej. 1000000107 / 1000000109 y sus eventos/cierres del día)
    for (var cti = 0; cti < (src.CUENTA_MANTENIMIENTO || []).length; cti++) {
      var ctaS = src.CUENTA_MANTENIMIENTO[cti];
      if (ctaS.estado_mto === "X") continue;
      var sUp = String(ctaS.nro_serie || "").toUpperCase();
      if (!actBySerie[sUp]) continue;
      var tkKeyS = ctaS.cod_lote + "|" + ctaS.cod_ticket;
      if (activeCycleTicketKeys[tkKeyS]) continue;

      var tkS = (src.MAESTRA_TICKETS || []).find(function (t) {
        return t.cod_lote === ctaS.cod_lote && t.cod_ticket === ctaS.cod_ticket;
      }) || null;
      var fecRefS = String(ctaS.fec_mto || (tkS ? tkS.fecha : "") || "");
      if (maxFechaYmd && fecRefS && fecRefS > maxFechaYmd) continue;

      var accS = (src.BITACORA_ACCIONES_MTO || []).filter(function (a) {
        if (a.cod_cta_mto !== ctaS.cod_cta_mto) return false;
        if (maxFechaYmd && String(a.fec_hora_fin || "").slice(0, 8) > maxFechaYmd) return false;
        return true;
      });
      var senS = (src.BITACORA_MONITOREO_SENSORES || []).filter(function (s) {
        if (s.cod_cta_mto !== ctaS.cod_cta_mto) return false;
        if (maxFechaYmd && String(s.fec_hora_lect || "").slice(0, 8) > maxFechaYmd) return false;
        return true;
      });

      var hasPostAccS = accS.some(function (a) {
        var fA = String(a.fec_hora_fin || "").slice(0, 8);
        return (parseInt(a.prr, 10) || 0) > maxPrrAcc || (fA && fA > fecCorte);
      });
      var hasPostSenS = senS.some(function (s) {
        var fS = String(s.fec_hora_lect || "").slice(0, 8);
        return (parseInt(s.prr, 10) || 0) > maxPrrMon || (fS && fS > fecCorte);
      });

      var stateKeyS = tkKeyS + "#0";
      var prevS = wmTickets[stateKeyS];
      if (!prevS && (!fecRefS || fecRefS <= fecCorte)) continue;

      var loteS = (src.MAESTRA_LOTE_TICKETS || []).find(function (l) { return l.cod_lote === ctaS.cod_lote; });
      var srvS = loteS ? getServiceByCode(src, loteS.cod_serv) : null;
      var resS = resolveSupTicketPhaseAndState(src, tkS, ctaS, accS, senS, srvS, fecRefS, "V");
      var mtoS = (srvS ? Number(srvS.tarifa || 0) : 0) + Number(ctaS.mto_repuestos || 0);
      var fallasS = accS.filter(function (a) { return a.estado_accion === "F"; }).length + (tkS && tkS.falla_adicional ? 1 : 0);

      applyTicketDelta(
        stateKeyS,
        sUp,
        {
          estado_actual: resS.closed ? "E" : "V",
          rlz: resS.closed ? 1 : 0,
          pend: resS.closed ? 0 : 1,
          anu: 0,
          mto: mtoS,
          fallas: fallasS,
          closed: resS.closed
        },
        {
          cod_ticket: ctaS.cod_ticket,
          desc_serv: srvS ? srvS.desc_serv : " ",
          fec_evt: resS.fec_evt,
          fase_evt: resS.fase_evt,
          estado_op: resS.estado_op,
          active: true
        },
        !prevS || hasPostAccS || hasPostSenS
      );
    }

    // 3) Actualizar último evento / fase / situación de cada activo afectado y del cliente
    for (var rx = 0; rx < rec.activos.length; rx++) {
      var actFinal = rec.activos[rx];
      var serKey = String(actFinal.nro_serie || "").toUpperCase();
      var evList = activeEventByAsset[serKey] || [];
      if (evList.length > 0) {
        evList.sort(function (a, b) {
          if (a.fec_evt !== b.fec_evt) return a.fec_evt < b.fec_evt ? 1 : -1;
          return String(b.cod_ticket).localeCompare(String(a.cod_ticket));
        });
        var bestEvt = evList[0];
        var shouldReplace = !actFinal.cod_ticket_act || actFinal.cod_ticket_act === "0" ||
          assetHadCancellation[serKey] ||
          bestEvt.fec_evt >= actFinal.ult_fec_evt;
        if (shouldReplace) {
          actFinal.cod_ticket_act = bestEvt.cod_ticket;
          actFinal.desc_serv_act = bestEvt.desc_serv || " ";
          actFinal.ult_fec_evt = bestEvt.fec_evt || "0";
          actFinal.ult_fase_evt = bestEvt.fase_evt;
          actFinal.ult_estado_op = bestEvt.estado_op;
        }
      } else if (assetHadCancellation[serKey]) {
        actFinal.cod_ticket_act = "0";
        actFinal.desc_serv_act = " ";
        actFinal.ult_fec_evt = "0";
        actFinal.ult_fase_evt = 0;
        actFinal.ult_estado_op = " ";
      }

      actFinal.situacion_act = (
        actFinal.ult_estado_op === "F" ||
        actFinal.tot_mto_pend > 0 ||
        actFinal.ult_estado_op === "R" ||
        actFinal.ult_estado_op === "V"
      ) ? "A" : "O";
    }

    rec.situacion_cli = (
      rec.nro_total_serv_pend > 0 ||
      rec.activos.some(function (ax2) { return ax2.situacion_act === "A"; })
    ) ? "A" : "O";

    return {
      registro: rec,
      nextTicketStates: nextTicketStates,
      ajustes_dia_aplicados: ajustesAplicados,
      movimientos_dia: movimientosClienteDia
    };
  }

  function getConsolidatedClientPosition(params) {
    var p = params || {};
    var tipoDoc = String(p.tipo_doc || "01").trim();
    var codCliente = String(p.cod_cliente || "").trim();

    if (currentSession && currentSession.role === "cliente") {
      if (p.cod_cliente !== undefined && (tipoDoc !== currentSession.tipo_doc || codCliente !== currentSession.cod_cliente)) {
        return { ok: false, error: "Acceso restringido: solo puedes consultar la posición consolidada de tu propia cuenta." };
      }
      tipoDoc = currentSession.tipo_doc;
      codCliente = currentSession.cod_cliente;
    } else {
      var docErr = validateDocument(tipoDoc, codCliente);
      if (docErr) return { ok: false, error: docErr };
    }

    var sup = state.SUP_CONSULTA_CRITICA_CLIENTE;
    if (!sup || !sup.byKey) {
      return { ok: false, error: "La tabla suplementaria SUP_CONSULTA_CRITICA_CLIENTE no está inicializada." };
    }

    var pk = typeof global.buildSupConsultaKey === "function"
      ? global.buildSupConsultaKey(tipoDoc, codCliente)
      : (String(tipoDoc).padStart(2, "0") + "|" + codCliente);

    var baseRec = sup.byKey[pk];
    if (!baseRec) {
      return { ok: false, error: "No existe registro consolidado para el documento " + tipoDoc + "-" + codCliente + "." };
    }

    var projected = projectSupRecordWithDelta(state, baseRec, sup.watermark, null);
    var pos = projected.registro;
    var totalSolic = Number(pos.nro_total_serv_rlz || 0) + Number(pos.nro_total_serv_pend || 0) + Number(pos.nro_total_serv_anu || 0);

    return {
      ok: true,
      consulta_indexada_pk: pk,
      meta_fisica: sup.meta_fisica || global.SUP_CONSULTA_CRITICA_META || null,
      posicion: pos,
      total_solicitados: totalSolic,
      ajustes_dia_aplicados: projected.ajustes_dia_aplicados,
      movimientos_dia: projected.movimientos_dia
    };
  }

  function regenerateConsolidatedCutoff(params) {
    var fecCorte = normalizeDateInput((params && params.fec_corte) || global.DEMO_META.fechaDemo);
    if (!/^\d{8}$/.test(fecCorte)) {
      return { ok: false, error: "Ingresa una fecha de corte válida en formato DD/MM/AAAA o YYYYMMDD." };
    }

    return commitTransaction(function (draft) {
      if (!draft.SUP_CONSULTA_CRITICA_CLIENTE || !draft.SUP_CONSULTA_CRITICA_CLIENTE.byKey) {
        draft.SUP_CONSULTA_CRITICA_CLIENTE = global.buildSupConsultaSnapshot(draft, fecCorte);
      }

      var prevSup = draft.SUP_CONSULTA_CRITICA_CLIENTE;
      var prevWm = prevSup.watermark || { fec_corte: fecCorte, max_corr_num: 0, max_prr_accion: 0, max_prr_monitoreo: 0, ticket_states: {} };
      var newByKey = {};
      var newKeys = [];
      var mergedTicketStates = clone(prevWm.ticket_states || {});

      for (var ci = 0; ci < (draft.MAESTRA_CLIENTES || []).length; ci++) {
        var cli = draft.MAESTRA_CLIENTES[ci];
        var pk = typeof global.buildSupConsultaKey === "function"
          ? global.buildSupConsultaKey(cli.tipo_doc, cli.cod_cliente)
          : (String(cli.tipo_doc).padStart(2, "0") + "|" + cli.cod_cliente);

        var baseRec = prevSup.byKey[pk];
        var proj;
        if (!baseRec) {
          var coldSnap = global.buildSupConsultaSnapshot(draft, fecCorte);
          baseRec = coldSnap.byKey[pk];
          proj = {
            registro: clone(baseRec),
            nextTicketStates: coldSnap.watermark.ticket_states
          };
        } else {
          proj = projectSupRecordWithDelta(draft, baseRec, prevWm, fecCorte);
        }

        var reg = proj.registro;
        reg.fec_corte = fecCorte;
        newByKey[pk] = reg;
        newKeys.push(pk);

        Object.keys(proj.nextTicketStates || {}).forEach(function (tkKey) {
          mergedTicketStates[tkKey] = proj.nextTicketStates[tkKey];
        });

        // Sincronizar acumulados en MAESTRA_CLIENTES y MAESTRA_ACTIVOS al cierre nocturno
        cli.monto_total = reg.monto_total;
        cli.monto_total_actual = reg.monto_total;
        cli.nro_total_serv_rlz = reg.nro_total_serv_rlz;
        cli.nro_total_serv_pend = reg.nro_total_serv_pend;
        cli.nro_total_serv_anu = reg.nro_total_serv_anu;
        cli.nro_total_serv_solic = reg.nro_total_serv_rlz + reg.nro_total_serv_pend + reg.nro_total_serv_anu;
        cli.fec_ult_act = fecCorte;

        for (var ai = 0; ai < reg.activos.length; ai++) {
          var ax = reg.activos[ai];
          var ma = (draft.MAESTRA_ACTIVOS || []).find(function (m) {
            return String(m.nro_serie || "").toUpperCase() === String(ax.nro_serie || "").toUpperCase();
          });
          if (ma) {
            ma.tot_mto_realiz = ax.tot_mto_realiz;
            ma.tot_mto_pend = ax.tot_mto_pend;
            ma.tot_fallas_hist = ax.tot_fallas_hist;
            if (ax.fec_ult_mto && ax.fec_ult_mto !== "0") ma.fec_ult_mto = ax.fec_ult_mto;
          }
        }
      }

      var maxCorrAll = Number(prevWm.max_corr_num || 0);
      for (var mi = 0; mi < (draft.BITACORA_MOV_CANAL || []).length; mi++) {
        var mv = draft.BITACORA_MOV_CANAL[mi];
        if (mv && mv.estado_trx !== "L" && (!mv.fec_mov || mv.fec_mov <= fecCorte)) {
          maxCorrAll = Math.max(maxCorrAll, parseInt(mv.corr, 10) || 0);
        }
      }
      var maxPrrAccAll = Number(prevWm.max_prr_accion || 0);
      for (var aki = 0; aki < (draft.BITACORA_ACCIONES_MTO || []).length; aki++) {
        var ac = draft.BITACORA_ACCIONES_MTO[aki];
        var fAc = String(ac.fec_hora_fin || "").slice(0, 8);
        if (!fAc || fAc <= fecCorte) maxPrrAccAll = Math.max(maxPrrAccAll, parseInt(ac.prr, 10) || 0);
      }
      var maxPrrMonAll = Number(prevWm.max_prr_monitoreo || 0);
      for (var sni = 0; sni < (draft.BITACORA_MONITOREO_SENSORES || []).length; sni++) {
        var sn = draft.BITACORA_MONITOREO_SENSORES[sni];
        var fSn = String(sn.fec_hora_lect || "").slice(0, 8);
        if (!fSn || fSn <= fecCorte) maxPrrMonAll = Math.max(maxPrrMonAll, parseInt(sn.prr, 10) || 0);
      }

      draft.SUP_CONSULTA_CRITICA_CLIENTE = {
        fec_corte: fecCorte,
        meta_fisica: prevSup.meta_fisica || global.SUP_CONSULTA_CRITICA_META,
        watermark: {
          fec_corte: fecCorte,
          max_corr_num: maxCorrAll,
          max_prr_accion: maxPrrAccAll,
          max_prr_monitoreo: maxPrrMonAll,
          ticket_states: mergedTicketStates
        },
        keys: newKeys,
        byKey: newByKey
      };

      draft.ultimoCambioLive = {
        cod_lote: "LOAD",
        cod_ticket: fecCorte,
        evento: "Corte nocturno LOAD (" + formatDateDisplay(fecCorte) + ")"
      };

      return { ok: true, fec_corte: fecCorte, total_clientes: newKeys.length };
    });
  }

  function searchCritical(params) {
    var p = params || {};
    if (!p.modo || p.modo === "documento") {
      var resPos = getConsolidatedClientPosition(p);
      if (!resPos.ok) return resPos;
      return {
        ok: true,
        consulta: resPos
      };
    }
    return { ok: false, error: "La consulta consolidada se realiza por clave primaria (tipo y número de documento)." };
  }

  // ============================================================================
  // Indicadores Batch mensuales (solo lectura de históricos separados por periodo)
  // ============================================================================

  function evaluateTimeCompliance(duracionRealSeg, duracionMinCatalogo) {
    var realSeg = Number(duracionRealSeg || 0);
    var estSeg = Number(duracionMinCatalogo || 0) * 60;
    if (estSeg <= 0) return false;
    return realSeg <= estSeg;
  }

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
  // Datos para Mis servicios (Cliente) y Monitoreo de técnicos (Operario)
  // ============================================================================

  function formatShortDateTime(yyyymmdd, hhmmOr6) {
    var d = String(yyyymmdd || "").trim();
    var t = String(hhmmOr6 || "").trim();
    var datePart = /^\d{8}$/.test(d) ? (d.slice(6, 8) + "/" + d.slice(4, 6) + "/" + d.slice(2, 4)) : (d || "—");
    var timePart = /^\d{4,6}$/.test(t) ? (t.slice(0, 2) + ":" + t.slice(2, 4)) : "";
    return timePart ? (datePart + " " + timePart) : datePart;
  }

  function formatTimestampShort(ts17) {
    var s = String(ts17 || "").trim();
    if (/^\d{12,17}$/.test(s)) {
      return formatShortDateTime(s.slice(0, 8), s.slice(8, 12));
    }
    return s || "—";
  }

  function formatDurationMinSec(seg) {
    var total = Number(seg || 0);
    if (!total || total <= 0) return "Sin registrar";
    var min = Math.floor(total / 60);
    var rem = total % 60;
    if (min > 0 && rem === 0) return min + " min (" + total + " s)";
    if (min > 0) return min + " min " + rem + " s (" + total + " s)";
    return total + " s";
  }

  function getClientServicesData(tipoDoc, codCliente) {
    var tDoc = String(tipoDoc || "").trim();
    var cCli = String(codCliente || "").trim();
    var lastMovMap = getLastTicketMovementMap(state);
    var items = [];

    for (var i = 0; i < state.MAESTRA_TICKETS.length; i++) {
      var tk = state.MAESTRA_TICKETS[i];
      if (tk.estado_ticket !== "R" && tk.estado_ticket !== "V" && tk.estado_ticket !== "E") continue;
      var comm = getTicketCommercialInfo(state, tk.cod_lote, tk.cod_ticket, lastMovMap);
      if (!comm.activo || comm.tipo_doc !== tDoc || comm.cod_cliente !== cCli) continue;

      var lote = state.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === tk.cod_lote; }) || null;
      var srv = lote ? getServiceByCode(state, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(state, srv.cod_protocolo) : null;
      var cuenta = comm.cuenta || getCuentaByTicket(state, tk.cod_lote, tk.cod_ticket);
      var activo = state.MAESTRA_ACTIVOS.find(function (a) { return a.nro_serie === comm.nro_serie; }) || null;
      var isla = state.RECURSOS_ISLAS.find(function (is) { return is.cod_isla === tk.cod_isla; }) || null;
      var acciones = cuenta
        ? state.BITACORA_ACCIONES_MTO.filter(function (a) { return a.cod_cta_mto === cuenta.cod_cta_mto; })
        : [];
      var movsTicket = state.BITACORA_MOV_CANAL.filter(function (m) {
        return m && m.estado_trx !== "L" && m.cod_lote === tk.cod_lote && m.cod_ticket === tk.cod_ticket &&
          m.tipo_doc === tDoc && m.cod_cliente === cCli;
      }).slice().sort(compareCanalMovements);

      var status = cuenta ? computeProtocolStatus(state, cuenta, prot) : { completadas: [], pendientes: [], fallidas: [] };
      var totalEtapas = cuenta ? cuenta.tot_act_prog : (prot && prot.etapas ? prot.etapas.length : 0);
      var realizadas = cuenta ? cuenta.tot_act_realiz : 0;
      var iniciadoTaller = hasWorkshopActivity(state, cuenta);

      var grupo = "proceso";
      var estadoDetalle = "En proceso";
      var esperaIngreso = false;
      if (tk.estado_ticket === "R") {
        grupo = "reservas";
        estadoDetalle = "Reservado · pendiente de pago";
      } else if (tk.estado_ticket === "E") {
        grupo = "ejecutados";
        estadoDetalle = "Ejecutado";
      } else if (!iniciadoTaller) {
        grupo = "pagados";
        esperaIngreso = true;
        estadoDetalle = "Pendiente de ingreso a taller";
      } else {
        grupo = "proceso";
        estadoDetalle = "En proceso (" + realizadas + "/" + totalEtapas + " etapas)";
      }

      var horaEstimada = tk.hora_fin || "Por confirmar";
      if (srv && tk.hora_inicio) {
        horaEstimada = minutesToTime(timeToMinutes(tk.hora_inicio) + srv.duracion_min);
      }

      items.push({
        ticket: tk,
        lote: lote,
        servicio: srv,
        protocolo: prot,
        cuenta: cuenta,
        activo: activo,
        isla: isla,
        nro_serie: comm.nro_serie,
        acciones: acciones,
        movimientos: movsTicket,
        protocolStatus: status,
        totalEtapas: totalEtapas,
        realizadas: realizadas,
        hora_estimada: horaEstimada,
        grupo: grupo,
        esperaIngreso: esperaIngreso,
        estadoDetalle: estadoDetalle
      });
    }

    items.sort(function (a, b) {
      var orderGrupo = { proceso: 0, pagados: 1, reservas: 2, ejecutados: 3 };
      if (orderGrupo[a.grupo] !== orderGrupo[b.grupo]) return orderGrupo[a.grupo] - orderGrupo[b.grupo];
      if (a.ticket.fecha !== b.ticket.fecha) return a.ticket.fecha < b.ticket.fecha ? 1 : -1;
      return String(b.ticket.cod_ticket).localeCompare(String(a.ticket.cod_ticket));
    });

    return items;
  }

  function getTechnicianHistory(codTecnico) {
    var tecCode = String(codTecnico || "").trim();
    if (!tecCode) return [];
    var rows = [];

    for (var i = 0; i < state.MAESTRA_TICKETS.length; i++) {
      var tk = state.MAESTRA_TICKETS[i];
      if (tk.estado_ticket !== "R" && tk.estado_ticket !== "V" && tk.estado_ticket !== "E") continue;
      var cuenta = getCuentaByTicket(state, tk.cod_lote, tk.cod_ticket);
      var accionesCta = cuenta
        ? state.BITACORA_ACCIONES_MTO.filter(function (a) { return a.cod_cta_mto === cuenta.cod_cta_mto; })
        : [];
      var accionesTec = accionesCta.filter(function (a) { return a.cod_tecnico === tecCode; });
      var participa = tk.cod_tecnico === tecCode || (cuenta && cuenta.cod_tecnico === tecCode) || accionesTec.length > 0;
      if (!participa) continue;

      var comm = getTicketCommercialInfo(state, tk.cod_lote, tk.cod_ticket);
      var nroSerie = (comm && comm.nro_serie) || (cuenta && cuenta.nro_serie) || "";
      if (!comm.activo && !cuenta) continue;

      var lote = state.MAESTRA_LOTE_TICKETS.find(function (l) { return l.cod_lote === tk.cod_lote; }) || null;
      var srv = lote ? getServiceByCode(state, lote.cod_serv) : null;
      var prot = srv ? getProtocolByCode(state, srv.cod_protocolo) : null;

      var durSeg = null;
      if (cuenta && cuenta.duracion_real_seg > 0 && tk.cod_tecnico === tecCode) {
        durSeg = cuenta.duracion_real_seg;
      } else if (accionesTec.length > 0) {
        var sumTec = accionesTec.reduce(function (acc, ev) { return acc + Number(ev.duracion_seg || 0); }, 0);
        if (sumTec > 0) durSeg = sumTec;
      }

      var estadoLabel = tk.estado_ticket === "E"
        ? "E · Ejecutado"
        : tk.estado_ticket === "V"
          ? (accionesCta.length > 0 ? "V · En taller" : "V · Espera ingreso")
          : "R · Reservado";

      rows.push({
        fecha: tk.fecha,
        nro_serie: nroSerie || "—",
        cod_serv: srv ? srv.cod_serv : "—",
        desc_serv: srv ? srv.desc_serv : "Sin servicio",
        cod_protocolo: prot ? prot.cod_protocolo : "—",
        nom_protocolo: prot ? prot.nom_protocolo : "Sin protocolo",
        estado_ticket: tk.estado_ticket,
        estado_label: estadoLabel,
        duracion_seg: durSeg,
        cod_ticket: tk.cod_ticket
      });
    }

    rows.sort(function (a, b) {
      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
      return String(b.cod_ticket).localeCompare(String(a.cod_ticket));
    });
    return rows;
  }

  function formatTechnicianPersonName(codTecnico) {
    var code = String(codTecnico || "").trim();
    if (!code) return "";
    var found = (state.RECURSOS_TECNICOS || []).find(function (t) { return t.cod_tecnico === code; });
    if (!found || !found.nom_tecnico) return "";
    return String(found.nom_tecnico).replace(/\s*\([^)]*\)\s*/g, "").trim();
  }

  function hasWorkshopActivity(draft, cuenta) {
    var src = draft || state;
    if (!src || !cuenta || !cuenta.cod_cta_mto) return false;
    var ctaId = cuenta.cod_cta_mto;
    if (Number(cuenta.tot_act_realiz || 0) > 0) return true;
    if (cuenta.ptr_ult_accion && cuenta.ptr_ult_accion !== "0000000") return true;
    if (Array.isArray(src.BITACORA_ACCIONES_MTO) && src.BITACORA_ACCIONES_MTO.some(function (a) { return a.cod_cta_mto === ctaId; })) {
      return true;
    }
    if (Array.isArray(src.BITACORA_MONITOREO_EQUIPO) && src.BITACORA_MONITOREO_EQUIPO.some(function (m) { return m.cod_cta_mto === ctaId; })) {
      return true;
    }
    if (Array.isArray(src.DETALLE_TICKET_REPUESTOS) && src.DETALLE_TICKET_REPUESTOS.some(function (d) { return d.cod_cta_mto === ctaId && Number(d.cantidad || 0) > 0; })) {
      return true;
    }
    return false;
  }

  function formatClientTicketStatus(estadoTicket, esperaIngreso) {
    if (estadoTicket === "R") return "Reservado · pendiente de pago";
    if (estadoTicket === "E") return "Ejecutado";
    if (estadoTicket === "V") {
      return esperaIngreso ? "Pendiente de ingreso a taller" : "En proceso";
    }
    return String(estadoTicket || "—");
  }

  function formatClientStageSummary(td) {
    var tk = td.ticket;
    if (tk.estado_ticket === "R") return "Pendiente de pago";
    var cta = td.cuenta;
    var srv = td.servicio;
    var prot = srv ? getProtocolByCode(state, srv.cod_protocolo) : null;
    if (!hasWorkshopActivity(state, cta)) {
      return tk.estado_ticket === "E" ? "Servicio completado" : "Pendiente de ingreso a taller";
    }
    var acciones = cta ? state.BITACORA_ACCIONES_MTO.filter(function (m) { return m.cod_cta_mto === cta.cod_cta_mto; }) : [];
    if (acciones.length === 0) {
      return tk.estado_ticket === "E" ? "Servicio completado" : "En atención en taller";
    }
    var ult = acciones[acciones.length - 1];
    var baseAcc = String(ult.cod_accion || "").replace(/R\d*$/, "");
    var etapa = prot && prot.etapas ? prot.etapas.find(function (et) { return et.cod_accion === baseAcc; }) : null;
    var label = etapa ? etapa.desc_etapa : "Etapa en taller";
    return ult.estado_accion === "F" ? (label + " (En revisión)") : label;
  }

  function buildPaymentReceiptsHistory(draft) {
    var src = draft || state;
    var movs = (src.BITACORA_MOV_CANAL || [])
      .filter(function (m) { return m && m.estado_trx !== "L" && m.cod_lote && m.cod_ticket; })
      .slice()
      .sort(compareCanalMovements);

    var receipts = [];
    var activeByKey = {};
    var hasOnlinePaymentKeys = {};

    for (var i = 0; i < movs.length; i++) {
      var mv = movs[i];
      var key = mv.cod_lote + "|" + mv.cod_ticket;
      if (mv.estado_trx === "V") {
        hasOnlinePaymentKeys[key] = true;
        var lote = (src.MAESTRA_LOTE_TICKETS || []).find(function (l) { return l.cod_lote === mv.cod_lote; });
        var codServ = mv.cod_serv || (lote ? lote.cod_serv : "");
        var srv = codServ ? getServiceByCode(src, codServ) : null;
        var cuenta = getCuentaByTicket(src, mv.cod_lote, mv.cod_ticket);
        var rec = {
          cod_venta: mv.cod_venta,
          corr: mv.corr,
          cod_lote: mv.cod_lote,
          cod_ticket: mv.cod_ticket,
          cod_cta_mto: cuenta ? cuenta.cod_cta_mto : "",
          tipo_doc: mv.tipo_doc,
          cod_cliente: mv.cod_cliente,
          nro_serie: mv.nro_serie || "",
          cod_serv: codServ,
          desc_serv: srv ? srv.desc_serv : codServ,
          mto_operac: mv.mto_operac !== null && mv.mto_operac !== undefined ? Number(mv.mto_operac) : (srv ? Number(srv.tarifa || 0) : 0),
          fec_mov: mv.fec_mov || "",
          hor_mov: mv.hor_mov || "",
          vigente: true,
          estado_pago: "Vigente",
          origen_pago: "ONLINE"
        };
        receipts.push(rec);
        activeByKey[key] = rec;
      } else if (mv.estado_trx === "A") {
        if (activeByKey[key]) {
          activeByKey[key].vigente = false;
          activeByKey[key].estado_pago = "Anulado";
          activeByKey[key].fec_anulacion = mv.fec_mov || "";
          activeByKey[key].hor_anulacion = mv.hor_mov || "";
          activeByKey[key].ref_anulacion = mv.cod_venta || "";
          delete activeByKey[key];
        }
      } else if (mv.estado_trx === "R") {
        delete activeByKey[key];
      }
    }

    // Incluir comprobantes históricos de tickets pagados/ejecutados de demo sin fila en BITACORA_MOV_CANAL
    var tickets = src.MAESTRA_TICKETS || [];
    for (var ti = 0; ti < tickets.length; ti++) {
      var tk = tickets[ti];
      if (tk.estado_ticket !== "V" && tk.estado_ticket !== "E") continue;
      var tKey = tk.cod_lote + "|" + tk.cod_ticket;
      if (hasOnlinePaymentKeys[tKey]) continue;

      var comm = getTicketCommercialInfo(src, tk.cod_lote, tk.cod_ticket);
      if (!comm.activo || !comm.cod_cliente) continue;
      var tLote = (src.MAESTRA_LOTE_TICKETS || []).find(function (l) { return l.cod_lote === tk.cod_lote; });
      var tSrv = tLote ? getServiceByCode(src, tLote.cod_serv) : null;
      receipts.push({
        cod_venta: "PAG-" + tk.cod_lote + "-" + tk.cod_ticket,
        corr: "",
        cod_lote: tk.cod_lote,
        cod_ticket: tk.cod_ticket,
        cod_cta_mto: comm.cuenta ? comm.cuenta.cod_cta_mto : "",
        tipo_doc: comm.tipo_doc,
        cod_cliente: comm.cod_cliente,
        nro_serie: comm.nro_serie || "",
        cod_serv: tSrv ? tSrv.cod_serv : "",
        desc_serv: tSrv ? tSrv.desc_serv : "",
        mto_operac: tSrv ? Number(tSrv.tarifa || 0) : 0,
        fec_mov: tk.fecha || "",
        hor_mov: (tk.hora_inicio || "0900") + "00",
        vigente: true,
        estado_pago: "Vigente",
        origen_pago: "DEMO"
      });
    }

    receipts.sort(function (a, b) {
      if (a.fec_mov !== b.fec_mov) return a.fec_mov < b.fec_mov ? 1 : -1;
      if (a.hor_mov !== b.hor_mov) return a.hor_mov < b.hor_mov ? 1 : -1;
      return String(b.cod_venta).localeCompare(String(a.cod_venta));
    });
    return receipts;
  }

  function getClientPaymentReceipts(tipoDoc, codCliente) {
    var tDoc = String(tipoDoc || "").trim();
    var cCli = String(codCliente || "").trim();
    if (currentSession && currentSession.role === "cliente") {
      if (tDoc !== currentSession.tipo_doc || cCli !== currentSession.cod_cliente) return [];
    }
    return buildPaymentReceiptsHistory(state).filter(function (r) {
      return r.tipo_doc === tDoc && r.cod_cliente === cCli;
    });
  }

  function getPaymentReceipt(params) {
    var p = params || {};
    var codVenta = String(p.cod_venta || "").trim();
    var codLote = String(p.cod_lote || "").trim();
    var codTicket = String(p.cod_ticket || "").trim();
    var all = buildPaymentReceiptsHistory(state);

    var found = null;
    if (codVenta) {
      found = all.find(function (r) {
        return r.cod_venta === codVenta &&
          (!codLote || r.cod_lote === codLote) &&
          (!codTicket || r.cod_ticket === codTicket);
      }) || null;
    } else if (codTicket) {
      found = all.find(function (r) {
        return r.cod_ticket === codTicket &&
          (!codLote || r.cod_lote === codLote) &&
          r.vigente === true;
      }) || null;
    }

    if (!found) {
      return { ok: false, error: "No existe un comprobante de pago confirmado para este turno." };
    }
    if (currentSession && currentSession.role === "cliente" &&
      (found.tipo_doc !== currentSession.tipo_doc || found.cod_cliente !== currentSession.cod_cliente)) {
      return { ok: false, error: "Acceso restringido: el comprobante consultado no pertenece a tu cuenta." };
    }
    return { ok: true, comprobante: clone(found) };
  }

  function renderReceiptBoxHtml(cp, closeBtnId) {
    if (!cp) return "";
    var isVoid = cp.estado_pago === "Anulado";
    return (
      '<div class="receipt-box' + (isVoid ? ' receipt-box-void' : '') + '" id="cliente-comprobante-detalle">' +
      '<div class="receipt-box-header">' +
      '<h4>' + (isVoid ? 'Comprobante de pago (Anulado)' : 'Comprobante de pago confirmado') + '</h4>' +
      (closeBtnId ? '<button type="button" id="' + esc(closeBtnId) + '" class="btn btn-sm">Cerrar comprobante</button>' : '') +
      '</div>' +
      '<div class="kv-grid">' +
      '<div class="kv-item"><span class="kv-label">Referencia de pago</span><span class="kv-val mono strong">' + esc(cp.cod_venta) + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Ticket</span><span class="kv-val mono">' + esc(cp.cod_ticket) + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Servicio</span><span class="kv-val">' + esc(cp.desc_serv || cp.cod_serv) + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Número de serie</span><span class="kv-val mono">' + esc(cp.nro_serie || "—") + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Importe</span><span class="kv-val mono strong">' + esc(formatMoney(cp.mto_operac)) + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Fecha y hora</span><span class="kv-val mono">' + esc(formatDateDisplay(cp.fec_mov) + " " + formatTimeDisplay(cp.hor_mov)) + '</span></div>' +
      '<div class="kv-item"><span class="kv-label">Estado del pago</span><span class="kv-val"><span class="badge ' + (isVoid ? 'badge-warn' : 'badge-ok') + '">' + esc(cp.estado_pago) + '</span></span></div>' +
      '</div></div>'
    );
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

  function formatMovementStateLabel(estadoTrx) {
    if (estadoTrx === "L") return "L · Libre";
    if (estadoTrx === "R") return "R · Reservado";
    if (estadoTrx === "V") return "V · Vendido";
    if (estadoTrx === "A") return "A · Anulado";
    return String(estadoTrx || "—");
  }

  function getSessionClientName(sess) {
    if (!sess) return "";
    if (sess.displayName) return sess.displayName;
    if (sess.role === "cliente" && state && Array.isArray(state.MAESTRA_CLIENTES)) {
      var cliRec = state.MAESTRA_CLIENTES.find(function (c) {
        return c.tipo_doc === sess.tipo_doc && c.cod_cliente === sess.cod_cliente;
      });
      if (cliRec && cliRec.razon_nombre) return cliRec.razon_nombre;
    }
    return sess.label || "";
  }

  function renderTopbar() {
    var libre = getNextFreeCorrelative(state, WEB_CANAL_CODE);
    var elCorr = document.getElementById("topbar-corr");
    var elCorrPill = document.getElementById("topbar-corr-pill");
    var elFecha = document.getElementById("topbar-fecha");
    var elProfileLabel = document.getElementById("topbar-profile-label");
    var elProfile = document.getElementById("topbar-profile");
    if (elCorr) elCorr.textContent = libre ? libre.corr : "Agotado";
    if (elCorrPill) elCorrPill.hidden = !(currentSession && currentSession.role === "operario");
    if (elFecha) elFecha.textContent = formatDateDisplay(global.DEMO_META.fechaDemo);
    if (elProfile) {
      if (currentSession && currentSession.role === "cliente") {
        if (elProfileLabel) elProfileLabel.textContent = "Cuenta:";
        elProfile.textContent = getSessionClientName(currentSession);
        if (elProfile.classList && typeof elProfile.classList.toggle === "function") elProfile.classList.toggle("mono", false);
      } else {
        if (elProfileLabel) elProfileLabel.textContent = "Perfil";
        elProfile.textContent = currentSession ? currentSession.label : "—";
        if (elProfile.classList && typeof elProfile.classList.toggle === "function") elProfile.classList.toggle("mono", true);
      }
    }

    var meta = VIEW_META[ui.activeView];
    var titleEl = document.getElementById("view-title");
    var subEl = document.getElementById("view-subtitle");
    if (titleEl && meta) titleEl.textContent = meta.title;
    if (subEl && meta) subEl.textContent = meta.subtitle;
  }

  function clearUnauthorizedViewBodies(allowedViews) {
    var panelMap = {
      catalogos: "catalogos-body",
      clientes_tecnicos: "clientes-tecnicos-body",
      indicadores: "indicadores-body",
      venta: "venta-body",
      mis_servicios: "mis-servicios-body",
      consulta: "consulta-body",
      visor_vivo: "visor-vivo-body",
      monitoreo_tecnicos: "monitoreo-tecnicos-body",
      taller: "taller-body"
    };
    Object.keys(panelMap).forEach(function (viewKey) {
      if (!allowedViews[viewKey]) {
        var el = document.getElementById(panelMap[viewKey]);
        if (el) el.innerHTML = "";
      }
    });
  }

  function renderAll() {
    if (typeof document === "undefined") return;
    var loginScreen = document.getElementById("login-screen");
    var appShell = document.getElementById("app-shell");

    if (!currentSession || !ROLE_CONFIG[currentSession.role]) {
      if (loginScreen) loginScreen.hidden = false;
      if (appShell) appShell.hidden = true;
      clearUnauthorizedViewBodies({});
      return;
    }

    if (loginScreen) loginScreen.hidden = true;
    if (appShell) appShell.hidden = false;

    var roleCfg = ROLE_CONFIG[currentSession.role];
    if (!canAccessView(ui.activeView)) {
      ui.activeView = roleCfg.defaultView;
    }

    renderTopbar();

    var navContainer = document.getElementById("sidebar-nav");
    if (navContainer) {
      navContainer.innerHTML = roleCfg.nav.map(function (item) {
        return (
          '<button type="button" class="nav-item' + (ui.activeView === item.view ? ' active' : '') + '" data-view="' + esc(item.view) + '">' +
          '<span>' + esc(item.label) + '</span>' +
          '</button>'
        );
      }).join("");
      var navBtns = navContainer.querySelectorAll(".nav-item");
      for (var nb = 0; nb < navBtns.length; nb++) {
        navBtns[nb].onclick = function () {
          setMobileMenuOpen(false);
          navigateTo(this.getAttribute("data-view"));
        };
      }
    }

    var allowedMap = {};
    for (var av = 0; av < roleCfg.nav.length; av++) {
      allowedMap[roleCfg.nav[av].view] = true;
    }
    clearUnauthorizedViewBodies(allowedMap);

    var panels = document.querySelectorAll(".view-panel");
    for (var j = 0; j < panels.length; j++) {
      panels[j].classList.toggle("active", panels[j].id === "view-" + ui.activeView);
    }

    if (ui.activeView === "catalogos") renderCatalogos();
    else if (ui.activeView === "clientes_tecnicos") renderClientesTecnicos();
    else if (ui.activeView === "indicadores") renderIndicadores();
    else if (ui.activeView === "venta") renderVenta();
    else if (ui.activeView === "mis_servicios") renderMisServicios();
    else if (ui.activeView === "consulta") renderConsulta();
    else if (ui.activeView === "visor_vivo") renderVisorVivo();
    else if (ui.activeView === "monitoreo_tecnicos") renderMonitoreoTecnicos();
    else if (ui.activeView === "taller") renderTaller();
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
      if (f.tipo !== "" && f.tipo !== "P" && f.tipo !== "C") f.tipo = "";
      var filtrados = state.CATALOGO_SERVICIOS.filter(function (s) {
        if (f.familia && s.cod_familia !== f.familia) return false;
        if (f.tipo && s.cod_tipo_mant !== f.tipo) return false;
        if (f.estado && s.estado !== f.estado) return false;
        if (f.codigo && s.cod_serv.toUpperCase().indexOf(f.codigo.toUpperCase()) === -1 &&
          s.desc_serv.toUpperCase().indexOf(f.codigo.toUpperCase()) === -1) return false;
        return true;
      });

      var tipoLabel = { P: "Preventivo (P)", C: "Correctivo (C)" };
      var rows = filtrados.map(function (s) {
        var metricaTxt = s.valor_metrica ? (s.valor_metrica + " " + s.unidad_metrica) : s.unidad_metrica;
        var toggleLabel = s.estado === "A" ? "Baja lógica" : "Reactivar";
        return (
          '<tr>' +
          '<td class="mono strong">' + esc(s.cod_serv) + '</td>' +
          '<td>' + esc(s.desc_serv) + (s.flujo_esp ? '<div class="subtle">Ruta: <span class="mono">' + esc(s.flujo_esp) + '</span></div>' : '') + '</td>' +
          '<td class="mono">' + esc(s.cod_familia) + '</td>' +
          '<td><span class="badge ' + (s.cod_tipo_mant === "P" ? "badge-info" : "badge-neutral") + '">' + esc(tipoLabel[s.cod_tipo_mant] || s.cod_tipo_mant) + '</span></td>' +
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
          '<option value="C"' + (srvEditTarget.cod_tipo_mant !== "P" ? " selected" : "") + '>C · Correctivo</option>' +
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
        '<div class="field"><label>Tipo mant.</label><select id="flt-srv-tipo"><option value="">Todos</option><option value="P"' + (f.tipo === "P" ? " selected" : "") + '>P · Preventivo</option><option value="C"' + (f.tipo === "C" ? " selected" : "") + '>C · Correctivo</option></select></div>' +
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

  // --- Compartido: HTML del Visor de Tablas en Vivo (solo Operario) ---
  function renderLiveTablesHtml(liveTab) {
    var hl = state.ultimoCambioLive;
    var liveContent = "";
    if (liveTab === "lotes") {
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
    } else if (liveTab === "tickets") {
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
    } else if (liveTab === "cuentas") {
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
    } else if (liveTab === "sup_consulta") {
      var sup = state.SUP_CONSULTA_CRITICA_CLIENTE || { fec_corte: "—", keys: [], byKey: {} };
      var meta = sup.meta_fisica || global.SUP_CONSULTA_CRITICA_META || {};
      var supKeys = Array.isArray(sup.keys) ? sup.keys : Object.keys(sup.byKey || {});
      liveContent =
        '<div class="callout callout-info" style="margin-bottom:10px">' +
        '<div><strong>Diseño físico documentado:</strong> ' + esc(meta.organizacion || "Indexada longitud variable") +
        ' · Clave primaria <span class="mono">' + esc(meta.clave_primaria || "PK(tipo_doc, cod_cliente)") + '</span> en posición <span class="mono">' + esc(meta.clave_posicion || "(13, 0)") + '</span></div>' +
        '<div class="subtle" style="margin-top:4px">' +
        'Longitud registro: <span class="mono">' + esc(meta.formula_rl || "RL = 47 + (N x 124) B") + '</span>' +
        ' · IC: <span class="mono">' + (meta.intervalo_control_bytes || 1024) + ' B</span>' +
        ' · ESPLIB: <span class="mono">0 % (IC) / 0 % (AC)</span>' +
        ' · Último corte LOAD: <span class="mono">' + esc(formatDateDisplay(sup.fec_corte)) + '</span>' +
        '</div>' +
        '</div>' +
        '<div class="btn-row" style="margin-bottom:10px">' +
        '<button type="button" id="btn-regenerar-corte-sup" class="btn btn-primary btn-sm">Regenerar corte nocturno (LOAD)</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>PK (tipo_doc|cod_cliente)</th><th>cat</th><th>estado</th><th>situacion_cli</th><th>fec_corte</th><th class="num">monto_total</th><th class="num">rlz / pend / anu</th><th class="num">cant_activos</th><th class="num">RL (B)</th>' +
        '</tr></thead><tbody>' +
        supKeys.map(function (k) {
          var rec = sup.byKey[k];
          if (!rec) return "";
          var rlBytes = 47 + (Number(rec.cant_activos || 0) * 124);
          return (
            '<tr>' +
            '<td class="mono strong">' + esc(rec.tipo_doc + "-" + rec.cod_cliente) + '</td>' +
            '<td class="mono">' + esc(rec.cat_cliente) + '</td>' +
            '<td class="mono">' + esc(rec.estado_cli) + '</td>' +
            '<td><span class="badge ' + (rec.situacion_cli === "A" ? "badge-danger" : "badge-ok") + '">' + (rec.situacion_cli === "A" ? "A · ALERTA" : "O · OK") + '</span></td>' +
            '<td class="mono">' + esc(rec.fec_corte) + '</td>' +
            '<td class="num">' + esc(formatMoney(rec.monto_total)) + '</td>' +
            '<td class="num mono">' + rec.nro_total_serv_rlz + ' / ' + rec.nro_total_serv_pend + ' / ' + rec.nro_total_serv_anu + '</td>' +
            '<td class="num mono">' + rec.cant_activos + '</td>' +
            '<td class="num mono">' + rlBytes + ' B</td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div>';
    } else {
      var bitFiltrada = state.BITACORA_MOV_CANAL.filter(function (m) {
        return m.cod_canal === WEB_CANAL_CODE || m.estado_trx !== "L";
      });
      liveContent =
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>corr</th><th>estado_trx</th><th>cod_venta</th><th>cod_cliente</th><th>cod_ticket</th><th>nro_serie</th><th class="num">mto_operac</th><th>fec_mov / hor_mov</th>' +
        '</tr></thead><tbody>' +
        bitFiltrada.map(function (m) {
          var isHl = hl && hl.cod_canal === m.cod_canal && hl.corr === m.corr;
          var estadoBadge = m.estado_trx === "L"
            ? '<span class="badge badge-neutral">L · Libre</span>'
            : '<span class="badge ' + (m.estado_trx === "V" ? "badge-ok" : m.estado_trx === "R" ? "badge-warn" : "badge-danger") + '">' + esc(formatMovementStateLabel(m.estado_trx)) + '</span>';
          return (
            '<tr class="' + (isHl ? 'row-highlight' : '') + '">' +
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
    return liveContent;
  }

  // --- Gerente: Clientes y técnicos (MAESTRA_CLIENTES y MAESTRA_TECNICOS según Tablas (2).pdf) ---
  function renderClientesTecnicos() {
    var body = document.getElementById("clientes-tecnicos-body");
    if (!body) return;
    var ct = ui.clientesTecnicos;
    var texto = String(ct.busqueda || "").trim().toUpperCase();

    var tablaHtml = "";
    var totalRows = 0;
    var visibleRows = 0;

    if (ct.entidad === "tecnicos") {
      var tecnicos = state.RECURSOS_TECNICOS.filter(function (t) {
        if (!texto) return true;
        return String(t.cod_tecnico || "").toUpperCase().indexOf(texto) !== -1 ||
          String(t.nom_tecnico || "").toUpperCase().indexOf(texto) !== -1 ||
          String(t.cod_esp || "").toUpperCase().indexOf(texto) !== -1;
      });
      totalRows = state.RECURSOS_TECNICOS.length;
      visibleRows = tecnicos.length;

      var tipoTecLabel = { S: "S · Senior", J: "J · Junior" };
      var estTecLabel = { A: "A · Activo", V: "V · Vacaciones", I: "I · Inactivo" };
      tablaHtml = visibleRows === 0
        ? '<div class="empty-state">No hay técnicos que coincidan con el criterio ingresado.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th>cod_tecnico</th><th>Nombre (aux.)</th><th>cod_esp</th><th>tipo_tecnico</th><th>fec_ingreso</th><th class="num">tot_serv_realiz</th><th class="num">tot_serv_fall</th><th>fec_ult_act</th><th>estado</th><th>Origen</th>' +
          '</tr></thead><tbody>' +
          tecnicos.map(function (t) {
            var estCls = t.estado === "A" ? "badge-ok" : t.estado === "V" ? "badge-warn" : "badge-neutral";
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(t.cod_tecnico) + '</td>' +
              '<td>' + esc(t.nom_tecnico || "—") + '</td>' +
              '<td class="mono">' + esc(t.cod_esp) + '</td>' +
              '<td><span class="badge ' + (t.tipo_tecnico === "S" ? "badge-info" : "badge-neutral") + '">' + esc(tipoTecLabel[t.tipo_tecnico] || t.tipo_tecnico || "—") + '</span></td>' +
              '<td class="mono">' + esc(t.fec_ingreso || "—") + '</td>' +
              '<td class="num strong">' + esc(t.tot_serv_realiz !== undefined ? t.tot_serv_realiz : 0) + '</td>' +
              '<td class="num">' + esc(t.tot_serv_fall !== undefined ? t.tot_serv_fall : 0) + '</td>' +
              '<td class="mono">' + esc(t.fec_ult_act || "—") + '</td>' +
              '<td><span class="badge ' + estCls + '">' + esc(estTecLabel[t.estado] || t.estado) + '</span></td>' +
              '<td>' + originBadge(t.origen || "DEMO", false) + '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>';
    } else {
      var clientes = state.MAESTRA_CLIENTES.filter(function (c) {
        if (!texto) return true;
        return String(c.cod_cliente || "").toUpperCase().indexOf(texto) !== -1 ||
          String(c.razon_nombre || "").toUpperCase().indexOf(texto) !== -1 ||
          String(c.tipo_doc || "").toUpperCase().indexOf(texto) !== -1;
      });
      totalRows = state.MAESTRA_CLIENTES.length;
      visibleRows = clientes.length;

      tablaHtml = visibleRows === 0
        ? '<div class="empty-state">No hay clientes que coincidan con el criterio ingresado.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th>tipo_doc</th><th>cod_cliente</th><th>Referencia (aux.)</th><th>cat_cliente</th><th class="num">saldo_inicial</th><th class="num">monto_total</th><th class="num">nro_total_serv_rlz</th><th class="num">nro_total_serv_pend</th><th class="num">nro_total_serv_anu</th><th>fec_ult_act</th><th>estado</th><th>Origen</th>' +
          '</tr></thead><tbody>' +
          clientes.map(function (c) {
            var montoTot = c.monto_total !== undefined && c.monto_total !== null ? c.monto_total : c.monto_total_actual;
            return (
              '<tr>' +
              '<td class="mono">' + esc(c.tipo_doc) + '</td>' +
              '<td class="mono strong">' + esc(c.cod_cliente) + '</td>' +
              '<td>' + esc(c.razon_nombre || "—") + '</td>' +
              '<td><span class="badge ' + (c.cat_cliente === "F" ? "badge-info" : "badge-neutral") + '">' + (c.cat_cliente === "F" ? "F · Fiel" : "N · Nuevo") + '</span></td>' +
              '<td class="num">' + esc(formatMoney(c.saldo_inicial)) + '</td>' +
              '<td class="num strong">' + esc(formatMoney(montoTot)) + '</td>' +
              '<td class="num">' + esc(c.nro_total_serv_rlz) + '</td>' +
              '<td class="num">' + esc(c.nro_total_serv_pend) + '</td>' +
              '<td class="num">' + esc(c.nro_total_serv_anu) + '</td>' +
              '<td class="mono">' + esc(c.fec_ult_act || "—") + '</td>' +
              '<td><span class="badge ' + (c.estado === "A" ? "badge-ok" : "badge-neutral") + '">' + (c.estado === "A" ? "A · Activo" : "I · Inactivo") + '</span></td>' +
              '<td>' + originBadge(c.origen || "DEMO", false) + '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>';
    }

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header">' +
      '<h3 class="card-title">' + (ct.entidad === "tecnicos" ? "MAESTRA_TECNICOS" : "MAESTRA_CLIENTES") + '</h3>' +
      '<span class="counter-chip">Mostrando <strong class="mono">' + visibleRows + '</strong> de <strong class="mono">' + totalRows + '</strong> registros</span>' +
      '</div>' +
      '<div class="card-body">' +
      '<div class="filter-bar">' +
      '<div class="field"><label for="mgr-maestra-selector">Listado (Clientes / Técnicos)</label>' +
      '<select id="mgr-maestra-selector">' +
      '<option value="clientes"' + (ct.entidad === "clientes" ? " selected" : "") + '>Clientes (MAESTRA_CLIENTES)</option>' +
      '<option value="tecnicos"' + (ct.entidad === "tecnicos" ? " selected" : "") + '>Técnicos (MAESTRA_TECNICOS)</option>' +
      '</select></div>' +
      '<div class="field"><label for="mgr-maestra-search">Buscar por código, nombre o especialidad</label>' +
      '<input id="mgr-maestra-search" class="mono" type="text" placeholder="Ej. 45892134 o 100001" value="' + esc(ct.busqueda) + '"></div>' +
      '<button type="button" id="btn-mgr-clear" class="btn btn-sm">Limpiar</button>' +
      '</div>' +
      tablaHtml +
      '</div></div>';

    document.getElementById("mgr-maestra-selector").onchange = function (e) {
      ui.clientesTecnicos.entidad = e.target.value;
      renderClientesTecnicos();
    };
    document.getElementById("mgr-maestra-search").oninput = function (e) {
      var pos = e.target.selectionStart;
      ui.clientesTecnicos.busqueda = e.target.value;
      renderClientesTecnicos();
      var inp = document.getElementById("mgr-maestra-search");
      if (inp && typeof inp.focus === "function") {
        inp.focus();
        if (typeof pos === "number" && typeof inp.setSelectionRange === "function") inp.setSelectionRange(pos, pos);
      }
    };
    document.getElementById("btn-mgr-clear").onclick = function () {
      ui.clientesTecnicos.busqueda = "";
      renderClientesTecnicos();
    };
  }

  // --- 3. Venta y reserva online (Cliente toma identidad de la sesión; sin Visor Técnico) ---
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
    var isCliente = !!(currentSession && currentSession.role === "cliente");
    var ownerTipo = isCliente ? currentSession.tipo_doc : v.tipo_doc;
    var ownerCli = isCliente ? currentSession.cod_cliente : v.cod_cliente;

    var clienteInfoVenta = getClientRegisteredAssets(state, ownerTipo, ownerCli);
    var ownAssets = clienteInfoVenta.activos || [];
    var serieActual = String(v.nro_serie || "").trim().toUpperCase();
    var assetAny = serieActual ? findAnyAssetBySerial(state, serieActual) : null;
    var activoMatch = ownAssets.find(function (a) { return String(a.nro_serie || "").toUpperCase() === serieActual; }) || null;
    var esSerieAjena = !!(assetAny && !activoMatch);
    var esSerieNueva = !!(serieActual && !activoMatch && !esSerieAjena);

    if (activoMatch && activoMatch.cod_familia) {
      if (v.cod_familia !== activoMatch.cod_familia) {
        var srvPrev = v.cod_serv ? getServiceByCode(state, v.cod_serv) : null;
        v.cod_familia = activoMatch.cod_familia;
        if (srvPrev && srvPrev.cod_familia !== v.cod_familia) {
          v.cod_serv = "";
          v.servicioIncompatibleMsg = "La categoría del equipo es " + getFamilyName(state, v.cod_familia) + ". El servicio anterior ya no es compatible; elige uno nuevo.";
        }
      }
      v.registroEquipo.abierto = false;
    } else if (esSerieNueva || esSerieAjena || !serieActual) {
      v.cod_familia = "";
    }

    if (v.cotizacion) {
      v.cotizacionInvalida = buildQuoteSignature(v) !== v.cotizacionFirma;
    }

    var cotHtml = "";
    if (v.cotizacion) {
      var q = v.cotizacion;

      var equipoDetalleHtml = esc(q.nro_serie) +
        (q.activo_seleccionado && q.activo_seleccionado.modelo
          ? ' <span class="subtle">(' + esc(q.activo_seleccionado.modelo + " · " + getFamilyName(state, q.cod_familia)) + ')</span>'
          : ' <span class="subtle">(' + esc(getFamilyName(state, q.cod_familia)) + ')</span>');

      var sinHorariosMsg = q.sin_fecha
        ? "Por ahora no hay fechas disponibles para este servicio"
        : "No hay horarios disponibles para esta fecha. Elige otra fecha para volver a cotizar";

      var lotesDispHtml = q.lotes_disponibles.length === 0
        ? '<div class="callout callout-warn" id="venta-sin-horarios">' + esc(sinHorariosMsg) + '</div>' +
          '<div class="btn-row"><button type="button" id="btn-reservar-sin-turno" class="btn btn-primary btn-sm" disabled>Reservar turno</button></div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr><th>Fecha</th><th>Horario</th><th class="num">Cupos disponibles</th><th>Disponibilidad</th><th>Acción</th></tr></thead><tbody>' +
          q.lotes_disponibles.map(function (item) {
            var l = item.lote;
            var dispTag = q.sin_fecha ? "Disponible" : "Fecha deseada";
            return (
              '<tr>' +
              '<td class="mono">' + esc(formatDateDisplay(l.fecha)) + '</td>' +
              '<td class="mono">' + formatHourRangeDisplay(l.hora_inicio, l.hora_fin) + '</td>' +
              '<td class="num strong">' + l.tot_disp + '</td>' +
              '<td><span class="badge badge-ok">' + dispTag + '</span></td>' +
              '<td><button type="button" class="btn btn-primary btn-sm btn-reservar-lote" data-lote="' + esc(l.cod_lote) + '" data-fecha="' + esc(l.fecha) + '"' + (v.cotizacionInvalida ? ' disabled' : '') + '>Reservar turno</button></td>' +
              '</tr>'
            );
          }).join("") + '</tbody></table></div>';

      var horariosSubtitulo = q.sin_fecha
        ? '<strong>Próximas fechas y horarios disponibles</strong> <span class="subtle">(ordenados de la más cercana a la más lejana)</span>'
        : '<strong>Horarios disponibles</strong> <span class="subtle">(fecha deseada: <span class="mono">' + esc(formatDateDisplay(q.fecha_deseada)) + '</span>)</span>';

      cotHtml =
        '<div class="card" id="venta-cotizacion-box">' +
        '<div class="card-header">' +
        '<h3 class="card-title">Resultado de cotización</h3>' +
        '<span class="badge ' + (q.categoria === "F" ? "badge-info" : "badge-neutral") + '">' + (q.categoria === "F" ? "Cliente Fiel" : "Cliente Nuevo") + '</span>' +
        '</div>' +
        '<div class="card-body">' +
        '<div id="venta-cot-invalid-banner" class="callout callout-danger" style="display:' + (v.cotizacionInvalida ? "block" : "none") + '">' +
        '<strong>Cotización desactualizada:</strong> cambiaste el documento, la fecha, el equipo o el servicio. Vuelve a hacer clic en <strong>Cotizar</strong> para habilitar la reserva.' +
        '</div>' +
        '<div class="kv-grid" style="margin-bottom:10px">' +
        '<div class="kv-item"><span class="kv-label">Número de serie</span><span class="kv-val mono strong">' + equipoDetalleHtml + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Categoría del equipo</span><span class="kv-val">' + esc(getFamilyName(state, q.cod_familia)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Servicio</span><span class="kv-val">' + esc(q.servicio.desc_serv) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Tarifa</span><span class="kv-val mono strong">' + esc(formatMoney(q.servicio.tarifa)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Duración estimada</span><span class="kv-val mono strong">' + q.servicio.duracion_min + ' min</span></div>' +
        '</div>' +
        '<div style="margin-bottom:6px">' + horariosSubtitulo + '</div>' +
        lotesDispHtml +
        '</div></div>';
    }

    var historialComprobantes = getClientPaymentReceipts(ownerTipo, ownerCli);
    var comprobanteActivoObj = null;
    if (v.comprobanteSeleccionado) {
      var resCompSel = getPaymentReceipt(v.comprobanteSeleccionado);
      if (resCompSel.ok) comprobanteActivoObj = resCompSel.comprobante;
      else v.comprobanteSeleccionado = null;
    }
    var compHtml = comprobanteActivoObj ? renderReceiptBoxHtml(comprobanteActivoObj, "btn-cerrar-comp-venta") : "";

    var familiasActivas = (state.CATALOGO_FAMILIAS || []).filter(function (f) { return f.estado !== "I"; });
    if (familiasActivas.length > 0 && !familiasActivas.some(function (f) { return f.cod_familia === v.registroEquipo.cod_familia; })) {
      v.registroEquipo.cod_familia = familiasActivas[0].cod_familia;
    }

    var ventaServiciosFiltrados = v.cod_familia
      ? state.CATALOGO_SERVICIOS.filter(function (s) { return s.estado === "A" && s.cod_familia === v.cod_familia; })
      : [];
    if (v.cod_serv && !ventaServiciosFiltrados.some(function (s) { return s.cod_serv === v.cod_serv; })) {
      v.cod_serv = "";
    }

    var categoriaDisplay = activoMatch
      ? getFamilyName(state, activoMatch.cod_familia)
      : "Selecciona un equipo";

    var docPlaceholder = v.tipo_doc === "06"
      ? "11 dígitos (ej. 00123456789)"
      : v.tipo_doc === "04"
        ? "8 dígitos (ej. 00123456)"
        : "7 dígitos (ej. 0123456)";

    var docInlineErr = v.cod_cliente ? validateVentaDocument(v.tipo_doc, v.cod_cliente) : "";
    var tomorrowIso = getLimaTomorrowIso();
    var fechaIsoVal = v.fecha_deseada ? formatDateIso(v.fecha_deseada) : "";
    var fechaInlineErr = v.fecha_deseada ? (validateFutureDateLima(v.fecha_deseada) || "") : "";
    var fechaStatusText = "";
    var fechaStatusColor = "#15803d";
    if (v.cod_serv && v.fecha_deseada && !fechaInlineErr) {
      var availPreview = getAvailableLotsForService(v.cod_serv, v.fecha_deseada);
      if (availPreview.length > 0) {
        fechaStatusText = "Hay horarios disponibles para esta fecha";
        fechaStatusColor = "#15803d";
      } else {
        fechaStatusText = "No hay horarios disponibles para esta fecha";
        fechaStatusColor = "#b45309";
      }
    }

    var serieSelectHtml =
      '<select id="venta-serie" class="mono">' +
      '<option value=""' + (!serieActual ? ' selected' : '') + '>Seleccionar</option>' +
      ownAssets.map(function (a) {
        var optLabel = a.nro_serie + (a.modelo ? " · " + a.modelo : "");
        return '<option value="' + esc(a.nro_serie) + '"' + (String(a.nro_serie || "").toUpperCase() === serieActual ? ' selected' : '') + '>' + esc(optLabel) + '</option>';
      }).join("") +
      '</select>';

    var incompatibleHtml = v.servicioIncompatibleMsg
      ? '<div id="venta-servicio-incompatible" class="callout callout-warn" style="margin-top:10px;margin-bottom:0">' + esc(v.servicioIncompatibleMsg) + '</div>'
      : '';

    var serviciosCliente = getClientServicesData(ownerTipo, ownerCli);
    var ms = ui.misServicios;
    var reservasSv = serviciosCliente.filter(function (s) { return s.grupo === "reservas"; });
    var pagadosSv = serviciosCliente.filter(function (s) { return s.grupo === "pagados"; });
    var enProcesoSv = serviciosCliente.filter(function (s) { return s.grupo === "proceso"; });
    var ejecutadosSv = serviciosCliente.filter(function (s) { return s.grupo === "ejecutados"; });
    var filtradosSv = ms.filtroEstado
      ? serviciosCliente.filter(function (s) { return s.grupo === ms.filtroEstado; })
      : serviciosCliente;

    var seleccionadoTl = ms.ticketSeleccionado
      ? serviciosCliente.find(function (s) { return s.ticket.cod_ticket === ms.ticketSeleccionado; })
      : null;
    if (ms.ticketSeleccionado && !seleccionadoTl) {
      ms.ticketSeleccionado = null;
    }

    var anuladosComprobantes = historialComprobantes.filter(function (cp) {
      return cp.estado_pago === "Anulado";
    });

    var pagoConfirmBoxHtml = (function () {
      if (!v.pagoPendienteTicket) return "";
      var itemPago = serviciosCliente.find(function (it) {
        return it.ticket.cod_ticket === v.pagoPendienteTicket && it.ticket.estado_ticket === "R";
      });
      if (!itemPago) {
        v.pagoPendienteTicket = null;
        return "";
      }
      var tp = itemPago.ticket;
      var sp = itemPago.servicio;
      return (
        '<div class="receipt-box" id="venta-pago-confirm-box">' +
        '<div class="receipt-box-header">' +
        '<h4>Confirmar pago de prueba</h4>' +
        '</div>' +
        '<div class="kv-grid" style="margin-bottom:10px">' +
        '<div class="kv-item"><span class="kv-label">Ticket</span><span class="kv-val mono strong">' + esc(tp.cod_ticket) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Servicio</span><span class="kv-val">' + esc(sp ? sp.desc_serv : "—") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Número de serie</span><span class="kv-val mono">' + esc(itemPago.nro_serie || "—") + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Fecha y horario</span><span class="kv-val mono">' + esc(formatDateDisplay(tp.fecha) + " " + formatTimeDisplay(tp.hora_inicio) + "–" + formatTimeDisplay(tp.hora_fin)) + '</span></div>' +
        '<div class="kv-item"><span class="kv-label">Importe</span><span class="kv-val mono strong">' + esc(sp ? formatMoney(sp.tarifa) : "—") + '</span></div>' +
        '</div>' +
        '<div class="btn-row">' +
        '<button type="button" id="btn-confirmar-pago-prueba" class="btn btn-primary btn-sm" data-ticket="' + esc(tp.cod_ticket) + '">Confirmar pago de prueba</button>' +
        '<button type="button" id="btn-cancelar-pago-prueba" class="btn btn-sm">Cancelar</button>' +
        '</div></div>'
      );
    })();

    var comprobantesAnuladosHtml = anuladosComprobantes.length === 0
      ? ""
      : '<div id="venta-comprobantes-anulados" style="margin-top:16px">' +
        '<div style="margin-bottom:6px"><strong>Comprobantes de pagos anulados</strong></div>' +
        '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
        '<th>Referencia de pago</th><th>Ticket</th><th>Servicio</th><th>Número de serie</th><th>Fecha y hora</th><th class="num">Importe</th><th>Estado</th><th>Comprobante</th>' +
        '</tr></thead><tbody>' +
        anuladosComprobantes.map(function (cp) {
          return (
            '<tr>' +
            '<td class="mono strong">' + esc(cp.cod_venta) + '</td>' +
            '<td class="mono">' + esc(cp.cod_ticket) + '</td>' +
            '<td>' + esc(cp.desc_serv || cp.cod_serv) + '</td>' +
            '<td class="mono">' + esc(cp.nro_serie || "—") + '</td>' +
            '<td class="mono">' + esc(formatDateDisplay(cp.fec_mov) + " " + formatTimeDisplay(cp.hor_mov)) + '</td>' +
            '<td class="num strong">' + esc(formatMoney(cp.mto_operac)) + '</td>' +
            '<td><span class="badge badge-warn">' + esc(cp.estado_pago) + '</span></td>' +
            '<td><button type="button" class="btn btn-sm btn-ver-comprobante" data-lote="' + esc(cp.cod_lote) + '" data-ticket="' + esc(cp.cod_ticket) + '" data-ref="' + esc(cp.cod_venta) + '">Ver comprobante</button></td>' +
            '</tr>'
          );
        }).join("") +
        '</tbody></table></div></div>';

    var serviciosTablaHtml =
      '<div class="tabs-bar">' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "" ? "active" : "") + '" data-msflt="">Todos (' + serviciosCliente.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "reservas" ? "active" : "") + '" data-msflt="reservas">Reservado (' + reservasSv.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "pagados" ? "active" : "") + '" data-msflt="pagados">Pagado (' + pagadosSv.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "proceso" ? "active" : "") + '" data-msflt="proceso">En proceso (' + enProcesoSv.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "ejecutados" ? "active" : "") + '" data-msflt="ejecutados">Ejecutado (' + ejecutadosSv.length + ')</button>' +
      '</div>' +
      (filtradosSv.length === 0
        ? '<div class="empty-state">No hay servicios en esta categoría.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th>Ticket</th><th>Fecha y horario</th><th>Número de serie</th><th>Servicio</th><th>Estado del servicio</th><th>Hora estimada</th><th>Acciones</th>' +
          '</tr></thead><tbody>' +
          filtradosSv.map(function (svc) {
            var tk = svc.ticket;
            var badgeCls = tk.estado_ticket === "E"
              ? "badge-ok"
              : tk.estado_ticket === "R"
                ? "badge-warn"
                : "badge-info";
            var estadoBadgeTxt = formatClientTicketStatus(tk.estado_ticket, svc.esperaIngreso);
            var recRow = tk.estado_ticket !== "R"
              ? getPaymentReceipt({ cod_lote: tk.cod_lote, cod_ticket: tk.cod_ticket })
              : { ok: false };
            var rowActionsHtml = tk.estado_ticket === "R"
              ? '<button type="button" class="btn btn-primary btn-sm btn-iniciar-pago" data-ticket="' + esc(tk.cod_ticket) + '">Pagar</button>' +
                '<button type="button" class="btn btn-sm btn-anular-ticket" data-ticket="' + esc(tk.cod_ticket) + '">Anular</button>' +
                '<button type="button" class="btn btn-sm btn-ver-timeline" data-ticket="' + esc(tk.cod_ticket) + '">Ver seguimiento</button>'
              : '<button type="button" class="btn btn-primary btn-sm btn-ver-timeline" data-ticket="' + esc(tk.cod_ticket) + '">Ver seguimiento</button>' +
                (recRow.ok ? '<button type="button" class="btn btn-sm btn-ver-comprobante" data-lote="' + esc(tk.cod_lote) + '" data-ticket="' + esc(tk.cod_ticket) + '" data-ref="' + esc(recRow.comprobante.cod_venta) + '">Ver comprobante</button>' : '');
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(tk.cod_ticket) + '</td>' +
              '<td class="mono">' + esc(formatDateDisplay(tk.fecha) + " " + formatTimeDisplay(tk.hora_inicio) + "–" + formatTimeDisplay(tk.hora_fin)) + '</td>' +
              '<td class="mono">' + esc(svc.nro_serie) + (svc.activo && svc.activo.modelo ? '<div class="subtle">' + esc(svc.activo.modelo) + '</div>' : '') + '</td>' +
              '<td>' + esc(svc.servicio ? svc.servicio.desc_serv : "—") + '</td>' +
              '<td><span class="badge ' + badgeCls + '">' + esc(estadoBadgeTxt) + '</span>' +
              (svc.grupo === "proceso" && svc.totalEtapas > 0 ? '<div class="subtle">' + svc.realizadas + '/' + svc.totalEtapas + ' etapas</div>' : '') + '</td>' +
              '<td class="mono">' + esc(formatTimeDisplay(svc.hora_estimada)) + '</td>' +
              '<td><div class="btn-row">' + rowActionsHtml + '</div></td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>') +
      pagoConfirmBoxHtml +
      compHtml +
      comprobantesAnuladosHtml;

    var misServiciosIntegradoHtml =
      '<div id="venta-mis-servicios-bloque">' +
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="stat-label">Reservado</div><div class="stat-value mono">' + reservasSv.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">Pagado</div><div class="stat-value mono">' + pagadosSv.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">En proceso</div><div class="stat-value mono">' + enProcesoSv.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">Ejecutado</div><div class="stat-value mono">' + ejecutadosSv.length + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-header">' +
      '<h3 class="card-title">Mis reservas, servicios pagados, en proceso y ejecutados</h3>' +
      '<span class="counter-chip">Total: <strong class="mono">' + filtradosSv.length + '</strong></span>' +
      '</div>' +
      '<div class="card-body">' +
      (seleccionadoTl ? (renderServiceTimelineHtml(seleccionadoTl) + compHtml) : serviciosTablaHtml) +
      '</div></div></div>';

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Cotización y reserva</h3></div>' +
      '<div class="card-body">' +
      '<div class="form-grid" id="venta-form-grid">' +
      '<div class="field"><label for="venta-tipodoc">Tipo de documento</label><select id="venta-tipodoc">' +
      '<option value="01"' + (v.tipo_doc === "01" ? " selected" : "") + '>DNI</option>' +
      '<option value="06"' + (v.tipo_doc === "06" ? " selected" : "") + '>RUC</option>' +
      '<option value="04"' + (v.tipo_doc === "04" ? " selected" : "") + '>Carné de extranjería</option>' +
      '</select></div>' +
      '<div class="field"><label for="venta-cliente">Número de documento</label><input id="venta-cliente" class="mono" type="text" inputmode="numeric" placeholder="' + esc(docPlaceholder) + '" value="' + esc(v.cod_cliente) + '"><div id="venta-doc-error" class="subtle" style="color:#b91c1c;margin-top:2px">' + esc(docInlineErr || "") + '</div></div>' +
      '<div class="field"><label for="venta-serie">Número de serie</label>' + serieSelectHtml + '</div>' +
      '<div class="field"><label>Categoría del equipo</label><div id="venta-familia-text" class="readonly-field-box' + (activoMatch ? '' : ' muted') + '">' + esc(categoriaDisplay) + '</div></div>' +
      '<div class="field"><label for="venta-serv">Servicio</label><select id="venta-serv"' + (ventaServiciosFiltrados.length === 0 ? ' disabled' : '') + '>' +
      (ventaServiciosFiltrados.length > 0
        ? '<option value=""' + (!v.cod_serv ? ' selected' : '') + '>— Selecciona un servicio —</option>' +
          ventaServiciosFiltrados.map(function (s) {
            return '<option value="' + esc(s.cod_serv) + '"' + (v.cod_serv === s.cod_serv ? " selected" : "") + '>' + esc(s.desc_serv + " (" + formatMoney(s.tarifa) + ")") + '</option>';
          }).join("")
        : '<option value="">Elige un equipo primero</option>') +
      '</select></div>' +
      '<div class="field"><label for="venta-fecha">Fecha deseada (opcional)</label><input id="venta-fecha" class="mono" type="date" min="' + esc(tomorrowIso) + '" value="' + esc(fechaIsoVal) + '"><div id="venta-fecha-error" class="subtle" style="color:#b91c1c;margin-top:2px">' + esc(fechaInlineErr) + '</div><div id="venta-fecha-status" class="subtle" style="color:' + fechaStatusColor + ';margin-top:2px;font-weight:500">' + esc(fechaStatusText) + '</div></div>' +
      '</div>' +
      incompatibleHtml +
      '<div class="btn-row" style="margin-top:12px">' +
      '<button type="button" id="btn-cotizar" class="btn btn-primary">Cotizar</button>' +
      '</div>' +
      '</div></div>' +
      cotHtml +
      misServiciosIntegradoHtml;

    var elTipoInit = document.getElementById("venta-tipodoc");
    var elCliInit = document.getElementById("venta-cliente");
    var elFechaInit = document.getElementById("venta-fecha");
    var elSerieInit = document.getElementById("venta-serie");
    var elServInit = document.getElementById("venta-serv");
    if (elTipoInit) elTipoInit.value = v.tipo_doc;
    if (elCliInit) elCliInit.value = v.cod_cliente;
    if (elFechaInit) elFechaInit.value = fechaIsoVal;
    if (elSerieInit) elSerieInit.value = v.nro_serie;
    if (elServInit) elServInit.value = v.cod_serv;

    function syncFieldsFromDom() {
      var elTipo = document.getElementById("venta-tipodoc");
      var elCli = document.getElementById("venta-cliente");
      var elFecha = document.getElementById("venta-fecha");
      var elSerie = document.getElementById("venta-serie");
      var elServ = document.getElementById("venta-serv");
      if (elTipo) ui.venta.tipo_doc = elTipo.value;
      if (elCli) ui.venta.cod_cliente = elCli.value.trim();
      if (elFecha) ui.venta.fecha_deseada = normalizeDateInput(elFecha.value);
      if (elSerie) ui.venta.nro_serie = elSerie.value.trim().toUpperCase();
      if (elServ) ui.venta.cod_serv = elServ.value;
    }

    function updateDocFeedback() {
      var errEl = document.getElementById("venta-doc-error");
      if (!errEl) return;
      var msg = ui.venta.cod_cliente ? validateVentaDocument(ui.venta.tipo_doc, ui.venta.cod_cliente) : "";
      errEl.textContent = msg || "";
    }

    function updateFechaFeedback() {
      var errEl = document.getElementById("venta-fecha-error");
      var statusEl = document.getElementById("venta-fecha-status");
      var msg = ui.venta.fecha_deseada ? validateFutureDateLima(ui.venta.fecha_deseada) : "";
      if (errEl) errEl.textContent = msg || "";
      if (statusEl) {
        if (ui.venta.cod_serv && ui.venta.fecha_deseada && !msg) {
          var avail = getAvailableLotsForService(ui.venta.cod_serv, ui.venta.fecha_deseada);
          if (avail.length > 0) {
            statusEl.textContent = "Hay horarios disponibles para esta fecha";
            statusEl.style.color = "#15803d";
          } else {
            statusEl.textContent = "No hay horarios disponibles para esta fecha";
            statusEl.style.color = "#b45309";
          }
        } else {
          statusEl.textContent = "";
        }
      }
    }

    function applySeriesTransition(nextSerieRaw) {
      var prevFamilia = ui.venta.cod_familia;
      var nextSerie = String(nextSerieRaw || "").trim().toUpperCase();
      ui.venta.nro_serie = nextSerie;

      var nextAsset = nextSerie
        ? ownAssets.find(function (a) { return String(a.nro_serie || "").toUpperCase() === nextSerie; })
        : null;

      if (nextAsset) {
        ui.venta.cod_familia = nextAsset.cod_familia;
        if (prevFamilia !== nextAsset.cod_familia) {
          var prevSrv = ui.venta.cod_serv ? getServiceByCode(state, ui.venta.cod_serv) : null;
          if (prevSrv && prevSrv.cod_familia !== nextAsset.cod_familia) {
            ui.venta.cod_serv = "";
            ui.venta.servicioIncompatibleMsg = "La categoría del equipo cambió a " + getFamilyName(state, nextAsset.cod_familia) + ". El servicio anterior ya no es compatible; elige uno nuevo.";
          } else {
            ui.venta.servicioIncompatibleMsg = "";
          }
        }
      } else {
        ui.venta.cod_familia = "";
        ui.venta.cod_serv = "";
        ui.venta.servicioIncompatibleMsg = "";
      }

      invalidateQuoteStrict();
      renderVenta();
    }

    document.getElementById("venta-tipodoc").onchange = function () {
      var elTipo = document.getElementById("venta-tipodoc");
      ui.venta.tipo_doc = elTipo ? elTipo.value : "01";
      ui.venta.cod_cliente = "";
      invalidateQuoteStrict();
      renderVenta();
    };
    document.getElementById("venta-cliente").oninput = function () {
      syncFieldsFromDom();
      updateDocFeedback();
      invalidateQuoteStrict();
    };
    document.getElementById("venta-fecha").oninput = function () {
      syncFieldsFromDom();
      updateFechaFeedback();
      invalidateQuoteStrict();
    };
    document.getElementById("venta-fecha").onchange = function () {
      syncFieldsFromDom();
      updateFechaFeedback();
      invalidateQuoteStrict();
    };
    document.getElementById("venta-serv").onchange = function () {
      syncFieldsFromDom();
      if (ui.venta.cod_serv) ui.venta.servicioIncompatibleMsg = "";
      updateFechaFeedback();
      invalidateQuoteStrict();
      var incEl = document.getElementById("venta-servicio-incompatible");
      if (incEl && ui.venta.cod_serv) incEl.style.display = "none";
    };

    var serieSelectEl = document.getElementById("venta-serie");
    serieSelectEl.onchange = function () {
      syncFieldsFromDom();
      applySeriesTransition(serieSelectEl.value);
    };

    document.getElementById("btn-cotizar").onclick = function () {
      syncFieldsFromDom();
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
        ui.venta.servicioIncompatibleMsg = "";
        if (qRes.cotizacion.lotes_disponibles.length === 0) {
          showToast(
            qRes.cotizacion.sin_fecha
              ? "Por ahora no hay fechas disponibles para este servicio."
              : "No hay horarios disponibles para esta fecha. Elige otra fecha para volver a cotizar.",
            "warn"
          );
        } else {
          showToast("Cotización vigente (solo lectura).", "info");
        }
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
        var fechaTurno = this.getAttribute("data-fecha") || ui.venta.cotizacion.fecha_deseada;
        var res = reserveTicket({
          cod_canal: WEB_CANAL_CODE,
          cod_lote: codLote,
          tipo_doc: ui.venta.cotizacion.tipo_doc,
          cod_cliente: ui.venta.cotizacion.cod_cliente,
          nro_serie: ui.venta.cotizacion.nro_serie,
          fecha_deseada: fechaTurno,
          cod_serv: ui.venta.cotizacion.servicio ? ui.venta.cotizacion.servicio.cod_serv : ""
        });
        if (!res.ok) {
          showToast(res.error, "danger");
        } else {
          showToast("Turno reservado con éxito (Ticket " + res.cod_ticket + "). Puedes confirmar el pago abajo.", "ok");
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

    var initPayBtns = body.querySelectorAll(".btn-iniciar-pago");
    for (var j = 0; j < initPayBtns.length; j++) {
      initPayBtns[j].onclick = function () {
        var codT = this.getAttribute("data-ticket");
        var tkTarget = state.MAESTRA_TICKETS.find(function (tk) { return tk.cod_ticket === codT; });
        if (!tkTarget || tkTarget.estado_ticket !== "R") {
          showToast("Solo se puede pagar una reserva pendiente de pago.", "warn");
          ui.venta.pagoPendienteTicket = null;
          renderVenta();
          return;
        }
        ui.venta.pagoPendienteTicket = codT;
        renderVenta();
      };
    }

    var btnConfirmPrueba = document.getElementById("btn-confirmar-pago-prueba");
    if (btnConfirmPrueba) {
      btnConfirmPrueba.onclick = function () {
        this.disabled = true;
        var codT = this.getAttribute("data-ticket");
        ui.venta.pagoPendienteTicket = null;
        var res = confirmPayment({ cod_canal: WEB_CANAL_CODE, cod_ticket: codT });
        if (!res.ok) {
          showToast(res.error, "danger");
        } else {
          ui.venta.comprobanteSeleccionado = {
            cod_lote: res.comprobante.cod_lote,
            cod_ticket: res.comprobante.cod_ticket,
            cod_venta: res.comprobante.cod_venta
          };
          showToast("Pago confirmado para el ticket " + codT + ". Ya puedes ver tu comprobante.", "ok");
        }
        renderAll();
      };
    }

    var btnCancelPrueba = document.getElementById("btn-cancelar-pago-prueba");
    if (btnCancelPrueba) {
      btnCancelPrueba.onclick = function () {
        ui.venta.pagoPendienteTicket = null;
        renderVenta();
      };
    }

    var compBtns = body.querySelectorAll(".btn-ver-comprobante");
    for (var cb = 0; cb < compBtns.length; cb++) {
      compBtns[cb].onclick = function () {
        var cLote = this.getAttribute("data-lote") || "";
        var cTicket = this.getAttribute("data-ticket") || "";
        var cRef = this.getAttribute("data-ref") || "";
        var lookup = getPaymentReceipt({ cod_lote: cLote, cod_ticket: cTicket, cod_venta: cRef });
        if (!lookup.ok) {
          showToast(lookup.error, "warn");
        } else {
          ui.venta.comprobanteSeleccionado = {
            cod_lote: lookup.comprobante.cod_lote,
            cod_ticket: lookup.comprobante.cod_ticket,
            cod_venta: lookup.comprobante.cod_venta
          };
          renderVenta();
        }
      };
    }

    var btnCerrarCompVenta = document.getElementById("btn-cerrar-comp-venta");
    if (btnCerrarCompVenta) {
      btnCerrarCompVenta.onclick = function () {
        ui.venta.comprobanteSeleccionado = null;
        renderVenta();
      };
    }

    var fltBtnsVenta = body.querySelectorAll("[data-msflt]");
    for (var fi = 0; fi < fltBtnsVenta.length; fi++) {
      fltBtnsVenta[fi].onclick = function () {
        ui.misServicios.filtroEstado = this.getAttribute("data-msflt");
        renderVenta();
      };
    }

    var tlBtnsVenta = body.querySelectorAll(".btn-ver-timeline");
    for (var ti = 0; ti < tlBtnsVenta.length; ti++) {
      tlBtnsVenta[ti].onclick = function () {
        ui.misServicios.ticketSeleccionado = this.getAttribute("data-ticket");
        ui.venta.comprobanteSeleccionado = null;
        renderVenta();
      };
    }

    var btnTimelineBackVenta = document.getElementById("btn-timeline-back");
    if (btnTimelineBackVenta) {
      btnTimelineBackVenta.onclick = function () {
        ui.misServicios.ticketSeleccionado = null;
        ui.venta.comprobanteSeleccionado = null;
        renderVenta();
      };
    }

    var cancelBtns = body.querySelectorAll(".btn-anular-ticket");
    for (var k = 0; k < cancelBtns.length; k++) {
      cancelBtns[k].onclick = function () {
        var codT = this.getAttribute("data-ticket");
        if (ui.venta.pagoPendienteTicket === codT) {
          ui.venta.pagoPendienteTicket = null;
        }
        var res = cancelTicket({ cod_canal: WEB_CANAL_CODE, cod_ticket: codT });
        if (!res.ok) {
          showToast(res.error, "danger");
        } else {
          if (ui.venta.comprobanteSeleccionado && ui.venta.comprobanteSeleccionado.cod_ticket === codT) {
            ui.venta.comprobanteSeleccionado = null;
          }
          showToast("Reserva del ticket " + codT + " anulada. El turno volvió a quedar disponible.", "warn");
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
  }

  // --- Cliente: Mis servicios + Línea de tiempo (sin nombre ni DNI del cliente) ---
  function renderServiceTimelineHtml(svc) {
    var tk = svc.ticket;
    var srv = svc.servicio;
    var prot = svc.protocolo;
    var tipoMantLabel = srv && srv.cod_tipo_mant === "P" ? "Mantenimiento preventivo" : "Mantenimiento correctivo";
    var plantaLabel = svc.isla ? svc.isla.nom_isla : tk.cod_isla;
    var tecNombre = formatTechnicianPersonName(tk.cod_tecnico);
    var tecnicoDisplay = tecNombre ? ("Técnico: " + tecNombre) : "Técnico por asignar";

    // Pasos del stepper horizontal basados en estado y protocolo
    var pasosStepper = [];
    pasosStepper.push({
      label: "SERVICIO SOLICITADO",
      state: "done"
    });
    var recibidoDone = tk.estado_ticket === "E" || svc.acciones.length > 0;
    pasosStepper.push({
      label: recibidoDone ? "EQUIPO RECIBIDO" : (tk.estado_ticket === "R" ? "PAGO PENDIENTE" : "ESPERA INGRESO"),
      state: recibidoDone ? "done" : "pending"
    });

    var etapas = prot && Array.isArray(prot.etapas) ? prot.etapas : [];
    etapas.forEach(function (et) {
      var isDone = svc.protocolStatus.completadas.indexOf(et.cod_accion) !== -1;
      var isFail = svc.protocolStatus.fallidas.indexOf(et.cod_accion) !== -1;
      pasosStepper.push({
        label: et.desc_etapa,
        state: isDone ? "done" : isFail ? "fail" : "pending"
      });
    });

    pasosStepper.push({
      label: tk.estado_ticket === "E" ? "ENTREGADO" : "ENTREGA PENDIENTE",
      state: tk.estado_ticket === "E" ? "done" : "pending"
    });

    var stepperHtml =
      '<div class="timeline-stepper-wrap"><div class="timeline-stepper">' +
      pasosStepper.map(function (st) {
        return (
          '<div class="timeline-step ' + st.state + '">' +
          '<div class="step-dot ' + st.state + '"></div>' +
          '<div class="step-label">' + esc(st.label) + '</div>' +
          '</div>'
        );
      }).join("") +
      '</div></div>';

    // Lista cronológica vertical (✓ hechos realizados + ○ PENDIENTE etapas faltantes)
    var logItems = [];
    var movRes = svc.movimientos.find(function (m) { return m.estado_trx === "R"; });
    var movPag = svc.movimientos.find(function (m) { return m.estado_trx === "V"; });

    logItems.push({
      kind: "done",
      dateText: movRes ? formatShortDateTime(movRes.fec_mov, movRes.hor_mov) : formatShortDateTime(tk.fecha, tk.hora_inicio),
      title: "Servicio solicitado" + (srv ? " — " + srv.desc_serv : ""),
      location: "",
      obs: ""
    });

    if (tk.estado_ticket === "R") {
      logItems.push({
        kind: "pending",
        dateText: "PENDIENTE",
        title: "Confirmación de pago pendiente para habilitar el ingreso al taller.",
        location: "",
        obs: ""
      });
    } else if (svc.esperaIngreso) {
      logItems.push({
        kind: "done",
        dateText: movPag ? formatShortDateTime(movPag.fec_mov, movPag.hor_mov) : formatShortDateTime(tk.fecha, tk.hora_inicio),
        title: "Pago confirmado",
        location: "",
        obs: ""
      });
      logItems.push({
        kind: "pending",
        dateText: "PENDIENTE",
        title: "En espera de ingreso al taller (" + plantaLabel + ").",
        location: "",
        obs: ""
      });
    } else {
      var fechaRec = movPag
        ? formatShortDateTime(movPag.fec_mov, movPag.hor_mov)
        : (svc.acciones.length > 0 ? formatTimestampShort(svc.acciones[0].fec_hora_fin) : formatShortDateTime(tk.fecha, tk.hora_inicio));
      logItems.push({
        kind: "done",
        dateText: fechaRec,
        title: "Equipo recibido en taller",
        location: "",
        obs: ""
      });
    }

    // Etapas del protocolo
    etapas.forEach(function (et) {
      var evsEtapa = svc.acciones.filter(function (ev) {
        return ev.cod_accion.replace(/R\d*$/, "") === et.cod_accion;
      });
      if (evsEtapa.length > 0) {
        evsEtapa.forEach(function (ev) {
          var isFailEv = ev.estado_accion === "F";
          logItems.push({
            kind: isFailEv ? "fail" : "done",
            dateText: formatTimestampShort(ev.fec_hora_fin),
            title: et.desc_etapa + (ev.es_reproceso ? " (Reproceso)" : "") + (isFailEv ? " — Alerta detectada" : ""),
            location: ev.cod_isla ? plantaLabel : "",
            obs: ev.observacion ? ("Observación: " + ev.observacion) : ""
          });
        });
        if (svc.protocolStatus.fallidas.indexOf(et.cod_accion) !== -1) {
          logItems.push({
            kind: "pending",
            dateText: "PENDIENTE",
            title: "Reproceso requerido para " + et.desc_etapa + ".",
            location: "",
            obs: ""
          });
        }
      } else {
        logItems.push({
          kind: "pending",
          dateText: "PENDIENTE",
          title: et.desc_etapa,
          location: "",
          obs: ""
        });
      }
    });

    if (tk.estado_ticket === "E") {
      var ultEv = svc.acciones.length > 0 ? svc.acciones[svc.acciones.length - 1] : null;
      logItems.push({
        kind: "done",
        dateText: ultEv ? formatTimestampShort(ultEv.fec_hora_fin) : formatShortDateTime(tk.fecha, tk.hora_fin),
        title: "Servicio ejecutado y equipo listo para entrega.",
        location: plantaLabel,
        obs: ""
      });
    } else {
      logItems.push({
        kind: "pending",
        dateText: "PENDIENTE",
        title: "Equipo aún no entregado.",
        location: "",
        obs: ""
      });
    }

    var logHtml =
      '<div class="timeline-log">' +
      logItems.map(function (item) {
        var icon = item.kind === "done" ? "✓" : item.kind === "fail" ? "!" : "○";
        return (
          '<div class="timeline-log-item ' + item.kind + '">' +
          (item.location ? '<div class="timeline-log-loc">📍 ' + esc(item.location) + '</div>' : '') +
          '<div class="timeline-log-head">' + esc(icon + " " + item.dateText) + '</div>' +
          '<div class="timeline-log-title">' + esc(item.title) + '</div>' +
          (item.obs ? '<div class="timeline-log-obs">' + esc(item.obs) + '</div>' : '') +
          '</div>'
        );
      }).join("") +
      '</div>';

    var recTimeline = tk.estado_ticket !== "R"
      ? getPaymentReceipt({ cod_lote: tk.cod_lote, cod_ticket: tk.cod_ticket })
      : { ok: false };

    return (
      '<div class="timeline-card" id="cliente-timeline-card">' +
      '<div class="timeline-code-header">' +
      '<h3 class="timeline-code-title">' + esc(srv ? srv.desc_serv : tk.cod_ticket) + '</h3>' +
      '<div class="timeline-code-sub"><strong>Número de serie:</strong> <span class="mono">' + esc(svc.nro_serie) + '</span>' +
      (svc.activo && svc.activo.modelo ? ' · ' + esc(svc.activo.modelo) : '') +
      ' · Ticket <span class="mono">' + esc(tk.cod_ticket) + '</span> · ' + esc(formatDateDisplay(tk.fecha) + " " + formatTimeDisplay(tk.hora_inicio) + "–" + formatTimeDisplay(tk.hora_fin)) + '</div>' +
      '</div>' +
      '<div class="timeline-body">' +
      '<div class="timeline-meta">' +
      '<div><strong>Número de serie:</strong> <span class="mono">' + esc(svc.nro_serie) + '</span>' + (svc.activo && svc.activo.modelo ? ' · ' + esc(svc.activo.modelo) : '') + '</div>' +
      '<div><strong>Estado del servicio:</strong> ' + esc(svc.estadoDetalle) + '</div>' +
      '<div><strong>Hora estimada:</strong> <span class="mono">' + esc(formatTimeDisplay(svc.hora_estimada)) + '</span></div>' +
      '<div><strong>Tipo de mantenimiento:</strong> ' + esc(tipoMantLabel) + '</div>' +
      '<div><strong>Taller:</strong> ' + esc(plantaLabel) + '</div>' +
      '<div class="timeline-meta-tech"><strong>' + esc(tecnicoDisplay) + '</strong></div>' +
      '</div>' +
      stepperHtml +
      logHtml +
      '<div class="timeline-footer">' +
      (recTimeline.ok ? '<button type="button" id="btn-timeline-comprobante" class="btn btn-ver-comprobante" data-lote="' + esc(tk.cod_lote) + '" data-ticket="' + esc(tk.cod_ticket) + '" data-ref="' + esc(recTimeline.comprobante.cod_venta) + '">Ver comprobante</button>' : '') +
      '<button type="button" id="btn-timeline-back" class="btn btn-timeline-back">REGRESAR</button>' +
      '</div>' +
      '</div></div>'
    );
  }

  function renderMisServicios() {
    var body = document.getElementById("mis-servicios-body");
    if (!body || !currentSession) return;
    var ms = ui.misServicios;
    var servicios = getClientServicesData(currentSession.tipo_doc, currentSession.cod_cliente);

    var compBoxMsHtml = "";
    if (ms.comprobanteSeleccionado) {
      var resMsComp = getPaymentReceipt(ms.comprobanteSeleccionado);
      if (resMsComp.ok) {
        compBoxMsHtml = renderReceiptBoxHtml(resMsComp.comprobante, "btn-cerrar-comp-ms");
      } else {
        ms.comprobanteSeleccionado = null;
      }
    }

    if (ms.ticketSeleccionado) {
      var seleccionado = servicios.find(function (s) { return s.ticket.cod_ticket === ms.ticketSeleccionado; });
      if (seleccionado) {
        body.innerHTML = renderServiceTimelineHtml(seleccionado) + compBoxMsHtml;
        document.getElementById("btn-timeline-back").onclick = function () {
          ui.misServicios.ticketSeleccionado = null;
          ui.misServicios.comprobanteSeleccionado = null;
          renderMisServicios();
        };
        var tlCompBtn = document.getElementById("btn-timeline-comprobante");
        if (tlCompBtn) {
          tlCompBtn.onclick = function () {
            ui.misServicios.comprobanteSeleccionado = {
              cod_lote: this.getAttribute("data-lote"),
              cod_ticket: this.getAttribute("data-ticket"),
              cod_venta: this.getAttribute("data-ref")
            };
            renderMisServicios();
          };
        }
        var btnCloseTlComp = document.getElementById("btn-cerrar-comp-ms");
        if (btnCloseTlComp) {
          btnCloseTlComp.onclick = function () {
            ui.misServicios.comprobanteSeleccionado = null;
            renderMisServicios();
          };
        }
        return;
      }
      ms.ticketSeleccionado = null;
    }

    var reservas = servicios.filter(function (s) { return s.grupo === "reservas"; });
    var pagados = servicios.filter(function (s) { return s.grupo === "pagados"; });
    var enProceso = servicios.filter(function (s) { return s.grupo === "proceso"; });
    var ejecutados = servicios.filter(function (s) { return s.grupo === "ejecutados"; });

    var filtrados = ms.filtroEstado
      ? servicios.filter(function (s) { return s.grupo === ms.filtroEstado; })
      : servicios;

    body.innerHTML =
      '<div class="stat-grid">' +
      '<div class="stat-box"><div class="stat-label">Reservado</div><div class="stat-value mono">' + reservas.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">Pagado</div><div class="stat-value mono">' + pagados.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">En proceso</div><div class="stat-value mono">' + enProceso.length + '</div></div>' +
      '<div class="stat-box"><div class="stat-label">Ejecutado</div><div class="stat-value mono">' + ejecutados.length + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="card-header">' +
      '<h3 class="card-title">Mis reservas, servicios pagados, en proceso y ejecutados</h3>' +
      '<span class="counter-chip">Total: <strong class="mono">' + filtrados.length + '</strong></span>' +
      '</div>' +
      '<div class="card-body">' +
      '<div class="tabs-bar">' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "" ? "active" : "") + '" data-msflt="">Todos (' + servicios.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "reservas" ? "active" : "") + '" data-msflt="reservas">Reservado (' + reservas.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "pagados" ? "active" : "") + '" data-msflt="pagados">Pagado (' + pagados.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "proceso" ? "active" : "") + '" data-msflt="proceso">En proceso (' + enProceso.length + ')</button>' +
      '<button type="button" class="tab-btn ' + (ms.filtroEstado === "ejecutados" ? "active" : "") + '" data-msflt="ejecutados">Ejecutado (' + ejecutados.length + ')</button>' +
      '</div>' +
      (filtrados.length === 0
        ? '<div class="empty-state">No hay servicios en esta categoría.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th>Ticket</th><th>Fecha y horario</th><th>Número de serie</th><th>Servicio</th><th>Estado del servicio</th><th>Hora estimada</th><th>Acciones</th>' +
          '</tr></thead><tbody>' +
          filtrados.map(function (svc) {
            var tk = svc.ticket;
            var badgeCls = tk.estado_ticket === "E"
              ? "badge-ok"
              : tk.estado_ticket === "R"
                ? "badge-warn"
                : "badge-info";
            var recRow = tk.estado_ticket !== "R"
              ? getPaymentReceipt({ cod_lote: tk.cod_lote, cod_ticket: tk.cod_ticket })
              : { ok: false };
            return (
              '<tr>' +
              '<td class="mono strong">' + esc(tk.cod_ticket) + '</td>' +
              '<td class="mono">' + esc(formatDateDisplay(tk.fecha) + " " + formatTimeDisplay(tk.hora_inicio) + "–" + formatTimeDisplay(tk.hora_fin)) + '</td>' +
              '<td class="mono">' + esc(svc.nro_serie) + (svc.activo && svc.activo.modelo ? '<div class="subtle">' + esc(svc.activo.modelo) + '</div>' : '') + '</td>' +
              '<td>' + esc(svc.servicio ? svc.servicio.desc_serv : "") + '</td>' +
              '<td><span class="badge ' + badgeCls + '">' + esc(svc.estadoDetalle) + '</span></td>' +
              '<td class="mono">' + esc(formatTimeDisplay(svc.hora_estimada)) + '</td>' +
              '<td><div class="btn-row">' +
              '<button type="button" class="btn btn-primary btn-sm btn-ver-timeline" data-ticket="' + esc(tk.cod_ticket) + '">Ver seguimiento</button>' +
              (recRow.ok ? '<button type="button" class="btn btn-sm btn-ver-comprobante" data-lote="' + esc(tk.cod_lote) + '" data-ticket="' + esc(tk.cod_ticket) + '" data-ref="' + esc(recRow.comprobante.cod_venta) + '">Ver comprobante</button>' : '') +
              '</div></td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>') +
      compBoxMsHtml +
      '</div></div>';

    var fltBtns = body.querySelectorAll("[data-msflt]");
    for (var fi = 0; fi < fltBtns.length; fi++) {
      fltBtns[fi].onclick = function () {
        ui.misServicios.filtroEstado = this.getAttribute("data-msflt");
        renderMisServicios();
      };
    }

    var tlBtns = body.querySelectorAll(".btn-ver-timeline");
    for (var ti = 0; ti < tlBtns.length; ti++) {
      tlBtns[ti].onclick = function () {
        ui.misServicios.ticketSeleccionado = this.getAttribute("data-ticket");
        ui.misServicios.comprobanteSeleccionado = null;
        renderMisServicios();
      };
    }

    var compMsBtns = body.querySelectorAll(".btn-ver-comprobante");
    for (var cm = 0; cm < compMsBtns.length; cm++) {
      compMsBtns[cm].onclick = function () {
        ui.misServicios.comprobanteSeleccionado = {
          cod_lote: this.getAttribute("data-lote"),
          cod_ticket: this.getAttribute("data-ticket"),
          cod_venta: this.getAttribute("data-ref")
        };
        renderMisServicios();
      };
    }

    var btnCloseMsComp = document.getElementById("btn-cerrar-comp-ms");
    if (btnCloseMsComp) {
      btnCloseMsComp.onclick = function () {
        ui.misServicios.comprobanteSeleccionado = null;
        renderMisServicios();
      };
    }
  }

  // --- Operario: Visor de tablas en vivo ---
  function renderVisorVivo() {
    var body = document.getElementById("visor-vivo-body");
    if (!body) return;
    var vv = ui.visorVivo;
    var hl = state.ultimoCambioLive;

    body.innerHTML =
      '<div class="card" id="operario-live-visor">' +
      '<div class="card-header"><h3 class="card-title">Visor de tablas en vivo</h3>' +
      '<div class="btn-row">' +
      (hl ? '<span class="badge badge-info">Último cambio: ' + esc(hl.evento) + '</span>' : '') +
      '</div></div>' +
      '<div class="card-body">' +
      '<div class="tabs-bar">' +
      '<button type="button" class="tab-btn ' + (vv.liveTab === "lotes" ? "active" : "") + '" data-livetab="lotes">Lotes</button>' +
      '<button type="button" class="tab-btn ' + (vv.liveTab === "tickets" ? "active" : "") + '" data-livetab="tickets">Tickets</button>' +
      '<button type="button" class="tab-btn ' + (vv.liveTab === "movimientos" ? "active" : "") + '" data-livetab="movimientos">Bitácora de movimientos</button>' +
      '<button type="button" class="tab-btn ' + (vv.liveTab === "cuentas" ? "active" : "") + '" data-livetab="cuentas">CUENTA_MANTENIMIENTO</button>' +
      '<button type="button" class="tab-btn ' + (vv.liveTab === "sup_consulta" ? "active" : "") + '" data-livetab="sup_consulta">SUP_CONSULTA_CRITICA_CLIENTE</button>' +
      '</div>' +
      renderLiveTablesHtml(vv.liveTab) +
      '</div></div>';

    var liveTabs = body.querySelectorAll("[data-livetab]");
    for (var l = 0; l < liveTabs.length; l++) {
      liveTabs[l].onclick = function () {
        ui.visorVivo.liveTab = this.getAttribute("data-livetab");
        renderVisorVivo();
      };
    }

    var btnRegenSup = document.getElementById("btn-regenerar-corte-sup");
    if (btnRegenSup) {
      btnRegenSup.onclick = function () {
        var resLoad = regenerateConsolidatedCutoff({ fec_corte: global.DEMO_META.fechaDemo });
        if (!resLoad.ok) showToast(resLoad.error, "danger");
        else showToast("Corte nocturno regenerado mediante LOAD al " + formatDateDisplay(resLoad.fec_corte) + " (" + resLoad.total_clientes + " clientes).", "ok");
        renderAll();
      };
    }
  }

  // --- Operario: Monitoreo de técnicos (omite nombre y documento del cliente) ---
  function renderMonitoreoTecnicos() {
    var body = document.getElementById("monitoreo-tecnicos-body");
    if (!body) return;
    var mt = ui.monitoreoTecnicos;
    var tecnicos = state.RECURSOS_TECNICOS || [];
    var selTec = tecnicos.find(function (t) { return t.cod_tecnico === mt.cod_tecnico; }) || tecnicos[0] || null;
    if (selTec) mt.cod_tecnico = selTec.cod_tecnico;

    var historial = selTec ? getTechnicianHistory(selTec.cod_tecnico) : [];
    var estTecLabel = { A: "A · Activo", V: "V · Vacaciones", I: "I · Inactivo" };

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Seleccionar técnico (MAESTRA_TECNICOS compartida)</h3>' +
      '<span class="counter-chip">Técnicos: <strong class="mono">' + tecnicos.length + '</strong></span></div>' +
      '<div class="card-body">' +
      '<div class="filter-bar">' +
      '<div class="field"><label for="op-tec-select">Técnico asignado</label>' +
      '<select id="op-tec-select" class="mono">' +
      tecnicos.map(function (t) {
        return '<option value="' + esc(t.cod_tecnico) + '"' + (selTec && selTec.cod_tecnico === t.cod_tecnico ? " selected" : "") + '>' + esc(t.cod_tecnico + " · " + t.nom_tecnico + " (" + t.cod_esp + " · " + (estTecLabel[t.estado] || t.estado) + ")") + '</option>';
      }).join("") +
      '</select></div>' +
      '</div>' +
      (selTec
        ? '<div class="kv-grid">' +
          '<div class="kv-item"><span class="kv-label">cod_tecnico</span><span class="kv-val mono strong">' + esc(selTec.cod_tecnico) + '</span></div>' +
          '<div class="kv-item"><span class="kv-label">Nombre</span><span class="kv-val">' + esc(selTec.nom_tecnico) + '</span></div>' +
          '<div class="kv-item"><span class="kv-label">cod_esp / tipo</span><span class="kv-val mono">' + esc(selTec.cod_esp + " · " + (selTec.tipo_tecnico === "S" ? "Senior" : "Junior")) + '</span></div>' +
          '<div class="kv-item"><span class="kv-label">estado / tot_serv_realiz</span><span class="kv-val mono">' + esc((estTecLabel[selTec.estado] || selTec.estado) + " · " + (selTec.tot_serv_realiz || 0) + " realiz.") + '</span></div>' +
          '</div>'
        : '') +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-header"><h3 class="card-title">Historial de atenciones del técnico</h3>' +
      '<span class="counter-chip"><strong class="mono">' + historial.length + '</strong> registro(s)</span></div>' +
      '<div class="card-body">' +
      (historial.length === 0
        ? '<div class="empty-state">Este técnico aún no registra atenciones en los tickets actuales.</div>'
        : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
          '<th>Fecha</th><th>Serie del equipo</th><th>Servicio</th><th>Protocolo</th><th>Estado</th><th>Duración</th>' +
          '</tr></thead><tbody>' +
          historial.map(function (h) {
            var stCls = h.estado_ticket === "E" ? "badge-ok" : h.estado_ticket === "V" ? "badge-info" : "badge-warn";
            return (
              '<tr>' +
              '<td class="mono">' + esc(formatDateDisplay(h.fecha)) + '</td>' +
              '<td class="mono strong">' + esc(h.nro_serie) + '</td>' +
              '<td><span class="mono strong">' + esc(h.cod_serv) + '</span> · ' + esc(h.desc_serv) + '</td>' +
              '<td><span class="mono">' + esc(h.cod_protocolo) + '</span> · ' + esc(h.nom_protocolo) + '</td>' +
              '<td><span class="badge ' + stCls + '">' + esc(h.estado_label) + '</span></td>' +
              '<td class="mono">' + esc(formatDurationMinSec(h.duracion_seg)) + '</td>' +
              '</tr>'
            );
          }).join("") +
          '</tbody></table></div>') +
      '</div></div>';

    document.getElementById("op-tec-select").onchange = function (e) {
      ui.monitoreoTecnicos.cod_tecnico = e.target.value;
      renderMonitoreoTecnicos();
    };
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
        '<div class="field"><label>cod_tecnico</label><select id="tl-tecnico" class="mono">' +
        state.RECURSOS_TECNICOS.filter(function (tc) { return tc.estado === "A" || tc.cod_tecnico === tl.cod_tecnico; }).map(function (tc) {
          return '<option value="' + esc(tc.cod_tecnico) + '"' + (tl.cod_tecnico === tc.cod_tecnico ? " selected" : "") + '>' + esc(tc.cod_tecnico + " · " + tc.nom_tecnico) + '</option>';
        }).join("") +
        '</select></div>' +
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

  // --- 5. Posición Consolidada del Cliente (dos bloques fijos, 1 lectura indexada + delta del día) ---
  function formatDocTypeLabel(tipoDoc) {
    if (tipoDoc === "01") return "DNI";
    if (tipoDoc === "06") return "RUC";
    if (tipoDoc === "04") return "Carné de extranjería";
    return String(tipoDoc || "Doc.");
  }

  function formatSupLastEventAndPhase(act) {
    if (!act) return "Sin actividad";
    var hasDate = act.ult_fec_evt && String(act.ult_fec_evt) !== "0";
    var datePart = hasDate ? formatDateDisplay(act.ult_fec_evt) : "";
    var st = String(act.ult_estado_op || " ");
    var fase = Number(act.ult_fase_evt || 0);

    var detail = "Sin actividad";
    if (st === "C" || fase === 6) {
      detail = "Fase 6 · Cerrado";
    } else if (st === "F") {
      detail = fase > 0 ? ("Fase " + fase + " · Falla en taller") : "Falla detectada";
    } else if (st === "V") {
      detail = "Venta · Pagado (pendiente de ingreso)";
    } else if (st === "R") {
      detail = fase > 0 ? ("Fase " + fase + " · En curso") : "Venta · Reservado";
    }
    return datePart ? (datePart + " · " + detail) : detail;
  }

  function renderConsulta() {
    var body = document.getElementById("consulta-body");
    if (!body) return;
    var cs = ui.consulta;
    var isCliente = !!(currentSession && currentSession.role === "cliente");

    if (isCliente) {
      cs.modo = "documento";
      cs.tipo_doc = currentSession.tipo_doc;
      cs.cod_cliente = currentSession.cod_cliente;
      cs.criterioActivo = {
        modo: "documento",
        tipo_doc: currentSession.tipo_doc,
        cod_cliente: currentSession.cod_cliente
      };
    }

    var liveError = "";
    var resPos = null;
    if (isCliente || (cs.criterioActivo && cs.criterioActivo.cod_cliente)) {
      var targetTipo = isCliente ? currentSession.tipo_doc : cs.criterioActivo.tipo_doc;
      var targetCli = isCliente ? currentSession.cod_cliente : cs.criterioActivo.cod_cliente;
      var qRes = getConsolidatedClientPosition({ tipo_doc: targetTipo, cod_cliente: targetCli });
      if (qRes.ok) {
        resPos = qRes;
        cs.resultado = qRes;
      } else {
        cs.resultado = null;
        liveError = qRes.error || "";
      }
    }

    var posHtml = "";
    if (liveError) {
      posHtml = '<div class="callout callout-danger" id="cs-error-banner">' + esc(liveError) + '</div>';
    } else if (resPos && resPos.posicion) {
      var pos = resPos.posicion;
      var totalSolic = Number(resPos.total_solicitados || 0);
      var isCliAlert = pos.situacion_cli === "A";
      var catTxt = pos.cat_cliente === "F" ? "Fiel (F)" : "Nuevo (N)";
      var estTxt = pos.estado_cli === "A" ? "Activo (A)" : "Inactivo (I)";
      var corteTxt = "Información consolidada al " + formatDateDisplay(pos.fec_corte) + " (corte nocturno)" +
        (resPos.ajustes_dia_aplicados > 0
          ? (" · actualizado en línea con " + resPos.ajustes_dia_aplicados + " ajuste(s) del día")
          : "");

      var resumenCard =
        '<div class="card" id="posicion-resumen-card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">Resumen situacional de la cuenta</h3>' +
        '<span class="badge ' + (isCliAlert ? "badge-danger" : "badge-ok") + '" id="posicion-semaforo-global">' + (isCliAlert ? "ALERTA" : "OK") + '</span>' +
        '</div>' +
        '<div class="card-body">' +
        '<div class="callout ' + (isCliAlert ? "callout-danger" : "callout-ok") + '" style="margin-bottom:12px">' +
        '<div class="btn-row" style="justify-content:space-between;flex-wrap:wrap">' +
        '<div><strong>Semáforo global:</strong> <span class="badge ' + (isCliAlert ? "badge-danger" : "badge-ok") + '">' + (isCliAlert ? "ALERTA" : "OK") + '</span> · <strong>' + esc(formatDocTypeLabel(pos.tipo_doc) + " " + pos.cod_cliente) + '</strong> · Categoría: ' + esc(catTxt) + ' · Estado: ' + esc(estTxt) + '</div>' +
        '<div class="subtle" id="posicion-fecha-corte">' + esc(corteTxt) + '</div>' +
        '</div>' +
        '</div>' +
        '<div class="stat-grid">' +
        '<div class="stat-box"><div class="stat-label">Monto acumulado</div><div class="stat-value mono">' + esc(formatMoney(pos.monto_total)) + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Servicios realizados</div><div class="stat-value mono">' + pos.nro_total_serv_rlz + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Servicios pendientes</div><div class="stat-value mono">' + pos.nro_total_serv_pend + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Servicios anulados</div><div class="stat-value mono">' + pos.nro_total_serv_anu + '</div></div>' +
        '<div class="stat-box"><div class="stat-label">Total solicitados</div><div class="stat-value mono">' + totalSolic + '</div></div>' +
        '</div>' +
        '</div></div>';

      var equiposCard =
        '<div class="card" id="posicion-equipos-card">' +
        '<div class="card-header">' +
        '<h3 class="card-title">Equipos registrados y estado consolidado</h3>' +
        '<span class="counter-chip">Equipos: <strong class="mono">' + pos.cant_activos + '</strong></span>' +
        '</div>' +
        '<div class="card-body">' +
        (pos.activos.length === 0
          ? '<div class="empty-state">No hay equipos registrados en esta cuenta.</div>'
          : '<div class="table-wrap"><table class="compact-table"><thead><tr>' +
            '<th>Número de serie</th>' +
            '<th>Familia</th>' +
            '<th class="num">Uso acumulado</th>' +
            '<th>Último mantenimiento</th>' +
            '<th class="num">Realizados / Pendientes</th>' +
            '<th class="num">Fallas históricas</th>' +
            '<th>Último / Ticket vigente</th>' +
            '<th>Servicio asociado</th>' +
            '<th>Último evento y fase</th>' +
            '<th>Situación</th>' +
            '</tr></thead><tbody>' +
            pos.activos.map(function (act) {
              var isActAlert = act.situacion_act === "A";
              var ticketTxt = act.cod_ticket_act && String(act.cod_ticket_act) !== "0" ? act.cod_ticket_act : "Sin ticket";
              var servTxt = act.desc_serv_act && String(act.desc_serv_act).trim() ? act.desc_serv_act : "Sin servicio";
              var ultMtoTxt = act.fec_ult_mto && String(act.fec_ult_mto) !== "0" ? formatDateDisplay(act.fec_ult_mto) : "Sin registro";
              var usoTxt = Number(act.metrica_acum || 0).toLocaleString("en-US");
              return (
                '<tr>' +
                '<td class="mono strong">' + esc(act.nro_serie) + '</td>' +
                '<td>' + esc(act.nom_familia) + '</td>' +
                '<td class="num mono">' + esc(usoTxt) + '</td>' +
                '<td class="mono">' + esc(ultMtoTxt) + '</td>' +
                '<td class="num mono">' + act.tot_mto_realiz + ' / ' + act.tot_mto_pend + '</td>' +
                '<td class="num mono">' + act.tot_fallas_hist + '</td>' +
                '<td class="mono">' + esc(ticketTxt) + '</td>' +
                '<td>' + esc(servTxt) + '</td>' +
                '<td>' + esc(formatSupLastEventAndPhase(act)) + '</td>' +
                '<td><span class="badge ' + (isActAlert ? "badge-danger" : "badge-ok") + '">' + (isActAlert ? "ALERTA" : "OK") + '</span></td>' +
                '</tr>'
              );
            }).join("") +
            '</tbody></table></div>') +
        '</div></div>';

      posHtml = resumenCard + equiposCard;
    }

    if (isCliente) {
      // Cliente autenticado: entrada directa en 0 clics, sin formulario ni pestañas ni bitácoras técnicas
      body.innerHTML = posHtml;
      return;
    }

    // Reutilizable para perfil autorizado de Atención al cliente (tipo + número de documento)
    body.innerHTML =
      '<div class="card" id="posicion-buscador-card">' +
      '<div class="card-header"><h3 class="card-title">Consultar Posición Consolidada del Cliente</h3><span class="subtle">Acceso directo por clave primaria</span></div>' +
      '<div class="card-body">' +
      '<div class="form-grid">' +
      '<div class="field"><label for="cs-tipodoc">Tipo de documento</label><select id="cs-tipodoc">' +
      '<option value="01"' + (cs.tipo_doc === "01" ? " selected" : "") + '>DNI</option>' +
      '<option value="06"' + (cs.tipo_doc === "06" ? " selected" : "") + '>RUC</option>' +
      '<option value="04"' + (cs.tipo_doc === "04" ? " selected" : "") + '>Carné de extranjería</option>' +
      '</select></div>' +
      '<div class="field"><label for="cs-cliente">Número de documento</label><input id="cs-cliente" class="mono" type="text" value="' + esc(cs.cod_cliente || "") + '" placeholder="Ej. 45892134"></div>' +
      '</div>' +
      '<div class="btn-row" style="margin-top:12px"><button type="button" id="btn-cs-buscar" class="btn btn-primary">Consultar</button></div>' +
      '</div></div>' +
      posHtml;

    var btnBuscar = document.getElementById("btn-cs-buscar");
    if (btnBuscar) {
      btnBuscar.onclick = function () {
        var elTipo = document.getElementById("cs-tipodoc");
        var elCli = document.getElementById("cs-cliente");
        ui.consulta.modo = "documento";
        ui.consulta.tipo_doc = elTipo ? elTipo.value : "01";
        ui.consulta.cod_cliente = elCli ? elCli.value.trim() : "";
        ui.consulta.criterioActivo = {
          modo: "documento",
          tipo_doc: ui.consulta.tipo_doc,
          cod_cliente: ui.consulta.cod_cliente
        };
        var res = getConsolidatedClientPosition(ui.consulta.criterioActivo);
        if (!res.ok) {
          showToast(res.error, "warn");
          ui.consulta.resultado = null;
        } else {
          ui.consulta.resultado = res;
        }
        renderConsulta();
      };
    }
  }

  // --- 6. KPIs mensuales (solo lectura del Batch, exclusivo Gerente) ---
  function renderKpiBarCell(pctVal, nivel) {
    var pct = Math.max(0, Math.min(100, Number(pctVal || 0)));
    var barCls = nivel === "Alto" ? "ok" : nivel === "Medio" ? "warn" : "danger";
    return (
      '<div class="kpi-bar-wrap">' +
      '<div class="kpi-bar-track"><div class="kpi-bar-fill ' + barCls + '" style="width:' + pct.toFixed(0) + '%"></div></div>' +
      '<span class="mono strong">' + esc(formatPct(pctVal)) + '</span>' +
      '</div>'
    );
  }

  function renderKpiHowDetails(formula, rangos) {
    return (
      '<details class="kpi-how-details">' +
      '<summary>Cómo se calcula</summary>' +
      '<div class="kpi-how-body">' +
      '<div><strong>Fórmula:</strong> <span class="mono">' + esc(formula || "—") + '</span></div>' +
      '<div><strong>Rangos de decisión:</strong> ' + esc(rangos || "Por definir") + '</div>' +
      '</div>' +
      '</details>'
    );
  }

  function buildCapacidadDonutSlices(filas) {
    var sorted = (filas || []).slice().sort(function (a, b) {
      var diff = Number(b.ejecutados || 0) - Number(a.ejecutados || 0);
      if (diff !== 0) return diff;
      return String(a.cod_serv || "").localeCompare(String(b.cod_serv || ""));
    });
    var palette = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#db2777"];
    var otrosColor = "#64748b";
    var slices = [];
    var topList = sorted.length > 5 ? sorted.slice(0, 5) : sorted;
    for (var i = 0; i < topList.length; i++) {
      var item = topList[i];
      slices.push({
        label: item.cod_serv + " · " + item.desc_serv,
        shortCode: item.cod_serv,
        ejecutados: Number(item.ejecutados || 0),
        color: palette[i % palette.length]
      });
    }
    if (sorted.length > 5) {
      var rest = sorted.slice(5);
      var restSum = rest.reduce(function (acc, it) { return acc + Number(it.ejecutados || 0); }, 0);
      var restCodes = rest.map(function (it) { return it.cod_serv; }).join(", ");
      slices.push({
        label: "Otros (" + rest.length + " servicios: " + restCodes + ")",
        shortCode: "Otros",
        ejecutados: restSum,
        color: otrosColor
      });
    }
    var totalEjec = slices.reduce(function (acc, s) { return acc + s.ejecutados; }, 0);
    return {
      totalEjec: totalEjec,
      slices: slices.map(function (s) {
        return {
          label: s.label,
          shortCode: s.shortCode,
          ejecutados: s.ejecutados,
          color: s.color,
          sharePct: totalEjec > 0 ? Math.round((s.ejecutados * 10000) / totalEjec) / 100 : 0
        };
      })
    };
  }

  function renderCapacidadDonutChart(filas) {
    var info = buildCapacidadDonutSlices(filas);
    var total = info.totalEjec;
    var r = 74;
    var circ = 2 * Math.PI * r;
    var offsetAcc = 0;
    var circlesSvg = info.slices.map(function (sl) {
      if (total <= 0 || sl.ejecutados <= 0) return "";
      var segLen = (sl.ejecutados / total) * circ;
      var dashArray = segLen.toFixed(2) + " " + circ.toFixed(2);
      var dashOffset = (-offsetAcc).toFixed(2);
      offsetAcc += segLen;
      return (
        '<circle cx="110" cy="110" r="' + r + '" fill="none" stroke="' + sl.color + '"' +
        ' stroke-width="32" stroke-dasharray="' + dashArray + '" stroke-dashoffset="' + dashOffset + '"' +
        ' transform="rotate(-90 110 110)"><title>' + esc(sl.label + ": " + sl.ejecutados + " ejecutados (" + formatPct(sl.sharePct) + ")") + '</title></circle>'
      );
    }).join("");

    var legendHtml = info.slices.map(function (sl) {
      return (
        '<li>' +
        '<div class="kpi-donut-legend-left">' +
        '<span class="kpi-swatch" style="background:' + sl.color + '"></span>' +
        '<span class="kpi-donut-legend-name">' + esc(sl.label) + '</span>' +
        '</div>' +
        '<span class="kpi-donut-legend-val">' + sl.ejecutados + ' (' + esc(formatPct(sl.sharePct)) + ')</span>' +
        '</li>'
      );
    }).join("");

    return (
      '<div class="kpi-donut-wrap">' +
      '<svg class="kpi-donut-svg" viewBox="0 0 220 220" role="img" aria-label="Distribución de mantenimientos ejecutados por servicio">' +
      '<circle cx="110" cy="110" r="' + r + '" fill="none" stroke="#e2e8f0" stroke-width="32"></circle>' +
      circlesSvg +
      '<text x="110" y="106" text-anchor="middle" font-size="28" font-weight="700" fill="#0f172a">' + total + '</text>' +
      '<text x="110" y="126" text-anchor="middle" font-size="11.5" fill="#475569">ejecutados</text>' +
      '</svg>' +
      '<ul class="kpi-donut-legend">' + legendHtml + '</ul>' +
      '</div>' +
      '<div class="kpi-donut-note">La dona muestra la distribución de los ' + total + ' mantenimientos ejecutados (hasta 5 servicios principales' + (filas.length > 5 ? ' y el resto agrupado en Otros' : '') + '). El porcentaje de aprovechamiento por servicio se muestra en la tabla inferior.</div>'
    );
  }

  function renderIndicadores() {
    var body = document.getElementById("indicadores-body");
    if (!body) return;
    var ind = ui.indicadores;
    var periodosDisp = getAvailableKpiPeriods(state);
    if (!ind.periodo && periodosDisp.length > 0) {
      ind.periodo = periodosDisp[0];
    }
    var kpi = getKpiData(ind.periodo);

    var tabHtml = "";
    var origenChipHtml = "";
    if (ind.tab === "tiempo") {
      var tp = kpi.tiempo;
      if (!tp || !Array.isArray(tp.filas) || tp.filas.length === 0) {
        tabHtml =
          '<div class="empty-state" id="ind-sin-datos"><strong>Sin datos históricos para este periodo</strong>' +
          '<div class="subtle" style="margin-top:6px">HIST_KPI_TIEMPO no registra resultados históricos para el periodo ' + esc(formatPeriodDisplay(ind.periodo)) + '.</div>' +
          '</div>';
      } else {
        var tpCtrl = tp.control || {};
        var tpCerrados = Number(tpCtrl.cerrados_totales || 0);
        var tpDentro = Number(tpCtrl.dentro_duracion || 0);
        var tpFuera = Number(tpCtrl.fuera_duracion || 0);
        var tpGlobalPct = tpCerrados > 0 ? Math.round((tpDentro * 10000) / tpCerrados) / 100 : 0;
        var tpGlobalNivel = tpGlobalPct >= 90 ? "Alto" : tpGlobalPct >= 60 ? "Medio" : "Bajo";
        var tpGlobalCls = tpGlobalNivel === "Alto" ? "badge-ok" : tpGlobalNivel === "Medio" ? "badge-warn" : "badge-danger";

        // Ordenar servicios con más retrasos primero
        var tpFilas = tp.filas.slice().sort(function (a, b) {
          var diffRet = Number(b.fuera_tiempo || 0) - Number(a.fuera_tiempo || 0);
          if (diffRet !== 0) return diffRet;
          var diffPct = Number(a.porcentaje || 0) - Number(b.porcentaje || 0);
          if (diffPct !== 0) return diffPct;
          return String(a.cod_serv || "").localeCompare(String(b.cod_serv || ""));
        });
        var tpMaxRow = tpFilas.reduce(function (m, r) {
          return Math.max(m, Number(r.dentro_tiempo || 0) + Number(r.fuera_tiempo || 0));
        }, 1);
        var tpFoco = tpFilas.find(function (r) { return Number(r.fuera_tiempo || 0) > 0; }) || null;

        origenChipHtml = tp.origen === "DEMO"
          ? '<span class="badge badge-demo">' + esc(tp.etiqueta_origen || "Datos de demostración") + '</span>'
          : '<span class="badge badge-pdf">Ref. PC4 / PDF</span>';

        var tpBarsHtml = tpFilas.map(function (f) {
          var d = Number(f.dentro_tiempo || 0);
          var fu = Number(f.fuera_tiempo || 0);
          var rowTot = d + fu;
          var trackPct = tpMaxRow > 0 ? Math.max(8, (rowTot / tpMaxRow) * 100) : 100;
          var wDentro = rowTot > 0 ? (d / rowTot) * 100 : 0;
          var wFuera = rowTot > 0 ? (fu / rowTot) * 100 : 0;
          var bCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
          return (
            '<div class="kpi-stacked-row" data-codserv="' + esc(f.cod_serv) + '">' +
            '<div class="kpi-row-head">' +
            '<div class="kpi-row-title"><span class="mono strong">' + esc(f.cod_serv) + '</span><span>' + esc(f.desc_serv) + '</span><span class="subtle">(' + f.duracion_min + ' min est.)</span></div>' +
            '<span class="badge ' + bCls + '">' + esc(formatPct(f.porcentaje)) + ' · ' + esc(f.nivel) + '</span>' +
            '</div>' +
            '<div class="kpi-stacked-track" role="img" aria-label="' + esc(f.cod_serv + ": " + d + " dentro y " + fu + " fuera de tiempo") + '">' +
            '<div class="kpi-stacked-inner" style="width:' + trackPct.toFixed(1) + '%">' +
            (d > 0 ? '<div class="kpi-stacked-seg ok" style="width:' + wDentro.toFixed(1) + '%">' + d + '</div>' : '') +
            (fu > 0 ? '<div class="kpi-stacked-seg danger" style="width:' + wFuera.toFixed(1) + '%">' + fu + '</div>' : '') +
            '</div>' +
            '</div>' +
            '<div class="kpi-row-meta">' +
            '<span><strong>' + d + '</strong> dentro · <strong>' + fu + '</strong> fuera (total ' + rowTot + ')</span>' +
            '<span>Decisión: ' + esc(f.decision || "—") + '</span>' +
            '</div>' +
            '</div>'
          );
        }).join("");

        tabHtml =
          '<div class="kpi-headline-row">' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Cumplimiento general</div><div class="kpi-headline-val mono">' + esc(formatPct(tpGlobalPct)) + ' <span class="badge ' + tpGlobalCls + '">' + esc(tpGlobalNivel) + '</span></div><div class="kpi-headline-sub">' + tpDentro + ' dentro · ' + tpFuera + ' fuera de ' + tpCerrados + ' cerrados</div></div>' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Prioridad de revisión</div><div class="kpi-headline-val">' + esc(tpFoco ? (tpFoco.cod_serv + " · " + tpFoco.desc_serv) : "Sin retrasos") + '</div><div class="kpi-headline-sub">' + esc(tpFoco ? (tpFoco.fuera_tiempo + " atención(es) fuera de tiempo · " + formatPct(tpFoco.porcentaje)) : "Todos los servicios cumplen") + '</div></div>' +
          '</div>' +
          '<div class="kpi-visual-grid">' +
          '<div class="kpi-chart-panel">' +
          '<h4 class="kpi-panel-title">Cumplimiento de tiempo por servicio (más retrasos primero)</h4>' +
          '<div class="kpi-legend">' +
          '<span class="kpi-legend-item"><span class="kpi-swatch ok"></span>Dentro del tiempo previsto</span>' +
          '<span class="kpi-legend-item"><span class="kpi-swatch danger"></span>Fuera de tiempo (retraso)</span>' +
          '</div>' +
          '<div class="kpi-stacked-chart" id="kpi-chart-tiempo">' + tpBarsHtml + '</div>' +
          '</div>' +
          '<aside class="kpi-control-panel" aria-label="Estadística de Control">' +
          '<h4 class="kpi-panel-title">Estadística de Control</h4>' +
          '<div class="kpi-control-list">' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Atenciones cerradas</div><div class="kpi-control-item-eq">' + tpCerrados + ' = ' + tpDentro + ' + ' + tpFuera + '</div><div class="kpi-control-item-sub">cerrados = dentro + fuera de tiempo</div></div>' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Servicios evaluados</div><div class="kpi-control-item-eq">' + tpFilas.length + '</div><div class="kpi-control-item-sub">' + tpFilas.filter(function (r) { return r.fuera_tiempo > 0; }).length + ' con retrasos registrados</div></div>' +
          '</div>' +
          '</aside>' +
          '</div>' +
          renderKpiHowDetails(tp.formula, tp.rangos) +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_serv</th><th>Servicio</th><th class="num">duracion_min</th><th class="num">Dentro</th><th class="num">Fuera</th><th>Cumplimiento</th><th>Semáforo</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          tpFilas.map(function (f) {
            var bCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : f.nivel === "Bajo" ? "badge-danger" : "badge-pending";
            return '<tr><td class="mono strong">' + esc(f.cod_serv) + '</td><td>' + esc(f.desc_serv) + '</td><td class="num">' + f.duracion_min + ' min</td><td class="num">' + f.dentro_tiempo + '</td><td class="num">' + f.fuera_tiempo + '</td><td>' + renderKpiBarCell(f.porcentaje, f.nivel) + '</td><td><span class="badge ' + bCls + '">' + esc(f.nivel || "—") + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    } else if (ind.tab === "tecnico") {
      var tc = kpi.tecnico;
      if (!tc || !Array.isArray(tc.filas) || tc.filas.length === 0) {
        tabHtml =
          '<div class="empty-state" id="ind-sin-datos"><strong>Sin datos históricos para este periodo</strong>' +
          '<div class="subtle" style="margin-top:6px">HIST_KPI_TECNICO no registra resultados históricos para el periodo ' + esc(formatPeriodDisplay(ind.periodo)) + '.</div>' +
          '</div>';
      } else {
        var tcCtrl = tc.control || {};
        var tcGlobalPct = Number(tcCtrl.acciones_totales || 0) > 0
          ? Math.round((Number(tcCtrl.realizadas || 0) * 10000) / Number(tcCtrl.acciones_totales || 1)) / 100
          : 0;
        var tcGlobalNivel = tcGlobalPct >= 95 ? "Alto" : tcGlobalPct >= 85 ? "Medio" : "Bajo";
        var tcGlobalCls = tcGlobalNivel === "Alto" ? "badge-ok" : tcGlobalNivel === "Medio" ? "badge-warn" : "badge-danger";

        // Mostrar primero a quienes requieren atención (menor efectividad primero)
        var tcFilas = tc.filas.slice().sort(function (a, b) {
          var diffEf = Number(a.efectividad || 0) - Number(b.efectividad || 0);
          if (diffEf !== 0) return diffEf;
          var diffFall = Number(b.fallidas || 0) - Number(a.fallidas || 0);
          if (diffFall !== 0) return diffFall;
          return String(a.cod_tecnico || "").localeCompare(String(b.cod_tecnico || ""));
        });
        var tcEnAtencion = tcFilas.filter(function (f) { return Number(f.efectividad || 0) < 95; }).length;

        origenChipHtml = tc.origen === "DEMO"
          ? '<span class="badge badge-demo">' + esc(tc.etiqueta_origen || "Datos de demostración") + '</span>'
          : '<span class="badge badge-pdf">Ref. PC4 / PDF</span>';

        var tcBarsHtml = tcFilas.map(function (f) {
          var pct = Math.max(0, Math.min(100, Number(f.efectividad || 0)));
          var fillCls = f.nivel === "Alto" ? "ok" : f.nivel === "Medio" ? "warn" : "danger";
          var tCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
          var accionCorta = f.nivel === "Alto" ? "Mantener desempeño" : f.nivel === "Medio" ? "Seguimiento" : "Capacitación";
          return (
            '<div class="kpi-horiz-row" data-codtecnico="' + esc(f.cod_tecnico) + '">' +
            '<div class="kpi-row-head">' +
            '<div class="kpi-row-title"><span class="mono strong">' + esc(f.cod_tecnico) + '</span><span>' + esc(f.nom_tecnico) + '</span></div>' +
            '<span class="badge ' + tCls + '">' + esc(accionCorta) + '</span>' +
            '</div>' +
            '<div class="kpi-horiz-bar-line">' +
            '<div class="kpi-horiz-track"><div class="kpi-horiz-fill ' + fillCls + '" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            '<span class="kpi-horiz-pct mono">' + esc(formatPct(f.efectividad)) + '</span>' +
            '</div>' +
            '<div class="kpi-row-meta">' +
            '<span><strong>' + f.realizadas + '</strong> realizadas · <strong>' + f.fallidas + '</strong> fallidas</span>' +
            '<span>' + esc(f.decision || "—") + '</span>' +
            '</div>' +
            '</div>'
          );
        }).join("");

        tabHtml =
          '<div class="kpi-headline-row">' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Efectividad promedio</div><div class="kpi-headline-val mono">' + esc(formatPct(tcGlobalPct)) + ' <span class="badge ' + tcGlobalCls + '">' + esc(tcGlobalNivel) + '</span></div><div class="kpi-headline-sub">' + tcCtrl.realizadas + ' realizadas · ' + tcCtrl.fallidas + ' fallidas</div></div>' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Técnicos que requieren atención</div><div class="kpi-headline-val mono">' + tcEnAtencion + ' de ' + tcFilas.length + '</div><div class="kpi-headline-sub">Con efectividad menor al 95 %</div></div>' +
          '</div>' +
          '<div class="kpi-visual-grid">' +
          '<div class="kpi-chart-panel">' +
          '<h4 class="kpi-panel-title">Efectividad por técnico (prioridad de atención primero)</h4>' +
          '<div class="kpi-legend">' +
          '<span class="kpi-legend-item"><span class="kpi-swatch danger"></span>&lt; 85 % Capacitación</span>' +
          '<span class="kpi-legend-item"><span class="kpi-swatch warn"></span>85 % a &lt; 95 % Seguimiento</span>' +
          '<span class="kpi-legend-item"><span class="kpi-swatch ok"></span>95 % a 100 % Mantener desempeño</span>' +
          '</div>' +
          '<div class="kpi-horiz-chart" id="kpi-chart-tecnico">' + tcBarsHtml + '</div>' +
          '</div>' +
          '<aside class="kpi-control-panel" aria-label="Estadística de Control">' +
          '<h4 class="kpi-panel-title">Estadística de Control</h4>' +
          '<div class="kpi-control-list">' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Descarga</div><div class="kpi-control-item-eq">' + tcCtrl.descargados + ' = ' + tcCtrl.excluidos + ' + ' + tcCtrl.rechazados + ' + ' + tcCtrl.procesados + '</div><div class="kpi-control-item-sub">descargados = excluidos + rechazados + procesados</div></div>' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Acciones evaluadas</div><div class="kpi-control-item-eq">' + tcCtrl.acciones_totales + ' = ' + tcCtrl.realizadas + ' + ' + tcCtrl.fallidas + '</div><div class="kpi-control-item-sub">acciones = realizadas + fallidas</div></div>' +
          '</div>' +
          '</aside>' +
          '</div>' +
          renderKpiHowDetails(tc.formula, tc.rangos) +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_tecnico</th><th>Técnico</th><th class="num">Realizadas</th><th class="num">Fallidas</th><th>Efectividad</th><th>Semáforo</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          tcFilas.map(function (f) {
            var tCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
            return '<tr><td class="mono strong">' + esc(f.cod_tecnico) + '</td><td>' + esc(f.nom_tecnico) + '</td><td class="num">' + f.realizadas + '</td><td class="num">' + f.fallidas + '</td><td>' + renderKpiBarCell(f.efectividad, f.nivel) + '</td><td><span class="badge ' + tCls + '">' + esc(f.nivel) + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    } else {
      var cp = kpi.capacidad;
      if (!cp || !Array.isArray(cp.filas) || cp.filas.length === 0) {
        tabHtml =
          '<div class="empty-state" id="ind-sin-datos"><strong>Sin datos históricos para este periodo</strong>' +
          '<div class="subtle" style="margin-top:6px">HIST_KPI_CAPACIDAD no registra resultados históricos para el periodo ' + esc(formatPeriodDisplay(ind.periodo)) + '.</div>' +
          '</div>';
      } else {
        var cpCtrl = cp.control || {};
        var cpGlobalPct = Number(cpCtrl.programados_totales || 0) > 0
          ? Math.round((Number(cpCtrl.ejecutados_totales || 0) * 10000) / Number(cpCtrl.programados_totales || 1)) / 100
          : 0;
        var cpGlobalNivel = cpGlobalPct >= 85 ? "Alto" : cpGlobalPct >= 60 ? "Medio" : "Bajo";
        var cpGlobalCls = cpGlobalNivel === "Alto" ? "badge-ok" : cpGlobalNivel === "Medio" ? "badge-warn" : "badge-danger";

        var cpFilas = cp.filas.slice().sort(function (a, b) {
          var diffEj = Number(b.ejecutados || 0) - Number(a.ejecutados || 0);
          if (diffEj !== 0) return diffEj;
          return String(a.cod_serv || "").localeCompare(String(b.cod_serv || ""));
        });

        origenChipHtml = cp.origen === "DEMO"
          ? '<span class="badge badge-demo">' + esc(cp.etiqueta_origen || "Datos de demostración") + '</span>'
          : '<span class="badge badge-pdf">Ref. PC4 / PDF</span>';

        tabHtml =
          '<div class="kpi-headline-row">' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Aprovechamiento global</div><div class="kpi-headline-val mono">' + esc(formatPct(cpGlobalPct)) + ' <span class="badge ' + cpGlobalCls + '">' + esc(cpGlobalNivel) + '</span></div><div class="kpi-headline-sub">' + cpCtrl.ejecutados_totales + ' ejecutados de ' + cpCtrl.programados_totales + ' programados</div></div>' +
          '<div class="kpi-headline-card"><div class="kpi-headline-label">Turnos no ejecutados</div><div class="kpi-headline-val mono">' + cpCtrl.no_ejecutados_totales + '</div><div class="kpi-headline-sub">En ' + cpFilas.length + ' servicio(s) del periodo</div></div>' +
          '</div>' +
          '<div class="kpi-visual-grid">' +
          '<div class="kpi-chart-panel" id="kpi-chart-capacidad">' +
          '<h4 class="kpi-panel-title">Concentración del trabajo realizado (mantenimientos ejecutados)</h4>' +
          renderCapacidadDonutChart(cpFilas) +
          '</div>' +
          '<aside class="kpi-control-panel" aria-label="Estadística de Control">' +
          '<h4 class="kpi-panel-title">Estadística de Control</h4>' +
          '<div class="kpi-control-list">' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Lotes</div><div class="kpi-control-item-eq">' + cpCtrl.lotes_totales + ' = ' + cpCtrl.lotes_excluidos + ' + ' + cpCtrl.lotes_rechazados + ' + ' + cpCtrl.lotes_procesados + '</div><div class="kpi-control-item-sub">lotes = excluidos + rechazados + procesados</div></div>' +
          '<div class="kpi-control-item"><div class="kpi-control-item-label">Tickets</div><div class="kpi-control-item-eq">' + cpCtrl.programados_totales + ' = ' + cpCtrl.ejecutados_totales + ' + ' + cpCtrl.no_ejecutados_totales + '</div><div class="kpi-control-item-sub">programados = ejecutados + no ejecutados</div></div>' +
          '</div>' +
          '</aside>' +
          '</div>' +
          renderKpiHowDetails(cp.formula, cp.rangos) +
          '<div class="table-wrap"><table class="compact-table"><thead><tr><th>cod_serv</th><th>Servicio</th><th class="num">Programados</th><th class="num">Ejecutados</th><th>Aprovechamiento</th><th>Semáforo</th><th>Decisión gerencial</th></tr></thead><tbody>' +
          cpFilas.map(function (f) {
            var bCls = f.nivel === "Alto" ? "badge-ok" : f.nivel === "Medio" ? "badge-warn" : "badge-danger";
            return '<tr><td class="mono strong">' + esc(f.cod_serv) + '</td><td>' + esc(f.desc_serv) + '</td><td class="num">' + f.programados + '</td><td class="num">' + f.ejecutados + '</td><td>' + renderKpiBarCell(f.aprovechamiento, f.nivel) + '</td><td><span class="badge ' + bCls + '">' + esc(f.nivel) + '</span></td><td>' + esc(f.decision || "—") + '</td></tr>';
          }).join("") +
          '</tbody></table></div>';
      }
    }

    var periodoOptionsList = periodosDisp.slice();
    if (ind.periodo && periodoOptionsList.indexOf(ind.periodo) === -1) {
      periodoOptionsList.unshift(ind.periodo);
    }
    var periodoOptsHtml = periodoOptionsList.map(function (p) {
      return '<option value="' + esc(p) + '"' + (ind.periodo === p ? " selected" : "") + '>' + esc(formatPeriodDisplay(p) + " (" + p + ")") + '</option>';
    }).join("");

    body.innerHTML =
      '<div class="card">' +
      '<div class="card-header">' +
      '<div class="btn-row"><h3 class="card-title">KPIs</h3>' + origenChipHtml + '</div>' +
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
    var loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.onsubmit = function (e) {
        if (e && typeof e.preventDefault === "function") e.preventDefault();
        var userInp = document.getElementById("login-user");
        var passInp = document.getElementById("login-pass");
        var errBox = document.getElementById("login-error");
        var res = login(userInp ? userInp.value : "", passInp ? passInp.value : "");
        if (!res.ok) {
          if (errBox) {
            errBox.textContent = res.error;
            errBox.hidden = false;
          }
        } else {
          if (errBox) {
            errBox.textContent = "";
            errBox.hidden = true;
          }
          if (userInp) userInp.value = "";
          if (passInp) passInp.value = "";
        }
      };
    }

    var logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.onclick = function () {
        logout();
        var errBox = document.getElementById("login-error");
        if (errBox) {
          errBox.textContent = "";
          errBox.hidden = true;
        }
      };
    }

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

  if (currentSession) {
    applyRoleDefaults(currentSession);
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
    login: login,
    logout: logout,
    getSession: getSession,
    canAccessView: canAccessView,
    navigateTo: navigateTo,
    resetDemo: resetDemo,
    renderAll: renderAll,
    getProtocolDuration: getProtocolDuration,
    updateService: updateService,
    toggleServiceStatus: toggleServiceStatus,
    runBatch: runBatch,
    getAvailableLotsForService: getAvailableLotsForService,
    getQuote: getQuote,
    validateVentaDocument: validateVentaDocument,
    validateFutureDateLima: validateFutureDateLima,
    registerClientAsset: registerClientAsset,
    reserveTicket: reserveTicket,
    confirmPayment: confirmPayment,
    cancelTicket: cancelTicket,
    findWorkshopTicket: findWorkshopTicket,
    registerWorkshopAction: registerWorkshopAction,
    consumePart: consumePart,
    registerAdditionalFailure: registerAdditionalFailure,
    closeWorkshopTicket: closeWorkshopTicket,
    getConsolidatedClientPosition: getConsolidatedClientPosition,
    regenerateConsolidatedCutoff: regenerateConsolidatedCutoff,
    searchCritical: searchCritical,
    getClientServicesData: getClientServicesData,
    hasWorkshopActivity: hasWorkshopActivity,
    getClientPaymentReceipts: getClientPaymentReceipts,
    getPaymentReceipt: getPaymentReceipt,
    getTechnicianHistory: getTechnicianHistory,
    evaluateTimeCompliance: evaluateTimeCompliance,
    getAvailableKpiPeriods: getAvailableKpiPeriods,
    getKpiData: getKpiData,
    evaluateSensorRule: evaluateSensorRule
  };
})(window);
