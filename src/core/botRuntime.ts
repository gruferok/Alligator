import type { SpaceBotDefinition, SpaceGovernanceState } from './rbac';

export interface BotExecutionContext {
  spaceName: string;
  onlinePeerCount: number;
  voicePeerCount: number;
  crdtLogCount: number;
  governance: SpaceGovernanceState;
  invokerName: string;
}

export interface BotExecutionResult {
  bot: SpaceBotDefinition;
  replyMarkdown: string;
}

export function executeSlashCommand(
  rawInput: string,
  ctx: BotExecutionContext
): BotExecutionResult | null {
  const trimmed = rawInput.trim();
  if (!trimmed.startsWith('/')) return null;

  const [cmdRaw, ...rest] = trimmed.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const argText = rest.join(' ').trim();

  const matchingBot = ctx.governance.bots.find(
    (b) =>
      b.enabled &&
      b.commands.some((c) => c.command.toLowerCase() === cmd)
  );

  if (!matchingBot) return null;

  if (cmd === '/ping') {
    return {
      bot: matchingBot,
      replyMarkdown: `🏓 **Pong!** Бот \`${matchingBot.name}\` активен в P2P-пространстве **${ctx.spaceName}** · узлов онлайн: **${ctx.onlinePeerCount}**.`,
    };
  }

  if (cmd === '/stats') {
    return {
      bot: matchingBot,
      replyMarkdown: `📊 **Сводка ${ctx.spaceName}:** онлайн пиров — **${ctx.onlinePeerCount}**, в голосе — **${ctx.voicePeerCount}**, записей CRDT-лога — **${ctx.crdtLogCount}**, ролей — **${ctx.governance.roles.length}**.`,
    };
  }

  if (cmd === '/rules') {
    const list = ctx.governance.rules
      .map((r, i) => `${i + 1}. **${r.title}** — ${r.description}`)
      .join('\n');
    return {
      bot: matchingBot,
      replyMarkdown: `📜 **Правила сервера (${ctx.spaceName}):**\n${list || 'Правила ещё не добавлены.'}`,
    };
  }

  if (cmd === '/roll') {
    const max = Math.max(2, Math.min(1_000_000, Number(argText) || 100));
    const rolled = Math.floor(1 + Math.random() * max);
    return {
      bot: matchingBot,
      replyMarkdown: `🎲 **${ctx.invokerName}** бросает кубик (1–${max}): выпадает **${rolled}**!`,
    };
  }

  if (cmd === '/poll') {
    const parts = argText
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length < 2) {
      return {
        bot: matchingBot,
        replyMarkdown: `⚠️ Формат опроса: \`/poll Вопрос | Вариант 1 | Вариант 2\``,
      };
    }
    const [question, ...options] = parts;
    const formatted = options.map((opt, i) => `**${i + 1}.** ${opt}`).join('\n');
    return {
      bot: matchingBot,
      replyMarkdown: `🗳 **Опрос от ${ctx.invokerName}: ${question}**\n${formatted}\n*(Ставьте реакции под этим сообщением)*`,
    };
  }

  if (cmd === '/stream4k') {
    return {
      bot: matchingBot,
      replyMarkdown: `🖥️ **Рекомендация 4K / 144 FPS для Windows 10/11:**\n- Кодек: **AV1** (RTX 40 / RX 7000 / Arc) или **HEVC** с аппаратным кодированием.\n- Для кода/текста ставьте **4:4:4 + DXGI Dirty-Rect**, для шутеров — **120–144 FPS (4:2:0)** и безлимитный битрейт.`,
    };
  }

  // Generic response for user-created custom bot commands
  return {
    bot: matchingBot,
    replyMarkdown: `🤖 **${matchingBot.name}** выполнил команду \`${cmd}\`${argText ? ` (${argText})` : ''} по запросу **${ctx.invokerName}**.`,
  };
}
