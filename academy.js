(() => {
  "use strict";
  const chapters = window.ACADEMY_CHAPTERS || [];
  const allLessons = chapters.flatMap(ch => ch.lessons.map(ls => ({...ls, chapterId:ch.id, chapterTitle:ch.title, chapterLabel:ch.label || null, chapterIcon:ch.icon, chapterZone:ch.zone, chapterIntro:ch.intro})));
  const byId = new Map(allLessons.map((lesson, index) => [lesson.id, {...lesson, index}]));
  const totalLessons = allLessons.length;
  const STORE_KEY = "algebraAdventureAcademy_v1";
  const $ = selector => document.querySelector(selector);
  const toFa = value => String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

  // Keep Persian prose RTL while isolating algebraic expressions in LTR direction.
  function escapeHtml(value) {
    const map = {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"};
    return String(value ?? "").replace(/[&<>"']/g, ch => map[ch]);
  }

  const mathPatterns = [
    /(?<![\p{L}\p{N}_])(?:[A-Za-zπθ][A-Za-z0-9πθ²³_]*|[0-9۰-۹٠-٩]+[A-Za-zπθ]?|[0-9۰-۹٠-٩]+|\([^()\n]*\))(?:\([^()\n]*\))?(?:\s*[=<>≤≥+\-−×*/÷^]\s*[+\-−]?(?:[A-Za-zπθ][A-Za-z0-9πθ²³_]*|[0-9۰-۹٠-٩]+[A-Za-zπθ]?|[0-9۰-۹٠-٩]+|\([^()\n]*\))(?:\([^()\n]*\))?)+(?![\p{L}\p{N}_])/gu,
    /(?<![\p{L}\p{N}_])(?:[A-Za-zπθ][A-Za-z0-9πθ²³_]*|[0-9۰-۹٠-٩]+[A-Za-zπθ]?)\s*\([^()\n]*[=+\-−×*/÷^][^()\n]*\)(?![\p{L}\p{N}_])/gu,
    /(?<![\p{L}\p{N}_])(?:[0-9۰-۹٠-٩]+[A-Za-zπθ]+|[A-Za-z]+[πθ]|[A-Za-z][A-Za-z0-9_]*\([^()\n]*\))(?![\p{L}\p{N}_])/gu,
    /(?<![\p{L}\p{N}_])(?:sin|cos|tan)θ\s*=\s*[\p{L}]+\s*\/\s*[\p{L}]+(?![\p{L}\p{N}_])/gu
  ];

  function formatMathText(value) {
    const source = String(value ?? "");
    const matches = [];
    mathPatterns.forEach(pattern => {
      pattern.lastIndex = 0;
      for (const match of source.matchAll(pattern)) {
        matches.push({start:match.index, end:match.index + match[0].length, text:match[0]});
      }
    });
    matches.sort((a,b) => a.start - b.start || b.end - a.end);
    let output = "", cursor = 0;
    for (const match of matches) {
      if (match.start < cursor) continue;
      output += escapeHtml(source.slice(cursor, match.start));
      output += '<bdi class="math-ltr" dir="ltr">' + escapeHtml(match.text) + '</bdi>';
      cursor = match.end;
    }
    return output + escapeHtml(source.slice(cursor));
  }

  function setMathText(selector, value) {
    $(selector).innerHTML = formatMathText(value);
  }

  function freshState() {
    return {version:1, completed:{}, attempts:{}, xp:0, review:[], current:"0.1", streak:0, lastSolved:null};
  }
  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!parsed || typeof parsed !== "object") return freshState();
      return {
        ...freshState(),
        completed: parsed.completed && typeof parsed.completed === "object" ? parsed.completed : {},
        attempts: parsed.attempts && typeof parsed.attempts === "object" ? parsed.attempts : {},
        xp: Number.isFinite(parsed.xp) ? parsed.xp : 0,
        review: Array.isArray(parsed.review) ? parsed.review.filter(id => byId.has(id)) : [],
        current: byId.has(parsed.current) ? parsed.current : "0.1",
        streak: Number.isFinite(parsed.streak) ? parsed.streak : 0,
        lastSolved: parsed.lastSolved || null
      };
    } catch (error) { return freshState(); }
  }

  let state = loadState();
  let selectedId = state.current;
  let expandedChapter = (byId.get(selectedId) || byId.get("0.1")).chapterId;
  let searchTerm = "";
  let showExample = true;

  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      $("#saveState").textContent = "ذخیره شد روی همین دستگاه";
    } catch (error) {
      $("#saveState").textContent = "ذخیره مرورگر در دسترس نیست";
    }
  }

  function normalize(value) {
    const digits = {"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9","٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9"};
    let text = String(value || "").trim();
    text = text.replace(/[۰-۹٠-٩]/g, d => digits[d] || d)
      .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
      .replace(/[−–—]/g,"-").replace(/[×·]/g,"*")
      .replace(/÷/g,"/").replace(/≤/g,"<=").replace(/≥/g,">=")
      .replace(/[،؛;]/g,",").replace(/٫/g,".")
      .replace(/²/g,"^2").replace(/³/g,"^3")
      .replace(/√/g,"sqrt");
    text = text.replace(/sqrt\(([^()]*)\)/g,"sqrt$1");
    return text.toLowerCase().replace(/\s+/g,"").replace(/٬/g,"");
  }
  function isCorrect(lesson, value) {
    const candidate = normalize(value);
    if (!candidate) return false;
    const accepted = [lesson.answer].concat(lesson.accepted || []).map(normalize);
    return accepted.includes(candidate);
  }
  function chapterFor(id) { return chapters.find(ch => ch.id === id); }

  function updateStats() {
    const completed = allLessons.filter(ls => state.completed[ls.id]).length;
    const percent = totalLessons ? Math.round(completed / totalLessons * 100) : 0;
    $("#overallPercent").textContent = toFa(percent) + "٪";
    $("#overallBar").style.width = percent + "%";
    $("#completedCount").textContent = toFa(completed);
    $("#xpCount").textContent = toFa(state.xp);
    $("#levelCount").textContent = toFa(1 + Math.floor(state.xp / 150));
    $("#curriculumCount").textContent = toFa(totalLessons);
    renderChapterList();
  }

  function renderChapterList() {
    const root = $("#chapterList");
    const q = normalize(searchTerm);
    let html = "";
    chapters.forEach(ch => {
      const filtered = ch.lessons.filter(ls => !q || normalize(ls.id + ch.title + ls.title + ls.concept + ls.question).includes(q));
      if (!filtered.length) return;
      const done = ch.lessons.filter(ls => state.completed[ls.id]).length;
      const pct = Math.round(done / ch.lessons.length * 100);
      const expanded = searchTerm ? true : expandedChapter === ch.id;
      html += "<div class='chapter-block'>" +
        "<button class='chapter-toggle' type='button' data-chapter='" + ch.id + "' aria-expanded='" + expanded + "'>" +
        "<span class='chapter-icon'>" + ch.icon + "</span>" +
        "<span class='chapter-name'>" + (ch.label || ("فصل " + toFa(ch.id))) + ": " + ch.title +
        "<small class='chapter-meta'>" + toFa(done) + " از " + toFa(ch.lessons.length) + " مبحث تکمیل شده</small></span>" +
        "<span class='chapter-percent'>" + toFa(pct) + "٪</span></button>" +
        "<div class='chapter-mini'><i style='width:" + pct + "%'></i></div>";
      if (expanded) {
        html += "<div class='chapter-lessons'>";
        filtered.forEach(ls => {
          const active = selectedId === ls.id;
          const complete = !!state.completed[ls.id];
          html += "<button type='button' class='lesson-nav-item" + (active ? " active" : "") + (complete ? " done" : "") + "' data-lesson='" + ls.id + "'>" +
            "<span class='nav-dot'></span><span class='nav-code'>" + toFa(ls.id) + "</span><span>" + ls.title + "</span>" +
            (complete ? "<span aria-label='تکمیل شده'>✓</span>" : "") + "</button>";
        });
        html += "</div>";
      }
      html += "</div>";
    });
    root.innerHTML = html || "<div class='empty-search'>مبحثی با این عبارت پیدا نشد.</div>";
  }

  function renderLesson(id, options) {
    options = options || {};
    const lesson = byId.get(id);
    if (!lesson) return;
    selectedId = id;
    if (window.AlgebraStudyTools) window.AlgebraStudyTools.setCurrentLesson(id);
    state.current = id;
    expandedChapter = lesson.chapterId;
    showExample = true;

    $("#breadcrumb").textContent = (lesson.chapterLabel || ("فصل " + toFa(lesson.chapterId))) + " / " + lesson.chapterTitle + " / " + lesson.chapterZone;
    $("#lessonIcon").textContent = lesson.chapterIcon;
    $("#lessonNumber").textContent = "مبحث " + toFa(lesson.id);
    $("#lessonTitle").textContent = lesson.title;
    $("#chapterIntro").textContent = lesson.chapterIntro;
    setMathText("#conceptText", lesson.concept);
    setMathText("#ruleText", lesson.rule);
    setMathText("#exampleText", lesson.example);
    $("#exampleText").classList.remove("hidden");
    $("#toggleExample").textContent = "پنهان‌کردن مثال";
    $("#missionTitle").textContent = lesson.chapterZone + " · مأموریت " + toFa(lesson.id);
    setMathText("#missionText", lesson.mission);
    setMathText("#questionText", lesson.question);
    $("#answerInput").value = "";
    $("#answerInput").disabled = false;
    $("#checkAnswer").disabled = false;
    $("#answerFeedback").textContent = "";
    $("#answerFeedback").className = "feedback";
    setMathText("#hintPanel", lesson.hint);
    $("#hintPanel").classList.add("hidden");
    $("#solutionPanel").classList.add("hidden");

    const isDone = !!state.completed[id];
    $("#lessonStatus").textContent = isDone ? "✓ این مبحث را تکمیل کرده‌ای" : "مأموریت در انتظار حل";
    $("#lessonStatus").className = "lesson-status" + (isDone ? " done" : "");
    const ch = chapterFor(lesson.chapterId);
    const done = ch.lessons.filter(ls => state.completed[ls.id]).length;
    const pct = Math.round(done / ch.lessons.length * 100);
    $("#chapterProgressText").textContent = "پیشرفت این فصل: " + toFa(done) + " از " + toFa(ch.lessons.length);
    $("#chapterProgressBar").style.width = pct + "%";
    $("#previousLesson").disabled = lesson.index === 0;
    $("#nextLesson").disabled = lesson.index === totalLessons - 1;
    updateStats();
    if (options.scroll !== false && window.innerWidth < 701) {
      $("#lessonArea").scrollIntoView({behavior:"smooth",block:"start"});
    }
    persist();
  }

  function showSolution() {
    const lesson = byId.get(selectedId);
    if (!lesson) return;
    let html = "<b>راه‌حل تشریحی</b><ol>";
    lesson.solution.forEach(step => { html += "<li>" + formatMathText(step) + "</li>"; });
    html += "</ol><p class='why'><b>چرا این روش؟</b> " + formatMathText(lesson.why) + "</p>";
    $("#solutionPanel").innerHTML = html;
    $("#solutionPanel").classList.remove("hidden");
  }

  function recordMistake(id) {
    if (!state.review.includes(id)) state.review.push(id);
  }

  function handleAnswer(event) {
    event.preventDefault();
    const lesson = byId.get(selectedId);
    if (!lesson) return;
    const value = $("#answerInput").value;
    if (!normalize(value)) {
      $("#answerFeedback").textContent = "اول پاسخ را در کادر وارد کن.";
      $("#answerFeedback").className = "feedback incorrect";
      $("#answerInput").focus();
      return;
    }

    state.attempts[selectedId] = (state.attempts[selectedId] || 0) + 1;
    const attempts = state.attempts[selectedId];
    if (isCorrect(lesson, value)) {
      const firstCompletion = !state.completed[selectedId];
      state.completed[selectedId] = true;
      state.review = state.review.filter(id => id !== selectedId);
      state.streak += 1;
      state.lastSolved = selectedId;
      if (firstCompletion) state.xp += attempts === 1 ? 25 : 15;
      $("#answerFeedback").textContent = firstCompletion
        ? (attempts === 1 ? "آفرین! پاسخ درست بود؛ ۲۵ امتیاز تجربه گرفتی." : "درست شد! مبحث تکمیل شد و ۱۵ امتیاز تجربه گرفتی.")
        : "درست است؛ این مبحث قبلاً تکمیل شده بود.";
      $("#answerFeedback").className = "feedback correct";
      $("#lessonStatus").textContent = "✓ مبحث تکمیل شد";
      $("#lessonStatus").className = "lesson-status done";
      $("#answerInput").disabled = true;
      $("#checkAnswer").disabled = true;
      showSolution();
      $("#hintPanel").classList.add("hidden");
      updateStats();
      const ch = chapterFor(lesson.chapterId);
      const done = ch.lessons.filter(ls => state.completed[ls.id]).length;
      $("#chapterProgressText").textContent = "پیشرفت این فصل: " + toFa(done) + " از " + toFa(ch.lessons.length);
      $("#chapterProgressBar").style.width = Math.round(done / ch.lessons.length * 100) + "%";
      persist();
    } else {
      state.streak = 0;
      recordMistake(selectedId);
      $("#answerFeedback").textContent = attempts === 1
        ? "هنوز درست نیست. دوباره مراحل را بررسی کن؛ دکمه راهنمایی یک سرنخ به تو می‌دهد."
        : "این پاسخ با جواب مسئله هماهنگ نیست. یک بار دیگر به قاعده کلیدی و راهنمایی توجه کن.";
      $("#answerFeedback").className = "feedback incorrect";
      $("#hintPanel").classList.remove("hidden");
      persist();
    }
  }

  function goRelative(direction) {
    const index = byId.get(selectedId).index;
    const next = allLessons[index + direction];
    if (next) renderLesson(next.id);
  }

  function showRules() {
    const root = $("#rulesContent");
    let html = "";
    chapters.forEach(ch => {
      html += "<section class='rule-chapter'><h3>" + ch.icon + " " + (ch.label || ("فصل " + toFa(ch.id))) + ": " + ch.title + "</h3>";
      ch.lessons.forEach(ls => {
        html += "<div class='rule-row' data-rule-lesson='" + ls.id + "'><b>" + toFa(ls.id) + "</b><span><strong>" + ls.title + ":</strong> " + formatMathText(ls.rule) + "</span></div>";
      });
      html += "</section>";
    });
    root.innerHTML = html;
    $("#rulesModal").classList.remove("hidden");
  }

  $("#chapterList").addEventListener("click", event => {
    const lessonButton = event.target.closest("[data-lesson]");
    if (lessonButton) {
      renderLesson(lessonButton.dataset.lesson);
      return;
    }
    const chapterButton = event.target.closest("[data-chapter]");
    if (chapterButton) {
      const chapterId = chapterButton.dataset.chapter;
      expandedChapter = expandedChapter === chapterId ? null : chapterId;
      renderChapterList();
    }
  });

  $("#rulesContent").addEventListener("click", event => {
    const row = event.target.closest("[data-rule-lesson]");
    if (!row) return;
    $("#rulesModal").classList.add("hidden");
    renderLesson(row.dataset.ruleLesson);
  });

  $("#answerForm").addEventListener("submit", handleAnswer);
  $("#previousLesson").addEventListener("click", () => goRelative(-1));
  $("#nextLesson").addEventListener("click", () => goRelative(1));
  $("#hintBtn").addEventListener("click", () => $("#hintPanel").classList.toggle("hidden"));
  $("#solutionBtn").addEventListener("click", () => {
    if ($("#solutionPanel").classList.contains("hidden")) showSolution();
    else $("#solutionPanel").classList.add("hidden");
  });
  $("#retryBtn").addEventListener("click", () => {
    $("#answerInput").value = "";
    $("#answerInput").disabled = false;
    $("#checkAnswer").disabled = false;
    $("#answerFeedback").textContent = "";
    $("#answerFeedback").className = "feedback";
    $("#hintPanel").classList.add("hidden");
    $("#solutionPanel").classList.add("hidden");
    $("#answerInput").focus();
  });
  $("#toggleExample").addEventListener("click", () => {
    showExample = !showExample;
    $("#exampleText").classList.toggle("hidden", !showExample);
    $("#toggleExample").textContent = showExample ? "پنهان‌کردن مثال" : "نمایش مثال آموزشی";
  });
  $("#searchLessons").addEventListener("input", event => {
    searchTerm = event.target.value.trim();
    renderChapterList();
  });
  $("#randomLesson").addEventListener("click", () => {
    const pending = allLessons.filter(ls => !state.completed[ls.id]);
    const pool = pending.length ? pending : allLessons;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    renderLesson(pick.id);
  });
  $("#reviewMistakes").addEventListener("click", () => {
    const id = state.review.find(mistakeId => byId.has(mistakeId));
    if (id) {
      renderLesson(id);
      $("#answerFeedback").textContent = "این مبحث را قبلاً اشتباه پاسخ داده بودی؛ دوباره با دقت حلش کن.";
      $("#answerFeedback").className = "feedback incorrect";
    } else {
      $("#answerFeedback").textContent = "فعلاً مبحث ثبت‌شده‌ای برای مرور اشتباه‌ها نداری.";
      $("#answerFeedback").className = "feedback correct";
      $("#lessonArea").scrollIntoView({behavior:"smooth",block:"start"});
    }
  });
  $("#resetProgress").addEventListener("click", () => {
    const accepted = window.confirm("همه امتیازها، پاسخ‌های تکمیل‌شده و فهرست مرور اشتباه‌ها در این مرورگر پاک شود؟");
    if (!accepted) return;
    state = freshState();
    selectedId = "0.1";
    expandedChapter = "0";
    persist();
    renderLesson("0.1");
  });
  $("#rulesBtn").addEventListener("click", showRules);
  $("#closeRules").addEventListener("click", () => $("#rulesModal").classList.add("hidden"));
  $("#rulesModal").addEventListener("click", event => {
    if (event.target.id === "rulesModal") $("#rulesModal").classList.add("hidden");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") $("#rulesModal").classList.add("hidden");
  });

  if (!chapters.length || totalLessons !== 87) {
    $("#lessonArea").innerHTML = "<h2>بارگذاری محتوای آموزشی کامل نشد</h2><p>فایل academy-data.js را بررسی کن و صفحه را دوباره بارگذاری کن.</p>";
    return;
  }
  $("#curriculumCount").textContent = toFa(totalLessons);
  renderLesson(selectedId, {scroll:false});
  updateStats();
  persist();
})();