/**
 * Procedural cinematic audio: a low ocean bed plus band-passed transition
 * whooshes. No assets, no autoplay - the context is only created from a user
 * gesture (the mute button) and everything stops when it is disabled.
 */
export class AmbientAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private oceanSource: AudioBufferSourceNode | null = null;
  enabled = false;

  private ensureContext(): AudioContext {
    if (this.context) return this.context;

    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) throw new Error('Web Audio is not available');

    const context = new Ctor();
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.context = context;
    this.master = master;
    this.noise = buffer;
    return context;
  }

  async enable(): Promise<void> {
    const context = this.ensureContext();
    await context.resume();

    if (!this.oceanSource && this.noise && this.master) {
      const source = context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;

      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;

      const gain = context.createGain();
      gain.gain.value = 0.5;

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start();
      this.oceanSource = source;
    }

    this.master?.gain.cancelScheduledValues(context.currentTime);
    this.master?.gain.linearRampToValueAtTime(0.12, context.currentTime + 1.2);
    this.enabled = true;
  }

  disable(): void {
    if (!this.context || !this.master) return;
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.linearRampToValueAtTime(0, this.context.currentTime + 0.4);
    this.enabled = false;
  }

  /** Short filtered-noise sweep used when the film changes act. */
  transition(intensity = 1): void {
    if (!this.enabled || !this.context || !this.master || !this.noise) return;

    const context = this.context;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.noise;

    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.7);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.5 * intensity, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + 1);
  }

  dispose(): void {
    try {
      this.oceanSource?.stop();
    } catch {
      // Already stopped.
    }
    this.oceanSource = null;
    this.context?.close().catch(() => {});
    this.context = null;
    this.master = null;
    this.noise = null;
    this.enabled = false;
  }
}
