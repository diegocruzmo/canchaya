# CanchaYa · Revisión previa a la fase 1.3

Revisión local con datos demo en navegador de escritorio a 1280 × 800 y vista móvil emulada a 390 × 844. El alcance incluye catálogo, página de sede, selección de turno, comprobante y las cinco secciones del propietario. No se probaron dispositivos físicos, teclado virtual, lectores de pantalla ni entrega de mensajes.

## Recorrido verificado

En Zona Gol, la solicitud CY-000041 quedó pendiente por $120.000 COP sin enviar WhatsApp. El propietario la confirmó y movió de 08:00–09:00 a 09:00–10:00. El historial conservó la creación, confirmación y reprogramación. El comprobante abierto reflejó la nueva hora con el mismo código. La cancha mostró 1 confirmada, 18 horas habilitadas y 5,6 % de ocupación. Al cancelar desde el comprobante, Reservas mostró Cancelada y el catálogo volvió a ofrecer ambas horas.

Pasaron las 10 pruebas de npm test y la suite npm run smoke, incluidos conflictos de reserva, reprogramación, historial, mantenimiento y catálogo.

## Prioridad alta antes de introducir anticipos

| Hallazgo | Cambio propuesto y criterio de aceptación |
| --- | --- |
| En Gol Arena aparecía «Estás al día» con una solicitud pendiente en Zona Gol del mismo propietario. | Mostrar el total de la cuenta y el desglose por sede. Desde cualquier sede se debe poder abrir la solicitud pendiente con su sede, fecha y vencimiento correctos. Verificar aislamiento con otra cuenta. |
| El comprobante actualizado mostraba solo el horario nuevo. | Mostrar «Horario actualizado» con fecha, hora y cancha anteriores y actuales. Ofrecer al propietario un enlace manual de WhatsApp con el cambio. Verificar también un cambio de precio y otro de fecha. |
| La solicitud estaba creada antes de abrir WhatsApp. El comprobante pedía guardar el enlace sin un control para copiarlo. | Explicar que la sede ya recibió la solicitud y quién debe confirmarla. Mostrar el vencimiento y permitir copiar el enlace privado. El botón para compartir el partido debe seguir excluyendo ese enlace y el celular. |
| Al escribir nombre y celular, pulsar Cambiar horario y volver al formulario se perdieron los datos. | Conservar ambos campos en memoria durante la edición. Recalcular el total y descartar los datos al cerrar o completar la solicitud. Probar el salto entre tarifas diurna y nocturna. |

## Prioridad media

| Vista | Mejora y comprobación |
| --- | --- |
| Resumen | Mantener pendientes arriba en móvil. En escritorio añadir acceso directo desde Por confirmar hasta la lista situada debajo de las gráficas. |
| Agenda | En móvil con dos canchas, a primera vista se veían 06:00 y 07:00. Añadir saltos por franja y acceso al siguiente partido. Comprobar que se puede llegar a las 20:00 sin recorrer toda la mañana. |
| Reservas | A 390 px, elegir 09:00 dejaba Guardar nuevo turno fuera de la vista. Mostrar hora, diferencia de precio y acción en un pie visible sin cubrir horarios. |
| Canchas | La imagen ocupa gran parte de la primera pantalla móvil. Ofrecer una vista compacta con estado, precio, ocupación y edición para comparar varias canchas. |
| Configuración | El selector móvil permite acceder a las siete categorías. Añadir un indicador de cambios pendientes y comprobar que se avisa antes de cambiar de sede o salir del módulo con datos editados. |
| Catálogo y página de sede | A 1280 px la fecha aparece como «Hoy, 29 de dic de 2…». Usar una fecha corta y mantener la fecha completa en el resumen. |
| Navegación | Mejorar el contraste del texto verde sobre el fondo verde oscuro al pasar el cursor por las opciones laterales. En cancelación, usar un estilo neutro para Conservar reserva y reservar el rojo para confirmar la cancelación. |

## Decisiones para la fase 1.3

Separar los estados de reserva y pago. Definir el momento de cobro, quién confirma, qué ocurre si el pago llega después del vencimiento y cómo tratar cambios de precio y cancelaciones. Presentar total, anticipo y saldo en ambas vistas. Mantener separados los ingresos proyectados y el dinero recibido.

Antes de habilitar cobros, probar pago duplicado, pago tardío, reprogramación con diferencia y cancelación con anticipo. En cada caso comprobar el saldo, el historial y la disponibilidad del turno.
