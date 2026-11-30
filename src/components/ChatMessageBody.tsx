import React from 'react';

interface ChatMessageBodyProps {
  text: string;
  mentionNames?: string[];
  onClickMention?: (name: string) => void;
}

/**
 * Clean, XSS-safe Markdown + @mention chip renderer for readable multi-agent group chat.
 * Handles headings, bullet/numbered lists, fenced code blocks, **bold**, `inline code`, and @Name mentions.
 */
function renderInline(
  line: string,
  mentionSet: Set<string>,
  onClickMention?: (name: string) => void
): React.ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|@[A-Za-z][A-Za-z0-9_-]{1,24})/g);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return <strong key={i}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code key={i} className="chat-inline-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('@')) {
      const bare = tok.slice(1);
      const isKnown = bare.toLowerCase() === 'gm' || mentionSet.has(bare.toLowerCase());
      if (isKnown) {
        return (
          <button
            key={i}
            type="button"
            className="mention-chip"
            onClick={() => onClickMention?.(bare)}
          >
            {tok}
          </button>
        );
      }
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export const ChatMessageBody: React.FC<ChatMessageBodyProps> = ({
  text,
  mentionNames = [],
  onClickMention,
}) => {
  const mentionSet = new Set(mentionNames.map((n) => n.toLowerCase()));
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing fence
      blocks.push(
        <pre key={`code-${i}`} className="chat-code-block" data-lang={lang || undefined}>
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <div key={`h-${i}`} className={`chat-heading h-${headingMatch[1].length}`}>
          {renderInline(headingMatch[2], mentionSet, onClickMention)}
        </div>
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*[-*•]\s+/, '');
        items.push(<li key={i}>{renderInline(content, mentionSet, onClickMention)}</li>);
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${start}`} className="chat-list">
          {items}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: React.ReactNode[] = [];
      const start = i;
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        const content = lines[i].replace(/^\s*\d+[.)]\s+/, '');
        items.push(<li key={i}>{renderInline(content, mentionSet, onClickMention)}</li>);
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${start}`} className="chat-list ordered">
          {items}
        </ol>
      );
      continue;
    }

    // Normal paragraph (group consecutive plain lines)
    const paraLines: string[] = [];
    const start = i;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*•]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={`p-${start}`} className="chat-para">
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl, mentionSet, onClickMention)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="chat-markdown">{blocks}</div>;
};
