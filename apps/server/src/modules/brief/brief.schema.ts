import { z } from 'zod'

export const MAX_TRANSCRIPT_LENGTH = 30_000
const MAX_TASKS = 40

const nonEmptyText = z.string().trim().min(1)

export const createBriefBody = z.strictObject({
  transcript: nonEmptyText.max(MAX_TRANSCRIPT_LENGTH),
})

const taskSchema = z.strictObject({
  title: nonEmptyText.max(300),
  owner: nonEmptyText.max(120).nullable(),
  deadline: nonEmptyText.max(120).nullable(),
})

const briefSchema = z.strictObject({
  summary: nonEmptyText.max(2_400),
  tasks: z.array(taskSchema).max(MAX_TASKS),
})

export type Brief = z.infer<typeof briefSchema>

const quote = nonEmptyText.max(500)

const generatedTask = taskSchema.extend({
  evidence: z.strictObject({
    task: quote,
    owner: quote.nullable(),
    deadline: quote.nullable(),
  }),
})

export type GeneratedTask = z.infer<typeof generatedTask>

export const generatedBrief = briefSchema.extend({
  tasks: z.array(generatedTask).max(MAX_TASKS),
})
