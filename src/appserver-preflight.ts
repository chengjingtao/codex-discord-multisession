/**
 * Startup check: the default model provider's API key must be in the
 * environment the app-server inherits. Without it every turn fails instantly
 * with "Missing environment variable", which from Discord looks like a bridge
 * that silently does nothing. Fail at startup with an actionable message instead.
 */
export async function assertProviderEnvKey(
  client: { request<T>(method: string, params: unknown): Promise<T> },
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  const res = await client.request<{
    defaultProviderId: string
    data: Array<{ id: string; settings?: { type?: string; auth?: { mode?: string; envKey?: string } } }>
  }>('modelProvider/list', {})
  const provider = res.data.find(p => p.id === res.defaultProviderId)
  const auth = provider?.settings?.type === 'customGateway' ? provider.settings.auth : undefined
  if (auth?.mode !== 'environmentVariable' || !auth.envKey) return
  if (env[auth.envKey]) return
  throw new Error(
    `Codex model provider "${res.defaultProviderId}" reads its API key from ${auth.envKey}, ` +
    'but it is not set in the bridge environment. Export it before starting the bridge ' +
    '(a non-interactive service does not load ~/.zshrc).',
  )
}
