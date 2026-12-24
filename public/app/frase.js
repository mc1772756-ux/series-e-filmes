// Frase do dia.
import { pickVoice, currentSeries, dailyPhrase } from '../phrases.js';
import { $, el } from './base.js';
import { allShows } from './catalogo.js';
import { prefs, tab, watched } from './estado.js';
import { diary } from './partes.js';

let shownPhrase = '';
function speak(phrase, status) {
  const synth = window.speechSynthesis;
  const missing = `Este aparelho não conseguiu falar ${phrase.language}. Instale a voz desse idioma nos ajustes de voz do celular ou tente com internet.`;
  if (!synth || !window.SpeechSynthesisUtterance) {
    status.textContent = missing;
    return;
  }
  const voice = pickVoice(synth.getVoices(), phrase.code);
  if (voice === null) {
    status.textContent = missing;
    return;
  }
  const utterance = new SpeechSynthesisUtterance(phrase.text);
  utterance.lang = phrase.code;
  if (voice) utterance.voice = voice;
  utterance.rate = 0.85;
  utterance.onerror = (e) => {
    if (!['canceled', 'interrupted'].includes(e.error))
      status.textContent = missing;
  };
  // Sem a lista de vozes, não há como saber se a do idioma existe: tenta e avisa.
  status.textContent = voice
    ? ''
    : `Se não ouvir ${phrase.language}, instale a voz desse idioma no celular.`;
  synth.cancel();
  synth.speak(utterance);
}
export function renderPhrase() {
  const box = $('#phrase');
  // A frase do dia é só do modo "Só doramas".
  // Durante a busca, sai da frente dos resultados.
  box.hidden =
    tab !== 'all' || !prefs.doramaOnly || Boolean($('#query').value.trim());
  if (box.hidden) return;
  const show = currentSeries(diary.get(), watched, allShows());
  // Quem só viu títulos em outros idiomas não recebe frase; sem nada visto, começa pelo coreano.
  const started =
    Object.keys(watched).length ||
    Object.values(diary.get()).some(
      (d) => Object.keys(d.episodes ?? {}).length,
    );
  if (!show && started) {
    box.hidden = true;
    shownPhrase = '';
    return;
  }
  const phrase = dailyPhrase(show);
  const key = [phrase.text, phrase.code, show?.title].join('|');
  // Filtrar a lista não deve apagar o aviso nem recriar o cartão.
  if (key === shownPhrase) return;
  shownPhrase = key;
  const status = el('p', { className: 'status', role: 'status' });
  const listen = el('button', {
    type: 'button',
    textContent: '🔊 Ouvir',
    onclick: () => speak(phrase, status),
  });
  // O som de bolha não pode tocar por cima da pronúncia.
  listen.dataset.sound = 'none';
  box.replaceChildren(
    el('small', { textContent: `Frase do dia em ${phrase.language}` }),
    el('p', {
      className: 'phrase-text',
      textContent: phrase.text,
      lang: phrase.code,
    }),
    el('small', { textContent: phrase.reading }),
    el('p', { textContent: phrase.translation }),
    listen,
    el('small', {
      textContent: show
        ? `Por causa de: ${show.title}`
        : 'Marque um episódio, uma série ou um filme para a frase acompanhar o que você vê.',
    }),
    status,
  );
}

export function ligarFrase() {
  // Os celulares carregam a lista de vozes aos poucos: pede logo para estar pronta no toque.
  window.speechSynthesis?.getVoices();
}
