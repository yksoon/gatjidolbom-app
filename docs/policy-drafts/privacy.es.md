# Política de privacidad — Crianza Juntos (traducción al español, borrador)

> Estado: **borrador, sin revisión jurídica. No publicado.** Página pública: `https://yksoon.github.io/gatjidolbom/privacy.html` (original en coreano). La publicación la gestiona `web-docs-ops` tras la aprobación del maestro.
> **En caso de discrepancia prevalece el texto coreano (`privacy.ko.md`).** Las líneas marcadas **[DOCS 5 addition]** son los cambios del 2026-12-16 (consentimiento publicitario con UMP, idioma del dispositivo en los tokens push y zona horaria del espacio).
> Tuteo neutro (no usar "vosotros").
> Fecha de entrada en vigor: **[se rellena al publicar]**
> Revisión jurídica: necesaria antes de publicar (especialmente la base jurídica del Artículo 4 para usuarios del EEE y del Reino Unido).

---

## Política de privacidad

Crianza Juntos (nombre coreano: 같이돌봄; en adelante, la "app") la desarrolla y opera una persona desarrolladora individual, YKSoon (en adelante, el "Desarrollador"). El Desarrollador cumple la normativa aplicable, incluida la Ley coreana de Protección de Información Personal, y trata los datos personales de las personas usuarias con cuidado. Esta política explica qué información trata la app y cómo lo hace. Se aplica solo a Crianza Juntos; la app ResetDay tiene una política aparte.

**Resumen:** Crianza Juntos puede guardar información en la nube (Supabase) para que los miembros de un espacio familiar compartan calendarios y registros. El nombre (apodo) y la fecha de nacimiento (o fecha prevista de parto) del bebé son opcionales; puedes usar todas las funciones básicas sin ellos. La publicidad consiste solo en banners no personalizados de Google AdMob en la parte inferior de cada pestaña principal, y la app no solicita el permiso de seguimiento (ATT/IDFA). Las personas usuarias del Espacio Económico Europeo (EEE) y del Reino Unido ven una pantalla de consentimiento de Google para los anuncios. **[DOCS 5 addition]**

## Artículo 1 (Información que recopilamos y finalidades)

- **Datos de inicio de sesión:** si inicias sesión con Apple, Google, Kakao o Naver, o con correo y contraseña, los datos siguientes, para identificarte e iniciar sesión. La información del inicio social la facilita cada proveedor (Apple, Kakao, NAVER, Google) con tu consentimiento.
  - Apple: identificador único de usuario de Apple; correo (real o de relay "Ocultar mi correo" de Apple); nombre facilitado en el primer inicio de sesión (opcional)
  - Kakao: número de miembro de Kakao; correo de la cuenta de Kakao (consentimiento obligatorio); apodo (consentimiento obligatorio). No se recogen ni almacenan fotos de perfil.
  - Naver: identificador único de Naver (con el que se genera un correo ficticio de uso interno); correo; apodo/nombre. No se recogen ni almacenan fotos de perfil.
  - Google: identificador único de la cuenta de Google; correo; nombre. No se recogen ni almacenan fotos de perfil.
  - Inicio con correo: correo y contraseña. La contraseña la cifra (aplica un hash) nuestro proveedor de autenticación, Supabase; el Desarrollador no puede ver contraseñas en texto plano.
