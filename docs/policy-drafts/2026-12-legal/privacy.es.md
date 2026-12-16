# Política de privacidad

Fecha de entrada en vigor: 16 de diciembre de 2026

*Traducción al español de la política de privacidad coreana (`privacy.ko.md`). En caso de discrepancia prevalece el texto coreano.*

GatjiCare (nombre en coreano: 같이돌봄, la «App») es desarrollada y operada por el desarrollador individual YKSoon (el «Desarrollador»). El Desarrollador cumple la normativa aplicable, incluida la Ley coreana de protección de datos personales, y trata los datos personales de las personas usuarias con cuidado. Esta política explica qué información trata la App y de qué manera. Se aplica solo a GatjiCare; la aplicación ResetDay tiene una política distinta.

**Resumen:** GatjiCare guarda información en la nube (Supabase, región de Seúl, República de Corea) para que los miembros de un espacio familiar compartan horarios y registros. El nombre del bebé (apodo) y la fecha de nacimiento o la fecha prevista de parto son opcionales; puede usar todas las funciones básicas sin introducirlos. La fecha prevista de parto se trata como información relativa a la salud y solo se guarda si da su consentimiento por separado. La App está destinada a personas cuidadoras mayores de 18 años. La publicidad son banners de Google AdMob mostrados en la parte inferior de todas las pestañas principales, y Google puede tratar identificadores publicitarios e información del dispositivo para mostrar anuncios personalizados (según su elección de consentimiento; consulte el artículo 6 para rechazarlos). La App no solicita el permiso ATT, y la información del bebé, los horarios y los registros no se envían a los SDK de publicidad. Las personas usuarias del Espacio Económico Europeo (EEE), del Reino Unido y de Suiza están sujetas a la información adicional del artículo 11.

## Artículo 1 (Información que recogemos y finalidades)

- **Información de inicio de sesión:** cuando inicia sesión con Apple, Google, Kakao o NAVER, o con correo electrónico y contraseña, se usan los datos siguientes para identificarle e iniciar su sesión. La información del inicio de sesión social la facilita cada proveedor (Apple, Kakao, NAVER, Google) con su consentimiento.
  - Apple: identificador único de usuario de Apple; correo electrónico (real o la dirección de retransmisión «Ocultar mi correo» de Apple); nombre facilitado en el primer inicio de sesión (opcional)
  - Kakao: número de miembro de Kakao; correo de la cuenta Kakao (consentimiento obligatorio); apodo (consentimiento obligatorio). No se recogen ni almacenan fotos de perfil.
  - NAVER: identificador único de NAVER (a partir del cual se genera un correo ficticio de uso interno); correo electrónico; apodo o nombre. No se recogen ni almacenan fotos de perfil.
  - Google: identificador único de la cuenta de Google; correo electrónico; nombre. No se recogen ni almacenan fotos de perfil.
  - Inicio de sesión con correo: correo electrónico y contraseña. La contraseña la cifra (hash) nuestro proveedor de autenticación, Supabase; el Desarrollador no puede ver contraseñas en texto plano.
