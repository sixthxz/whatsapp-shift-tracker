import { NextResponse } from 'next/server'
import { authenticateBotRequest } from '@/lib/bot-auth'
import { getBotVersionPolicy, getBotVersionStatus } from '@/lib/bot-version'

export async function GET(request: Request) {
  try {
    const auth = await authenticateBotRequest(request)

    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status })
    }

    if (auth.legacy) {
      return NextResponse.json({ error: 'Version check requiere BOT_INSTANCE_TOKEN' }, { status: 403 })
    }

    const current = request.headers.get('x-bot-version') || null
    const policy = getBotVersionPolicy()
    const status = getBotVersionStatus(current, policy)

    return NextResponse.json({
      current,
      latest: policy.latest,
      minimum: policy.minimum,
      downloadUrl: policy.downloadUrl,
      status,
      updateAvailable: status === 'update_available' || status === 'unsupported',
      unsupported: status === 'unsupported',
      checkedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[bot/version] error:', error)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
