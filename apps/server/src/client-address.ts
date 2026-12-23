import { BlockList, isIP } from 'node:net'

const proxyNetworks = new BlockList()
proxyNetworks.addSubnet('127.0.0.0', 8, 'ipv4')
proxyNetworks.addSubnet('10.0.0.0', 8, 'ipv4')
proxyNetworks.addSubnet('172.16.0.0', 12, 'ipv4')
proxyNetworks.addSubnet('192.168.0.0', 16, 'ipv4')
proxyNetworks.addAddress('::1', 'ipv6')
proxyNetworks.addSubnet('fc00::', 7, 'ipv6')
proxyNetworks.addSubnet('fe80::', 10, 'ipv6')

function isProxyAddress(address: string): boolean {
  const version = isIP(address)
  return version !== 0 && proxyNetworks.check(address, version === 6 ? 'ipv6' : 'ipv4')
}

/**
 * The address the per-client limits count. Only a proxy on a private network is believed, and only for
 * the last X-Forwarded-For entry: that one it appended itself, the ones before came from the client.
 * @param peerAddress address of the connection itself
 * @param forwardedFor raw X-Forwarded-For header
 */
export function clientAddressFrom(
  peerAddress: string,
  forwardedFor: string | string[] | undefined,
): string {
  if (!isProxyAddress(peerAddress)) return peerAddress
  const forwarded = [forwardedFor ?? []].flat().join(',').split(',').at(-1)?.trim() ?? ''
  return isIP(forwarded) ? forwarded : peerAddress
}
