# Changelog

Cambios que afectan a quien usa el servidor. Las versiones anteriores a la 1.2.0
se reconstruyen del historial: hasta entonces no había este fichero.

Tras actualizar hay que ejecutar `npm run build` —que vacía `dist/` antes de
compilar— **y reiniciar la sesión de Claude Code**: el cliente arranca el servidor
al abrirla y mantiene ese proceso mientras dura. `ping` dice si el proceso que atiende la sesión ha cargado el código que
hay compilado, o si quedó por detrás.

---

## 2.1.0 — 2026-12-03

### `jira_search` avisa cuando el filtro por Team puede dejar fuera las subtareas

En algunos sitios de Jira el Team que una subtarea hereda de su padre no se
puede buscar: leída por su clave lo trae, pero ningún predicado sobre el Team
la devuelve. Medido en un proyecto con 36 subtareas: 0 con `Team IS EMPTY` y
0 con `Team IS NOT EMPTY`. En otro sitio, con la misma configuración visible,
sí se encuentran. Jira no da error, así que la búsqueda devolvía las historias
sin sus subtareas, o cero filas, como si no las hubiera.

Ahora, si la consulta filtra por un campo Team (por nombre, `cf[…]` o
`customfield_…`) y la página no trae ninguna subtarea, `warning` lo dice y
explica cómo pedirlas: por su padre, sin el Team
(`parent in (CLAVE-1, CLAVE-2)`). No avisa si la consulta ya usa `parent` o
`standardIssueTypes()`, ni si ya trae alguna subtarea. Sí avisa, de más, en
una consulta que excluye las subtareas por nombre de tipo (`issuetype = Story`).

### `subTaskIssueTypes()` ya no da un aviso falso

`issuetype in subTaskIssueTypes()` avisaba de un tipo de issue llamado
«subTaskIssueTypes» que no existe. Las funciones de JQL ya no se comprueban
como nombres.

**Qué revisar en las guías de los equipos:** donde se censen subtareas con un
filtro por Team, pedirlas además por su padre y unir los dos resultados.

---

## 2.0.0 — 2026-12-01

### Las personas vienen con su `accountId` ⚠️ incompatible

Las lecturas devolvían a las personas solo por su nombre visible, así que no había forma de
asignar por `accountId` sin resolverlo antes por el nombre, que es justo lo que las guías de los
equipos prohíben. Ahora cada persona es un objeto:

```json
{ "assignee": { "displayName": "Ana Pérez", "accountId": "712020:f8381d70-…" } }
```

Cambian de tipo —de texto a objeto, o `null` si están vacíos— estos campos:

| Herramienta | Campos |
|---|---|
| `jira_my_work` | `user` |
| `jira_get_issue`, `jira_search` | `assignee` |
| `jira_explain_issue` | `assignee`, `reporter`, `comments[].author` |
| `jira_get_worklog` | `worklogs[].author` |
| `jira_list_projects` | `projects[].lead` |

**Es un cambio incompatible**: quien leía `assignee` como texto ahora recibe un objeto, con el
nombre en `assignee.displayName`. Los nombres de los campos no cambian. Es la misma forma que ya
devolvían `jira_claim_issue` y el alta de `jira_create_issue`, así que el servidor queda con una
sola forma para las personas.

No se añaden campos sueltos como `assigneeAccountId`: ese es el nombre del parámetro de otro
servidor de Jira, y verlo en una respuesta invitaría a pasarlo al crear o editar, donde se
rechaza. Para escribir, el parámetro sigue siendo `assignee`, con el `accountId` como valor. El
correo no se devuelve.

**Qué revisar en las guías de los equipos:**

- El paso «resolver el `accountId` con `jira_my_work`» ya se puede ejecutar: está en
  `user.accountId`.
- Cualquier `accountId` escrito a mano en una guía, junto a la regla de asignar por `accountId`:
  sustituirlo por «sacarlo de `jira_my_work` o de la lectura del issue». Un literal así ya
  resultó ser de otra persona.
- Lo que compare o copie `assignee`, `reporter` o `author` como texto: ahora es
  `.displayName`.

La tabla completa de dónde sale cada `accountId` y en qué parámetro se usa está en el README,
en «Personas: de dónde sacar el `accountId`».

---

## 1.15.0 — 2026-11-24

### `jira_copy_issues`: copiar issues a otro proyecto

Para duplicar épicas, historias, tareas y subtareas en otro proyecto sin tocar
los originales. Hacerlo a mano con `jira_get_issue` y `jira_create_issue`
perdía la jerarquía, los enlaces y la relación con el original. Va en dos pasos,
como `jira_move_issues`:

- `mode: "plan"` no cambia nada. Dice qué se copiaría, el tipo y el estado de
  cada copia, los campos que el destino no admite, los obligatorios que
  quedarían vacíos y los permisos que faltan, y da un `planId` si no hay
  bloqueos.
