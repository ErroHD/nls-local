// How much of the machine one worker may use. On the PC that is all of it; on a render server with
// several worker instances each one gets WORKER_CPUS cores, so their parallel tools do not fight.
import { cpus } from 'node:os'
import path from 'node:path'

/** Cores this worker instance plans with: WORKER_CPUS, else every core of the machine. */
export function cpuBudget(env = process.env, cores = cpus().length) {
  const n = Number(env.WORKER_CPUS)
  return Number.isInteger(n) && n > 0 ? Math.min(n, cores) : cores
}

/**
 * Environment for a child process: thread pools (CTranslate2 / faster-whisper, OpenMP, BLAS) held to the budget,
 * never above 4. Measured 2026-11-23 on the 8-core server, faster-whisper medium on 54 s of speech: unset or 4
 * threads 32 s, 2 threads 45 s, 8 threads over 150 s (OpenMP threads spinning against each other at 1.3 cores).
 */
export function threadEnv(env = process.env) {
  if (!(Number(env.WORKER_CPUS) > 0)) return {}
  const n = String(Math.min(4, cpuBudget(env)))
  return { OMP_NUM_THREADS: n, OPENBLAS_NUM_THREADS: n, MKL_NUM_THREADS: n }
}

/** The Python of Erik's editor venv: Scripts\python.exe on Windows, bin/python elsewhere. NLS_PYTHON (NLS Local: the
 *  venv the installer made for this OS) wins. */
export function venvPython(root, platform = process.platform, env = process.env) {
  if (env.NLS_PYTHON) return env.NLS_PYTHON
  return platform === 'win32' ? path.join(root, '.venv', 'Scripts', 'python.exe') : path.join(root, '.venv', 'bin', 'python')
}

/**
 * x264 settings for a pass whose file is encoded again later (zoom, graphics overlays, transitions): the
 * delivered quality comes from the last encode (two-pass at the 20 MB bitrate), not from these.
 * NLS_FAST_INTERMEDIATES=1 (render server) trades their slow preset for veryfast at a CRF four steps lower.
 * Measured 2026-11-23 on a 54 s Just cut, three generations then the 20 MB two-pass, against the source:
 * fast14/medium16/medium16 SSIM 0.98693, PSNR 44.21 dB, 172 s; veryfast CRF-2 0.98643 / 43.90 dB, 90 s;
 * veryfast CRF-4 0.98688 / 44.11 dB, 92 s. On by default since 2026-11-28 (NLS Local speed work); NLS_FAST_INTERMEDIATES=0
 * keeps the given preset and CRF.
 */
export function midEncode(preset, crf, env = process.env) {
  return env.NLS_FAST_INTERMEDIATES !== '0'
    ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(crf - 4)]
    : ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf)]
}
