import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import { checks, send } from '../../src/contact.ts'

const message = { name: 'Ada', email: 'ada@example.com', message: 'Hello' }
afterEach(() => mock.restoreAll())

test('nothing leaves the page without a form ID', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response())
  assert.equal(await send(message, ''), 'off')
  assert.equal(fetch.mock.callCount(), 0)
})

test('a message counts as sent only when the service says so', async () => {
  const fetch = mock.method(globalThis, 'fetch', async () => new Response())
  assert.equal(await send(message, 'abc'), 'sent')
  const [url, options] = fetch.mock.calls[0].arguments as unknown as [string, RequestInit]
  assert.equal(url, 'https://formspree.io/f/abc')
  assert.deepEqual(JSON.parse(String(options.body)), message)
  fetch.mock.mockImplementation(async () => new Response(null, { status: 422 }))
  assert.equal(await send(message, 'abc'), 'failed')
  fetch.mock.mockImplementation(async () => Promise.reject(new TypeError('offline')))
  assert.equal(await send(message, 'abc'), 'failed')
})

test('an address without a domain is not an email address', () => {
  assert.notEqual(checks.email('ada@example'), '')
  assert.equal(checks.email('ada@example.com'), '')
})