- **Registro del método de inicio de sesión (user_profiles):** tipo de proveedor de inicio de sesión (Apple/Google/Kakao/NAVER/correo), lista de proveedores vinculados, correo electrónico, y si se usa la retransmisión «Ocultar mi correo» de Apple. Sirve para indicarle cómo inició sesión y gestionar su cuenta. Se guarda en el servidor, solo es visible para usted y se elimina de inmediato al eliminar su cuenta.
- **Información del espacio familiar:** nombre del espacio, nombres visibles y funciones de los miembros (madre/padre o cuidador/a auxiliar), código de invitación (8 caracteres). Sirve para crear y unirse a espacios y distinguir a los miembros.
- **Zona horaria del espacio:** zona horaria de referencia del espacio (por ejemplo, Asia/Seoul). Al crear un espacio se guarda la zona horaria del dispositivo de quien lo crea; la persona propietaria del espacio puede cambiarla en los ajustes del espacio. Se usa solo para calcular fechas de horarios, horas de registro y momentos de los recordatorios. La zona horaria del dispositivo no se envía al servidor de forma continua.
- **Información del bebé (opcional):** nombre del bebé (apodo), y fecha de nacimiento o fecha prevista de parto. Se usa solo para calcular y mostrar «días desde que nos conocimos» (el día del nacimiento cuenta como el día 1; los cambios de fecha se calculan a medianoche en la zona horaria del espacio). Solo es visible para los miembros del mismo espacio familiar. No se envía a terceros, incluidos los SDK de publicidad. No recogemos registros de desarrollo ni de salud.
- **Fecha prevista de parto (información de salud, consentimiento explícito):** la fecha prevista de parto se trata como información de salud relacionada con el embarazo. Solo se guarda mediante los siguientes pasos.
  - Antes de introducirla, una pantalla explica que la fecha prevista de parto se trata como información de salud relacionada con el embarazo y que solo es visible para los miembros del mismo espacio familiar, y le pedimos su consentimiento explícito. Es el consentimiento separado exigido para tratar datos sensibles según el artículo 23 de la Ley coreana de protección de datos personales, y equivale al consentimiento explícito del artículo 9, apartado 2, letra a), del RGPD.
  - **Registro del consentimiento:** guardamos la fecha y hora del consentimiento, el identificador de la persona que consiente y la versión del texto de consentimiento. Este registro se usa solo para demostrar que el consentimiento existió.
  - **Valores existentes:** tras una actualización de la App, la pestaña Hoy le pregunta una vez si consiente la fecha prevista de parto. Si no consiente, la fecha prevista guardada se elimina.
  - **Bloqueo en el servidor:** las solicitudes de guardar una fecha prevista sin el registro de consentimiento correspondiente son rechazadas por el servidor.
  - Si no consiente, puede seguir usando el resto de funciones, incluida la introducción de la fecha de nacimiento del bebé.
- **Horarios de cuidados:** título, categoría (alimentación, siesta, medicación, salida o recogida del colegio, higiene, otra), hora, día de la semana y fecha. Sirve para la programación compartida y los recordatorios.
- **Registros de cuidados (check-in):** persona que realizó el cuidado, hora, franja horaria, nota de una línea, reacciones y pesos aplicados. Sirve para compartir los registros de cuidados y calcular las contribuciones.
- **Miembros que realizaron el cuidado juntos (opcional):** cuando un cuidado se completa conjuntamente, los identificadores internos de hasta 3 miembros del mismo espacio familiar. Sirve para mostrar el cuidado como registrado por todos esos miembros, reflejarlo en la contribución de cada uno y enviarles notificaciones. Solo se crea si elige «hecho juntos»; es visible únicamente para los miembros del mismo espacio familiar y no se envía a terceros, incluidos los SDK de publicidad.
- **Configuración de pesos acordados:** sirve para calcular las contribuciones.
- **Token de notificación push:** token de Expo, plataforma del dispositivo (iOS/Android) y hora de la última actualización. Sirve para enviar recordatorios de cuidados programados y notificaciones de registro de la pareja. No se recoge si rechaza el permiso de notificaciones. Se elimina de inmediato al cerrar sesión o eliminar su cuenta.
- **Idioma del dispositivo para las notificaciones:** al registrar un token push se guarda con él el idioma de su dispositivo (coreano, inglés, japonés o español; cualquier otro idioma se guarda como inglés). Se usa solo para enviar el texto de las notificaciones en su idioma. Se elimina al mismo tiempo que el token (cierre de sesión o eliminación de la cuenta).
- **Ajustes de notificaciones:** recordatorios de horarios activados o desactivados, a la hora programada o 10 minutos antes, y notificaciones de registro activadas o desactivadas. Se eliminan al eliminar su cuenta.
- **Registro de envíos de notificaciones:** identificador del horario, usuario, fecha de ocurrencia y tipo de notificación. Sirve para evitar envíos duplicados. Se elimina 7 días después de su creación y de inmediato al eliminar la cuenta.
- **Código de un solo uso para revocar Sign in with Apple:** cuando una persona que inició sesión con Apple elimina su cuenta y completa la confirmación de Apple, se envía a Apple un código de autorización de un solo uso para revocar la vinculación. No se guarda ningún token al iniciar sesión, y este código **no se guarda en nuestro servidor**.
- **Información recogida solo para compras de licencias permanentes de pago (si se ofrecen):** ID de transacción de la App Store, ID de transacción original, ID de producto, fecha de compra, y el nivel de uso del usuario comprador y del espacio familiar. Sirve para confirmar compras, restaurarlas, tramitar reembolsos y aplicar las ventajas de pago. La información de transacción firmada por Apple se verifica y se guarda mediante una función de servidor (Supabase Edge Function). Los datos del medio de pago, como el número de tarjeta, los trata solo Apple; la App y el Desarrollador no los recogen ni los guardan.
- **Información de gestión del consentimiento publicitario (personas a las que se muestra la pantalla de consentimiento, por ejemplo en el EEE o el Reino Unido):** para mostrar la pantalla de consentimiento publicitario y registrar el estado del consentimiento, Google (UMP, User Messaging Platform) trata información del dispositivo y la dirección IP. Su elección se guarda en su dispositivo como cadena de consentimiento IAB TCF (valores IABTCF_*) y como estado de consentimiento publicitario. Esta información no se envía a los servidores del Desarrollador.
- Información de publicidad recogida automáticamente: véase el artículo 4.

