import { initMascot } from "./mascot";
import { initClips } from "./clips";
import { initExamDemo } from "./exam-demo";
import { pointsPerAward } from "../content/scoring";
const questions = [
  {
    title: "Для чего тебе сейчас нужен ИИ?",
    options: [
      ["study", "Подготовиться к семинару"],
      ["exam", "Подготовить экзаменационный билет"],
      ["slides", "Сделать презентацию к докладу"],
      ["project", "Собрать свой первый проект"],
    ],
  },
  {
    title: "Как часто ты пользуешься нейросетями?",
    options: [
      ["new", "Пробую впервые"],
      ["some", "Иногда обращаюсь за помощью"],
      ["regular", "Использую регулярно"],
    ],
  },
  {
    title: "Сколько времени у тебя есть?",
    options: [
      ["short", "До 10 минут"],
      ["long", "Могу пройти весь трек"],
    ],
  },
];
const panels = [...document.querySelectorAll<HTMLElement>("[data-panel]")];
const buttons = [
  ...document.querySelectorAll<HTMLButtonElement>("[data-complete]"),
];
const lessonIds = buttons.map((b) => b.dataset.complete!);
const heroIntro = document.querySelector<HTMLElement>(".hero-copy > p")!;
const firstVisitIntro = heroIntro.textContent;
const key = "iinitiative-practicum-v2";
const legacy = "iinitiative-demo-v1";
type Progress = { answers: string[]; done: string[]; last: string; pendingRecommendation: boolean };
const empty = (): Progress => ({ answers: [], done: [], last: "", pendingRecommendation: false });
let state = empty();
let persistent = true;
const validAnswers = (answers: unknown): answers is string[] =>
  Array.isArray(answers) &&
  answers.length === questions.length &&
  answers.every((v, i) => questions[i].options.some(([id]) => id === v));
