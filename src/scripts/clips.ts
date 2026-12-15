// Silent looping artwork. Keep the poster when video is unavailable, or if
// the browser has blocked autoplay. No downloads for unopened course panels.
export function initClips() {
  const videos = document.querySelectorAll<HTMLVideoElement>("[data-clip] video");
  const visible = new Set<HTMLVideoElement>();
  let enabled = false;
  const editor = 'input[type="text"], textarea, [contenteditable="true"]';
  let editing = document.activeElement?.matches(editor);

  function update(video: HTMLVideoElement) {
    if (!enabled || document.hidden || editing || !visible.has(video)) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src")) video.src = video.dataset.src!;
    // A pause during loading or a rejected autoplay request leaves the poster in place.
    void video.play().catch(() => {});
  }
  function refresh() {
    videos.forEach(update);
  }
  const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const video = entry.target as HTMLVideoElement;
      if (entry.isIntersecting) visible.add(video);
      else visible.delete(video);
      update(video);
    }
  }) : null;

  for (const video of videos) {
    video.muted = true;
    video.addEventListener("error", () => {
      if (!video.hasAttribute("src")) return;
      video.removeAttribute("src");
      video.load();
    });
    observer?.observe(video);
  }
  document.addEventListener("visibilitychange", refresh);
  function checkFocus() {
    const active = document.activeElement?.matches(editor);
    if (editing === active) return;
    editing = active;
    refresh();
  }
  document.addEventListener("focusin", checkFocus);
  document.addEventListener("focusout", () => queueMicrotask(checkFocus));
  return (active: boolean) => {
    enabled = active;
    refresh();
  };
}
