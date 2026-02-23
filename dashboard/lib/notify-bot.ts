/**
 * Notifica al bot que invalide su cache de configuración.
 *
 * Llama directamente al servidor HTTP del bot (Express).
 * Solo opera si BOT_URL está definido en las variables de entorno.
 *
 * - En desarrollo local: BOT_URL no está definido → silencioso
 * - En producción (VPS / Fly.io): BOT_URL apunta al bot → refresh inmediato
 *
 * Nunca lanza excepciones — si el bot no está disponible el dashboard
 * continúa funcionando normalmente.
 */
export async function notifyBotConfigUpdate(): Promise<void> {
  const botUrl = process.env.BOT_URL
  if (!botUrl) return

  const apiKey = process.env.BOT_API_KEY || 'default-bot-key-change-me'

  try {
    await fetch(`${botUrl}/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
    })
  } catch {
    // No crítico — el bot seguirá con cache hasta el próximo reinicio
  }
}