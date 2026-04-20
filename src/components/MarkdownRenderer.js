import React, { Fragment, useMemo } from "react";
import "./markdown-styles.css";

const INLINE_TOKEN_REGEX =
  /(\[[^\]]+\]\((https?:\/\/[^\s)]+)\)|https?:\/\/[^\s<]+|`[^`]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_)/g;

const isSpecialLine = (line) => {
  const value = line.trim();
  return (
    value.startsWith("```") ||
    /^#{1,6}\s+/.test(value) ||
    /^>\s?/.test(value) ||
    /^[-*+]\s+/.test(value) ||
    /^\d+\.\s+/.test(value) ||
    /^(-{3,}|\*{3,}|_{3,})$/.test(value)
  );
};

const splitTrailingPunctuation = (urlToken) => {
  let url = urlToken;
  let trailing = "";
  while (/[),.;!?]$/.test(url)) {
    trailing = `${url.slice(-1)}${trailing}`;
    url = url.slice(0, -1);
  }
  return { url, trailing };
};

const parseInline = (text, keyPrefix) => {
  if (!text) return text;

  const nodes = [];
  const regex = new RegExp(INLINE_TOKEN_REGEX);
  let lastIndex = 0;
  let tokenIndex = 0;
  let match = regex.exec(text);

  while (match) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);

    if (linkMatch) {
      const [, label, href] = linkMatch;
      nodes.push(
        <a
          key={`${keyPrefix}-link-${tokenIndex}`}
          href={href}
          target="_blank"
          rel="noreferrer"
        >
          {label}
        </a>,
      );
    } else if (token.startsWith("http://") || token.startsWith("https://")) {
      const { url, trailing } = splitTrailingPunctuation(token);
      nodes.push(
        <a
          key={`${keyPrefix}-url-${tokenIndex}`}
          href={url}
          target="_blank"
          rel="noreferrer"
        >
          {url}
        </a>,
      );
      if (trailing) {
        nodes.push(trailing);
      }
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={`${keyPrefix}-code-${tokenIndex}`}>
          {token.slice(1, -1)}
        </code>,
      );
    } else if (
      (token.startsWith("**") && token.endsWith("**")) ||
      (token.startsWith("__") && token.endsWith("__"))
    ) {
      nodes.push(
        <strong key={`${keyPrefix}-strong-${tokenIndex}`}>
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (
      (token.startsWith("*") && token.endsWith("*")) ||
      (token.startsWith("_") && token.endsWith("_"))
    ) {
      nodes.push(
        <em key={`${keyPrefix}-em-${tokenIndex}`}>{token.slice(1, -1)}</em>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
    tokenIndex += 1;
    match = regex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  if (!nodes.length) return text;
  return nodes;
};

const renderMultilineText = (lines, keyPrefix) => (
  <>
    {lines.map((line, idx) => (
      <Fragment key={`${keyPrefix}-line-${idx}`}>
        {parseInline(line, `${keyPrefix}-${idx}`)}
        {idx < lines.length - 1 ? <br /> : null}
      </Fragment>
    ))}
  </>
);

const parseMarkdown = (content) => {
  const lines = String(content || "")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const blocks = [];
  let lineIndex = 0;
  let blockIndex = 0;

  while (lineIndex < lines.length) {
    const currentLine = lines[lineIndex];
    const trimmed = currentLine.trim();

    if (!trimmed) {
      lineIndex += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const language = trimmed.replace(/^```/, "").trim();
      lineIndex += 1;
      const codeLines = [];
      while (
        lineIndex < lines.length &&
        !lines[lineIndex].trim().startsWith("```")
      ) {
        codeLines.push(lines[lineIndex]);
        lineIndex += 1;
      }
      if (lineIndex < lines.length) {
        lineIndex += 1;
      }
      blocks.push(
        <pre key={`block-${blockIndex}`} data-language={language || undefined}>
          <code>{codeLines.join("\n")}</code>
        </pre>,
      );
      blockIndex += 1;
      continue;
    }

    const headingMatch = currentLine.match(/^(#{1,6})\s+(.*)$/);
    if (headingMatch) {
      const headingLevel = headingMatch[1].length;
      const headingContent = headingMatch[2];
      const HeadingTag = `h${headingLevel}`;
      blocks.push(
        <HeadingTag key={`block-${blockIndex}`}>
          {parseInline(headingContent, `heading-${blockIndex}`)}
        </HeadingTag>,
      );
      blockIndex += 1;
      lineIndex += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`block-${blockIndex}`} />);
      blockIndex += 1;
      lineIndex += 1;
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const quoteLines = [];
      while (
        lineIndex < lines.length &&
        /^>\s?/.test(lines[lineIndex].trim())
      ) {
        quoteLines.push(lines[lineIndex].replace(/^>\s?/, ""));
        lineIndex += 1;
      }
      blocks.push(
        <blockquote key={`block-${blockIndex}`}>
          {renderMultilineText(quoteLines, `quote-${blockIndex}`)}
        </blockquote>,
      );
      blockIndex += 1;
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (
        lineIndex < lines.length &&
        /^[-*+]\s+/.test(lines[lineIndex].trim())
      ) {
        items.push(lines[lineIndex].trim().replace(/^[-*+]\s+/, ""));
        lineIndex += 1;
      }
      blocks.push(
        <ul key={`block-${blockIndex}`}>
          {items.map((item, idx) => (
            <li key={`ul-${blockIndex}-${idx}`}>
              {parseInline(item, `ul-${blockIndex}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      blockIndex += 1;
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (
        lineIndex < lines.length &&
        /^\d+\.\s+/.test(lines[lineIndex].trim())
      ) {
        items.push(lines[lineIndex].trim().replace(/^\d+\.\s+/, ""));
        lineIndex += 1;
      }
      blocks.push(
        <ol key={`block-${blockIndex}`}>
          {items.map((item, idx) => (
            <li key={`ol-${blockIndex}-${idx}`}>
              {parseInline(item, `ol-${blockIndex}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      blockIndex += 1;
      continue;
    }

    const paragraphLines = [];
    while (
      lineIndex < lines.length &&
      lines[lineIndex].trim() &&
      !isSpecialLine(lines[lineIndex])
    ) {
      paragraphLines.push(lines[lineIndex]);
      lineIndex += 1;
    }

    blocks.push(
      <p key={`block-${blockIndex}`}>
        {renderMultilineText(paragraphLines, `paragraph-${blockIndex}`)}
      </p>,
    );
    blockIndex += 1;
  }

  return blocks;
};

export function MarkdownRenderer({ content, className = "" }) {
  const wrapperClass = className
    ? `markdown-renderer ${className}`
    : "markdown-renderer";
  const parsedBlocks = useMemo(() => parseMarkdown(content), [content]);

  return <div className={wrapperClass}>{parsedBlocks}</div>;
}