- **Registro del método de inicio de sesión (user_profiles):** tipo de proveedor (Apple/Google/Kakao/Naver/correo), lista de proveedores vinculados, correo y si usas el relay "Ocultar mi correo" de Apple. Sirve para explicarte cómo iniciaste sesión y gestionar tu cuenta. Se guarda en el servidor, solo tú puedes verlo y se elimina de inmediato al borrar tu cuenta.
- **Información del espacio familiar:** nombre del espacio, nombres visibles y roles de los miembros (madre/padre o cuidador/a de apoyo), código de invitación (8 caracteres). Sirve para crear y unirse a espacios y distinguir a los miembros.
- **[DOCS 5 addition] Zona horaria del espacio:** la zona horaria de referencia del espacio (por ejemplo, Asia/Seoul). Al crear el espacio se guarda con la zona horaria del dispositivo de quien lo crea; la persona propietaria del espacio puede cambiarla en los ajustes del espacio. Se usa solo para calcular fechas de planes, horas de registro y horas de avisos. La zona horaria del dispositivo no se envía de forma continua al servidor.
- **Información del bebé (opcional):** nombre (apodo), fecha de nacimiento o fecha prevista de parto. Se usa solo para calcular y mostrar "N días desde que nos conocimos" (el día del nacimiento cuenta como día 1; el cambio de día es la medianoche de la zona horaria de referencia del espacio). Solo la ven los miembros del mismo espacio familiar; no se envía a terceros, incluidos los SDK publicitarios. No se recopilan registros de desarrollo ni de salud.
- **Planes de cuidado:** título, categoría (alimentación, siesta, medicación, salidas/recogida del colegio, higiene, otros), hora, día de la semana y fecha. Se usan para el calendario compartido y los avisos.
- **Registros de cuidado (check-in):** quien realizó el cuidado, hora, franja horaria, nota de una línea, reacciones y pesos aplicados. Se usan para compartir los registros de cuidado y calcular las contribuciones.
- **Miembros que hicieron el cuidado juntos (opcional):** cuando un cuidado se completa en conjunto, los identificadores internos de hasta 3 miembros del mismo espacio familiar. Se usan para mostrar el cuidado como registrado por todos esos miembros, reflejarlo en la contribución de cada uno y enviar avisos a esos miembros. Solo se crea si eliges "hecho juntos"; lo ven únicamente los miembros del mismo espacio familiar y no se envía a terceros, incluidos los SDK publicitarios.
- **Ajustes de peso de la contribución:** se usan para calcular las contribuciones.
- **Token de notificaciones push:** token push de Expo, plataforma del dispositivo (iOS/Android) y hora de la última actualización. Sirve para enviar avisos de planes programados y avisos de los check-in de la pareja. No se recoge si rechazas el permiso de notificaciones. Se elimina de inmediato al cerrar sesión o borrar tu cuenta.
- **[DOCS 5 addition] Idioma del dispositivo para las notificaciones:** al registrar el token push se guarda, junto con él, el idioma de tu dispositivo (coreano, inglés, japonés o español; cualquier otro idioma se guarda como inglés). Se usa solo para enviar el texto de las notificaciones en tu idioma. Se elimina en el mismo momento que el token push (cierre de sesión o borrado de cuenta).
- **Ajustes de notificaciones:** avisos de planes activados/desactivados, a la hora programada o 10 minutos antes, avisos de check-in activados/desactivados. Se eliminan al borrar tu cuenta.
- **Registro de envío de notificaciones:** ID del plan, usuario, fecha de ocurrencia y tipo de aviso. Sirve para evitar envíos duplicados. Se elimina 7 días después de su creación y de inmediato al borrar la cuenta.
- **Código de un solo uso para revocar el inicio con Apple:** cuando una persona que usó Apple borra su cuenta y completa la confirmación de Apple, se envía a Apple un código de autorización de un solo uso para revocar la vinculación. No se guarda ningún token al iniciar sesión, y este código **no se guarda en nuestro servidor**.
- **Información recogida solo si compras la licencia de por vida (si se ofrece):** ID de transacción de App Store, ID de transacción original, ID del producto, fecha de compra y nivel de uso de la persona compradora y del espacio familiar. Sirve para confirmar compras, restaurarlas, tramitar reembolsos y aplicar ventajas de pago. La información de transacción firmada por Apple se verifica y guarda mediante una función de servidor (Supabase Edge Function). Los datos del medio de pago, como el número de tarjeta, los gestiona solo Apple; la app y el Desarrollador no los recogen ni guardan.
- **[DOCS 5 addition] Información del consentimiento publicitario (personas a las que se muestra la pantalla de consentimiento, p. ej., en el EEE o el Reino Unido):** para mostrar la pantalla de consentimiento de anuncios y registrar su estado, Google (UMP, User Messaging Platform) trata información del dispositivo y la dirección IP. Tu elección se guarda en el dispositivo como cadena de consentimiento IAB TCF (valores IABTCF_*) y como estado de consentimiento publicitario. Esta información no se envía a los servidores del Desarrollador.
- Información publicitaria recopilada automáticamente: véase el Artículo 4.

