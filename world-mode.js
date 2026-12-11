(() => {
"use strict";
const chapters = window.ACADEMY_CHAPTERS || [];
const api = window.AlgebraGameAPI;
if (!api || !chapters.length) return;
const $ = s => document.querySelector(s);
const colors = ["#d9aa5d","#68b6bd","#7c9bd1","#d17f69","#9a8bca","#78a96e","#c18a61","#59a6a0","#8e9dc4","#d38e55","#bd9c5e","#9c8bba"];
const radius = 84;
const gates = chapters.map((chapter, i) => {
  const angle = -Math.PI / 2 + i * (Math.PI * 2 / chapters.length);
  const x = Math.round(Math.cos(angle) * radius);
  const z = Math.round(Math.sin(angle) * radius);
  const length = Math.hypot(x, z) || 1;
  const ux = x / length, uz = z / length;
  return {
    chapter, index:i, x, z, ux, uz, color:colors[i % colors.length],
    npcX:x - ux * 12, npcZ:z - uz * 12,
    name:"استاد " + chapter.title
  };
});
let selectedTarget = null;
let activeGate = null;
let activeLesson = null;
let activeWorkshop = false;
let visualParts = 4;
let attempts = 0;
const STORAGE_KEY = "algebraAdventureAcademy_v1";
let progressCache = null;

function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}
function fa(value) {
  return String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
}
function loadProgress() {
  if (progressCache) return progressCache;
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw || typeof raw !== "object") {
      progressCache = {version:1,completed:{},attempts:{},xp:0,review:[],current:"0.1",streak:0,lastSolved:null};
      return progressCache;
    }
    progressCache = {
      version:1,
      completed:raw.completed && typeof raw.completed === "object" ? raw.completed : {},
      attempts:raw.attempts && typeof raw.attempts === "object" ? raw.attempts : {},
      xp:Number.isFinite(raw.xp) ? raw.xp : 0,
      review:Array.isArray(raw.review) ? raw.review : [],
      current:raw.current || "0.1",
      streak:Number.isFinite(raw.streak) ? raw.streak : 0,
      lastSolved:raw.lastSolved || null
    };
    return progressCache;
  } catch (e) {
    progressCache = {version:1,completed:{},attempts:{},xp:0,review:[],current:"0.1",streak:0,lastSolved:null};
    return progressCache;
  }
}
function persistProgress(state) {
  progressCache = state;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}
