# Pantallas, datos y reglas del Módulo Externo

Referencia única de este archivo: el PDF adjunto «Guía Completa para Construir el Módulo Externo (Sistema de Mantenimiento)». Los campos enumerados son los que describe la guía y su forma definitiva depende del diccionario de datos del equipo. Usa este archivo como especificación del prototipo.

## 1. Catálogos y parámetros

| Pestaña | Tablas y campos descritos en la guía |
| --- | --- |
| Servicios | `CATALOGO_SERVICIOS`: `cod_serv`, `desc_serv`, `cod_familia`, `cod_tipo_mant`, `cod_esp`, `cod_protocolo`, `unidad_metrica`, `valor_metrica`, `duracion_min`, `tarifa`, `estado`. Filtros por familia, tipo, estado y código de servicio. Tipos `P` preventivo, `C` correctivo y `E` emergencia. |
| Repuestos | `CATALOGO_REPUESTOS`: `cod_repuesto`, `cod_familia`, `nro_parte`, `precio_unit`, `stock_actual`, `estado`. El contador debe coincidir con las filas que muestra el filtro. |
| Protocolos | `CATALOGO_PROTOCOLOS`: `cod_protocolo`, `nom_protocolo`, `desc_protocolo`, `duracion_total`, `estado`. Las etapas muestran `nro_etapa`, `cod_esp`, `desc_etapa`, `dur_etapa_min`, `cod_repuesto` y `cant_rep_req`. La duración total es la suma de las etapas. Los recursos de maquinaria y herramientas se muestran si están definidos. |
| Reglas y políticas | `CATALOGO_REGLAS`: `cod_regla`, `desc_regla`, `operador_comp`, `valor_umbral`, `accion_verdad`, `accion_falso`, `estado`. `CATALOGO_POLITICAS`: `cod_politica`, `nom_politica`, `desc_politica`, `estado`. |

## 2. Batch de generación de tickets

- Entrada: `fecha_proceso`, `fecha_inicio`, `fecha_fin` y, si se usa, filtro por servicio. Las colas de la guía son `N` normal, `P` preferencial y `E` emergencia.
- El botón **Ejecutar generación Batch** cruza el calendario con la capacidad de los recursos y muestra los lotes y tickets generados, así como los recursos sin emparejar si los hay. La capacidad disponible determina la cantidad de tickets.
- `MAESTRA_LOTE_TICKETS`: `cod_lote`, `cod_serv`, `fecha`, `hora_inicio`, `hora_fin`, `tot_prog`, `tot_res`, `tot_vend`, `tot_disp`, `tot_canc`, `tot_ejec`, `estado_lote` (`A/G/C`).
- `MAESTRA_TICKETS`: `cod_lote`, `cod_ticket`, `cod_isla`, `cod_tecnico`, `fecha`, `hora_inicio`, `hora_fin`, `tip_cola`, `estado_ticket`. Muestra maquinaria o herramienta cuando esté definida. Los tickets nuevos comienzan en `D` y contienen únicamente datos de programación y recursos internos.
- Seleccionar un lote filtra sus tickets. Para una corrida recién generada, la suma de `tot_prog` de los lotes de esa corrida coincide con la cantidad de tickets nuevos en `D`. Una repetición de los mismos parámetros debe preservar las asignaciones existentes y evitar duplicados.

## 3. Venta, reserva y anulación online

