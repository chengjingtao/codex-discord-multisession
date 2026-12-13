import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldHandleMessage } from '../src/message-filter.js'

const opts = { selfUserId: 'SELF', parentChannelId: 'PARENT', allowBotAuthorIds: ['TRUSTED'] }
const msg = (author: { id: string; bot?: boolean }, channel_id: string, content: string) => ({ author, channel_id, content })

test('own parent-channel commands are accepted (mgr session posting with the bot token)', () => {
  for (const content of ['!codex --name x-codex do it', '!codex-resume abc x-codex', '  !codex-resume --last y-codex']) {
    assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'PARENT', content), opts), true, content)
  }
})

test('own non-command messages in the parent channel are ignored', () => {
  assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'PARENT', 'Resume failed: nope'), opts), false)
  assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'PARENT', '!codexfoo'), opts), false)
  assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'PARENT', '!sessions'), opts), false)
})

test('own messages in threads are always ignored (no re-ingesting acks/status)', () => {
  for (const content of ['📥 已排队（第 3 位）', '⏳ Codex 运行中 (0s) · `!stop` 中断', '!codex again', '!stop']) {
    assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'THREAD', content), opts), false, content)
  }
})

test('own messages stay ignored even if our id is allow-listed', () => {
  const o = { ...opts, allowBotAuthorIds: ['SELF'] }
  assert.equal(shouldHandleMessage(msg({ id: 'SELF', bot: true }, 'THREAD', 'hello'), o), false)
})

test('other bots need the allow-list; humans always pass', () => {
  assert.equal(shouldHandleMessage(msg({ id: 'OTHER', bot: true }, 'THREAD', 'hi'), opts), false)
  assert.equal(shouldHandleMessage(msg({ id: 'TRUSTED', bot: true }, 'THREAD', 'hi'), opts), true)
  assert.equal(shouldHandleMessage(msg({ id: 'HUMAN' }, 'THREAD', 'hi'), opts), true)
})