El Desarrollador no le pide su número de teléfono ni ningún número de identificación nacional. Su nombre o apodo se guarda como dato de perfil solo cuando su proveedor de inicio de sesión social lo facilita. No se recogen ni guardan fotos de perfil con ningún método de inicio de sesión.

## Artículo 2 (Ubicación del almacenamiento, encargados del tratamiento y transferencias internacionales)

- La información se guarda en el almacenamiento local de su dispositivo o en una base de datos en la nube. **Los datos en la nube se almacenan en la región de Seúl (República de Corea)** (región del proyecto de Supabase ap-northeast-2). Para el almacenamiento en la nube, el tratamiento se encomienda a **Supabase** (Supabase, Inc.), que presta la autenticación, la base de datos y las funciones de servidor (Edge Functions). Las solicitudes de autenticación pasan por una CDN (Cloudflare) situada delante de Supabase. El control de acceso a nivel de fila (RLS) garantiza que solo los miembros de un espacio familiar accedan a sus datos.
- Para el inicio de sesión social, Apple, Kakao, NAVER y Google facilitan la información del artículo 1, limitada a lo que haya aceptado en sus pantallas de consentimiento. Durante el inicio de sesión también se aplica la política de privacidad de cada proveedor.
- Las notificaciones push se entregan a través del Expo Push Service de **Expo** (650 Industries, Inc., Estados Unidos) hasta Apple (APNs) o Google (FCM) y, de ahí, a su dispositivo. El token push y el contenido de la notificación se transmiten a estos proveedores. Expo también se usa para entregar las actualizaciones de la App (EAS Update).
- Encargados del tratamiento y transferencias internacionales:

| Destinatario | País | Datos y finalidad | Momento y método | Conservación |
| --- | --- | --- | --- | --- |
| Supabase, Inc. | Almacenamiento: República de Corea (Seúl). Si el personal del encargado fuera de Corea accede a los datos, ese país | Cuenta, espacio familiar, zona horaria del espacio, horarios, registros, ajustes de notificaciones, token push (incluido el idioma), registro de envíos: operación de la autenticación, la base de datos y las funciones de servidor | Transferencia por red durante el uso de la App | Artículo 3 |
| Expo (650 Industries, Inc.) | Estados Unidos | Retransmisión de notificaciones push y entrega de actualizaciones (EAS Update): token push, contenido de la notificación, información del dispositivo | Al enviar notificaciones y al comprobar actualizaciones | Token eliminado al cerrar sesión o eliminar la cuenta; después, solo para la retransmisión |
| Google LLC | Estados Unidos y otros países | Mostrar anuncios de AdMob, pantalla de consentimiento (UMP), entrega de notificaciones en Android (FCM), correos de autenticación (Gmail): información del dispositivo, dirección IP, identificador publicitario, datos de la decisión de consentimiento, token push, correo electrónico y contenido del correo | Al solicitar anuncios, mostrar el consentimiento, entregar notificaciones o enviar correos | Según las políticas de Google |
| Apple Inc. | Estados Unidos | Entrega de notificaciones en iOS (APNs), revocación de Sign in with Apple, verificación de compras dentro de la aplicación: token push, código de un solo uso al eliminar la cuenta (no se guarda), datos de la transacción (los datos de pago solo los trata Apple) | Al entregar notificaciones, al eliminar la cuenta o en una compra | Según las políticas de Apple |
| Cloudflare, Inc. | Estados Unidos y centros de datos de todo el mundo | CDN y seguridad delante de Supabase: dirección IP e información de las solicitudes de autenticación | Al hacer solicitudes de autenticación | Según las políticas del proveedor, durante el plazo mínimo necesario |
| Kakao Corp. y NAVER Corp. | República de Corea (no es una transferencia internacional) | Autenticación por inicio de sesión social y suministro de datos de cuenta (proveedores de la información) | Al iniciar sesión | Artículo 3 |

