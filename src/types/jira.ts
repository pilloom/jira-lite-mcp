/**
 * Una persona tal como la devuelven las lecturas: el nombre para leerla y el
 * `accountId` para escribir. El `accountId` sirve tal cual en `assignee`,
 * `watchers` y las menciones; el nombre no, porque puede repetirse.
 */
export interface JiraPerson {
    displayName: string;
    accountId: string;
}

export interface JiraIssue {
    key: string;
    url: string;
    summary: string;
    type: string;
    status: string;
    priority: string | null;
    assignee: JiraPerson | null;
    parent: { key: string; summary: string } | null;
    labels: string[];
    created: string;
    updated: string;
    originalEstimate: string | null;
    /** Lo que queda según Jira; no se recalcula al cambiar la estimación. */
    remainingEstimate: string | null;
    timeSpent: string | null;
    description: string | null;
    customFields?: Record<string, unknown>;
}

/** Forma reducida que devuelven las búsquedas, sin los campos de detalle. */
export interface JiraIssueSummary {
    key: string;
    summary: string;
    status: string;
    assignee: JiraPerson | null;
    /** Solo si se pidió en `fields`: pesa más que el resto de la respuesta. */
    description?: string | null;
    /** Solo los campos adicionales que se pidieron por su nombre. */
    customFields?: Record<string, unknown>;
}

export interface JiraSearchResult {
    /** Issues devueltos en esta página, no el total de coincidencias. */
    count: number;
    /**
     * Coincidencias de la consulta entera. Ausente solo si no se pudo contar.
     * Jira lo resuelve contra el índice y lo declara aproximado.
     */
    total?: number;
    /** Hay más resultados de los que caben en el límite pedido. */
    hasMore: boolean;
    /** Se pasa como `cursor` para traer la página siguiente. */
    cursor?: string;
    /**
     * Lo que haga falta saber para no malinterpretar los issues devueltos: el
     * motivo probable de un resultado vacío, o los campos adicionales que no
     * se pudieron leer en algún issue.
     */
    warning?: string;
    issues: JiraIssueSummary[];
}

export interface JiraUser {
    accountId: string;
    displayName: string;
    email: string | null;
}

export interface JiraWorkItem {
    key: string;
    summary: string;
    type: string;
    status: string;
    priority: string | null;
    /** Fecha de la última actualización, sin hora. */
    updated: string;
}

export interface JiraMyWorkResult {
    /** La cuenta del token: su `accountId` es el que se usa para asignarse algo. */
    user: JiraPerson;
    count: number;
    hasMore: boolean;
    issues: JiraWorkItem[];
}

export interface JiraCommentResult {
    key: string;
    id: string;
    created: string;
}

export interface JiraCommentUpdateResult extends JiraCommentResult {
    /** Fecha y hora de la edición, tal como la da Jira. */
    updated: string;
}

export interface JiraWorklogEntry {
    id: string;
    author: JiraPerson;
    timeSpent: string;
    timeSpentSeconds: number;
    started: string;
    comment: string | null;
}

export interface JiraWorklogList {
    key: string;
    originalEstimate: string | null;
    remainingEstimate: string | null;
    /** Total registrado, tal como lo expresa Jira según la jornada del sitio. */
    totalSpent: string | null;
    totalSpentSeconds: number;
    count: number;
    worklogs: JiraWorklogEntry[];
}

export type JiraDeletableType = 'comment' | 'worklog' | 'link';

export interface JiraDeleteResult {
    deleted: JiraDeletableType;
    id: string;
    issueKey?: string;
}

export interface JiraWorklogResult {
    key: string;
    id: string;
    /** Cómo ha interpretado Jira el tiempo enviado. */
    timeSpent: string;
    timeSpentSeconds: number;
    started: string;
    /** Equivalencia real cuando el tiempo se expresó en días. */
    note?: string;
}

export interface JiraSubtask {
    key: string;
    summary: string;
    status: string;
}

export interface JiraLinkedIssue extends JiraSubtask {
    /** Cómo se lee la relación desde este issue: «blocks», «relates to». */
    relation: string;
    /** Identificador del enlace, necesario para eliminarlo. */
    linkId: string;
    /**
     * Otros enlaces que se leen igual —el mismo par enlazado dos veces— y que
     * se muestran en esta misma entrada. Para quitar el duplicado se borra uno
     * de estos; el par sigue enlazado por `linkId`.
     */
    duplicateLinkIds?: string[];
}

export interface JiraIssueComment {
    /** Necesario para eliminar el comentario. */
    id: string;
    author: JiraPerson;
    created: string;
    body: string;
}

