import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AgentSession, DispatchRequest, DispatchResult } from '../../shared/types.js';
import { execFileAsync, truncate } from '../discovery/helpers.js';
import { getAgyBin } from '../discovery/geminiAdapter.js';
import { getCodexQueueBin } from '../discovery/codexAdapter.js';

const CLAUDE_MSG_HELPER = path.join(
  os.homedir(),
  '.agents',
  'skills',
  'message-claude',
  'scripts',
  'claude_msg.py'
);

const CODEX_MSG_HELPER = path.join(
  os.homedir(),
  '.agents',
  'skills',
  'message-codex',
  'scripts',
  'codex_msg.py'
);

function withTempMessageFile<T>(text: string, fn: (filePath: string) => Promise<T>): Promise<T> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-rooms-msg-'));
  const filePath = path.join(dir, 'body.txt');
  fs.writeFileSync(filePath, text, 'utf8');
  return fn(filePath).finally(() => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  });
}

async function dispatchToClaude(
  agent: AgentSession,
  req: DispatchRequest
): Promise<DispatchResult> {
  if (!fs.existsSync(CLAUDE_MSG_HELPER)) {
    return {
      ok: false,
      agentId: agent.id,
      status: 'error',
      detail: `Claude messaging helper not found at ${CLAUDE_MSG_HELPER}`,
    };
  }

  return withTempMessageFile(req.message, async (bodyFile) => {
    const args = [
      CLAUDE_MSG_HELPER,
      'send',
      '--session',
      agent.rawId,
      '--message-file',
      bodyFile,
      '--from-name',
      'Agent Rooms Mission Control',
      '--from-id',
      'agent-rooms-control',
      '--from-cwd',
      process.cwd(),
    ];
    if (req.dryRun) args.push('--dry-run');
    if (req.expectReply === false) args.push('--no-reply');
    if (!req.dryRun && req.waitSeconds && req.waitSeconds > 0) {
      args.push('--wait', String(Math.min(20, Math.max(1, Math.round(req.waitSeconds)))));
    }

    try {
      const { stdout, stderr } = await execFileAsync('python3', args, { timeout: 30000 });
      const parsed = JSON.parse(stdout || '{}') as Record<string, unknown>;
      const status = String(parsed.status || (req.dryRun ? 'prepared' : 'sent'));

      if (req.dryRun || status === 'prepared') {
        return {
          ok: true,
          agentId: agent.id,
          status: 'dry_run',
          msgId: typeof parsed.msg_id === 'string' ? parsed.msg_id : undefined,
          inboundPolicy: parsed.inbound_policy,
          detail: `Dry-run ready (on-disk policy: ${
            (parsed.inbound_policy as Record<string, unknown> | undefined)?.on_disk ?? 'unknown'
          })`,
        };
      }

      if (status === 'policy_blocked') {
        return {
          ok: false,
          agentId: agent.id,
          status: 'policy_blocked',
          inboundPolicy: parsed.inbound_policy,
          detail:
            'Blocked by Claude crossSessionInbound policy (refuse). Owner must review settings.',
        };
      }

      const mappedStatus: DispatchResult['status'] =
        status === 'replied'
          ? 'replied'
          : status === 'working'
            ? 'working'
            : status === 'queued'
              ? 'queued'
              : status === 'not_observed'
                ? 'not_observed'
                : parsed.submitted
                  ? 'sent'
                  : 'error';

      return {
        ok: mappedStatus !== 'error',
        agentId: agent.id,
        status: mappedStatus,
        msgId: typeof parsed.msg_id === 'string' ? parsed.msg_id : undefined,
        reply: typeof parsed.reply === 'string' ? parsed.reply : undefined,
        inboundPolicy: parsed.inbound_policy,
        detail:
          typeof parsed.error === 'string'
            ? parsed.error
            : stderr.trim() || `Claude socket status: ${status}`,
      };
    } catch (err) {
      return {
        ok: false,
        agentId: agent.id,
        status: 'error',
        detail: err instanceof Error ? truncate(err.message, 200) : 'Claude dispatch failed',
      };
    }
  });
}

