/**
 * Sonneries très douces générées localement via Web Audio API
 * (aucun fichier externe, volume faible pour rester agréable).
 */

class SoftRingtonePlayer {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private activeKind: 'incoming' | 'outgoing' | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    volume: number
  ) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Silencieux si l'audio est bloqué avant interaction
    }
  }

  startIncoming() {
    if (this.activeKind === 'incoming') return;
    this.stop();
    this.activeKind = 'incoming';
    this.muted = false;

    const ring = () => {
      if (this.muted || this.activeKind !== 'incoming') return;
      // Carillon doux à deux notes (volume très modéré)
      this.playTone(523.25, 0, 0.28, 0.045);
      this.playTone(659.25, 0.22, 0.38, 0.04);
    };

    ring();
    this.timer = window.setInterval(ring, 2800);
  }

  startOutgoing() {
    if (this.activeKind === 'outgoing') return;
    this.stop();
    this.activeKind = 'outgoing';
    this.muted = false;

    const pulse = () => {
      if (this.muted || this.activeKind !== 'outgoing') return;
      // Tonalité de retour très douce (faible volume)
      this.playTone(425, 0, 0.45, 0.02);
      this.playTone(425, 0.6, 0.45, 0.02);
    };

    pulse();
    this.timer = window.setInterval(pulse, 3600);
  }

  setMuted(nextMuted: boolean) {
    this.muted = nextMuted;
  }

  stop() {
    this.activeKind = null;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const ringtone = new SoftRingtonePlayer();
