// Sons dos botões.
import { BUBBLES } from '../lib.js';
import { prefs } from './estado.js';

let audio = null;
// Bolhas geradas no próprio aparelho, sem arquivo de som.
export function play(kind) {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!prefs.sound || !Context) return;
  audio ??= new Context();
  audio.resume?.();
  for (const { from, to, at, length } of BUBBLES[kind] ?? []) {
    const start = audio.currentTime + at;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    // Entrada suave para não estalar.
    volume.gain.setValueAtTime(0.001, start);
    volume.gain.exponentialRampToValueAtTime(0.12, start + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length);
  }
}

export function ligarSons() {
  // data-sound="none": o botão toca o próprio som só depois que a ação dá certo.
  document.addEventListener(
    'click',
    (e) => {
      const button = e.target.closest('button');
      if (button)
        play(button.dataset.sound ?? (button.closest('nav') ? 'nav' : 'tap'));
    },
    true,
  );
}
