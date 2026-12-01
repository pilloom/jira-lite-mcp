import { z } from 'zod';

import { updateIssue } from '../jira/update.js';

import { strictToolSchema } from './params.js';

import type { JiraUpdateIssueInput } from '../types/jira.js';

export const updateIssueTool = {
    name: 'jira_update_issue',

    description:
        'Actualiza los campos de un issue de Jira. Solo se envían los campos indicados; el resto queda intacto. Valida contra los campos que el issue admite editar, de modo que un campo no editable produce un error en lugar de descartarse en silencio. Los campos de texto rico —descripción, comentarios y textarea personalizados— se escriben y se leen en markdown: listas de tareas («- [ ] criterio»), listas, encabezados, negrita, código, enlaces y menciones («@[ana@empresa.com]», que avisan a la persona). Los campos personalizados se indican por su nombre visible o por su identificador. parent cambia la épica o el principal de una subtarea, y issueType el tipo entre tipos del mismo nivel; lo que solo se puede hacer con «Mover» en la web —cambiar de nivel, o de tipo con otro flujo de trabajo— se rechaza diciéndolo, y la respuesta relee el tipo o el padre que se haya cambiado —solo ese— para confirmar que quedó como se pidió.',

    inputSchema: strictToolSchema({
        issueKey: z.string().describe('Clave del issue. Ejemplo: ATY-123'),
        summary: z.string().optional().describe('Nuevo título del issue'),
        description: z
            .string()
            .optional()
            .describe(
                'Nueva descripción del issue, en markdown. Ejemplo: - [ ] Primer criterio',
            ),
        assignee: z
            .string()
            .optional()
            .describe(
                'Persona asignada: correo, nombre visible o accountId. Mejor el accountId, porque un nombre puede coincidir con varias personas: el propio lo da jira_my_work en "user", y el de otra persona, cualquier lectura en la que aparezca (assignee, reporter, author). No copiar un accountId escrito en una guía: sacarlo de esas lecturas',
            ),
        originalEstimate: z
            .string()
            .optional()
            .describe(
                'Estimación en el formato de Jira. Ejemplos: 30m, 1h 30m, 8h. Jira no recalcula el tiempo restante al cambiarla: indica también remainingEstimate si debe cambiar',
            ),
        remainingEstimate: z
            .string()
            .optional()
            .describe(
                'Tiempo restante en el formato de Jira. Ejemplos: 30m, 1h 30m, 8h',
            ),
        watchers: z
            .array(z.string())
            .optional()
            .describe(
                'Observadores a añadir: correos, nombres visibles o accountIds',
            ),
        parent: z
            .string()
            .optional()
            .describe(
                'Clave del nuevo padre: la épica de un issue estándar, o el issue principal de una subtarea. Tiene que estar un nivel por encima. Ejemplo: ATY-10',
            ),
        issueType: z
            .string()
            .optional()
            .describe(
                'Nombre o id del nuevo tipo, del mismo nivel que el actual (Tarea, Historia, Error entre sí). Ejemplo: Historia',
            ),
        priority: z
            .string()
            .optional()
            .describe('Nombre de la prioridad. Ejemplo: High'),
        labels: z
            .array(z.string())
            .optional()
            .describe('Etiquetas del issue. Reemplazan a las existentes'),
        customFields: z
            .record(z.string(), z.unknown())
            .optional()
            .describe(
                'Campos personalizados por nombre o identificador. Los de texto rico admiten markdown. Ejemplo: { "Criterios de aceptación": "- [ ] Primero\\n- [x] Segundo" }',
            ),
    }),

    async handler(args: JiraUpdateIssueInput) {
        const result = await updateIssue(args);

        return {
            content: [
                {
                    type: 'text' as const,
                    text: JSON.stringify(result, null, 2),
                },
            ],
        };
    },
};
