import { describe, expect, it } from 'vitest'
import type { JobState } from '../../shared/types'
import { jobsFromServer, withJob } from './jobs'

const job = (status: JobState['status']): JobState => ({
  id: 'j-1', projectId: 'p', kind: 'analyze', status, phase: 'laden',
  phases: { laden: 'pending', transkribieren: 'pending', schneiden: 'pending', rendern: 'pending' },
  percent: 0, etaSeconds: null, message: null, log: [], output: null, createdAt: '2026-10-16T00:00:00.000Z',
})

describe('job state', () => {
  it('never lets the POST response overwrite a newer live event', () => {
    const afterEvent = withJob({}, job('error'), 'event')
    expect(withJob(afterEvent, job('queued'), 'response')['j-1'].status).toBe('error')
  })

  it('takes the response when no event has arrived yet, and events always win', () => {
    const afterResponse = withJob({}, job('queued'), 'response')
    expect(afterResponse['j-1'].status).toBe('queued')
    expect(withJob(afterResponse, job('running'), 'event')['j-1'].status).toBe('running')
  })

  it('replaces everything with the server list after a reconnect', () => {
    expect(jobsFromServer([])).toEqual({})
    expect(Object.keys(jobsFromServer([job('done')]))).toEqual(['j-1'])
  })
})
