# CanchaYa

MVP de agenda para fútbol en Colombia. Next.js, TypeScript y PostgreSQL de Neon mediante postgres.js. Horarios en America/Bogota y precios en COP. Requiere Node 24.

## Desarrollo

1. Ejecuta `npm ci` y configura DATABASE_URL en .env.local con la conexión a una base vacía de Neon.
2. Ejecuta `node --env-file=.env.local setup.mjs --demo` para crear las tablas, la cuenta administradora y tres sedes de ejemplo con seis canchas. Omite --demo para iniciar sin ejemplos. El esquema inicial es idempotente. Los siguientes cambios necesitarán migraciones.
3. Guarda las claves aleatorias generadas en .env.access en un gestor de contraseñas y retira ese archivo antes de compartir o publicar el directorio. Los archivos .env locales se excluyen de Git.
4. Ejecuta `npm run dev`. El acceso de administración y propietarios está en /login.

## Prueba manual

Entra como propietario y elige una sede. En “Configuración → Notificaciones” reemplaza el celular ficticio por los 10 dígitos de tu WhatsApp colombiano. Abre “Página pública” y comparte su dirección cuando tengas un dominio público. Los enlaces locales solo sirven en este equipo.

Selecciona fecha, cancha y hora. La solicitud pendiente ocupa el turno hasta el inicio o el vencimiento configurado (30 minutos por defecto). El comprobante privado muestra el enlace wa.me. El jugador debe pulsar Enviar en WhatsApp. En modo demo el enlace permite elegir destinatario. El propietario confirma en la agenda, que se actualiza cada 12 segundos. El comprobante activo se actualiza cada 20 segundos. El jugador puede cancelar con su enlace privado y celular antes del inicio, incluso después de recibir confirmación. El botón para compartir el partido excluye el enlace y el teléfono.

Cada establecimiento tiene un propietario. El administrador crea o suspende propietarios. Desactiva canchas para retirarlas del catálogo conservando las reservas anteriores. Las tarifas se evalúan de arriba abajo. Por defecto, los turnos duran 60 minutos, con una hora mínima de anticipación y 30 días de horizonte.

## Panel del propietario

El resumen y las reservas muestran las solicitudes pendientes de cualquier fecha de la sede seleccionada. El porcentaje de ocupación divide las horas confirmadas entre las horas de canchas activas dentro del horario del día, descontando bloqueos. La agenda permite seleccionar semana, día y cancha. Selecciona un precio para crear una reserva manual o un bloqueo, o una tarjeta ocupada para ver sus acciones. En móvil las cinco secciones están en la barra inferior.

La campana abre las preferencias de avisos. El volumen y la activación se guardan por propietario en este navegador. Tras una recarga, el primer clic o tecla habilita el audio si el navegador requiere interacción. Usa «Probar sonido» para verificar el tono. Las solicitudes nuevas de la sede abierta generan un aviso visual y, si está habilitado, un tono. El panel consulta cada 12 segundos y al recuperar el foco. El navegador puede limitar las actualizaciones en segundo plano. No hay avisos con la página cerrada.

## Dashboard
El resumen toma la fecha de Colombia. La gráfica muestra de lunes a domingo y permite cambiar de día tocando una barra. La ocupación semanal pondera todas las horas habilitadas y usa los horarios actuales. Los ingresos proyectados suman los importes guardados de las reservas confirmadas, sin descontar comisiones ni validar pagos. Los próximos partidos son los cuatro siguientes desde ahora en la sede, cualquiera que sea el día seleccionado. Las solicitudes se ordenan por vencimiento y se resaltan en los últimos cinco minutos.

## Canchas
Para una instalación existente, aplica courts.sql en una transacción antes de desplegar esta versión. El instalador setup.mjs incluye la migración. En Canchas se puede ampliar la foto, cambiar el estado desde la etiqueta, editar, duplicar o consultar estadísticas de la semana seleccionada. La copia inicia inactiva y conserva la foto, modalidad, superficie, precio base y reglas. No comparte reservas, bloqueos ni historial con la original.

