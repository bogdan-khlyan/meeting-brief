export interface BriefTask {
  title: string
  owner: string | null
  deadline: string | null
}

export interface Brief {
  summary: string
  tasks: BriefTask[]
}
