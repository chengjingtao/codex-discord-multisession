import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeAppServerRunner } from '../src/appserver-runner.js'

function fakeClient() {
  const notifyHandlers: Array<(m: string, p: any) => void> = []
  const calls: any[] = []
  return {
    calls,
    emit: (m: string, p: any) => notifyHandlers.forEach(fn => fn(m, p)),
    client() {
      return {
        onNotification: (fn: any) => notifyHandlers.push(fn),
        onServerRequest: () => {},
        notify: () => {},
        async request(method: string, params: any) {
          calls.push({ method, params })
          if (method === 'thread/start') return { thread: { id: 'NEWTHREAD' } }
          return {}
        },
      }
    },
  }
}

test('new session: start -> inject flush -> turn/start, emits translated events, returns finalText', async () => {
  const fake = fakeClient()
  const run = makeAppServerRunner(fake as any)
  const events: any[] = []
  const p = run({ cwd: '/tmp', prompt: 'hi', sandbox: 'workspace-write', onEvent: e => { events.push(e) } } as any)
  await new Promise(r => setTimeout(r, 20))
  fake.emit('thread/started', { thread: { id: 'NEWTHREAD' } })
  fake.emit('item/completed', { item: { type: 'agentMessage', text: 'hello back' } })
  fake.emit('turn/completed', {})
  const res = await p
  assert.equal(res.codexThreadId, 'NEWTHREAD')
  assert.equal(res.finalText, 'hello back')
  const methods = fake.calls.map(c => c.method)
  assert.deepEqual(methods, ['thread/start', 'thread/inject_items', 'turn/start'])
  assert.ok(events.some(e => e.type === 'item.completed' && e.item.type === 'agent_message'))
})

test('resume existing thread skips start/inject', async () => {
  const fake = fakeClient()
  const run = makeAppServerRunner(fake as any)
  const p = run({ cwd: '/tmp', prompt: 'again', codexThreadId: 'OLD', onEvent: () => {} } as any)
  await new Promise(r => setTimeout(r, 20))
  fake.emit('turn/completed', {})
  await p
  assert.deepEqual(fake.calls.map(c => c.method), ['turn/start'])
})

test('onTurnId fires with the live turn id from turn/started (for steering)', async () => {
  const fake = fakeClient()
  const run = makeAppServerRunner(fake as any)
  const turnIds: string[] = []
  const p = run({ cwd: '/tmp', prompt: 'go', codexThreadId: 'T', onEvent: () => {}, onTurnId: (id: string) => turnIds.push(id) } as any)
  await new Promise(r => setTimeout(r, 20))
  fake.emit('turn/started', { threadId: 'T', turnId: 'TURN-1' })
  fake.emit('turn/completed', { threadId: 'T' })
  await p
  assert.deepEqual(turnIds, ['TURN-1'])
})

test('existing thread not in memory (post-restart): resume from rollout then retry turn/start', async () => {
  const notifyHandlers: Array<(m: string, p: any) => void> = []
  const calls: string[] = []
  let turnStarts = 0
  const fake = {
    client() {
      return {
        onNotification: (fn: any) => notifyHandlers.push(fn),
        onServerRequest: () => {},
        notify: () => {},
        async request(method: string) {
          calls.push(method)
          if (method === 'turn/start') {
            turnStarts++
            // First attempt: thread was evicted by an app-server restart.
            if (turnStarts === 1) throw new Error('{"code":-32600,"message":"thread not found: OLD"}')
          }
          return {}
        },
      }
    },
  }
  const run = makeAppServerRunner(fake as any)
  const p = run({ cwd: '/tmp', prompt: 'again', codexThreadId: 'OLD', onEvent: () => {} } as any)
  await new Promise(r => setTimeout(r, 20))
  notifyHandlers.forEach(fn => fn('turn/completed', {}))
  await p
  assert.deepEqual(calls, ['turn/start', 'thread/resume', 'turn/start'])
})

test('failed turn rejects with the turn error message instead of resolving as done', async () => {
  const fake = fakeClient()
  const run = makeAppServerRunner(fake as any)
  const p = run({ cwd: '/tmp', prompt: 'go', codexThreadId: 'T', onEvent: () => {} } as any)
  await new Promise(r => setTimeout(r, 20))
  fake.emit('turn/completed', {
    threadId: 'T',
    turn: { id: 'TURN-1', status: 'failed', error: { message: 'Missing environment variable: `CLIPROXY_API_KEY`.' } },
  })
  await assert.rejects(p, /Missing environment variable: `CLIPROXY_API_KEY`/)
})

test('completed turn with status completed still resolves', async () => {
  const fake = fakeClient()
  const run = makeAppServerRunner(fake as any)
  const p = run({ cwd: '/tmp', prompt: 'go', codexThreadId: 'T', onEvent: () => {} } as any)
  await new Promise(r => setTimeout(r, 20))
  fake.emit('item/completed', { threadId: 'T', item: { type: 'agentMessage', text: 'ok' } })
  fake.emit('turn/completed', { threadId: 'T', turn: { id: 'TURN-1', status: 'completed', error: null } })
  assert.equal((await p).finalText, 'ok')
})
