// Telas do diário de episódios: marcação na série, aba Diário e calendário.
import { manterFoco } from './acessibilidade.js';
import {
  epKey,
  localDay,
  position,
  pendingKeys,
  hasNewEpisode,
  lastAired,
  markUpTo,
  unmark,
  releases,
  googleCalendarLink,
  toIcs,
} from './diary-lib.js';
import { isMovie } from './lib.js';
import { loadEpisodes } from './details.js';

const shortDate = (day) =>
  new Date(day + 'T12:00:00').toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
  });
const longDate = (day) =>
  new Date(day + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
const label = (season, episode) => `T${season} E${episode}`;

export function createDiary({
  el,
  load,
  save,
  play,
  poster,
  shows,
  open,
  changed,
  note = () => '',
}) {
  let diary = load('diary', {});
  let dates = {};

  // Temporadas e duração vêm do catálogo; as datas, do arquivo diário.
  const infoFor = (id, show) => ({
    seasons: show?.seasons,
    runtime: show?.runtime ?? null,
    ...dates[id],
  });

  const store = (next) => {
    const before = diary;
    diary = next;
    if (save('diary', diary)) return true;
    diary = before;
    return false;
  };
  const quiet = (button) => {
    button.dataset.sound = 'none';
    return button;
  };

  function summary(id) {
    const entry = diary[id];
    if (!entry) return '';
    const at = position(entry);
    return at ? `▶ Parou em ${label(at.season, at.episode)}` : '▶ Acompanhando';
  }

  // Bloco "Episódios" dentro da janela da série.
  function section(show) {
    // Filme não tem episódios: basta marcar como assistido.
    if (isMovie(show)) return '';
    const box = el('section', { className: 'diary' });
    const note = el('p', { className: 'status', role: 'status' });
    let season = position(diary[show.id])?.season ?? 1;
    const before = el('input', { type: 'checkbox' });

    const apply = (entry, sound) => {
      const next = { ...diary };
      if (entry)
        next[show.id] = { ...entry, updatedAt: new Date().toISOString() };
      else delete next[show.id];
      const saved = store(next);
      if (saved) play(sound);
      paint();
      changed();
      return saved;
    };

    function mark(toSeason, episode) {
      const info = infoFor(show.id, show);
      const entry = diary[show.id] ?? { show, episodes: {} };
      if (entry.episodes[epKey(toSeason, episode)]) {
        const at = position(entry);
        // Tocar de novo no último desmarca só ele.
        if (at.season === toSeason && at.episode === episode) {
          if (apply(unmark(entry, toSeason, episode), 'remove'))
            note.textContent = `${label(toSeason, episode)} desmarcado.`;
          return;
        }
      }
      const stamp = {
        at: before.checked ? null : new Date().toISOString(),
        min: info?.runtime ?? null,
      };
      const result = markUpTo(entry, info, toSeason, episode, stamp);
      if (
        result.removed &&
        !confirm(
          `Voltar para ${label(toSeason, episode)} desmarca o que vem depois (${result.removed} ${result.removed === 1 ? 'episódio' : 'episódios'}). Continuar?`,
        )
      )
        return;
      if (apply(result.entry, result.added ? 'save' : 'remove'))
        note.textContent = `Parou em ${label(toSeason, episode)}.`;
    }

    function paint() {
      manterFoco(box, fill);
    }

    function fill() {
      const info = infoFor(show.id, show);
      const entry = diary[show.id];
      const today = localDay();
      const at = position(entry);
      const marked = Object.keys(entry?.episodes ?? {}).map((k) =>
        k.split('x').map(Number),
      );
      const known = [info.last, ...(info.upcoming ?? [])]
        .filter(Boolean)
        .map((x) => [x.season, x.episode])
        .concat(marked);
      const seasonCount = Math.max(
        info.seasons?.length ?? 0,
        ...known.map(([s]) => s),
        0,
      );
      const parts = [el('h3', { textContent: 'Episódios' })];
      if (at)
        parts.push(
          el('p', {
            textContent: `Você parou em ${label(at.season, at.episode)}.`,
          }),
        );

      if (info.seasons?.length) {
        season = Math.min(season, seasonCount);
        if (seasonCount > 1) {
          const select = el(
            'select',
            { ariaLabel: 'Temporada' },
            ...Array.from(
              { length: seasonCount },
              (_, i) => new Option(`Temporada ${i + 1}`, i + 1),
            ),
          );
          select.value = season;
          select.onchange = () => {
            season = Number(select.value);
            paint();
          };
          parts.push(select);
        }
        const count = Math.max(
          info.seasons?.[season - 1] ?? 0,
          ...known.filter(([s]) => s === season).map(([, e]) => e),
          0,
        );
        const aired = new Set([
          ...pendingKeys(entry, info, today),
          ...Object.keys(entry?.episodes ?? {}),
        ]);
        parts.push(
          el('p', {
            className: 'small',
            textContent:
              'Toque no último episódio que você viu. Os anteriores são marcados junto.',
          }),
        );
        parts.push(
          el(
            'div',
            { className: 'episodes' },
            ...Array.from({ length: count }, (_, i) => {
              const key = epKey(season, i + 1);
              const seen = Boolean(entry?.episodes[key]);
              const button = quiet(
                el('button', {
                  type: 'button',
                  textContent: String(i + 1),
                  className: seen ? 'seen' : aired.has(key) ? '' : 'future',
                }),
              );
              button.setAttribute('aria-pressed', String(seen));
              button.setAttribute(
                'aria-label',
                `Temporada ${season}, episódio ${i + 1}${seen || aired.has(key) ? '' : ', ainda não lançado'}`,
              );
              button.onclick = () => mark(season, i + 1);
              return button;
            }),
          ),
        );
      } else {
        const s = el('input', {
          type: 'number',
          min: 1,
          max: 99,
          value: at?.season ?? 1,
        });
        const e = el('input', {
          type: 'number',
          min: 1,
          max: 999,
          value: at?.episode ?? '',
        });
        const go = quiet(
          el('button', { type: 'button', textContent: 'Marcar até aqui' }),
        );
        go.onclick = () => {
          const [ns, ne] = [Number(s.value), Number(e.value)];
          if (
            !Number.isInteger(ns) ||
            !Number.isInteger(ne) ||
            ns < 1 ||
            ne < 1 ||
            ns > 99 ||
            ne > 999
          ) {
            note.textContent = 'Informe a temporada e o episódio.';
            return;
          }
          mark(ns, ne);
        };
        parts.push(
          el('p', {
            className: 'small',
            textContent:
              'Ainda não há lista de episódios para esta série. Informe onde parou.',
          }),
          el('label', {}, 'Temporada', s),
          el('label', {}, 'Episódio', e),
          go,
        );
      }

      parts.push(
        el(
          'label',
          { className: 'check' },
          before,
          'Já tinha visto antes (não conta na retrospectiva)',
        ),
      );
      const next = (info?.upcoming ?? []).find((x) => x.date >= today);
      if (next)
        parts.push(
          el('p', {
            className: 'small',
            textContent: `Próximo lançamento: ${label(next.season, next.episode)} em ${shortDate(next.date)}.`,
          }),
        );
      const follow = quiet(
        el('button', {
          type: 'button',
          textContent: entry ? 'Parar de acompanhar' : 'Acompanhar',
        }),
      );
      follow.onclick = () => {
        if (!entry) {
          apply({ show, episodes: {} }, 'save');
          return;
        }
        if (
          marked.length &&
          !confirm(
            'Parar de acompanhar apaga os episódios marcados desta série. Continuar?',
          )
        )
          return;
        note.textContent = '';
        apply(null, 'remove');
      };
      parts.push(follow, note);
      box.replaceChildren(...parts);
    }

    paint();
    return box;
  }

  function fresh() {
    const today = localDay();
    return Object.keys(diary).filter((id) =>
      hasNewEpisode(diary[id], dates[id], today),
    );
  }

  function download(list) {
    const url = URL.createObjectURL(
      new Blob([toIcs(list)], { type: 'text/calendar' }),
    );
    el('a', { href: url, download: 'doramas-lancamentos.ics' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // Aba Diário.
  function view() {
    const today = localDay();
    const all = shows();
    const byId = new Map(all.map((s) => [s.id, s]));
    const news = new Set(fresh());
    const ids = Object.keys(diary).sort(
      (a, b) =>
        news.has(b) - news.has(a) ||
        String(diary[b].updatedAt).localeCompare(String(diary[a].updatedAt)),
    );
    if (!ids.length) {
      return [
        el(
          'div',
          { className: 'group' },
          el('p', {
            textContent:
              'Seu diário está vazio. Abra uma série e marque um episódio, ou toque em "Acompanhar".',
          }),
        ),
      ];
    }
    const cards = ids.map((id) => {
      const show = byId.get(id) ?? { ...diary[id].show, id };
      const info = infoFor(id, show);
      const pending = pendingKeys(diary[id], info, today);
      const next = pending[0]?.split('x').map(Number);
      const button = el(
        'button',
        { type: 'button' },
        poster(show),
        el(
          'div',
          {},
          el('strong', { textContent: show.title }),
          news.has(id) && el('em', { textContent: ' Episódio novo' }),
          el('small', { className: 'mine', textContent: summary(id) }),
          note(show) && el('small', { textContent: note(show) }),
          el('small', {
            textContent: pending.length
              ? `${pending.length} ${pending.length === 1 ? 'episódio' : 'episódios'} para ver · próximo ${label(...next)}`
              : lastAired(info, today)
                ? 'Em dia'
                : 'Sem datas de episódios',
          }),
        ),
      );
      button.onclick = () => open(show);
      return el('li', {}, button);
    });

    const list = releases(diary, dates, all, today);
    const parts = [
      el('h2', { textContent: 'Acompanhando' }),
      el('ul', {}, ...cards),
      el('h2', { textContent: 'Calendário de lançamentos' }),
    ];
    if (!list.length) {
      parts.push(
        el('p', {
          textContent:
            'Nenhum lançamento com data marcada para as suas séries.',
        }),
      );
      return parts;
    }
    const exportAll = el('button', {
      type: 'button',
      textContent: 'Pôr todos no calendário (.ics)',
      onclick: () => download(list),
    });
    parts.push(
      el('p', {
        className: 'small',
        textContent:
          'Para ser avisado com o app fechado, ponha os episódios no calendário do celular. No iPhone, use o botão abaixo. No Android, use o link do Google Agenda em cada episódio. As datas vêm do TMDB e podem mudar.',
      }),
      exportAll,
    );
    let day = '';
    for (const r of list) {
      if (r.date !== day) {
        day = r.date;
        parts.push(el('h3', { textContent: longDate(day) }));
      }
      parts.push(
        el(
          'p',
          { className: 'release' },
          el('span', {
            textContent: `${r.title} · ${label(r.season, r.episode)}`,
          }),
          el('a', {
            href: googleCalendarLink(r),
            textContent: 'Google Agenda',
            target: '_blank',
            rel: 'noopener',
            className: 'button',
          }),
        ),
      );
    }
    return parts;
  }

  return {
    section,
    view,
    summary,
    newCount: () => fresh().length,
    get: () => diary,
    dates: () => dates,
    reload: () => {
      diary = load('diary', {});
    },
    set: (next) => store(next),
    remove(id) {
      if (!diary[id]) return true;
      const next = { ...diary };
      delete next[id];
      return store(next);
    },
    // Mantém a cópia da série em dia com as correções.
    edit(id, changes) {
      if (!diary[id]) return true;
      return store({
        ...diary,
        [id]: { ...diary[id], show: { ...diary[id].show, ...changes } },
      });
    },
    async loadData() {
      const loaded = await loadEpisodes();
      // Sem internet nem cópia, vale o que já estava na tela.
      if (Object.keys(loaded).length) dates = loaded;
    },
  };
}