- **Garantías de las transferencias internacionales:** las transferencias indicadas se realizan en virtud de nuestro contrato con cada encargado y de las garantías que le sean aplicables, como las cláusulas contractuales tipo (CCT) del artículo 46 del RGPD o una decisión de adecuación del artículo 45, así como las medidas exigidas por el artículo 28-8 de la Ley coreana de protección de datos personales. Puede solicitar una copia de las garantías correspondientes a través del artículo 9.
- Los correos de autenticación se envían a través de los servidores de correo de Google LLC (Gmail), incluidos los de Estados Unidos. La dirección de correo y el contenido se transmiten en el momento del envío. Los datos y finalidades transferidos son los del artículo 1, y la conservación se rige por el artículo 3.
- Si no desea que su información se transfiera internacionalmente, puede dejar de usar la App y solicitar la supresión según el artículo 6. Algunas funciones, como el inicio de sesión social y la visualización de anuncios, no pueden prestarse sin esas transferencias.
- El Desarrollador no vende su información ni la facilita a terceros, salvo lo descrito anteriormente o cuando la ley lo exija.

## Artículo 3 (Conservación y supresión)

- El código de un solo uso de Apple para la revocación se usa de inmediato al enviarlo a Apple al eliminar la cuenta y no se guarda en nuestro servidor.
- La información del bebé (nombre, fecha de nacimiento o fecha prevista) puede eliminarse en cualquier momento desde los ajustes de la App y se elimina de inmediato cuando se elimina el espacio familiar (cuando sale el último miembro).
- **Fecha prevista de parto:** se conserva mientras el consentimiento esté vigente, durante el tiempo que exista el espacio familiar. Se elimina de inmediato al retirar el consentimiento o al eliminarse el espacio.
- La zona horaria del espacio se conserva junto con su espacio familiar y se elimina cuando se elimina el espacio. El idioma del dispositivo guardado con el token push se elimina de inmediato al cerrar sesión o eliminar la cuenta.
- Cuando un miembro elimina su cuenta, se eliminan los registros que creó. Si el miembro figuraba como participante de un cuidado realizado juntos en un registro creado por otro miembro, solo se elimina su identificador de esa lista; el registro se conserva. Si no queda ningún miembro en un espacio, se eliminan el espacio y sus registros.
- Los tokens push se eliminan de inmediato al cerrar sesión o eliminar la cuenta. Los registros de envíos de notificaciones se eliminan 7 días después de su creación. Los ajustes de notificaciones se eliminan al eliminar la cuenta.
- Los datos eliminados pueden permanecer en las copias de seguridad de la base de datos con fines de recuperación, y las copias se eliminan cuando termina su ciclo de conservación.
- La información del consentimiento publicitario (como la cadena de consentimiento UMP) se guarda en su dispositivo, y el Desarrollador no puede eliminarla. Según los estándares de Google UMP, puede permanecer en el dispositivo tras cerrar sesión o eliminar la cuenta. Puede volver a elegir su consentimiento en las opciones de privacidad de anuncios que se muestren en su dispositivo, o eliminar esta información borrando los datos de la App o desinstalándola.
- Si se realiza una compra de licencia permanente de pago, sus datos de transacción (ID de transacción, ID de transacción original, ID de producto, fecha de compra) pueden conservarse durante **5 años** conforme a la Ley coreana de protección del consumidor en el comercio electrónico (registros de pago y suministro de bienes y servicios). Se guardan separados, se usan solo para esa finalidad y se eliminan sin demora al terminar el plazo.
- El resto de la información se conserva hasta que elimine su cuenta y se elimina de inmediato conforme al artículo 6.
- La información que deba conservarse por imperativo legal se guarda por separado solo durante el plazo exigido.

## Artículo 4 (Servicio de terceros: anuncios de Google AdMob y pantalla de consentimiento publicitario)

