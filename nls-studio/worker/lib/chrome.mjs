// Motion graphics are drawn by headless Chrome (puppeteer). When the worker process is killed hard, its Chromes
// survive and keep their profile folder locked; a later launch then fails with "The browser is already running
// for …puppeteer_dev_chrome_profile-…" (PC, 2026-11-23, Just cut job 5f625c30). So every launch gets its own fresh
// profile under a folder that belongs to this worker name, removed after the browser closes, and at worker start
// Chromes left over on that folder (and orphaned puppeteer default profiles) are ended.
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileP = promisify(execFile)

/** Profile folder of one worker (several instances share a tmp folder on the render server). */
export function profileRoot(tmpDir, workerName) {
  return path.join(tmpDir, 'chrome', String(workerName).replace(/[^\w.-]+/g, '_'))
}

/** A fresh, empty Chrome profile folder inside `root`. */
export function freshProfile(root) {
  mkdirSync(root, { recursive: true })
  return mkdtempSync(path.join(root, 'p-'))
}

export function removeProfile(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 })
  } catch {
    // Windows can hold a file a moment after Chrome exits; the start-up sweep removes it later
  }
}

const norm = (p) => String(p).replace(/\\/g, '/').toLowerCase()

/**
 * Pids to end: Chromes on this worker's profile folder (none of ours runs at start), and Chromes on a puppeteer
 * default profile whose parent process is gone (their node process was killed). `procs`: [{ pid, ppid, cmd }].
 */
export function staleChromePids(procs, root) {
  const mine = norm(root)
  const alive = new Set(procs.map((p) => p.pid))
  const out = []
  for (const p of procs) {
    const cmd = norm(p.cmd)
    if (!cmd.includes('--user-data-dir=')) continue
    const ours = cmd.includes(`--user-data-dir=${mine}`) || cmd.includes(`--user-data-dir="${mine}`)
    const orphan = cmd.includes('puppeteer_dev_chrome_profile-') && (p.ppid <= 1 || !alive.has(p.ppid))
    if (ours || orphan) out.push(p.pid)
  }
  return out
}

export async function listProcesses(platform = process.platform) {
  if (platform === 'win32') {
    // every process, not only Chromes: the orphan check needs to see whether a Chrome's parent is still alive
    const ps = "Get-CimInstance Win32_Process | ForEach-Object { \"$($_.ProcessId)`t$($_.ParentProcessId)`t$($_.CommandLine)\" }"
    const { stdout } = await execFileP('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, maxBuffer: 16 * 1024 * 1024, timeout: 30_000 })
    return stdout.split(/\r?\n/).filter(Boolean).map((l) => {
      const [pid, ppid, ...cmd] = l.split('\t')
      return { pid: Number(pid), ppid: Number(ppid), cmd: cmd.join('\t') }
    })
  }
  const { stdout } = await execFileP('ps', ['-eo', 'pid=,ppid=,args='], { maxBuffer: 16 * 1024 * 1024, timeout: 30_000 })
  return stdout.split('\n').map((l) => l.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map((m) => ({ pid: Number(m[1]), ppid: Number(m[2]), cmd: m[3] }))
}

/** Ends leftover Chromes of this worker and clears its profile folder. Never throws; returns how many were ended. */
export async function sweepChromes(root, { log = () => {}, platform = process.platform } = {}) {
  let n = 0
  try {
    for (const pid of staleChromePids(await listProcesses(platform), root)) {
      try {
        if (platform === 'win32') await execFileP('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, timeout: 15_000 })
        else process.kill(pid, 'SIGKILL')
        n++
      } catch {
        // already gone
      }
    }
  } catch (e) {
    log(`Alte Chrome-Prozesse nicht geprüft (${String(e.message).slice(0, 80)})`)
  }
  removeProfile(root)
  if (n) log(`${n} liegengebliebene(r) Chrome-Prozess(e) beendet`)
  return n
}
