export interface BotVersionPolicy {
  latest: string
  minimum: string
  downloadUrl: string | null
}

export type BotVersionStatus = 'unknown' | 'current' | 'update_available' | 'unsupported'

function parseVersion(version: string | null | undefined): number[] | null {
  if (!version) return null

  const normalized = version.trim().replace(/^v/i, '')
  const match = normalized.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/)
  if (!match) return null

  return [
    Number(match[1] || 0),
    Number(match[2] || 0),
    Number(match[3] || 0),
  ]
}

export function compareVersions(left: string | null | undefined, right: string | null | undefined): number | null {
  const leftParts = parseVersion(left)
  const rightParts = parseVersion(right)

  if (!leftParts || !rightParts) return null

  for (let i = 0; i < 3; i += 1) {
    if (leftParts[i] > rightParts[i]) return 1
    if (leftParts[i] < rightParts[i]) return -1
  }

  return 0
}

export function getBotVersionPolicy(): BotVersionPolicy {
  const latest = process.env.LATEST_BOT_VERSION || process.env.BOT_LATEST_VERSION || '1.0.0'
  const minimum = process.env.MIN_BOT_VERSION || process.env.BOT_MIN_VERSION || latest
  const downloadUrl = process.env.BOT_DOWNLOAD_URL || null

  return { latest, minimum, downloadUrl }
}

export function getBotVersionStatus(
  currentVersion: string | null | undefined,
  policy: BotVersionPolicy = getBotVersionPolicy()
): BotVersionStatus {
  if (!currentVersion) return 'unknown'

  const minimumComparison = compareVersions(currentVersion, policy.minimum)
  if (minimumComparison !== null && minimumComparison < 0) return 'unsupported'

  const latestComparison = compareVersions(currentVersion, policy.latest)
  if (latestComparison !== null && latestComparison < 0) return 'update_available'

  if (latestComparison === null) return 'unknown'

  return 'current'
}
