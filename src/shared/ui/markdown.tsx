import { Fragment, type ReactNode } from "react";

/**
 * Renders the plain Markdown of published documents (consent texts, notices) as React
 * elements, never as HTML: headings, paragraphs, lists, quotes, rules, and
 * **bold**, *emphasis*, `code` and [links](https://…) inside them. Raw HTML in
 * the text shows as text.
 */
export function Markdown({ text, className }: { text: string; className?: string }) {
  return <div className={className ? `prose ${className}` : "prose"}>{blocks(text.replace(/\r\n?/g, "\n"))}</div>;
}

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "rule" };

function parse(text: string): Block[] {
  const out: Block[] = [];
  const lines = text.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    const heading = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (heading) {
      out.push({ kind: "heading", level: heading[1].length, text: heading[2] });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push({ kind: "rule" });
      i++;
      continue;
    }
    const item = /^\s*(?:([-*+])|(\d+)[.)])\s+/;
    const first = item.exec(line);
    if (first) {
      const ordered = !!first[2];
      const items: string[] = [];
      while (i < lines.length && lines[i].trim()) {
        const match = item.exec(lines[i]);
        if (match && !!match[2] === ordered) items.push(lines[i].slice(match[0].length));
        else if (match) break;
        // A continuation line belongs to the item above.
        else items[items.length - 1] += ` ${lines[i].trim()}`;
        i++;
      }
      out.push({ kind: "list", ordered, items });
      continue;
    }
    if (/^\s*>/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) quoted.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push({ kind: "quote", text: quoted.join("\n") });
      continue;
    }
    const paragraph: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*(?:[-*+]|\d+[.)])\s)/.test(lines[i]))
      paragraph.push(lines[i++].trim());
    out.push({ kind: "paragraph", text: paragraph.join(" ") });
  }
  return out;
}

function blocks(text: string): ReactNode[] {
  return parse(text).map((block, index) => {
    switch (block.kind) {
      case "heading": {
        // Documents sit under the page's own h1.
        const Tag = `h${Math.min(block.level + 1, 6)}` as "h2";
        return <Tag key={index}>{inline(block.text)}</Tag>;
      }
      case "paragraph":
        return <p key={index}>{inline(block.text)}</p>;
      case "list": {
        const Tag = block.ordered ? "ol" : "ul";
        return <Tag key={index}>{block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}</Tag>;
      }
      case "quote":
        return <blockquote key={index}>{blocks(block.text)}</blockquote>;
      case "rule":
        return <hr key={index} />;
    }
  });
}

/** Only web and in-app addresses become links. */
const safeHref = (href: string) => /^(https?:\/\/|\/(?!\/)|#)/i.test(href) ? href : null;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const token = /`([^`]+)`|\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  for (const match of text.matchAll(token)) {
    if (match.index > last) out.push(text.slice(last, match.index));
    const key = match.index;
    if (match[1] !== undefined) out.push(<code key={key}>{match[1]}</code>);
    else if (match[2] !== undefined) out.push(<strong key={key}>{inline(match[2])}</strong>);
    else if (match[3] !== undefined) out.push(<em key={key}>{inline(match[3])}</em>);
    else {
      const href = safeHref(match[5]);
      const label = inline(match[4]);
      out.push(href
        ? <a key={key} href={href} className="text-link" {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{label}</a>
        : <Fragment key={key}>{label}</Fragment>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
