export function initExamDemo() {
  const demo = document.querySelector<HTMLElement>("[data-exam-demo]")!;
  const panel = demo.closest<HTMLElement>("[data-panel]")!;
  const start = demo.querySelector<HTMLButtonElement>("[data-exam-start]")!;
  const label = start.querySelector<HTMLElement>("[data-exam-label]")!;
  const status = demo.querySelector<HTMLElement>("[data-exam-status]")!;
  const answer = demo.querySelector<HTMLElement>("#ticket-answer")!;
  const parts = Array.from(answer.querySelectorAll<HTMLElement>("[data-exam-part]"), block => {
    const line = block.querySelector<HTMLElement>("[data-exam-text]")!;
    return { block, line, text: line.textContent || "" };
  });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const totalLength = parts.reduce((sum, part) => sum + part.text.length, 0);
  let started = false;
  let complete = false;
  let frame = 0;

  function finish() {
    cancelAnimationFrame(frame);
    for (const { block, line, text } of parts) {
      line.textContent = text;
      block.hidden = false;
    }
    answer.hidden = false;
    answer.removeAttribute("aria-busy");
    start.setAttribute("aria-expanded", "true");
    label.textContent = "Показать ещё раз";
    status.textContent = "Ответ открыт полностью.";
    complete = true;
  }

  function play() {
    if (started && !complete) {
      finish();
      return;
    }
    started = true;
    complete = false;
    if (reducedMotion.matches) {
      finish();
      return;
    }
    answer.hidden = true;
    answer.setAttribute("aria-busy", "true");
    start.setAttribute("aria-expanded", "false");
    status.textContent = "Открываем готовый ответ…";
    label.textContent = "Показать целиком";
    for (const { block, line } of parts) {
      block.hidden = true;
      line.textContent = "";
    }
    const begin = performance.now();
    function draw(now: number) {
      const elapsed = now - begin - 320;
      if (elapsed >= 2200 || panel.hidden || reducedMotion.matches) {
        finish();
        return;
      }
      if (elapsed >= 0) {
        if (answer.hidden) {
          answer.hidden = false;
          start.setAttribute("aria-expanded", "true");
          status.textContent = "";
        }
        let available = Math.floor(totalLength * elapsed / 2200);
        for (const { block, line, text } of parts) {
          if (available <= 0) break;
          block.hidden = false;
          if (line.textContent !== text) line.textContent = text.slice(0, available);
          available -= text.length;
        }
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  start.addEventListener("click", play);
  document.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.defaultPrevented || event.repeat || event.isComposing
      || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || panel.hidden
      || document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (!(target instanceof HTMLElement) || target.closest("a,button,summary,input,textarea,select,[contenteditable=true]")) return;
    if (target !== document.body && !panel.contains(target)) return;
    event.preventDefault();
    start.focus();
    play();
  });
}
