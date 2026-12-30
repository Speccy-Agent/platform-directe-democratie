import { toast } from 'sonner'

/**
 * Helpers om fouten van de ComMotie-API bruikbaar te maken in de UI.
 *
 * De API geeft bij geweigerde writes HTTP 403 met een body als
 * {"data": null, "error": {"message": "Nederlandse tekst"}}. De adapter zet
 * dit al om in error.message (als string), maar we blijven defensief zodat
 * er nooit "[object Object]" in een toast terechtkomt.
 */

export const getErrorMessage = (error: unknown, fallback = 'Er ging iets mis'): string => {
  if (!error) return fallback
  if (typeof error === 'string') return error.trim() || fallback
  if (typeof error !== 'object') return fallback

  const err = error as Record<string, unknown>
  const raw = err.message ?? err.error

  if (typeof raw === 'string' && raw.trim()) return raw.trim()
  if (raw && typeof raw === 'object') {
    const nested = (raw as Record<string, unknown>).message
    if (typeof nested === 'string' && nested.trim()) return nested.trim()
  }

  return fallback
}

/** HTTP-status van de mislukte request, indien bekend (403, 409, ...). */
export const getErrorStatus = (error: unknown): number | undefined => {
  if (!error || typeof error !== 'object') return undefined

  const err = error as Record<string, unknown>
  if (typeof err.status === 'number') return err.status
  if (typeof err.code === 'string' && /^\d+$/.test(err.code)) return Number(err.code)
  return undefined
}

/**
 * Toont de foutmelding van de server (als die er is) en anders een
 * generiek alternatief. De servermelding krijgt altijd voorrang.
 */
export const showErrorToast = (error: unknown, fallback: string) => {
  toast.error(getErrorMessage(error, fallback))
}