export interface JiraIssueContext {
    key: string;
    summary: string;
    type: string;
    status: string;
    priority: string | null;
    assignee: JiraPerson | null;
    reporter: JiraPerson | null;
    created: string;
    updated: string;
    labels: string[];
    parent: JiraSubtask | null;
    description: string | null;
    subtasks: JiraSubtask[];
    links: JiraLinkedIssue[];
    /** Solo los más recientes; `totalComments` indica cuántos hay. */
    comments: JiraIssueComment[];
    totalComments: number;
    /** Estados a los que se puede mover el issue ahora mismo. */
    availableTransitions: string[];
    customFields?: Record<string, unknown>;
}

export interface JiraStaleIssue {
    key: string;
    summary: string;
    status: string;
    daysSinceUpdate: number;
}

export interface JiraProject {
    key: string;
    name: string;
    /** `software`, `service_desk`, `business`… tal y como lo clasifica Jira. */
    type: string;
    lead: JiraPerson | null;
}

export interface JiraProjectList {
    /** Proyectos devueltos; puede ser menos que `total` si se topó el límite. */
    count: number;
    total: number;
    hasMore: boolean;
    projects: JiraProject[];
}

export interface JiraProjectSummary {
    project: string;
    /** Issues abiertos considerados; parcial si `truncated` es cierto. */
    openIssues: number;
    truncated: boolean;
    byStatus: Record<string, number>;
    byType: Record<string, number>;
    byPriority: Record<string, number>;
    unassigned: number;
    stale: {
        days: number;
        count: number;
        oldest: JiraStaleIssue[];
    };
}

export interface JiraIssueType {
    id: string;
    name: string;
    subtask: boolean;
}

export interface JiraAllowedValue {
    id: string | null;
    name: string;
}

export interface JiraFieldSpec {
    id: string;
    name: string;
    required: boolean;
    type: string;
    /**
     * Variante del campo personalizado (textarea, textfield, float, select...).
     * `type` no basta para saber cómo serializar: summary, description y un
     * custom field de texto declaran los tres `string`, pero solo unos aceptan
     * texto plano y otros exigen un documento ADF.
     */
    custom?: string;
    allowedValues?: JiraAllowedValue[];
}

export interface JiraIssueTypesResult {
    project: string;
    issueTypes: JiraIssueType[];
}

export interface JiraIssueFieldsResult {
    project: string;
    issueType: string;
    /** Una subtarea hereda de su padre parte de su contexto. */
    isSubtask: boolean;
    fields: JiraFieldSpec[];
}

export interface JiraCreateIssueInput {
    project: string;
    issueType: string;
    summary: string;
    description?: string;
    parent?: string;
    /** Correo, nombre visible o identificador de cuenta. */
    assignee?: string;
    priority?: string;
    labels?: string[];
    /** Estimación inicial en el formato de Jira: 30m, 1h 30m, 8h. */
    originalEstimate?: string;
    /** Observadores: correos, nombres visibles o identificadores de cuenta. */
    watchers?: string[];
    /** Valida el payload y devuelve lo que se enviaría, sin crear nada. */
    dryRun?: boolean;
    /** Campos personalizados indexados por nombre visible o por identificador. */
    customFields?: Record<string, unknown>;
}

export interface JiraCreatedIssue {
    key: string | null;
    url: string | null;
    /** Identificadores de los campos efectivamente enviados. */
    applied: string[];
    dryRun?: boolean;
    /** Payload que se enviaría; solo en una validación sin crear. */
    fields?: Record<string, unknown>;
    /** Asignado tal como quedó, para poder contrastarlo con lo pedido. */
    assignee?: {
        accountId: string | null;
        displayName: string | null;
    };
    /** Estimación tal como quedó registrada, para poder contrastarla. */
    timetracking?: {
        originalEstimate: string | null;
        originalEstimateSeconds: number | null;
    };
    watchers?: string[];
}

export interface JiraUpdateIssueInput {
    issueKey: string;
    summary?: string;
    description?: string;
    /** Correo, nombre visible o identificador de cuenta. */
    assignee?: string;
    priority?: string;
    labels?: string[];
    /** Estimación en el formato de Jira: 30m, 1h 30m, 8h. */
    originalEstimate?: string;
    /** Tiempo restante en el mismo formato. */
    remainingEstimate?: string;
    /** Observadores a añadir: correos, nombres o identificadores de cuenta. */
    watchers?: string[];
    /** Clave del nuevo padre: la épica de un issue o el principal de una subtarea. */
    parent?: string;
    /** Nombre o id del nuevo tipo, del mismo nivel que el actual. */
    issueType?: string;
    /** Campos personalizados indexados por nombre visible o por identificador. */
    customFields?: Record<string, unknown>;
}