- `mode: "execute"`, con la misma entrada y ese `planId`, crea las copias
  nivel a nivel, cada una colgando de la copia de su padre, y devuelve la tabla
  original → copia con la verificación de cada una.

Conviene saber:

- El texto rico se copia tal cual. Las casillas de los criterios de aceptación
  llegan como casillas, todas sin marcar.
- Cada copia queda enlazada con su original («Cloners», o «Relates»). Repetir
  el plan tras un fallo reconoce las copias ya hechas y no las duplica.
- `copy` elige qué más se copia: `labels` (por defecto), `assignee`,
  `comments`, `attachments` y `worklogs`. Los comentarios y los registros de
  tiempo llevan delante su autor y su fecha originales.
- La API de Jira no deja silenciar los avisos de alta, de comentario ni de
  transición. `notify` solo decide los de los registros de tiempo.

**Sin probar todavía ejecutando de verdad.** El plan se ha probado contra una
instancia real; `execute` no. Antes de un lote, copiar una épica pequeña con
una historia y una subtarea, y revisar la verificación.

---

## 1.14.0 — 2026-11-24

### `jira_move_issues`: mover issues a otro proyecto

Hasta ahora, llevar una épica con sus historias y subtareas a otro proyecto
había que hacerlo desde la web, con «Cambiar en lote». La herramienta nueva lo
hace en dos pasos:

- `mode: "plan"` no cambia nada. Reúne los issues con sus hijos, dice el tipo
  y el estado de cada uno en el destino, los campos con contenido que el destino
  no admite y los permisos que faltan, y devuelve un `planId` si no hay
  bloqueos.
- `mode: "execute"`, con la misma entrada y ese `planId`, repite las
  comprobaciones, copia a la descripción lo que se perdería
  (`preserveLostFields`), mueve y verifica cada issue.

Conviene saber:

- **Jira no deshace un movimiento**, y no mueve una épica y sus hijos en la
  misma petición. `execute` va por fases y se detiene al primer fallo; la
  respuesta dice qué se movió (clave vieja → nueva) y qué no. Repetir el plan
  continúa desde ahí.
- Un tipo o un estado sin equivalente es un bloqueo: se resuelve con
  `typeMapping` o `statusMapping`, nunca se adivina.
- Los campos se comparan por identificador. Un campo del destino que se llama
  igual pero es otro no recibe el contenido, y el plan lo avisa.
- Hace falta el permiso global «Cambio en lote», además de mover en el origen y
  crear en el destino. Escribir la descripción sin avisar a los observadores
  exige administrar el proyecto de origen; si no, `notify: true` o
  `preserveLostFields: false`.
- Solo entre proyectos de la misma instancia.

**Sin probar todavía moviendo de verdad.** El plan se ha probado contra una
instancia real; `execute` no. Antes de un lote, mover una sola tarea de prueba,
y después una épica pequeña con una historia y una subtarea.

---

## 1.13.2 — 2026-11-22

### `jira_link_issues` decía haber creado un enlace que Jira había ignorado

Pedir un enlace que ya existe —mismo tipo y mismo sentido, por ejemplo
LAN-3184 «relates to» LAN-3179 por segunda vez— devolvía la misma respuesta
que un alta real, pero Jira no creaba nada: contesta igual en los dos casos.
La respuesta tampoco traía el identificador del enlace.

Ahora la respuesta lleva `created` y `linkId`. Si ya había un enlace igual, no
se pide otro: `created` es `false`, `linkId` es el del existente y `note` lo
explica. El sentido contrario es otro enlace para Jira y se sigue creando; para
quitarlo si sobra, `jira_explain_issue` lo marca en `duplicateLinkIds`.

---

## 1.13.1 — 2026-11-22

### `jira_explain_issue` escondía un enlace repetido

Dos issues enlazados dos veces con una relación simétrica —LAN-2059 y LAN-2590,
con «Relates» en cada sentido— se mostraban en una sola entrada, como hasta
ahora, pero **el identificador del segundo enlace se perdía**: el duplicado no
se veía y no había forma de saber qué enlace borrar para quitarlo. Solo
`jira_get_issue` con `fields: ["issuelinks"]` enseñaba los dos.

La entrada sigue siendo una, y ahora lleva `duplicateLinkIds` con los otros
enlaces que se leen igual. Para quitar el duplicado se borra uno de esos con
`jira_delete`; el par sigue enlazado por `linkId`.

### `jira_update_comment` no dejaba ver que la edición había entrado

`updated` era solo la fecha, igual que `created` cuando se edita el mismo día.
Ahora lleva fecha y hora.

La descripción de `jira_update_issue` daba a entender que la respuesta trae
siempre el tipo y el padre: trae solo el que se ha cambiado.