La App utiliza **Google AdMob**, de Google LLC, para mostrar **banners publicitarios** en la **parte inferior de todas las pestañas principales**. Si se compra una licencia permanente de pago, los anuncios pueden eliminarse. Al solicitar y mostrar anuncios, Google puede **recoger y usar automáticamente** la información siguiente. El Desarrollador no la recoge ni la consulta directamente.

- Datos: identificador publicitario del dispositivo (ID de publicidad de Android (AAID) o, en iOS cuando esté disponible, el identificador publicitario), dirección IP, información del dispositivo como modelo, versión del sistema operativo e idioma, registros de impresiones y clics, datos de diagnóstico
- Finalidades: entrega de anuncios, incluidos los personalizados, y medición de resultados, prevención de clics no válidos y fraude, mejora del servicio
- Responsable: Google LLC. Conservación: según la política de privacidad de Google
- Política de privacidad de Google: https://policies.google.com/privacy
- Uso de los datos publicitarios por Google: https://policies.google.com/technologies/partner-sites

La App solicita anuncios **con personalización permitida**. Google puede tratar el identificador publicitario (ID de publicidad de Android), la información del dispositivo (modelo, sistema operativo, idioma y ubicación aproximada según la dirección IP) y los registros de impresiones y clics **para mostrar anuncios personalizados**. Cuando se aplique la pantalla de consentimiento, se seguirá la decisión de consentimiento de Google UMP. La App no solicita el permiso App Tracking Transparency (ATT) de iOS, por lo que no accede al IDFA en iOS; en ese caso, la personalización de los anuncios en iOS puede estar limitada. La información del bebé, los horarios de cuidado, los registros de cuidado y la información de las personas que cuidan junto con usted **no se envían a los SDK de publicidad**. Puede limitar o restablecer el identificador publicitario en los ajustes del dispositivo (iOS: Ajustes > Privacidad y seguridad > Seguimiento; Android: Ajustes > Google > Anuncios). Durante el uso de AdMob, la información puede transferirse a países donde se encuentran los centros de datos de Google, incluido Estados Unidos.

**Gestión del consentimiento publicitario (EEE, Reino Unido y regiones similares)**

- Las personas usuarias del Espacio Económico Europeo (EEE), del Reino Unido y regiones similares ven, antes de que se soliciten anuncios, una **pantalla de consentimiento publicitario** proporcionada por Google UMP. El texto lo facilita Google a partir de los mensajes que el Desarrollador configura en la consola de AdMob.
- Para mostrar la pantalla de consentimiento y determinar el estado del consentimiento, Google trata información del dispositivo y la dirección IP. Su elección se guarda en su dispositivo (véanse los artículos 1 y 3). Cuando se requiere consentimiento, no se solicitan anuncios antes de que este se otorgue.
- La App solicita anuncios con personalización permitida; si se muestran anuncios personalizados depende de su consentimiento (cuando se aplique la pantalla de consentimiento) y de los ajustes del dispositivo. Las personas usuarias de regiones en las que no se aplica la pantalla de consentimiento no la verán.
- Base jurídica: para las personas usuarias del EEE y del Reino Unido, el tratamiento de la información del consentimiento publicitario se basa en la obligación legal de gestionar el consentimiento publicitario conforme al RGPD y en el interés legítimo del Desarrollador en prestar el servicio y gestionar los ingresos publicitarios. Puede cambiar su elección de consentimiento en cualquier momento en las **opciones de privacidad de anuncios** de la pestaña Ajustes (solo se muestran en esas regiones).
- Transferencia internacional: la información de la decisión de consentimiento puede ser transferida por Google LLC a países donde se encuentran los centros de datos de Google, incluido Estados Unidos.

## Artículo 5 (Información relativa a menores)

