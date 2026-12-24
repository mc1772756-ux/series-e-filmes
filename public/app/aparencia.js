// Tema, cores e nome do app.
import { reforcar } from '../acessibilidade.js';
import { COLORS } from '../lib.js';
import {
  porGenero,
  temaDoGenero,
  porEstacao,
  estacaoDe,
  aplicarTema,
  noite,
} from '../temas.js';
import { $, save } from './base.js';
import { tab, prefs } from './estado.js';
import { paintTopGuide } from './tela.js';

// Conforme a aparência escolhida: o gênero do filtro muda o visual; sem gênero, vale a estação do ano.
export function paintTheme() {
  const listing = tab !== 'settings' && tab !== 'diary';
  const genre = listing ? $('#genre').value : '';
  const theme = genre
    ? porGenero() && temaDoGenero(genre)
    : porEstacao() && estacaoDe();
  aplicarTema(document.documentElement, theme || null);
  // Em toda aparência, o tom do fundo acompanha o dia e a noite.
  document.documentElement.dataset.hora = noite() ? 'noite' : 'dia';
  paintThemeColor();
}
function paintThemeColor() {
  const bg = getComputedStyle(document.documentElement)
    .getPropertyValue('--bg')
    .trim();
  $('meta[name=theme-color]').content = bg;
}
export function applyLook() {
  const light = prefs.mode === 'light';
  const root = document.documentElement;
  root.dataset.mode = prefs.mode;
  // O webtoon é uma aparência: enquanto ligado, vale no lugar do estilo escolhido.
  root.dataset.style = prefs.look === 'webtoon' ? 'webtoon' : prefs.style;
  const color = COLORS[prefs.color][light ? 1 : 0];
  root.style.setProperty(
    '--accent',
    prefs.contrast ? reforcar(color, light) : color,
  );
  // Acessibilidade: sem a opção ligada, o atributo nem existe.
  const set = (name, value) =>
    value ? (root.dataset[name] = value) : delete root.dataset[name];
  set('letras', prefs.textSize !== 'normal' && prefs.textSize);
  set('contraste', prefs.contrast && 'sim');
  set('calmo', prefs.calm && 'sim');
  set('botoes', prefs.buttons && 'sim');
  root.dataset.aparencia = prefs.look;
  // Aparelho fraco começa com o fundo parado.
  const weak =
    (navigator.deviceMemory ?? 8) <= 2 ||
    (navigator.hardwareConcurrency ?? 8) <= 2;
  const effects =
    prefs.effects === 'auto' ? (weak ? 'leve' : 'completo') : prefs.effects;
  root.dataset.efeitos = prefs.calm ? 'leve' : effects;
  paintThemeColor();
  paintTopGuide();
}
export function applyName() {
  const name = prefs.doramaOnly ? 'Meus Doramas' : 'Séries e Filmes';
  document.title = name;
  $('h1').textContent = name;
}
export function savePrefs() {
  const saved = save('prefs', prefs);
  applyLook();
  applyName();
  paintTheme();
  return saved;
}

export function ligarAparencia() {
  // Fechou a tela do título: o tema dele não passa para o próximo diálogo.
  $('#detail').addEventListener('close', (e) => {
    if (!e.target.open) aplicarTema(e.target, null);
  });
  // Voltou ao app depois de anoitecer ou mudar a estação.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) paintTheme();
  });
  setInterval(paintTheme, 60_000);
}