function normalize(value) {
  const digits = {"۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9","٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9"};
  return String(value || "").trim()
    .replace(/[۰-۹٠-٩]/g, d => digits[d] || d)
    .replace(/[يى]/g,"ی").replace(/ك/g,"ک")
    .replace(/[−–—]/g,"-").replace(/[×·]/g,"*").replace(/÷/g,"/")
    .replace(/≤/g,"<=").replace(/≥/g,">=")
    .replace(/٫/g,".").replace(/٬/g,"")
    .replace(/²/g,"^2").replace(/³/g,"^3")
    .toLowerCase().replace(/\s+/g,"");
}
function isCorrect(lesson, value) {
  const candidate = normalize(value);
  if (!candidate) return false;
  return [lesson.answer].concat(lesson.accepted || []).some(answer => normalize(answer) === candidate);
}
function chapterStats(chapter) {
  const state = loadProgress();
  const done = chapter.lessons.filter(ls => !!state.completed[ls.id]).length;
  return {done,total:chapter.lessons.length,percent:Math.round(done / Math.max(1,chapter.lessons.length) * 100)};
}
function totalStats() {
  const state = loadProgress();
  const total = chapters.reduce((n,ch)=>n+ch.lessons.length,0);
  const done = chapters.reduce((n,ch)=>n+ch.lessons.filter(ls=>!!state.completed[ls.id]).length,0);
  return {done,total,percent:Math.round(done / Math.max(1,total) * 100)};
}
function setDialog(html, workshop) {
  api.openDialog(html);
  const shade = $("#dialogShade"), dialog = $("#dialog");
  if (shade) shade.classList.toggle("world-workshop-shade", !!workshop);
  if (dialog) dialog.classList.toggle("world-workshop-dialog", !!workshop);
}
function openWorldMap() {
  const stats = totalStats();
  const cards = gates.map(g => {
    const s = chapterStats(g.chapter);
    return "<article class='world-zone-card' style='--zone-color:"+g.color+"'>" +
      "<div class='world-zone-icon'>"+esc(g.chapter.icon)+"</div>" +
      "<div class='world-zone-copy'><b>فصل "+fa(g.chapter.id)+" · "+esc(g.chapter.title)+"</b>" +
      "<small>"+esc(g.chapter.zone)+"</small>" +
      "<div class='world-mini-track'><i style='width:"+s.percent+"%'></i></div>" +
      "<small>"+fa(s.done)+" از "+fa(s.total)+" مأموریت · "+fa(s.percent)+"٪</small></div>" +
      "<button class='card-btn secondary' data-world-route='"+esc(g.chapter.id)+"'>مسیریابی</button>" +
      "</article>";
  }).join("");
  setDialog(
    "<div class='world-map-head'><span class='world-kicker'>OPEN WORLD ACADEMY</span><h2>نقشه جهان آموزشی</h2>" +
    "<p class='sub'>در ۱۲ منطقه شهر آزادانه حرکت کن: ۱۱ فصل کتاب و یک کارگاه تکمیلی مدل‌سازی؛ هر دروازه مأموریت‌های همان منطقه را باز می‌کند.</p>" +
    "<div class='world-total'><b>"+fa(stats.done)+" / "+fa(stats.total)+"</b><span>مأموریت تکمیل‌شده</span><div class='world-mini-track'><i style='width:"+stats.percent+"%'></i></div></div></div>" +
    "<div class='world-zone-list'>"+cards+"</div>" +
    "<p class='sub world-footnote'>پس از مسیریابی، خودت با حرکت در شهر به دروازه برس و با کلید E با استاد منطقه گفت‌وگو کن.</p>",
    false
  );
  $("#dialogContent").querySelectorAll("[data-world-route]").forEach(button => {
    button.addEventListener("click", () => {
      const gate = gates.find(g => g.chapter.id === button.dataset.worldRoute);
      if (!gate) return;
      selectedTarget = gate;
      api.setWaypoint(gate.npcX, gate.npcZ);
      api.notify("مسیر منطقه «"+gate.chapter.title+"» روی نقشه مشخص شد؛ خودت به آنجا برو.");
      $("#dialogShade").classList.add("hidden");
    });
  });
}
function openChapter(gate) {
  activeGate = gate;
  const stats = chapterStats(gate.chapter);
  const state = loadProgress();
  const lessons = gate.chapter.lessons.map((lesson, index) => {
    const done = !!state.completed[lesson.id];
    return "<article class='world-lesson-card "+(done?"is-done":"")+"' style='--zone-color:"+gate.color+"'>" +
      "<div class='world-lesson-code'>"+fa(lesson.id)+"</div><div class='world-lesson-copy'><b>"+esc(lesson.title)+"</b>" +
      "<small>"+(done?"✓ تکمیل شده":"مأموریت باز")+"</small></div>" +
      "<button class='card-btn "+(done?"secondary":"primary")+"' data-world-lesson='"+esc(lesson.id)+"'>"+(done?"ورود دوباره":"شروع مأموریت")+"</button>" +
      "</article>";
  }).join("");
  setDialog(
    "<div class='world-map-head'><span class='world-kicker'>"+esc(gate.chapter.zone)+"</span><h2>"+esc(gate.chapter.icon)+" "+esc(gate.chapter.title)+"</h2>" +
    "<p class='sub'>"+esc(gate.chapter.intro)+"</p>" +
    "<div class='world-total'><b>"+fa(stats.done)+" / "+fa(stats.total)+"</b><span>پیشرفت این منطقه</span><div class='world-mini-track'><i style='width:"+stats.percent+"%'></i></div></div></div>" +
    "<div class='world-lesson-list'>"+lessons+"</div>",
    false
  );
  $("#dialogContent").querySelectorAll("[data-world-lesson]").forEach(button => {
    button.addEventListener("click", () => {
      const lesson = gate.chapter.lessons.find(ls => ls.id === button.dataset.worldLesson);
      if (lesson) startLesson(gate, lesson);
    });
  });
}
function startLesson(gate, lesson) {
  activeGate = gate;
  activeLesson = lesson;
  if (window.AlgebraStudyTools) window.AlgebraStudyTools.setCurrentLesson(lesson.id);
  activeWorkshop = true;
  visualParts = 4;
  attempts = 0;
  const px = gate.x - gate.ux * 14;
  const pz = gate.z - gate.uz * 14;
  const yaw = Math.atan2(-gate.ux, -gate.uz);
  api.pause();
  api.teleport(px,pz);
  api.setCamera(yaw,.27,13);
  renderLesson();
}
function renderLesson(feedbackHtml) {
  const lesson = activeLesson, gate = activeGate;
  if (!lesson || !gate) return;
  const already = !!loadProgress().completed[lesson.id];
  const html =
    "<div class='world-workshop-top'><span class='world-kicker'>کارگاه سه‌بعدی · فصل "+fa(gate.chapter.id)+"</span>" +
    "<h2>"+esc(lesson.title)+"</h2><div class='world-lesson-meta'>"+esc(gate.chapter.title)+" · مبحث "+fa(lesson.id)+(already?" · قبلاً تکمیل شده":"")+"</div></div>" +
    "<div class='world-model-card'><div><b>مدل زنده سه‌بعدی</b><small>تعداد قطعات مدل را تغییر بده و تغییر سازه را در شهر ببین.</small></div>" +
    "<div class='world-model-controls'><button type='button' data-world-parts='-1' aria-label='کم کردن قطعات'>−</button><b id='worldPartsCount'>"+fa(visualParts)+"</b><button type='button' data-world-parts='1' aria-label='افزودن قطعات'>+</button></div></div>" +
    "<details class='world-teaching'><summary>آموزش کوتاه، قاعده و مثال</summary><p>"+esc(lesson.concept)+"</p><p><b>قاعده:</b> "+esc(lesson.rule)+"</p><p><b>مثال:</b> <bdi dir='ltr'>"+esc(lesson.example)+"</bdi></p></details>" +
    "<div class='world-mission'><span>مأموریت در جهان</span><p>"+esc(lesson.mission)+"</p><div class='world-question'><b>چالش:</b> "+esc(lesson.question)+"</div></div>" +
    "<form id='worldAnswerForm' class='world-answer-form'><label for='worldAnswer'>پاسخ را وارد کن</label><div><input id='worldAnswer' autocomplete='off' placeholder='مثلاً 5 یا 11/12' required><button class='primary' type='submit'>بررسی</button></div></form>" +
    "<button class='world-hint-button' id='worldHintButton' type='button'>نمایش راهنمایی</button><div class='world-hint hidden' id='worldHint'>"+esc(lesson.hint)+"</div>" +
    "<div id='worldFeedback'>"+(feedbackHtml||"")+"</div>" +
    "<div class='world-bottom-actions'><button type='button' class='secondary' id='worldExit'>بازگشت به شهر</button></div>";
  setDialog(html,true);
  bindLessonControls();
}
function bindLessonControls() {
  $("#dialogContent").querySelectorAll("[data-world-parts]").forEach(button => {
    button.addEventListener("click", () => {
      visualParts = Math.max(1,Math.min(10,visualParts + Number(button.dataset.worldParts)));
      const count = $("#worldPartsCount");
      if (count) count.textContent = fa(visualParts);
    });
  });
  const hint = $("#worldHintButton");
  if (hint) hint.addEventListener("click", () => {
    $("#worldHint").classList.toggle("hidden");
    hint.textContent = $("#worldHint").classList.contains("hidden") ? "نمایش راهنمایی" : "پنهان کردن راهنمایی";
  });
  const form = $("#worldAnswerForm");
  if (form) form.addEventListener("submit", event => {
    event.preventDefault();
    const value = $("#worldAnswer").value;
    if (!normalize(value)) return;
    attempts++;
    const state = loadProgress();
    state.attempts[activeLesson.id] = (state.attempts[activeLesson.id] || 0) + 1;
    if (!isCorrect(activeLesson,value)) {
      state.streak = 0;
      if (!state.review.includes(activeLesson.id)) state.review.push(activeLesson.id);
      persistProgress(state);
      const feedback = $("#worldFeedback");
      feedback.innerHTML = "<div class='world-feedback bad'><b>هنوز پاسخ درست نیست.</b><p>دوباره مسئله را بررسی کن؛ می‌توانی از راهنمایی یا مدل سه‌بعدی کمک بگیری.</p></div>";
      return;
    }
    const first = !state.completed[activeLesson.id];
    state.completed[activeLesson.id] = true;
    state.review = state.review.filter(id => id !== activeLesson.id);
    state.streak += 1;
    state.lastSolved = activeLesson.id;
    state.current = activeLesson.id;
    if (first) state.xp += attempts === 1 ? 25 : 15;
    persistProgress(state);
    if (first) api.award(45,15);
    else api.award(5,2);
    const steps = (activeLesson.solution || []).map(step => "<li>"+esc(step)+"</li>").join("");
    const nextIndex = activeGate.chapter.lessons.findIndex(ls => ls.id === activeLesson.id) + 1;
    const hasNext = nextIndex < activeGate.chapter.lessons.length;
    const nextButton = hasNext ? "<button class='primary' type='button' id='worldNext'>مأموریت بعدی</button>" : "";
    $("#worldFeedback").innerHTML =
      "<div class='world-feedback good'><b>آفرین! سازه یا سامانه این مرحله فعال شد.</b><p>"+(first?"مبحث تکمیل شد و امتیاز گرفتی.":"این مبحث قبلاً تکمیل شده بود؛ پاسخ دوباره درست است.")+"</p>" +
      "<details open><summary>راه‌حل تشریحی</summary><ol>"+steps+"</ol><p><b>چرا؟</b> "+esc(activeLesson.why)+"</p></details>" +
      "<div class='world-solved-actions'>"+nextButton+"<button class='secondary' type='button' id='worldSolvedExit'>بازگشت به جهان</button></div></div>";
    $("#worldAnswerForm").querySelector("input").disabled = true;
    $("#worldAnswerForm").querySelector("button").disabled = true;
    const next = $("#worldNext");
    if (next) next.addEventListener("click", () => startLesson(activeGate,activeGate.chapter.lessons[nextIndex]));
    const exit = $("#worldSolvedExit");
    if (exit) exit.addEventListener("click", closeWorkshop);
    api.notify(first ? "مأموریت "+activeLesson.id+" تکمیل شد؛ پیشرفت آکادمی و بازی ذخیره شد." : "پاسخ درست بود.");
  });
  const exit = $("#worldExit");
  if (exit) exit.addEventListener("click",closeWorkshop);
}
function closeWorkshop() {
  if (!activeWorkshop) return;
  activeWorkshop = false;
  activeLesson = null;
  const shade = $("#dialogShade"), dialog = $("#dialog");
  shade.classList.add("hidden");
  shade.classList.remove("world-workshop-shade");
  dialog.classList.remove("world-workshop-dialog");
  api.resume();
  api.notify("به جهان آزاد برگشتی؛ منطقه بعدی را خودت کشف کن.");
}
function drawGate(box, gate) {
  const x=gate.x,z=gate.z,s=chapterStats(gate.chapter),col=s.done===s.total?"#e9c66c":gate.color;
  box(x,.03,z,14,.3,14,"#344b49");
  box(x,.22,z+8,5,.18,7,"#66786b");
  box(x,3.55,z, .75,7,.8,col);
  box(x-4,3.55,z,.75,7,.8,col);
  box(x+4,3.55,z,.75,7,.8,col);
  box(x,7.2,z,9,.75,.9,col);
  box(x,1.15,z,.55,2.1,.55,"#e7d09b");
  box(x-6,1.5,z-5,1.1,2.6,1.1,"#425c5a");
  box(x+6,1.5,z-5,1.1,2.6,1.1,"#425c5a");
  for(let i=0;i<Math.min(5,s.done);i++) box(x-4+i*2,8.1,z,.9,.42,.8,"#f1d48a");
  const count=gate.index%4+2;
  for(let i=0;i<count;i++) box(x-((count-1)*.7)+i*1.4,2.5+(i%2)*.7,z-1,.8,.8,.8,col);
}
function drawWorkshop(box) {
  if (!activeWorkshop || !activeGate || !activeLesson) return;
  const x=activeGate.x,z=activeGate.z,n=visualParts;
  box(x,.28,z,23,.35,18,"#314b4b");
  box(x,.48,z,21,.08,16,"#728078");
  box(x,.55,z-7,18,.1,.25,"#d4c18a");
  for(let i=-5;i<=5;i++) box(x+i*1.7,.67,z-7,.12,.35,.35,"#d7c58c");
  const chapter=activeGate.chapter.id;
  if(chapter==="0"){
    box(x,.82,z-2,12,.32,1,"#8a806e");
    for(let i=0;i<n;i++) box(x-5.2+i*1.15,1.2,z-2, .75,.75,.75,i%2?"#61b8b2":"#d6a85f");
    for(let i=0;i<8;i++) box(x-5.6+i*1.6,.78,z+3,1.3,.24,1.6,i<n?"#63b2a1":"#51645e");
  } else if(chapter==="1"){
    box(x,.85,z-1,.9,5,.9,"#d2b579");
    box(x,3.25,z-1,15,.55,.65,"#d8c99a");
    box(x-5,.55,z-1,5,.25,4,"#69aab7");
    box(x+5,.55,z-1,5,.25,4,"#c98e58");
    for(let i=0;i<n;i++) box(x-6.5+i*1.05,.95,z-1, .8,.8,.8,"#4f9fa8");
    for(let i=0;i<Math.max(1,8-n);i++) box(x+4+i*.7,1.05,z-1,.62,.9,.62,"#d5a35b");
  } else if(chapter==="2"){
    for(let i=-5;i<=5;i++){
      box(x+i*1.6,.62,z, .08,.08,15,"#aab5a1");
      box(x,.62,z+i*1.4,15,.08,.08,"#aab5a1");
    }
    box(x,.78,z, .18,.18,17,"#e5d7a7");
    box(x,.78,z,17,.18,.18,"#e5d7a7");
    for(let i=-5;i<=5;i++) box(x+i*1.4,.95+(i+n-4)*(i+n-4)*.045,z-i*1.0,.48,.48,.48,i%2?"#d4a15f":"#66aeb7");
  } else if(chapter==="3"){
    box(x,.9,z-2,18,.25,1,"#c9b886");
    for(let i=0;i<11;i++) box(x-8+i*1.6,.9,z-2,.12,.45,.5,"#eee0b7");
    for(let i=0;i<n;i++) box(x-7+i*1.25,1.0,z+1,1.1,.15,1.2,"#5da99e");
    box(x-7+n*1.25,1.15,z-2,.8,.8,.8,"#e2a35c");
    box(x+7,1.05,z-2,2,.15,1.2,"#5da99e");
  } else if(chapter==="4"){
    for(let i=0;i<9;i++){
      box(x-6+i*1.5,.72,z-2+i*.9,.55,.55,.55,"#d17f69");
      box(x-6+i*1.5,.72,z+5-i*.9,.55,.55,.55,"#639cce");
    }
    box(x,.95,z+1.5,1.4,1.4,1.4,"#e6c46f");
  } else if(chapter==="5"){
    for(let i=0;i<n;i++){
      box(x-6+(i%5)*2.5,.95,z-3+Math.floor(i/5)*3,2.1,.7,1.9,"#69a7b0");
      box(x-6+(i%5)*2.5,1.6,z-3+Math.floor(i/5)*3,.7,.55,.7,"#e1b45e");
    }
  } else if(chapter==="6"){
    for(let row=0;row<Math.min(5,n);row++) for(let col=0;col<Math.min(5,Math.max(2,7-n));col++)
      box(x-5+col*2,.88+row*.7,z-3+row*1.5,1.8,.58,1.3,(row+col)%2?"#73aa8a":"#d0a45f");
    box(x,.72,z+6,12,.18,.4,"#d9c99a");
  } else if(chapter==="7"){
    box(x-4,.9,z-1,5,.3,5,"#6e9fa8");
    box(x+4,.9,z-1,5,.3,5,"#b58e65");
    for(let i=0;i<12;i++){
      box(x-9+i*1.5,1.15,z+4,1.1,.25,1.8,i<n?"#d5a65f":"#53655f");
    }
    for(let i=0;i<n;i++) box(x-5+i*1.1,1.75,z-1,.8,.8,.8,"#e6c46e");
  } else if(chapter==="8"){
    for(let row=0;row<Math.min(5,n);row++) for(let col=0;col<Math.min(5,n);col++)
      box(x-5+col*2,.75+((row+col)%2)*.12,z-4+row*2,1.45,.9,1.45,(row+col)%2?"#6ca8b0":"#d1a45f");
    box(x,.95,z+6,7,.25,1,"#e3cf9b");
    box(x-3,1.2,z+6,.3,.7,.3,"#e3cf9b");
    box(x+3,1.2,z+6,.3,.7,.3,"#e3cf9b");
  } else if(chapter==="9"){
    for(let i=-5;i<=5;i++){
      const y=.7+(i*i)*.16;
      box(x+i*1.35,y,z-1,.72,.72,.72,"#d08c53");
      box(x+i*1.35,.62,z-1,.08,.08,1.1,"#e7d9ae");
    }
    box(x,.75,z-1, .12,.12,14,"#e7d9ae");
    for(let i=0;i<n;i++) box(x-5+i*1.15,.82,z+5,.7,.3,.7,"#65a8a0");
  } else if(chapter==="10"){
    box(x-5,1.5,z-1,3,3,3,"#6099a5");
    box(x,2.4,z-1,3,4.8,3,"#9f865d");
    box(x+5,1.5,z-1,3,3,3,"#d1a15e");
    box(x-2.5,2.0,z-1,2.3,.24,.25,"#d5d9bb");
    box(x+2.5,2.0,z-1,2.3,.24,.25,"#d5d9bb");
    for(let i=0;i<n;i++) box(x+5,3.3+i*.55,z-1,1.25,.45,1.25,"#e4c16d");
    for(let i=0;i<4;i++) box(x-5,1.0+i*.6,z+3,1,.45,1,"#62a9af");
  } else if(chapter==="11"){
    box(x-6,1.25,z-1,4.5,2.2,4,"#568f96");
    box(x,1.55,z-1,3.2,3.1,3.5,"#9b865e");
    box(x+6,1.25,z-1,4.5,2.2,4,"#c28b56");
    box(x-3.1,2.05,z-1,2.4,.22,.25,"#e2d4a9");
    box(x+3.1,2.05,z-1,2.4,.22,.25,"#e2d4a9");
    for(let i=0;i<n;i++) box(x-7+i*1.1,2.65,z+4,.72,.72,.72,i%2?"#dfb86c":"#68b2a7");
    for(let i=0;i<Math.min(n,6);i++) box(x+3+i*.95,.85,z+4,.7,.7,.7,i%2?"#d7a260":"#6ba7ba");
    box(x,3.65,z+3,2.2,.35,1.6,"#e5ca87");
    box(x-1.6,2.2,z+3,1.2,.18,.18,"#e5ca87");
    box(x+1.6,2.2,z+3,1.2,.18,.18,"#e5ca87");
  }
  for(let i=0;i<5;i++){
    box(x-9+i*4.5,.68,z+7,1.4,.16,1.4,i<n?"#d8c18a":"#4d625b");
  }
}
function draw(scene) {
  if (!scene || typeof scene.box !== "function") return;
  gates.forEach(g => drawGate(scene.box,g));
  drawWorkshop(scene.box);
}
function drawMiniMap(ctx, point) {
  gates.forEach(g => {
    const p=point(g.x,g.z), s=chapterStats(g.chapter);
    ctx.fillStyle=s.done===s.total?"#f1d18a":g.color;
    ctx.fillRect(p[0]-3,p[1]-3,6,6);
  });
}
function objective(player) {
  if (selectedTarget) {
    const d=Math.round(Math.hypot(player.x-selectedTarget.npcX,player.z-selectedTarget.npcZ));
    if (d<5) {
      const gate=selectedTarget;
      selectedTarget=null;
      return "به "+gate.chapter.title+" رسیدی؛ با استاد منطقه کلید E را بزن.";
    }
    return "مقصد: "+selectedTarget.chapter.title+" · "+fa(d)+" متر";
  }
  const near=gates.map(g=>({g,d:Math.hypot(player.x-g.npcX,player.z-g.npcZ)})).sort((a,b)=>a.d-b.d)[0];
  if (near && near.d<22) {
    const s=chapterStats(near.g.chapter);
    return near.g.chapter.title+" · "+fa(s.done)+" از "+fa(s.total)+" مأموریت · با استاد گفت‌وگو کن.";
  }
  return null;
}
function talk(npc) {
  const gate=gates.find(g=>"academy-"+g.chapter.id===npc.id);
  if (gate) { openChapter(gate); return true; }
  return false;
}
gates.forEach(g => api.registerNpc({
  id:"academy-"+g.chapter.id,
  name:g.name,
  role:"استاد منطقه آموزشی",
  district:g.chapter.zone,
  x:g.npcX,z:g.npcZ,
  color:g.color,
  icon:g.chapter.icon
}));
window.AlgebraWorldScene = {draw,drawMiniMap,objective,talk,openMap:openWorldMap};
window.addEventListener("storage", event => { if (event.key === STORAGE_KEY) progressCache = null; });
const worldButton = $("#hud nav button[data-panel='world']");
if (worldButton) worldButton.title = "نقشه ۱۱ منطقه و ۸۷ مأموریت آموزشی";
const shade=$("#dialogShade");
if (shade) shade.addEventListener("click",e => {
  if (e.target===shade && activeWorkshop) closeWorkshop();
});
const closeButton=$("#closeDialog");
if (closeButton) closeButton.addEventListener("click",() => {
  if (activeWorkshop) closeWorkshop();
});
})();