- La App está diseñada para personas cuidadoras **mayores de 18 años** (o de la mayoría de edad en su país de residencia). No está dirigida a menores de 18 años ni puede ser usada por ellos.
- Los horarios de cuidados y los registros de cuidados pueden incluir detalles sobre un menor, como alimentación, medicación o siestas. La App solo pide el nombre (apodo) del menor y su fecha de nacimiento (o fecha prevista) como datos opcionales (artículo 1), y no pide otros datos personales de menores, como fotos. Recomendamos no introducir en los títulos o notas datos que identifiquen a un menor ni información sanitaria sensible.
- Conforme a la Ley coreana de protección de datos personales, que tiene normas propias para menores de 14 años, la información del bebé se considera introducida directamente por el representante legal (madre, padre o similar). La App no recoge información directamente de menores. Cuando una persona usuaria introduce información sobre un menor, se considera introducida por el representante legal. Esa información solo se comparte con los miembros del espacio familiar, según los artículos 1 a 3, y está protegida por esta política. El Desarrollador no la usa con fines publicitarios ni de marketing.
- La fecha prevista de parto solo se trata con el consentimiento explícito descrito en el artículo 1.
- Si el Desarrollador tiene conocimiento de que se ha recogido información de un menor sin el consentimiento de su representante legal, la eliminará sin demora. El representante legal puede solicitar acceso, rectificación o supresión por el método del artículo 6. La información del bebé también puede eliminarse directamente en los ajustes de la App.

## Artículo 6 (Sus derechos y cómo eliminar su cuenta y sus datos)

También puede consultar las instrucciones para eliminar la cuenta y los datos en la página de solicitud de eliminación de cuenta: https://yksoon.github.io/gatjidolbom/delete-account.html

- Un miembro incluido en un registro de cuidado realizado juntos puede eliminar solo su nombre de ese registro con «hoy me salto este». La persona autora del registro puede editar la lista de miembros que realizaron el cuidado juntos.
- Puede consultar, editar y eliminar horarios y registros en la App. La información del bebé (nombre, fecha de nacimiento o fecha prevista) puede editarse o eliminarse en cualquier momento desde los ajustes. Al eliminarla, también desaparece la visualización de «días desde que nos conocimos».
- **Acceso, rectificación, supresión y limitación:** puede solicitarlos conforme a los artículos 35, 36 y 37 de la Ley coreana de protección de datos personales. Puede hacerlo desde la App o por correo electrónico a la dirección del artículo 9.
- **Portabilidad de datos:** si escribe a **ksyong1990@gmail.com**, le entregaremos su información en **formato JSON en el plazo de un mes**. Podemos pedirle la información mínima necesaria para verificar su identidad.
- **Retirada del consentimiento:** el tratamiento basado en el consentimiento, incluida la fecha prevista de parto, puede retirarse en la pestaña Ajustes. Al retirarlo, la información se elimina de inmediato.
- **Eliminación de la cuenta:** vaya a Ajustes > Eliminar cuenta en la App y confirme dos veces. Su cuenta, sus propios registros de cuidados y cualquier espacio familiar en el que sea el único miembro restante (incluidos sus horarios y registros) se eliminan de inmediato. La información de transacciones que la ley obliga a conservar (artículo 3) se guarda por separado y se elimina cuando termina el plazo. Si compró una licencia permanente, esta pertenece a su cuenta de Apple; eliminar su cuenta no la reembolsa automáticamente, y los reembolsos deben solicitarse a Apple. Las personas que iniciaron sesión con Apple completan una confirmación adicional de Apple durante la eliminación; el código de un solo uso recibido se envía a Apple para revocar la vinculación de Sign in with Apple y no se guarda. Los espacios familiares con otros miembros (por ejemplo, su pareja) se mantienen, y solo se elimina su información de pertenencia.
- Si no puede usar la App, puede solicitar la eliminación por correo electrónico a ksyong1990@gmail.com. Podemos pedirle la información mínima necesaria para verificar su identidad, como la dirección de correo usada para registrarse. Las solicitudes se tramitan sin demora tras la verificación.
- La información del espacio familiar la comparten sus miembros. Si todos los miembros salen y el espacio se elimina, se elimina toda la información de ese espacio.
- Puede desactivar las notificaciones en cualquier momento en la pestaña Ajustes de la App o en los ajustes de su dispositivo. Al desactivarlas o cerrar sesión, se elimina su token push.
- **Opciones de privacidad de anuncios:** las personas usuarias del EEE, del Reino Unido y regiones similares pueden volver a abrir su elección de consentimiento publicitario y cambiarla en las **opciones de privacidad de anuncios** de la pestaña Ajustes. La persona propietaria del espacio puede cambiar la zona horaria del espacio en los ajustes del espacio.
- Si se realizó una compra de licencia permanente, puede restaurar las compras realizadas con la misma cuenta de Apple mediante «Restaurar compras» en los Ajustes. Los reembolsos se rigen por las políticas y procedimientos de Apple (por ejemplo, reportaproblem.apple.com). Si se confirma un reembolso, las ventajas de pago pueden retirarse.
- Los anuncios se solicitan con personalización permitida. Si no desea anuncios personalizados, puede rechazarlos como se describe a continuación. Las políticas de Google sobre anuncios están disponibles en https://policies.google.com/technologies/ads
- **Cómo rechazar los anuncios personalizados:**
  - Android: Ajustes > Google > Anuncios > desactivar la personalización de anuncios o eliminar el ID de publicidad (los nombres de los menús pueden variar según el dispositivo y la versión del sistema)
  - iOS: Ajustes > Privacidad y seguridad > Seguimiento > desactivar "Permitir que las apps soliciten seguimiento", y desactivar los anuncios personalizados en el ajuste de publicidad de Apple (los nombres de los menús pueden variar según la versión del sistema)
  - Configuración de anuncios de Google: https://adssettings.google.com
  - EEE, Reino Unido y regiones similares: cambie su elección de consentimiento publicitario en "Opciones de privacidad de anuncios" de la pestaña Ajustes
  - Si rechaza los anuncios personalizados, las funciones básicas de la App siguen disponibles.

