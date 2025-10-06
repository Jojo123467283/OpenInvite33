import { getSupabase, getClientIp } from './_shared/supabaseClient.mjs'

function validateCodeFormat(code) {
  return typeof code === 'string' && code.length >= 8 && /^[A-Za-z0-9-_]+$/.test(code)
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }
  try {
    const { code } = JSON.parse(event.body || '{}')
    if (!validateCodeFormat(code)) {
      return { statusCode: 400, body: 'Invalid code format' }
    }

    const supabase = getSupabase()
    const ip = getClientIp(event)

    // Check duplicate
    const { data: existing, error: selErr } = await supabase
      .from('codes')
      .select('id')
      .eq('value', code)
      .limit(1)
      .maybeSingle()
    if (selErr) throw selErr
    if (existing) {
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, message: 'Code already exists' }) }
    }

    const { error: insErr } = await supabase.from('codes').insert({
      value: code,
      uses: 0,
      max_uses: 4,
      donor_trust: 1.0,
      is_valid: true,
      created_at: new Date().toISOString(),
    })
    if (insErr) throw insErr

    await supabase.from('requests').insert({
      ip_hash: ip,
      created_at: new Date().toISOString(),
      action: 'donate'
    }).catch(() => {})

    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) }
  } catch (e) {
    return { statusCode: 500, body: e.message }
  }
}
