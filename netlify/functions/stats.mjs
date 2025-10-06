import { getSupabase } from './_shared/supabaseClient.mjs'

export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }
  try {
    const supabase = getSupabase()

    const [{ data: available, error: errA }, { data: totals, error: errT }] = await Promise.all([
      supabase.from('codes').select('id, uses, max_uses').eq('is_valid', true),
      supabase.from('codes').select('uses, max_uses')
    ])

    if (errA) throw errA
    if (errT) throw errT

    const availableCount = (available || []).filter(c => c.uses < c.max_uses).length
    const totalDonations = totals?.length || 0
    const totalUses = (totals || []).reduce((s, c) => s + (c.uses || 0), 0)
    const totalCapacity = (totals || []).reduce((s, c) => s + (c.max_uses || 0), 0)
    const successRate = totalCapacity > 0 ? Math.round((totalUses / totalCapacity) * 100) : 0

    // very simple simulated users online for now
    const usersOnline = Math.floor(Math.random() * 100) + 1000

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availableCount, totalDonations, successRate, usersOnline })
    }
  } catch (e) {
    return { statusCode: 500, body: e.message }
  }
}