async function dispatchToCodex(
  agent: AgentSession,
  req: DispatchRequest
): Promise<DispatchResult> {
  if (fs.existsSync(CODEX_MSG_HELPER)) {
    return withTempMessageFile(req.message, async (bodyFile) => {
      const args = [
        CODEX_MSG_HELPER,
        'send',
        '--thread',
        agent.rawId,
        '--message-file',
        bodyFile,
        '--from-name',
        'Agent Rooms Mission Control',
        '--from-id',
        'agent-rooms-control',
      ];
      if (req.dryRun) args.push('--dry-run');
      if (req.expectReply === false) args.push('--no-reply');

      try {
        const { stdout } = await execFileAsync('python3', args, { timeout: 30000 });
        const parsed = JSON.parse(stdout || '{}') as Record<string, unknown>;
        if (parsed.error) {
          return {
            ok: false,
            agentId: agent.id,
            status: 'error',
            detail: `${parsed.error}: ${parsed.stderr || ''}`.trim(),
          };
        }
        if (req.dryRun || parsed.dry_run) {
          return {
            ok: true,
            agentId: agent.id,
            status: 'dry_run',
            msgId: typeof parsed.msg_id === 'string' ? parsed.msg_id : undefined,
            detail: 'Dry-run envelope prepared for `codex queue`',
          };
        }

        // Optional short wait for reply if requested
        const msgId = typeof parsed.msg_id === 'string' ? parsed.msg_id : undefined;
        const queuedItem =
          typeof parsed.queued_item === 'string' ? parsed.queued_item : undefined;

        if (req.expectReply && req.waitSeconds && req.waitSeconds > 0 && msgId) {
          const readArgs = [
            CODEX_MSG_HELPER,
            'read',
            '--thread',
            agent.rawId,
            '--msg-id',
            msgId,
            '--wait',
            String(Math.min(20, Math.max(1, Math.round(req.waitSeconds)))),
          ];
          if (queuedItem) readArgs.push('--queued-item', queuedItem);
          try {
            const readOut = await execFileAsync('python3', readArgs, { timeout: 28000 });
            const readJson = JSON.parse(readOut.stdout || '{}') as Record<string, unknown>;
            const st = String(readJson.status || 'queued');
            return {
              ok: true,
              agentId: agent.id,
              status:
                st === 'replied'
                  ? 'replied'
                  : st === 'working'
                    ? 'working'
                    : st === 'not_observed'
                      ? 'not_observed'
                      : 'queued',
              msgId,
              reply: typeof readJson.reply === 'string' ? readJson.reply : undefined,
              detail: String(parsed.codex || `Codex status: ${st}`),
            };
          } catch {
            // Fall back to queued result
          }
        }

        return {
          ok: true,
          agentId: agent.id,
          status: 'queued',
          msgId,
          queuedItem,
          detail: typeof parsed.codex === 'string' ? parsed.codex : 'Queued into Codex thread',
        };
      } catch (err) {
        return {
          ok: false,
          agentId: agent.id,
          status: 'error',
          detail: err instanceof Error ? truncate(err.message, 200) : 'Codex dispatch failed',
        };
      }
    });
  }

  // Fallback directly to official `codex queue`
  if (req.dryRun) {
    return {
      ok: true,
      agentId: agent.id,
      status: 'dry_run',
      detail: `Dry-run ready for codex queue --thread ${agent.rawId}`,
    };
  }
  try {
    const bin = getCodexQueueBin();
    const { stdout } = await execFileAsync(
      bin,
      ['queue', '--thread', agent.rawId, '--message', req.message],
      { timeout: 30000 }
    );
    return {
      ok: true,
      agentId: agent.id,
      status: 'queued',
      detail: stdout.trim() || 'Queued via codex queue',
    };
  } catch (err) {
    return {
      ok: false,
      agentId: agent.id,
      status: 'error',
      detail: err instanceof Error ? truncate(err.message, 200) : 'codex queue failed',
    };
  }
}

async function dispatchToGemini(
  agent: AgentSession,
  req: DispatchRequest
): Promise<DispatchResult> {
  const agyBin = getAgyBin();
  if (!agyBin) {
    return {
      ok: false,
      agentId: agent.id,
      status: 'error',
      detail: 'Antigravity CLI (`agy`) not found on this machine.',
    };
  }

  if (req.dryRun) {
    return {
      ok: true,
      agentId: agent.id,
      status: 'dry_run',
      detail: `Dry-run ready for \`agy --conversation ${agent.rawId} -p ...\``,
    };
  }

  // Avoid deadlocking the currently running Antigravity conversation if user targets this exact session
  if (agent.rawId === process.env.ANTIGRAVITY_CONVERSATION_ID) {
    return {
      ok: true,
      agentId: agent.id,
      status: 'sent',
      detail:
        'Recorded in room context (cannot recursively invoke the active hosting Antigravity conversation while mid-turn).',
    };
  }

  try {
    const args = ['--conversation', agent.rawId, '-p', req.message, '--print-timeout', '45s'];
    const { stdout } = await execFileAsync(agyBin, args, {
      timeout: 50000,
      cwd: agent.cwd && fs.existsSync(agent.cwd) ? agent.cwd : process.cwd(),
    });
    const reply = stdout.trim();
    return {
      ok: true,
      agentId: agent.id,
      status: reply ? 'replied' : 'sent',
      reply: reply ? truncate(reply, 1200) : undefined,
      detail: 'Completed via Antigravity CLI',
    };
  } catch (err) {
    return {
      ok: false,
      agentId: agent.id,
      status: 'error',
      detail: err instanceof Error ? truncate(err.message, 200) : 'Antigravity dispatch failed',
    };
  }
}

