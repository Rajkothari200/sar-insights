import type { Bundle } from './data'

// Reviewers receive the approved file privately. Only this verified snapshot is accepted.
const expectedDigest = 'c48a62511f9d1f629c2dd84c0bc43bfeefbb23529ceb520061add669446c9fe1'

export async function readAssessment(file: File): Promise<Bundle> {
  if (file.size > 5_000_000) throw new Error('Assessment file is too large.')
  const bytes = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('')
  if (hex !== expectedDigest) throw new Error('Choose the original SAR-Insights-Assessment.json attachment.')
  return JSON.parse(new TextDecoder().decode(bytes)) as Bundle
}
