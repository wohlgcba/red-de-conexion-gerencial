import { useCallback, useEffect, useRef, useState } from 'react'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { getMyNotifications, readMyNotifications } from '../services/notifications'
import { supabase } from '../lib/supabase'
import type { Notifications } from '../services/notifications'

export function useNotifications() {
  const [data, setData] = useState<Notifications>({ items: [], unreadCount: 0 })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const lifecycle = useRef({ mounted: false, request: 0, writing: false })
  const refresh = useCallback(async () => {
    const active = lifecycle.current
    const request = ++active.request
    try { const result = await getMyNotifications(); if (active.mounted && active.request === request) { setData(result); setError('') } }
    catch { if (active.mounted && active.request === request) setError('No pudimos cargar las notificaciones.') }
    finally { if (active.mounted && active.request === request) setLoading(false) }
  }, [])
  useEffect(() => {
    const active = lifecycle.current; active.mounted = true
    const timer = window.setTimeout(() => void refresh(), 0)
    const interval = window.setInterval(() => { if (!document.hidden && !active.writing) void refresh() }, 60000)
    return () => { active.mounted = false; active.request++; window.clearTimeout(timer); window.clearInterval(interval) }
  }, [refresh])
  // Al volver a la pestaña se consultan los avisos sin esperar al próximo intervalo.
  useEffect(() => {
    const onVisible = () => { if (!document.hidden && !lifecycle.current.writing) void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])
  // Tiempo real (supabase/rcg_notifications_realtime.sql). Si la migración no está aplicada, el canal no recibe
  // mensajes y la consulta periódica sigue funcionando igual.
  useEffect(() => {
    const client = supabase
    if (!client) return
    let channel: RealtimeChannel | null = null
    let cancelled = false
    void (async () => {
      try {
        const { data } = await client.auth.getSession()
        const userId = data.session?.user.id
        if (!userId || cancelled) return
        await client.realtime.setAuth()
        if (cancelled) return
        channel = client.channel(`rcg-notifications:${userId}`, { config: { private: true } })
          .on('broadcast', { event: 'notification' }, () => { if (!lifecycle.current.writing) void refresh() })
          .subscribe()
      } catch { /* Sin Realtime se mantiene la consulta periódica. */ }
    })()
    return () => { cancelled = true; if (channel) void client.removeChannel(channel) }
  }, [refresh])
  const markRead = async (id?: string) => {
    const active = lifecycle.current
    if (active.writing) return
    active.writing = true; setBusy(true)
    try { await readMyNotifications(id); if (active.mounted) await refresh() }
    catch { if (active.mounted) setError('No pudimos marcar el aviso como leído. Reintentá.') }
    finally { active.writing = false; if (active.mounted) setBusy(false) }
  }
  return { ...data, error, loading, busy, refresh, markRead }
}