---

## 1.13.0 — 2026-11-22

### Tres cambios que obligaban a ir a la web de Jira

Pedido por la consola de LAN tras revisar un backlog de unos 160 tickets.

- **`jira_move_to_backlog`** devuelve issues al backlog, sacándolos del sprint
  activo o futuro en que estén. Hasta ahora solo se podía mover de un sprint a
  otro. Responde por lotes, como `jira_move_to_sprint`: `moved` y, si alguno
  falla, `failed`.
- **`jira_update_issue` admite `parent`**: la épica de un issue estándar o el
  principal de una subtarea. Comprueba antes de escribir que el padre existe y
  está justo un nivel por encima, y si no, dice qué esperaba. Colgar una tarea
  de otra tarea, por ejemplo, se rechaza explicando que haría falta convertirla
  en subtarea con «Mover».
- **`jira_update_issue` admite `issueType`**, entre tipos del mismo nivel
  (Tarea, Historia, Error). Un cambio de nivel se rechaza antes de escribir; si
  Jira rechaza el cambio por el flujo de trabajo o los campos, el error remite a
  «Mover». La respuesta relee el tipo y el padre, y si Jira aceptó sin aplicarlo,
  lo dice en `warning`.

```json
{
  "key": "LAN-3048",
  "updated": ["parent", "issuetype"],
  "issueType": "Tarea",
  "parent": { "key": "LAN-225", "summary": "…" }
}
```

### Corregir un comentario obligaba a borrarlo o a escribir otro

**`jira_update_comment`** reescribe un comentario, en markdown y con menciones,
como `jira_add_comment`. Jira solo deja editar los propios salvo permiso.

---

## 1.12.0 — 2026-11-21

### Cambiar la estimación dejaba el tiempo restante viejo, sin aviso

Jira no recalcula el restante cuando cambia la estimación original de un issue
que ya la tenía. `jira_update_issue` solo admitía `originalEstimate`, así que el
restante **no se podía corregir**, y tampoco se veía: ni `jira_get_issue` ni
`jira_get_worklog` lo devolvían. Pasó en IB-79.

- **`jira_update_issue` admite `remainingEstimate`**, en el mismo formato que la
  estimación (`30m`, `1h 30m`). Se pueden indicar las dos a la vez; la que no se
  indica queda como estaba.
- **La respuesta relee la estimación** cuando se toca alguna de las dos y la
  devuelve en `timetracking`. Si se cambió `originalEstimate` sin indicar
  `remainingEstimate` y el restante no coincide, lleva un `warning`. No se
  corrige solo: con horas registradas, que no coincidan puede ser lo correcto.
- **`jira_get_issue` y `jira_get_worklog` devuelven `remainingEstimate`.**

```json
{
  "key": "IB-79",
  "updated": ["timetracking"],
  "timetracking": { "originalEstimate": "8h", "remainingEstimate": "3h" },
  "warning": "Jira no recalcula el tiempo restante al cambiar la estimación: sigue en 3h. Si debe cambiar, indica remainingEstimate."
}
```

`timeestimate` se traducía en el error de parámetros como `originalEstimate`,
pero en Jira es el restante: ahora remite a `remainingEstimate`.

---

## 1.11.0 — 2026-11-15

### No había forma de mencionar a nadie

El conversor de markdown solo producía texto: un `@Pedro` en un comentario
llegaba a Jira como texto plano, que **parece una mención y no avisa a nadie**.

**Ahora `@[correo, nombre o accountId]` es una mención.** Se resuelve a la
persona antes de enviar y Jira la enlaza y le avisa. Funciona en todo lo que se
escribe en markdown: comentarios, descripciones, campos `textarea` y
comentarios de worklog. En `jira_create_issue` se resuelve también con
`dryRun`, de modo que una mención rota falla al comprobar y no al crear.

Una referencia que no designa a nadie, o que designa a varias personas,
rechaza la escritura entera: publicar el texto sin la mención sería repetir en
silencio el fallo que esto corrige. `@[texto](url)` sigue siendo un enlace, y lo
que va entre acentos graves no se toca.

### Un nombre de una palabra se tomaba por accountId

Bastaba con no llevar arroba ni espacios para enviarse tal cual como
identificador: asignar a «Pedro» fallaba con un error de Jira que no decía por
qué. Ahora solo se da por accountId lo que tiene su forma; lo demás se busca, y
si la búsqueda no encuentra nada se comprueba como identificador antes de
rendirse.

### Un nombre completo y exacto se rechazaba por ambiguo

La búsqueda de usuarios de Jira es difusa: un nombre completo trae también a
quien comparte un apellido, y eso bastaba para rechazarlo. Ahora, si una sola
coincidencia es exacta —nombre visible o correo—, se elige esa. Afecta también
a la persona asignada y a los observadores.