export interface JiraUpdatedIssue {
    key: string;
    /** Identificadores de los campos efectivamente enviados. */
    updated: string[];
    /** Estimación tal como quedó, releída si se tocó alguna de las dos. */
    timetracking?: {
        originalEstimate: string | null;
        remainingEstimate: string | null;
    };
    /** Tipo tal como quedó, releído si se pidió cambiarlo. */
    issueType?: string;
    /** Padre tal como quedó, releído si se pidió cambiarlo. */
    parent?: { key: string; summary: string } | null;
    /**
     * Lo que quedó distinto de lo pedido sin que Jira fallara: el restante que
     * no se recalcula, o un tipo o un padre que no se aplicaron.
     */
    warning?: string;
    watchers?: string[];
}

export interface JiraTransition {
    id: string;
    name: string;
    /** Estado al que lleva la transición. */
    to: string;
}

export interface JiraTransitionResult {
    key: string;
    status: string;
    transition: string;
    /** Presente si se pidió comentario: el cambio de estado ya se aplicó. */
    commentPublished?: boolean;
    commentError?: string;
}

export interface JiraLinkType {
    name: string;
    /** Cómo se lee la relación desde el issue de origen: «blocks». */
    outward: string;
    /** Cómo se lee desde el de destino: «is blocked by». */
    inward: string;
}

export interface JiraLinkResult {
    from: string;
    relation: string;
    to: string;
    /** false si ya existía un enlace igual y no se ha creado otro. */
    created: boolean;
    /** Identificador del enlace, para jira_delete. Falta solo si Jira no lo devuelve al releer. */
    linkId?: string;
    note?: string;
}

export interface JiraBoard {
    id: number;
    name: string;
    /** `scrum` o `kanban`: solo los scrum tienen sprints. */
    type: string;
}

export interface JiraCreateSprintInput {
    /** Clave del proyecto; se usa para localizar su tablero scrum. */
    project?: string;
    /** Tablero concreto, cuando el proyecto tiene más de uno. */
    boardId?: number;
    name: string;
    /** Fecha suelta (2026-08-15) o instante ISO 8601. */
    startDate?: string;
    endDate?: string;
    goal?: string;
}

export interface JiraSprint {
    id: number;
    name: string;
    /** `future` recién creado: crear un sprint no lo arranca. */
    state: string;
    board: JiraBoard | null;
    startDate: string | null;
    endDate: string | null;
    goal: string | null;
}

export interface JiraBacklogMoveResult {
    requested: number;
    moved: string[];
    /** Lotes rechazados, como en `JiraSprintMoveResult`. */
    failed?: Array<{
        issues: string[];
        error: string;
    }>;
}

export interface JiraSprintMoveResult {
    sprint: {
        id: number;
        name: string;
        state: string;
    };
    requested: number;
    moved: string[];
    /**
     * Lotes rechazados. El endpoint mueve como mucho 50 issues por petición, de
     * modo que una llamada grande puede salir bien en parte.
     */
    failed?: Array<{
        issues: string[];
        error: string;
    }>;
}

/** Por qué no se tomó la tarea. Ausente cuando `claimed` es `true`. */
export type JiraClaimRefusal =
    /** La tiene otra persona. */
    | 'taken'
    /** Está cerrada: `statusCategory.key` es `done`. */
    | 'done'
    /**
     * Sin asignado pero ya empezada —`statusCategory.key` es `indeterminate`—,
     * que es la huella de alguien trabajando sin haberse asignado.
     */
    | 'started-unassigned'
    /** Se escribió la asignación y la relectura devolvió a otra persona. */
    | 'lost-race';

export interface JiraClaimResult {
    key: string;
    url: string;
    summary: string;
    /** Si la tarea quedó a nombre de quien llamó. */
    claimed: boolean;
    reason?: JiraClaimRefusal;
    /** El motivo en prosa, para repetírselo a quien preguntó. */
    message: string;
    /**
     * Quién la tiene, **leído de Jira después de escribir**. Es el dato que
     * decide, no el que se pidió.
     */
    assignee: JiraPerson | null;
    status: string;
    /** Presente si ya era de quien llama antes de la llamada. */
    alreadyMine?: boolean;
    /** Presente si se pidió `to` y la transición llegó a hacerse. */
    transitioned?: { status: string; transition: string };
    /**
     * Presente si se pidió `to` y no se transicionó por fallar la transición,
     * con la asignación ya escrita: son dos operaciones y una puede caer sola.
     */
    transitionError?: string;
}
