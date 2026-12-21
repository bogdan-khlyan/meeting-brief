export interface BriefTask {
  title: string
  owner: string | null
  deadline: string | null
}

export interface Brief {
  summary: string
  tasks: BriefTask[]
}

export type BriefFailure =
  | { kind: 'minute' | 'daily'; retryAt: number }
  | { kind: 'busy' | 'timeout' }
  | { kind: 'technical'; message: string }

export type BriefResponse =
  { status: 'success'; data: Brief } | { status: 'error'; failure: BriefFailure }