---

## 1.10.0 — 2026-10-26

### `jira_search` no dejaba recorrer un censo más largo que una página

`hasMore: true` decía que quedaban resultados y no daba forma de pedirlos: el
`nextPageToken` del endpoint no se exponía. Con `limit` alto se llegaba más
lejos, pero un conjunto indefinido no se podía recorrer, y **no había manera de
saber cuántos faltaban**.

El apaño que queda a mano cuando no hay cursor es pedir el mismo conjunto en dos
órdenes opuestos y unir las mitades. No funciona: no hay forma de saber si las
dos mitades se tocan, y un solape —que parece prueba de cobertura— es compatible
con que falte un ticket en medio.

**Ahora la respuesta trae `cursor`**, que se pasa en la llamada siguiente con el
mismo `jql` para continuar donde se quedó, hasta que no venga ninguno.

**Y trae `total`**, las coincidencias de la consulta entera, no de la página.
Jira lo resuelve contra el índice en una sola llamada —`total: -1` es lo que da
el endpoint de búsqueda, pero el de recuento sí responde— y lo declara
«aproximado»; medido en LAN, coincide con el recuento paginado en los dos
conjuntos probados, 319 y 2.941, así que se expone tal cual.

El recuento solo se pide cuando la respuesta no lo contiene ya: si la primera
página trae todo el conjunto, `total` es `count` y no se gasta una llamada en
decir lo que ya se sabe. Lo que no ocurre es que `hasMore` llegue sin el total
al lado.

⚠️ **Conviene que el `jql` lleve un `ORDER BY` al recorrer.** Sin él el orden lo
elige Jira, y el recorrido depende de que no cambie entre páginas.

Comprobado recorriendo el censo entero de LAN: **319 filas en 4 páginas, 319
claves distintas, cero solapamiento**, y `total: 319` en las cuatro.

### Un dato que delata el filtro mal escrito

`total` junto al aviso de la 1.9.0 convierte el fallo de los nombres traducidos
en algo que salta a la vista: `status != Finalizada` sobre un proyecto responde
`total: 2941` —el proyecto entero— además del aviso. Un censo que debía traer
treinta tickets y declara casi tres mil ya no se puede confundir con uno bueno.

---

## 1.9.0 — 2026-10-26

### Un valor de JQL que Jira no resuelve se ignoraba en silencio

`status != Finalizada` devolvía los issues **finalizados**, con `"status":
"Finalizada"` en su propia fila. No era que se ignorase el filtro: el JQL se
pasa tal cual y **la API de Jira devuelve exactamente lo mismo**. La causa es que
«Finalizada» es el nombre *traducido* del estado del sistema `Done`, y JQL solo
acepta el nombre sin traducir.

🔴 **Jira no da error con un valor que no reconoce, lo trata como que no coincide
con nada.** Así que la consulta se ejecuta: con `=` devuelve cero resultados y
con `!=` los devuelve **todos**. Comprobado en LAN, con un solo estado llamado
así:

| JQL | Resultado |
| --- | --- |
| `status != Finalizada` | las dos filas, incluida la finalizada |
| `status = Finalizada` | cero filas |
| `status != Pepito` (inventado) | las dos filas |
| `status != Done` | la correcta |
| `status != 10017` (id) | la correcta |

**Y el bucle lo cerraba esta herramienta**: la búsqueda devuelve `"status":
"Finalizada"`, y ese valor no vale en el JQL de la llamada siguiente. Quien
consulta escribe el nombre que la respuesta anterior le acaba de dar.

Ahora la respuesta lo declara en `warning`, con el nombre que sí acepta JQL:

> `"Finalizada"` es el nombre visible del estado en este sitio, pero JQL solo
> acepta el nombre sin traducir: hay que escribir `Done` —entre comillas si
> lleva espacios— o su id `10017`. […] con `=` la consulta devuelve cero
> resultados y con `!=` los devuelve todos, así que el resultado de arriba no
> responde a lo que se preguntó.

Cubre `status` y el tipo de issue, que son los campos cuyos nombres traduce
Jira, y se emite **haya resultados o no**: con `!=` el fallo produce filas de
más, no de menos, y ahí una respuesta llena engaña igual que una vacía. Si el
valor no corresponde a ningún nombre visible, se dice que no resuelve y se deja
ahí.

Sustituye al aviso que había para el tipo de issue, que solo saltaba cuando la
búsqueda venía vacía —nunca con `!=`— y no decía el nombre bueno, solo que
había que usar el inglés.

El id se omite cuando varios campos comparten el nombre visible: hay un «Tarea»
por proyecto, con su propio id, y sugerir uno al azar cambia un fallo silencioso
por otro.