- Canales: `CAN1A` web, `CAN1B` presencial y `CAN1C` teléfono. Muestra el siguiente correlativo libre del canal activo. Acepta `tipo_doc` `01` para DNI de ocho dígitos y `06` para RUC de once dígitos.
- La cotización es de solo lectura. Para el cliente fiel (`F`), muestra sus activos, métrica acumulada, último mantenimiento y la recomendación preventiva si corresponde al umbral del servicio. Para el cliente nuevo (`N`, o sin registro), permite ingresar serie, familia y servicio. Ambos pueden elegir fecha deseada. Muestra tarifa, duración y horarios disponibles del lote. Incluye el servicio de diagnóstico para equipos con falla aún desconocida.
- **Reservar.** Toma el primer ticket disponible del lote seleccionado, cambia `D → R`, reduce `tot_disp`, incrementa `tot_res` y usa `G` cuando el lote se queda sin disponibilidad. Ocupa la primera fila libre de la bitácora con el evento de reserva.
- **Confirmar pago.** Cambia `R → V`, reduce `tot_res`, incrementa `tot_vend` y ocupa una nueva fila de la bitácora. El comprobante muestra `cod_venta`, `cod_ticket`, `cod_serv`, `mto_operac`, `fec_mov` y `hor_mov`.
- **Anular.** Si la reserva o venta permite anulación, cambia `R → D` o `V → D`, libera la asignación, incrementa `tot_disp` y `tot_canc`, descuenta `tot_res` o `tot_vend` según corresponda y registra un nuevo movimiento.
- `BITACORA_MOV_CANAL` parte de filas preformateadas. Guarda `cod_venta`, `tipo_doc`, `cod_cliente`, `cod_lote`, `cod_ticket`, `nro_serie`, `mto_operac`, `fec_mov`, `hor_mov` y `estado` en la fila libre del canal. Mantén las filas ocupadas como historial. Si el canal agota las filas libres, avisa y deja la operación completa sin aplicar.
- Valida el estado del ticket antes de cada acción para evitar dobles reservas, pagos o anulaciones. Aplica el cambio de ticket, lote y bitácora en conjunto. Para el flujo comercial de la demo, comprueba `tot_prog = tot_disp + tot_res + tot_vend`. Los acumuladores de `MAESTRA_CLIENTES` se actualizan en el cierre Batch nocturno.
- Incluye el **Visor de Tablas en Vivo** con pestañas para lotes, tickets y movimientos del canal. Destaca la fila cambiada y deja visibles los correlativos libres preformateados.

## 4. Ejecución y trazabilidad en taller

- Busca por ticket vendido (`V`) o serie. La cabecera reúne `cod_ticket`, `cod_lote`, `nro_serie`, `cod_serv`, `cod_protocolo`, `cod_isla`, `cod_tecnico`, estado de atención (`P` en proceso o `C` cerrado) y la referencia de trazabilidad si está confirmada en el modelo.
- Muestra las acciones ordenadas del protocolo con `cod_accion`, isla, técnico, `fec_hora_fin`, `duracion_seg` y estado `R` realizada o `F` fallida. Registra el reproceso como un evento adicional. El consumo de repuestos descuenta `stock_actual` y suma a `mto_repuestos`, con validación de stock. Una falla adicional puede requerir un ticket separado y autorización.
- En `BITACORA_MONITOREO_SENSORES` muestra `cod_regla`, `fec_hora_lect`, `lectura_sensor`, umbral de `CATALOGO_REGLAS` y estado `N` normal o `A` alerta. Ejemplos de la guía: `ACC-01` con `62.50` dentro del umbral de temperatura de `80.00 °C`; `ACC-03` con `285.40` por encima del umbral de presión de `250.00`; `ACC-03R` con `215.00` en el reproceso.

## 5. Consulta crítica

- Una vista con búsqueda por `tipo_doc` y `cod_cliente`, o por `nro_serie`. Muestra la situación `OK` o `ALERTA` y el motivo cuando exista una incidencia o un preventivo vencido.
- Reúne la ficha del cliente (`cat_cliente`, `monto_total_actual`, `nro_total_serv_solic`, `nro_total_serv_rlz`, `nro_total_serv_pend`, `nro_total_serv_anu`), sus activos con `metrica_acum` y `fec_ult_mto`, y los tickets vigentes con etapa, último estado del sensor y avance u hora estimada cuando puedan calcularse con los datos disponibles.
- Presenta como base los datos preconsolidados en el Batch nocturno y aplica sobre la consulta los movimientos online del día disponibles en la demo. Conserva una sola pantalla para la respuesta.

## 6. Indicadores Batch

Una vista con filtro por periodo y tres pestañas. Las cifras siguientes son el histórico de ejemplo para `202610`; el informe gerencial lee los históricos mensuales y el visor operativo muestra las transacciones de la sesión.

