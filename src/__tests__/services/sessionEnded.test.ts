import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('@/utils/config', () => ({ API_BASE_URL: 'http://api.test', getApiBaseUrl: () => 'http://api.test' }))

// The shared test setup replaces storage with no-op mocks, so use real in-memory ones here
const memoryStorage = () => {
  const data = new Map<string, string>()
  return {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear()
  }
}

const respond = (status: number, body: unknown = {}) => ({ ok: status >= 200 && status < 300, status, statusText: String(status), json: async () => body })

describe('a session the server no longer accepts', () => {
  let assign: ReturnType<typeof vi.fn>
  let session: ReturnType<typeof memoryStorage>
  let local: ReturnType<typeof memoryStorage>

  const load = async () => (await import('@/services/api')).apiService

  const setPath = (pathname: string) => {
    Object.defineProperty(window, 'location', { configurable: true, value: { pathname, assign, search: '', hostname: 'app.test', protocol: 'http:', origin: 'http://app.test', href: `http://app.test${pathname}` } })
  }

  beforeEach(() => {
    vi.resetModules()
    assign = vi.fn()
    session = memoryStorage()
    local = memoryStorage()
    vi.stubGlobal('localStorage', local)
    vi.stubGlobal('sessionStorage', session)
    local.setItem('token', 'old-token')
    local.setItem('refreshToken', 'old-refresh')
    setPath('/dashboard')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('goes to the sign-in screen with a note when the silent re-sign-in is refused', async () => {
    global.fetch = vi.fn().mockImplementation((url: string) =>
      Promise.resolve(String(url).includes('/api/auth/refresh') ? respond(401) : respond(401))
    ) as any

    const api = await load()
    await api.getProfile()

    expect(assign).toHaveBeenCalledWith('/login')
    expect(local.getItem('token')).toBeNull()
    expect(local.getItem('refreshToken')).toBeNull()
    expect(session.getItem('session_ended')).toBe('1')
  })

  it('stays signed in when the silent re-sign-in works, and retries the request', async () => {
    let first = true
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (String(url).includes('/api/auth/refresh')) return Promise.resolve(respond(200, { accessToken: 'new-token', refreshToken: 'new-refresh' }))
      if (first) {
        first = false
        return Promise.resolve(respond(401))
      }
      return Promise.resolve(respond(200, { id: 'p1' }))
    }) as any

    const api = await load()
    const result = await api.getProfile()

    expect(result.data).toEqual({ id: 'p1' })
    expect(assign).not.toHaveBeenCalled()
    expect(local.getItem('token')).toBe('new-token')
  })

  it('does not treat a wrong password as an ended session', async () => {
    global.fetch = vi.fn().mockResolvedValue(respond(401, { error: 'Invalid email or password' })) as any

    const api = await load()
    await api.login({ email: 'a@b.com', password: 'nope' })

    expect(assign).not.toHaveBeenCalled()
    expect(local.getItem('token')).toBe('old-token')
  })

  it('does not redirect when already on the sign-in screen', async () => {
    setPath('/login')
    global.fetch = vi.fn().mockResolvedValue(respond(401)) as any

    const api = await load()
    await api.getProfile()

    expect(assign).not.toHaveBeenCalled()
  })

  it('does nothing for a visitor who was never signed in', async () => {
    local.removeItem('token')
    global.fetch = vi.fn().mockResolvedValue(respond(401)) as any

    const api = await load()
    await api.getProfile()

    expect(assign).not.toHaveBeenCalled()
    expect(session.getItem('session_ended')).toBeNull()
  })
})
