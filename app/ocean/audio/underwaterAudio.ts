/**
 * Procedural Web Audio API underwater ambience engine.
 * Synthesizes filtered ocean low-frequency rumble, subtle current wash,
 * and occasional distant hydrophone bubble/click textures without external MP3 assets.
 */
class UnderwaterAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private bubbleInterval: number | null = null;
  private isPlaying = false;

  public start(depth: number): boolean {
    if (this.isPlaying) return true;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Brown/pink noise buffer for natural ocean current & hydrostatic hum
      const bufferSize = ctx.sampleRate * 4;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.cutoffForDepth(depth);
      filter.Q.value = 0.85;
      this.filterNode = filter;

      // Subtle slow LFO modulating underwater surge
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 45;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      noise.connect(filter);
      filter.connect(master);

      noise.start();
      lfo.start();

      master.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 1.1);

      this.bubbleInterval = window.setInterval(() => {
        if (this.isPlaying && Math.random() < 0.45) {
          this.triggerBubble();
        }
      }, 1400);

      this.isPlaying = true;
      return true;
    } catch {
      return false;
    }
  }

  private cutoffForDepth(depth: number): number {
    const t = Math.min(1, Math.max(0, depth / 11000));
    return 320 - t * 210; // deeper water sounds darker and more muted
  }

  public updateDepth(depth: number): void {
    if (!this.ctx || !this.filterNode || !this.isPlaying) return;
    this.filterNode.frequency.setTargetAtTime(
      this.cutoffForDepth(depth),
      this.ctx.currentTime,
      0.3
    );
  }

  private triggerBubble(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = 260 + Math.random() * 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.09);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.bubbleInterval !== null) {
      clearInterval(this.bubbleInterval);
      this.bubbleInterval = null;
    }
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.filterNode = null;
      ctx.close().catch(() => {});
    }
  }
}

export const underwaterAudio = new UnderwaterAudioEngine();