## Artículo 7 (Permisos de la aplicación)

- Notificaciones (opcional): sirven para enviar recordatorios de horarios y registros. Puede usar la App sin permitir notificaciones, salvo por lo que respecta a las propias notificaciones.
- Internet: se usa para la sincronización en la nube y la visualización de anuncios.

## Artículo 8 (Medidas de seguridad)

- Los datos en tránsito se cifran (HTTPS). El acceso se controla por espacio familiar (RLS).
- El Desarrollador solo accede a los datos en la medida necesaria para operar el servicio.

## Artículo 9 (Responsable de privacidad y contacto)

- Responsable de privacidad: YKSoon
- Correo electrónico: ksyong1990@gmail.com

Para denunciar incidencias de privacidad o pedir asesoramiento: Centro de Denuncias de Infracciones de Datos Personales de Corea (KISA, marcando 118 sin prefijo) / https://privacy.kisa.or.kr; Comité de Mediación de Conflictos de Datos Personales (1833-6972) / https://www.kopico.go.kr; División de Investigación Cibernética de la Fiscalía Superior (1301); Oficina de Investigación Cibernética de la Policía Nacional (182).

## Artículo 10 (Modificaciones de esta política)

Si se añade, elimina o modifica contenido, se lo comunicaremos mediante una actualización de la App o a través de este documento con al menos 7 días de antelación a su entrada en vigor. Los cambios importantes para sus derechos se anunciarán con al menos 30 días de antelación.

- Fecha de entrada en vigor: 16 de diciembre de 2026
- Historial de revisiones (resumen):
  - 2026-12-07: información de inicio de sesión por proveedor y registro del método de inicio de sesión (user_profiles)
  - 2026-12-07: datos de notificaciones push, datos publicitarios de AdMob, encargados y transferencias a Expo, Google y Apple
  - 2026-12-08: corrección de la ubicación de los anuncios (parte inferior de todas las pestañas principales); revocación de Sign in with Apple al eliminar la cuenta; datos de compra de licencias permanentes (si se ofrecen)
  - 2026-12-09: tratamiento de correos de autenticación por Google LLC (Gmail SMTP); datos y tratamiento de la información del bebé
  - 2026-12-12: miembros que realizaron el cuidado juntos (opcional), opción de omitirlo
  - 2026-12-13: enlace a la página web de eliminación de cuenta y datos
  - 2026-12-16: gestión del consentimiento publicitario con Google UMP (base jurídica en el EEE y el Reino Unido, derechos, transferencias); idioma del dispositivo guardado con los tokens push; zona horaria del espacio
  - 2026-12-16: fecha prevista de parto definida como dato sensible de salud con consentimiento separado, registro del consentimiento, retirada y tratamiento de los valores existentes; tabla de encargados y transferencias internacionales actualizada (almacenamiento en Seúl, garantías); edad mínima unificada en 18 años; portabilidad (JSON) y derechos añadidos; información adicional para el EEE, el Reino Unido y Suiza (artículo 11)
  - 2026-12-16: ajuste de personalización de anuncios (anuncios personalizados permitidos según el consentimiento de Google UMP; sin ATT; información del bebé no enviada a los SDK de publicidad) y métodos para rechazarlos

