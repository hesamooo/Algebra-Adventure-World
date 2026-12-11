(() => {
"use strict";
const chapters = window.ACADEMY_CHAPTERS || [];
const lessons = chapters.flatMap(ch => (ch.lessons || []).map(ls => ({
  ...ls,
  chapterId: ch.id,
  chapterTitle: ch.title,
  chapterIcon: ch.icon,
  chapterZone: ch.zone
})));
const byId = new Map(lessons.map(ls => [String(ls.id), ls]));
const $ = s => document.querySelector(s);
let currentLessonId = null;
let guideLessonId = null;
let guideSearch = "";
let guideChapter = "all";
let calculatorValue = "0";
let calculatorFresh = true;
let activeTool = "";
const STORAGE_KEY = "algebraAdventureAcademy_v1";

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}
function normalize(value) {
  const digits = {"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9","٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9"};
  return String(value || "").replace(/[۰-۹٠-٩]/g, d => digits[d] || d)
    .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
    .replace(/[−–—]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/")
    .replace(/≤/g,"<=").replace(/≥/g,">=")
    .replace(/٫/g,".").replace(/٬/g,"").toLowerCase();
}
function fa(value) {
  return String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
function findLesson(id) { return byId.get(String(id || "")) || null; }
function readSavedCurrent() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return data && data.current && byId.has(String(data.current)) ? String(data.current) : null;
  } catch (e) { return null; }
}
function setCurrentLesson(id) {
  if (findLesson(id)) currentLessonId = String(id);
}
function getCurrentLesson() {
  return findLesson(currentLessonId) || findLesson(readSavedCurrent()) || lessons[0] || null;
}
function makeButton(text, action, cls) {
  return "<button type='button' class='" + (cls || "") + "' data-tool-action='" + action + "'>" + text + "</button>";
}

const launcher = document.createElement("div");
launcher.id = "studyToolsLauncher";
launcher.innerHTML =
  "<button type='button' class='study-tool-launch calc-launch' data-open-tool='calculator'><span class='study-tool-icon'>±</span><span>ماشین‌حساب</span></button>" +
  "<button type='button' class='study-tool-launch book-launch' data-open-tool='guide'><span class='study-tool-icon'>▤</span><span>کتاب راهنما</span></button>";
document.body.appendChild(launcher);

const panel = document.createElement("aside");
panel.id = "studyToolsPanel";
panel.className = "study-tools-panel hidden";
panel.setAttribute("role","dialog");
panel.setAttribute("aria-modal","false");
panel.setAttribute("aria-label","ابزارهای کمکی جبر");
panel.innerHTML =
  "<div class='study-tools-head'><div><span class='study-tools-kicker'>ابزار همراه قهرمان</span><b id='studyToolsTitle'>ماشین‌حساب مجازی</b></div>" +
  "<button type='button' class='study-tools-close' data-tool-action='close' aria-label='بستن'>×</button></div>" +
  "<div id='studyToolsContent'></div>";
document.body.appendChild(panel);
const content = $("#studyToolsContent");

function openTool(which) {
  activeTool = which;
  panel.classList.remove("hidden");
  launcher.querySelectorAll("[data-open-tool]").forEach(b => b.classList.toggle("active", b.dataset.openTool === which));
  if (which === "calculator") {
    $("#studyToolsTitle").textContent = "ماشین‌حساب مجازی";
    renderCalculator();
  } else {
    $("#studyToolsTitle").textContent = "کتاب راهنمای جبر";
    const current = getCurrentLesson();
    if (!guideLessonId && current) guideLessonId = current.id;
    renderGuide();
  }
}
function closeTools() {
  panel.classList.add("hidden");
  launcher.querySelectorAll("[data-open-tool]").forEach(b => b.classList.remove("active"));
  activeTool = "";
}
function appendCalc(value) {
  const display = $("#studyCalcDisplay");
  if (!display) return;
  if (value === "clear") {
    display.value = "0"; calculatorFresh = true; calculatorValue = "0"; return;
  }
  if (value === "back") {
    display.value = display.value.length > 1 ? display.value.slice(0,-1) : "0";
    return;
  }
  if (value === "±") {
    const current = display.value.trim();
    if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(current)) display.value = current.startsWith("-") ? current.slice(1) : "-" + current;
    else display.value = "-(" + current + ")";
    calculatorFresh = false;
    return;
  }
  if (value === "=") { calculate(); return; }
  if (calculatorFresh && (/^[0-9.]$/.test(value) || value === "sqrt" || value === "(")) display.value = "";
  calculatorFresh = false;
  if (display.value === "0" && (/^[0-9.]$/.test(value) || value === "sqrt" || value === "(")) display.value = "";
  display.value += value;
  display.focus();
}
function tokenize(source) {
  const input = normalize(source).replace(/√/g,"sqrt");
  const out = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      let start = i, dots = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === ".") dots++;
        if (dots > 1) throw new Error("عدد اعشاری نامعتبر است.");
        i++;
      }
      const n = Number(input.slice(start,i));
      if (!Number.isFinite(n)) throw new Error("عدد نامعتبر است.");
      out.push({type:"number",value:n}); continue;
    }
    if (input.slice(i,i+4) === "sqrt") { out.push({type:"sqrt"}); i += 4; continue; }
    if ("+-*/^()".includes(ch)) { out.push({type:ch}); i++; continue; }
    throw new Error("از علامت‌های مجاز استفاده کن.");
  }
  return out;
}
function evaluateExpression(source) {
  const tokens = tokenize(source);
  if (!tokens.length) throw new Error("یک عبارت ریاضی وارد کن.");
  let index = 0;
  const peek = () => tokens[index];
  const take = type => {
    if (!peek() || peek().type !== type) throw new Error("پرانتز یا عملگرها را بررسی کن.");
    return tokens[index++];
  };
  function expression() {
    let value = term();
    while (peek() && (peek().type === "+" || peek().type === "-")) {
      const op = tokens[index++].type, right = term();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }
  function term() {
    let value = unary();
    while (peek() && (peek().type === "*" || peek().type === "/")) {
      const op = tokens[index++].type, right = unary();
      if (op === "/" && right === 0) throw new Error("تقسیم بر صفر تعریف نشده است.");
      value = op === "*" ? value * right : value / right;
    }
    return value;
  }
  function unary() {
    if (peek() && peek().type === "+") { index++; return unary(); }
    if (peek() && peek().type === "-") { index++; return -unary(); }
    return power();
  }
  function power() {
    const base = primary();
    if (peek() && peek().type === "^") { index++; return Math.pow(base,unary()); }
    return base;
  }
  function primary() {
    const token = peek();
    if (!token) throw new Error("عبارت کامل نیست.");
    if (token.type === "number") { index++; return token.value; }
    if (token.type === "sqrt") {
      index++;
      const value = primary();
      if (value < 0) throw new Error("ریشه دوم عدد منفی در اعداد حقیقی تعریف نشده است.");
      return Math.sqrt(value);
    }
    if (token.type === "(") {
      index++;
      const value = expression();
      take(")");
      return value;
    }
    throw new Error("عبارت را بررسی کن.");
  }
  const result = expression();
  if (index !== tokens.length) throw new Error("بخشی از عبارت قابل محاسبه نیست.");
  if (!Number.isFinite(result)) throw new Error("نتیجه خارج از محدوده محاسبه است.");
  return result;
}
function calculate() {
  const display = $("#studyCalcDisplay"), result = $("#studyCalcResult");
  if (!display || !result) return;
  try {
    const value = evaluateExpression(display.value);
    const rounded = Number(value.toPrecision(12));
    calculatorValue = String(rounded);
    result.textContent = "= " + calculatorValue;
    result.className = "study-calc-result success";
    display.value = calculatorValue;
    calculatorFresh = true;
  } catch (error) {
    result.textContent = error.message || "عبارت را بررسی کن.";
    result.className = "study-calc-result error";
  }
}
function renderCalculator() {
  content.innerHTML =
    "<div class='study-calc-note'>محاسبات چهار عمل اصلی، پرانتز، توان و ریشه دوم را انجام بده.</div>" +
    "<input id='studyCalcDisplay' class='study-calc-display' dir='ltr' inputmode='decimal' autocomplete='off' spellcheck='false' aria-label='عبارت ریاضی' value='0'>" +
    "<div id='studyCalcResult' class='study-calc-result' aria-live='polite'>نتیجه اینجا نمایش داده می‌شود.</div>" +
    "<div class='study-calc-grid'>" +
    ["clear","(",")","back","7","8","9","/","4","5","6","*","1","2","3","-","0",".","^","+","sqrt","±","="].map(k => {
      const labels = {clear:"AC",back:"⌫","/":"÷","*":"×","-":"−","+":"+","sqrt":"√","^":"xʸ","±":"±","=":"="};
      const label = labels[k] || k;
      return "<button type='button' class='study-calc-key "+(["=","clear"].includes(k)?"emphasis":"")+"' data-calc='"+k+"'>"+label+"</button>";
    }).join("") +
    "</div><p class='study-calc-foot'>نمونه: (2 + 3) × 4 ÷ 2 یا 3^2 + √16</p>";
  calculatorFresh = true;
  const display = $("#studyCalcDisplay");
  display.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); calculate(); }
    if (event.key === "Escape") { event.preventDefault(); closeTools(); }
  });
}
function renderGuideResults() {
  const query = normalize(guideSearch);
  const filtered = lessons.filter(ls => {
    const sameChapter = guideChapter === "all" || String(ls.chapterId) === guideChapter;
    const haystack = normalize([ls.id,ls.title,ls.chapterTitle,ls.chapterZone,ls.concept,ls.rule,ls.example,ls.mission,ls.question].join(" "));
    return sameChapter && (!query || haystack.includes(query));
  });
  const list = $("#studyGuideResults");
  if (!list) return;
  list.innerHTML = filtered.length ? filtered.map(ls =>
    "<button type='button' class='study-guide-result "+(String(ls.id)===String(guideLessonId)?"selected":"")+"' data-guide-id='"+esc(ls.id)+"'>" +
    "<span>"+esc(ls.chapterIcon)+"</span><span class='study-guide-result-text'><b>"+esc(ls.id)+" · "+esc(ls.title)+"</b><small>"+esc(ls.chapterTitle)+"</small></span>" +
    "</button>"
  ).join("") : "<p class='study-guide-empty'>مبحثی با این عبارت پیدا نشد.</p>";
}
function renderGuideDetail() {
  const lesson = findLesson(guideLessonId);
  const detail = $("#studyGuideDetail");
  if (!detail) return;
  if (!lesson) {
    detail.innerHTML = "<div class='study-guide-placeholder'>از فهرست، یک مبحث را انتخاب کن.</div>";
    return;
  }
  const section = (title, value) => value
    ? "<section class='study-guide-section'><b>"+title+"</b><p>"+esc(value)+"</p></section>" : "";
  const solution = Array.isArray(lesson.solution)
    ? "<ol>"+lesson.solution.map(step=>"<li>"+esc(step)+"</li>").join("")+"</ol>" : "";
  detail.innerHTML =
    "<div class='study-guide-detail-head'><span>"+esc(lesson.chapterIcon)+" فصل "+esc(lesson.chapterId)+"</span><h3>"+esc(lesson.id)+" · "+esc(lesson.title)+"</h3><small>"+esc(lesson.chapterZone)+"</small></div>" +
    section("مفهوم",lesson.concept) +
    section("قاعده کلیدی",lesson.rule) +
    section("مثال",lesson.example) +
    section("مأموریت",lesson.mission) +
    section("تمرین",lesson.question) +
    section("راهنمای حل",lesson.hint) +
    (solution ? "<section class='study-guide-section'><b>راه‌حل مرحله‌به‌مرحله</b>"+solution+"</section>" : "") +
    section("چرا این روش؟",lesson.why) +
    "<button type='button' class='study-guide-current' data-use-current='"+esc(lesson.id)+"'>قرار دادن به‌عنوان مبحث فعلی</button>";
}
function renderGuide() {
  const current = getCurrentLesson();
  if (!guideLessonId || !findLesson(guideLessonId)) guideLessonId = current ? current.id : (lessons[0] && lessons[0].id);
  content.innerHTML =
    "<div class='study-guide-intro'>کتاب راهنما شامل توضیح، قاعده، مثال، راهنمایی و راه‌حل ۸۷ مأموریت است. از هر مرحله می‌توانی به آن مراجعه کنی.</div>" +
    "<div class='study-guide-current-row'><span>مبحث فعلی: <b id='studyCurrentLessonLabel'></b></span><button type='button' data-tool-action='current-guide'>رفتن به مبحث فعلی</button></div>" +
    "<input id='studyGuideSearch' class='study-guide-search' type='search' placeholder='جست‌وجوی عنوان، فرمول یا مفهوم…' value='"+esc(guideSearch)+"'>" +
    "<select id='studyGuideChapter' class='study-guide-chapter'><option value='all'>همه فصل‌ها و کارگاه‌ها</option>"+chapters.map(ch=>"<option value='"+esc(ch.id)+"'>فصل "+esc(ch.id)+" · "+esc(ch.title)+"</option>").join("")+"</select>" +
    "<div class='study-guide-layout'><div id='studyGuideResults' class='study-guide-results'></div><div id='studyGuideDetail' class='study-guide-detail'></div></div>";
  const currentLabel = $("#studyCurrentLessonLabel");
  if (currentLabel) {
    const lesson = current || null;
    currentLabel.textContent = lesson ? lesson.id + " · " + lesson.title : "هنوز انتخاب نشده";
  }
  $("#studyGuideSearch").addEventListener("input", event => {
    guideSearch = event.target.value;
    renderGuideResults();
  });
  $("#studyGuideChapter").value = guideChapter;
  $("#studyGuideChapter").addEventListener("change", event => {
    guideChapter = event.target.value;
    renderGuideResults();
  });
  renderGuideResults();
  renderGuideDetail();
}
launcher.addEventListener("click", event => {
  const button = event.target.closest("[data-open-tool]");
  if (button) openTool(button.dataset.openTool);
});
panel.addEventListener("click", event => {
  const calc = event.target.closest("[data-calc]");
  if (calc) { appendCalc(calc.dataset.calc); return; }
  const result = event.target.closest("[data-guide-id]");
  if (result) {
    guideLessonId = result.dataset.guideId;
    renderGuideResults(); renderGuideDetail(); return;
  }
  const useCurrent = event.target.closest("[data-use-current]");
  if (useCurrent) {
    setCurrentLesson(useCurrent.dataset.useCurrent);
    renderGuide(); return;
  }
  const action = event.target.closest("[data-tool-action]");
  if (!action) return;
  if (action.dataset.toolAction === "close") closeTools();
  if (action.dataset.toolAction === "current-guide") {
    const lesson = getCurrentLesson();
    if (lesson) { guideLessonId = lesson.id; renderGuide(); }
  }
});
panel.addEventListener("input", event => {
  if (event.target.id === "studyCalcDisplay") calculatorFresh = false;
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !panel.classList.contains("hidden")) {
    closeTools();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }
}, true);

window.AlgebraStudyTools = {
  setCurrentLesson,
  openCalculator:() => openTool("calculator"),
  openGuide:() => openTool("guide"),
  close:closeTools
};
})();