| Indicador | Definición y ejemplo disponible |
| --- | --- |
| Tiempo estimado (`HIST_KPI_TIEMPO`) | Mantenimientos cerrados dentro y fuera de `duracion_min`, agrupados por servicio. La guía pide porcentaje y decisión gerencial. Los valores históricos y los rangos exactos quedan pendientes de validar. |
| Efectividad por técnico (`HIST_KPI_TECNICO`) | Acciones realizadas ÷ (realizadas + fallidas) × 100. `100001`: 19 realizadas y 3 fallidas = 86,36 % (medio). `100002`: 21 realizadas y 1 fallida = 95,45 % (alto). Alto: ≥ 95 %. Medio: ≥ 85 % y < 95 %. Bajo: < 85 %. |
| Aprovechamiento de capacidad (`HIST_KPI_CAPACIDAD`) | Ejecutados ÷ programados × 100. `SRV001`: 3 de 4 = 75 % (medio). `SRV002`: 2 de 4 = 50 % (bajo). `SRV003`: 1 de 1 = 100 % (alto). Alto: ≥ 85 %. Medio: ≥ 60 % y < 85 %. Bajo: < 60 %. |

Cuadros de control de ejemplo. Efectividad: 8 descargados = 2 excluidos + 0 rechazados + 6 procesados, y 44 acciones = 40 realizadas + 4 fallidas. Capacidad: 6 lotes = 1 excluido + 0 rechazados + 5 procesados, y 9 programados = 6 ejecutados + 3 no ejecutados.

## Datos de referencia de la guía

| Código | Servicio | Duración | Tarifa | Tipo | Protocolo | Métrica |
| --- | --- | ---: | ---: | --- | --- | --- |
| `SRV001` | Cambio de pantalla | 60 min | S/ 150,00 | `C` | `PROT01` | No aplica |
| `SRV002` | Cambio de batería | 90 min | S/ 200,00 | `P` | `PROT02` | 10 000 horas |
| `SRV003` | Diagnóstico integral y calibración | 45 min | S/ 80,00 | `P` | `PROT03` | 6 meses |

- Especialidades y recursos. `E01` electrónica corresponde a `ISL1` y `ISL2`, y `E02` microsoldadura/batería a `ISL3`. Técnico `100001` de `E01` y `100002` de `E02`, ambos sénior y activos. El servicio `SRV002` pasa por `ISL1` y luego `ISL3`.
- Clientes. `45892134` es fiel, con S/ 500,00 acumulados, dos servicios solicitados y dos realizados. `10984312` y `72104598` son nuevos, con acumuladores en cero. Los tres documentos son tipo `01`.
- Activos. `CEL001` y `CEL002` corresponden a `45892134`, con métricas de 10 200 y 9 500 respectivamente. `CEL003` corresponde a `72104598`.
- Cada canal empieza con correlativos `0000001` a `0000010` en `L` (libre).

| Lote | Servicio | Fecha | Horario de referencia | Tickets |
| --- | --- | --- | --- | --- |
| `20260001` | `SRV001` | `20261003` | `0800–1100` | `1000000101`, `1000000102`, `1000000103` |
| `20260002` | `SRV002` | `20261005` | `0800–0900` | `1000000104`, `1000000105` |
| `20260005` | `SRV003` | `20261025` | `0800–0845` | `1000000106` |

El lote `20260001` parte con tres programados, dos vendidos, uno disponible, dos ejecutados, cero reservados, cero anulados y estado `A`. Los lotes restantes tienen dos y un ticket programado respectivamente. Las asociaciones de cliente y equipo para demostrar la atención en taller deben mantenerse coherentes entre venta, taller y consulta.

## Puntos por confirmar y convenciones de la demo

- **Modelo de taller.** La guía deja abierta la decisión sobre `CUENTA_MANTENIMIENTO`. Presenta el historial en una sola estructura de datos de demostración para las acciones, con `BITACORA_MANTENIMIENTO` como referencia provisional.
- **Estado de bitácora.** La especificación detallada usa `R`, `V` y `A` al ocupar un correlativo, y el checklist menciona `O`. Para la demo, usa `L` para libre y `R`, `V` o `A` para el evento registrado. Muestra «Ocupado» como texto en el visor cuando corresponda.
- **Horario del lote `20260002`.** La ventana de referencia dura 60 minutos y el servicio indica 90 minutos. Conserva el lote como ejemplo del PDF y excluye esa ventana de las corridas nuevas hasta aclarar la disponibilidad de las etapas. Usa la duración del catálogo al generar tickets.
- **Datos incompletos.** Si la demo necesita turnos, consumos, asociaciones o lecturas auxiliares, identifícalos como datos de demostración en `data.js`. Conserva los registros de referencia de manera coherente entre pantallas. Muestra como pendientes las longitudes físicas, las reglas y los valores históricos que la guía no define.
