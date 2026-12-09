# Reporte de Incidente: Cierres Anticipados en Mexico y Chile

**Fecha del informe:** 4 de marzo de 2026  
**Area emisora:** Atencion a Empresas y Operaciones de Producto  
**Severidad:** Alta (Impacto en experiencia de evaluacion y recopilacion de formularios)  

## Resumen Ejecutivo

Durante la primera semana de marzo de 2026, administradores de recursos humanos de organizaciones cliente en Mexico y Chile informaron que sus procesos de evaluacion de desempeno pasaron a estado inactivo horas antes del plazo estipulado. Esta situacion impidio a decenas de colaboradores registrar sus evaluaciones pendientes y genero discrepancias entre las comunicaciones internas de las empresas y el comportamiento del sistema.

Por el contrario, los procesos corporativos de organizaciones ubicadas en el Reino Unido que concluyeron a finales de febrero operaron con total normalidad.

## Cronologia de Incidentes Reportados

### 1. Grupo Textil Bajio (Queretaro, Mexico)
- **Configuracion:** Vencimiento programado para el 3 de marzo a las 23:59 horas locales.
- **Evento registrado:** El ciclo paso de manera automatica a estado CLOSED a las 17:59 hora del centro de Mexico el mismo 3 de marzo.
- **Impacto:** 312 cuestionarios quedaron incompletos. Colaboradores que ingresaron a responder entre las 18:00 y las 20:00 locales recibieron mensajes de error al intentar guardar sus formularios.

### 2. Minera Andina Sur (Santiago, Chile)
- **Configuracion:** Cierre de evaluacion trimestral fijado para el 4 de marzo a las 23:59 horas de Chile.
- **Evento registrado:** La transicion a estado CLOSED ocurrio a las 20:59 hora local chilena el 4 de marzo.
- **Impacto:** 184 revisiones de jefatura no pudieron ser enviadas durante las ultimas tres horas planificadas. Administradores de RR.HH. reportaron que el temporizador en la consola de resumen mostraba 0 horas restantes varias horas antes del horario tope.

### 3. Cuentas en Reino Unido (UK)
- **Configuracion:** 18 organizaciones britanicas con fecha limite programada para el 28 de febrero a las 23:59 horas.
- **Evento registrado:** Las 18 cuentas completaron su transicion en el minuto exacto esperado.
- **Impacto:** Cero reclamos registrados; procesos concluidos conforme a lo planificado.

## Acciones Requeridas

1. Identificar el mecanismo que provoca que los procesos en organizaciones de Mexico y Chile finalicen horas antes de su hora limite local.
2. Asegurar que las validaciones de recepcion de envios y el contador del panel de control reflejen fielmente el plazo fijado por cada organizacion.
3. Proporcionar un parche validado mediante la suite de pruebas del repositorio.
