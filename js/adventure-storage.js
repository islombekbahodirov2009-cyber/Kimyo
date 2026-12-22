"use strict";

/* ============================================================
   O‘KJ — js/adventure-storage.js
   «Kimyoviy Sarguzasht»: Supabase `adventure_progress` bilan ishlash
   ============================================================ */

window.OKJAdventureStorage = (function () {
  const FALLBACK_KEY = "okj_adventure_progress_fallback_v1";

  function getClient(overrideSb = null) {
    if (overrideSb) return overrideSb;
    if (window.sb) return window.sb;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      return window.supabase.createClient(
        "https://pepjxxaqptamrznyrpzv.supabase.co",
        "sb_publishable_8imQOI51iY2Arlhe61shhQ_5OTsBs6m"
      );
    }
    return null;
  }

  async function getCurrentUser(sb) {
    if (!sb || !sb.auth) return null;
    try {
      const { data, error } = await sb.auth.getUser();
      if (error || !data?.user) return null;
      return data.user;
    } catch (_e) {
      return null;
    }
  }

  function normalizeCompletedRooms(val) {
    if (Array.isArray(val)) return [...new Set(val.map(String))];
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? [...new Set(parsed.map(String))] : [];
      } catch (_e) {
        return [];
      }
    }
    return [];
  }

  function readFallback(userId = "guest") {
    try {
      const raw = localStorage.getItem(`${FALLBACK_KEY}_${userId}`);
      if (!raw) {
        return {
          current_room_id: "room_1_nacl",
          completed_rooms: [],
          updated_at: null
        };
      }
      const parsed = JSON.parse(raw);
      return {
        current_room_id: parsed.current_room_id || "room_1_nacl",
        completed_rooms: normalizeCompletedRooms(parsed.completed_rooms),
        updated_at: parsed.updated_at || null
      };
    } catch (_e) {
      return {
        current_room_id: "room_1_nacl",
        completed_rooms: [],
        updated_at: null
      };
    }
  }

  function writeFallback(userId = "guest", state) {
    try {
      localStorage.setItem(`${FALLBACK_KEY}_${userId}`, JSON.stringify(state));
    } catch (_e) {}
  }

  /**
   * Foydalanuvchining saqlangan sarguzasht jarayonini yuklaydi.
   */
  async function loadProgress(overrideSb = null) {
    const sb = getClient(overrideSb);
    const user = await getCurrentUser(sb);

    if (!sb || !user) {
      return readFallback(user?.id || "guest");
    }

    try {
      const { data, error } = await sb
        .from("adventure_progress")
        .select("id, user_id, current_room_id, completed_rooms, updated_at")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) {
        return readFallback(user.id);
      }

      if (!data) {
        const initial = {
          user_id: user.id,
          current_room_id: "room_1_nacl",
          completed_rooms: [],
          updated_at: new Date().toISOString()
        };
        const { data: inserted } = await sb
          .from("adventure_progress")
          .upsert(initial, { onConflict: "user_id" })
          .select("current_room_id, completed_rooms, updated_at")
          .maybeSingle();

        const resolved = {
          current_room_id: inserted?.current_room_id || "room_1_nacl",
          completed_rooms: normalizeCompletedRooms(inserted?.completed_rooms),
          updated_at: inserted?.updated_at || initial.updated_at
        };
        writeFallback(user.id, resolved);
        return resolved;
      }

      const resolved = {
        current_room_id: data.current_room_id || "room_1_nacl",
        completed_rooms: normalizeCompletedRooms(data.completed_rooms),
        updated_at: data.updated_at || null
      };
      writeFallback(user.id, resolved);
      return resolved;
    } catch (_e) {
      return readFallback(user.id);
    }
  }

  /**
   * Topshiriq muvaffaqiyatli yakunlanganda `completed_rooms`, `current_room_id` va `updated_at` ni saqlaydi.
   */
  async function markRoomCompleted(completedRoomId, nextRoomId, overrideSb = null) {
    const sb = getClient(overrideSb);
    const user = await getCurrentUser(sb);
    const current = await loadProgress(sb);

    const completedSet = new Set(normalizeCompletedRooms(current.completed_rooms));
    completedSet.add(String(completedRoomId));

    const updatedState = {
      current_room_id: nextRoomId || current.current_room_id || "room_2",
      completed_rooms: Array.from(completedSet),
      updated_at: new Date().toISOString()
    };

    writeFallback(user?.id || "guest", updatedState);

    if (!sb || !user) {
      return { savedRemote: false, state: updatedState };
    }

    try {
      const { error } = await sb
        .from("adventure_progress")
        .upsert(
          {
            user_id: user.id,
            current_room_id: updatedState.current_room_id,
            completed_rooms: updatedState.completed_rooms,
            updated_at: updatedState.updated_at
          },
          { onConflict: "user_id" }
        );

      if (error) {
        return { savedRemote: false, state: updatedState, error };
      }

      return { savedRemote: true, state: updatedState };
    } catch (error) {
      return { savedRemote: false, state: updatedState, error };
    }
  }

  return {
    loadProgress,
    markRoomCompleted
  };
})();
