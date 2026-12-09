(function (global) {
  "use strict";

  /**
   * Fecha actual en Lima (America/Lima, UTC-5) con desplazamiento en días.
   */
  function getLimaDateIso(offsetDays) {
    var off = Number(offsetDays || 0);
    var now = new Date();
    var y = 0;
    var m = 0;
    var d = 0;
    try {
      if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
        var parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: "America/Lima",
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        }).formatToParts(now);
        for (var i = 0; i < parts.length; i++) {
          if (parts[i].type === "year") y = parseInt(parts[i].value, 10);
          else if (parts[i].type === "month") m = parseInt(parts[i].value, 10);
          else if (parts[i].type === "day") d = parseInt(parts[i].value, 10);
        }
      }
    } catch (e) {
      y = 0;
    }
    if (!y || !m || !d) {
      var ld = new Date(now.getTime() - 5 * 60 * 60 * 1000);
      y = ld.getUTCFullYear();
      m = ld.getUTCMonth() + 1;
      d = ld.getUTCDate();
    }
    var target = new Date(Date.UTC(y, m - 1, d + off));
    return (
      String(target.getUTCFullYear()) + "-" +
      String(target.getUTCMonth() + 1).padStart(2, "0") + "-" +
      String(target.getUTCDate()).padStart(2, "0")
    );
  }

  function getLimaDateYmd(offsetDays) {
    return getLimaDateIso(offsetDays).replace(/-/g, "");
  }

  /**
   * Metadatos y puntos pendientes de confirmación con el diccionario de datos
   * y el diseño lógico del equipo (actualizado con Tablas (1) (1).pdf).
   */
  var DEMO_META = {
    fechaCorteDemo: "20261024",
    fechaDemo: "20261025",
    horaDemoBase: "101500",
    canales: [
      { cod_canal: "CAN1A", nombre: "Web", origen: "PDF" },
      { cod_canal: "CAN1B", nombre: "Presencial", origen: "PDF" },
      { cod_canal: "CAN1C", nombre: "Teléfono", origen: "PDF" }
    ],
    pendientesValidar: [
      "Horario del lote 20260002 (20261005 08:00–09:00, 60 min) frente a SRV002 (90 min): se conserva como ejemplo PDF y se excluye en corridas Batch nuevas.",
      "Cifras oficiales de PC4 y rangos de aprobación gerencial para HIST_KPI_TIEMPO.",
      "Confirmación formal de si Tablas (2).pdf sustituye al diccionario anterior antes de migrar códigos o reemplazar CUENTA_MANTENIMIENTO.",
      "Regla de tolerancia eléctrica (RGL-VOLT) y umbrales definitivos de consumo auxiliar de repuestos."
    ]
  };

  /**
   * Construye los 30 registros preformateados de BITACORA_MOV_CANAL (10 por canal)
   * según Tablas (1) (1).pdf (corr 7 dígitos, cod_venta 15 dígitos, hor_mov 6 dígitos, estado_trx).
   */
  function buildInitialBitacoraCanal() {
    var canales = ["CAN1A", "CAN1B", "CAN1C"];
    var rows = [];
    for (var c = 0; c < canales.length; c++) {
      var codCanal = canales[c];
      for (var i = 1; i <= 10; i++) {
        var corr = String(i).padStart(7, "0");
        rows.push({
          cod_canal: codCanal,
          corr: corr,
          cod_venta: "",
          cod_lote: "",
          cod_ticket: "",
          tipo_doc: "",
          cod_cliente: "",
          nro_serie: "",
          cod_serv: "",
          mto_operac: null,
          fec_mov: "",
          hor_mov: "",
          estado_trx: "L", // L: Libre, R: Reservado, V: Vendido, A: Anulado
          origen: "PDF"
        });
      }
    }
    return rows;
  }

  function round2(val) {
    return Math.round(Number(val || 0) * 100) / 100;
  }

  function buildKpiTiempoRecord(cfg) {
    var filas = (cfg.filasBase || []).map(function (item) {
      var dentro = Number(item.dentro_tiempo || 0);
      var fuera = Number(item.fuera_tiempo || 0);
      var cerrados = dentro + fuera;
      var pct = cerrados > 0 ? round2((dentro * 100) / cerrados) : 0;
      var nivel = pct >= 90 ? "Alto" : pct >= 60 ? "Medio" : "Bajo";
      var decision = item.decision || (
        nivel === "Alto"
          ? "Mantener la planificación."
          : nivel === "Medio"
            ? "Revisar los retrasos."
            : "Revisar la duración estimada y los recursos asignados."
      );
      return {
        cod_serv: item.cod_serv,
        desc_serv: item.desc_serv,
        duracion_min: Number(item.duracion_min || 0),
        dentro_tiempo: dentro,
        fuera_tiempo: fuera,
        porcentaje: pct,
        nivel: nivel,
        decision: decision
      };
    });
    var dentroSum = filas.reduce(function (acc, f) { return acc + f.dentro_tiempo; }, 0);
    var fueraSum = filas.reduce(function (acc, f) { return acc + f.fuera_tiempo; }, 0);
    return {
      periodo: cfg.periodo,
      origen: cfg.origen || "DEMO",
      etiqueta_origen: cfg.etiqueta_origen || "Datos de demostración",
      formula: cfg.formula || "Cerrados dentro de tiempo (duracion_real_seg <= duracion_min × 60) ÷ cerrados totales × 100",
      rangos: cfg.rangos || "Propuestos (demo): >= 90 % mantener la planificación | 60 % a < 90 % revisar los retrasos | < 60 % revisar la duración estimada y los recursos asignados",
      control: {
        cerrados_totales: dentroSum + fueraSum,
        dentro_duracion: dentroSum,
        fuera_duracion: fueraSum
      },
      filas: filas
    };
  }

  function buildKpiTecnicoRecord(cfg) {
    var filas = (cfg.filasBase || []).map(function (item) {
      var realiz = Number(item.realizadas || 0);
      var fall = Number(item.fallidas || 0);
      var tot = realiz + fall;
      var pct = tot > 0 ? round2((realiz * 100) / tot) : 0;
      var nivel = pct >= 95 ? "Alto" : pct >= 85 ? "Medio" : "Bajo";
      var decision = item.decision || (
        nivel === "Alto"
          ? "Mantener desempeño y estándar operativo."
          : nivel === "Medio"
            ? "Seguimiento: monitorear fallas y control técnico."
            : "Capacitación y mejora técnica en procedimientos críticos."
      );
      return {
        cod_tecnico: item.cod_tecnico,
        nom_tecnico: item.nom_tecnico,
        realizadas: realiz,
        fallidas: fall,
        efectividad: pct,
        nivel: nivel,
        decision: decision
      };
    });
    var realizSum = filas.reduce(function (acc, f) { return acc + f.realizadas; }, 0);
    var fallSum = filas.reduce(function (acc, f) { return acc + f.fallidas; }, 0);
    var dCtrl = cfg.controlDescarga || {};
    var excl = Number(dCtrl.excluidos || 0);
    var rech = Number(dCtrl.rechazados || 0);
    var proc = Number(dCtrl.procesados || 0);
    return {
      periodo: cfg.periodo,
      origen: cfg.origen || "DEMO",
      etiqueta_origen: cfg.etiqueta_origen || "Datos de demostración",
      formula: cfg.formula || "Realizadas ÷ (realizadas + fallidas) × 100 (excluye acciones pendientes)",
      rangos: cfg.rangos || "95 % a 100 %: mantener desempeño | 85 % a < 95 %: seguimiento | < 85 %: capacitación y mejora técnica",
      control: {
        descargados: excl + rech + proc,
        excluidos: excl,
        rechazados: rech,
        procesados: proc,
        acciones_totales: realizSum + fallSum,
        realizadas: realizSum,
        fallidas: fallSum
      },
      filas: filas
    };
  }

  function buildKpiCapacidadRecord(cfg) {
    var filas = (cfg.filasBase || []).map(function (item) {
      var ejec = Number(item.ejecutados || 0);
      var prog = Number(item.programados || 0);
      var pct = prog > 0 ? round2((ejec * 100) / prog) : 0;
      var nivel = pct >= 85 ? "Alto" : pct >= 60 ? "Medio" : "Bajo";
      var decision = item.decision || (
        nivel === "Alto"
          ? "Mantener la programación actual; capacidad bien aprovechada."
          : nivel === "Medio"
            ? "Ajustar asignación y ventanas de programación."
            : "Revisar demanda, reprogramación y balanceo de islas."
      );
      return {
        cod_serv: item.cod_serv,
        desc_serv: item.desc_serv,
        ejecutados: ejec,
        programados: prog,
        aprovechamiento: pct,
        nivel: nivel,
        decision: decision
      };
    });
    var progSum = filas.reduce(function (acc, f) { return acc + f.programados; }, 0);
    var ejecSum = filas.reduce(function (acc, f) { return acc + f.ejecutados; }, 0);
    var lCtrl = cfg.controlLotes || {};
    var excl = Number(lCtrl.lotes_excluidos || 0);
    var rech = Number(lCtrl.lotes_rechazados || 0);
    var proc = Number(lCtrl.lotes_procesados || 0);
    return {
      periodo: cfg.periodo,
      origen: cfg.origen || "DEMO",
      etiqueta_origen: cfg.etiqueta_origen || "Datos de demostración",
      formula: cfg.formula || "Ejecutados ÷ programados × 100",
      rangos: cfg.rangos || "85 % a 100 %: Alto (mantener programación) | 60 % a < 85 %: Medio (ajustar asignación y ventanas) | < 60 %: Bajo (revisar demanda, reprogramación y balanceo)",
      control: {
        lotes_totales: excl + rech + proc,
        lotes_excluidos: excl,
        lotes_rechazados: rech,
        lotes_procesados: proc,
        programados_totales: progSum,
        ejecutados_totales: ejecSum,
        no_ejecutados_totales: Math.max(0, progSum - ejecSum)
      },
      filas: filas
    };
  }

  var DEMO_SEED = {
    // Catálogo de familias de equipos (Tablas (1) (1).pdf + familias ampliadas para repuestos)
    CATALOGO_FAMILIAS: [
      { cod_familia: "CEL", nom_familia: "Celulares", estado: "A", origen: "PDF" },
      { cod_familia: "LAP1", nom_familia: "Laptops", estado: "A", origen: "DEMO" },
      { cod_familia: "IMP1", nom_familia: "Impresoras", estado: "A", origen: "DEMO" },
      { cod_familia: "TAB1", nom_familia: "Tablets", estado: "A", origen: "DEMO" },
      { cod_familia: "PC01", nom_familia: "PC de escritorio", estado: "A", origen: "DEMO" }
    ],

    // Catálogo de servicios (PDF + 1 servicio auxiliar tipo E para pruebas)
    CATALOGO_SERVICIOS: [
      {
        cod_serv: "SRV001",
        desc_serv: "Cambio de pantalla",
        cod_familia: "CEL",
        cod_tipo_mant: "C",
        cod_esp: "E01",
        cod_protocolo: "PROT01",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 60,
        tarifa: 150.00,
        estado: "A",
        es_diagnostico: false,
        origen: "PDF"
      },
      {
        cod_serv: "SRV002",
        desc_serv: "Cambio de batería",
        cod_familia: "CEL",
        cod_tipo_mant: "P",
        cod_esp: "E02",
        flujo_esp: "E01 (ISL1) -> E02 (ISL3)",
        cod_protocolo: "PROT02",
        cod_politica: "POL-001",
        cod_regla: "RGL-PREV",
        unidad_metrica: "HORAS",
        valor_metrica: 10000,
        duracion_min: 90,
        tarifa: 200.00,
        estado: "A",
        es_diagnostico: false,
        origen: "PDF"
      },
      {
        cod_serv: "SRV003",
        desc_serv: "Diagnóstico integral y calibración",
        cod_familia: "CEL",
        cod_tipo_mant: "P",
        cod_esp: "E01",
        cod_protocolo: "PROT03",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "MESES",
        valor_metrica: 6,
        duracion_min: 45,
        tarifa: 80.00,
        estado: "A",
        es_diagnostico: true,
        origen: "PDF"
      },
      {
        cod_serv: "SRV004",
        desc_serv: "Atención correctiva por cortocircuito",
        cod_familia: "CEL",
        cod_tipo_mant: "C",
        cod_esp: "E02",
        cod_protocolo: "PROT04",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 60,
        tarifa: 260.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVL01",
        desc_serv: "Mantenimiento térmico completo",
        cod_familia: "LAP1",
        cod_tipo_mant: "P",
        cod_esp: "E01",
        cod_protocolo: "PROTL01",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "MES",
        valor_metrica: 12,
        duracion_min: 60,
        tarifa: 70.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVL02",
        desc_serv: "Reballing de chip gráfico BGA",
        cod_familia: "LAP1",
        cod_tipo_mant: "C",
        cod_esp: "E02",
        cod_protocolo: "PROTL02",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 180,
        tarifa: 220.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVL03",
        desc_serv: "Cambio de teclado retroiluminado",
        cod_familia: "LAP1",
        cod_tipo_mant: "C",
        cod_esp: "E01",
        cod_protocolo: "PROTL03",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 50,
        tarifa: 55.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVI01",
        desc_serv: "Limpieza y ajuste mecánico",
        cod_familia: "IMP1",
        cod_tipo_mant: "P",
        cod_esp: "E01",
        cod_protocolo: "PROTI01",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "MES",
        valor_metrica: 6,
        duracion_min: 90,
        tarifa: 75.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVI02",
        desc_serv: "Desatasco y calibración de inyectores",
        cod_familia: "IMP1",
        cod_tipo_mant: "C",
        cod_esp: "E01",
        cod_protocolo: "PROTI02",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 60,
        tarifa: 65.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVT01",
        desc_serv: "Cambio de puerto de carga USB-C",
        cod_familia: "TAB1",
        cod_tipo_mant: "C",
        cod_esp: "E02",
        cod_protocolo: "PROTT01",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 40,
        tarifa: 50.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVT02",
        desc_serv: "Cambio de batería interna de litio",
        cod_familia: "TAB1",
        cod_tipo_mant: "C",
        cod_esp: "E02",
        cod_protocolo: "PROTT02",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 45,
        tarifa: 55.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVD01",
        desc_serv: "Limpieza interna y revisión de ventilación",
        cod_familia: "PC01",
        cod_tipo_mant: "P",
        cod_esp: "E01",
        cod_protocolo: "PROTD01",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "MES",
        valor_metrica: 12,
        duracion_min: 60,
        tarifa: 80.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      },
      {
        cod_serv: "SRVD02",
        desc_serv: "Cambio de memoria RAM DDR4",
        cod_familia: "PC01",
        cod_tipo_mant: "C",
        cod_esp: "E01",
        cod_protocolo: "PROTD02",
        cod_politica: "POL-001",
        cod_regla: "RGL-TEMP",
        unidad_metrica: "No aplica",
        valor_metrica: null,
        duracion_min: 35,
        tarifa: 50.00,
        estado: "A",
        es_diagnostico: false,
        origen: "DEMO"
      }
    ],

    // Catálogo de repuestos (auxiliar de demostración coherente con protocolos y taller)
    CATALOGO_REPUESTOS: [
      {
        cod_repuesto: "REP001",
        cod_familia: "CEL",
        nro_parte: "PN-SCR-OLED-01",
        desc_repuesto: "Módulo pantalla OLED 6.5\"",
        precio_unit: 95.00,
        stock_actual: 8,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REP002",
        cod_familia: "CEL",
        nro_parte: "PN-BAT-LI5000",
        desc_repuesto: "Batería Li-Ion 5000 mAh",
        precio_unit: 65.00,
        stock_actual: 6,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REP003",
        cod_familia: "CEL",
        nro_parte: "PN-ADH-SEAL-03",
        desc_repuesto: "Kit de sellado térmico y adhesivo",
        precio_unit: 18.50,
        stock_actual: 15,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REP004",
        cod_familia: "CEL",
        nro_parte: "PN-CON-USBC-04",
        desc_repuesto: "Módulo conector y protección de carga",
        precio_unit: 42.00,
        stock_actual: 2,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REP005",
        cod_familia: "CEL",
        nro_parte: "PN-PASTA-TH-05",
        desc_repuesto: "Insumo de calibración térmica (inactivo)",
        precio_unit: 12.00,
        stock_actual: 0,
        estado: "I",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPLA001",
        cod_familia: "LAP1",
        nro_parte: "B156HAN02.1",
        desc_repuesto: "Pantalla IPS FHD de 15,6 pulgadas",
        precio_unit: 260.00,
        stock_actual: 5,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPLA002",
        cod_familia: "LAP1",
        nro_parte: "PK131EM2A00",
        desc_repuesto: "Teclado retroiluminado en español",
        precio_unit: 85.00,
        stock_actual: 8,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPIM001",
        cod_familia: "IMP1",
        nro_parte: "RL1-2593-000",
        desc_repuesto: "Rodillo de arrastre de papel",
        precio_unit: 42.00,
        stock_actual: 12,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPIM002",
        cod_familia: "IMP1",
        nro_parte: "FA04000",
        desc_repuesto: "Cabezal de impresión MicroPiezo",
        precio_unit: 215.00,
        stock_actual: 3,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPTA001",
        cod_familia: "TAB1",
        nro_parte: "SP3676B1A",
        desc_repuesto: "Batería Li-ion para tablet, 6000 mAh",
        precio_unit: 95.00,
        stock_actual: 4,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPTA002",
        cod_familia: "TAB1",
        nro_parte: "PN-TAB-USBC-01",
        desc_repuesto: "Placa de carga USB-C para tablet",
        precio_unit: 38.00,
        stock_actual: 0,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPPC001",
        cod_familia: "PC01",
        nro_parte: "100-000000031",
        desc_repuesto: "Procesador de escritorio socket AM4",
        precio_unit: 490.00,
        stock_actual: 2,
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_repuesto: "REPPC002",
        cod_familia: "PC01",
        nro_parte: "PN-DDR4-8G-2666",
        desc_repuesto: "Memoria RAM DDR4 de 8 GB para PC",
        precio_unit: 115.00,
        stock_actual: 6,
        estado: "A",
        origen: "DEMO"
      }
    ],

    // Catálogo de protocolos con etapas cuya suma da la duración total
    CATALOGO_PROTOCOLOS: [
      {
        cod_protocolo: "PROT01",
        nom_protocolo: "Cambio de Pantalla",
        desc_protocolo: "Desmontaje térmico, reemplazo de módulo OLED y prueba de sellado.",
        estado: "A",
        origen: "PDF",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Apertura controlada y control térmico inicial",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación térmica IR-200 / Kit ESD",
            cod_regla_sensor: "RGL-TEMP"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Desconexión, montaje de pantalla y calibración táctil",
            dur_etapa_min: 25,
            cod_repuesto: "REP001",
            cant_rep_req: 1,
            maquinaria_herramienta: "Mesa ESD / Microdestornillador de torque",
            cod_regla_sensor: ""
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Sellado y verificación de estanqueidad por presión",
            dur_etapa_min: 15,
            cod_repuesto: "REP003",
            cant_rep_req: 1,
            maquinaria_herramienta: "Cámara de presión P-300",
            cod_regla_sensor: "RGL-PRES"
          }
        ]
      },
      {
        cod_protocolo: "PROT02",
        nom_protocolo: "Cambio de Batería",
        desc_protocolo: "Inspección inicial en ISL1 seguida de microsoldadura y sellado en ISL3.",
        estado: "A",
        origen: "PDF",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            cod_isla_sug: "ISL1",
            desc_etapa: "Diagnóstico eléctrico previo y apertura en ISL1",
            dur_etapa_min: 25,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación térmica IR-200",
            cod_regla_sensor: "RGL-TEMP"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E02",
            cod_isla_sug: "ISL3",
            desc_etapa: "Reemplazo de batería y microsoldadura en ISL3",
            dur_etapa_min: 45,
            cod_repuesto: "REP002",
            cant_rep_req: 1,
            maquinaria_herramienta: "Estación microsoldadura MS-90",
            cod_regla_sensor: ""
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E02",
            cod_isla_sug: "ISL3",
            desc_etapa: "Cierre y prueba final de presión en ISL3",
            dur_etapa_min: 20,
            cod_repuesto: "REP003",
            cant_rep_req: 1,
            maquinaria_herramienta: "Cámara de presión P-300",
            cod_regla_sensor: "RGL-PRES"
          }
        ]
      },
      {
        cod_protocolo: "PROT03",
        nom_protocolo: " Diagnóstico Integral y Calibración",
        desc_protocolo: "Evaluación integral para equipos sin falla definida o preventivo semestral.",
        estado: "A",
        origen: "PDF",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Lectura térmica y revisión de bus de datos",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Analizador lógico AL-40",
            cod_regla_sensor: "RGL-TEMP"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Calibración de sensores y reporte de diagnóstico",
            dur_etapa_min: 25,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Cámara de presión P-300",
            cod_regla_sensor: "RGL-PRES"
          }
        ]
      },
      {
        cod_protocolo: "PROT04",
        nom_protocolo: "Emergencia Cortocircuito",
        desc_protocolo: "Aislamiento de corto en placa y reposición de protección de carga.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E02",
            desc_etapa: "Control térmico e inspección bajo microscopio",
            dur_etapa_min: 30,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación microsoldadura MS-90",
            cod_regla_sensor: "RGL-TEMP"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E02",
            desc_etapa: "Reemplazo de módulo de protección y prueba de carga",
            dur_etapa_min: 30,
            cod_repuesto: "REP004",
            cant_rep_req: 1,
            maquinaria_herramienta: "Fuente regulada FR-30",
            cod_regla_sensor: "RGL-PRES"
          }
        ]
      },
      {
        cod_protocolo: "PROTL01",
        nom_protocolo: "Mantenimiento Térmico Laptop",
        desc_protocolo: "Desarmado, limpieza de ductos/ventiladores, renovación de pasta térmica y prueba bajo carga.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Diagnóstico térmico inicial y apertura de chasis de laptop",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación térmica IR-200 / Kit ESD",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Limpieza de disipador, turbina y renovación de compuesto térmico",
            dur_etapa_min: 25,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Soplador antiestático / Kit ESD",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Cierre de carcasa y prueba de estabilidad térmica",
            dur_etapa_min: 15,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Analizador lógico AL-40",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTL02",
        nom_protocolo: "Reballing Chip Gráfico BGA",
        desc_protocolo: "Desmontaje de placa madre, reballing BGA controlado y validación térmica de video.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E02",
            desc_etapa: "Inspección eléctrica previa y extracción de tarjeta madre",
            dur_etapa_min: 40,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación microsoldadura MS-90 / Kit ESD",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E02",
            desc_etapa: "Desoldado BGA, limpieza de pads, reesferado y soldadura",
            dur_etapa_min: 90,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación microsoldadura MS-90 / Precalentador IR",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E02",
            desc_etapa: "Ensamble y prueba prolongada de estrés gráfico",
            dur_etapa_min: 50,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Fuente regulada FR-30",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTL03",
        nom_protocolo: "Cambio de Teclado Retroiluminado",
        desc_protocolo: "Desmontaje superior, reemplazo de teclado retroiluminado en español y prueba de matriz.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Desconexión de batería y desmontaje de teclado averiado",
            dur_etapa_min: 15,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Mesa ESD / Microdestornillador de torque",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Instalación de teclado retroiluminado y conexión de flex LED",
            dur_etapa_min: 25,
            cod_repuesto: "REPLA002",
            cant_rep_req: 1,
            maquinaria_herramienta: "Mesa ESD / Kit ESD",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Verificación de teclas, retroiluminación y sellado de carcasa",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Analizador lógico AL-40",
            cod_regla_sensor: "",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTI01",
        nom_protocolo: "Limpieza y Ajuste Mecánico Impresora",
        desc_protocolo: "Mantenimiento preventivo del tren de arrastre, reemplazo de rodillo y calibración mecánica.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Inspección de alimentación de papel y desmontaje de cubiertas",
            dur_etapa_min: 30,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Kit de ajuste mecánico / Mesa ESD",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Limpieza de guías, lubricación de ejes y cambio de rodillo de arrastre",
            dur_etapa_min: 40,
            cod_repuesto: "REPIM001",
            cant_rep_req: 1,
            maquinaria_herramienta: "Kit de calibración mecánica",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Alineación de sensores ópticos y prueba continua de impresión",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Banco de pruebas de impresión",
            cod_regla_sensor: "",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTI02",
        nom_protocolo: "Desatasco y Calibración de Inyectores",
        desc_protocolo: "Limpieza por ultrasonido/presión, reemplazo de cabezal MicroPiezo si aplica y calibración.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Test de inyectores, purga de conductos y retiro de bloque",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación de purga de tinta",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Desatasco / reemplazo de cabezal MicroPiezo y cebado",
            dur_etapa_min: 25,
            cod_repuesto: "REPIM002",
            cant_rep_req: 1,
            maquinaria_herramienta: "Cámara de presión P-300",
            cod_regla_sensor: "RGL-PRES",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Calibración bidireccional y validación de patrón de color",
            dur_etapa_min: 15,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Banco de pruebas de impresión",
            cod_regla_sensor: "",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTT01",
        nom_protocolo: "Cambio de Puerto USB-C Tablet",
        desc_protocolo: "Apertura controlada, reemplazo de placa de carga USB-C y verificación eléctrica.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E02",
            desc_etapa: "Apertura térmica de pantalla y medición de consumo inicial",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación térmica IR-200",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E02",
            desc_etapa: "Sustitución y fijación de placa de carga USB-C para tablet",
            dur_etapa_min: 20,
            cod_repuesto: "REPTA002",
            cant_rep_req: 1,
            maquinaria_herramienta: "Estación microsoldadura MS-90",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E02",
            desc_etapa: "Prueba de carga rápida, datos OTG y sellado",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Fuente regulada FR-30",
            cod_regla_sensor: "",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTT02",
        nom_protocolo: "Protocolo Cambio de Batería Interna Tablet",
        desc_protocolo: "Extracción segura de celda degradada, montaje de batería 6000 mAh y prueba térmica.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E02",
            desc_etapa: "Ablandamiento adhesivo y retiro seguro de batería agotada",
            dur_etapa_min: 15,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Estación térmica IR-200 / Kit ESD",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E02",
            desc_etapa: "Instalación de batería Li-ion 6000 mAh y calibración de controlador",
            dur_etapa_min: 20,
            cod_repuesto: "REPTA001",
            cant_rep_req: 1,
            maquinaria_herramienta: "Mesa ESD / Fuente regulada FR-30",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E02",
            desc_etapa: "Cierre de display y prueba de ciclo de carga",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Cámara de presión P-300",
            cod_regla_sensor: "RGL-PRES",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTD01",
        nom_protocolo: "Limpieza Interna y Ventilación PC",
        desc_protocolo: "Mantenimiento preventivo anual de gabinete, fuente, ventiladores y flujo de aire.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Inspección de flujo de aire, temperaturas base y desmontaje de paneles",
            dur_etapa_min: 20,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Mesa ESD / Termómetro IR",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Limpieza profunda de placa, disipador CPU, filtros y ventiladores",
            dur_etapa_min: 25,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Soplador antiestático / Kit ESD",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Verificación de RPM, voltajes de fuente y estabilidad térmica",
            dur_etapa_min: 15,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Analizador lógico AL-40",
            cod_regla_sensor: "RGL-TEMP",
            origen: "DEMO"
          }
        ]
      },
      {
        cod_protocolo: "PROTD02",
        nom_protocolo: "Cambio de Memoria RAM DDR4",
        desc_protocolo: "Diagnóstico de bancos DIMM, instalación de módulo DDR4 8 GB y prueba de memoria.",
        estado: "A",
        origen: "DEMO",
        etapas: [
          {
            nro_etapa: 1,
            cod_transaccion: "TRX-01",
            cod_accion: "ACC-01",
            cod_esp: "E01",
            desc_etapa: "Descarga estática, diagnóstico de ranuras DIMM y retiro de módulo",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Mesa ESD / Pulsera antiestática",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 2,
            cod_transaccion: "TRX-02",
            cod_accion: "ACC-02",
            cod_esp: "E01",
            desc_etapa: "Instalación de memoria RAM DDR4 de 8 GB y ajuste de perfil",
            dur_etapa_min: 15,
            cod_repuesto: "REPPC002",
            cant_rep_req: 1,
            maquinaria_herramienta: "Kit ESD",
            cod_regla_sensor: "",
            origen: "DEMO"
          },
          {
            nro_etapa: 3,
            cod_transaccion: "TRX-03",
            cod_accion: "ACC-03",
            cod_esp: "E01",
            desc_etapa: "Prueba de arranque dual-channel y verificación de memoria",
            dur_etapa_min: 10,
            cod_repuesto: "",
            cant_rep_req: 0,
            maquinaria_herramienta: "Analizador lógico AL-40",
            cod_regla_sensor: "",
            origen: "DEMO"
          }
        ]
      }
    ],

    // Reglas y políticas
    CATALOGO_REGLAS: [
      {
        cod_regla: "RGL-TEMP",
        desc_regla: "Umbral máximo de temperatura en estación térmica",
        magnitud: "Temperatura",
        unidad: "°C",
        operador_comp: "<=",
        valor_umbral: 80.00,
        accion_verdad: "Registrar estado N (Normal) y continuar etapa",
        accion_falso: "Registrar estado A (Alerta), marcar falla y exigir reproceso",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_regla: "RGL-PRES",
        desc_regla: "Umbral máximo de presión en cámara de sellado",
        magnitud: "Presión",
        unidad: "kPa",
        operador_comp: "<=",
        valor_umbral: 250.00,
        accion_verdad: "Registrar estado N (Normal) y aprobar sellado",
        accion_falso: "Registrar estado A (Alerta), marcar etapa F (Fallida) y exigir reproceso",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_regla: "RGL-PREV",
        desc_regla: "Recomendación de mantenimiento preventivo por horas acumuladas",
        magnitud: "Horas de uso",
        unidad: "horas",
        operador_comp: ">=",
        valor_umbral: 10000.00,
        accion_verdad: "Sugerir SRV002 (Cambio de batería) en cotización y marcar preventivo vencido",
        accion_falso: "Mantener equipo en condición preventiva vigente",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_regla: "RGL-VOLT",
        desc_regla: "Tolerancia máxima de voltaje de carga rápida (pendiente de diccionario)",
        magnitud: "Voltaje",
        unidad: "V",
        operador_comp: "<=",
        valor_umbral: 5.25,
        accion_verdad: "Registrar lectura N (Normal)",
        accion_falso: "Registrar lectura A (Alerta) y revisar módulo",
        estado: "I",
        origen: "DEMO",
        pendiente_validacion: true
      }
    ],

    CATALOGO_POLITICAS: [
      {
        cod_politica: "POL-001",
        nom_politica: "Anulación previa a ejecución o consumo en taller",
        desc_politica: "Solo se permite anular reservas (R) o ventas (V) sin acciones ejecutadas ni repuestos consumidos en taller; al anular, el ticket vuelve a D.",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_politica: "POL-002",
        nom_politica: "Actualización de acumuladores en cierre Batch nocturno",
        desc_politica: "Los acumuladores de MAESTRA_CLIENTES no se alteran en operaciones online; se consolidan en el cierre Batch nocturno.",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_politica: "POL-003",
        nom_politica: "Escalamiento por falla adicional detectada",
        desc_politica: "Toda falla adicional fuera del alcance del protocolo requiere autorización expresa del cliente y generación de un ticket separado.",
        estado: "A",
        origen: "PDF",
        pendiente_validacion: false
      },
      {
        cod_politica: "POL-004",
        nom_politica: "Rangos y decisión gerencial de Tiempo Estimado",
        desc_politica: "Los umbrales de cumplimiento para HIST_KPI_TIEMPO quedan pendientes de validar con el diseño lógico definitivo.",
        estado: "P",
        origen: "DEMO",
        pendiente_validacion: true
      }
    ],

    // Recursos internos (PDF)
    RECURSOS_ISLAS: [
      {
        cod_isla: "ISL1",
        nom_isla: "Isla Electrónica 1",
        cod_esp: "E01",
        maquinaria: "Estación térmica IR-200 / Analizador AL-40",
        estado: "A",
        origen: "PDF"
      },
      {
        cod_isla: "ISL2",
        nom_isla: "Isla Electrónica 2",
        cod_esp: "E01",
        maquinaria: "Cámara de presión P-300 / Kit ESD",
        estado: "A",
        origen: "PDF"
      },
      {
        cod_isla: "ISL3",
        nom_isla: "Isla Microsoldadura y Batería",
        cod_esp: "E02",
        maquinaria: "Estación microsoldadura MS-90 / Cámara P-300",
        estado: "A",
        origen: "PDF"
      }
    ],

    RECURSOS_TECNICOS: [
      {
        cod_tecnico: "100001",
        nom_tecnico: "Carlos Mendoza (Técnico Sénior E01)",
        cod_esp: "E01",
        tipo_tecnico: "S",
        nivel: "Sénior",
        fec_ingreso: "20230315",
        tot_serv_realiz: 19,
        tot_serv_fall: 3,
        fec_ult_act: "20261025",
        estado: "A",
        origen: "PDF"
      },
      {
        cod_tecnico: "100002",
        nom_tecnico: "Elena Rojas (Técnico Sénior E02)",
        cod_esp: "E02",
        tipo_tecnico: "S",
        nivel: "Sénior",
        fec_ingreso: "20220801",
        tot_serv_realiz: 21,
        tot_serv_fall: 1,
        fec_ult_act: "20261025",
        estado: "A",
        origen: "PDF"
      },
      {
        cod_tecnico: "100003",
        nom_tecnico: "Diego Vargas (Técnico Júnior E01)",
        cod_esp: "E01",
        tipo_tecnico: "J",
        nivel: "Júnior",
        fec_ingreso: "20250110",
        tot_serv_realiz: 9,
        tot_serv_fall: 1,
        fec_ult_act: "20261020",
        estado: "A",
        origen: "DEMO"
      },
      {
        cod_tecnico: "100004",
        nom_tecnico: "Sofía Castro (Técnico Júnior E02)",
        cod_esp: "E02",
        tipo_tecnico: "J",
        nivel: "Júnior",
        fec_ingreso: "20240618",
        tot_serv_realiz: 12,
        tot_serv_fall: 2,
        fec_ult_act: "20261018",
        estado: "V",
        origen: "DEMO"
      },
      {
        cod_tecnico: "100005",
        nom_tecnico: "Jorge Navarro (Técnico Júnior E01)",
        cod_esp: "E01",
        tipo_tecnico: "J",
        nivel: "Júnior",
        fec_ingreso: "20240205",
        tot_serv_realiz: 5,
        tot_serv_fall: 0,
        fec_ult_act: "20260930",
        estado: "I",
        origen: "DEMO"
      }
    ],

    // Calendario operativo de ensayo para el Batch (incluye conflicto de superposición y franja libre multi-isla)
    CALENDARIO_BATCH_DEMO: [
      {
        cod_slot: "CAL-01",
        fecha: "20261005",
        hora_inicio: "0800",
        hora_fin: "0900",
        cod_serv: "SRV002",
        tip_cola: "P",
        excluir_por_conflicto: true,
        motivo_exclusion: "Ventana de 60 min (0800–0900) incompatible con SRV002 (90 min); se conserva lote 20260002 como ejemplo del PDF.",
        origen: "PDF"
      },
      {
        cod_slot: "CAL-02",
        fecha: "20261026",
        hora_inicio: "0800",
        hora_fin: "1100",
        cod_serv: "SRV001",
        tip_cola: "N",
        excluir_por_conflicto: false,
        origen: "DEMO"
      },
      {
        cod_slot: "CAL-03",
        fecha: "20261026",
        hora_inicio: "0900",
        hora_fin: "1200",
        cod_serv: "SRV002",
        tip_cola: "P",
        excluir_por_conflicto: false,
        origen: "DEMO"
      },
      {
        cod_slot: "CAL-03B",
        fecha: "20261026",
        hora_inicio: "1400",
        hora_fin: "1700",
        cod_serv: "SRV002",
        tip_cola: "P",
        excluir_por_conflicto: false,
        origen: "DEMO"
      },
      {
        cod_slot: "CAL-04",
        fecha: "20261027",
        hora_inicio: "0800",
        hora_fin: "0930",
        cod_serv: "SRV003",
        tip_cola: "N",
        excluir_por_conflicto: false,
        origen: "DEMO"
      },
      {
        cod_slot: "CAL-05",
        fecha: "20261027",
        hora_inicio: "1000",
        hora_fin: "1200",
        cod_serv: "SRV004",
        tip_cola: "E",
        excluir_por_conflicto: false,
        origen: "DEMO"
      }
    ],

    // Clientes base (PDF) + registros ficticios coherentes con MAESTRA_CLIENTES de Tablas (2).pdf
    MAESTRA_CLIENTES: [
      {
        tipo_doc: "01",
        cod_cliente: "45892134",
        razon_nombre: "Lucía Paredes (Cliente Fiel Ref.)",
        cat_cliente: "F",
        saldo_inicial: 500.00,
        monto_total: 500.00,
        monto_total_actual: 500.00,
        nro_total_serv_solic: 2,
        nro_total_serv_rlz: 2,
        nro_total_serv_pend: 0,
        nro_total_serv_anu: 0,
        fec_ult_act: "20261003",
        estado: "A",
        origen: "PDF"
      },
      {
        tipo_doc: "01",
        cod_cliente: "10984312",
        razon_nombre: "Marco Salas (Cliente Nuevo Ref.)",
        cat_cliente: "N",
        saldo_inicial: 0.00,
        monto_total: 0.00,
        monto_total_actual: 0.00,
        nro_total_serv_solic: 0,
        nro_total_serv_rlz: 0,
        nro_total_serv_pend: 0,
        nro_total_serv_anu: 0,
        fec_ult_act: "20261003",
        estado: "A",
        origen: "PDF"
      },
      {
        tipo_doc: "01",
        cod_cliente: "72104598",
        razon_nombre: "Andrea Quispe (Cliente Nuevo Ref.)",
        cat_cliente: "N",
        saldo_inicial: 0.00,
        monto_total: 0.00,
        monto_total_actual: 0.00,
        nro_total_serv_solic: 0,
        nro_total_serv_rlz: 0,
        nro_total_serv_pend: 0,
        nro_total_serv_anu: 0,
        fec_ult_act: "20261003",
        estado: "A",
        origen: "PDF"
      },
      {
        tipo_doc: "01",
        cod_cliente: "41258963",
        razon_nombre: "Luis Herrera Flores",
        cat_cliente: "F",
        saldo_inicial: 200.00,
        monto_total: 400.00,
        monto_total_actual: 400.00,
        nro_total_serv_solic: 2,
        nro_total_serv_rlz: 2,
        nro_total_serv_pend: 0,
        nro_total_serv_anu: 0,
        fec_ult_act: "20261004",
        estado: "A",
        origen: "DEMO"
      },
      {
        tipo_doc: "06",
        cod_cliente: "20548791234",
        razon_nombre: "TecnoSoluciones Andinas S.A.C.",
        cat_cliente: "F",
        saldo_inicial: 850.00,
        monto_total: 1250.00,
        monto_total_actual: 1250.00,
        nro_total_serv_solic: 5,
        nro_total_serv_rlz: 4,
        nro_total_serv_pend: 1,
        nro_total_serv_anu: 0,
        fec_ult_act: "20261015",
        estado: "A",
        origen: "DEMO"
      },
      {
        tipo_doc: "01",
        cod_cliente: "76543210",
        razon_nombre: "Valeria Morales Cruz",
        cat_cliente: "N",
        saldo_inicial: 0.00,
        monto_total: 0.00,
        monto_total_actual: 0.00,
        nro_total_serv_solic: 1,
        nro_total_serv_rlz: 0,
        nro_total_serv_pend: 0,
        nro_total_serv_anu: 1,
        fec_ult_act: "20261010",
        estado: "I",
        origen: "DEMO"
      }
    ],

    // Activos base (PDF) con ult_cod_cta_mto según Tablas (1) (1).pdf
    MAESTRA_ACTIVOS: [
      {
        nro_serie: "CEL001",
        cod_familia: "CEL",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "Smartphone Serie X1",
        metrica_acum: 10200,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 1,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "20260410",
        ult_cod_cta_mto: "5000000002",
        estado: "A",
        origen: "PDF"
      },
      {
        nro_serie: "CEL002",
        cod_familia: "CEL",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "Smartphone Serie X2",
        metrica_acum: 9500,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 1,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "20261003",
        ult_cod_cta_mto: "5000000001",
        estado: "A",
        origen: "PDF"
      },
      {
        nro_serie: "CEL003",
        cod_familia: "CEL",
        tipo_doc: "01",
        cod_cliente: "72104598",
        modelo: "Smartphone Serie A5",
        metrica_acum: 1800,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 0,
        tot_mto_pend: 1,
        tot_fallas_hist: 0,
        fec_ult_mto: "20260915",
        ult_cod_cta_mto: "5000000003",
        estado: "A",
        origen: "PDF"
      },
      {
        nro_serie: "CEL004",
        cod_familia: "CEL",
        tipo_doc: "01",
        cod_cliente: "41258963",
        modelo: "Smartphone Serie M4",
        metrica_acum: 4200,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 1,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "20261004",
        ult_cod_cta_mto: "5000000004",
        estado: "A",
        origen: "DEMO"
      },
      {
        nro_serie: "LAP001",
        cod_familia: "LAP1",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "Laptop Ultrabook 15\"",
        metrica_acum: 4,
        unidad_metrica: "MES",
        tot_mto_realiz: 0,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "20260615",
        ult_cod_cta_mto: "",
        estado: "A",
        origen: "DEMO"
      },
      {
        nro_serie: "IMP001",
        cod_familia: "IMP1",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "Impresora Multifunción L3250",
        metrica_acum: 1450,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 1,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "20261018",
        ult_cod_cta_mto: "5000000006",
        estado: "A",
        origen: "DEMO"
      },
      {
        nro_serie: "TAB001",
        cod_familia: "TAB1",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "Tablet Pro 11\"",
        metrica_acum: 620,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 0,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "",
        ult_cod_cta_mto: "5000000007",
        estado: "A",
        origen: "DEMO"
      },
      {
        nro_serie: "PC001",
        cod_familia: "PC01",
        tipo_doc: "01",
        cod_cliente: "45892134",
        modelo: "PC Torre Workstation AM4",
        metrica_acum: 310,
        unidad_metrica: "HORAS",
        tot_mto_realiz: 0,
        tot_mto_pend: 0,
        tot_fallas_hist: 0,
        fec_ult_mto: "",
        ult_cod_cta_mto: "",
        estado: "A",
        origen: "DEMO"
      }
    ],

    // Lotes iniciales (3 de referencia PDF + 1 lote auxiliar DEMO para ensayo directo de taller sin romper cuadre E)
    MAESTRA_LOTE_TICKETS: [
      {
        cod_lote: "20260001",
        cod_serv: "SRV001",
        fecha: "20261003",
        hora_inicio: "0800",
        hora_fin: "1100",
        tot_prog: 3,
        tot_res: 0,
        tot_vend: 2,
        tot_disp: 1,
        tot_canc: 0,
        tot_ejec: 2,
        estado_lote: "A",
        nota_lote: "",
        origen: "PDF"
      },
      {
        cod_lote: "20260002",
        cod_serv: "SRV002",
        fecha: "20261005",
        hora_inicio: "0800",
        hora_fin: "0900",
        tot_prog: 2,
        tot_res: 0,
        tot_vend: 0,
        tot_disp: 2,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "A",
        nota_lote: "Ejemplo PDF: ventana 0800–0900 (60 min) frente a duración de catálogo 90 min.",
        origen: "PDF"
      },
      {
        cod_lote: "20260005",
        cod_serv: "SRV003",
        fecha: "20261025",
        hora_inicio: "0800",
        hora_fin: "0845",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 0,
        tot_disp: 1,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "A",
        nota_lote: "",
        origen: "PDF"
      },
      {
        cod_lote: "20260003",
        cod_serv: "SRV001",
        fecha: "20261025",
        hora_inicio: "0900",
        hora_fin: "1000",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 1,
        tot_disp: 0,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "G",
        nota_lote: "Lote auxiliar de demo para ensayar trazabilidad en taller sobre ticket vendido (V).",
        origen: "DEMO"
      },
      {
        cod_lote: "20260004",
        cod_serv: "SRV002",
        fecha: "20261004",
        hora_inicio: "0900",
        hora_fin: "1030",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 1,
        tot_disp: 0,
        tot_canc: 0,
        tot_ejec: 1,
        estado_lote: "C",
        nota_lote: "Lote auxiliar de demo cerrado para historial del técnico 100002.",
        origen: "DEMO"
      },
      {
        cod_lote: "20260006",
        cod_serv: "SRV001",
        fecha: "20261025",
        hora_inicio: "1030",
        hora_fin: "1130",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 1,
        tot_disp: 0,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "G",
        nota_lote: "Lote auxiliar de demo en proceso en taller para la cuenta del cliente de prueba.",
        origen: "DEMO"
      },
      {
        cod_lote: "20260007",
        cod_serv: "SRVL01",
        fecha: "20261026",
        hora_inicio: "1400",
        hora_fin: "1500",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 0,
        tot_disp: 1,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "A",
        nota_lote: "Lote auxiliar de demo para servicio de laptop (SRVL01).",
        origen: "DEMO"
      },
      {
        cod_lote: "20260008",
        cod_serv: "SRVI01",
        fecha: "20261018",
        hora_inicio: "0900",
        hora_fin: "1030",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 1,
        tot_disp: 0,
        tot_canc: 0,
        tot_ejec: 1,
        estado_lote: "C",
        nota_lote: "Lote de demo cerrado para impresora IMP001.",
        origen: "DEMO"
      },
      {
        cod_lote: "20260009",
        cod_serv: "SRVT02",
        fecha: "20261025",
        hora_inicio: "1130",
        hora_fin: "1215",
        tot_prog: 1,
        tot_res: 0,
        tot_vend: 1,
        tot_disp: 0,
        tot_canc: 0,
        tot_ejec: 0,
        estado_lote: "G",
        nota_lote: "Lote de demo pagado pendiente de ingreso a taller para tablet TAB001.",
        origen: "DEMO"
      }
    ],

    // Tickets iniciales (D/R/V/E según diccionario de Tablas (1) (1).pdf: sin campos comerciales)
    MAESTRA_TICKETS: [
      {
        cod_lote: "20260001",
        cod_ticket: "1000000101",
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        fecha: "20261003",
        hora_inicio: "0800",
        hora_fin: "0900",
        tip_cola: "N",
        estado_ticket: "E", // Ejecutado en taller (cuadra con tot_ejec = 2)
        maquinaria_herramienta: "Estación térmica IR-200 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260001",
        cod_ticket: "1000000102",
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        fecha: "20261003",
        hora_inicio: "0900",
        hora_fin: "1000",
        tip_cola: "N",
        estado_ticket: "E", // Ejecutado en taller (cuadra con tot_ejec = 2)
        maquinaria_herramienta: "Estación térmica IR-200 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260001",
        cod_ticket: "1000000103",
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        fecha: "20261003",
        hora_inicio: "1000",
        hora_fin: "1100",
        tip_cola: "N",
        estado_ticket: "D",
        maquinaria_herramienta: "Estación térmica IR-200 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260002",
        cod_ticket: "1000000104",
        cod_isla: "ISL1",
        ruta_islas: "ISL1 -> ISL3",
        cod_tecnico: "100002",
        fecha: "20261005",
        hora_inicio: "0800",
        hora_fin: "0900",
        tip_cola: "P",
        estado_ticket: "D",
        maquinaria_herramienta: "Estación MS-90 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260002",
        cod_ticket: "1000000105",
        cod_isla: "ISL1",
        ruta_islas: "ISL1 -> ISL3",
        cod_tecnico: "100002",
        fecha: "20261005",
        hora_inicio: "0800",
        hora_fin: "0900",
        tip_cola: "N",
        estado_ticket: "D",
        maquinaria_herramienta: "Estación MS-90 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260005",
        cod_ticket: "1000000106",
        cod_isla: "ISL2",
        cod_tecnico: "100001",
        fecha: "20261025",
        hora_inicio: "0800",
        hora_fin: "0845",
        tip_cola: "N",
        estado_ticket: "D",
        maquinaria_herramienta: "Analizador AL-40 / Cámara P-300",
        falla_adicional: null,
        origen: "PDF"
      },
      {
        cod_lote: "20260003",
        cod_ticket: "1000000107",
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        fecha: "20261025",
        hora_inicio: "0900",
        hora_fin: "1000",
        tip_cola: "N",
        estado_ticket: "V",
        maquinaria_herramienta: "Estación térmica IR-200 / Cámara P-300",
        falla_adicional: null,
        origen: "DEMO"
      },
      {
        cod_lote: "20260004",
        cod_ticket: "1000000108",
        cod_isla: "ISL3",
        cod_tecnico: "100002",
        fecha: "20261004",
        hora_inicio: "0900",
        hora_fin: "1030",
        tip_cola: "N",
        estado_ticket: "E",
        maquinaria_herramienta: "Estación MS-90 / Cámara P-300",
        falla_adicional: null,
        origen: "DEMO"
      },
      {
        cod_lote: "20260006",
        cod_ticket: "1000000109",
        cod_isla: "ISL2",
        cod_tecnico: "100001",
        fecha: "20261025",
        hora_inicio: "1030",
        hora_fin: "1130",
        tip_cola: "N",
        estado_ticket: "V",
        maquinaria_herramienta: "Estación térmica IR-200 / Analizador AL-40",
        falla_adicional: null,
        origen: "DEMO"
      },
      {
        cod_lote: "20260007",
        cod_ticket: "1000000110",
        cod_isla: "ISL2",
        cod_tecnico: "100003",
        fecha: "20261026",
        hora_inicio: "1400",
        hora_fin: "1500",
        tip_cola: "N",
        estado_ticket: "D",
        maquinaria_herramienta: "Estación térmica IR-200 / Kit ESD",
        falla_adicional: null,
        origen: "DEMO"
      },
      {
        cod_lote: "20260008",
        cod_ticket: "1000000111",
        cod_isla: "ISL2",
        cod_tecnico: "100003",
        fecha: "20261018",
        hora_inicio: "0900",
        hora_fin: "1030",
        tip_cola: "N",
        estado_ticket: "E",
        maquinaria_herramienta: "Kit de calibración mecánica / Mesa ESD",
        falla_adicional: null,
        origen: "DEMO"
      },
      {
        cod_lote: "20260009",
        cod_ticket: "1000000112",
        cod_isla: "ISL3",
        cod_tecnico: "100002",
        fecha: "20261025",
        hora_inicio: "1130",
        hora_fin: "1215",
        tip_cola: "N",
        estado_ticket: "V",
        maquinaria_herramienta: "Estación térmica IR-200 / Cámara P-300",
        falla_adicional: null,
        origen: "DEMO"
      }
    ],

    BITACORA_MOV_CANAL: buildInitialBitacoraCanal(),

    // Tabla 2.6 CUENTA_MANTENIMIENTO (Tablas (1) (1).pdf)
    CUENTA_MANTENIMIENTO: [
      {
        cod_cta_mto: "5000000001",
        cod_lote: "20260001",
        cod_ticket: "1000000101",
        nro_serie: "CEL002",
        cod_tecnico: "100001",
        cod_isla: "ISL1",
        fec_mto: "20261003",
        duracion_real_seg: 3600,
        tot_act_prog: 3,
        tot_act_realiz: 3,
        tot_act_pend: 0,
        tot_act_fall: 0,
        mto_repuestos: 113.50,
        ptr_ult_accion: "0000003",
        ptr_ult_monitoreo: "0000002",
        estado_mto: "C",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000002",
        cod_lote: "20260001",
        cod_ticket: "1000000102",
        nro_serie: "CEL001",
        cod_tecnico: "100001",
        cod_isla: "ISL1",
        fec_mto: "20261003",
        duracion_real_seg: 3500,
        tot_act_prog: 3,
        tot_act_realiz: 3,
        tot_act_pend: 0,
        tot_act_fall: 0,
        mto_repuestos: 0.00,
        ptr_ult_accion: "0000006",
        ptr_ult_monitoreo: "0000003",
        estado_mto: "C",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000003",
        cod_lote: "20260003",
        cod_ticket: "1000000107",
        nro_serie: "CEL003",
        cod_tecnico: "100001",
        cod_isla: "ISL1",
        fec_mto: "20261025",
        duracion_real_seg: 0,
        tot_act_prog: 3,
        tot_act_realiz: 0,
        tot_act_pend: 3,
        tot_act_fall: 0,
        mto_repuestos: 0.00,
        ptr_ult_accion: "0000000",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "P",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000004",
        cod_lote: "20260004",
        cod_ticket: "1000000108",
        nro_serie: "CEL004",
        cod_tecnico: "100002",
        cod_isla: "ISL3",
        fec_mto: "20261004",
        duracion_real_seg: 5100,
        tot_act_prog: 3,
        tot_act_realiz: 3,
        tot_act_pend: 0,
        tot_act_fall: 0,
        mto_repuestos: 65.00,
        ptr_ult_accion: "0000009",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "C",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000005",
        cod_lote: "20260006",
        cod_ticket: "1000000109",
        nro_serie: "CEL001",
        cod_tecnico: "100001",
        cod_isla: "ISL2",
        fec_mto: "20261025",
        duracion_real_seg: 1200,
        tot_act_prog: 3,
        tot_act_realiz: 1,
        tot_act_pend: 2,
        tot_act_fall: 0,
        mto_repuestos: 0.00,
        ptr_ult_accion: "0000010",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "P",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000006",
        cod_lote: "20260008",
        cod_ticket: "1000000111",
        nro_serie: "IMP001",
        cod_tecnico: "100003",
        cod_isla: "ISL2",
        fec_mto: "20261018",
        duracion_real_seg: 5100,
        tot_act_prog: 3,
        tot_act_realiz: 3,
        tot_act_pend: 0,
        tot_act_fall: 0,
        mto_repuestos: 42.00,
        ptr_ult_accion: "0000013",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "C",
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000007",
        cod_lote: "20260009",
        cod_ticket: "1000000112",
        nro_serie: "TAB001",
        cod_tecnico: "100002",
        cod_isla: "ISL3",
        fec_mto: "20261025",
        duracion_real_seg: 0,
        tot_act_prog: 3,
        tot_act_realiz: 0,
        tot_act_pend: 3,
        tot_act_fall: 0,
        mto_repuestos: 0.00,
        ptr_ult_accion: "0000000",
        ptr_ult_monitoreo: "0000000",
        estado_mto: "P",
        origen: "DEMO"
      }
    ],

    // Tabla 3.2 BITACORA_ACCIONES_MTO (Cadena simple por PRR, 52 bytes)
    BITACORA_ACCIONES_MTO: [
      {
        prr: "0000001",
        cod_cta_mto: "5000000001",
        cod_transaccion: "TRX-01",
        cod_accion: "ACC-01",
        fec_hora_fin: "20261003082000000",
        duracion_seg: 1200,
        estado_accion: "R",
        ant_accion_cta: "0000000",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Apertura térmica sin incidencias.",
        origen: "DEMO"
      },
      {
        prr: "0000002",
        cod_cta_mto: "5000000001",
        cod_transaccion: "TRX-02",
        cod_accion: "ACC-02",
        fec_hora_fin: "20261003084500000",
        duracion_seg: 1500,
        estado_accion: "R",
        ant_accion_cta: "0000001",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Pantalla reemplazada y calibrada.",
        origen: "DEMO"
      },
      {
        prr: "0000003",
        cod_cta_mto: "5000000001",
        cod_transaccion: "TRX-03",
        cod_accion: "ACC-03",
        fec_hora_fin: "20261003090000000",
        duracion_seg: 900,
        estado_accion: "R",
        ant_accion_cta: "0000002",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Prueba de sellado conforme.",
        origen: "DEMO"
      },
      {
        prr: "0000004",
        cod_cta_mto: "5000000002",
        cod_transaccion: "TRX-01",
        cod_accion: "ACC-01",
        fec_hora_fin: "20261003092000000",
        duracion_seg: 1200,
        estado_accion: "R",
        ant_accion_cta: "0000000",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Apertura inicial conforme.",
        origen: "DEMO"
      },
      {
        prr: "0000005",
        cod_cta_mto: "5000000002",
        cod_transaccion: "TRX-02",
        cod_accion: "ACC-02",
        fec_hora_fin: "20261003094500000",
        duracion_seg: 1400,
        estado_accion: "R",
        ant_accion_cta: "0000004",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Montaje de pantalla completado.",
        origen: "DEMO"
      },
      {
        prr: "0000006",
        cod_cta_mto: "5000000002",
        cod_transaccion: "TRX-03",
        cod_accion: "ACC-03",
        fec_hora_fin: "20261003100000000",
        duracion_seg: 900,
        estado_accion: "R",
        ant_accion_cta: "0000005",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Sellado final aprobado.",
        origen: "DEMO"
      },
      {
        prr: "0000007",
        cod_cta_mto: "5000000004",
        cod_transaccion: "TRX-04",
        cod_accion: "ACC-04",
        fec_hora_fin: "20261004092500000",
        duracion_seg: 1500,
        estado_accion: "R",
        ant_accion_cta: "0000000",
        es_reproceso: false,
        cod_isla: "ISL1",
        cod_tecnico: "100001",
        observacion: "Diagnóstico eléctrico y descarga segura.",
        origen: "DEMO"
      },
      {
        prr: "0000008",
        cod_cta_mto: "5000000004",
        cod_transaccion: "TRX-05",
        cod_accion: "ACC-05",
        fec_hora_fin: "20261004100500000",
        duracion_seg: 2400,
        estado_accion: "R",
        ant_accion_cta: "0000007",
        es_reproceso: false,
        cod_isla: "ISL3",
        cod_tecnico: "100002",
        observacion: "Reemplazo de batería Li-Ion completado.",
        origen: "DEMO"
      },
      {
        prr: "0000009",
        cod_cta_mto: "5000000004",
        cod_transaccion: "TRX-06",
        cod_accion: "ACC-06",
        fec_hora_fin: "20261004102500000",
        duracion_seg: 1200,
        estado_accion: "R",
        ant_accion_cta: "0000008",
        es_reproceso: false,
        cod_isla: "ISL3",
        cod_tecnico: "100002",
        observacion: "Ciclo de carga rápida verificado al 100%.",
        origen: "DEMO"
      },
      {
        prr: "0000010",
        cod_cta_mto: "5000000005",
        cod_transaccion: "TRX-01",
        cod_accion: "ACC-01",
        fec_hora_fin: "20261025105000000",
        duracion_seg: 1200,
        estado_accion: "R",
        ant_accion_cta: "0000000",
        es_reproceso: false,
        cod_isla: "ISL2",
        cod_tecnico: "100001",
        observacion: "Diagnóstico inicial y apertura térmica conforme.",
        origen: "DEMO"
      },
      {
        prr: "0000011",
        cod_cta_mto: "5000000006",
        cod_transaccion: "TRX-01",
        cod_accion: "ACC-01",
        fec_hora_fin: "20261018092500000",
        duracion_seg: 1500,
        estado_accion: "R",
        ant_accion_cta: "0000000",
        es_reproceso: false,
        cod_isla: "ISL2",
        cod_tecnico: "100003",
        observacion: "Inspección de alimentación de papel y desmontaje.",
        origen: "DEMO"
      },
      {
        prr: "0000012",
        cod_cta_mto: "5000000006",
        cod_transaccion: "TRX-02",
        cod_accion: "ACC-02",
        fec_hora_fin: "20261018100500000",
        duracion_seg: 2400,
        estado_accion: "R",
        ant_accion_cta: "0000011",
        es_reproceso: false,
        cod_isla: "ISL2",
        cod_tecnico: "100003",
        observacion: "Limpieza de guías y reemplazo de rodillo de arrastre.",
        origen: "DEMO"
      },
      {
        prr: "0000013",
        cod_cta_mto: "5000000006",
        cod_transaccion: "TRX-03",
        cod_accion: "ACC-03",
        fec_hora_fin: "20261018102500000",
        duracion_seg: 1200,
        estado_accion: "R",
        ant_accion_cta: "0000012",
        es_reproceso: false,
        cod_isla: "ISL2",
        cod_tecnico: "100003",
        observacion: "Calibración mecánica y prueba de impresión continua.",
        origen: "DEMO"
      }
    ],

    // Tabla 3.3 BITACORA_MONITOREO_SENSORES (Cadena simple por PRR, 53 bytes)
    BITACORA_MONITOREO_SENSORES: [
      {
        prr: "0000001",
        cod_cta_mto: "5000000001",
        cod_accion: "ACC-01",
        cod_regla: "RGL-TEMP",
        fec_hora_lect: "20261003081500000",
        lectura_sensor: 62.50,
        unidad: "°C",
        valor_umbral: 80.00,
        estado_lectura: "N",
        ant_monitoreo: "0000000",
        origen: "DEMO"
      },
      {
        prr: "0000002",
        cod_cta_mto: "5000000001",
        cod_accion: "ACC-03",
        cod_regla: "RGL-PRES",
        fec_hora_lect: "20261003085800000",
        lectura_sensor: 215.00,
        unidad: "kPa",
        valor_umbral: 250.00,
        estado_lectura: "N",
        ant_monitoreo: "0000001",
        origen: "DEMO"
      },
      {
        prr: "0000003",
        cod_cta_mto: "5000000002",
        cod_accion: "ACC-01",
        cod_regla: "RGL-TEMP",
        fec_hora_lect: "20261003091500000",
        lectura_sensor: 61.00,
        unidad: "°C",
        valor_umbral: 80.00,
        estado_lectura: "N",
        ant_monitoreo: "0000000",
        origen: "DEMO"
      }
    ],

    // Tabla 3.4 DETALLE_TICKET_REPUESTOS (PK compuesta: cod_cta_mto + cod_repuesto)
    DETALLE_TICKET_REPUESTOS: [
      {
        cod_cta_mto: "5000000001",
        cod_repuesto: "REP001",
        cantidad: 1,
        precio_unit: 95.00,
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000001",
        cod_repuesto: "REP003",
        cantidad: 1,
        precio_unit: 18.50,
        origen: "DEMO"
      },
      {
        cod_cta_mto: "5000000006",
        cod_repuesto: "REPIM001",
        cantidad: 1,
        precio_unit: 42.00,
        origen: "DEMO"
      }
    ],

    // Tablas históricas mensuales de KPIs Batch separadas por periodo (solo lectura gerencial)
    HIST_KPI_TIEMPO: [
      buildKpiTiempoRecord({
        periodo: "202611",
        origen: "DEMO",
        etiqueta_origen: "Datos de demostración",
        filasBase: [
          { cod_serv: "SRV001", desc_serv: "Cambio de pantalla", duracion_min: 60, dentro_tiempo: 7, fuera_tiempo: 2 },
          { cod_serv: "SRV002", desc_serv: "Cambio de batería", duracion_min: 90, dentro_tiempo: 2, fuera_tiempo: 3, decision: "Revisar la duración estimada y balanceo multi-isla (ISL1 → ISL3)." },
          { cod_serv: "SRVL01", desc_serv: "Mantenimiento térmico completo", duracion_min: 60, dentro_tiempo: 5, fuera_tiempo: 1 },
          { cod_serv: "SRV003", desc_serv: "Diagnóstico integral y calibración", duracion_min: 45, dentro_tiempo: 5, fuera_tiempo: 0 },
          { cod_serv: "SRVL03", desc_serv: "Cambio de teclado retroiluminado", duracion_min: 50, dentro_tiempo: 3, fuera_tiempo: 1 },
          { cod_serv: "SRVI01", desc_serv: "Limpieza y ajuste mecánico", duracion_min: 90, dentro_tiempo: 1, fuera_tiempo: 1, decision: "Revisar duración estándar y disponibilidad de rodillos." },
          { cod_serv: "SRVT01", desc_serv: "Cambio de puerto de carga USB-C", duracion_min: 40, dentro_tiempo: 2, fuera_tiempo: 0 }
        ]
      }),
      {
        periodo: "202610",
        origen: "DEMO",
        etiqueta_origen: "Datos de demostración",
        formula: "Cerrados dentro de tiempo (duracion_real_seg <= duracion_min × 60) ÷ cerrados totales × 100",
        rangos: "Propuestos (demo): >= 90 % mantener la planificación | 60 % a < 90 % revisar los retrasos | < 60 % revisar la duración estimada y los recursos asignados",
        control: {
          cerrados_totales: 6,
          dentro_duracion: 4,
          fuera_duracion: 2
        },
        filas: [
          {
            cod_serv: "SRV001",
            desc_serv: "Cambio de pantalla",
            duracion_min: 60,
            dentro_tiempo: 2,
            fuera_tiempo: 1,
            porcentaje: 66.67,
            nivel: "Medio",
            decision: "Revisar los retrasos."
          },
          {
            cod_serv: "SRV002",
            desc_serv: "Cambio de batería",
            duracion_min: 90,
            dentro_tiempo: 1,
            fuera_tiempo: 1,
            porcentaje: 50.00,
            nivel: "Bajo",
            decision: "Revisar la duración estimada y los recursos asignados."
          },
          {
            cod_serv: "SRV003",
            desc_serv: "Diagnóstico integral y calibración",
            duracion_min: 45,
            dentro_tiempo: 1,
            fuera_tiempo: 0,
            porcentaje: 100.00,
            nivel: "Alto",
            decision: "Mantener la planificación."
          }
        ]
      }
    ],

    HIST_KPI_TECNICO: [
      buildKpiTecnicoRecord({
        periodo: "202611",
        origen: "DEMO",
        etiqueta_origen: "Datos de demostración",
        controlDescarga: { excluidos: 5, rechazados: 0, procesados: 33 },
        filasBase: [
          { cod_tecnico: "100001", nom_tecnico: "Carlos Mendoza (Técnico Sénior E01)", realizadas: 28, fallidas: 3, decision: "Seguimiento: monitorear desvíos en etapas críticas de E01." },
          { cod_tecnico: "100002", nom_tecnico: "Elena Rojas (Técnico Sénior E02)", realizadas: 30, fallidas: 1, decision: "Mantener desempeño y estándar operativo en E02." },
          { cod_tecnico: "100003", nom_tecnico: "Diego Vargas (Técnico Júnior E01)", realizadas: 18, fallidas: 4, decision: "Capacitación y mejora técnica en procedimientos de E01." },
          { cod_tecnico: "100004", nom_tecnico: "Sofía Castro (Técnico Júnior E02)", realizadas: 19, fallidas: 2, decision: "Seguimiento: reforzar verificación preventiva en E02." }
        ]
      }),
      {
        periodo: "202610",
        origen: "PDF",
        formula: "Realizadas ÷ (realizadas + fallidas) × 100 (excluye acciones pendientes)",
        rangos: "95 % a 100 %: mantener desempeño | 85 % a < 95 %: seguimiento | < 85 %: capacitación y mejora técnica",
        control: {
          descargados: 8,
          excluidos: 2,
          rechazados: 0,
          procesados: 6,
          acciones_totales: 44,
          realizadas: 40,
          fallidas: 4
        },
        filas: [
          {
            cod_tecnico: "100001",
            nom_tecnico: "Técnico Sénior E01",
            realizadas: 19,
            fallidas: 3,
            efectividad: 86.36,
            nivel: "Medio",
            decision: "Seguimiento: monitorear fallas y control técnico en E01."
          },
          {
            cod_tecnico: "100002",
            nom_tecnico: "Técnico Sénior E02",
            realizadas: 21,
            fallidas: 1,
            efectividad: 95.45,
            nivel: "Alto",
            decision: "Mantener desempeño y estándar operativo en E02."
          }
        ]
      }
    ],

    HIST_KPI_CAPACIDAD: [
      buildKpiCapacidadRecord({
        periodo: "202611",
        origen: "DEMO",
        etiqueta_origen: "Datos de demostración",
        controlLotes: { lotes_excluidos: 2, lotes_rechazados: 0, lotes_procesados: 14 },
        filasBase: [
          { cod_serv: "SRV001", desc_serv: "Cambio de pantalla", programados: 10, ejecutados: 9 },
          { cod_serv: "SRV002", desc_serv: "Cambio de batería", programados: 8, ejecutados: 5, decision: "Revisar demanda, ventanas horarias y balanceo multi-isla." },
          { cod_serv: "SRVL01", desc_serv: "Mantenimiento térmico completo", programados: 7, ejecutados: 6 },
          { cod_serv: "SRV003", desc_serv: "Diagnóstico integral y calibración", programados: 5, ejecutados: 5 },
          { cod_serv: "SRVL03", desc_serv: "Cambio de teclado retroiluminado", programados: 6, ejecutados: 4 },
          { cod_serv: "SRVI01", desc_serv: "Limpieza y ajuste mecánico", programados: 4, ejecutados: 2, decision: "Revisar demanda de impresoras y reprogramar ventanas." },
          { cod_serv: "SRVT01", desc_serv: "Cambio de puerto de carga USB-C", programados: 3, ejecutados: 2 }
        ]
      }),
      {
        periodo: "202610",
        origen: "PDF",
        formula: "Ejecutados ÷ programados × 100",
        rangos: "85 % a 100 %: Alto (mantener programación) | 60 % a < 85 %: Medio (ajustar asignación y ventanas) | < 60 %: Bajo (revisar demanda, reprogramación y balanceo)",
        control: {
          lotes_totales: 6,
          lotes_excluidos: 1,
          lotes_rechazados: 0,
          lotes_procesados: 5,
          programados_totales: 9,
          ejecutados_totales: 6,
          no_ejecutados_totales: 3
        },
        filas: [
          {
            cod_serv: "SRV001",
            desc_serv: "Cambio de pantalla",
            ejecutados: 3,
            programados: 4,
            aprovechamiento: 75.00,
            nivel: "Medio",
            decision: "Ajustar asignación y ventanas de programación."
          },
          {
            cod_serv: "SRV002",
            desc_serv: "Cambio de batería",
            ejecutados: 2,
            programados: 4,
            aprovechamiento: 50.00,
            nivel: "Bajo",
            decision: "Revisar demanda, reprogramación y balanceo multi-isla."
          },
          {
            cod_serv: "SRV003",
            desc_serv: "Diagnóstico integral y calibración",
            ejecutados: 1,
            programados: 1,
            aprovechamiento: 100.00,
            nivel: "Alto",
            decision: "Mantener la programación actual; capacidad aprovechada al 100 %."
          }
        ]
      }
    ],

    // Estado operativo de la sesión (no altera los históricos mensuales)
    ultimaCorridaBatch: null,
    ultimoComprobanteVenta: null,
    ultimoCambioLive: null,
    secuenciaLote: 20260010,
    secuenciaTicket: 1000000113,
    secuenciaCuentaMto: 5000000008,
    secuenciaPrrAccion: 14,
    secuenciaPrrMonitoreo: 4,
    secuenciaVenta: 1
  };

  function buildFutureDemoEntries(tomorrowYmd, plus3Ymd) {
    var fechaMañana = tomorrowYmd || getLimaDateYmd(1);
    var fechaMas3 = plus3Ymd || getLimaDateYmd(3);
    var specs = [
      { cod_lote: "20260101", cod_ticket: "1000000201", cod_serv: "SRV001", fecha: fechaMañana, cod_isla: "ISL1", cod_tecnico: "100001", hora_inicio: "0900", hora_fin: "1000", maq: "Estación térmica IR-200 / Cámara P-300" },
      { cod_lote: "20260102", cod_ticket: "1000000202", cod_serv: "SRV002", fecha: fechaMañana, cod_isla: "ISL1", ruta_islas: "ISL1 -> ISL3", cod_tecnico: "100002", hora_inicio: "1000", hora_fin: "1130", maq: "Estación MS-90 / Cámara P-300" },
      { cod_lote: "20260103", cod_ticket: "1000000203", cod_serv: "SRV003", fecha: fechaMañana, cod_isla: "ISL2", cod_tecnico: "100001", hora_inicio: "0800", hora_fin: "0845", maq: "Analizador AL-40 / Cámara P-300" },
      { cod_lote: "20260104", cod_ticket: "1000000204", cod_serv: "SRVL01", fecha: fechaMañana, cod_isla: "ISL2", cod_tecnico: "100003", hora_inicio: "1400", hora_fin: "1500", maq: "Estación térmica IR-200 / Kit ESD" },
      { cod_lote: "20260105", cod_ticket: "1000000205", cod_serv: "SRVL03", fecha: fechaMañana, cod_isla: "ISL1", cod_tecnico: "100003", hora_inicio: "1530", hora_fin: "1620", maq: "Kit ESD / Probador teclado laptop" },
      { cod_lote: "20260106", cod_ticket: "1000000206", cod_serv: "SRV001", fecha: fechaMas3, cod_isla: "ISL1", cod_tecnico: "100001", hora_inicio: "1000", hora_fin: "1100", maq: "Estación térmica IR-200 / Cámara P-300" },
      { cod_lote: "20260107", cod_ticket: "1000000207", cod_serv: "SRVL01", fecha: fechaMas3, cod_isla: "ISL2", cod_tecnico: "100003", hora_inicio: "1100", hora_fin: "1200", maq: "Estación térmica IR-200 / Kit ESD" },
      { cod_lote: "20260108", cod_ticket: "1000000208", cod_serv: "SRVI01", fecha: fechaMañana, cod_isla: "ISL2", cod_tecnico: "100003", hora_inicio: "0900", hora_fin: "1030", maq: "Kit de calibración mecánica / Mesa ESD" },
      { cod_lote: "20260109", cod_ticket: "1000000209", cod_serv: "SRVT02", fecha: fechaMañana, cod_isla: "ISL3", cod_tecnico: "100002", hora_inicio: "1300", hora_fin: "1345", maq: "Estación térmica IR-200 / Cámara P-300" },
      { cod_lote: "20260110", cod_ticket: "1000000210", cod_serv: "SRVD01", fecha: fechaMañana, cod_isla: "ISL2", cod_tecnico: "100004", hora_inicio: "1630", hora_fin: "1730", maq: "Soplador antiestático / Kit ESD" }
    ];
    return {
      lotes: specs.map(function (sp) {
        return {
          cod_lote: sp.cod_lote,
          cod_serv: sp.cod_serv,
          fecha: sp.fecha,
          hora_inicio: sp.hora_inicio,
          hora_fin: sp.hora_fin,
          tot_prog: 1,
          tot_res: 0,
          tot_vend: 0,
          tot_disp: 1,
          tot_canc: 0,
          tot_ejec: 0,
          estado_lote: "A",
          nota_lote: "Turno futuro habilitado desde mañana (hora de Lima) para pruebas de reserva.",
          origen: "DEMO"
        };
      }),
      tickets: specs.map(function (sp) {
        var tk = {
          cod_lote: sp.cod_lote,
          cod_ticket: sp.cod_ticket,
          cod_isla: sp.cod_isla,
          cod_tecnico: sp.cod_tecnico,
          fecha: sp.fecha,
          hora_inicio: sp.hora_inicio,
          hora_fin: sp.hora_fin,
          tip_cola: "N",
          estado_ticket: "D",
          maquinaria_herramienta: sp.maq,
          falla_adicional: null,
          origen: "DEMO"
        };
        if (sp.ruta_islas) tk.ruta_islas = sp.ruta_islas;
        return tk;
      })
    };
  }

  var SUP_CONSULTA_CRITICA_META = {
    nombre_tabla: "SUP_CONSULTA_CRITICA_CLIENTE",
    ubicacion_arquitectura: "SISTEMA -> ON LINE -> GERENCIAL -> CONSULTA",
    organizacion: "Indexada con longitud variable (Online Solo Lectura)",
    clave_primaria: "PK(tipo_doc, cod_cliente)",
    clave_posicion: "(13, 0)",
    bytes_cabecera: 47,
    bytes_por_activo: 124,
    formula_rl: "RL = 47 + (N x 124) B",
    intervalo_control_bytes: 1024,
    esplib_ic_pct: 0,
    esplib_ac_pct: 0,
    regeneracion: "Regeneración nocturna íntegra mediante LOAD (0 INSERT y 0 crecimiento en Online)"
  };

  function buildSupConsultaKey(tipoDoc, codCliente) {
    return String(tipoDoc || "").trim().padStart(2, "0") + "|" + String(codCliente || "").trim();
  }

  function buildSupConsultaSnapshot(srcState, fecCorteYmd) {
    var src = srcState || {};
    var fecCorte = String(fecCorteYmd || DEMO_META.fechaCorteDemo || "20261024").trim();
    var clientes = Array.isArray(src.MAESTRA_CLIENTES) ? src.MAESTRA_CLIENTES : [];
    var activosAll = Array.isArray(src.MAESTRA_ACTIVOS) ? src.MAESTRA_ACTIVOS : [];
    var familias = Array.isArray(src.CATALOGO_FAMILIAS) ? src.CATALOGO_FAMILIAS : [];
    var servicios = Array.isArray(src.CATALOGO_SERVICIOS) ? src.CATALOGO_SERVICIOS : [];
    var protocolos = Array.isArray(src.CATALOGO_PROTOCOLOS) ? src.CATALOGO_PROTOCOLOS : [];
    var lotes = Array.isArray(src.MAESTRA_LOTE_TICKETS) ? src.MAESTRA_LOTE_TICKETS : [];
    var tickets = Array.isArray(src.MAESTRA_TICKETS) ? src.MAESTRA_TICKETS : [];
    var cuentas = Array.isArray(src.CUENTA_MANTENIMIENTO) ? src.CUENTA_MANTENIMIENTO : [];
    var accionesAll = Array.isArray(src.BITACORA_ACCIONES_MTO) ? src.BITACORA_ACCIONES_MTO : [];
    var sensoresAll = Array.isArray(src.BITACORA_MONITOREO_SENSORES) ? src.BITACORA_MONITOREO_SENSORES : [];
    var movsAll = Array.isArray(src.BITACORA_MOV_CANAL) ? src.BITACORA_MOV_CANAL : [];

    var famById = {};
    for (var fi = 0; fi < familias.length; fi++) famById[familias[fi].cod_familia] = familias[fi];
    var srvById = {};
    for (var si = 0; si < servicios.length; si++) srvById[servicios[si].cod_serv] = servicios[si];
    var protById = {};
    for (var pi = 0; pi < protocolos.length; pi++) protById[protocolos[pi].cod_protocolo] = protocolos[pi];
    var loteById = {};
    for (var li = 0; li < lotes.length; li++) loteById[lotes[li].cod_lote] = lotes[li];

    function cmpMovOrder(a, b) {
      if ((a.fec_mov || "") !== (b.fec_mov || "")) return (a.fec_mov || "") < (b.fec_mov || "") ? -1 : 1;
      if ((a.hor_mov || "") !== (b.hor_mov || "")) return (a.hor_mov || "") < (b.hor_mov || "") ? -1 : 1;
      return (parseInt(a.corr, 10) || 0) - (parseInt(b.corr, 10) || 0);
    }

    // Recopilar acciones/sensores hasta fecCorte para construir watermark
    var maxPrrAcc = 0;
    var accByCtaCutoff = {};
    for (var ai = 0; ai < accionesAll.length; ai++) {
      var acc = accionesAll[ai];
      var fecAcc = String(acc.fec_hora_fin || "").slice(0, 8);
      if (fecAcc && fecAcc > fecCorte) continue;
      maxPrrAcc = Math.max(maxPrrAcc, parseInt(acc.prr, 10) || 0);
      if (!accByCtaCutoff[acc.cod_cta_mto]) accByCtaCutoff[acc.cod_cta_mto] = [];
      accByCtaCutoff[acc.cod_cta_mto].push(acc);
    }

    var maxPrrMon = 0;
    var senByCtaCutoff = {};
    for (var mi = 0; mi < sensoresAll.length; mi++) {
      var sen = sensoresAll[mi];
      var fecSen = String(sen.fec_hora_lect || "").slice(0, 8);
      if (fecSen && fecSen > fecCorte) continue;
      maxPrrMon = Math.max(maxPrrMon, parseInt(sen.prr, 10) || 0);
      if (!senByCtaCutoff[sen.cod_cta_mto]) senByCtaCutoff[sen.cod_cta_mto] = [];
      senByCtaCutoff[sen.cod_cta_mto].push(sen);
    }

    // Reconstruir ciclos de BITACORA_MOV_CANAL hasta fecCorte
    var movsCutoff = movsAll.filter(function (m) {
      return m && m.estado_trx !== "L" && m.cod_lote && m.cod_ticket && (!m.fec_mov || m.fec_mov <= fecCorte);
    }).slice().sort(cmpMovOrder);

    var maxCorrNum = 0;
    var openCycleByKey = {};
    var cycleSeqByKey = {};
    var cyclesCutoff = [];
    for (var mvi = 0; mvi < movsCutoff.length; mvi++) {
      var mv = movsCutoff[mvi];
      maxCorrNum = Math.max(maxCorrNum, parseInt(mv.corr, 10) || 0);
      var tKey = mv.cod_lote + "|" + mv.cod_ticket;
      var cy = openCycleByKey[tKey];
      if (!cy || mv.estado_trx === "R") {
        cycleSeqByKey[tKey] = (cycleSeqByKey[tKey] || 0) + 1;
        cy = {
          key: tKey,
          cycle_key: tKey + "#" + cycleSeqByKey[tKey],
          cod_lote: mv.cod_lote,
          cod_ticket: mv.cod_ticket,
          tipo_doc: mv.tipo_doc,
          cod_cliente: mv.cod_cliente,
          nro_serie: mv.nro_serie,
          cod_serv: mv.cod_serv,
          first_fec: mv.fec_mov || "",
          last_fec: mv.fec_mov || "",
          last_estado: mv.estado_trx,
          mto_operac: mv.mto_operac !== null && mv.mto_operac !== undefined ? Number(mv.mto_operac) : 0
        };
        cyclesCutoff.push(cy);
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

    // Índice de tickets y cuentas
    var ticketByKey = {};
    for (var ti = 0; ti < tickets.length; ti++) {
      var tk = tickets[ti];
      ticketByKey[tk.cod_lote + "|" + tk.cod_ticket] = tk;
    }
    var cuentaByKey = {};
    for (var ci = 0; ci < cuentas.length; ci++) {
      var ct = cuentas[ci];
      if (ct.estado_mto !== "X") {
        cuentaByKey[ct.cod_lote + "|" + ct.cod_ticket] = ct;
      }
    }
    var activoBySerie = {};
    for (var asi = 0; asi < activosAll.length; asi++) {
      if (activosAll[asi].estado !== "I") {
        activoBySerie[String(activosAll[asi].nro_serie || "").toUpperCase()] = activosAll[asi];
      }
    }

    // Estado consolidado por ticket hasta fecCorte (solo para evitar doble conteo en deltas Online)
    var ticketStates = {};
    var byKey = {};
    var keys = [];

    for (var k = 0; k < clientes.length; k++) {
      var cli = clientes[k];
      var pk = buildSupConsultaKey(cli.tipo_doc, cli.cod_cliente);
      var cliBaseFecha = String(cli.fec_ult_act || "");
      var baseMonto = Number(cli.monto_total !== undefined && cli.monto_total !== null ? cli.monto_total : (cli.monto_total_actual || 0));
      var baseRlz = Number(cli.nro_total_serv_rlz || 0);
      var basePend = Number(cli.nro_total_serv_pend || 0);
      var baseAnu = Number(cli.nro_total_serv_anu || 0);

      var cliActivos = activosAll.filter(function (a) {
        return a.estado !== "I" && a.tipo_doc === cli.tipo_doc && a.cod_cliente === cli.cod_cliente;
      });

      // Preparar acumuladores por activo
      var assetWork = {};
      for (var ai2 = 0; ai2 < cliActivos.length; ai2++) {
        var actObj = cliActivos[ai2];
        var serieUp = String(actObj.nro_serie || "").toUpperCase();
        assetWork[serieUp] = {
          activo: actObj,
          realiz: Number(actObj.tot_mto_realiz || 0),
          pend: Number(actObj.tot_mto_pend || 0),
          fallas: Number(actObj.tot_fallas_hist || 0),
          fec_ult_mto: String(actObj.fec_ult_mto || "0") || "0",
          events: []
        };
      }

      // Descontar de tot_mto_pend semilla cualquier ticket semilla abierto con fecha > fecCorte (ej. 1000000107 al corte 20261024)
      for (var cti = 0; cti < cuentas.length; cti++) {
        var ctaSeed = cuentas[cti];
        if (ctaSeed.estado_mto !== "P") continue;
        var actSeed = activoBySerie[String(ctaSeed.nro_serie || "").toUpperCase()];
        if (!actSeed || actSeed.tipo_doc !== cli.tipo_doc || actSeed.cod_cliente !== cli.cod_cliente) continue;
        var tKeySeed = ctaSeed.cod_lote + "|" + ctaSeed.cod_ticket;
        var hasMovSeed = movsAll.some(function (m) {
          return m && m.estado_trx !== "L" && m.cod_lote === ctaSeed.cod_lote && m.cod_ticket === ctaSeed.cod_ticket;
        });
        var tkSeed = ticketByKey[tKeySeed];
        var fecSeed = ctaSeed.fec_mto || (tkSeed ? tkSeed.fecha : "");
        if (!hasMovSeed && fecSeed && fecSeed > fecCorte) {
          var awS = assetWork[String(actSeed.nro_serie || "").toUpperCase()];
          if (awS && awS.pend > 0) awS.pend -= 1;
        }
      }

      var deltaMonto = 0;
      var deltaRlz = 0;
      var deltaPend = 0;
      var deltaAnu = 0;
      var seenKeysCliente = {};

      // 1) Aplicar ciclos de canal <= fecCorte que sean posteriores a cliBaseFecha
      for (var cyi = 0; cyi < cyclesCutoff.length; cyi++) {
        var cyItem = cyclesCutoff[cyi];
        if (cyItem.tipo_doc !== cli.tipo_doc || cyItem.cod_cliente !== cli.cod_cliente) continue;
        seenKeysCliente[cyItem.key] = true;

        var tkCy = ticketByKey[cyItem.key];
        var ctaCy = cuentaByKey[cyItem.key];
        var accCy = ctaCy ? (accByCtaCutoff[ctaCy.cod_cta_mto] || []) : [];
        var senCy = ctaCy ? (senByCtaCutoff[ctaCy.cod_cta_mto] || []) : [];
        var repMto = ctaCy ? Number(ctaCy.mto_repuestos || 0) : 0;
        var serieCy = String(cyItem.nro_serie || (ctaCy && ctaCy.nro_serie) || "").toUpperCase();

        var isAfterBase = !cliBaseFecha || cyItem.last_fec > cliBaseFecha;
        var rlzInc = 0;
        var pendInc = 0;
        var anuInc = 0;
        var mtoInc = 0;
        var estadoCorte = cyItem.last_estado;

        if (cyItem.last_estado === "A") {
          anuInc = 1;
        } else if (cyItem.last_estado === "R") {
          pendInc = 1;
        } else if (cyItem.last_estado === "V") {
          var closedByCutoff = ctaCy && ctaCy.estado_mto === "C" && (!ctaCy.fec_mto || ctaCy.fec_mto <= fecCorte);
          if ((tkCy && tkCy.estado_ticket === "E" && (!ctaCy || !ctaCy.fec_mto || ctaCy.fec_mto <= fecCorte)) || closedByCutoff) {
            rlzInc = 1;
            estadoCorte = "E";
          } else {
            pendInc = 1;
          }
          mtoInc = cyItem.mto_operac + repMto;
        }

        if (isAfterBase) {
          deltaRlz += rlzInc;
          deltaPend += pendInc;
          deltaAnu += anuInc;
          deltaMonto += mtoInc;
        }

        var fallasInc = accCy.filter(function (a) { return a.estado_accion === "F"; }).length;
        ticketStates[cyItem.cycle_key] = {
          estado_corte: estadoCorte,
          mto_incluido: mtoInc,
          pend_incluido: pendInc,
          rlz_incluido: rlzInc,
          anu_incluido: anuInc,
          fallas_incluido: fallasInc,
          acciones_incluido: accCy.length,
          already_in_cli_base: !isAfterBase,
          already_in_asset_base: false,
          nro_serie: serieCy,
          tipo_doc: cli.tipo_doc,
          cod_cliente: cli.cod_cliente
        };

        if (cyItem.last_estado !== "A" && assetWork[serieCy]) {
          var loteCy = loteById[cyItem.cod_lote];
          var srvCy = loteCy ? srvById[loteCy.cod_serv] : srvById[cyItem.cod_serv];
          var protCy = srvCy ? protById[srvCy.cod_protocolo] : null;
          var ultAccCy = accCy.length ? accCy[accCy.length - 1] : null;
          var ultSenCy = senCy.length ? senCy[senCy.length - 1] : null;
          var hasUnresolvedFailCy = accCy.some(function (a) {
            if (a.estado_accion !== "F") return false;
            var baseA = String(a.cod_accion || "").replace(/R\d*$/, "");
            return !accCy.some(function (b) {
              return String(b.cod_accion || "").replace(/R\d*$/, "") === baseA &&
                b.estado_accion === "R" && (parseInt(b.prr, 10) || 0) > (parseInt(a.prr, 10) || 0);
            });
          }) || (ultSenCy && ultSenCy.estado_lectura === "A");

          var faseEvt = 0;
          var estOp = "R";
          var fecEvt = cyItem.last_fec || "0";
          if (estadoCorte === "E") {
            faseEvt = 6;
            estOp = "C";
            fecEvt = ultAccCy ? String(ultAccCy.fec_hora_fin).slice(0, 8) : (ctaCy ? ctaCy.fec_mto : cyItem.last_fec);
          } else if (hasUnresolvedFailCy) {
            estOp = "F";
            fecEvt = ultAccCy ? String(ultAccCy.fec_hora_fin).slice(0, 8) : cyItem.last_fec;
            if (ultAccCy && protCy && Array.isArray(protCy.etapas)) {
              var etIdx = protCy.etapas.findIndex(function (et) { return et.cod_accion === String(ultAccCy.cod_accion).replace(/R\d*$/, ""); });
              faseEvt = etIdx >= 0 ? Math.min(5, etIdx + 1) : 1;
            } else {
              faseEvt = 1;
            }
          } else if (accCy.length > 0) {
            estOp = "R";
            fecEvt = String(ultAccCy.fec_hora_fin).slice(0, 8) || cyItem.last_fec;
            if (protCy && Array.isArray(protCy.etapas)) {
              var etIdx2 = protCy.etapas.findIndex(function (et) { return et.cod_accion === String(ultAccCy.cod_accion).replace(/R\d*$/, ""); });
              faseEvt = etIdx2 >= 0 ? Math.min(5, etIdx2 + 1) : Math.min(5, accCy.length);
            } else {
              faseEvt = Math.min(5, accCy.length);
            }
          } else if (cyItem.last_estado === "V") {
            estOp = "V";
            faseEvt = 0;
          } else {
            estOp = "R";
            faseEvt = 0;
          }

          if (isAfterBase) {
            if (estadoCorte === "E") assetWork[serieCy].realiz += 1;
            else assetWork[serieCy].pend += 1;
            assetWork[serieCy].fallas += fallasInc;
            if (estadoCorte === "E" && fecEvt > assetWork[serieCy].fec_ult_mto) {
              assetWork[serieCy].fec_ult_mto = fecEvt;
            }
          }
          assetWork[serieCy].events.push({
            cod_ticket: cyItem.cod_ticket,
            desc_serv: srvCy ? srvCy.desc_serv : " ",
            fec_evt: fecEvt || "0",
            fase_evt: faseEvt,
            estado_op: estOp
          });
        }
      }

      // 2) Tickets semilla cerrados/históricos en cuentas <= fecCorte (ej. 1000000101, 1000000102, 1000000108)
      for (var cti2 = 0; cti2 < cuentas.length; cti2++) {
        var cta = cuentas[cti2];
        if (cta.estado_mto === "X") continue;
        var serieUp2 = String(cta.nro_serie || "").toUpperCase();
        if (!assetWork[serieUp2]) continue;
        var tKey2 = cta.cod_lote + "|" + cta.cod_ticket;
        if (seenKeysCliente[tKey2]) continue;

        var tk2 = ticketByKey[tKey2];
        var fecCta = String(cta.fec_mto || (tk2 ? tk2.fecha : "") || "");
        if (fecCta && fecCta > fecCorte) continue;

        var lote2 = loteById[cta.cod_lote];
        var srv2 = lote2 ? srvById[lote2.cod_serv] : null;
        var prot2 = srv2 ? protById[srv2.cod_protocolo] : null;
        var acc2 = accByCtaCutoff[cta.cod_cta_mto] || [];
        var ultAcc2 = acc2.length ? acc2[acc2.length - 1] : null;
        var fallasCta = acc2.filter(function (a) { return a.estado_accion === "F"; }).length;

        var estado2 = (tk2 && tk2.estado_ticket === "E") || cta.estado_mto === "C" ? "E" : "V";
        var fecEvt2 = ultAcc2 ? String(ultAcc2.fec_hora_fin).slice(0, 8) : (fecCta || "0");
        var fase2 = estado2 === "E" ? 6 : (acc2.length > 0 ? Math.min(5, acc2.length) : 0);
        var estOp2 = estado2 === "E" ? "C" : (acc2.length > 0 ? "R" : "V");
        if (estado2 !== "E" && acc2.some(function (a) { return a.estado_accion === "F"; })) estOp2 = "F";

        if (estado2 === "E" && (!cliBaseFecha || fecCta > cliBaseFecha)) {
          // Si hubiese una cuenta cerrada posterior a fec_ult_act no presente en MAESTRA_CLIENTES, ya se considera en el corte
          deltaRlz += 1;
          deltaMonto += (srv2 ? Number(srv2.tarifa || 0) : 0) + Number(cta.mto_repuestos || 0);
          ticketStates[tKey2 + "#0"] = {
            estado_corte: "E",
            mto_incluido: (srv2 ? Number(srv2.tarifa || 0) : 0) + Number(cta.mto_repuestos || 0),
            pend_incluido: 0,
            rlz_incluido: 1,
            anu_incluido: 0,
            fallas_incluido: fallasCta,
            acciones_incluido: acc2.length,
            already_in_cli_base: false,
            already_in_asset_base: false,
            nro_serie: serieUp2,
            tipo_doc: cli.tipo_doc,
            cod_cliente: cli.cod_cliente
          };
        } else {
          ticketStates[tKey2 + "#0"] = {
            estado_corte: estado2,
            mto_incluido: (srv2 ? Number(srv2.tarifa || 0) : 0) + Number(cta.mto_repuestos || 0),
            pend_incluido: estado2 === "V" ? 1 : 0,
            rlz_incluido: estado2 === "E" ? 1 : 0,
            anu_incluido: 0,
            fallas_incluido: fallasCta,
            acciones_incluido: acc2.length,
            already_in_cli_base: true,
            already_in_asset_base: true,
            nro_serie: serieUp2,
            tipo_doc: cli.tipo_doc,
            cod_cliente: cli.cod_cliente
          };
        }

        assetWork[serieUp2].events.push({
          cod_ticket: cta.cod_ticket,
          desc_serv: srv2 ? srv2.desc_serv : " ",
          fec_evt: fecEvt2,
          fase_evt: fase2,
          estado_op: estOp2
        });
      }

      // Construir arreglo variable de activos (124 B por activo)
      var activosOut = [];
      for (var ai3 = 0; ai3 < cliActivos.length; ai3++) {
        var actRec = cliActivos[ai3];
        var sKey = String(actRec.nro_serie || "").toUpperCase();
        var aw = assetWork[sKey];
        var famObj = famById[actRec.cod_familia];
        var nomFamilia = famObj ? famObj.nom_familia : actRec.cod_familia;

        aw.events.sort(function (ea, eb) {
          if (ea.fec_evt !== eb.fec_evt) return ea.fec_evt < eb.fec_evt ? 1 : -1;
          return String(eb.cod_ticket).localeCompare(String(ea.cod_ticket));
        });
        var lastEvt = aw.events[0] || null;

        var ultEstadoOp = lastEvt ? lastEvt.estado_op : " ";
        var situacionAct = (ultEstadoOp === "F" || aw.pend > 0 || ultEstadoOp === "R" || ultEstadoOp === "V") ? "A" : "O";

        activosOut.push({
          nro_serie: actRec.nro_serie,
          nom_familia: nomFamilia,
          metrica_acum: Number(actRec.metrica_acum || 0),
          fec_ult_mto: aw.fec_ult_mto || "0",
          tot_mto_realiz: aw.realiz,
          tot_mto_pend: aw.pend,
          tot_fallas_hist: aw.fallas,
          cod_ticket_act: lastEvt ? lastEvt.cod_ticket : "0",
          desc_serv_act: lastEvt ? lastEvt.desc_serv : " ",
          ult_fec_evt: lastEvt ? lastEvt.fec_evt : "0",
          ult_fase_evt: lastEvt ? lastEvt.fase_evt : 0,
          ult_estado_op: ultEstadoOp,
          situacion_act: situacionAct
        });
      }

      var totalRlz = baseRlz + deltaRlz;
      var totalPend = basePend + deltaPend;
      var totalAnu = baseAnu + deltaAnu;
      var totalMonto = Number((baseMonto + deltaMonto).toFixed(2));
      var situacionCli = (totalPend > 0 || activosOut.some(function (ax) { return ax.situacion_act === "A"; })) ? "A" : "O";

      byKey[pk] = {
        tipo_doc: cli.tipo_doc,
        cod_cliente: cli.cod_cliente,
        cat_cliente: cli.cat_cliente,
        monto_total: totalMonto,
        nro_total_serv_rlz: totalRlz,
        nro_total_serv_pend: totalPend,
        nro_total_serv_anu: totalAnu,
        estado_cli: cli.estado || "A",
        situacion_cli: situacionCli,
        fec_corte: fecCorte,
        cant_activos: activosOut.length,
        activos: activosOut
      };
      keys.push(pk);
    }

    return {
      fec_corte: fecCorte,
      meta_fisica: SUP_CONSULTA_CRITICA_META,
      watermark: {
        fec_corte: fecCorte,
        max_corr_num: maxCorrNum,
        max_prr_accion: maxPrrAcc,
        max_prr_monitoreo: maxPrrMon,
        ticket_states: ticketStates
      },
      keys: keys,
      byKey: byKey
    };
  }

  function createInitialState() {
    var base = JSON.parse(JSON.stringify(DEMO_SEED));
    var tomorrowYmd = getLimaDateYmd(1);
    var plus3Ymd = getLimaDateYmd(3);
    var future = buildFutureDemoEntries(tomorrowYmd, plus3Ymd);
    for (var i = 0; i < future.lotes.length; i++) base.MAESTRA_LOTE_TICKETS.push(future.lotes[i]);
    for (var j = 0; j < future.tickets.length; j++) base.MAESTRA_TICKETS.push(future.tickets[j]);
    base.secuenciaLote = Math.max(Number(base.secuenciaLote || 0), 20260111);
    base.secuenciaTicket = Math.max(Number(base.secuenciaTicket || 0), 1000000211);
    base.SUP_CONSULTA_CRITICA_CLIENTE = buildSupConsultaSnapshot(base, DEMO_META.fechaCorteDemo);
    return base;
  }

  global.getLimaDateIso = getLimaDateIso;
  global.getLimaDateYmd = getLimaDateYmd;
  global.SUP_CONSULTA_CRITICA_META = SUP_CONSULTA_CRITICA_META;
  global.buildSupConsultaKey = buildSupConsultaKey;
  global.buildSupConsultaSnapshot = buildSupConsultaSnapshot;
  global.DEMO_META = DEMO_META;
  global.DEMO_SEED = DEMO_SEED;
  global.createInitialState = createInitialState;
})(window);
