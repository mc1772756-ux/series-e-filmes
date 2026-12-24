// Janela de um título.
import { hero, startMotion, paintFromPoster, askScore } from '../cinema.js';
import {
  omdbError,
  ratingsFromOmdb,
  spotifyLinks,
  isMovie,
  countryName,
  categoriesOf,
  genreLabel,
  parseScore,
} from '../lib.js';
import { aplicarTema, porGenero, temaDoGenero, temaDe } from '../temas.js';
import { paintGuide, reaction } from '../webtoon.js';
import { setWatched, toggleWish, dismiss } from './acoes.js';
import { $, load, el, field, save } from './base.js';
import { ratingsText, platformText } from './cartao.js';
import { openEditor } from './editor.js';
import { watched, wishlist, dismissed } from './estado.js';
import { fillTags } from './etiquetas.js';
import { fillSimilar } from './parecidos.js';
import { diary, openMap, cards, themeLists } from './partes.js';
import { aboutOf } from './sobre.js';
import { play } from './sons.js';
import { render } from './tela.js';

async function fetchRatings(show) {
  const key = load('omdbKey', '');
  if (!key) throw new Error('Cadastre a chave do OMDb em Ajustes.');
  if (!show.imdbId) throw new Error('Este título não tem código do IMDb.');
  const res = await fetch(
    `https://www.omdbapi.com/?apikey=${encodeURIComponent(key)}&i=${encodeURIComponent(show.imdbId)}`,
  ).catch(() => {
    throw new Error('Sem internet para buscar as notas.');
  });
  const data = await res.json().catch(() => ({}));
  if (data.Response !== 'True')
    throw new Error(omdbError(data.Error ?? res.status));
  return ratingsFromOmdb(data);
}
async function fillAbout(box, show) {
  const found = (await aboutOf([show]))[show.id] ?? load('about', {})[show.id];
  if (!found) return;
  const names = (label, list) =>
    list?.length
      ? el('p', {
          className: 'small',
          textContent: `${label}: ${list.join(', ')}`,
        })
      : null;
  box.replaceChildren(
    ...[
      found.o && el('p', { textContent: found.o }),
      names('Elenco', found.cast),
      names('Direção', found.directors),
    ].filter(Boolean),
  );
}
export function openDetail(show) {
  const dialog = $('#detail');
  const w = watched[show.id];
  const status = el('p', { className: 'status', role: 'status' });
  const score = el('input', {
    inputMode: 'decimal',
    value: w?.score ?? '',
    placeholder: '0 a 10',
  });
  const ratings = el('p', { textContent: ratingsText(show, w) });
  // No webtoon, a Pipoca reage à nota enquanto ela é digitada.
  const guide = el('div', { className: 'guide' });
  const react = () => paintGuide(guide, reaction(parseScore(score.value)));
  score.oninput = react;
  react();

  const saveWatched = el('button', {
    type: 'button',
    className: 'wide main',
    textContent: w ? 'Salvar nota' : 'Marcar como assistido',
  });
  saveWatched.dataset.sound = 'none';
  saveWatched.onclick = async () => {
    const value = parseScore(score.value);
    if (value === undefined) {
      status.textContent = 'A nota deve ser um número de 0 a 10.';
      return;
    }
    const saved = setWatched(show, value);
    wish.hidden = true;
    render();
    if (saved) {
      play('save');
      paintQuick();
    }
    status.textContent = saved ? 'Salvo.' : 'Não foi salvo.';
    saveWatched.textContent = 'Salvar nota';
    remove.hidden = false;
    if (!ratingsText(show, watched[show.id]) && load('omdbKey', ''))
      await update();
  };

  const update = async () => {
    status.textContent = 'Buscando notas…';
    try {
      const r = await fetchRatings(show);
      if (watched[show.id]) {
        Object.assign(
          watched[show.id],
          Object.fromEntries(Object.entries(r).filter(([, v]) => v)),
          { ratedAt: new Date().toISOString().slice(0, 10) },
        );
        save('watched', watched);
        render();
      }
      ratings.textContent = ratingsText(show, watched[show.id] ?? r);
      status.textContent = ratings.textContent
        ? ''
        : 'Ainda não há notas para este título.';
    } catch (error) {
      status.textContent = error.message;
    }
  };
  const refresh = el('button', {
    type: 'button',
    textContent: 'Buscar notas IMDb/Rotten',
    onclick: update,
  });

  const wishText = () =>
    wishlist[show.id] ? 'Tirar do "Quero ver"' : 'Quero ver';
  const wish = el('button', {
    type: 'button',
    textContent: wishText(),
    hidden: Boolean(w) && !wishlist[show.id],
  });
  wish.dataset.sound = 'none';
  wish.onclick = () => {
    if (toggleWish(show)) play(wishlist[show.id] ? 'save' : 'remove');
    wish.textContent = wishText();
    render();
  };

  const remove = el('button', {
    type: 'button',
    textContent: 'Tirar dos assistidos',
    hidden: !w,
  });
  remove.dataset.sound = 'none';
  remove.onclick = () => {
    if (!confirm('Tirar dos assistidos e apagar sua nota?')) return;
    delete watched[show.id];
    if (save('watched', watched)) play('remove');
    dialog.close();
    render();
  };

  const spotify = spotifyLinks(show);
  const about = el('div', {});
  fillAbout(about, show);
  const tags = el('p', { className: 'chips' });
  const genres = [...categoriesOf(show)].map(genreLabel);
  fillTags(tags, show, genres);
  const similar = el('div', { className: 'similar' });
  fillSimilar(similar, show, (other) => {
    openDetail(other);
    // A janela foi refeita: o foco volta para dentro dela.
    dialog.querySelector('.close').focus({ preventScroll: true });
  });
  const link = (href, textContent) =>
    el('a', {
      href,
      textContent,
      target: '_blank',
      rel: 'noopener',
      className: 'button',
    });

  wish.className = 'main';
  const seen = el('button', { type: 'button', textContent: '✓ Já vi' });
  const skip = el('button', { type: 'button' });
  seen.dataset.sound = skip.dataset.sound = 'none';
  const quick = el('div', { className: 'quick' }, wish, seen, skip);
  function paintQuick() {
    seen.hidden = skip.hidden = Boolean(watched[show.id]);
    skip.textContent = Object.hasOwn(dismissed, show.id)
      ? '↶ Voltar a sugerir'
      : '✕ Não me interessa';
  }
  seen.onclick = () => {
    if (dialog.querySelector('.ask')) return;
    const ask = askScore(el, show, (value) => {
      if (!setWatched(show, value)) return false;
      play('save');
      render();
      openDetail(show);
      // A janela foi refeita: devolve o foco e confirma que salvou.
      dialog.querySelector('.close').focus();
      dialog.querySelector('p.status').textContent = 'Salvo.';
      return true;
    });
    quick.after(ask);
    ask.querySelector('input').focus({ preventScroll: true });
    ask.scrollIntoView({ block: 'center' });
  };
  skip.onclick = () => {
    if (Object.hasOwn(dismissed, show.id)) {
      delete dismissed[show.id];
      if (save('dismissed', dismissed)) play('save');
      render();
    } else dismiss(show);
    paintQuick();
  };
  paintQuick();

  dialog.replaceChildren(
    el('button', {
      type: 'button',
      className: 'close',
      textContent: '✕',
      ariaLabel: 'Fechar',
      onclick: () => dialog.close(),
    }),
    hero(
      el,
      show,
      el('h2', { textContent: show.title }),
      el('p', {
        className: 'small',
        textContent: [
          show.originalTitle !== show.title && show.originalTitle,
          isMovie(show) && 'Filme',
          show.year,
          countryName(show.country),
        ]
          .filter(Boolean)
          .join(' · '),
      }),
      quick,
    ),
    el(
      'p',
      { className: 'chips' },
      ...[...genres, platformText(show)]
        .filter(Boolean)
        .map((textContent) => el('span', { textContent })),
    ),
    tags,
    about,
    el(
      'p',
      { className: 'links' },
      link(spotify.soundtrack, '♫ Trilha no Spotify'),
      link(spotify.playlists, '♫ Playlists no Spotify'),
      el('button', {
        type: 'button',
        textContent: '🕸 Ver no mapa',
        onclick: () => {
          dialog.close();
          openMap(show);
        },
      }),
    ),
    similar,
    diary.section(show),
    themeLists.section(show),
    guide,
    field('Minha nota', score),
    ratings,
    status,
    el(
      'div',
      { className: 'actions' },
      saveWatched,
      refresh,
      remove,
      el('button', {
        type: 'button',
        textContent: 'Corrigir dados',
        onclick: () => openEditor(show),
      }),
      el('button', {
        type: 'button',
        className: 'wide',
        textContent: 'Fechar',
        onclick: () => dialog.close(),
      }),
    ),
  );
  // O gênero do filtro, se o título for dele; senão o mais marcante do título.
  const chosen = $('#genre').value;
  aplicarTema(
    dialog,
    porGenero()
      ? (categoriesOf(show).has(chosen) && temaDoGenero(chosen)) || temaDe(show)
      : null,
  );
  dialog.classList.add('cinema');
  startMotion();
  paintFromPoster(dialog, show.poster);
  if (!dialog.open) dialog.showModal();
  // A janela é reaproveitada: cada série começa do alto.
  dialog.scrollTop = 0;
}
// A mesma janela serve a outras telas: ao sair do título, volta ao tamanho normal.
export function plainDialog(dialog) {
  dialog.classList.remove('cinema');
  paintFromPoster(dialog, null);
}

export function ligarFicha() {
  $('#detail').addEventListener('close', () => {
    // Fechar e reabrir na hora (título para título) não desfaz a tela cheia.
    if ($('#detail').open) return;
    plainDialog($('#detail'));
    cards.refresh();
  });
}
