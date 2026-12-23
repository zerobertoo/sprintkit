import { describe, expect, it } from 'vitest'
import { clientAddressFrom } from './client-address.ts'

describe('clientAddressFrom', () => {
  it.each(['127.0.0.1', '::1', '172.18.0.2', '10.0.0.5', '192.168.1.9', '::ffff:172.18.0.2'])(
    'believes the address added by a proxy on %s',
    (proxy) => {
      expect(clientAddressFrom(proxy, '203.0.113.7')).toBe('203.0.113.7')
    },
  )

  it('takes the entry the proxy appended, not the ones the client sent', () => {
    expect(clientAddressFrom('172.18.0.2', '198.51.100.1, 203.0.113.7')).toBe('203.0.113.7')
  })

  it('ignores the header from a peer on the public internet', () => {
    expect(clientAddressFrom('203.0.113.7', '198.51.100.1')).toBe('203.0.113.7')
  })

  it.each([undefined, '', 'not-an-address'])('falls back to the peer when it gets %j', (header) => {
    expect(clientAddressFrom('172.18.0.2', header)).toBe('172.18.0.2')
  })
})
