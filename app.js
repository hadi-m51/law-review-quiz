(function () {
  "use strict";

  const STORAGE_KEYS = {
    theme: "law_review_theme_v1",
    unitScores: "law_review_unit_scores_v2"
  };

  const LETTERS = ["أ", "ب", "ج", "د"];

  const COURSES = {
    "air-maritime": {
      id: "air-maritime",
      title: "القانون الجوي والبحري",
      subtitle: "الوحدات من الثامنة إلى الخامسة عشرة",
      icon: "⚓",
      iconClass: "maritime",
      getUnits: () => window.AIR_MARITIME_UNITS || [],
      getBank: () => window.AIR_MARITIME_BANK || [],
      getEssays: () => window.AIR_MARITIME_ESSAYS || [],
      getSummary: () => window.AIR_MARITIME_SUMMARY || [],
      defaultOpenSummary: "sum-traps",
      summaryCats: [
        { id: "all", label: "الكل" },
        { id: "comparisons", label: "لخبطة شائعة" },
        { id: "numbers", label: "أرقام ومدد" },
        { id: "conventions", label: "اتفاقيات" },
        { id: "units", label: "الوحدات 8-15" }
      ],
      searchPlaceholder: "ابحث في الملخص (مثال: مونتريال، 14 يوم، شطب، قطر)..."
    },
    "insurance": {
      id: "insurance",
      title: "قانون التأمين",
      subtitle: "الوحدات من الثامنة إلى الخامسة عشرة",
      icon: "🛡️",
      iconClass: "insurance",
      getUnits: () => window.INSURANCE_UNITS || [],
      getBank: () => window.INSURANCE_BANK || [],
      getEssays: () => window.INSURANCE_ESSAYS || [],
      getSummary: () => window.INSURANCE_SUMMARY || [],
      defaultOpenSummary: "ins-sum-traps",
      summaryCats: [
        { id: "all", label: "الكل" },
        { id: "comparisons", label: "لخبطة شائعة" },
        { id: "numbers", label: "أرقام وتواريخ" },
        { id: "units", label: "الوحدات 8-15" }
      ],
      searchPlaceholder: "ابحث في الملخص (مثال: السقوط، القوة القاهرة، الوكيل، امتداد)..."
    }
  };

  const state = {
    view: "home", // home | course | units | exam-setup | quiz | results | essays | summary
    courseId: "air-maritime",
    disclaimerAccepted: false,
    disclaimerWarning: false,
    examCount: 20,
    quiz: null, // { mode, courseId, title, unitId, questions, index, answers, correct, wrong }
    essayDrafts: {},
    essayRevealed: {},
    essayUnitFilter: { "air-maritime": "all", "insurance": "all" },
    summaryCategory: { "air-maritime": "all", "insurance": "all" },
    summaryQuery: { "air-maritime": "", "insurance": "" },
    summaryOpen: { "sum-traps": true, "ins-sum-traps": true }
  };

  const dom = {
    headerDua: document.getElementById("header-dua"),
    footer: document.getElementById("app-footer"),
    btnBack: document.getElementById("btn-back"),
    btnTheme: document.getElementById("btn-theme"),
    iconMoon: document.getElementById("icon-moon"),
    iconSun: document.getElementById("icon-sun"),
    headerTitle: document.getElementById("header-title"),
    headerSubtitle: document.getElementById("header-subtitle"),
    main: document.getElementById("app-main")
  };

  // --- Utilities ---
  function getCourse(id) {
    return COURSES[id || state.courseId] || COURSES["air-maritime"];
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function prepareQuestion(raw) {
    if (raw.type === "tf") {
      return Object.assign({}, raw);
    }
    const indexed = raw.options.map((text, idx) => ({ text, isCorrect: idx === raw.answer }));
    const mixed = shuffle(indexed);
    const newAnswer = mixed.findIndex((o) => o.isCorrect);
    return Object.assign({}, raw, {
      options: mixed.map((o) => o.text),
      answer: newAnswer
    });
  }

  function getComprehensivePool(courseId) {
    const course = getCourse(courseId);
    const unitQs = course.getUnits().reduce((acc, u) => acc.concat(u.questions), []);
    const bank = course.getBank();
    const seen = new Set();
    const merged = [];
    for (const q of unitQs.concat(bank)) {
      const key = q.question.replace(/\s+/g, " ").trim();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(q);
      }
    }
    return merged;
  }

  function loadAllUnitScores() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.unitScores) || "{}");
    } catch {
      return {};
    }
  }

  function saveUnitScore(courseId, unitId, score, total) {
    try {
      const scores = loadAllUnitScores();
      const key = `${courseId}:${unitId}`;
      const prev = scores[key];
      if (!prev || score >= prev.score) {
        scores[key] = { score, total };
      } else {
        scores[key] = { score: prev.score, total };
      }
      localStorage.setItem(STORAGE_KEYS.unitScores, JSON.stringify(scores));
    } catch {
      // Ignore storage quota errors
    }
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    dom.iconMoon.classList.toggle("hidden", isDark);
    dom.iconSun.classList.toggle("hidden", !isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", isDark ? "#0D1620" : "#102A43");
  }

  function initTheme() {
    let saved = "light";
    try {
      saved = localStorage.getItem(STORAGE_KEYS.theme) || "light";
    } catch {
      saved = "light";
    }
    applyTheme(saved);
  }

  function setHeader(title, subtitle, showBack, quizMode) {
    dom.headerTitle.textContent = title;
    dom.headerSubtitle.textContent = subtitle || "";
    dom.btnBack.classList.toggle("hidden", !showBack);

    // Move "لاتنسوني من دعاكم" from header to footer when a quiz/exam starts
    dom.headerDua.classList.toggle("hidden", Boolean(quizMode));
    dom.footer.classList.toggle("hidden", !quizMode);
  }

  function scrollTopSmooth() {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function navigate(view, extra) {
    state.view = view;
    if (extra && extra.courseId) state.courseId = extra.courseId;
    render();
    window.scrollTo(0, 0);
  }

  function handleBack() {
    switch (state.view) {
      case "course":
        navigate("home");
        break;
      case "units":
      case "exam-setup":
      case "essays":
      case "summary":
        navigate("course");
        break;
      case "quiz":
      case "results":
        if (state.quiz && state.quiz.mode === "unit") {
          navigate("units");
        } else {
          navigate("exam-setup");
        }
        break;
      default:
        navigate("home");
    }
  }

  // --- Start Quiz ---
  function startUnitQuiz(unitId) {
    const course = getCourse();
    const unit = course.getUnits().find((u) => u.id === unitId);
    if (!unit) return;
    const questions = shuffle(unit.questions).map(prepareQuestion);
    state.quiz = {
      mode: "unit",
      courseId: course.id,
      unitId: unit.id,
      title: unit.title,
      questions,
      index: 0,
      answers: {},
      correct: 0,
      wrong: 0
    };
    navigate("quiz");
  }

  function startComprehensiveExam(count) {
    const course = getCourse();
    const pool = getComprehensivePool(course.id);
    const shuffled = shuffle(pool);
    const chosen = count === "all" ? shuffled : shuffled.slice(0, Math.min(count, shuffled.length));
    state.quiz = {
      mode: "exam",
      courseId: course.id,
      unitId: null,
      title: count === "all" ? "الاختبار الشامل (كل الأسئلة)" : `الاختبار الشامل (${chosen.length} سؤال)`,
      questions: chosen.map(prepareQuestion),
      index: 0,
      answers: {},
      correct: 0,
      wrong: 0
    };
    navigate("quiz");
  }

  // --- Render Views ---
  function render() {
    switch (state.view) {
      case "home":
        renderHome();
        break;
      case "course":
        renderCourse();
        break;
      case "units":
        renderUnits();
        break;
      case "exam-setup":
        renderExamSetup();
        break;
      case "quiz":
        renderQuiz();
        break;
      case "results":
        renderResults();
        break;
      case "essays":
        renderEssays();
        break;
      case "summary":
        renderSummary();
        break;
      default:
        renderHome();
    }
  }

  function renderHome() {
    setHeader("منصة المراجعة الذاتية", "اختر المادة الدراسية للبدء", false, false);
    const lockedClass = state.disclaimerAccepted ? "" : "locked";

    const courseCards = Object.values(COURSES).map((c) => {
      const poolCount = getComprehensivePool(c.id).length;
      const unitCount = c.getUnits().length;
      const essayCount = c.getEssays().length;
      return `
        <button type="button" class="course-card ${lockedClass}" data-course="${c.id}">
          <div class="course-icon ${c.iconClass}" aria-hidden="true">${c.icon}</div>
          <div class="course-body">
            <h3 class="course-title">${escapeHtml(c.title)}</h3>
            <p class="course-meta">الوحدات 8 إلى 15 • ${poolCount} سؤال موضوعي • ${essayCount} مقالي</p>
            <span class="course-tag">جاهز للمراجعة (${unitCount} وحدات)</span>
          </div>
          <svg class="chevron-left" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      `;
    }).join("");

    dom.main.innerHTML = `
      <div class="view-fade">
        <section class="hero-card">
          <div class="hero-badge">مراجعة تفاعلية متكيفة مع الجوال</div>
          <h2 class="hero-title">اختبر نفسك وراجع بذكاء قبل الاختبار</h2>
          <p class="hero-desc">المنصة قائمة على مجهود شخصي فلا تنسوني من دعاكم🙏</p>
        </section>

        <section class="disclaimer-card ${state.disclaimerWarning && !state.disclaimerAccepted ? "pulse-warn" : ""}" id="disclaimer-box">
          <label class="disclaimer-label" for="chk-disclaimer">
            <input type="checkbox" id="chk-disclaimer" class="disclaimer-checkbox" ${state.disclaimerAccepted ? "checked" : ""} />
            <span class="disclaimer-text">اقر بأن المحتوى هذا مساعد للمراجعة فقط ولا يغني عن مصادر التعلم الرسمية</span>
          </label>
          ${state.disclaimerWarning && !state.disclaimerAccepted
            ? `<p class="disclaimer-hint">يرجى تحديد مربع الإقرار أعلاه قبل الانتقال لأي مادة.</p>`
            : state.disclaimerAccepted
              ? `<p class="disclaimer-confirmed">تم تأكيد الإقرار، يمكنك الآن اختيار المادة.</p>`
              : ""}
        </section>

        <p class="section-label">المواد المتاحة</p>
        <div class="card-stack">${courseCards}</div>
      </div>
    `;

    const chk = document.getElementById("chk-disclaimer");
    chk.addEventListener("change", () => {
      state.disclaimerAccepted = chk.checked;
      state.disclaimerWarning = false;
      renderHome();
    });

    dom.main.querySelectorAll("[data-course]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.disclaimerAccepted) {
          state.disclaimerWarning = true;
          renderHome();
          const box = document.getElementById("disclaimer-box");
          if (box) box.scrollIntoView({ behavior: "smooth", block: "center" });
          return;
        }
        navigate("course", { courseId: btn.getAttribute("data-course") });
      });
    });
  }

  function renderCourse() {
    const course = getCourse();
    const poolCount = getComprehensivePool(course.id).length;
    const unitCount = course.getUnits().length;
    const essayCount = course.getEssays().length;

    setHeader(course.title, course.subtitle, true, false);
    dom.main.innerHTML = `
      <div class="view-fade">
        <div class="stats-strip">
          <div class="stat-box">
            <span class="stat-num">${unitCount}</span>
            <span class="stat-label">وحدات دراسية</span>
          </div>
          <div class="stat-box">
            <span class="stat-num">${poolCount}</span>
            <span class="stat-label">سؤال موضوعي</span>
          </div>
          <div class="stat-box">
            <span class="stat-num">${essayCount}</span>
            <span class="stat-label">سؤال مقالي</span>
          </div>
        </div>

        <p class="section-label">اختر القسم</p>
        <div class="section-grid">
          <button type="button" class="section-card c-units" data-nav="units">
            <div class="section-emoji" aria-hidden="true">📚</div>
            <h3 class="section-name">مراجعة الوحدات</h3>
            <p class="section-sub">اختبار منفصل لكل وحدة (8 إلى 15) بأسئلة صح وخطأ واختياري</p>
          </button>

          <button type="button" class="section-card c-exam" data-nav="exam-setup">
            <div class="section-emoji" aria-hidden="true">🎯</div>
            <h3 class="section-name">الاختبار الشامل</h3>
            <p class="section-sub">بنك عشوائي من ${poolCount} سؤالاً (20 / 40 / كل الأسئلة)</p>
          </button>

          <button type="button" class="section-card c-essay" data-nav="essays">
            <div class="section-emoji" aria-hidden="true">✍️</div>
            <h3 class="section-name">المقالي</h3>
            <p class="section-sub">اكتب إجابتك وقارنها بالإجابة النموذجية (${essayCount} سؤالاً)</p>
          </button>

          <button type="button" class="section-card c-summary" data-nav="summary">
            <div class="section-emoji" aria-hidden="true">📑</div>
            <h3 class="section-name">ملخص مهم</h3>
            <p class="section-sub">لخبطة شائعة، أرقام ومدد، شروط وخصائص ومقارنات</p>
          </button>
        </div>
      </div>
    `;

    dom.main.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => navigate(btn.getAttribute("data-nav")));
    });
  }

  function renderUnits() {
    const course = getCourse();
    setHeader("مراجعة الوحدات", `${course.title} — كل وحدة باختبار منفصل`, true, false);
    const units = course.getUnits();
    const scores = loadAllUnitScores();

    const cards = units.map((u) => {
      const tfCount = u.questions.filter((q) => q.type === "tf").length;
      const mcqCount = u.questions.filter((q) => q.type === "mcq").length;
      const saved = scores[`${course.id}:${u.id}`];
      const badgeText = saved ? `أعلى نتيجة: ${saved.score}/${u.questions.length}` : "لم يُختبر بعد";
      const badgeClass = saved ? "" : "empty";
      const shortTitle = u.title.replace(/^الوحدة\s+\S+(\s+\S+)?:\s*/, "");

      return `
        <button type="button" class="unit-card" data-unit-id="${u.id}">
          <div class="unit-num-badge">
            <small>وحدة</small>
            <strong>${u.id}</strong>
          </div>
          <div class="unit-info">
            <h3 class="unit-title">${escapeHtml(shortTitle)}</h3>
            <p class="unit-meta">${u.questions.length} سؤالاً (${tfCount} صح وخطأ • ${mcqCount} اختياري)</p>
          </div>
          <span class="unit-score-pill ${badgeClass}">${badgeText}</span>
        </button>
      `;
    }).join("");

    dom.main.innerHTML = `
      <div class="view-fade">
        <p class="section-label">الوحدات من 8 إلى 15 — كل وحدة باختبار منفصل ومجموع مستقل</p>
        <div class="card-stack">${cards}</div>
      </div>
    `;

    dom.main.querySelectorAll("[data-unit-id]").forEach((btn) => {
      btn.addEventListener("click", () => startUnitQuiz(Number(btn.getAttribute("data-unit-id"))));
    });
  }

  function renderExamSetup() {
    const course = getCourse();
    const poolSize = getComprehensivePool(course.id).length;
    setHeader("الاختبار الشامل", `${course.title} — ترتيب عشوائي`, true, false);

    dom.main.innerHTML = `
      <div class="view-fade">
        <div class="panel-card">
          <h2 class="panel-title">تخصيص الاختبار الشامل</h2>
          <p class="panel-desc">يضم هذا الاختبار جميع أسئلة الوحدات بالإضافة إلى أسئلة المراجعة والاختبارات السابقة (${poolSize} سؤالاً فريداً)، ويتم توزيعها عشوائياً مع تصحيح فوري وشرح وتعليل لكل إجابة.</p>

          <p class="section-label">اختر عدد الأسئلة</p>
          <div class="count-grid">
            <button type="button" class="count-btn ${state.examCount === 20 ? "selected" : ""}" data-count="20">
              <strong>20</strong>
              <span>20 سؤال</span>
            </button>
            <button type="button" class="count-btn ${state.examCount === 40 ? "selected" : ""}" data-count="40">
              <strong>40</strong>
              <span>40 سؤال</span>
            </button>
            <button type="button" class="count-btn ${state.examCount === "all" ? "selected" : ""}" data-count="all">
              <strong>${poolSize}</strong>
              <span>كل الأسئلة</span>
            </button>
          </div>

          <button type="button" class="btn-primary" id="btn-start-exam">ابدأ الاختبار الشامل</button>
        </div>
      </div>
    `;

    dom.main.querySelectorAll("[data-count]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-count");
        state.examCount = val === "all" ? "all" : Number(val);
        renderExamSetup();
      });
    });

    document.getElementById("btn-start-exam").addEventListener("click", () => {
      startComprehensiveExam(state.examCount);
    });
  }

  function renderQuiz() {
    const quiz = state.quiz;
    if (!quiz) return navigate("course");

    const total = quiz.questions.length;
    const idx = quiz.index;
    const q = quiz.questions[idx];
    const userAns = quiz.answers[idx];
    const isAnswered = userAns !== undefined;
    const isCorrect = isAnswered && userAns === q.answer;
    const pct = Math.round(((idx + (isAnswered ? 1 : 0)) / total) * 100);

    // Move prayer phrase to footer during quiz
    setHeader(quiz.title, `سؤال ${idx + 1} من ${total}`, true, true);

    let optionsHtml = "";
    if (q.type === "tf") {
      const tfChoices = [
        { val: true, label: "صح" },
        { val: false, label: "خطأ" }
      ];
      optionsHtml = `
        <div class="tf-grid">
          ${tfChoices.map((c) => {
            let cls = "option-btn";
            if (isAnswered) {
              if (c.val === q.answer) cls += " correct";
              else if (c.val === userAns && userAns !== q.answer) cls += " wrong";
            }
            return `
              <button type="button" class="${cls}" data-tf="${c.val}" ${isAnswered ? "disabled" : ""}>
                <span>${c.label}</span>
              </button>
            `;
          }).join("")}
        </div>
      `;
    } else {
      optionsHtml = `
        <div class="options-list">
          ${q.options.map((opt, optIdx) => {
            let cls = "option-btn";
            if (isAnswered) {
              if (optIdx === q.answer) cls += " correct";
              else if (optIdx === userAns && userAns !== q.answer) cls += " wrong";
            }
            return `
              <button type="button" class="${cls}" data-opt="${optIdx}" ${isAnswered ? "disabled" : ""}>
                <span class="option-letter">${LETTERS[optIdx] || optIdx + 1}</span>
                <span>${escapeHtml(opt)}</span>
              </button>
            `;
          }).join("")}
        </div>
      `;
    }

    const correctLabel = q.type === "tf"
      ? (q.answer ? "صح" : "خطأ")
      : `${LETTERS[q.answer]} - ${q.options[q.answer]}`;

    const explanationHtml = isAnswered ? `
      <div class="explanation-box ${isCorrect ? "is-correct" : "is-wrong"}">
        <div class="exp-header">
          <span>${isCorrect ? "✓ إجابة صحيحة" : "✕ إجابة غير صحيحة"}</span>
        </div>
        ${!isCorrect ? `<p class="exp-body" style="margin-bottom:6px;"><strong>الإجابة الصحيحة:</strong> ${escapeHtml(correctLabel)}</p>` : ""}
        <p class="exp-body"><strong>الشرح والتعليل:</strong> ${escapeHtml(q.explanation)}</p>
      </div>
    ` : "";

    const isLast = idx === total - 1;
    dom.main.innerHTML = `
      <div class="view-fade">
        <div class="quiz-topbar">
          <div class="quiz-meta-row">
            <span>السؤال ${idx + 1} / ${total}</span>
            <span class="quiz-score-live">
              <span class="chip-ok">صح: ${quiz.correct}</span>
              <span class="chip-bad">خطأ: ${quiz.wrong}</span>
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
        </div>

        <article class="question-card">
          <div class="q-badges">
            <span class="q-badge ${q.type === "tf" ? "type-tf" : "type-mcq"}">${q.type === "tf" ? "صح أو خطأ" : "اختيار من متعدد"}</span>
            ${q.unit ? `<span class="q-badge">الوحدة ${q.unit}</span>` : ""}
          </div>
          <h2 class="q-text">${escapeHtml(q.question)}</h2>
          ${optionsHtml}
          ${explanationHtml}
        </article>

        <div class="quiz-nav-row">
          <button type="button" class="btn-ghost" id="btn-prev" ${idx === 0 ? "disabled" : ""}>السابق</button>
          <button type="button" class="btn-primary" id="btn-next" ${!isAnswered ? "disabled" : ""}>
            ${isLast ? "عرض النتيجة" : "السؤال التالي"}
          </button>
        </div>
      </div>
    `;

    if (!isAnswered) {
      dom.main.querySelectorAll("[data-tf]").forEach((btn) => {
        btn.addEventListener("click", () => {
          recordAnswer(idx, btn.getAttribute("data-tf") === "true");
        });
      });
      dom.main.querySelectorAll("[data-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          recordAnswer(idx, Number(btn.getAttribute("data-opt")));
        });
      });
    }

    document.getElementById("btn-prev").addEventListener("click", () => {
      if (quiz.index > 0) {
        quiz.index--;
        renderQuiz();
        scrollTopSmooth();
      }
    });

    document.getElementById("btn-next").addEventListener("click", () => {
      if (!isAnswered) return;
      if (isLast) {
        if (quiz.mode === "unit" && quiz.unitId !== null) {
          saveUnitScore(quiz.courseId, quiz.unitId, quiz.correct, total);
        }
        navigate("results");
      } else {
        quiz.index++;
        renderQuiz();
        scrollTopSmooth();
      }
    });
  }

  function recordAnswer(idx, val) {
    const quiz = state.quiz;
    if (!quiz || quiz.answers[idx] !== undefined) return;
    quiz.answers[idx] = val;
    if (val === quiz.questions[idx].answer) quiz.correct++;
    else quiz.wrong++;
    renderQuiz();
  }

  function renderResults() {
    const quiz = state.quiz;
    if (!quiz) return navigate("course");

    const total = quiz.questions.length;
    const score = quiz.correct;
    const pct = Math.round((score / total) * 100);
    const circleClass = pct >= 80 ? "great" : pct >= 60 ? "mid" : "low";
    const gradeText = pct >= 90
      ? "ممتاز جداً! استعد بثقة"
      : pct >= 80
        ? "أداء رائع ومميز"
        : pct >= 60
          ? "جيد، راجع الأخطاء لتقوية مستواك"
          : "تحتاج لمراجعة إضافية والملخص سيساعدك";

    setHeader("نتيجة الاختبار", quiz.title, true, false);

    const wrongItems = [];
    quiz.questions.forEach((q, idx) => {
      if (quiz.answers[idx] !== q.answer) {
        const userLabel = q.type === "tf"
          ? (quiz.answers[idx] ? "صح" : "خطأ")
          : (q.options[quiz.answers[idx]] || "—");
        const correctLabel = q.type === "tf"
          ? (q.answer ? "صح" : "خطأ")
          : q.options[q.answer];
        wrongItems.push(`
          <div class="review-item">
            <p class="review-q">${idx + 1}. ${escapeHtml(q.question)}</p>
            <p class="review-a">إجابتك: <strong>${escapeHtml(userLabel)}</strong></p>
            <p class="review-a">الصحيح: <strong>${escapeHtml(correctLabel)}</strong></p>
            <p class="review-exp">${escapeHtml(q.explanation)}</p>
          </div>
        `);
      }
    });

    dom.main.innerHTML = `
      <div class="view-fade">
        <section class="result-hero">
          <div class="score-circle ${circleClass}">
            <strong>${score} / ${total}</strong>
            <span>${pct}%</span>
          </div>
          <h2 class="result-grade">${gradeText}</h2>
          <p class="result-summary-text">${escapeHtml(quiz.title)}</p>
          <div class="result-metrics">
            <div class="metric-item ok">
              <strong>${quiz.correct}</strong>
              <span>إجابة صحيحة</span>
            </div>
            <div class="metric-item bad">
              <strong>${quiz.wrong}</strong>
              <span>إجابة خاطئة</span>
            </div>
            <div class="metric-item">
              <strong>${total}</strong>
              <span>إجمالي الأسئلة</span>
            </div>
          </div>
        </section>

        <div class="btn-row" style="margin-bottom:14px;">
          <button type="button" class="btn-primary" id="btn-retry">إعادة الاختبار</button>
          <button type="button" class="btn-secondary" id="btn-back-list">
            ${quiz.mode === "unit" ? "قائمة الوحدات" : "اختبار جديد"}
          </button>
        </div>

        ${wrongItems.length > 0
          ? `<p class="section-label">مراجعة الأسئلة الخاطئة (${wrongItems.length})</p>
             <div class="review-list">${wrongItems.join("")}</div>`
          : `<div class="panel-card" style="text-align:center;">
               <p style="margin:0; font-weight:700; color:var(--success);">أجبت على جميع الأسئلة بشكل صحيح، ما شاء الله!</p>
             </div>`}
      </div>
    `;

    document.getElementById("btn-retry").addEventListener("click", () => {
      if (quiz.mode === "unit") startUnitQuiz(quiz.unitId);
      else startComprehensiveExam(state.examCount);
    });
    document.getElementById("btn-back-list").addEventListener("click", () => {
      navigate(quiz.mode === "unit" ? "units" : "exam-setup");
    });
  }

  function buildEssayCardsHtml(filtered) {
    return filtered.map((e, i) => {
      const draft = state.essayDrafts[e.id] || "";
      const revealed = Boolean(state.essayRevealed[e.id]);
      return `
        <article class="essay-card" id="card-${escapeHtml(e.id)}">
          <div class="essay-header">
            <span class="essay-num">سؤال مقالي ${i + 1}</span>
            <span class="essay-unit">${escapeHtml(e.unit)}</span>
          </div>
          <p class="essay-q">${escapeHtml(e.question)}</p>
          <textarea class="essay-textarea" data-draft="${escapeHtml(e.id)}" placeholder="اكتب إجابتك هنا للمراجعة الذاتية قبل كشف الإجابة النموذجية...">${escapeHtml(draft)}</textarea>
          <button type="button" class="${revealed ? "btn-ghost" : "btn-primary"}" data-reveal="${escapeHtml(e.id)}">
            ${revealed ? "إخفاء الإجابة النموذجية" : "عرض الإجابة النموذجية"}
          </button>
          <div class="model-answer-slot" data-slot="${escapeHtml(e.id)}">
            ${revealed ? `
              <div class="model-answer">
                <p class="model-answer-title">الإجابة النموذجية:</p>
                <p class="model-answer-text">${escapeHtml(e.answer)}</p>
              </div>
            ` : ""}
          </div>
        </article>
      `;
    }).join("");
  }

  function renderEssays() {
    const course = getCourse();
    const essays = course.getEssays();
    const currentFilter = state.essayUnitFilter[course.id] || "all";

    setHeader("الأسئلة المقالية", `${course.title} — اكتب إجابتك ثم قارنها`, true, false);

    const presentUnits = ["all"];
    for (let u = 8; u <= 15; u++) {
      const label = `الوحدة ${u}`;
      if (essays.some((e) => e.unit.includes(label) || e.unit.includes(`و${u}`))) {
        presentUnits.push(label);
      }
    }

    const filtered = currentFilter === "all"
      ? essays
      : essays.filter((e) => {
          const num = currentFilter.replace("الوحدة ", "");
          return e.unit.includes(currentFilter) || e.unit.includes(`و${num}`);
        });

    const pills = presentUnits.map((opt) => `
      <button type="button" class="pill-btn ${currentFilter === opt ? "active" : ""}" data-efilter="${escapeHtml(opt)}">
        ${opt === "all" ? `الكل (${essays.length})` : escapeHtml(opt)}
      </button>
    `).join("");

    dom.main.innerHTML = `
      <div class="view-fade">
        <div class="filter-pills">${pills}</div>
        <div id="essay-cards-wrap">${buildEssayCardsHtml(filtered)}</div>
      </div>
    `;

    dom.main.querySelectorAll("[data-efilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.essayUnitFilter[course.id] = btn.getAttribute("data-efilter");
        renderEssays();
      });
    });

    dom.main.querySelectorAll("[data-draft]").forEach((ta) => {
      ta.addEventListener("input", () => {
        state.essayDrafts[ta.getAttribute("data-draft")] = ta.value;
      });
    });

    dom.main.querySelectorAll("[data-reveal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-reveal");
        const essay = essays.find((e) => e.id === id);
        if (!essay) return;
        const next = !state.essayRevealed[id];
        state.essayRevealed[id] = next;
        btn.className = next ? "btn-ghost" : "btn-primary";
        btn.textContent = next ? "إخفاء الإجابة النموذجية" : "عرض الإجابة النموذجية";
        const slot = dom.main.querySelector(`[data-slot="${CSS.escape(id)}"]`);
        if (slot) {
          slot.innerHTML = next ? `
            <div class="model-answer">
              <p class="model-answer-title">الإجابة النموذجية:</p>
              <p class="model-answer-text">${escapeHtml(essay.answer)}</p>
            </div>
          ` : "";
        }
      });
    });
  }

  function buildSummaryCardsHtml(course, items) {
    const q = (state.summaryQuery[course.id] || "").trim();
    const cat = state.summaryCategory[course.id] || "all";
    const filtered = items.filter((item) => {
      const catOk = cat === "all" || item.category === cat;
      if (!catOk) return false;
      if (!q) return true;
      return item.title.includes(q) || item.html.includes(q);
    });

    if (filtered.length === 0) {
      return `<div class="empty-state"><p style="margin:0;">لا توجد نتائج مطابقة للبحث.</p></div>`;
    }

    return filtered.map((item) => {
      const open = q ? true : Boolean(state.summaryOpen[item.id]);
      return `
        <section class="summary-card ${open ? "open" : ""}">
          <button type="button" class="summary-toggle" data-acc="${escapeHtml(item.id)}">
            <span class="summary-toggle-title">
              <span class="summary-tag ${escapeHtml(item.tagStyle || "")}">${escapeHtml(item.tagLabel)}</span>
              <span>${escapeHtml(item.title)}</span>
            </span>
            <svg class="chevron-acc" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          ${open ? `<div class="summary-body">${item.html}</div>` : ""}
        </section>
      `;
    }).join("");
  }

  function bindSummaryAccordions(course, items) {
    dom.main.querySelectorAll("[data-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-acc");
        state.summaryOpen[id] = !state.summaryOpen[id];
        const wrap = document.getElementById("summary-cards-wrap");
        if (wrap) {
          wrap.innerHTML = buildSummaryCardsHtml(course, items);
          bindSummaryAccordions(course, items);
        }
      });
    });
  }

  function renderSummary() {
    const course = getCourse();
    const items = course.getSummary();
    const currentCat = state.summaryCategory[course.id] || "all";
    const currentQuery = state.summaryQuery[course.id] || "";

    setHeader("ملخص مهم", `${course.title} — مقارنات وشروط وأرقام`, true, false);

    const pills = course.summaryCats.map((c) => `
      <button type="button" class="pill-btn ${currentCat === c.id ? "active" : ""}" data-cat="${c.id}">
        ${c.label}
      </button>
    `).join("");

    dom.main.innerHTML = `
      <div class="view-fade">
        <input type="search" id="summary-search" class="summary-search" value="${escapeHtml(currentQuery)}" placeholder="${escapeHtml(course.searchPlaceholder)}" />
        <div class="filter-pills">${pills}</div>
        <div class="btn-row" style="margin-bottom:12px;">
          <button type="button" class="btn-ghost" id="btn-expand-all" style="min-height:42px; font-size:0.86rem;">فتح الكل</button>
          <button type="button" class="btn-ghost" id="btn-collapse-all" style="min-height:42px; font-size:0.86rem;">طي الكل</button>
        </div>
        <div id="summary-cards-wrap">${buildSummaryCardsHtml(course, items)}</div>
      </div>
    `;

    bindSummaryAccordions(course, items);

    const searchInput = document.getElementById("summary-search");
    searchInput.addEventListener("input", () => {
      state.summaryQuery[course.id] = searchInput.value;
      const wrap = document.getElementById("summary-cards-wrap");
      if (wrap) {
        wrap.innerHTML = buildSummaryCardsHtml(course, items);
        bindSummaryAccordions(course, items);
      }
    });

    dom.main.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.summaryCategory[course.id] = btn.getAttribute("data-cat");
        dom.main.querySelectorAll("[data-cat]").forEach((b) => {
          b.classList.toggle("active", b.getAttribute("data-cat") === state.summaryCategory[course.id]);
        });
        const wrap = document.getElementById("summary-cards-wrap");
        if (wrap) {
          wrap.innerHTML = buildSummaryCardsHtml(course, items);
          bindSummaryAccordions(course, items);
        }
      });
    });

    document.getElementById("btn-expand-all").addEventListener("click", () => {
      items.forEach((it) => { state.summaryOpen[it.id] = true; });
      const wrap = document.getElementById("summary-cards-wrap");
      if (wrap) {
        wrap.innerHTML = buildSummaryCardsHtml(course, items);
        bindSummaryAccordions(course, items);
      }
    });

    document.getElementById("btn-collapse-all").addEventListener("click", () => {
      items.forEach((it) => { delete state.summaryOpen[it.id]; });
      const wrap = document.getElementById("summary-cards-wrap");
      if (wrap) {
        wrap.innerHTML = buildSummaryCardsHtml(course, items);
        bindSummaryAccordions(course, items);
      }
    });
  }

  // --- Events ---
  dom.btnBack.addEventListener("click", handleBack);

  dom.btnTheme.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(STORAGE_KEYS.theme, next); } catch {}
  });

  // --- Init ---
  initTheme();
  render();
})();