⚠️ **Quién decide si un valor resuelve es Jira, no este servidor.** Se pregunta
al autocompletado de JQL, que es el mismo motor que interpreta la consulta, en
lugar de deducirlo de un catálogo: deducirlo arriesga el falso positivo, que es
el peor resultado para un aviso. Cuesta una llamada por valor nombrado, y solo
cuando el JQL menciona esos campos. Si la comprobación falla, la búsqueda
responde sin aviso en lugar de fallar por un error ajeno a ella.

---

## 1.8.0 — 2026-10-26

### `jira_search` mandaba la descripción de cada issue sin que nadie la pidiera

`fields` se aceptaba pero no recortaba nada: la descripción iba **siempre**, y
`fields` solo decidía qué se duplicaba dentro de `customFields`. En un proyecto
con descripciones largas eso son 60-90 KB por página de 20 issues, suficiente
para que el cliente desvíe el resultado a fichero y la búsqueda deje de servir
para lo único que se le pide a una búsqueda: **censar**.

Medido en LAN: 25 issues pesaban **82 KB**. Los mismos 30 pesan ahora **6,5 KB**.

🔴 **La descripción ya no viene por defecto.** La respuesta base es `key`,
`summary`, `status` y `assignee`; quien necesite la descripción la pide con
`fields: ["description"]`. Para leer un issue está `jira_get_issue`, que es
donde esa lectura no se multiplica por veinte.

Pedir un campo que la búsqueda ya devuelve con nombre propio tampoco lo duplica:
`fields: ["summary"]` devolvía el título dos veces, una arriba y otra dentro de
`customFields`. Los nombres se resuelven contra el catálogo de la instancia, así
que el nombre visible traducido —`Descripción`— llega al mismo sitio que el
identificador.

### `limit` se dijo mejor, porque no se encontraba

No es un cambio de comportamiento: el tope de 20 era el **valor por defecto** de
`limit`, no un tope. Se reportó como «el tope son 20, y `startAt`/`maxResults` se
rechazan» —se rechazan porque el parámetro se llama `limit`—, de modo que la
descripción lo dice ahora explícitamente, junto con que esta herramienta no
pagina y que subir `limit` es la forma de abarcar un conjunto mayor.

---

## 1.7.1 — 2026-10-11

### `jira_claim_issue` devolvía el usuario entero, con su correo

La respuesta llevaba el objeto de usuario **como lo manda Jira** —`self`,
`avatarUrls`, `timeZone`, `accountType` y el `emailAddress` de la persona— en
lugar de los dos campos que declara: `accountId` y `displayName`.

🔴 **El tipo no lo impedía porque un tipo de menos no recorta nada.** La
respuesta de Jira se había declarado como si `assignee` trajera solo esos dos
campos, así que devolverlo tal cual compilaba sin una queja: lo que describía
mal era la API, no lo que salía. El recorte ahora es explícito.

Salió al llamar a la herramienta ya desplegada, no al medirla antes: la prueba
de la 1.7.0 imprimía solo `displayName`, y ese campo estaba bien en los dos
casos.

---

## 1.7.0 — 2026-10-10

Una herramienta para tomar una tarea sin que dos personas se la lleven a la vez.

### `jira_claim_issue`: comprueba, asigna y relee

Dos desarrolladores tomaban la misma tarea porque cada uno decidía mirando una
lista generada horas antes. La lista no puede ser la autoridad del momento de
empezar; la asignación en Jira sí, pero **escribirla no basta**:

> Jira no ofrece escritura condicional sobre `assignee`. Si dos personas se
> asignan a la vez, la segunda escritura gana y Jira **no avisa a la primera**:
> las dos se van convencidas de tenerla.

Por eso la herramienta **vuelve a leer el issue después de escribir** y compara
por `accountId`. Quien perdió lee el nombre de la otra persona y se retira:

```json
{
  "key": "LAN-2796",
  "claimed": false,
  "reason": "lost-race",
  "message": "La asignación de LAN-2796 se escribió, pero al releerla la tiene Ariel Rodriguez: se os cruzó la toma y la perdiste. No empieces.",
  "assignee": { "accountId": "712020:…", "displayName": "Ariel Rodriguez" }
}
```

Esa relectura es la razón de que sea una herramienta y no tres llamadas
seguidas: una garantía se cumple en el servidor, no se le vuelve a pedir a quien
llama en cada ocasión.

Antes de escribir se detiene, sin tocar nada, en tres casos: la tiene otra
persona (`taken`), está cerrada (`done`) o está **sin asignar pero ya empezada**
(`started-unassigned`), que es la huella de alguien trabajando sin haberse
asignado. Si ya era de quien llama, lo dice y no reasigna nada: repetir la
llamada no tiene consecuencias.