## Artículo 11 (Información adicional para personas usuarias del EEE, Reino Unido y Suiza)

**Situación actual:** GatjiCare no se distribuye actualmente en el Espacio Económico Europeo (EEE), el Reino Unido ni Suiza. La información siguiente se prepara con antelación para el caso de que se reanude la distribución en esas regiones, y este artículo se aplicará desde ese momento.

**11.1 Responsable y representante.** El responsable del tratamiento de GatjiCare es el desarrollador individual YKSoon, en la República de Corea. Los datos de contacto figuran en el artículo 9. El representante en la UE y en el Reino Unido se designará y se indicará en este artículo cuando se reanude la distribución en esas regiones.

**11.2 Base jurídica por finalidad.**

| Finalidad | Datos | Base jurídica (RGPD) |
| --- | --- | --- |
| Registro, inicio de sesión, gestión de espacios familiares, compartir horarios y registros | Datos de cuenta, espacio, horarios y registros de cuidados | Ejecución de un contrato (art. 6, apartado 1, letra b) |
| Envío de correos de autenticación | Correo electrónico, contenido del correo | Ejecución de un contrato (art. 6, apartado 1, letra b) |
| Envío de notificaciones y prevención de duplicados; seguridad y prevención de abusos; estabilidad del servicio | Token push, registro de notificaciones, información de acceso | Interés legítimo (art. 6, apartado 1, letra f) |
| Tratamiento de la fecha prevista de parto | Fecha prevista, registro del consentimiento | Consentimiento explícito (art. 6, apartado 1, letra a, y art. 9, apartado 2, letra a) |
| Mostrar anuncios (incluidos los personalizados) y almacenamiento/acceso en el dispositivo | Identificador publicitario, información del dispositivo, datos de interacción con anuncios | Consentimiento (art. 5, apartado 3, de la Directiva ePrivacy; consentimiento IAB TCF) (art. 6, apartado 1, letra a) |
| Registro del estado del consentimiento publicitario | Estado del consentimiento (cadena TCF) | Obligación legal (art. 6, apartado 1, letra c) e interés legítimo (art. 6, apartado 1, letra f) |
| Conservación de registros de compra (si se ofrece una licencia de pago) | ID de transacción, ID de producto, fecha de compra | Obligación legal (art. 6, apartado 1, letra c) |

**11.3 Proveedor de publicidad.** Google LLC trata la información al prestar publicidad como responsable independiente. El almacenamiento y el acceso en su dispositivo y la visualización de anuncios (incluidos los personalizados) se rigen por la opción que elija en la pantalla de consentimiento. No se solicitan anuncios antes de que haya consentimiento.

**11.4 Sus derechos.** Puede solicitar acceso, rectificación, supresión, limitación del tratamiento, oponerse al tratamiento, portabilidad (JSON, artículo 6) y retirar el consentimiento (cuando el tratamiento se base en él). La retirada no afecta a la licitud del tratamiento anterior. Puede hacer las solicitudes por correo (artículo 9) o desde los ajustes de la App.

**11.5 Reclamaciones.** Puede presentar una reclamación ante la autoridad de control de su país de residencia habitual, de su lugar de trabajo o del lugar de la presunta infracción. Las personas usuarias del Reino Unido pueden acudir a la Information Commissioner's Office (ICO); las de Suiza, al FDPIC.

**11.6 Decisiones automatizadas y elaboración de perfiles.** No realizamos decisiones automatizadas ni elaboración de perfiles con efectos jurídicos o efectos significativos similares. Las cifras de contribución (reparto) son datos de referencia que resumen los registros y los pesos acordados que usted introduce, y no se usan para decisiones con efectos jurídicos o efectos significativos similares.

**11.7 Transferencias internacionales y garantías.** Los países y las bases de las transferencias figuran en la tabla del artículo 2. La República de Corea es un país objeto de la decisión de adecuación de la Comisión Europea (Decisión de Ejecución (UE) 2022/254). Las transferencias a países sin decisión de adecuación se realizan con las garantías descritas en el artículo 2. Puede solicitar una copia a través del artículo 9.