El Desarrollador no pide número de teléfono ni número de identificación personal. Tu nombre o apodo solo se guarda como dato de perfil cuando tu proveedor de inicio social lo facilita. No se recogen ni guardan fotos de perfil con ningún método de inicio de sesión.

## Artículo 2 (Lugar de almacenamiento y encargados del tratamiento)

- La información se guarda en el almacenamiento local de tu dispositivo o en una base de datos en la nube. Para el almacenamiento en la nube, el tratamiento se encarga a **Supabase** (Supabase, Inc.), que ofrece autenticación, base de datos y funciones de servidor (Edge Functions). Las peticiones de autenticación pasan por Cloudflare, una CDN situada delante de Supabase. Se aplica control de acceso (RLS) para que solo los miembros de un espacio familiar accedan a sus datos.
- En el inicio social, Apple, Kakao, NAVER y Google facilitan la información del Artículo 1, limitada a lo que hayas aceptado en sus pantallas de consentimiento. Durante el inicio de sesión también se aplican las políticas de privacidad de cada proveedor.
- Las notificaciones push se entregan a través del servicio Expo Push (Expo, 650 Industries, Inc., EE. UU.) hasta Apple (APNs) o Google (FCM) y, de ahí, a tu dispositivo. El token push y el contenido de la notificación se transmiten a estos proveedores. Expo también se usa para entregar las actualizaciones de la app (EAS Update).
- Encargos de tratamiento y transferencias internacionales:
  - **Supabase, Inc.** (país donde están sus servidores): autenticación, base de datos y funciones de servidor / datos de cuenta, familia, zona horaria del espacio, planes, registros, ajustes de notificaciones, token push (incluido el idioma de las notificaciones) y registros de envío del Artículo 1 / transmisión de red durante el uso de la app / conservación según el Artículo 3
  - **Expo** (650 Industries, Inc., EE. UU.): retransmisión de notificaciones push y entrega de actualizaciones de la app / token push, contenido de notificaciones, información del dispositivo / transmisión de red al enviar notificaciones y comprobar actualizaciones / token eliminado al cerrar sesión o borrar la cuenta, limitado a la finalidad de retransmisión
  - **Google LLC** (EE. UU.): visualización de anuncios de AdMob, pantalla de consentimiento publicitario (UMP), entrega de notificaciones push en Android (FCM) / información del dispositivo (modelo, SO, dirección IP), información de la decisión de consentimiento publicitario, token push / transmisión de red para peticiones de anuncios, visualización de la pantalla de consentimiento y entrega de notificaciones / según las políticas de Google
  - **Google LLC (Gmail)** (EE. UU.): envío de correos relacionados con la cuenta (confirmación de registro, restablecimiento de contraseña, cambio de correo, enlaces de inicio de sesión, invitaciones) / dirección de correo y contenido del destinatario (cuenta remitente: gatjidolbom.app@gmail.com) / transmisión de red al enviar el correo / según las políticas de Google
  - **Apple Inc.** (EE. UU.): entrega de notificaciones push en iOS (APNs), revocación de vinculaciones del inicio con Apple, tratamiento de compras dentro de la app (App Store) y verificación de transacciones / token push, código de un solo uso al borrar la cuenta (no se guarda), datos de transacción de compra (los datos del medio de pago los trata solo Apple) / transmisión de red para notificaciones y borrado de cuenta / según las políticas de Apple
- Como Supabase y otros servidores están fuera de tu país, la información puede transferirse al extranjero. Al enviar correos de autenticación, la dirección y el contenido se transmiten a los servidores de correo de Google LLC (Gmail), incluidos los de EE. UU. El método de transferencia es la transmisión de red en el momento del envío. Los datos y finalidades transferidos son los del Artículo 1, y la conservación sigue el Artículo 3. Para oponerte, deja de usar la app y solicita la eliminación según el Artículo 6.
- El Desarrollador no vende tu información ni la facilita a terceros, salvo lo descrito anteriormente o cuando lo exija la ley.

## Artículo 3 (Conservación y eliminación)

