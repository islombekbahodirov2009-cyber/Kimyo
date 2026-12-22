/* OʻKJ — oʻyin: Supabase bilan aloqa.
 * Mavjud Supabase mijozi (app.js dagi `sb`) tashqaridan beriladi; URL va kalit bu yerda takrorlanmaydi.
 * Barcha baho hisoblari serverdagi funksiyalar (sql/game_backend.sql) orqali bajariladi.
 */

/** Foydalanuvchining jami bahosi (game_stats RPC). Xato boʻlsa null qaytaradi. */
export async function fetchTotalScore(supabase) {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.rpc("game_stats");
    if (error) return null;
    const score = data?.total?.score;
    return Number.isFinite(score) ? score : null;
  } catch {
    return null;
  }
}
