import { expect, test } from "vitest";
import { requestAudience } from "../../src/server/request-audience";

test("only recognized agents receive the published response", () => {
  expect(requestAudience("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe("published");
  expect(requestAudience("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0")).toBe("courtyard");
  expect(requestAudience()).toBe("courtyard");
});