- El código de revocación de Apple de un solo uso se utiliza de inmediato al enviarse a Apple al borrar la cuenta y no se guarda en nuestro servidor.
- La información del bebé (nombre, fecha de nacimiento o fecha prevista de parto) se puede borrar en cualquier momento desde los ajustes de la app y se elimina de inmediato cuando se borra el espacio familiar (cuando sale el último miembro).
- **[DOCS 5 addition]** La zona horaria del espacio se conserva junto con su espacio familiar y se elimina cuando se borra el espacio. El idioma del dispositivo guardado con el token push se elimina de inmediato al cerrar sesión o borrar la cuenta.
- Cuando un miembro borra su cuenta, se eliminan los registros que creó. Si el miembro figuraba como participante en un registro de cuidado hecho juntos creado por otro miembro, solo se elimina su identificador de esa lista; el registro se conserva. Si no queda ningún miembro en un espacio, se eliminan el espacio y sus registros.
- Los tokens push se eliminan de inmediato al cerrar sesión o borrar la cuenta. Los registros de envío de notificaciones se eliminan 7 días después de su creación. Los ajustes de notificaciones se eliminan al borrar la cuenta.
- **[DOCS 5 addition]** La información del consentimiento publicitario (como la cadena de consentimiento de UMP) se guarda en tu dispositivo y el Desarrollador no puede eliminarla. Según los estándares de Google UMP, puede permanecer en el dispositivo tras cerrar sesión o borrar la cuenta. Puedes volver a elegir tu consentimiento en las opciones de privacidad de anuncios de la app (cuando aparezcan en tu dispositivo), o eliminar esta información borrando los datos de la app o desinstalándola.
- Si se realiza una compra de licencia de por vida, sus datos de transacción (ID de transacción, ID de transacción original, ID del producto, fecha de compra) pueden conservarse durante **5 años** según la normativa coreana de comercio electrónico (registros de pago y suministro de bienes y servicios). Se guardan por separado y se usan solo para esa finalidad, y se eliminan sin demora al terminar el plazo.
- El resto de la información se conserva hasta que borres tu cuenta y se elimina de inmediato según el Artículo 6.
- La información que la ley obliga a conservar se guarda por separado solo durante el plazo requerido.

## Artículo 4 (Servicio de terceros: anuncios de Google AdMob y pantalla de consentimiento publicitario)

La app utiliza **Google AdMob**, de Google LLC, para mostrar **banners publicitarios** en la **parte inferior de todas las pestañas principales**. Si se realiza una compra de licencia de por vida, los anuncios pueden eliminarse. Al solicitar y mostrar anuncios, **Google puede recopilar y usar automáticamente** la información siguiente, que el Desarrollador no recoge ni consulta directamente.

- Datos: identificador publicitario del dispositivo (ID de publicidad de Android (AAID) o el identificador publicitario de iOS cuando esté disponible), dirección IP, información del dispositivo como modelo, versión del SO e idioma, registros de impresiones y clics, datos de diagnóstico
- Finalidades: entrega de anuncios y medición de resultados, prevención de clics no válidos y fraude, mejora del servicio
- Responsable: Google LLC. Conservación: según la política de privacidad de Google
- Política de privacidad de Google: https://policies.google.com/privacy
- Cómo usa Google los datos publicitarios: https://policies.google.com/technologies/partner-sites

La app solicita **solo anuncios no personalizados**. No solicita el permiso de Transparencia de Seguimiento de la App (ATT) de iOS, así que no accede al IDFA en iOS. Puedes limitar o restablecer el identificador publicitario en los ajustes del dispositivo (iOS: Ajustes > Privacidad y seguridad > Seguimiento; Android: Ajustes > Google > Anuncios). Durante el uso de AdMob, la información puede transferirse a países donde Google tiene centros de datos, incluidos los EE. UU.

**[DOCS 5 addition] Gestión del consentimiento publicitario (EEE, Reino Unido y regiones similares)**

