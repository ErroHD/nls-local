import { describe, expect, test } from "vitest"
import { keepRows } from "./guard"

describe("keepRows", () => {
  const a = { id: "a", progress: 10 }
  const b = { id: "b", progress: 0 }
  test("nothing changed: the old list comes back", () => {
    const prev = [a, b]
    expect(keepRows(prev, [{ ...a }, { ...b }])).toBe(prev)
  })
  test("one row changed: a new list, the unchanged row keeps its object", () => {
    const next = keepRows([a, b], [{ id: "a", progress: 40 }, { ...b }])
    expect(next[0]).toEqual({ id: "a", progress: 40 })
    expect(next[1]).toBe(b)
  })
  test("a new row on top: the old rows keep their objects", () => {
    const next = keepRows([a, b], [{ id: "c", progress: 0 }, { ...a }, { ...b }])
    expect(next).toHaveLength(3)
    expect(next[1]).toBe(a)
    expect(next[2]).toBe(b)
  })
})
