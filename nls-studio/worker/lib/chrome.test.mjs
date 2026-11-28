import { existsSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { freshProfile, profileRoot, removeProfile, staleChromePids } from './chrome.mjs'

describe('chrome profiles', () => {
  it('keeps the profiles of each worker apart, even with a shared tmp folder', () => {
    expect(profileRoot('/w/tmp', 'render-pc-w1')).not.toBe(profileRoot('/w/tmp', 'render-pc-w2'))
  })

  it('hands out a fresh empty profile per launch and removes it', () => {
    const root = path.join(tmpdir(), `chrome-test-${process.pid}`)
    const a = freshProfile(root)
    const b = freshProfile(root)
    expect(a).not.toBe(b)
    expect(readdirSync(a)).toEqual([])
    removeProfile(a)
    expect(existsSync(a)).toBe(false)
    rmSync(root, { recursive: true, force: true })
  })

  it('ends Chromes on this worker\'s folder and orphaned puppeteer profiles only', () => {
    const root = String.raw`C:\w\tmp\chrome\DESKTOP-1`
    const procs = [
      { pid: 10, ppid: 999, cmd: String.raw`chrome.exe --user-data-dir=C:\w\tmp\chrome\DESKTOP-1\p-abc --headless` }, // ours, left over
      { pid: 11, ppid: 10, cmd: String.raw`chrome.exe --type=renderer --user-data-dir=C:\w\tmp\chrome\DESKTOP-1\p-abc` }, // ours
      { pid: 20, ppid: 4444, cmd: String.raw`chrome.exe --user-data-dir=C:\Temp\puppeteer_dev_chrome_profile-hDkZzG` }, // parent gone
      { pid: 30, ppid: 50, cmd: String.raw`chrome.exe --user-data-dir=C:\Temp\puppeteer_dev_chrome_profile-live` }, // parent alive
      { pid: 50, ppid: 1, cmd: 'node other.mjs' },
      { pid: 60, ppid: 4444, cmd: String.raw`chrome.exe --user-data-dir=C:\Users\x\Chrome\Default` }, // someone's browser
      { pid: 70, ppid: 4444, cmd: String.raw`chrome.exe --user-data-dir=C:\w\tmp\chrome\server-w2\p-x` }, // other worker
    ]
    expect(staleChromePids(procs, root)).toEqual([10, 11, 20])
  })
})