- Las personas usuarias del Espacio Económico Europeo (EEE), del Reino Unido y regiones similares ven una **pantalla de consentimiento publicitario** que ofrece Google UMP antes de que se soliciten anuncios. El texto de la pantalla lo proporciona Google, a partir de los mensajes que el Desarrollador configura en la consola de AdMob.
- Para mostrar la pantalla de consentimiento y determinar el estado del consentimiento, Google trata la información del dispositivo y la dirección IP. Tu elección se guarda en el dispositivo (véanse los Artículos 1 y 3). Que se puedan solicitar anuncios depende del estado del consentimiento, y donde se requiere consentimiento no se solicitan anuncios antes de obtenerlo.
- Con independencia del consentimiento, la app actualmente solicita **solo anuncios no personalizados**. Las personas usuarias de regiones en las que no aplica la pantalla de consentimiento no la verán.
- Base jurídica (por revisar): para usuarias y usuarios del EEE y del Reino Unido, el tratamiento de la información del consentimiento publicitario se basa en el cumplimiento de la obligación legal de gestionar el consentimiento publicitario conforme al RGPD y en el interés legítimo del Desarrollador en prestar el servicio y gestionar los ingresos publicitarios. Puedes cambiar tu elección de consentimiento en cualquier momento en las **opciones de privacidad de anuncios** de la pestaña Ajustes (solo visibles en esas regiones).
- Transferencia internacional: la información de la decisión de consentimiento puede transferirse por Google LLC a países donde Google tiene centros de datos, incluidos los EE. UU.

## Artículo 5 (Información sobre menores)

- La app está diseñada para madres, padres y tutores (personas adultas de 14 años o más). No está pensada para que menores de 14 años la usen o se registren directamente.
- Los planes de cuidado y los registros de check-in pueden incluir detalles del cuidado de un hijo o una hija, como alimentación, medicación o siestas. La app solo pide el nombre (apodo) y la fecha de nacimiento (o prevista de parto) del bebé como datos opcionales (Artículo 1), y no solicita otros datos personales de menores, como fotos. Se recomienda a las personas usuarias no introducir en los títulos o notas de los planes información que identifique a un menor ni datos sensibles de salud.
- La información de menores de 14 años, incluida la del bebé, la introduce directamente su representante legal (madre, padre u otro tutor). La app no recoge información directamente de menores. Cuando una persona usuaria introduce datos sobre un menor, se considera que los introduce su representante legal. Esa información se comparte solo con los miembros del espacio familiar, como se describe en los Artículos 1 a 3, y está protegida por esta política. El Desarrollador no la usa con fines publicitarios ni de marketing.
- Si el Desarrollador tiene conocimiento de que se ha recogido información de un menor de 14 años sin el consentimiento de su representante legal, la eliminará sin demora. El representante legal puede solicitar acceso, corrección o eliminación por el método del Artículo 6. La información del bebé también puede eliminarse directamente en los ajustes de la app.

## Artículo 6 (Tus derechos y cómo eliminar tu cuenta y tus datos)

También puedes consultar las instrucciones de eliminación de cuenta y datos en la página de solicitud de eliminación de cuenta: https://yksoon.github.io/gatjidolbom/delete-account.html

