// Every sound is synthesised with WebAudio: no audio files, no network. The context
// is created on the first user gesture, as browsers require, and M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;

  /** Call from a user gesture (start, click): creates the context once. */
  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
  }

  function tone(frequency, seconds, kind, volume, when = 0) {
    if (context === null || muted) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  function sweep(from, to, seconds, kind, volume, when = 0) {
    if (context === null || muted) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = kind;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** A short bright ping when a scan completes. */
    scan() {
      tone(1240, 0.22, 'sine', 0.12);
      tone(1860, 0.3, 'sine', 0.07, 0.07);
    },
    /** A soft tick for each unit mined. */
    mine() {
      tone(660, 0.06, 'square', 0.045);
    },
    /** A low thud when an asteroid hits the hull. */
    hit() {
      sweep(150, 55, 0.25, 'triangle', 0.22);
    },
    /** A warm two-note chime on docking. */
    dock() {
      tone(523, 0.22, 'sine', 0.12);
      tone(784, 0.34, 'sine', 0.12, 0.12);
    },
    /** A rising arpeggio for the completed mission. */
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((frequency, index) => tone(frequency, 0.4, 'sine', 0.11, index * 0.13));
    },
    /** A low warning wail when a solar flare starts. */
    flare() {
      sweep(220, 440, 0.5, 'sawtooth', 0.06);
      sweep(220, 440, 0.5, 'sawtooth', 0.06, 0.55);
    },
  };
}
