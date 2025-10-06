import { createClient } from '@supabase/supabase-js'

export function getSupabase() {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment')
  }
  return createClient(url, key, {
    auth: { persistSession: false },
  })
}

export function getClientIp(event) {
  // Try common headers set by Netlify/Proxies
  const hdr = event.headers || {}
  return (
    hdr['x-nf-client-connection-ip'] ||
    hdr['x-forwarded-for']?.split(',')[0]?.trim() ||
    hdr['client-ip'] ||
    hdr['x-real-ip'] ||
    '0.0.0.0'
  )
}
