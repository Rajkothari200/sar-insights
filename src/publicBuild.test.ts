import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { Bundle } from './data'
import demo from '../data/demo.json'
import { verifyPublicInputs } from '../scripts/publicBuild'

it('only accepts the reviewed demo including all audit examples and the public file list', () => {
  // Exercise the real JSON type instead of trusting the virtual module declaration.
  const bundle: Bundle = demo
  expect(bundle.demo).toBe(true)
  const fixture = readFileSync('data/demo.json', 'utf8')
  const files = ['favicon.png']
  expect(() => verifyPublicInputs(fixture, files)).not.toThrow()
  expect(() => verifyPublicInputs(fixture.replace('Demo account 1', 'Changed account'), files)).toThrow('Unexpected public dataset')
  expect(() => verifyPublicInputs(fixture, [...files, 'audit.csv'])).toThrow('Unexpected public files')
})
