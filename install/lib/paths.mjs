#!/usr/bin/env node
// Prints NLS folders for the shell installers:  node install/lib/paths.mjs home|assets|videos
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import { nlsAssets, nlsHome } from './common.mjs'

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const what = process.argv[2] ?? 'home'
  const out = { home: nlsHome(), assets: nlsAssets(), videos: path.join(nlsHome(), 'Videos') }[what]
  if (!out) process.exit(2)
  process.stdout.write(out)
}
