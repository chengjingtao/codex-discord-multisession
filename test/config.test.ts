import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveRuntimeConfig } from '../src/config.js'

test('engine defaults to app-server', () => {
  const r = resolveRuntimeConfig({})
  assert.equal(r.engine, 'app-server')
})

test('engine can be forced back to exec via config', () => {
  const r = resolveRuntimeConfig({ engine: 'exec' })
  assert.equal(r.engine, 'exec')
})

test('engine + port come from env over config', () => {
  process.env.CODEX_ENGINE = 'exec'
  process.env.CODEX_DISCORD_APP_SERVER_PORT = '8931'
  const r = resolveRuntimeConfig({ engine: 'app-server', appServerPort: 1 })
  assert.equal(r.engine, 'exec')
  assert.equal(r.appServerPort, 8931)
  delete process.env.CODEX_ENGINE
  delete process.env.CODEX_DISCORD_APP_SERVER_PORT
})

test('showCommands defaults to off', () => {
  const r = resolveRuntimeConfig({})
  assert.equal(r.showCommands, false)
})

test('showCommands can be enabled via config', () => {
  const r = resolveRuntimeConfig({ showCommands: true })
  assert.equal(r.showCommands, true)
})

test('showCommands env overrides config both ways', () => {
  process.env.CODEX_DISCORD_SHOW_COMMANDS = 'yes'
  assert.equal(resolveRuntimeConfig({ showCommands: false }).showCommands, true)
  process.env.CODEX_DISCORD_SHOW_COMMANDS = '0'
  assert.equal(resolveRuntimeConfig({ showCommands: true }).showCommands, false)
  delete process.env.CODEX_DISCORD_SHOW_COMMANDS
})