export async function dispatchToExternalAgent(
  agent: AgentSession,
  req: DispatchRequest
): Promise<DispatchResult> {
  if (agent.provider === 'claude') {
    return dispatchToClaude(agent, req);
  }
  if (agent.provider === 'codex') {
    return dispatchToCodex(agent, req);
  }
  return dispatchToGemini(agent, req);
}

/**
 * Poll a live Claude or Codex session in bounded chunks until a reply arrives,
 * a terminal status is reached, timeout expires, or signal is aborted.
 */
export async function waitForExternalReply(
  agent: AgentSession,
  opts: {
    msgId?: string;
    queuedItem?: string;
    timeoutMs?: number;
    signal?: AbortSignal;
  }
): Promise<DispatchResult> {
  const timeoutMs = opts.timeoutMs ?? 90_000;
  const deadline = Date.now() + timeoutMs;

  if (!opts.msgId) {
    return {
      ok: false,
      agentId: agent.id,
      status: 'not_observed',
      detail: 'No message ID available for reply polling',
    };
  }

  while (Date.now() < deadline) {
    if (opts.signal?.aborted) {
      return {
        ok: false,
        agentId: agent.id,
        status: 'not_observed',
        msgId: opts.msgId,
        detail: 'Stopped by GM before reply arrived',
      };
    }

    const remainingSec = Math.max(1, Math.min(15, Math.ceil((deadline - Date.now()) / 1000)));

    if (agent.provider === 'claude' && fs.existsSync(CLAUDE_MSG_HELPER)) {
      try {
        const { stdout } = await execFileAsync(
          'python3',
          [
            CLAUDE_MSG_HELPER,
            'read',
            '--session',
            agent.rawId,
            '--msg-id',
            opts.msgId,
            '--wait',
            String(remainingSec),
          ],
          { timeout: (remainingSec + 8) * 1000 }
        );
        const parsed = JSON.parse(stdout || '{}') as Record<string, unknown>;
        const st = String(parsed.status || 'not_observed');
        if (st === 'replied') {
          return {
            ok: true,
            agentId: agent.id,
            status: 'replied',
            msgId: opts.msgId,
            reply: typeof parsed.reply === 'string' ? parsed.reply : '',
            detail: 'Reply observed in Claude transcript',
          };
        }
        if (st === 'superseded' || st === 'duplicate' || st === 'unavailable' || st === 'unsupported_schema') {
          return {
            ok: false,
            agentId: agent.id,
            status: 'not_observed',
            msgId: opts.msgId,
            detail: `Claude reply status: ${st}`,
          };
        }
      } catch {
        // retry until deadline
      }
    } else if (agent.provider === 'codex' && fs.existsSync(CODEX_MSG_HELPER)) {
      try {
        const args = [
          CODEX_MSG_HELPER,
          'read',
          '--thread',
          agent.rawId,
          '--msg-id',
          opts.msgId,
          '--wait',
          String(remainingSec),
        ];
        if (opts.queuedItem) args.push('--queued-item', opts.queuedItem);
        const { stdout } = await execFileAsync('python3', args, {
          timeout: (remainingSec + 8) * 1000,
        });
        const parsed = JSON.parse(stdout || '{}') as Record<string, unknown>;
        const st = String(parsed.status || 'queued');
        if (st === 'replied') {
          return {
            ok: true,
            agentId: agent.id,
            status: 'replied',
            msgId: opts.msgId,
            reply: typeof parsed.reply === 'string' ? parsed.reply : '',
            detail: 'Reply observed in Codex rollout',
          };
        }
        if (st === 'aborted' || st === 'duplicate' || st === 'unavailable' || st === 'unsupported_schema') {
          return {
            ok: false,
            agentId: agent.id,
            status: 'not_observed',
            msgId: opts.msgId,
            detail: `Codex reply status: ${st}`,
          };
        }
      } catch {
        // retry until deadline
      }
    } else {
      break;
    }

    await new Promise((r) => setTimeout(r, 800));
  }

  return {
    ok: true,
    agentId: agent.id,
    status: 'working',
    msgId: opts.msgId,
    detail: 'Still working in native session (timed out waiting for reply)',
  };
}