🔴 **Se decide por `statusCategory.key`, no por el nombre del estado.** El nombre
lo pone cada workflow y va en el idioma del sitio: comparar contra «En curso»
daría por no empezado cualquier estado renombrado o nuevo —en LAN, «En curso» y
«EN REVISION» son los dos `indeterminate`— y dar por libre lo que ya tiene a
alguien dentro es justo el fallo que esto evita.

### Lo que no promete

⚠️ **No es una toma atómica.** Entre la escritura y la relectura queda una
ventana en la que las dos personas pueden leerse a sí mismas. Lo que se consigue
es reducirla a dos peticiones en vez de las horas que lleva desfasada una lista
generada por la mañana. Cerrarla del todo exigiría algo que Jira no da.

### El estado, solo si se ganó

`to` transiciona después de la asignación y **solo si la relectura confirmó que
se ganó**: transicionar antes dejaría «En curso» una tarea que acaba de ser de
otra persona, y el estado es lo que el resto del equipo lee como «esta ya la
están haciendo».

Son dos operaciones, así que la transición puede caer sola. Si cae, la toma
**no** se niega —la asignación ya está escrita y es ella la que reserva la
tarea—: vuelve `transitionError` con el motivo y la lista de estados posibles.
Negarla llevaría a reintentar sobre algo que ya es de quien llama.

### Medido el 2026-10-10, contra LAN

`taken`, `done`, «ya era tuya», la toma de una libre con su relectura, repetirla,
una transición válida y una inválida: comprobados ejecutando la herramienta
contra el proyecto real.

⚠️ **`started-unassigned` y `lost-race` no están medidos.** El primero porque ese
día no existía en LAN ningún issue sin asignar y empezado —`assignee IS EMPTY AND
statusCategory = "In Progress"` devolvía cero—, y el segundo porque exige que dos
personas escriban a la vez. Las dos ramas se afirman por construcción, no por
observación.

---

## 1.6.0 — 2026-10-10

Un parámetro mal nombrado dice cómo se llama de verdad, y el alta contrasta con
Jira lo que pidió quien la hizo.

### El error nombra el parámetro bueno

`z.strictObject` ya rechazaba en la 1.5.0 un parámetro que no existe, pero el
mensaje solo listaba las claves no reconocidas. Los nombres que llegaban venían
de otro servidor MCP —`assigneeAccountId`, `timetracking`, `additional_fields`,
`projectKey`—, así que ahora el error los traduce:

```
Parámetros que no existen en esta herramienta: "assigneeAccountId" (es "assignee"),
"timetracking" (es "originalEstimate"). Los admitidos son: project, issueType, …
```

En `jira_create_issue` y en `jira_update_issue`. Se sigue rechazando la llamada:
el payload que funciona es siempre el mismo.

### El alta devuelve el asignado que quedó, no el que se pidió

`timetracking` ya se releía. Ahora se relee también el asignado, en la misma
petición, cuando la llamada lo incluía:

```json
{
  "key": "LAN-2800",
  "applied": ["project", "issuetype", "summary", "assignee", "timetracking"],
  "assignee": { "accountId": "712020:f838…", "displayName": "…" },
  "timetracking": { "originalEstimate": "1h 30m", "originalEstimateSeconds": 5400 }
}
```

Ninguno de los dos vuelve en la respuesta de creación de Jira, y los dos pueden
quedar distintos de lo pedido sin que nada falle. Leerlos es lo que convierte
ese silencio en un dato comprobable.

---

## 1.5.0 — 2026-10-09

Dos correcciones sobre los campos que se piden por `fields`, salidas de usarlo
en una instancia en español el día que se publicó.

### La clave de la respuesta es el nombre que se pidió

Era el nombre canónico del campo en la instancia, que en un sitio en español
está traducido. Así que pedir `["priority", "labels", "updated", "parent"]`
devolvía `Prioridad`, `Etiquetas`, `Actualizada` y `Principal`, y quien leyera
`customFields.priority` encontraba `undefined` —indistinguible de un campo
vacío, que es el fallo que el resto de esta versión existe para no cometer—.

```json
{ "fields": ["priority"] }   →   { "customFields": { "priority": … } }
```

Pedir por identificador devuelve el identificador como clave, y pedir por
nombre lo devuelve tal como se escribió, acentos y mayúsculas incluidos. La
clave ya no depende del idioma del sitio.

### Un issue referenciado se devuelve como lo que lo identifica

`fields: ["parent"]` devolvía la épica entera anidada: estado, prioridad, tipo,
cada uno con su `self` y su `iconUrl`. Venía del criterio de no descartar lo que
no se sabe formatear, pero un issue sí se sabe: es lo que los campos nativos del
contrato ya devuelven.

```json
{ "customFields": { "parent": { "key": "LAN-2739", "summary": "…" } } }
```

Aplica igual a cualquier campo que contenga issues, y a las listas de ellos.

