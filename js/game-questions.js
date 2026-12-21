"use strict";

/* ============================================================
   O‘KJ — js/game-questions.js
   3 ta uy uchun topshiriqlar, taymer, KaTeX va baholash interfeysi
   ============================================================ */

window.OKJQuestions = (function () {
  const HOUSE_META = {
    problems: {
      title: "Masalalar uyi",
      badge: "Kimyoviy masalalar",
      defaultSeconds: 180
    },
    theory: {
      title: "Nazariya uyi",
      badge: "Nazariy savollar (3 baho)",
      defaultSeconds: 90
    },
    reactions: {
      title: "Reaksiyalar uyi",
      badge: "Kimyoviy reaksiyalar (3 baho)",
      defaultSeconds: 150
    }
  };

  function getMaxScoreForQuestion(houseType, difficulty) {
    if (houseType === "problems") {
      const lvl = Number(difficulty) || 1;
      if (lvl === 1) return 5;
      if (lvl === 2) return 7;
      if (lvl >= 3) return 10;
      return 5;
    }
    if (houseType === "theory" || houseType === "reactions") {
      return 3;
    }
    return 3;
  }

  function formatDuration(totalSec) {
    const s = Math.max(0, Math.floor(Number(totalSec) || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function normalizeText(val) {
    return String(val || "")
      .trim()
      .toLowerCase()
      .replace(/,/g, ".")
      .replace(/\s+/g, " ");
  }

  function extractLeadingNumber(str) {
    const match = normalizeText(str).match(/^[-+]?\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : NaN;
  }

  function isAnswerCorrect(userAnswer, correctAnswer, timedOut) {
    if (timedOut) return false;
    const u = normalizeText(userAnswer);
    const c = normalizeText(correctAnswer);
    if (!u || !c) return false;
    if (u === c) return true;

    const numU = Number(u);
    const numC = Number(c);
    if (Number.isFinite(numU) && Number.isFinite(numC)) {
      return Math.abs(numU - numC) < 1e-4;
    }

    const leadU = extractLeadingNumber(u);
    const leadC = extractLeadingNumber(c);
    if (Number.isFinite(leadU) && Number.isFinite(leadC)) {
      return Math.abs(leadU - leadC) < 1e-4;
    }

    return false;
  }

  function renderMathInElement(el) {
    if (!el) return;
    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(el, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "\\[", right: "\\]", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false }
          ],
          throwOnError: false
        });
      } catch (_err) {}
    }
  }

  class QuestionSessionManager {
    constructor(options) {
      this.sb = options.sb;
      this.overlay = options.overlayEl;
      this.card = options.cardEl;
      this.onScoreUpdated = options.onScoreUpdated || function () {};
      this.onClose = options.onClose || function () {};

      this.currentHouse = null;
      this.currentQuestion = null;
      this.currentSessionId = null;
      this.expiresAtMs = 0;
      this.durationSec = 120;
      this.timerInterval = null;
      this.isSubmitting = false;
      this.usedQuestionIds = new Set();

      this._bindEvents();
    }

    _bindEvents() {
      if (!this.overlay) return;
      this.overlay.addEventListener("click", (e) => {
        if (e.target === this.overlay) {
          this.close();
        }
      });
    }

    openHouse(houseType) {
      this.clearTimer();
      this.currentHouse = houseType;
      this.currentQuestion = null;
      this.currentSessionId = null;
      this.isSubmitting = false;

      if (!this.overlay || !this.card) return;
      this.overlay.classList.remove("hidden");

      const meta = HOUSE_META[houseType] || { title: "Topshiriq", badge: "" };

      if (houseType === "problems") {
        this._renderDifficultyPicker(meta);
      } else {
        this._loadAndStartQuestion(houseType, null);
      }
    }

    close() {
      this.clearTimer();
      this.isSubmitting = false;
      if (this.overlay) {
        this.overlay.classList.add("hidden");
      }
      if (this.card) {
        this.card.innerHTML = "";
      }
      this.onClose(this.currentHouse);
    }

    clearTimer() {
      if (this.timerInterval) {
        clearInterval(this.timerInterval);
        this.timerInterval = null;
      }
    }

    _renderDifficultyPicker(meta) {
      this.card.innerHTML = `
        <div class="okj-modal-header">
          <div>
            <span class="eyebrow">${meta.badge}</span>
            <h3 style="margin:4px 0 0;">${meta.title} — Darajani tanlang</h3>
          </div>
          <button type="button" class="btn small secondary" data-action="close-modal">Chiqish</button>
        </div>
        <p class="muted">
          Masalalar uyi qiyinlik darajalariga bo‘linadi. Har bir daraja uchun aniq baho belgilangan:
        </p>
        <div class="okj-level-grid">
          <button type="button" class="okj-level-card" data-diff="1">
            <strong>1-daraja</strong>
            <span>Boshlang‘ich</span>
            <div style="margin-top:8px;font-weight:900;color:var(--primary);">5 baho</div>
          </button>
          <button type="button" class="okj-level-card" data-diff="2">
            <strong>2-daraja</strong>
            <span>O‘rta</span>
            <div style="margin-top:8px;font-weight:900;color:var(--primary);">7 baho</div>
          </button>
          <button type="button" class="okj-level-card" data-diff="3">
            <strong>3-daraja</strong>
            <span>Murakkab</span>
            <div style="margin-top:8px;font-weight:900;color:var(--primary);">10 baho</div>
          </button>
        </div>
      `;

      this.card.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => this.close());
      this.card.querySelectorAll("[data-diff]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const diff = Number(btn.dataset.diff);
          this._loadAndStartQuestion("problems", diff);
        });
      });
    }

    async _fetchQuestionFromSupabase(houseType, difficulty) {
      if (!this.sb) {
        throw new Error("Supabase ulanishi topilmadi.");
      }

      const candidateTypes =
        houseType === "problems"
          ? ["problems", "calculation"]
          : houseType === "reactions"
          ? ["reactions", "reaction"]
          : ["theory"];

      let query = this.sb
        .from("questions")
        .select("*")
        .eq("is_active", true)
        .in("question_type", candidateTypes);

      if (houseType === "problems" && difficulty) {
        query = query.eq("difficulty", difficulty);
      }

      const { data, error } = await query;
      if (error) {
        throw new Error("Savollarni olishda xatolik: " + error.message);
      }

      const list = Array.isArray(data) ? data : [];
      if (!list.length) return null;

      let unused = list.filter((q) => !this.usedQuestionIds.has(q.id));
      if (!unused.length) {
        list.forEach((q) => this.usedQuestionIds.delete(q.id));
        unused = list;
      }

      return unused[Math.floor(Math.random() * unused.length)];
    }

    async _loadAndStartQuestion(houseType, difficulty) {
      const meta = HOUSE_META[houseType] || { title: "Topshiriq", badge: "", defaultSeconds: 120 };
      this.card.innerHTML = `
        <div class="okj-modal-header">
          <h3>${meta.title}</h3>
          <button type="button" class="btn small secondary" data-action="close-modal">Chiqish</button>
        </div>
        <p class="muted">Topshiriq yuklanmoqda...</p>
      `;
      this.card.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => this.close());

      try {
        const question = await this._fetchQuestionFromSupabase(houseType, difficulty);
        if (!question) {
          this.card.innerHTML = `
            <div class="okj-modal-header">
              <h3>${meta.title}</h3>
              <button type="button" class="btn small secondary" data-action="close-modal">Chiqish</button>
            </div>
            <p class="msg wn">Hozircha bu bo‘lim/darajada faol savollar topilmadi.</p>
            ${
              houseType === "problems"
                ? '<button type="button" class="btn secondary" data-action="back-levels">Darajalarga qaytish</button>'
                : ""
            }
          `;
          this.card.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => this.close());
          this.card.querySelector('[data-action="back-levels"]')?.addEventListener("click", () => this.openHouse("problems"));
          return;
        }

        this.currentQuestion = question;
        this.usedQuestionIds.add(question.id);

        const maxScore = getMaxScoreForQuestion(houseType, question.difficulty);
        const durationSec =
          Number(question.time_limit_sec) ||
          Number(question.duration_sec) ||
          meta.defaultSeconds;
        this.durationSec = durationSec;

        let sessionId = null;
        let expiresAtMs = Date.now() + durationSec * 1000;

        const { data: sessData, error: sessErr } = await this.sb.rpc("start_game_question", {
          p_question_id: question.id,
          p_house_type: houseType,
          p_duration_sec: durationSec
        });

        if (sessErr) {
          console.warn("start_game_question RPC ogohlantirish:", sessErr.message);
        } else if (sessData) {
          sessionId = sessData.session_id || null;
          if (sessData.expires_at) {
            const parsedExp = Date.parse(sessData.expires_at);
            if (!Number.isNaN(parsedExp)) expiresAtMs = parsedExp;
          }
        }

        this.currentSessionId = sessionId;
        this.expiresAtMs = expiresAtMs;

        await this._renderQuestionView(question, maxScore);
        this._startTimerLoop();
      } catch (err) {
        this.card.innerHTML = `
          <div class="okj-modal-header">
            <h3>Xatolik</h3>
            <button type="button" class="btn small secondary" data-action="close-modal">Yopish</button>
          </div>
          <p class="msg er">${this._escapeHtml(err.message || "Noma’lum xatolik yuz berdi.")}</p>
        `;
        this.card.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => this.close());
      }
    }

    async _renderQuestionView(question, maxScore) {
      const meta = HOUSE_META[this.currentHouse] || { title: "Topshiriq" };
      const levelLabel =
        this.currentHouse === "problems" ? ` · ${question.difficulty || 1}-daraja` : "";
      const topicLabel = question.topic ? ` · Mavzu: ${question.topic}` : "";

      let options = [];
      if (this.currentHouse === "theory" || question.format === "mcq") {
        const { data: opts } = await this.sb
          .from("question_options")
          .select("option_text, position")
          .eq("question_id", question.id)
          .order("position", { ascending: true });
        options = Array.isArray(opts) ? opts : [];
      }

      const isChoice = options.length > 0;
      const isReaction = this.currentHouse === "reactions";

      let inputHtml = "";
      if (isChoice) {
        inputHtml =
          `<div id="okj-options-list">` +
          options
            .map(
              (opt, idx) => `
              <button type="button" class="okj-option-btn" data-answer="${this._escapeAttr(opt.option_text)}">
                <span class="okj-key-badge">${String.fromCharCode(65 + idx)}</span>
                <span>${this._escapeHtml(opt.option_text)}</span>
              </button>`
            )
            .join("") +
          `</div>`;
      } else if (isReaction) {
        inputHtml = `
          <form id="okj-answer-form">
            <label for="okj-ans-input">Reaksiya javobi / koeffitsiyentlar / mahsulot / tur:</label>
            <input id="okj-ans-input" type="text" autocomplete="off" placeholder="Masalan: 2, 1, 2 yoki oksidlanish-qaytarilish..." required>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
              <button type="submit" class="btn" id="okj-submit-btn">Javobni topshirish</button>
            </div>
          </form>
        `;
      } else {
        inputHtml = `
          <form id="okj-answer-form">
            <label for="okj-ans-input">Yakuniy javobni kiriting:</label>
            <input id="okj-ans-input" type="text" autocomplete="off" placeholder="Masalan: 0.25 mol yoki 12.5" required>
            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
              <button type="submit" class="btn" id="okj-submit-btn">Javobni topshirish</button>
            </div>
          </form>
        `;
      }

      this.card.innerHTML = `
        <div class="okj-modal-header">
          <div>
            <span class="eyebrow">${this._escapeHtml(meta.title + levelLabel + topicLabel)}</span>
            <div style="font-size:0.85rem;font-weight:800;color:var(--primary);margin-top:2px;">
              Maksimal baho: ${maxScore} baho
            </div>
          </div>
          <button type="button" class="btn small secondary" data-action="close-modal">Chiqish</button>
        </div>

        <div class="okj-timer-wrap">
          <div class="okj-timer-bar">
            <div id="okj-timer-fill" class="okj-timer-fill"></div>
          </div>
          <span id="okj-timer-text" class="okj-timer-text">${formatDuration(this.durationSec)}</span>
        </div>

        <div id="okj-question-prompt" style="font-size:1.08rem;font-weight:650;line-height:1.65;margin-bottom:16px;">
          ${this._escapeHtml(question.question_text || "")}
        </div>

        <div id="okj-answer-area">${inputHtml}</div>
        <div id="okj-result-area"></div>
      `;

      renderMathInElement(this.card);

      this.card.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => this.close());

      if (isChoice) {
        this.card.querySelectorAll(".okj-option-btn").forEach((btn) => {
          btn.addEventListener("click", () => {
            this.submitAnswer(btn.dataset.answer || "");
          });
        });
      } else {
        const form = this.card.querySelector("#okj-answer-form");
        const input = this.card.querySelector("#okj-ans-input");
        form?.addEventListener("submit", (e) => {
          e.preventDefault();
          if (!input || !input.value.trim()) return;
          this.submitAnswer(input.value.trim());
        });
      }
    }

    _startTimerLoop() {
      this.clearTimer();
      const fillEl = this.card?.querySelector("#okj-timer-fill");
      const textEl = this.card?.querySelector("#okj-timer-text");

      const tick = () => {
        const remMs = Math.max(0, this.expiresAtMs - Date.now());
        const remSec = Math.ceil(remMs / 1000);
        const pct = Math.max(0, Math.min(100, (remMs / (this.durationSec * 1000)) * 100));

        if (textEl) textEl.textContent = formatDuration(remSec);
        if (fillEl) {
          fillEl.style.width = `${pct}%`;
          fillEl.classList.toggle("warning", pct <= 40 && pct > 15);
          fillEl.classList.toggle("danger", pct <= 15);
        }

        if (remMs <= 0) {
          this.clearTimer();
          if (!this.isSubmitting && this.currentQuestion) {
            this.submitAnswer("", true);
          }
        }
      };

      tick();
      this.timerInterval = setInterval(tick, 250);
    }

    async submitAnswer(userAnswer, timedOut = false) {
      if (this.isSubmitting || !this.currentQuestion) return;
      this.isSubmitting = true;
      this.clearTimer();

      this.card.querySelectorAll("button, input").forEach((el) => {
        el.disabled = true;
      });

      const question = this.currentQuestion;
      const maxScore = getMaxScoreForQuestion(this.currentHouse, question.difficulty);
      const elapsedSec = Math.max(
        1,
        Math.min(
          this.durationSec,
          this.durationSec - Math.max(0, Math.ceil((this.expiresAtMs - Date.now()) / 1000))
        )
      );

      let resultPayload = null;
      let saveWarning = "";

      // 1) Server RPC orqali tekshirish va saqlash
      if (this.currentSessionId && this.sb) {
        const { data, error } = await this.sb.rpc("submit_game_answer", {
          p_session_id: this.currentSessionId,
          p_user_answer: userAnswer
        });
        if (!error && data) {
          resultPayload = data;
        } else if (error) {
          console.warn("submit_game_answer RPC xatosi:", error.message);
        }
      }

      // 2) Fallback: kalit javob bilan tekshirib game_attempts ga yozish
      if (!resultPayload) {
        const { data: keyRow } = await this.sb
          .from("question_answer_keys")
          .select("correct_answer, explanation")
          .eq("question_id", question.id)
          .maybeSingle();

        const correctStr = keyRow?.correct_answer || "";
        const isCorrect = isAnswerCorrect(userAnswer, correctStr, timedOut);
        const earned = isCorrect ? maxScore : 0;

        const { data: userRes } = await this.sb.auth.getUser();
        const uid = userRes?.user?.id;
        if (uid) {
          const { error: insErr } = await this.sb.from("game_attempts").insert({
            user_id: uid,
            question_id: question.id,
            house_type: this.currentHouse,
            topic: question.topic || "Umumiy",
            difficulty: question.difficulty || null,
            user_answer: userAnswer || "(Vaqt tugadi)",
            is_correct: isCorrect,
            score_earned: earned,
            max_score: maxScore,
            time_spent_sec: elapsedSec
          });
          if (insErr) {
            saveWarning = "Bazaga saqlanmadi: " + insErr.message;
            console.error("game_attempts insert xatosi:", insErr);
          }
        } else {
          saveWarning = "Foydalanuvchi sessiyasi topilmadi, natija bazaga yozilmadi.";
        }

        resultPayload = {
          is_correct: isCorrect,
          is_expired: timedOut,
          score_earned: earned,
          max_score: maxScore,
          time_spent_sec: elapsedSec,
          correct_answer: correctStr,
          explanation: keyRow?.explanation || "Izoh kiritilmagan.",
          warning: saveWarning
        };
      }

      if (Number(resultPayload.score_earned) > 0) {
        this.onScoreUpdated(Number(resultPayload.score_earned));
      }

      this._renderResultView(resultPayload);
    }

    _renderResultView(res) {
      const resultArea = this.card?.querySelector("#okj-result-area");
      if (!resultArea) return;

      const isCorrect = Boolean(res.is_correct);
      const earned = Number(res.score_earned) || 0;
      const maxScore = Number(res.max_score) || 0;
      const spent = Number(res.time_spent_sec) || 0;

      const statusTitle = res.is_expired
        ? "Vaqt tugadi!"
        : isCorrect
        ? "To‘g‘ri javob!"
        : "Noto‘g‘ri javob";

      const warningHtml = res.warning
        ? `<p class="msg er" style="margin-top:8px;">${this._escapeHtml(res.warning)}</p>`
        : "";

      resultArea.innerHTML = `
        <div class="okj-result-box ${isCorrect ? "correct" : "incorrect"}">
          <h4 style="margin:0 0 8px;font-size:1.12rem;">${statusTitle}</h4>
          <p style="margin:4px 0;"><strong>Olingan baho:</strong> ${earned} / ${maxScore} baho</p>
          <p style="margin:4px 0;"><strong>Sarflangan vaqt:</strong> ${spent} soniya</p>
          <p style="margin:8px 0 4px;"><strong>To‘g‘ri javob:</strong> ${this._escapeHtml(res.correct_answer || "—")}</p>
          <p style="margin:4px 0;"><strong>Tahlil va izoh:</strong> ${this._escapeHtml(res.explanation || "Izoh mavjud emas.")}</p>
          ${warningHtml}
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;">
          <button type="button" class="btn" data-action="next-q">Keyingi topshiriq</button>
          ${
            this.currentHouse === "problems"
              ? '<button type="button" class="btn secondary" data-action="change-level">Darajani o‘zgartirish</button>'
              : ""
          }
          <button type="button" class="btn secondary" data-action="close-modal">3D dunyoga qaytish</button>
        </div>
      `;

      renderMathInElement(resultArea);

      resultArea.querySelector('[data-action="next-q"]')?.addEventListener("click", () => {
        this.isSubmitting = false;
        const diff = this.currentHouse === "problems" ? (this.currentQuestion?.difficulty || 1) : null;
        this._loadAndStartQuestion(this.currentHouse, diff);
      });

      resultArea.querySelector('[data-action="change-level"]')?.addEventListener("click", () => {
        this.isSubmitting = false;
        this._renderDifficultyPicker(HOUSE_META.problems);
      });

      resultArea.querySelector('[data-action="close-modal"]')?.addEventListener("click", () => {
        this.close();
      });
    }

    _escapeHtml(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    _escapeAttr(str) {
      return this._escapeHtml(str).replace(/'/g, "&#39;");
    }

    dispose() {
      this.clearTimer();
      this.close();
    }
  }

  return {
    QuestionSessionManager,
    getMaxScoreForQuestion,
    formatDuration
  };
})();
