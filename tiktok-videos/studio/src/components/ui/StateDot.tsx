import type { LocalState } from '../../../shared/types'

const COLOR: Record<LocalState['state'], string> = {
  remote: 'bg-state-pending ring-1 ring-line-300',
  downloading: 'bg-state-active',
  local: 'bg-state-verified',
  error: 'bg-state-fault',
}

export function StateDot({ state }: { state: LocalState['state'] }) {
  return <span aria-hidden className={`inline-block size-2 shrink-0 rounded-pill ${COLOR[state]}`} />
}
