// The dev server sends none of netlify.toml's headers, so the browser checks
// can't see the Permissions-Policy. With microphone=() Chrome refuses
// getUserMedia whatever the site toggle says, and the ♪ "Uscita audio" panel
// can never show the output names (AudioOutput.tsx askNames). This pins the
// policy: microphone for the app's own page only, the rest still off.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const toml = readFileSync(join(__dirname, "..", "..", "..", "..", "netlify.toml"), "utf8");
const line = toml.match(/^\s*Permissions-Policy\s*=\s*"([^"]*)"/m)?.[1] ?? "";
const policy = Object.fromEntries(
  line
    .split(",")
    .map((p) => p.trim().split("="))
    .filter((kv) => kv.length === 2)
);

describe("netlify.toml Permissions-Policy", () => {
  it("is present", () => expect(line).not.toBe(""));
  it("lets the app's own page ask for the microphone (output names), not its frames", () => {
    expect(policy.microphone).toBe("(self)");
  });
  it.each(["camera", "geolocation", "payment", "usb"])("keeps %s off", (f) => expect(policy[f]).toBe("()"));
});
