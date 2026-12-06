/** Short tones from the Web Audio API. No audio files are fetched. */
export class Sfx {
  muted = false;
  private context: AudioContext | null = null;

  private sound(): AudioContext | null {
    if (this.muted || typeof window === "undefined" || typeof window.AudioContext === "undefined") {
      return null;
    }
    if (!this.context) this.context = new window.AudioContext();
    if (this.context.state === "suspended") void this.context.resume();
    return this.context;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gain: number, delay = 0) {
    const ctx = this.sound();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  ok() {
    this.tone(523, 0.08, "sine", 0.07);
    this.tone(784, 0.12, "sine", 0.05, 0.07);
  }

  bad() {
    this.tone(98, 0.16, "square", 0.035);
    this.tone(73, 0.2, "sawtooth", 0.02, 0.03);
  }

  combo(step: number) {
    this.tone(620 + step * 36, 0.1, "triangle", 0.06);
  }

  tick() {
    this.tone(880, 0.03, "square", 0.015);
  }

  stamp() {
    this.tone(180, 0.09, "triangle", 0.05);
    this.tone(140, 0.14, "sine", 0.04, 0.05);
  }

  win() {
    [523, 659, 784, 1046].forEach((freq, index) => {
      this.tone(freq, 0.16, "sine", 0.05, index * 0.08);
    });
  }
}
