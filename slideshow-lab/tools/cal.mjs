import { readFileSync, writeFileSync } from 'node:fs'
import { renderSlide } from '../render.mjs'
const [out, photo] = process.argv.slice(2)
writeFileSync(out, (await renderSlide('„Warum arbeitest du so\nviel du bist noch so jung?“', readFileSync(photo), { size: 'm', y: 0.43 }, { faces: [] })).png)
