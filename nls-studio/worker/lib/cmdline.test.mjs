import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { expect, test } from 'vitest'
import { cmdQuote, viaCmd } from './cmdline.mjs'

const SPACED = 'C:\\Users\\Max Mustermann\\NLS\\hf.mp4'

test('Windows: one cmd.exe line with quoted arguments, no shell option', () => {
  const [file, args, how] = viaCmd('npx.cmd', ['-y', 'hyperframes@0.8.225', '-o', SPACED], 'win32')
  expect(file).toBe('cmd.exe')
  expect(args).toEqual(['/d', '/s', '/c', `"npx.cmd -y hyperframes@0.8.225 -o "${SPACED}""`])
  expect(how).toEqual({ windowsVerbatimArguments: true })
  expect(viaCmd('npx', ['-y'], 'linux')).toEqual(['npx', ['-y'], {}])
  expect(cmdQuote('a&b')).toBe('"a&b"')
  expect(cmdQuote('')).toBe('""')
})

test.runIf(process.platform === 'win32')('runs through cmd.exe and passes a path with a space as one argument', async () => {
  const [file, args, how] = viaCmd('node.exe', ['-e', 'console.log(JSON.stringify(process.argv.slice(1)))', SPACED])
  const { stdout, stderr } = await promisify(execFile)(file, args, how)
  expect(JSON.parse(stdout)).toEqual([SPACED])
  expect(stderr).not.toMatch(/DEP0190/)
})