try {
  const modern = localStorage.getItem(key);
  const saved = JSON.parse(modern ?? localStorage.getItem(legacy) ?? "null");
  if (validAnswers(saved?.answers)) state.answers = saved.answers;
  state.pendingRecommendation = saved?.pendingRecommendation === true && state.answers.length > 0;
  if (Array.isArray(saved?.done))
    state.done = [
      ...new Set<string>(
        saved.done.filter((id: string) => lessonIds.includes(id) || id === "verify"),
      ),
    ];
  if (!modern && saved?.completed === true) state.done = ["lesson"];
  if (lessonIds.includes(saved?.last)) state.last = saved.last;
  if (saved?.last === "verify") state.last = "exam";
} catch {
  /* A new session is usable with blocked or damaged storage. */
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    persistent = false;
  }
}
function one<T extends HTMLElement = HTMLElement>(
  sel: string,
  root: ParentNode = document,
): T {
  const result = root.querySelector<T>(sel);
  if (!result) throw new Error("Missing element " + sel);
  return result;
}
let step = 0;
let draft = [...state.answers];
const form = one<HTMLFormElement>("#quiz-form");
const field = one<HTMLFieldSetElement>("#quiz-step");
const next = one<HTMLButtonElement>("#quiz-next");
function drawQuiz(focus = false) {
  const question = questions[step];
  field.replaceChildren();
  const legend = document.createElement("legend");
  legend.textContent = question.title;
  legend.tabIndex = -1;
  field.append(legend);
  for (const [value, text] of question.options) {
    const label = document.createElement("label");
    label.className = "choice";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "answer";
    input.value = value;
    input.checked = draft[step] === value;
    label.append(input, document.createTextNode(text));
    field.append(label);
  }
  one("#quiz-progress").textContent = "Вопрос " + (step + 1) + " из 3";
  document
    .querySelectorAll(".meter i")
    .forEach((item, i) => item.classList.toggle("filled", i <= step));
  next.disabled = !draft[step];
  next.textContent = step === 2 ? "Показать мой трек" : "Дальше";
  one("#quiz-back").hidden = step === 0;
  if (focus) legend.focus();
}
const menuButton = one<HTMLButtonElement>(".menu-button");
const drawer = one<HTMLDialogElement>("#course-menu");
menuButton.addEventListener("click", () => {
  if (drawer.open) return;
  drawer.showModal();
  menuButton.setAttribute("aria-expanded", "true");
});
drawer.addEventListener("close", () => {
  menuButton.setAttribute("aria-expanded", "false");
});
one(".drawer-close", drawer).addEventListener("click", () => drawer.close());
drawer.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>("a");
  if (link) {
    drawer.close();
    if (link.hash === location.hash || (!location.hash && link.hash === "#home")) show(true);
  } else if (event.target === drawer) {
    const rect = drawer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX >= rect.right ||
        event.clientY < rect.top || event.clientY >= rect.bottom) drawer.close();
  }
});
function routeOf(id: string) {
  return ["project", "test"].includes(id)
    ? ["project", "test"]
    : ["lesson", "exam", "slides"];
}
const servicePicker = one<HTMLSelectElement>("#skill-service");
const guideNames: Record<string, string> = { chatgpt: "в ChatGPT", giga: "в GigaChat", alice: "в Алису", claude: "в Claude" };
function showSkillService() {
  const service = servicePicker.value;
  for (const item of document.querySelectorAll<HTMLElement>("[data-service]")) {
    item.hidden = !item.dataset.service!.split(" ").includes(service);
  }
  one("[data-guide-name]").textContent = guideNames[service];
}
servicePicker.addEventListener("change", () => {
  showSkillService();
  one<HTMLDetailsElement>("[data-install-guide]").open = true;
});
showSkillService();
const placeGoal = one<HTMLSelectElement>("#place-goal");
const placeResults: Record<string, [string, string]> = {
  quiet: ["Читальный уголок", "Стол у окна для одного человека. Здесь принято читать и работать в тишине."],
  group: ["Стол для обсуждений", "За общим столом можно разложить заметки и обсудить проект вчетвером."],
  call: ["Подходящего места пока нет", "В этом списке нет места для звонков. Выбери другое занятие, чтобы вернуться к подбору."],
};
placeGoal.addEventListener("change", () => {
  const [title, description] = placeResults[placeGoal.value] ?? ["Место для занятия", "Выбери занятие, чтобы посмотреть результат."];
  one("[data-place-title]").textContent = title;
  one("[data-place-text]").textContent = description;
});
const ratingBody = one<HTMLTableSectionElement>("[data-rating]");
const ratingEntries = Array.from(ratingBody.rows, row => ({
  row,
  sampleScore: Number(row.cells[2].textContent),
  self: row.dataset.player === "self",
}));
function drawRating(score: number) {
  const ranking = ratingEntries.map(entry => ({ ...entry, score: entry.self ? score : entry.sampleScore }))
    .sort((a, b) => b.score - a.score);
  let rank = 1;
  ranking.forEach((entry, index) => {
    if (index > 0 && entry.score !== ranking[index - 1].score) rank = index + 1;
    entry.row.cells[0].textContent = String(rank);
    entry.row.cells[2].textContent = String(entry.score);
    ratingBody.append(entry.row);
  });
  one("[data-score]").textContent = String(score);
}
const goalLabels: Record<string, string> = {
  lesson: "семинар", exam: "экзамен", slides: "слайды", project: "проект",
};
const continuationLabels: Record<string, string> = {
  lesson: "Продолжить с семинара", exam: "Продолжить с экзамена",
  slides: "Продолжить со слайдов", project: "Продолжить с идеи проекта",
  test: "Продолжить с прототипа",
};
function drawState() {
  const [goal, level, time] = state.answers;
  const first = goal === "project" || goal === "exam" || goal === "slides" ? goal : "lesson";
  // Completions of the retired rehearsal lesson still count toward the first achievement.
  const currentDone = state.done.filter(id => lessonIds.includes(id)).length;
  const preferred = state.last || first;
  const incomplete = (id: string) => !state.done.includes(id);
  const previous = incomplete(preferred) ? preferred
    : routeOf(preferred).find(incomplete) ?? lessonIds.find(incomplete);
  const resume = state.pendingRecommendation ? first : previous;
  const alternate = one<HTMLAnchorElement>("[data-previous-lesson]");
  alternate.hidden = !state.pendingRecommendation || !previous || previous === first || !state.last;
  if (!alternate.hidden && previous) {
    alternate.href = "#" + previous;
    alternate.textContent = continuationLabels[previous];
  }
  const hero = one<HTMLAnchorElement>("[data-hero-action]");
  hero.href = "#" + (resume || "achievements");
  one("span", hero).textContent = !resume
    ? "Посмотреть прогресс"
    : state.pendingRecommendation
      ? (incomplete(first) ? "Открыть" : "Повторить") + " урок про " + goalLabels[first]
    : state.done.length || state.last
      ? "Продолжить практику"
      : goal ? "Открыть подобранный урок" : "Сделать карточку к семинару";
  const returning = Boolean(state.done.length || state.last || goal);
  const resumePanel = panels.find((panel) => panel.dataset.panel === resume);
  heroIntro.textContent = !returning
    ? firstVisitIntro
    : resumePanel
      ? "Твоя практика: «" +
        one("h1", resumePanel).textContent +
        "». Пройдено уроков: " +
        currentDone +
        " из " +
        lessonIds.length +
        "."
      : "Ты прошёл оба трека. Инструкции ко всем урокам собраны в библиотеке.";
  for (const icon of document.querySelectorAll<HTMLElement>("[data-track-icon]")) {
    icon.hidden = icon.dataset.trackIcon !== (first === "project" ? "build" : "study");
  }
  one("[data-recommend-title]").textContent =
    one("h1", one('[data-panel="' + first + '"]')).textContent;
  const prep =
    level === "new"
      ? "Начни с разобранного примера."
      : level === "regular"
        ? "Возьми свою задачу для практики."
        : "Сравни пример со своим обычным запросом.";
  const duration =
    time === "long"
      ? "Можно пройти весь трек подряд."
      : first === "slides" ? "Запланируй около 12 минут. Если времени меньше, начни с плана слайдов."
      : first !== "lesson"
        ? "Первая практика займёт около 10 минут."
        : "Первая практика займёт около 8 минут.";
  one("[data-recommend-reason]").textContent =
    (first === "project"
      ? "Соберёшь карточку своей идеи. "
      : first === "slides" ? "Превратишь доклад в план презентации. " : first === "exam" ? "Разберёшь пример экзаменационного билета. " : "Подготовишь карточку к семинару. ") +
    prep +
    " " +
    duration;
  const rec = one<HTMLAnchorElement>("[data-recommend-action]");
  rec.href = "#" + first;
  const replay = state.done.includes(first);
  one("span", rec).textContent = replay ? "Повторить урок" : "Открыть урок";
  const other = replay ? routeOf(first).find(incomplete) : undefined;
  const nextRecommendation = one<HTMLAnchorElement>("[data-next-recommendation]");
  nextRecommendation.hidden = !other;
  if (other) {
    nextRecommendation.href = "#" + other;
    nextRecommendation.textContent = "Следующий урок: " + one("h1", one('[data-panel="' + other + '"]')).textContent;
  }
  for (const badge of document.querySelectorAll<HTMLElement>("[data-status]")) {
    const done = state.done.includes(badge.dataset.status!);
    badge.textContent = done ? "Пройден" : "Текст и практика";
    badge.classList.toggle("done", done);
  }
  const completedAwards = new Map<string, HTMLElement>();
  const awards = document.querySelectorAll<HTMLElement>("[data-award]");
  for (const award of awards) {
    const required = award.dataset.required!.split(" ").filter(Boolean);
    const finished = state.done.filter(id => required.includes(id));
    const trigger = required.length === 0 ? state.done[0]
      : finished.length === required.length ? finished[finished.length - 1] : undefined;
    award.classList.toggle("awarded", Boolean(trigger));
    one("[data-award-state]", award).textContent = trigger ? "Получено"
      : finished.length ? "Пройдено уроков: " + finished.length + " из " + required.length : "Пока закрыто";
    if (trigger) completedAwards.set(trigger, award);
  }
  const score = completedAwards.size * pointsPerAward;
  const crown = one<HTMLImageElement>("[data-crown]");
  crown.hidden = completedAwards.size !== awards.length;
  drawRating(score);
  one("[data-earned-total]").textContent = completedAwards.size + " из " + awards.length;
  one("[data-total]").textContent = currentDone + " из " + lessonIds.length;
  for (const button of buttons) {
    const id = button.dataset.complete!;
    const done = state.done.includes(id);
    button.hidden = done;
    const notice = one(".finished", button.parentElement!);
    notice.hidden = !done;
    if (!done) continue;
    const award = completedAwards.get(id);
    const art = one<HTMLImageElement>("[data-win-art]", notice);
    art.hidden = !award;
    const finalAward = !crown.hidden && id === state.done.at(-1);
    if (award) art.src = finalAward ? crown.src : one<HTMLImageElement>("img", award).src;
    one("[data-win-label]", notice).textContent = award
      ? "Получено достижение «" + one("h2", award).textContent + "» · +" + pointsPerAward + " баллов" : "Урок пройден";
    const remaining = routeOf(id).find(incomplete);
    const nextPanel = panels.find(p => p.dataset.panel === remaining);
    const link = one<HTMLAnchorElement>("a", notice);
    link.href = remaining ? "#" + remaining : "#achievements";
    one("[data-finish-next]", link).textContent = nextPanel ? one("h1", nextPanel).textContent : "Мои достижения";
    one("[data-finish-hint]", notice).textContent = finalAward
      ? "Все значки собраны. У тебя " + score + " баллов и первое место в рейтинге."
      : remaining ? "Следующий непройденный урок:" : "Ты прошёл все уроки этого трека.";
  }
  one("[data-reset-open]").hidden = !(
    state.answers.length ||
    state.done.length ||
    state.last
  );
  one("[data-rating-storage]").textContent = persistent
    ? "Твой результат сохраняется в этом браузере." : "Браузер ограничил сохранение. Твои баллы действуют до перезагрузки.";
  one("[data-storage]").textContent = persistent
    ? "Прогресс хранится в этом браузере. Возвращайся к урокам с этого устройства."
    : "Браузер ограничил сохранение. Можно пройти уроки в этой вкладке, прогресс действует до перезагрузки.";
}
function show(focus = false) {
  let id = location.hash.slice(1) || "home";
  const about = id === "community" || id === "about-club";
  if (about) id = "home";
  if (id === "verify") id = "exam";
  if (id === "practice-verify") id = "practice-exam";
  if (id === "content") {
    one("#content").focus();
    return;
  }
  const skillCard = id.startsWith("skill-") ? document.getElementById(id) : null;
  if (skillCard) id = "library";
  const practice =
    id.startsWith("practice-") && lessonIds.includes(id.slice(9));
  if (practice) id = id.slice(9);
  if (id === "recommend" && !state.answers.length) id = "quiz";
  const panel = panels.find((p) => p.dataset.panel === id) ?? panels[0];
  id = panel.dataset.panel!;
  if (lessonIds.includes(id)) {
    state.last = id;
    state.pendingRecommendation = false;
    save();
  }
  panels.forEach((p) => {
    p.hidden = p !== panel;
  });
  if (drawer.open) drawer.close();
  one(".reset-confirm").hidden = true;
  const nav =
    lessonIds.includes(id) ||
    id.startsWith("track-") ||
    ["quiz", "recommend", "roadmap"].includes(id)
      ? "tracks"
      : id === "tools"
        ? "library"
        : id;
  for (const link of drawer.querySelectorAll<HTMLElement>("[data-destination]")) {
    const dest = link.dataset.destination!;
    if (dest === id) link.setAttribute("aria-current", "page");
    else if (dest === nav) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
  drawState();
  const heading = one("h1", panel);
  document.title =
    heading.innerText.replace(/\s+/g, " ").trim() + " · ИИнициатива";
  if (practice) {
    const input = one<HTMLElement>("[data-exam-start], [data-workbench] [data-topic]", panel);
    input.focus({ preventScroll: true });
    const workbench = input.closest("[data-workbench]");
    if (workbench) workbench.scrollIntoView({ block: "start" });
    else input.scrollIntoView({ block: "center" });
  } else if (about) {
    const section = one("#about-club", panel);
    section.focus({ preventScroll: true });
    section.scrollIntoView({ block: "start" });
  } else if (skillCard) {
    skillCard.focus({ preventScroll: true });
    skillCard.scrollIntoView({ block: "start" });
  } else if (focus) {
    window.scrollTo(0, 0);
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
form.addEventListener("change", (e) => {
  if (e.target instanceof HTMLInputElement) {
    draft[step] = e.target.value;
    next.disabled = false;
  }
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!draft[step]) return;
  if (step < 2) {
    step++;
    drawQuiz(true);
    return;
  }
  state.answers = [...draft];
  state.pendingRecommendation = true;
  save();
  location.hash = "recommend";
});
one("#quiz-back").addEventListener("click", () => {
  if (step > 0) {
    step--;
    drawQuiz(true);
  }
});
document.querySelectorAll("[data-start]").forEach((link) =>
  link.addEventListener("click", () => {
    step = 0;
    draft = [...state.answers];
    drawQuiz();
  }),
);
buttons.forEach((button) =>
  button.addEventListener("click", () => {
    const id = button.dataset.complete!;
    if (state.done.includes(id)) return;
    state.done.push(id);
    save();
    drawState();
    const notice = one(".finished", button.parentElement!);
    one("a", notice).focus();
    if (!one("[data-crown]").hidden && !root.hasAttribute("data-still")) {
      one("[data-win-art]", notice).animate([
        { transform: "scale(.65) translateY(10px)" },
        { transform: "translateY(-9px) rotate(-9deg)", offset: .45 },
        { transform: "rotate(4deg)", offset: .77 },
        { transform: "none" },
      ], { duration: 610, easing: "ease-out" });
    }
  }),
);
document.querySelectorAll<HTMLAnchorElement>(".practice-jump").forEach(link => {
  link.addEventListener("click", () => {
    if (location.hash === link.hash) show();
  });
});
const clearDrafts: (() => void)[] = [];
function setPromptExpanded(bench: HTMLElement, expanded: boolean) {
  const toggle = one<HTMLButtonElement>("[data-toggle-prompt]", bench);
  one(".prompt-paper", bench).toggleAttribute("data-expanded", expanded);
  toggle.setAttribute("aria-expanded", String(expanded));
  toggle.textContent = expanded ? "Свернуть" : "Показать целиком";
}
document.querySelectorAll<HTMLElement>("[data-workbench]").forEach((bench) => {
  const input = one<HTMLInputElement | HTMLTextAreaElement>("[data-topic]", bench);
  const prompt = one(".prompt-text", bench);
  const toggle = one<HTMLButtonElement>("[data-toggle-prompt]", bench);
  function measurePreview() {
    if (!prompt.clientWidth) return;
    const line = parseFloat(getComputedStyle(prompt).lineHeight);
    toggle.hidden = prompt.scrollHeight <= line * 4 + 1;
  }
  new ResizeObserver(measurePreview).observe(prompt);
  toggle.addEventListener("click", () => {
    const expand = toggle.getAttribute("aria-expanded") !== "true";
    setPromptExpanded(bench, expand);
    if (!expand) toggle.scrollIntoView({ block: "nearest" });
  });
  const copy = one<HTMLButtonElement>("[data-copy]", bench);
  const message = one(".copy-status", bench);
  const notes = bench.querySelector<HTMLTextAreaElement>("[data-notes]");
  const fields = notes ? [input, notes] : [input];
  const draftKey = (field: HTMLInputElement | HTMLTextAreaElement) => "iinitiative-draft:" + field.id;
  const hint = one(".draft-hint", bench);
  function storageUnavailable() {
    hint.textContent = "Браузер ограничил сохранение. Перед обновлением скопируй запрос.";
  }
  function updatePrompt() {
    const value = input.value.trim();
    const source = notes?.value.trim();
    const ready = Boolean(value && (!notes || source));
    if (ready) {
      const request = bench.dataset.template!.replace("{тема}", () => value);
      const sourceLabel = notes?.labels?.[0]?.textContent ?? "Материал курса";
      prompt.textContent = source ? request + "\n\n" + sourceLabel + "\n" + source : request;
    } else {
      prompt.textContent = !value ? "Заполни поле выше, чтобы собрать запрос." : "Добавь материал курса, чтобы собрать запрос.";
    }
    copy.disabled = !ready;
    setPromptExpanded(bench, false);
    measurePreview();
    delete message.dataset.copied;
    message.textContent = "";
  }
  for (const field of fields) {
    try {
      field.value = sessionStorage.getItem(draftKey(field)) ?? field.defaultValue;
    } catch { storageUnavailable(); }
    field.addEventListener("input", () => {
      updatePrompt();
      try { sessionStorage.setItem(draftKey(field), field.value); }
      catch { storageUnavailable(); }
    });
  }
  const example = bench.querySelector<HTMLButtonElement>("[data-use-example]");
  if (example) {
    const updateExample = () => { example.hidden = Boolean(input.value.trim()); };
    example.addEventListener("click", () => {
      input.value = bench.dataset.seed!;
      input.dispatchEvent(new Event("input"));
      input.focus();
    });
    input.addEventListener("input", updateExample);
    clearDrafts.push(() => { example.hidden = false; });
    updateExample();
  }
  updatePrompt();
  clearDrafts.push(() => {
    for (const field of fields) {
      field.value = field.defaultValue;
      try { sessionStorage.removeItem(draftKey(field)); }
      catch { storageUnavailable(); }
    }
    updatePrompt();
  });
});
// Both lessons edit the same card. The prototype workbench owns draft storage.
const prototypeCard = one<HTMLTextAreaElement>("#topic-test");
const projectCard = one<HTMLTextAreaElement>("#project-result");
projectCard.value = prototypeCard.value;
projectCard.addEventListener("input", () => {
  prototypeCard.value = projectCard.value;
  prototypeCard.dispatchEvent(new Event("input"));
  one("#project-result-hint").textContent = one(".draft-hint", prototypeCard.closest("[data-workbench]")!).textContent;
});
prototypeCard.addEventListener("input", () => { projectCard.value = prototypeCard.value; });
clearDrafts.push(() => { projectCard.value = ""; });
document.querySelectorAll<HTMLElement>("[data-copy-scope]").forEach(scope => {
  const prompt = one(".prompt-text", scope);
  const message = one(".copy-status", scope);
  one("[data-copy]", scope).addEventListener("click", async () => {
    const text = prompt.textContent ?? "";
    try {
      await navigator.clipboard.writeText(text);
      if (text !== prompt.textContent) return;
      message.dataset.copied = "";
      message.textContent = "Скопировано. Вставь текст в свой чат с ИИ.";
    } catch {
      if (text !== prompt.textContent) return;
      delete message.dataset.copied;
      if (scope.hasAttribute("data-workbench")) setPromptExpanded(scope, true);
      const range = document.createRange();
      range.selectNodeContents(prompt);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      message.textContent =
        "Текст выделен. Выбери «Копировать» в меню браузера.";
    }
  });
});
one("[data-reset-open]").addEventListener("click", () => {
  one(".reset-confirm").hidden = false;
  one("[data-cancel]").focus();
});
one("[data-cancel]").addEventListener("click", () => {
  one(".reset-confirm").hidden = true;
  one("[data-reset-open]").focus();
});
one("[data-reset]").addEventListener("click", () => {
  clearDrafts.forEach(clear => clear());
  state = empty();
  draft = [];
  step = 0;
  save();
  drawQuiz();
  location.hash = "home";
});
initExamDemo();
const setMascot = initMascot();
const setClips = initClips();
const themeButton = one<HTMLButtonElement>("[data-theme-switch]");
const motionButton = one<HTMLButtonElement>("[data-motion-switch]");
const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const still = new URLSearchParams(location.search).has("still");
let animations = true;
try {
  const saved = localStorage.getItem("iinitiative-animations");
  if (saved === "off") animations = false;
} catch { /* Storage can be disabled for a local document. */ }

function saveSetting(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Apply for this visit. */ }
}
function applyTheme(dark: boolean) {
  root.dataset.theme = dark ? "dark" : "light";
  themeButton.setAttribute("aria-checked", String(dark));
  const color = getComputedStyle(root).getPropertyValue("--header").trim();
  one<HTMLMetaElement>('meta[name="theme-color"]').content = color;
}
function applyMotion(active: boolean) {
  const enabled = active && !still;
  motionButton.disabled = still;
  motionButton.setAttribute("aria-checked", String(enabled));
  root.toggleAttribute("data-still", !enabled);
  setMascot?.(enabled);
  setClips(enabled);
}
themeButton.addEventListener("click", () => {
  applyTheme(root.dataset.theme !== "dark");
  saveSetting("iinitiative-theme", root.dataset.theme!);
});
motionButton.addEventListener("click", () => {
  animations = motionButton.getAttribute("aria-checked") !== "true";
  applyMotion(animations);
  saveSetting("iinitiative-animations", animations ? "on" : "off");
});
reduced.addEventListener("change", () => applyMotion(animations && !reduced.matches));
applyTheme(root.dataset.theme !== "light");
applyMotion(animations && !reduced.matches);
window.addEventListener("hashchange", () => show(true));
drawQuiz();
save();
show();
