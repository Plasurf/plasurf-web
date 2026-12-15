import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "../src/shared/ui/markdown";

const html = (text: string) => renderToStaticMarkup(createElement(Markdown, { text }));

test("markdown: blocks and inline marks of a consent text", () => {
  assert.equal(
    html("## 제1조\n\n첫 줄\n이어지는 줄\n\n- **필수:** 이메일\n- 닉네임\n\n1. 하나\n2. 둘\n\n> 예시 문서\n\n---"),
    "<div class=\"prose\"><h3>제1조</h3><p>첫 줄 이어지는 줄</p><ul><li><strong>필수:</strong> 이메일</li><li>닉네임</li></ul>"
      + "<ol><li>하나</li><li>둘</li></ol><blockquote><p>예시 문서</p></blockquote><hr/></div>",
  );
});

test("markdown: raw HTML stays text and only web or in-app links become links", () => {
  const out = html('<img src=x onerror="alert(1)"> [안내](/legal/privacy/1) [위험](javascript:alert(1)) [외부](https://example.com)');
  assert.ok(!out.includes("<img"));
  assert.ok(out.includes("&lt;img"));
  assert.ok(out.includes('<a href="/legal/privacy/1" class="text-link">안내</a>'));
  assert.ok(!out.includes("javascript:"));
  assert.ok(out.includes('href="https://example.com"') && out.includes('target="_blank"'));
});
