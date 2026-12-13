// `!sessions` is deliberately excluded: its output is chunked into the parent
// channel, so accepting it from ourselves could re-trigger on our own reply.
// A mgr session lists sessions locally with `codex-discord sessions` instead.
/** Parent-channel commands the bot may issue to itself (e.g. from a Codex "mgr" session). */
const SELF_PARENT_COMMANDS = ['!codex', '!codex-resume']

export interface AuthorFilterOptions {
  /** This bot's own user id (from the gateway READY packet); undefined before READY. */
  selfUserId?: string
  parentChannelId: string
  allowBotAuthorIds?: string[]
}

export interface IncomingMessage {
  channel_id: string
  content: string
  author: { id: string; bot?: boolean }
}

/**
 * Decide whether an incoming Discord message may be handled.
 *
 * - The bot's own messages are accepted ONLY as parent-channel commands
 *   (`!codex`, `!codex-resume`), so a local Codex mgr session can
 *   post them with the bot token. Everything else the bot posts (queue acks,
 *   status lines, agent prose — all in threads) is ignored; re-ingesting those
 *   is what snowballed into hundreds of "📥 已排队" messages.
 * - Other bots are ignored unless allow-listed in `allowBotAuthorIds`.
 */
export function shouldHandleMessage(msg: IncomingMessage, opts: AuthorFilterOptions): boolean {
  if (opts.selfUserId && msg.author.id === opts.selfUserId) {
    return msg.channel_id === opts.parentChannelId && isSelfParentCommand(msg.content)
  }
  if (msg.author.bot && !(opts.allowBotAuthorIds ?? []).includes(msg.author.id)) return false
  return true
}

function isSelfParentCommand(content: string): boolean {
  const trimmed = content.trim()
  return SELF_PARENT_COMMANDS.some(cmd => trimmed === cmd || trimmed.startsWith(`${cmd} `))
}
