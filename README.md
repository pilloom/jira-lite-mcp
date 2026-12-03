# jira-lite-mcp

Servidor MCP para Jira Cloud, pensado para trabajar con Claude Code.

No pretende cubrir toda la API de Jira: expone pocas herramientas de alto valor, con
respuestas legibles para un modelo en lugar de las respuestas crudas de la API.

**Es genérico.** No conoce proyectos, épicas ni campos personalizados concretos: los resuelve
contra la instancia a la que se conecta. Los nombres de campo se indican como se ven
(`"Criterios de aceptación"`) y el servidor los traduce a su identificador real.

Lo que cambia en cada versión está en [`CHANGELOG.md`](CHANGELOG.md), con lo que conviene
revisar en las guías de cada equipo.

---

## Requisitos

- Node 20 o superior
- Una cuenta de Jira Cloud con [token de API](https://id.atlassian.com/manage-profile/security/api-tokens)

---

## Instalación

```bash
npm install
cp .env.example .env   # y rellenar
npm run build
```

`.env`:

```
JIRA_URL=https://tu-organizacion.atlassian.net
JIRA_EMAIL=tu-correo@example.com
JIRA_TOKEN=tu-token
```

### Registrar en Claude Code

```bash
claude mcp add jira-lite --scope user -- node /ruta/absoluta/a/jira-lite-mcp/dist/server.js
```

`--scope user` lo deja disponible en todos los proyectos, con las credenciales en el `.env` de
este repositorio.

Comprobar que responde:

```bash
claude mcp get jira-lite
```

> Tras cambiar el código hay que ejecutar `npm run build` **y reiniciar la sesión**: el
> cliente arranca el servidor al abrirla y mantiene ese proceso mientras dura, así que hasta
> entonces sigue sirviendo el código anterior. `/clear` no basta.
>
> La herramienta `ping` indica qué código está en ejecución:
>
> ```json
> { "status": "ok", "version": "1.2.0", "built": "2026-07-20T02:16:44.020Z" }
> ```
>
> Si `built` es anterior a la última compilación, la sesión está sirviendo código antiguo.
> Es la forma de distinguir una capacidad que no existe de una que no está desplegada.

### Registrar en un proyecto concreto (`.mcp.json`)

Para dejarlo declarado en un repositorio y compartirlo con el equipo, se usa el scope
`project`, que escribe un `.mcp.json` en su raíz:

```bash
claude mcp add --scope project jira-lite -- node /ruta/absoluta/a/jira-lite-mcp/dist/server.js
```

El fichero resultante se commitea. Como cada persona clonará este servidor en una ubicación
distinta, la ruta absoluta conviene sustituirla por una variable con valor por defecto:

```json
{
  "mcpServers": {
    "jira-lite": {
      "command": "node",
      "args": ["${JIRA_MCP_PATH:-/ruta/por/defecto}/jira-lite-mcp/dist/server.js"]
    }
  }
}
```

Cada miembro define `JIRA_MCP_PATH` en su shell y mantiene su propio `.env` en este
repositorio. No hace falta declarar las credenciales en `.mcp.json`.

Si se prefiere pasarlas desde el cliente, se añaden como variables del servidor:

```json
"env": {
  "JIRA_URL": "${JIRA_URL}",
  "JIRA_EMAIL": "${JIRA_EMAIL}",
  "JIRA_TOKEN": "${JIRA_TOKEN}"
}
```

> ⚠️ Nunca escribir el token literal: `.mcp.json` se versiona.
>
> Un cliente que no encuentre la variable **entrega el marcador sin sustituir** en lugar de
> omitirlo. El servidor detecta ese caso y recurre al `.env`, en vez de intentar autenticarse
> con la cadena `${JIRA_TOKEN}` y devolver un error de credenciales sin relación aparente.

La primera vez que alguien abra el proyecto, Claude Code pedirá aprobar los servidores
declarados. `claude mcp reset-project-choices` restablece esa decisión.

Un servidor con el mismo nombre en varios ámbitos se resuelve por precedencia —local, luego
proyecto, luego usuario— y se usa la definición completa del que gane, sin combinar campos.

---

## Herramientas

### Lectura

| Herramienta | Para qué |
|---|---|
| `jira_my_work` | Issues asignados y pendientes. *«¿Qué tengo pendiente en Jira?»* |
| `jira_list_projects` | Proyectos visibles, con su clave. *«¿Qué proyectos hay?»* |
| `jira_project_summary` | Estado de un proyecto: abiertos, reparto por estado, tipo y prioridad, sin asignar y estancados |
| `jira_explain_issue` | Un issue con todo su contexto: padre, subtareas, enlaces, comentarios y transiciones posibles |
| `jira_get_issue` | Datos básicos de un issue |
| `jira_search` | Búsqueda por JQL |
| `jira_issue_fields` | Tipos de issue de un proyecto y campos que admite cada uno al crearlo |
| `jira_get_worklog` | Tiempo registrado en un issue: estimación, total y desglose |

`jira_explain_issue`, `jira_get_issue` y `jira_search` aceptan `fields`: los campos
personalizados a incluir, por su nombre visible o su identificador.

### Escritura

| Herramienta | Para qué |
|---|---|
| `jira_claim_issue` | **Tomar una tarea**: comprueba que está libre, se la asigna y relee para confirmarlo |
| `jira_create_issue` | Crear un issue, validando los campos antes de enviarlos |
| `jira_update_issue` | Modificar campos de un issue, también su padre y su tipo |
| `jira_transition_issue` | Cambiar de estado, opcionalmente con comentario |
| `jira_link_issues` | Enlazar dos issues |
| `jira_add_comment` | Comentar |
| `jira_update_comment` | Reescribir un comentario |
| `jira_add_worklog` | Registrar tiempo |
| `jira_create_sprint` | Crear un sprint en el tablero scrum del proyecto |
| `jira_move_to_sprint` | Mover issues a un sprint |
| `jira_move_to_backlog` | Devolver issues al backlog |
| `jira_delete` | Eliminar un comentario, un registro de tiempo o un enlace |
| `jira_move_issues` | Mover issues, con sus hijos, a otro proyecto de la misma instancia: primero un plan, después la ejecución |
| `jira_copy_issues` | Copiar issues, con sus hijos, a otro proyecto de la misma instancia sin tocar los originales: primero un plan, después la ejecución |

### Personas: de dónde sacar el `accountId`

Toda persona que devuelve una lectura viene como objeto, con su nombre para leerla y su
`accountId` para escribir:

```json
{ "assignee": { "displayName": "Ana Pérez", "accountId": "712020:f8381d70-…" } }
```

Un campo vacío —un issue sin asignar— es `null`, no un objeto con valores nulos.

| Herramienta | Campos con persona |
|---|---|
| `jira_my_work` | `user`: la cuenta del token |
| `jira_get_issue`, `jira_search` | `assignee` |
| `jira_explain_issue` | `assignee`, `reporter`, `comments[].author` |
| `jira_get_worklog` | `worklogs[].author` |
| `jira_list_projects` | `projects[].lead` |
| `jira_claim_issue` | `assignee`: quién la tiene, releído después de escribir |

Al escribir, la persona se pasa **en el parámetro de siempre, con el `accountId` como valor**:

| Para | Parámetro | Herramientas |
|---|---|---|
| Asignar | `assignee` | `jira_create_issue`, `jira_update_issue` |
| Añadir observadores | `watchers` | `jira_create_issue`, `jira_update_issue` |
| Mencionar | `@[accountId]` dentro del texto | comentarios, descripciones, campos `textarea` |

```json
{ "project": "LAN", "issueType": "Tarea", "summary": "…", "assignee": "712020:f8381d70-…" }
```

- **No existe `assigneeAccountId`** ni ningún `…AccountId`: son nombres de otros servidores de
  Jira. Se rechazan diciendo cuál es el bueno.
- **Por `accountId` mejor que por nombre.** `assignee` admite también correo o nombre visible,
  pero un nombre puede coincidir con varias personas: si coincide con varias se rechaza, y si
  coincide con una sola por casualidad, asigna a esa sin avisar.
- **Para asignarse a uno mismo** al crear, el `accountId` de `user` en `jira_my_work`. Para tomar
  una tarea que ya existe, `jira_claim_issue`.
- **No copiar un `accountId` escrito en una guía o un documento**: sacarlo de una lectura. Un
  literal acaba sustituyendo a la regla, y si era de otra persona asigna a quien no toca.
- El correo no se devuelve: Jira lo oculta según la privacidad de cada cuenta, y no hace falta
  para escribir.

---

## Notas de uso

**Tomar una tarea se hace con `jira_claim_issue`, no asignándose a pelo.** La herramienta lee
el issue, se detiene si ya tiene dueño, si está cerrada o si está sin asignar pero ya empezada,
y solo entonces escribe la asignación y **vuelve a leerla** para confirmar que quedó a tu
nombre. Jira no ofrece escritura condicional sobre la persona asignada: si dos personas se
asignan a la vez, la segunda escritura gana y Jira **no avisa a la primera**, de modo que las
dos se van convencidas de tenerla y el trabajo se hace dos veces. Releyendo, quien perdió lee
el nombre de la otra y se retira.

⚠️ **No es una toma atómica.** Entre la escritura y la relectura queda una ventana en la que
las dos pueden leerse a sí mismas; lo que se consigue es reducirla a dos peticiones en vez de
las horas que lleva desfasada una lista generada por la mañana. Cerrarla del todo exigiría algo
que Jira no da, así que no se promete.

El estado se cambia con `to`, y **solo si se ganó la asignación**: transicionar antes dejaría
«En curso» una tarea que acaba de ser de otra persona. Si la transición falla, la toma no se
niega —la asignación ya está escrita y es ella la que reserva la tarea—: la respuesta lleva
`transitionError` con el motivo y los estados posibles.

**Los campos se indican por su nombre.** `jira_create_issue` y `jira_update_issue` aceptan
`customFields` con el nombre visible del campo, y el servidor resuelve el identificador y el
formato correctos contra la instancia:

```json
{ "customFields": { "Criterios de aceptación": "- [ ] Primero\n- [ ] Segundo" } }
```

**Un parámetro que no existe da error, y el error dice cómo se llama aquí.** Los nombres de
otros servidores de Jira —`assigneeAccountId`, `timetracking`, `additional_fields`,
`projectKey`— se descartaban en silencio y el issue nacía sin lo que se le había puesto. Ahora
la llamada se rechaza antes de tocar Jira, nombrando el equivalente: la persona asignada es
`assignee`, la estimación `originalEstimate` —una cadena suelta, no un objeto— y los campos
personalizados `customFields`.

**El alta devuelve el asignado y la estimación tal como quedaron.** Ninguno de los dos vuelve
en la respuesta de creación de Jira, y los dos pueden quedar distintos de lo pedido sin que
nada falle: la estimación en días se interpreta según la jornada del sitio y una asignación que
el proyecto no admite se descarta. Se releen del issue creado para poder contrastarlos.

**Al editar la estimación, el tiempo restante se dice.** Jira no recalcula el restante cuando
cambia `originalEstimate`. `jira_update_issue` acepta `remainingEstimate` para fijarlo, relee
los dos valores y avisa con `warning` si se cambió la estimación y el restante quedó distinto.

**Un nombre repetido se rechaza en vez de devolver vacío.** Una instancia puede tener varios
campos con el mismo nombre visible, uno por proyecto. Al leer un issue se piden todos los
candidatos y se usa el que aplica a ese proyecto, que es lo normal; si aplica más de uno, el
error enumera sus identificadores para elegir. Antes se resolvía al primero, que en otro
proyecto no tiene valor: el issue se leía como si el campo estuviera vacío.

**El catálogo de campos se refresca solo.** Se cachea al primer uso, pero un identificador
desconocido lo hace pedirse de nuevo antes de darlo por inexistente. Así un campo creado en
Jira con la sesión ya abierta se puede leer sin reiniciarla.

**Los campos de texto rico son markdown, en las dos direcciones.** Descripciones, comentarios
y campos `textarea` se leen como markdown en lugar de aplanados a texto corrido, y lo que se
escribe se traduce al formato de la API. Cubre listas de tareas —las casillas marcables del
editor—, listas con viñetas y numeradas anidadas, encabezados, citas, bloques de código,
reglas, tablas con la sintaxis de GitHub y, en línea, negrita, cursiva, tachado, código y enlaces.

**Las menciones se escriben `@[correo, nombre o accountId]`.** Se resuelven a la persona antes de
enviar y llegan como mención de verdad: Jira la enlaza y le avisa. Una que no designa a nadie, o
a varias personas, rechaza la escritura entera en lugar de publicarla como texto plano. Funciona
en comentarios, descripciones, campos `textarea` y comentarios de worklog.

```json
{ "body": "Listo para revisar, @[ana@empresa.com]" }
```

```json
{ "customFields": { "Criterios de aceptación": "- [ ] Sin marcar\n- [x] Hecho" } }
```

Al leer, ese mismo campo vuelve con su estructura y con el estado de cada casilla, así que una
lista de criterios se distingue de un párrafo suelto. Una línea suelta sigue siendo un párrafo:
los saltos con los que se escribió el texto se conservan tal como se ven en Jira.

**Se valida antes de escribir.** Al crear un issue se comprueban los campos contra el esquema
real del proyecto y del tipo. Un payload incorrecto falla en local, sin llegar a la API: Jira
reserva la clave del issue al procesar la petición, y una petición inválida la consume igual.

**Los estados se indican por su nombre.** `jira_transition_issue` acepta el estado de destino
(`"Finalizada"`), el nombre de la transición (`"Listo"`) o su identificador, y resuelve cuál
aplica contra el workflow del issue.

**En JQL los tipos de issue van en inglés.** Un sitio traducido muestra `Historia` o `Error`,
pero `jira_search` necesita `Story` o `Bug`: escribir el nombre traducido devuelve cero
resultados sin dar error. `jira_project_summary` no se ve afectado, porque agrupa por tipo
sobre los issues ya recuperados.

**Campos obligatorios por convención.** Un equipo puede dar por obligatorio un campo que
Jira no marca como tal —y cuya ausencia, por tanto, no señala—. `JIRA_REQUIRED_FIELDS` lo
convierte en un error al crear:

```
JIRA_REQUIRED_FIELDS_LAN=Team     # solo en el proyecto LAN
JIRA_REQUIRED_FIELDS=Team         # en todos
```

No se rellena nada automáticamente: la creación se rechaza para que el valor lo decida
siempre quien la pide. Con `dryRun` la comprobación se hace igualmente, sin gastar una clave.

En una subtarea el requisito se comprueba **contra su issue padre**, porque hereda de él parte
del contexto. Algunos campos —el equipo asignado, por ejemplo— Jira ni siquiera admite
enviarlos en una subtarea: los rechaza indicando que se heredan. Exigirlos en el payload
haría imposible crear subtareas en un proyecto con esta política.

**No se pueden eliminar issues.** `jira_delete` cubre comentarios, registros de tiempo y
enlaces, pero no issues: borrar uno destruye trabajo registrado junto con sus subtareas y deja
un hueco permanente en la numeración del proyecto. Para retirar un issue de la circulación,
moverlo a un estado final con `jira_transition_issue`.

**Los sprints cuelgan del tablero, no del proyecto.** Y solo los tableros scrum los admiten:
en un proyecto kanban no hay dónde crearlos. `jira_create_sprint` acepta la clave del proyecto
y localiza su tablero scrum; si hay más de uno, el error los enumera con su `boardId` en vez de
elegir por su cuenta.

**Crear un sprint no lo arranca.** Queda en estado `future`. Iniciarlo cierra el anterior y fija
el compromiso del equipo, así que esa decisión se deja en Jira.

```json
{ "project": "LAN", "name": "Sprint 12", "startDate": "2026-09-01", "endDate": "2026-09-15" }
```

Una fecha sin hora se ancla a medianoche UTC: Jira solo muestra el día, y anclarla a la hora
local la desplazaría al día anterior para quien esté al oeste del meridiano.

**Un issue pertenece a un solo sprint.** `jira_move_to_sprint` lo saca del anterior, así que
sirve igual para poblar un sprint nuevo que para reubicar trabajo. La API mueve como mucho 50
issues por petición y aplica cada una entera o ninguna: con más de 50 la respuesta indica
cuáles se movieron y qué lote falló, en lugar de dar por hecho que se movió todo.

**Para sacar issues de un sprint, `jira_move_to_backlog`.** Es una herramienta aparte, y no un
`sprint: "backlog"`, porque eso chocaría con un sprint que de verdad se llamase así. Responde
igual que `jira_move_to_sprint`, por lotes. Los sprints cerrados no se tocan: son historial.

**El padre y el tipo se cambian con `jira_update_issue`.** `parent` acepta un padre que esté
justo un nivel por encima: una épica para un issue estándar, un issue estándar de su mismo
proyecto para una subtarea. `issueType` cambia entre tipos del mismo nivel (Tarea, Historia,
Error). Lo demás —colgar una tarea de otra tarea, convertir una subtarea en tarea, un tipo con
otro flujo de trabajo— solo lo hace el asistente «Mover» de la web, y la herramienta lo rechaza
diciéndolo, antes de escribir. Como Jira puede aceptar la edición sin aplicar el tipo, la
respuesta relee el tipo y el padre, y si no quedaron como se pidió lo dice en `warning`.

```json
{ "issueKey": "LAN-3048", "parent": "LAN-225", "issueType": "Tarea" }
```

Quitar el padre a un issue no está soportado.

**Un comentario se corrige con `jira_update_comment`**, que reescribe el texto entero. Jira solo
deja editar los propios, salvo permiso para editar todos.

**Los campos personalizados hay que pedirlos.** `jira_get_issue`, `jira_explain_issue` y
`jira_search` devuelven un juego fijo de campos; cualquier otro solo viene si se nombra en
`fields`, porque una instancia con decenas de campos por proyecto haría ilegible cada lectura.

```json
{ "issueKey": "LAN-2766", "fields": ["Criterios de aceptación"] }
```

Esto importa más de lo que parece: **la ausencia del campo en la respuesta no significa que el
issue no lo tenga**, y los dos casos se leen igual. Un ticket cuyos criterios de aceptación
viven en su campo se lee, sin `fields`, como un ticket sin criterios. Para modificar un campo
hay que reescribirlo entero, así que leerlo antes —con `fields`— es lo que evita borrar lo que
hubiera puesto a mano.

Cada campo se devuelve bajo **la clave que se pidió**: por identificador, el identificador;
por nombre, tal como se escribió. No bajo el nombre canónico del campo, que en un sitio
traducido depende del idioma. Un issue referenciado —`parent`— se devuelve como `{key, summary}`,
no con el documento entero anidado.

El nombre no identifica: una instancia puede tener varios campos llamados igual, uno por
proyecto. Cuando el nombre es ambiguo se puede pasar el identificador (`["customfield_10064"]`),
que sí es único. En `jira_get_issue` y `jira_explain_issue` un nombre que no se resuelve es un
error; en `jira_search` se informa en `warning` y el resto de resultados se devuelve igual,
porque un issue de otro proyecto no debe tumbar la página entera.

**Filtrar por Team puede dejar fuera las subtareas.** Las subtareas heredan el Team de su
padre, y leídas por su clave lo traen, pero en algunos sitios de Jira ese valor heredado no se
puede buscar: ningún predicado sobre el Team las devuelve, ni `= …` ni `IS EMPTY` ni
`IS NOT EMPTY`. Jira no da error, así que la búsqueda devuelve las historias sin sus subtareas,
o cero filas, como si no las hubiera. Pasa en unos sitios y en otros no, con la misma
configuración visible del campo. Cuando `jira_search` filtra por un campo Team y no trae ninguna
subtarea, lo avisa en `warning`. Las subtareas se piden por su padre, sin el Team:

```
parent in (REN-55, REN-75) AND statusCategory != Done
```

El aviso no distingue una consulta que excluye las subtareas a propósito (`issuetype = Story`),
salvo con `standardIssueTypes()` o si ya pide `parent`.

**Las búsquedas no devuelven el total de coincidencias.** El endpoint de Jira pagina y no
informa del total, así que `jira_search` devuelve cuántos issues trae (`count`) y si quedan más
(`hasMore`).

**Mover issues a otro proyecto se hace en dos pasos con `jira_move_issues`.** Primero
`mode: "plan"`, que no cambia nada: reúne los issues con sus hijos —una épica trae sus historias
y tareas, y estas sus subtareas—, dice el tipo y el estado que tendrá cada uno en el destino,
los campos con contenido que el destino no admite y si faltan permisos. Si no hay bloqueos
devuelve un `planId`, y solo con él `mode: "execute"` mueve algo.

```json
{ "issueKeys": ["SIATY-1973"], "targetProject": "GS", "typeMapping": { "Historia": "Story" } }
```

Un tipo o un estado sin equivalente en el destino es un **bloqueo**, no se adivina: se
resuelve con `typeMapping` o `statusMapping`. La API de Jira sabe resolverlo por su cuenta
—mandando el issue al estado inicial, o la subtarea al primer tipo que encuentre— y
precisamente por eso se le prohíbe. También bloquean un campo obligatorio del destino que está
vacío y una subtarea cuyo padre no se mueve.

Los campos se comparan **por identificador**: si el destino tiene un «Criterios de aceptación»
con otro `customfield_`, es otro campo y el contenido no pasa, y el plan lo dice. Con
`preserveLostFields` (por defecto) ese contenido se añade al final de la descripción antes de
mover, bajo un título por campo; un reintento no lo repite.

⚠️ **Jira no deshace un movimiento.** No mueve una épica y sus hijos en la misma petición, así
que `execute` va por fases —la épica, después los hijos—, espera a que termine cada una y se
detiene al primer fallo para no dejar hijos separados de su padre. La respuesta dice qué quedó
en el destino (clave vieja → nueva, verificando proyecto, tipo, estado y padre) y qué no.
Repetir el plan con las mismas claves continúa desde ahí: lo ya movido aparece en
`alreadyInTarget`.

El `planId` vive en el proceso del servidor: caduca a los 30 minutos y no sobrevive a reiniciar
la sesión. También deja de valer si cambia la entrada o lo que hay en Jira —un estado, un hijo
nuevo—: `execute` repite todas las comprobaciones y se niega si el plan ya no es el aprobado.
No avisa por correo salvo con `notify: true`; escribir la descripción sin avisar exige
administrar el proyecto de origen, y sin ese permiso el plan lo da como bloqueo.

**Copiar issues a otro proyecto se hace igual, con `jira_copy_issues`.** Los originales no se
tocan: cada copia es un alta nueva, y la jerarquía se rehace entre las copias —la épica, después
sus historias colgando de la copia de la épica, después las subtareas—. El plan dice el tipo y el
estado de cada copia, los campos que el destino no admite, los obligatorios que quedarían vacíos,
lo que se copiaría además de los campos y los permisos que faltan.

```json
{ "issueKeys": ["SIATY-1973"], "targetProject": "GS", "targetStatus": "Tareas por hacer", "copy": ["labels", "comments"] }
```

- **Estado.** Con `targetStatus` todas las copias quedan en ese; si no, en el del original, con
  `statusMapping` para los que no existen en el destino. Una copia nace en el estado inicial y
  se lleva al pedido con transiciones. Si se puede leer el flujo del destino (hace falta
  administrar el proyecto) el plan ya dice el camino, o que no lo hay; si no, al ejecutar se busca
  una transición directa y, si no existe, la copia se queda en el estado inicial y la respuesta lo
  dice.
- **Qué se copia.** Los campos que el destino admite, por identificador; el texto rico, tal cual
  y con todas las casillas sin marcar. Además, lo que diga `copy`: `labels` (por defecto),
  `assignee`, `comments`, `attachments` y `worklogs`. Los comentarios y los registros de tiempo
  empiezan con su autor y su fecha originales, porque Jira los atribuye a quien copia. Los
  registros de tiempo van fuera por defecto para no contar dos veces las horas.
- **Enlaces.** Cada copia queda enlazada a su original con «Cloners», o «Relates» si la instancia
  no lo tiene. Los enlaces entre issues del lote se rehacen entre las copias, y los que van a
  issues de fuera, hacia esos mismos issues.
- **Si algo falla**, se para y dice qué se creó y qué no. Repetir el plan con las mismas claves
  reconoce las copias ya hechas por su enlace con el original y por su resumen, y continúa sin
  duplicarlas: las crea solo para los originales que no tienen copia, y completa lo que les falte
  a las demás. Por eso el enlace se crea aunque `linkToOriginal` sea `false`; en ese caso se
  quita al terminar bien.
- **Avisos.** La API de Jira no deja silenciar los avisos de alta, de comentario ni de
  transición: llegan según el esquema de notificaciones del destino. `notify` solo decide los
  avisos de los registros de tiempo.

Un original con nivel de seguridad que el destino no admite bloquea el plan: su copia la vería más
gente. Un hijo cuyo padre no se copia queda sin padre, y una subtarea en ese caso es un bloqueo.

---

## Desarrollo

```bash
npm run dev     # servidor en modo watch
npm run build   # compilar a dist/
```

Inspeccionar el servidor sin pasar por Claude Code:

```bash
npx @modelcontextprotocol/inspector --cli node dist/server.js --method tools/list
npx @modelcontextprotocol/inspector --cli node dist/server.js \
  --method tools/call --tool-name jira_my_work --tool-arg limit=5
```

La arquitectura y las decisiones de diseño están en [`docs/plan/PLAN.md`](docs/plan/PLAN.md).
