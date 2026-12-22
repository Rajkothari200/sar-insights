import { createHash } from 'node:crypto'

// Pin the reviewed synthetic input including quality examples, before Vite embeds any data.
const demoDigest = 'c68f944cd6f0ed66598cea0954f0fc33b547c900a00f83912667ae44d2580012'

export function verifyPublicInputs(fixture: string, assets: string[]) {
  const digest = createHash('sha256').update(fixture.replaceAll('\r\n', '\n')).digest('hex')
  if (digest !== demoDigest) throw new Error('Unexpected public dataset. Review the synthetic generator and fixture before release.')
  if (assets.length !== 1 || assets[0] !== 'favicon.png') throw new Error('Unexpected public files. Only the reviewed favicon can be copied.')
}
