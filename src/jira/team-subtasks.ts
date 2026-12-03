import { getAllFields } from './meta.js';

import type { JiraFieldSpec } from '../types/jira.js';

/**
 * Las subtareas heredan el Team de su padre, pero hay sitios de Jira en los
 * que ese valor heredado **no es buscable**: leída por su clave, la subtarea
 * trae el Team, y aun así ningún predicado sobre él la devuelve —ni `=`, ni
 * `in`, ni `IS EMPTY`, ni `IS NOT EMPTY`—.
 *
 * Medido el 2026-12-03 en zariamed (proyecto REN): 36 subtareas, 0 con
 * `Team IS EMPTY` y 0 con `Team IS NOT EMPTY`. En aroba2803 (LAN), con la
 * misma configuración visible del campo, sí se encuentran. La causa no se ve
 * desde la administración, así que el servidor no puede saber en qué sitio
 * está: avisa cuando el resultado tiene la forma del fallo.
 *
 * Jira no da error: la consulta devuelve las historias sin sus subtareas, o
 * cero filas, que se lee como «no hay».
 */

/** Variante del campo Team de Atlassian en `schema.custom`. */
const TEAM_TYPE = 'atlassian-team';

function escape(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Nombres con que JQL puede referirse a un campo Team. */
function clauseNames(field: JiraFieldSpec): string[] {
    const number = field.id.replace(/^customfield_/, '');

    return [
        field.name,
        `${field.name}[${field.name}]`,
        `cf[${number}]`,
        field.id,
    ];
}

const OPERATOR = String.raw`\s*(?:!=|=|~|\bnot\s+in\b|\bin\b|\bis\b)`;

/**
 * Los campos Team por los que filtra el JQL, o una lista vacía.
 *
 * Solo cuenta un nombre de campo seguido de un operador, para no confundirlo
 * con la palabra dentro de un texto buscado.
 */
export function teamFieldsInJql(jql: string, fields: JiraFieldSpec[]): JiraFieldSpec[] {
    return fields
        .filter((field) => field.custom === TEAM_TYPE)
        .filter((field) =>
            clauseNames(field).some((name) =>
                new RegExp(
                    String.raw`(?:^|[\s(])(["']?)${escape(name)}\1${OPERATOR}`,
                    'i',
                ).test(jql),
            ),
        );
}

/**
 * Si la consulta ya pide las subtareas por su padre, o las excluye a
 * propósito, no hay nada que avisar.
 */
function handlesSubtasks(jql: string): boolean {
    return /\bparent\b|\bstandardIssueTypes\s*\(\s*\)/i.test(jql);
}

/**
 * Los campos Team por los que filtra el JQL, si el aviso puede aplicar. Se
 * pregunta antes de buscar, para pedir el tipo de issue solo cuando hace falta.
 *
 * El aviso es un extra: si el catálogo no se puede leer, la búsqueda sigue
 * sin él.
 */
export async function teamFilterOf(jql: string): Promise<JiraFieldSpec[]> {
    if (handlesSubtasks(jql)) {
        return [];
    }

    try {
        return teamFieldsInJql(jql, await getAllFields());
    } catch {
        return [];
    }
}

/**
 * El aviso, si la página no trae ninguna subtarea. Con una sola ya se sabe
 * que en este sitio el Team heredado se encuentra, y callar es lo correcto.
 */
export function describeTeamSubtasks(
    teams: JiraFieldSpec[],
    subtasksInPage: number,
): string | undefined {
    if (teams.length === 0 || subtasksInPage > 0) {
        return undefined;
    }

    const names = teams.map((field) => `"${field.name}" (${field.id})`).join(', ');

    return `La consulta filtra por ${names} y no trae ninguna subtarea. En algunos sitios de Jira el Team que una subtarea hereda de su padre no se puede buscar: el filtro la deja fuera sin dar error, así que esto no significa que no haya subtareas. Para traerlas, pedirlas por su padre y sin el filtro de Team: parent in (CLAVE-1, CLAVE-2).`;
}
