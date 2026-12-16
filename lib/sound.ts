let clickCtx: AudioContext | null = null;

export function playClickSound() {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!clickCtx) clickCtx = new AudioCtx();
    if (clickCtx.state === "suspended") {
      clickCtx.resume().catch(() => {});
    }
    const osc = clickCtx.createOscillator();
    const gain = clickCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, clickCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, clickCtx.currentTime + 0.03);
    gain.gain.setValueAtTime(0.03, clickCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, clickCtx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(clickCtx.destination);
    osc.start();
    osc.stop(clickCtx.currentTime + 0.04);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}
