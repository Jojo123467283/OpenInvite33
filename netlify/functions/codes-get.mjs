import { getSupabase, getClientIp } from './_shared/supabaseClient.mjs'

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }
  try {
    const supabase = getSupabase()
    const ip = getClientIp(event)

    // Fetch a small pool of available codes
    const { data: codes, error } = await supabase
      .from('codes')
      .select('id, value, uses, max_uses, donor_trust, created_at')
      .eq('is_valid', true)
      .lt('uses', 4) // assuming default max_uses = 4
      .order('uses', { ascending: true })
      .limit(50)

    if (error) throw error
    if (!codes || codes.length === 0) {
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: null, message: 'No codes available right now.' })
      }
    }

    // Score codes
    const pick = (codes) => {
      let best = null
      let bestScore = -1
      for (const c of codes) {
        const usageFrac = c.max_uses > 0 ? (c.uses / c.max_uses) : 1
        const usageScore = 1 - usageFrac // prefer fewer used
        const trustNorm = Math.max(0, Math.min(1, (c.donor_trust || 1) / 5))
        const score = 0.6 * usageScore + 0.4 * trustNorm
        if (score > bestScore) { best = c; bestScore = score }
      }
      return best
    }

    const selected = pick(codes)

    if (!selected) {
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: null }) }
    }

    // Atomically increment uses; if reaches max, mark invalid
    const newUses = selected.uses + 1
    const shouldInvalidate = newUses >= selected.max_uses

    const { error: updErr } = await supabase
      .from('codes')
      .update({
        uses: newUses,
        last_used_at: new Date().toISOString(),
        is_valid: shouldInvalidate ? false : true
      })
      .eq('id', selected.id)
      .eq('is_valid', true)

    if (updErr) throw updErr

    // Optionally log request
    await supabase.from('requests').insert({
      ip_hash: ip,
      code_id: selected.id,
      created_at: new Date().toISOString(),
      action: 'get'
    }).catch(() => {})

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: selected.value })
    }
  } catch (e) {
    return { statusCode: 500, body: e.message }
  }
}
