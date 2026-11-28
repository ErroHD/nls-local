import { describe, expect, test } from "vitest"
import { scheduleKey, withDefault } from "./schedule"
import { DEFAULT_SCHEDULE } from "./types"

describe("scheduleKey", () => {
  test("a fresh copy of the same schedule gives the same key (polling must not reset the draft)", () => {
    expect(scheduleKey({ ...DEFAULT_SCHEDULE })).toBe(scheduleKey(structuredClone(DEFAULT_SCHEDULE)))
  })
  test("a real change gives a different key", () => {
    expect(scheduleKey({ ...DEFAULT_SCHEDULE, per_day: 5 })).not.toBe(scheduleKey(DEFAULT_SCHEDULE))
  })
})

describe("withDefault", () => {
  test("a failing schedule read falls back instead of failing the whole page", async () => {
    await expect(withDefault(Promise.reject(new Error("relation does not exist")), DEFAULT_SCHEDULE)).resolves.toEqual(DEFAULT_SCHEDULE)
  })
})
