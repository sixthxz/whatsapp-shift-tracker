import { NextResponse } from 'next/server'

/**
 * Este endpoint ya no tiene uso activo.
 *
 * El refresh de configuración del bot ocurre directamente:
 * dashboard → POST {BOT_URL}/refresh (servidor Express del bot)
 *
 * Se mantiene para compatibilidad en caso de que algún cliente
 * lo esté llamando, pero no realiza ninguna acción.
 */
export async function POST() {
  return NextResponse.json({ ok: true })
}