- Un miembro que figure en un registro de cuidado hecho juntos puede quitar su propio nombre de ese registro con "Yo me salgo". La persona autora del registro puede editar la lista de miembros que hicieron el cuidado juntos.
- Puedes ver, editar y eliminar planes y registros en la app. La información del bebé (nombre, fecha de nacimiento o prevista de parto) se puede editar o borrar en cualquier momento en los ajustes. Al borrarla, desaparece también la indicación de "N días desde que nos conocimos".
- **Eliminar la cuenta:** ve a Ajustes > Eliminar cuenta en la app y confirma dos veces. Se eliminan de inmediato tu cuenta, tus propios registros de check-in y cualquier espacio familiar en el que seas el único miembro restante (incluidos sus planes y registros). La información de transacciones que la ley obliga a conservar (Artículo 3) se guarda por separado y se elimina al terminar el plazo. Si compraste la licencia de por vida, pertenece a tu cuenta de Apple; eliminar tu cuenta no la reembolsa automáticamente, y el reembolso debe solicitarse a Apple. Las personas que iniciaron sesión con Apple completan una confirmación adicional de Apple durante la eliminación. El código de un solo uso recibido se envía a Apple para revocar la vinculación del inicio con Apple y no se guarda. Los espacios familiares en los que quedan otros miembros (por ejemplo, tu pareja) se mantienen, y solo se elimina tu información de membresía.
- Si no puedes usar la app, puedes solicitar la eliminación por correo a yksoon.dev@gmail.com. Podemos pedirte la información mínima necesaria para verificar tu identidad, como el correo que usaste para registrarte. Las solicitudes se tramitan sin demora tras la verificación.
- La información del espacio familiar la comparten sus miembros. Si todos los miembros salen y el espacio se elimina, se elimina toda la información de ese espacio.
- Puedes desactivar las notificaciones en cualquier momento desde la pestaña Ajustes de la app o desde los ajustes del dispositivo. Desactivarlas o cerrar sesión elimina tu token push.
- **[DOCS 5 addition] Opciones de privacidad de anuncios:** las personas usuarias del EEE, del Reino Unido y de regiones similares pueden volver a abrir su elección de consentimiento publicitario y cambiarla en las **opciones de privacidad de anuncios** de la pestaña Ajustes. La zona horaria del espacio puede cambiarla en los ajustes del espacio la persona propietaria del espacio.
- Si compraste la licencia de por vida: puedes restaurar compras de la misma cuenta de Apple desde Ajustes con "Restaurar compras". Los reembolsos siguen las políticas y procedimientos de Apple (por ejemplo, reportaproblem.apple.com). Si se confirma un reembolso, las ventajas de pago pueden revocarse.
- Solo se solicitan anuncios no personalizados. Las políticas publicitarias de Google están disponibles en https://policies.google.com/technologies/ads

## Artículo 7 (Permisos de la app)

- Notificaciones (opcional): se usan para enviar avisos de planes y registros. Puedes usar la app sin permitir notificaciones, salvo por las notificaciones en sí.
- Internet: se usa para la sincronización en la nube y la visualización de anuncios.

## Artículo 8 (Medidas de seguridad)

- Los datos en tránsito van cifrados (HTTPS). El acceso se controla por espacio familiar (RLS).
- El Desarrollador accede a los datos solo en la medida necesaria para operar el servicio.

## Artículo 9 (Responsable de privacidad y contacto)

- Responsable de protección de datos personales: YKSoon
- Correo: yksoon.dev@gmail.com

Para notificar incidentes de privacidad o pedir asesoramiento: Centro de Denuncias de Infracciones de Información Personal (KISA, marcar 118 sin prefijo) / https://privacy.kisa.or.kr; Comité de Mediación de Disputas sobre Información Personal (1833-6972) / https://www.kopico.go.kr; División de Investigación Cibernética de la Fiscalía Suprema (1301); Oficina de Investigación Cibernética de la Policía Nacional (182).

## Artículo 10 (Cambios en esta política)

Si se añade, elimina o modifica contenido, lo comunicaremos mediante una actualización de la app o este documento al menos 7 días antes de que entre en vigor. Los cambios importantes para tus derechos se anunciarán con al menos 30 días de antelación.

- Fecha de entrada en vigor: **[se rellena al publicar]**
- Historial de revisiones (resumen):
  - 2026-12-07: información de inicio de sesión por proveedor y registro del método (user_profiles)
  - 2026-12-07: datos de notificaciones push (tokens, ajustes, registros de envío), datos de AdMob, encargos y transferencias a Expo, Google y Apple
  - 2026-12-08: colocación de anuncios corregida (parte inferior de todas las pestañas principales); revocación del inicio con Apple al borrar la cuenta; datos de la compra de licencia de por vida (si se ofrece)
  - 2026-12-09: tratamiento por Google LLC de los correos de autenticación (Gmail SMTP); datos del bebé y su tratamiento
  - 2026-12-12: miembros que hicieron el cuidado juntos (opcional); opción de "salir"
  - 2026-12-13: enlace a la página web de solicitud de eliminación de cuenta y datos
  - **[DOCS 5 addition] 2026-12-16 (previsto): gestión del consentimiento publicitario con Google UMP (base jurídica en el EEE y el Reino Unido, derechos, transferencias); idioma del dispositivo guardado con los tokens push; zona horaria del espacio añadida. Los encargados de tratamiento no cambian (entrada de Google LLC actualizada con la información de consentimiento publicitario). Cambian los datos recogidos.**