El mantenimiento es manual y dura hasta el siguiente cambio de estado. Se conserva la agenda existente y se impiden nuevas reservas, confirmaciones pendientes y traslados hacia esa cancha. Para cierres por horas utiliza los bloqueos de la agenda. La capacidad se calcula con el estado y los horarios actuales, incluso al consultar semanas anteriores. Los ingresos proyectados incluyen los partidos confirmados que se hayan conservado.

## Gestión de reservas
El instalador aplica reservations.sql después del esquema inicial. Para una base existente de CanchaYa ejecuta la migración reservations.sql en una transacción antes de actualizar la aplicación. Las reservas anteriores reciben un número y un estado inicial. El historial de modificaciones detallado comienza con la migración y registra el rol, la fecha, el turno y el importe de cada versión. El vencimiento se muestra al consultar incluso cuando aún no se ha vuelto a ocupar el turno.

En Reservas se filtran el día seleccionado y las solicitudes pendientes por estado, cancha, cliente o celular. Un código completo como CY-000021 busca en todas las fechas de la sede. El código no da acceso al comprobante privado. El propietario puede mover un turno futuro dentro de la sede, con la tarifa del nuevo horario, sin cambiar el código, el estado ni la fecha de expiración. Cada cambio verifica la versión vigente y los conflictos se resuelven en la base de datos. Los motivos de cancelación se muestran en el historial del propietario. La aplicación no envía mensajes automáticos de cambio o cancelación.

## Verificación

- `npm test` comprueba horarios y tarifas.
- `npm run smoke` necesita el servidor en 127.0.0.1:3000 y los datos demo originales. Crea y cancela reservas de prueba en La Bombonera. Verifica autenticación, precio, concurrencia, historial, reprogramación, códigos y estados.
- `npm run build` genera la compilación de producción.

## Próxima integración

lib/notifications.ts define el contenido y el adaptador para enlaces. Al añadir Cloud API, registrar un evento único por reserva en la misma transacción de alta y procesarlo en segundo plano con reintentos. El comprobante puede recargarse y nunca debe disparar envíos. No hay credenciales de Meta ni envíos automáticos.

## Antes de publicar

Usar una base separada sin ejemplos, HTTPS, rotación y recuperación de claves, política de privacidad, revisión de permisos y límites de solicitudes con un proxy confiable. Las fotos se almacenan en PostgreSQL (una por cancha, 2 MB máximo). Para mayor volumen migrar a almacenamiento de objetos. La expiración se calcula al consultar y se materializa al volver a ocupar el turno. No hay pagos ni recordatorios.

## Configuración por sede

Selecciona el establecimiento antes de editar. Información general e Identidad visual controlan la descripción, ubicación, logo, portada y tres fotos de la página. Cada imagen se guarda por separado en WebP. Horarios admite una franja por día y excepciones por fecha en hora colombiana.

Reservas permite turnos de 1, 2 o 3 horas con inicio en punto, anticipación mínima de 0 a 10 080 minutos, horizonte de 1 a 90 días y vencimiento de 5 a 120 minutos. Los cambios mantienen las reservas existentes. Una reprogramación toma la duración actual y suma las tarifas de cada hora.

En Notificaciones se elige si ofrecer WhatsApp mediante enlace. Las preferencias de sonido se guardan en el navegador por cuenta y sede. Página pública controla la publicación, el enlace personalizado y el QR descargable. La ruta original se conserva. Seguridad cambia la contraseña de la cuenta y cierra todas sus sesiones.

En instalaciones anteriores aplica settings.sql después de reservations.sql con permisos para btree_gist. Con el servidor local y Neon de desarrollo, node --env-file=.env.local tests/settings.mjs verifica los ajustes con datos temporales.