---

## 1.4.0 — 2026-10-09

Las tres lecturas piden los campos personalizados con el mismo parámetro, y la
búsqueda deja de descartar en silencio el que se le pasaba.

### `jira_search` acepta `fields`

Admitía el parámetro sin declararlo, así que el validador lo descartaba y la
búsqueda respondía sin error y sin el campo pedido. Ahora lo devuelve, en un
`customFields` por issue, por nombre visible o por identificador:

```json
{ "jql": "project = LAN AND status != Done", "fields": ["Criterios de aceptación"] }
```

Un campo que no se puede resolver en un issue concreto **no interrumpe la
búsqueda**: se informa en `warning`, agrupado por campo y nombrando los issues
afectados, y el resto de resultados se devuelve igual. En una búsqueda que
cruza varios proyectos, un issue de un proyecto sin ese campo es lo normal, y
tumbar la página entera por él sería peor que informar.

### El parámetro se llama `fields` en las tres

`jira_explain_issue` lo llamaba `extraFields` y `jira_get_issue` `fields`, para
lo mismo. El nombre vigente es `fields`. `extraFields` se sigue aceptando y
funcionando, pero la respuesta trae un `warning` que avisa del cambio: hacerlo
fallar rompería llamadas que hoy funcionan, y aceptarlo en silencio dejaría la
incoherencia para siempre. Si llegan los dos, se usa `fields` y se dice.

### El servidor deja de escribir en el canal del protocolo

`dotenv` anunciaba en la salida estándar las variables que cargaba. En un
servidor MCP esa salida es el canal JSON-RPC, así que el cliente tiene que
descartar esa línea para seguir hablando; uno estricto se rompe. Descubierto al
probar los cambios de esta versión con un cliente propio, que se rompió ahí.

### Un parámetro que no existe da error en vez de descartarse

Las herramientas declaraban sus argumentos sin cerrar el objeto, así que el
validador **eliminaba en silencio** cualquier clave que no reconociera. Una
llamada con el nombre mal escrito, o con un parámetro que la herramienta no tiene,
respondía correctamente y sin lo pedido: el peor fallo posible, porque la
respuesta es válida y nadie sospecha de ella.

Las dieciocho herramientas rechazan ahora lo que no declaran, con un error que
nombra la clave:

```
MCP error -32602: Invalid arguments for tool jira_search: Unrecognized key: "fiedls"
```

El esquema que reciben los clientes lo dice también (`additionalProperties: false`),
de modo que la restricción es visible antes de llamar.

### `ping` dice qué código está corriendo, no qué código hay en disco

Leía la versión del `package.json` y la fecha del fichero compilado **en el momento
de preguntarlo**, las dos del disco. Así que respondía con la versión recién
compilada mientras el proceso seguía atendiendo con la anterior: decía que un
arreglo estaba puesto justo cuando no lo estaba, que es el único momento en que se
pregunta.

Su propia nota pedía comparar `built` con la última compilación para detectarlo,
pero `built` **era** la fecha de la última compilación, así que la comprobación no
podía fallar nunca.

Ahora la versión y la fecha son las del código que este proceso cargó, se informa
de la hora de arranque, y el disco se consulta solo para avisar de que ha quedado
por detrás:

```json
{
  "version": "1.3.0",
  "built": "2026-09-30T14:25:43.729Z",
  "started": "2026-10-09T09:12:00.000Z",
  "note": "Hay código compilado después del que cargó este proceso…",
  "stale": { "version": "1.4.0", "built": "2026-10-09T17:54:46.763Z" }
}
```

Se detecta también **recompilar sin subir la versión**, que antes era invisible por
partida doble: los dos números coincidían y la fecha venía del disco. El campo
`note` dice siempre el resultado de la comprobación —al día, por detrás, o no
comprobable—, porque un campo ausente se podía leer como cualquiera de los tres.

### Queda dicho que los campos personalizados hay que pedirlos

Las descripciones de las tres herramientas y el README dicen ahora lo que antes
había que deducir: sin `fields` los campos personalizados no vienen, y **su
ausencia en la respuesta no significa que el issue no los tenga**. Los dos casos
se leían igual, y de ahí sale el daño real: un ticket cuyos criterios de
aceptación viven en su campo se lee, sin `fields`, como un ticket sin criterios
—con el riesgo de escribir unos nuevos en la descripción, o de reescribir el
campo pisando las casillas que alguien hubiera marcado a mano—.

---

## 1.3.0 — 2026-09-30

### Las tablas en markdown se escriben como tablas

Una tabla con la sintaxis de GitHub —fila de cabecera, fila de guiones y filas de
cuerpo— se envía como tabla de Jira, con la primera fila como cabecera y el formato
en línea aplicado dentro de cada celda.

