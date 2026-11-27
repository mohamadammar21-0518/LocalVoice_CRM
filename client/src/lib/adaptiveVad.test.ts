import { describe, it, expect } from "vitest";
import { AdaptiveVad } from "./adaptiveVad";

describe("adaptive voice endpoints", () => {
  it("detects quiet speech and keeps softer endings before stopping", () => {
    const vad = new AdaptiveVad(0);
    expect(vad.update(.008, 600).speaking).toBe(false);
    expect(vad.update(.008, 700).speaking).toBe(true);
    vad.update(.005, 1100);
    expect(vad.update(0, 1700).shouldStop).toBe(false);
    expect(vad.update(0, 1900).shouldStop).toBe(true);
  });
  it("does not start on silence or a single loud click", () => {
    const vad = new AdaptiveVad(0);
    for (let t=0; t<1000; t+=100) expect(vad.update(.001, t).speaking).toBe(false);
    expect(vad.update(.9, 1100).speaking).toBe(false);
    expect(vad.update(0, 1200).speaking).toBe(false);
  });
});
