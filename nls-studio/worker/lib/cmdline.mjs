// A .cmd tool (npx, npm) on Windows without `shell: true`: Node 24 warns (DEP0190) when arguments are passed together with
// the shell option, because it joins them unescaped; a path with a space (C:\Users\Max Mustermann\...) then split in two.
// cmd.exe gets one command line here instead, every argument with a space or a cmd character quoted.

const NEEDS_QUOTES = /[\s"&|<>^()%!,;=]/

/** One argument for a cmd.exe command line. */
export function cmdQuote(arg) {
  const a = String(arg)
  if (a && !NEEDS_QUOTES.test(a)) return a
  return `"${a.replace(/"/g, '""')}"`
}

/**
 * [file, args, options] for spawn / execFile: on Windows `cmd.exe /d /s /c "<tool> <args>"` with the arguments quoted
 * (windowsVerbatimArguments keeps Node from quoting them a second time), elsewhere the tool itself.
 */
export function viaCmd(tool, args, platform = process.platform) {
  if (platform !== 'win32') return [tool, args, {}]
  const line = [tool, ...args].map(cmdQuote).join(' ')
  return ['cmd.exe', ['/d', '/s', '/c', `"${line}"`], { windowsVerbatimArguments: true }]
}