```markdown
| Campo | Valor |
| --- | --- |
| **Estado** | `OK` |
```

Antes cada fila se guardaba como un párrafo suelto, incluida la de guiones, que se
veía tal cual en pantalla. Y engañaba: la negrita y el código de las celdas sí se
aplicaban, así que un `dryRun` parecía correcto a primera vista.

La fila de guiones es obligatoria y debe tener tantas columnas como la cabecera; sin
ella, una línea con barras sigue siendo un párrafo. Un `\|` es una barra literal
dentro de una celda. La alineación de columnas (`:---:`) se acepta pero no se
traslada: Jira no la admite por columna.

---

## 1.2.0 — 2026-09-04

Tres correcciones sobre los campos de texto rico y la resolución de campos por
nombre, salidas del uso real en una instancia con varios proyectos.

### Los campos de texto rico son markdown, en las dos direcciones

Descripciones, comentarios y campos `textarea` se **leen** como markdown en lugar
de aplanados a texto corrido, y lo que se **escribe** se traduce al formato de la
API. Se cubren listas de tareas —las casillas marcables del editor—, listas con
viñetas y numeradas anidadas, encabezados, citas, bloques de código, reglas y, en
línea, negrita, cursiva, tachado, código y enlaces.

Antes, un campo convertido en lista de tareas desde la interfaz web volvía como una
cadena plana: se perdía que era una lista y el estado de cada casilla. Y no había
forma de crear una: todo lo enviado se guardaba como párrafos, así que un ticket
creado desde el servidor nunca tenía casillas marcables sin pasar por la interfaz.

```json
{ "customFields": { "Criterios de aceptación": "- [ ] Sin marcar\n- [x] Hecho" } }
```

Una línea suelta sigue siendo un párrafo: los saltos con los que se escribió el
texto se conservan tal como se ven en Jira. No se interpretan tablas escritas en
markdown —desde la 1.3.0 sí—; las que ya existen en Jira sí se leen como tabla.

### Un nombre de campo repetido ya no se lee como vacío

Una instancia puede tener varios campos con el mismo nombre visible, uno por
proyecto. Al leer un issue se piden todos los candidatos y se usa el que aplica a
ese proyecto, que es el caso normal. Si aplica más de uno, o ninguno, el error
enumera sus identificadores para poder elegir.

Antes se resolvía al primero del catálogo. En otro proyecto ese campo no tiene
valor, así que un ticket con criterios de aceptación se leía como si estuviera
vacío, sin ninguna señal de que la resolución del nombre había fallado.

### Un campo creado a mitad de sesión se resuelve sin reiniciar

El catálogo de campos se sigue cacheando al primer uso, pero un identificador
desconocido lo hace pedirse de nuevo antes de darlo por inexistente.

Antes se podía escribir un campo recién creado en Jira y no poder leerlo hasta
reiniciar la sesión, con un error que además afirmaba que no existía en la
instancia. Eso llevaba a pensar que la escritura había fallado y a repetirla.

### Qué revisar en las guías de equipo

- Donde se indique escribir criterios como `[ ] texto`, pasar a `- [ ] texto`: eso
  ahora produce casillas marcables de verdad, no un párrafo que las imita.
- Donde se describa la salida de `jira_get_issue` o `jira_explain_issue` como texto
  plano, decir markdown. Un asterisco o un guion de la salida es formato, no ruido.
- Donde se resuelva un campo por su nombre y el nombre esté repetido en la
  instancia, indicar el identificador (`customfield_10112`) en lugar del nombre.
- Retirar la indicación de reiniciar la sesión tras crear un campo en Jira.

---

## 1.1.0 — 2026-07-19

- `ping` informa de la versión y de la fecha de compilación del código en
  ejecución, para distinguir una capacidad que no existe de una que no está
  desplegada.
- Estimaciones, personas por correo o nombre, observadores y `dryRun` al crear.
- `JIRA_REQUIRED_FIELDS` para exigir los campos que un equipo da por obligatorios
  aunque Jira no los marque; en subtareas el requisito se comprueba contra el padre.
- Se avisa de los dos resultados que engañan sin dar error: la búsqueda vacía por
  tipo traducido y el campo obligatorio relleno solo con espacios.
- Las operaciones compuestas informan de lo que hicieron realmente, en vez de dar
  por hecho que todo salió bien.
- Ya bajo esta misma versión: `jira_list_projects` (2026-07-31) y las herramientas
  de sprint `jira_create_sprint` y `jira_move_to_sprint` (2026-08-15).

## 1.0.0 — 2026-07-18

Primera versión: lectura de issues, búsqueda por JQL, esquema de campos por tipo de
issue, creación, actualización, transiciones, enlaces, comentarios, registro de
tiempo, trabajo propio, resumen de proyecto y contexto completo de un issue.
