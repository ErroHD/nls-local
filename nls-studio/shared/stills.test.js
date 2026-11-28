import { describe, expect, test } from "vitest"
import { filesOf, stillOf } from "./stills.js"

describe("stills", () => {
  test("a video's still is its jpg, a slideshow's is its png", () => {
    expect(stillOf("a@b.de/1.mp4")).toBe("a@b.de/1.jpg")
    expect(stillOf("a@b.de/1.zip")).toBe("a@b.de/1.png")
    expect(stillOf("")).toBe("")
  })
  test("deleting a file takes its still with it", () => {
    expect(filesOf("a@b.de/1.mp4")).toEqual(["a@b.de/1.mp4", "a@b.de/1.jpg"])
    expect(filesOf("a@b.de/1.zip")).toEqual(["a@b.de/1.zip", "a@b.de/1.png"])
    expect(filesOf("")).toEqual([])
  })
})
