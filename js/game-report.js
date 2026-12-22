"use strict";

/* ============================================================
   O‘KJ — js/game-report.js
   «Hisob» bo‘limidagi o‘yin statistikasi, reyting va dashboard
   ============================================================ */

window.OKJReport = (function () {
  const HOUSE_NAMES = {
    problems: "Masalalar uyi",
    theory: "Nazariya uyi",
    reactions: "Reaksiyalar uyi"
  };

  function formatTotalTime(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = s % 60;
    if (hrs > 0) return `${hrs} soat ${mins} daq`;
    if (mins > 0) return `${mins} daq ${secs} son`;
    return `${secs} soniya`;
  }

  class GameReportDashboard {
    constructor(options) {
      this.sb = options.sb;
      this.container = options.containerEl;
      this.houseChart = null;
      this.trendChart = null;
    }

    async refresh() {
      if (!this.container) return;

      if (!this.sb) {
        this.container.innerHTML = `<p class="msg er">Supabase bilan ulanish mavjud emas.</p>`;
        this._renderLeaderboard([], null, "Supabase bilan ulanish mavjud emas.");
        return;
      }

      this.container.innerHTML = `<p class="muted">O‘yin statistikasi yuklanmoqda...</p>`;
      this._renderLeaderboard([], null, "Reyting yuklanmoqda...");

      try {
        const { data: sessRes } = await this.sb.auth.getSession();
        let user = sessRes?.session?.user || null;

        if (!user) {
          const { data: userRes, error: authErr } = await this.sb.auth.getUser();
          if (!authErr) user = userRes?.user || null;
        }

        if (!user) {
          this.container.innerHTML = `<p class="muted">Statistikani ko‘rish uchun tizimga kiring.</p>`;
          this._renderLeaderboard([], null, "Reytingni ko‘rish uchun tizimga kiring.");
          return;
        }

        const [attemptsResp, leaderboardResp] = await Promise.all([
          this.sb
            .from("game_attempts")
            .select("id, house_type, topic, difficulty, is_correct, score_earned, max_score, time_spent_sec, created_at")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(200),
          this.sb.rpc("get_game_leaderboard", { p_limit: 20 })
        ]);

        if (attemptsResp.error) {
          this.container.innerHTML = `<p class="msg er">Statistikani yuklashda xatolik: ${this._escape(attemptsResp.error.message)}</p>`;
        } else {
          const rows = Array.isArray(attemptsResp.data) ? attemptsResp.data : [];
          this._renderDashboard(rows);
        }

        if (leaderboardResp.error) {
          this._renderLeaderboard([], user.id, "Reytingni yuklashda xatolik: " + leaderboardResp.error.message);
        } else {
          const lbRows = Array.isArray(leaderboardResp.data) ? leaderboardResp.data : [];
          this._renderLeaderboard(lbRows, user.id);
        }
      } catch (err) {
        this.container.innerHTML = `<p class="msg er">${this._escape(err.message || "Xatolik yuz berdi.")}</p>`;
        this._renderLeaderboard([], null, "Reytingni yuklashda xatolik yuz berdi.");
      }
    }

    _renderLeaderboard(rows, currentUserId, statusMessage = "") {
      const listEl = document.getElementById("leaderboard");
      if (!listEl) return;

      if (statusMessage) {
        listEl.innerHTML = `<li class="muted">${this._escape(statusMessage)}</li>`;
        return;
      }

      if (!rows.length) {
        listEl.innerHTML = `<li class="muted">Hozircha ishtirokchilar natijalari yo‘q.</li>`;
        return;
      }

      const medals = ["🥇", "🥈", "🥉"];

      listEl.innerHTML = rows
        .map((row, idx) => {
          const rankPrefix = medals[idx] ? `${medals[idx]} ` : `${idx + 1}. `;
          const isMe = currentUserId && row.user_id === currentUserId;
          const name = this._escape(row.display_name || "Ishtirokchi");
          const score = Number(row.total_score) || 0;
          const correct = Number(row.correct_count) || 0;
          const total = Number(row.attempts_count) || 0;

          return `
            <li class="leaderboard-item ${idx < 3 ? `rank-${idx + 1}` : ""} ${isMe ? "is-current-user" : ""}" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 10px;border-radius:8px;${idx < 3 ? "font-weight:700;" : ""}">
              <span>${rankPrefix}${name}${isMe ? " <span class=\"muted\">(Siz)</span>" : ""}</span>
              <span><strong>${score} baho</strong> <span class="muted">(${correct}/${total} to‘g‘ri)</span></span>
            </li>
          `;
        })
        .join("");
    }

    _computeStats(rows) {
      let totalScore = 0;
      let correctCount = 0;
      let wrongCount = 0;
      let totalTime = 0;

      const byHouse = {
        problems: { attempts: 0, correct: 0, score: 0 },
        theory: { attempts: 0, correct: 0, score: 0 },
        reactions: { attempts: 0, correct: 0, score: 0 }
      };

      const byTopic = {};

      rows.forEach((r) => {
        const score = Number(r.score_earned) || 0;
        const ok = Boolean(r.is_correct);
        const sec = Number(r.time_spent_sec) || 0;
        const h = byHouse[r.house_type] ? r.house_type : "theory";
        const topic = r.topic || "Umumiy";

        totalScore += score;
        totalTime += sec;
        if (ok) correctCount += 1;
        else wrongCount += 1;

        byHouse[h].attempts += 1;
        byHouse[h].score += score;
        if (ok) byHouse[h].correct += 1;

        if (!byTopic[topic]) {
          byTopic[topic] = { attempts: 0, correct: 0, score: 0 };
        }
        byTopic[topic].attempts += 1;
        byTopic[topic].score += score;
        if (ok) byTopic[topic].correct += 1;
      });

      const totalAttempts = rows.length;
      const accuracy = totalAttempts > 0 ? Math.round((correctCount / totalAttempts) * 100) : 0;

      return {
        totalScore,
        totalAttempts,
        correctCount,
        wrongCount,
        accuracy,
        totalTime,
        byHouse,
        byTopic
      };
    }

    _renderDashboard(rows) {
      const s = this._computeStats(rows);

      const personalScoreEl = document.getElementById("personal-score");
      if (personalScoreEl) {
        personalScoreEl.textContent = `${s.totalScore} baho`;
      }

      const topicEntries = Object.entries(s.byTopic)
        .sort((a, b) => b[1].attempts - a[1].attempts)
        .slice(0, 8);

      const topicHtml = topicEntries.length
        ? topicEntries
            .map(([topicName, tStat]) => {
              const pct = tStat.attempts > 0 ? Math.round((tStat.correct / tStat.attempts) * 100) : 0;
              return `
                <div style="margin:10px 0;">
                  <div style="display:flex;justify-content:space-between;font-size:0.88rem;font-weight:700;">
                    <span>${this._escape(topicName)}</span>
                    <span>${pct}% (${tStat.correct}/${tStat.attempts}) · ${tStat.score} baho</span>
                  </div>
                  <div class="okj-timer-bar" style="margin-top:5px;">
                    <div class="okj-timer-fill" style="width:${pct}%;"></div>
                  </div>
                </div>
              `;
            })
            .join("")
        : `<p class="muted">Mavzular bo‘yicha ma’lumotlar hali shakllanmagan.</p>`;

      const historyRowsHtml = rows.length
        ? rows
            .slice(0, 15)
            .map((r) => {
              const houseLabel = HOUSE_NAMES[r.house_type] || r.house_type;
              const statusBadge = r.is_correct
                ? `<span style="color:#16734f;font-weight:800;">To‘g‘ri (+${r.score_earned || 0} baho)</span>`
                : `<span style="color:#9b3434;font-weight:700;">Noto‘g‘ri (0 baho)</span>`;
              const dtStr = r.created_at ? new Date(r.created_at).toLocaleString("uz-UZ") : "—";
              return `
                <tr>
                  <td>${this._escape(houseLabel)}</td>
                  <td>${this._escape(r.topic || "Umumiy")}</td>
                  <td>${statusBadge}</td>
                  <td>${Number(r.time_spent_sec) || 0} son</td>
                  <td class="muted">${this._escape(dtStr)}</td>
                </tr>
              `;
            })
            .join("")
        : `<tr><td colspan="5" class="muted">Hali urinishlar tarixi yo‘q.</td></tr>`;

      this.container.innerHTML = `
        <div class="okj-stats-grid">
          <div class="okj-stat-card">
            <span class="okj-stat-val">${s.totalScore}</span>
            <span class="okj-stat-lbl">Jami baho</span>
          </div>
          <div class="okj-stat-card">
            <span class="okj-stat-val">${s.totalAttempts}</span>
            <span class="okj-stat-lbl">Bajarilgan topshiriqlar</span>
          </div>
          <div class="okj-stat-card">
            <span class="okj-stat-val">${s.correctCount} / ${s.wrongCount}</span>
            <span class="okj-stat-lbl">To‘g‘ri / Noto‘g‘ri</span>
          </div>
          <div class="okj-stat-card">
            <span class="okj-stat-val">${s.accuracy}%</span>
            <span class="okj-stat-lbl">Umumiy aniqlik</span>
          </div>
          <div class="okj-stat-card">
            <span class="okj-stat-val">${formatTotalTime(s.totalTime)}</span>
            <span class="okj-stat-lbl">Sarflangan vaqt</span>
          </div>
        </div>

        <h4>Uylar bo‘yicha natijalar</h4>
        <div class="okj-stats-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          ${["problems", "theory", "reactions"]
            .map((hKey) => {
              const hb = s.byHouse[hKey];
              const hAcc = hb.attempts > 0 ? Math.round((hb.correct / hb.attempts) * 100) : 0;
              return `
                <div class="okj-stat-card">
                  <strong style="display:block;margin-bottom:4px;">${HOUSE_NAMES[hKey]}</strong>
                  <span class="okj-stat-val">${hb.score} baho</span>
                  <span class="okj-stat-lbl">Aniqlik: ${hAcc}% (${hb.correct}/${hb.attempts})</span>
                </div>
              `;
            })
            .join("")}
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px;margin-top:16px;">
          <div class="card" style="margin:0;">
            <h4>Uylar bo‘yicha taqqoslash</h4>
            <div class="okj-chart-box">
              <canvas id="okj-house-chart"></canvas>
            </div>
          </div>
          <div class="card" style="margin:0;">
            <h4>Natijalarning vaqt davomida o‘zgarishi</h4>
            <div class="okj-chart-box">
              <canvas id="okj-trend-chart"></canvas>
            </div>
          </div>
        </div>

        <div class="card" style="margin-top:16px;">
          <h4>Mavzular bo‘yicha bilim darajasi</h4>
          ${topicHtml}
        </div>

        <div class="card" style="margin-top:16px;overflow-x:auto;">
          <h4>Oxirgi urinishlar tarixi</h4>
          <table class="okj-history-table">
            <thead>
              <tr>
                <th>Uy</th>
                <th>Mavzu</th>
                <th>Natija</th>
                <th>Vaqt</th>
                <th>Sana</th>
              </tr>
            </thead>
            <tbody>${historyRowsHtml}</tbody>
          </table>
        </div>
      `;

      this._renderCharts(s, rows);
    }

    _renderCharts(stats, rows) {
      if (typeof window.Chart === "undefined") return;

      if (this.houseChart) {
        this.houseChart.destroy();
        this.houseChart = null;
      }
      if (this.trendChart) {
        this.trendChart.destroy();
        this.trendChart = null;
      }

      const houseCtx = document.getElementById("okj-house-chart");
      if (houseCtx) {
        this.houseChart = new window.Chart(houseCtx, {
          type: "bar",
          data: {
            labels: ["Masalalar uyi", "Nazariya uyi", "Reaksiyalar uyi"],
            datasets: [
              {
                label: "To‘plangan baho",
                data: [
                  stats.byHouse.problems.score,
                  stats.byHouse.theory.score,
                  stats.byHouse.reactions.score
                ],
                backgroundColor: ["#16734f", "#2b6cb0", "#6d439c"],
                borderRadius: 8
              },
              {
                label: "To‘g‘ri javoblar soni",
                data: [
                  stats.byHouse.problems.correct,
                  stats.byHouse.theory.correct,
                  stats.byHouse.reactions.correct
                ],
                backgroundColor: ["#58bd8d", "#63b3ed", "#b794f4"],
                borderRadius: 8
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true }
            }
          }
        });
      }

      const trendCtx = document.getElementById("okj-trend-chart");
      if (trendCtx) {
        const chronological = rows.slice(0, 15).reverse();
        const labels = chronological.map((_r, idx) => `#${idx + 1}`);
        const scores = chronological.map((r) => Number(r.score_earned) || 0);

        this.trendChart = new window.Chart(trendCtx, {
          type: "line",
          data: {
            labels,
            datasets: [
              {
                label: "Urinish bahosi",
                data: scores,
                borderColor: "#16734f",
                backgroundColor: "rgba(22, 115, 79, 0.15)",
                fill: true,
                tension: 0.3
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              y: { beginAtZero: true }
            }
          }
        });
      }
    }

    _escape(str) {
      return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    dispose() {
      if (this.houseChart) this.houseChart.destroy();
      if (this.trendChart) this.trendChart.destroy();
    }
  }

  return {
    GameReportDashboard
  };
})();

window.refreshGameReport = function () {
  const dashEl = document.getElementById("okj-game-dashboard");
  const client = window.sb;
  if (!dashEl || !client || !window.OKJReport?.GameReportDashboard) return;

  if (!window._okjReportInstance) {
    window._okjReportInstance = new window.OKJReport.GameReportDashboard({
      sb: client,
      containerEl: dashEl
    });
  }
  window._okjReportInstance.refresh();
};

window.OKJGame = Object.assign({}, window.OKJGame, {
  loadAccountDashboard: () => window.refreshGameReport()
});
