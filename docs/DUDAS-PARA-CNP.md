# Dudas por resolver con CNP | PERITUS

Lista para trasladar al cliente. Cada punto indica **qué hicimos mientras tanto** para que no bloquee nada.

## Negocio y reglas

1. **Plan de pagos 50/50.** Aplica solo a cotizaciones nuevas; las históricas siguen 50/25/25. ¿Confirman que es definitivo y que no se recalculan las antiguas?
2. **Tarifas de la calculadora.** Usamos las del prototipo (editables por el Administrativo). ¿Cuáles son los valores definitivos y quién autoriza cambiarlos?
3. **Plazos.** Se cuentan desde el pago de la entrada, 15 días hábiles por defecto, con festivos de Colombia. ¿Es el plazo estándar o varía por tipo de dictamen?
4. **Meta de recaudo** ($200.000.000, editable por el Administrativo). ¿Valor y periodicidad (mensual, trimestral)?
5. **Conflicto de intereses.** Se detecta por contraparte (nombre/NIT). ¿Qué debe pasar ante una coincidencia: bloquear, alertar a Gerencia, o solo avisar?
6. **Criterios de calificación del perito:** calidad, plazos, claridad y comunicación. ¿Qué peso tiene cada uno? El Matching hoy pondera disciplina 40 %, perfil 20 %, disponibilidad 20 % y calificación de Gerencia 20 %. ¿Están de acuerdo?
7. **Servicios CNP.** Tarifas del prototipo: Express $180.000 y Especializada $320.000. ¿Son las definitivas? ¿Plazo de respuesta (SLA) y quién atiende cada solicitud?
8. **Disponibilidad del perito.** Máximo de 3 casos activos por defecto y horario de 5 días × 9 franjas. ¿Correcto o varía por perito?
9. **Comprobantes de pago:** PDF/JPG/PNG hasta 15 MB. ¿Suficiente? Hoy el cliente lo carga y Gerencia/Administrativo lo valida.

## Roles y accesos

10. **Cliente empresa y Cliente abogado.** En el sistema son el mismo rol (Panel Abogado). ¿Hay diferencias de permisos entre ambos?
11. **Usuarios de empresa.** El primer usuario es el administrador de la cuenta y crea/invita/suspende al resto. El prototipo muestra cargos libres (Directora jurídica, Analista…). ¿Necesitan cargo o permisos distintos por usuario? ¿Límite de usuarios por empresa?
12. **Abogado supervisor** (el abogado con acceso a un caso): hoy es solo lectura y no escribe en los hilos. ¿Debe poder escribir?
13. **Marca del perito.** PERITUS o CNP es solo informativa; un único rol. ¿Algún permiso debe depender de la marca?
14. **Recuperación de contraseña:** código de 6 dígitos al correo + cédula/NIT. ¿Aprobado?

## IA

15. **Modelo de IA.** Quedó integrada y automática (Claude por API), no como MCP. ¿Confirman? La clave `ANTHROPIC_API_KEY` debe cargarse en el servidor.
16. **Privacidad.** La IA recibe documentos del caso (auditoría de hitos, extracción de variables) y datos profesionales del perito (Matching). ¿Tienen cláusula de habeas data/consentimiento que permita enviarlos a un proveedor externo?

## Notificaciones y comunicación

17. **Canales:** plataforma y correo. **WhatsApp queda sujeto a verificación:** ¿qué línea, qué plantillas y qué consentimiento del cliente?
18. **Remitente de correos** (noresponder@cnp.com.co) y texto de las credenciales: ¿aprueban el texto?
19. **Mensajes.** Adjuntos hasta 50 MB. ¿Plazo de retención de los hilos?

## Documentos que CNP debe entregar

20. **RUT**, **Cámara de Comercio vigente** (se renueva cada mes: Gerencia la sube en «Cámara de Comercio») y **certificación bancaria**.

## Para el equipo de diseño

21. Diferencias menores donde el prototipo no define el caso real: leyenda «Ocupado» (el prototipo dice «Encargo asignado»), una línea de ayuda bajo el horario de Disponibilidad, «Suspender/Restablecer acceso» en Usuarios de empresa (no existe en el prototipo), y los textos de seguridad de Mi Perfil (el prototipo afirma «autenticación de dos factores», que no existe).
