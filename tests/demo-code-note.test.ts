import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DemoCodeNote } from "../src/features/auth/components/demo-code-note";
import { DEMO_CODE } from "../src/lib/mock/demo-code";

// The screens' "화면 체험용 인증 코드" (#107): only while the fake server answers.

test("the demo code shows with the fake server and not with the member API", () => {
  const fake = renderToStaticMarkup(createElement(DemoCodeNote, { show: true }));
  assert.match(fake, new RegExp(DEMO_CODE));
  assert.match(fake, /실제 메일은 발송되지 않아요/);
  assert.equal(renderToStaticMarkup(createElement(DemoCodeNote, { show: false })), "");
  // Tests run without an API address: the default is the fake server's.
  assert.match(renderToStaticMarkup(createElement(DemoCodeNote)), new RegExp(DEMO_CODE));
});
