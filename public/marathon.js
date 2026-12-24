// Tela do planejador de maratona.
import { buildQueue, parseMarathon, planWeek } from './planner.js';
import { loadEpisodes } from './details.js';

const WEEKDAYS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
];
const duration = (m) =>
  m < 60
    ? `${m} min`
    : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;

export async function openMarathon({
  dialog,
  el,
  load,
  save,
  shows,
  streamings,
}) {
  const episodes = await loadEpisodes();
  const settings = parseMarathon(load('marathon', {}));
  const data = {
    shows,
    streamings,
    episodes,
    wishlist: load('wishlist', {}),
    watched: load('watched', {}),
    diary: load('diary', {}),
  };
  const queue = buildQueue(data);
  const agenda = el('div', {});

  const draw = () => {
    const chosen = queue.filter((s) => !settings.off.includes(s.id));
    const { days, tooLong, noData } = planWeek(chosen, settings.minutes);
    const notice = (textContent) =>
      el('p', { className: 'small', textContent });
    let message = null;
    if (!queue.length)
      message =
        'Não há nada para planejar. Toque em "Quero ver" em alguma série ou filme dos seus streamings.';
    else if (!chosen.length) message = 'Marque pelo menos um título.';
    else if (!settings.minutes.some(Boolean))
      message = 'Informe seu tempo livre em pelo menos um dia.';
    else if (noData.length === chosen.length)
      message =
        'Ainda não há dados de episódios dessas séries. Eles chegam com a atualização do catálogo.';

    agenda.replaceChildren(
      ...(message
        ? [notice(message)]
        : [
            el('h3', { textContent: 'Sua semana' }),
            ...days.map((day, i) =>
              el(
                'section',
                { className: 'day' },
                el('strong', {
                  textContent: `${i === 0 ? 'Hoje' : WEEKDAYS[day.weekday]}, ${day.date.slice(8)}/${day.date.slice(5, 7)}`,
                }),
                day.items.length
                  ? el(
                      'ul',
                      { className: 'agenda' },
                      ...day.items.map((e) =>
                        el('li', {
                          textContent: `${e.title}: ${e.movie ? 'filme' : `temporada ${e.season}, episódio ${e.episode}`} (${e.estimated ? 'cerca de ' : ''}${duration(e.minutes)})`,
                        }),
                      ),
                    )
                  : notice(
                      settings.minutes[day.weekday]
                        ? 'Nada cabe neste dia.'
                        : 'Sem tempo livre.',
                    ),
              ),
            ),
            tooLong.length &&
              notice(
                `Mais longos que o seu tempo livre: ${tooLong.map((s) => s.title).join(', ')}.`,
              ),
            noData.length &&
              notice(
                `Ainda sem dados de episódios: ${noData.map((s) => s.title).join(', ')}.`,
              ),
          ].filter(Boolean)),
    );
  };

  const times = [1, 2, 3, 4, 5, 6, 0].map((day) => {
    const select = el(
      'select',
      {},
      ...Array.from(
        { length: 33 },
        (_, i) => new Option(i ? duration(i * 15) : 'Nada', String(i * 15)),
      ),
    );
    // Um tempo fora da lista (vindo de um backup) ainda aparece escolhido.
    const saved = settings.minutes[day];
    if (saved % 15 || saved > 480)
      select.append(new Option(duration(saved), String(saved)));
    select.value = String(saved);
    select.onchange = () => {
      settings.minutes[day] = Number(select.value);
      save('marathon', settings);
      draw();
    };
    return el('label', {}, WEEKDAYS[day], select);
  });

  const choices = queue.map((show) => {
    const box = el('input', {
      type: 'checkbox',
      checked: !settings.off.includes(show.id),
    });
    box.onchange = () => {
      settings.off = settings.off.filter((id) => id !== show.id);
      if (!box.checked) settings.off.push(show.id);
      save('marathon', settings);
      draw();
    };
    return el(
      'label',
      { className: 'check' },
      box,
      `${show.title}${show.watching ? ' (assistindo)' : ''}`,
    );
  });

  dialog.replaceChildren(
    el('h2', { textContent: 'Planejar maratona' }),
    el(
      'fieldset',
      {},
      el('legend', { textContent: 'Tempo livre em cada dia' }),
      el('div', { className: 'week' }, ...times),
    ),
    choices.length
      ? el(
          'fieldset',
          {},
          el('legend', { textContent: 'Séries e filmes' }),
          ...choices,
        )
      : '',
    agenda,
    el('button', {
      type: 'button',
      textContent: 'Fechar',
      onclick: () => dialog.close(),
    }),
  );
  draw();
  if (!dialog.open) dialog.showModal();
}
