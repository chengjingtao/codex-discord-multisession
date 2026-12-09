import { test } from 'node:test'
import assert from 'node:assert/strict'
import { assertProviderEnvKey } from '../src/appserver-preflight.js'

function client(res: unknown) {
  return { request: async () => res as any }
}

const gateway = {
  defaultProviderId: 'cliproxyapi',
  data: [
    { id: 'cliproxyapi', settings: { type: 'customGateway', auth: { mode: 'environmentVariable', envKey: 'CLIPROXY_API_KEY' } } },
    { id: 'openai', settings: { type: 'openai' } },
  ],
}

test('throws when the default provider env key is missing', async () => {
  await assert.rejects(assertProviderEnvKey(client(gateway), {}), /CLIPROXY_API_KEY/)
})

test('passes when the default provider env key is set', async () => {
  await assertProviderEnvKey(client(gateway), { CLIPROXY_API_KEY: 'x' })
})

test('passes for providers that do not read an env key', async () => {
  await assertProviderEnvKey(client({ ...gateway, defaultProviderId: 'openai' }), {})
})
