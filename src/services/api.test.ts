import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { responseCode } from './api'

describe('responseCode', () => {
  const failure = (data: unknown) => {
    const headers = new AxiosHeaders()
    return new AxiosError('Conflict', undefined, undefined, undefined, {
      data, status: 409, statusText: 'Conflict', headers, config: { headers },
    })
  }

  it('reads the numeric business code from an Axios response', () => {
    expect(responseCode(failure({ code: 40905 }))).toBe(40905)
    expect(responseCode(failure({ code: 40903 }))).toBe(40903)
  })

  it('ignores non-numeric, missing, or unrelated codes', () => {
    expect(responseCode(failure({ code: '40905' }))).toBeUndefined()
    expect(responseCode(failure({ message: 'Conflict' }))).toBeUndefined()
    expect(responseCode(failure(null))).toBeUndefined()
    expect(responseCode(new AxiosError('offline'))).toBeUndefined()
    expect(responseCode({ response: { data: { code: 40905 } } })).toBeUndefined()
  })
})
