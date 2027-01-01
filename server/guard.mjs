import { isIP } from 'node:net'

const PUBLIC_PAGE = 'https://alexwang-engineering.github.io'
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

/**
 * May a page from this origin use the proxy? Every request spends the owner's
 * API credit, so any other website open in the same browser must be refused.
 *
 * `packaged` is the Electron app: its page is a file, which sends "null". A
 * sandboxed frame on any website sends "null" too, so only Electron gets it.
 */
export function originAllowed(origin, host, { packaged = false } = {}) {
  if (!origin) return true // not a web page: curl, for example
  if (origin === 'null' || origin === 'file://') return packaged
  if (origin === 'capacitor://localhost' || origin === PUBLIC_PAGE) return true
  if (!URL.canParse(origin)) return false
  const url = new URL(origin)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
  if (LOCAL_HOSTS.includes(url.hostname)) return true
  // On the home network the page comes from this server itself. Only a plain
  // address or a .local name counts: another name can be pointed at any address.
  return url.host === host && (isIP(url.hostname) !== 0 || url.hostname.endsWith('.local'))
}
