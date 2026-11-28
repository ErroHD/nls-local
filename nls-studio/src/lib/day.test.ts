import { describe, expect, test } from "vitest"
import { berlin, berlinClock, countdown, dayStatus, nextBerlinHour, renderOpen, type MyDay } from "./day"

const at = (iso: string) => Date.parse(iso)
const member: MyDay = { lim: 25, used: 3, queued: 3, from: 20, to: 6, team: false }

describe("Berlin clock", () => {
  test("winter (UTC+1) and summer (UTC+2)", () => {
    expect(berlin(at("2026-11-21T19:30:00Z")).h).toBe(20)
    expect(berlin(at("2026-07-01T19:30:00Z")).h).toBe(21)
  })
  test("next 06:00 and next midnight", () => {
    expect(new Date(nextBerlinHour(at("2026-11-21T12:00:00Z"), 6)).toISOString()).toBe("2026-11-22T05:00:00.000Z")
    expect(new Date(nextBerlinHour(at("2026-11-22T04:00:00Z"), 6)).toISOString()).toBe("2026-11-22T05:00:00.000Z")
    expect(new Date(nextBerlinHour(at("2026-11-21T12:00:00Z"), 0)).toISOString()).toBe("2026-11-21T23:00:00.000Z")
  })
  test("over the spring DST switch (29 March 2026)", () => {
    expect(new Date(nextBerlinHour(at("2026-03-28T22:00:00Z"), 6)).toISOString()).toBe("2026-03-29T04:00:00.000Z")
  })
  test("clock text is Berlin time", () => {
    expect(berlinClock(at("2026-11-22T05:00:00Z"))).toBe("06:00")
  })
})

describe("render window 20 to 6", () => {
  test.each([
    ["2026-11-21T18:59:00Z", false], // 19:59
    ["2026-11-21T19:00:00Z", true], // 20:00
    ["2026-11-22T04:59:00Z", true], // 05:59
    ["2026-11-22T05:00:00Z", false], // 06:00
  ])("%s open=%s", (iso, open) => expect(renderOpen(at(iso), 20, 6)).toBe(open))
  test("from == to means always", () => expect(renderOpen(at("2026-11-21T12:00:00Z"), 6, 6)).toBe(true))
})

describe("dayStatus", () => {
  test("daytime member: can order, rendering starts at 20:00, ready by 06:00", () => {
    const s = dayStatus(member, at("2026-11-21T11:00:00Z"))
    expect(s).toMatchObject({ left: 22, canOrder: true, rendering: false, opensAt: null })
    expect(berlinClock(s.startsAt!)).toBe("20:00")
    expect(berlinClock(s.readyBy!)).toBe("06:00")
  })
  test("limit reached: ordering opens at midnight", () => {
    const s = dayStatus({ ...member, used: 25 }, at("2026-11-21T21:30:00Z"))
    expect(s.canOrder).toBe(false)
    expect(s.left).toBe(0)
    expect(new Date(s.opensAt!).toISOString()).toBe("2026-11-21T23:00:00.000Z")
    expect(s.rendering).toBe(true)
  })
  test("an order in the last hour of the night is ready the next morning, not in 5 minutes", () => {
    const s = dayStatus(member, at("2026-11-22T04:55:00Z")) // 05:55 Berlin
    expect(new Date(s.readyBy!).toISOString()).toBe("2026-11-23T05:00:00.000Z")
    const early = dayStatus(member, at("2026-11-22T03:59:00Z")) // 04:59 Berlin: still this night
    expect(new Date(early.readyBy!).toISOString()).toBe("2026-11-22T05:00:00.000Z")
  })
  test("team renders any time, no night promise", () => {
    const s = dayStatus({ ...member, team: true }, at("2026-11-21T11:00:00Z"))
    expect(s).toMatchObject({ rendering: true, startsAt: null, readyBy: null })
  })
})

test("countdown text", () => {
  expect(countdown(3 * 3600_000 + 4 * 60_000 + 9_000)).toBe("3:04:09")
  expect(countdown(65_000)).toBe("0:01:05")
  expect(countdown(-5)).toBe("0:00:00")
})
