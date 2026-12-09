# Prompt para Antigravity

Trabaja en la carpeta abierta y construye un **prototipo web interactivo del Módulo Externo de un sistema de mantenimiento**. Lee primero `SCHEMA_Y_REGLAS.md`, que contiene las pantallas, reglas y datos de referencia del PDF. Úsalo como especificación de esta demo y señala al final las decisiones que dependen del diccionario de datos definitivo.

## Cómo trabajar

1. Inspecciona la carpeta. Si está vacía, crea un prototipo con `index.html`, `styles.css`, `data.js` y `app.js`, en HTML, CSS y JavaScript, que pueda abrirse directamente en el navegador. Si ya hay una aplicación, continúa con su estructura y tecnología.
2. Antes de editar, resume qué archivos usarás, dónde vivirá el estado compartido y cómo vas a comprobar el recorrido completo. Después, implementa el prototipo por bloques en esta misma sesión.
3. Carga los datos iniciales una sola vez y usa el mismo estado para todas las vistas. Conserva como texto los códigos, los documentos, los correlativos y las horas con ceros iniciales. Si guardas el estado localmente, aplica cada operación como un único cambio y ofrece un control discreto para restablecer la demo.
4. Usa las convenciones provisionales de `SCHEMA_Y_REGLAS.md` donde la guía deja decisiones abiertas. Para los datos o reglas faltantes, muestra que están pendientes de validación. Usa los registros del PDF como base común y distingue cualquier disponibilidad o registro auxiliar creado para ensayar la demo.

## Qué debes implementar

- **Catálogos y parámetros.** Crea cuatro pestañas para servicios, repuestos, protocolos y reglas/políticas. Muestra los campos disponibles y calcula la duración de un protocolo sumando sus etapas.
- **Batch de generación de tickets.** Permite ejecutar una corrida por fecha y horizonte. Genera lotes y tickets a partir del calendario y la capacidad de los recursos de la demo. Muestra el detalle por lote y el cuadre de tickets generados.
- **Venta y reserva online.** Construye un recorrido de cotización, reserva y confirmación de pago o anulación. Diferencia al cliente fiel del nuevo y permite elegir la fecha deseada en ambos casos. Vincula cada acción a un canal y muestra los cambios en lotes, tickets y bitácora.
- **Trazabilidad en taller.** Permite consultar un ticket vendido y simular acciones realizadas, fallas, reproceso y consumo de repuestos. Evalúa las lecturas de sensores con las reglas configuradas y conserva su historial.
- **Consulta crítica.** Incluye un buscador por documento o serie y reúne en una sola vista la situación del cliente, los activos y los tickets vigentes, con los datos disponibles sobre su avance.
- **Indicadores.** Muestra las tres pestañas de la guía por periodo, sus cuadros de control y las fórmulas y rangos documentados en `SCHEMA_Y_REGLAS.md`.

## Aspecto de la interfaz

Usa una barra lateral con esas seis opciones en ese orden. Diseña un sistema interno sobrio en español, con fondo claro, tablas compactas, bordes finos y un solo color primario. Usa tipografía monoespaciada para códigos, fechas y montos. Alinea cantidades y montos a la derecha. Reserva el color semántico para estados y alertas, con etiquetas de texto legibles. Mantén la interfaz centrada en las operaciones de la guía y usa estados vacíos y mensajes breves donde ayuden al usuario.

## Prueba de entrega

- Ejecuta el Batch y comprueba que los tickets nuevos nacen disponibles y que el total del lote coincide con los tickets generados.
- Cotiza con un cliente fiel y con uno nuevo. Comprueba que cotizar deja el estado intacto.
- Reserva un ticket, confirma su pago y anúlalo. Verifica las transiciones `D → R → V → D`, los contadores y tres movimientos separados en la bitácora. Comprueba que los acumuladores del cliente conservan su valor durante ese recorrido.
- Abre un ticket vendido para taller. Registra una lectura normal, una falla de sensor y el reproceso. Comprueba que el historial conserva la falla y muestra el resultado del reproceso.
- Busca por documento y por serie. Comprueba que ambas búsquedas muestran la información crítica en la misma vista y que las cifras de los indicadores coinciden con los ejemplos documentados.

Entrega el prototipo navegable en la carpeta abierta. Indica cómo abrirlo, qué pruebas comprobaste y qué puntos quedan pendientes de confirmar con el diseño lógico del equipo.
