/** Procedural engine, wind and feedback sounds. No audio files needed. */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private oscA: OscillatorNode | null = null;
  private oscB: OscillatorNode | null = null;
  private windGain: GainNode | null = null;
  private started = false;
  muted = false;

  start(): void {
    if (this.started) {
      void this.ctx?.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.started = true;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.55;
    master.connect(ctx.destination);
    this.master = master;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 320;
    filter.Q.value = 1.4;
    filter.connect(master);
    this.engineFilter = filter;

    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(filter);
    this.engineGain = gain;

    const oscA = ctx.createOscillator();
    oscA.type = "sawtooth";
    oscA.frequency.value = 52;
    const oscB = ctx.createOscillator();
    oscB.type = "square";
    oscB.frequency.value = 26;
    const bGain = ctx.createGain();
    bGain.gain.value = 0.35;
    oscA.connect(gain);
    oscB.connect(bGain);
    bGain.connect(gain);
    oscA.start();
    oscB.start();
    this.oscA = oscA;
    this.oscB = oscB;

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = last;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.7;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(master);
    wind.start();
    this.windGain = windGain;
  }

  update(speedKmh: number, throttle: number, active: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const ratio = Math.min(1, speedKmh / 135);
    if (this.oscA) this.oscA.frequency.setTargetAtTime(46 + ratio * 96, now, 0.09);
    if (this.oscB) this.oscB.frequency.setTargetAtTime(23 + ratio * 48, now, 0.09);
    if (this.engineFilter) this.engineFilter.frequency.setTargetAtTime(260 + ratio * 900 + throttle * 120, now, 0.1);
    if (this.engineGain) {
      const target = active ? 0.07 + throttle * 0.06 + ratio * 0.05 : 0;
      this.engineGain.gain.setTargetAtTime(target, now, 0.15);
    }
    if (this.windGain) this.windGain.gain.setTargetAtTime(active ? ratio * ratio * 0.14 : 0, now, 0.25);
  }

  silence(): void {
    if (!this.ctx) return;
    this.engineGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    this.windGain?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  chime(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [880, 1320, 1760].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.1, now + i * 0.055 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 1.2);
    });
  }

  thud(): void {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }
}
