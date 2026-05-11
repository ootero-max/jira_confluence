function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function inlineMarkdown(line: string): string {
  let s = escapeXml(line);
  // Inline code first so we don't double-process its contents
  s = s.replace(/`([^`]+?)`/g, (_m, code) => `<code>${code}</code>`);
  // Links [text](url)
  s = s.replace(
    /\[([^\]]+)\]\(([^)]+)\)/g,
    (_m, text, href) => `<a href="${href}">${text}</a>`,
  );
  // Bold **text**
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // Italic *text* (avoid matching inside **)
  s = s.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
  return s;
}

export function markdownToStorage(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  function flushList(items: string[], ordered: boolean) {
    if (items.length === 0) return;
    out.push(ordered ? "<ol>" : "<ul>");
    for (const it of items) out.push(`<li>${inlineMarkdown(it.trim())}</li>`);
    out.push(ordered ? "</ol>" : "</ul>");
  }

  while (i < lines.length) {
    const line = lines[i];
    const stripped = line.trim();

    if (!stripped) {
      i++;
      continue;
    }

    // Fenced code block
    const fence = stripped.match(/^```(\w+)?\s*$/);
    if (fence) {
      const lang = fence[1] ?? "";
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        buf.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      const escaped = escapeXml(buf.join("\n"));
      if (lang) {
        out.push(
          `<ac:structured-macro ac:name="code"><ac:parameter ac:name="language">${escapeXml(lang)}</ac:parameter><ac:plain-text-body><![CDATA[${buf.join("\n")}]]></ac:plain-text-body></ac:structured-macro>`,
        );
      } else {
        out.push(`<pre><code>${escaped}</code></pre>`);
      }
      continue;
    }

    // Headings
    const heading = stripped.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (stripped.startsWith("> ")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        buf.push(lines[i].trim().slice(2));
        i++;
      }
      out.push(`<blockquote><p>${inlineMarkdown(buf.join(" "))}</p></blockquote>`);
      continue;
    }

    // Lists
    const ulMatch = stripped.match(/^[-*+]\s+(.+)$/);
    const olMatch = stripped.match(/^\d+\.\s+(.+)$/);
    if (ulMatch || olMatch) {
      const ordered = !!olMatch;
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        const um = t.match(/^[-*+]\s+(.+)$/);
        const om = t.match(/^\d+\.\s+(.+)$/);
        if ((ordered && om) || (!ordered && um)) {
          items.push((ordered ? om![1] : um![1]));
          i++;
        } else if (!t) {
          // blank line ends list
          i++;
          break;
        } else {
          break;
        }
      }
      flushList(items, ordered);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(stripped)) {
      out.push("<hr/>");
      i++;
      continue;
    }

    // Paragraph: gather consecutive non-empty lines that aren't a block start
    const buf: string[] = [stripped];
    i++;
    while (i < lines.length) {
      const t = lines[i].trim();
      if (!t) break;
      if (/^(#{1,6})\s+/.test(t)) break;
      if (/^[-*+]\s+/.test(t) || /^\d+\.\s+/.test(t)) break;
      if (t.startsWith("```")) break;
      if (t.startsWith("> ")) break;
      buf.push(t);
      i++;
    }
    out.push(`<p>${inlineMarkdown(buf.join(" "))}</p>`);
  }

  return out.join("\n");
}
