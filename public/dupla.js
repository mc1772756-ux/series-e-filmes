// Tela da sessão a dois: enviar a minha lista, abrir a que recebi e ver juntos.
import {
  PREFIX,
  selectShared,
  encode,
  decode,
  extract,
  cross,
} from './dupla-lib.js';

const many = (n, one, more) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? one : more}`;
const grade = (score) => String(score).replace('.', ',');

export function createPair({ dialog, el, data, ranked, open, poster }) {
  let received = null;
  let view = 'start';
  let painted = '';

  const button = (textContent, onclick, className = '') =>
    el('button', { type: 'button', textContent, onclick, className });
  const note = (textContent) => el('p', { className: 'small', textContent });
  const close = () => button('Fechar', () => dialog.close());

  function show(next) {
    view = next;
    paint();
    dialog.scrollTop = 0;
  }

  function start() {
    const field = el('input', {
      type: 'text',
      id: 'pair-link',
      autocomplete: 'off',
      placeholder: 'Cole aqui o link recebido',
    });
    field.setAttribute('aria-label', field.placeholder);
    const status = el('p', { className: 'status', role: 'status' });
    const use = () => {
      const found = decode(extract(field.value));
      if (found) {
        received = found;
        show('result');
      } else status.textContent = INVALID;
    };
    return [
      el('h2', { textContent: 'Sessão a dois' }),
      el('p', {
        textContent:
          'Cruze a sua lista com a de outra pessoa e descubra o que ver juntos.',
      }),
      button('Enviar a minha lista', () => show('send'), 'wide main'),
      el('h3', { textContent: 'Recebi um link' }),
      field,
      button('Ver o que assistir juntos', use, 'wide'),
      status,
      close(),
    ];
  }

  function send() {
    const { watched, wishlist, byId } = data();
    const scores = el('input', { type: 'checkbox', checked: true });
    const box = el('div');
    const link = el('input', { type: 'text', readOnly: true });
    link.setAttribute('aria-label', 'Link para enviar');
    const status = el('p', { className: 'status', role: 'status' });
    let url = '';
    const names = (title, entries) =>
      entries.length
        ? el(
            'details',
            {},
            el('summary', { textContent: title }),
            el(
              'ul',
              { className: 'pair-names' },
              ...entries.map(([id, score]) => {
                const saved = watched[id] ?? wishlist[id];
                const name = byId.get(id)?.title ?? saved?.show?.title ?? id;
                return el('li', {
                  textContent:
                    score === null ? name : `${name} · ${grade(score)}`,
                });
              }),
            ),
          )
        : null;
    const update = () => {
      const shared = selectShared(watched, wishlist, scores.checked);
      url = `${location.origin}${location.pathname}#${PREFIX}${encode(shared)}`;
      link.value = url;
      status.textContent = '';
      box.replaceChildren(
        ...[
          names(
            many(shared.watched.length, 'assistido', 'assistidos'),
            shared.watched,
          ),
          names(
            many(shared.wish.length, 'do "Quero ver"', 'do "Quero ver"'),
            shared.wish.map((id) => [id, null]),
          ),
          shared.left > 0 &&
            note(
              `Não cabe tudo num link: ${many(shared.left, 'título ficou', 'títulos ficaram')} de fora. Vão o "Quero ver" mais recente e as maiores notas.`,
            ),
          shared.manual > 0 &&
            note('Títulos que você adicionou à mão não vão.'),
        ].filter(Boolean),
      );
    };
    scores.onchange = update;
    update();
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = 'Link copiado. Cole na conversa.';
      } catch {
        link.select();
        status.textContent = 'Toque e segure o link para copiar.';
      }
    };
    const share = async () => {
      try {
        await navigator.share({
          title: 'Sessão a dois',
          text: 'Vamos escolher o que ver juntos?',
          url,
        });
      } catch (error) {
        if (error.name !== 'AbortError') await copy();
      }
    };
    const empty = !Object.keys(watched).length && !Object.keys(wishlist).length;
    return [
      el('h2', { textContent: 'O que vai no link' }),
      ...(empty
        ? [
            el('p', {
              textContent:
                'Você ainda não tem nada salvo. Marque o que já viu ou o que quer ver e volte aqui.',
            }),
          ]
        : [
            el('p', {
              textContent:
                'Só os títulos abaixo. O diário, o seu nome e os ajustes não vão. Quem tiver o link consegue ver essa lista.',
            }),
            el('label', { className: 'check' }, scores, ' Incluir as notas'),
            box,
            navigator.share ? button('Compartilhar', share, 'wide main') : null,
            button('Copiar link', copy, 'wide'),
            link,
            status,
          ].filter(Boolean)),
      button('Voltar', () => show('start')),
      close(),
    ];
  }

  function item(byId, id, extra) {
    const title = byId.get(id);
    const open_ = el(
      'button',
      { type: 'button', onclick: () => open(title) },
      poster(title),
      el(
        'div',
        {},
        el('strong', { textContent: title.title }),
        el('small', {
          textContent: [title.type === 'movie' && 'Filme', title.year]
            .filter(Boolean)
            .join(' · '),
        }),
        extra && el('small', { className: 'why', textContent: extra }),
      ),
    );
    return el('li', {}, open_);
  }

  function section(title, items) {
    if (!items.length) return [];
    return [
      el('h3', { textContent: title }),
      el('ul', { className: 'pair-list' }, ...items),
    ];
  }

  function result() {
    const mine = data();
    if (!mine.ready)
      return [
        el('h2', { textContent: 'Sessão a dois' }),
        el('p', { textContent: 'Carregando o catálogo…', role: 'status' }),
        close(),
      ];
    const { byId } = mine;
    const found = cross(byId, mine, received, ranked);
    const plain = (ids) => ids.map((id) => item(byId, id));
    const rated = (list, who) =>
      list.map((e) => item(byId, e.id, `${who} ${grade(e.score)}`));
    const sections = [
      ...section('Os dois querem ver', plain(found.both)),
      ...section('A outra pessoa quer ver', plain(found.theyWant)),
      ...section(
        'A outra pessoa gostou e você não viu',
        rated(found.theyLiked, 'Nota de quem mandou:'),
      ),
      ...section('Novidade com a cara dos dois', plain(found.fresh)),
      ...section('Do seu "Quero ver"', plain(found.iWant)),
      ...section(
        'Você gostou e a outra pessoa não viu',
        rated(found.iLiked, 'Sua nota:'),
      ),
    ];
    const nothing =
      !Object.keys(mine.watched).length && !Object.keys(mine.wishlist).length;
    return [
      el('h2', { textContent: 'Para ver juntos' }),
      note(
        `Lista recebida: ${many(received.watched.size, 'assistido', 'assistidos')} e ${many(received.wish.size, 'no "Quero ver"', 'no "Quero ver"')}. Nada foi mudado nas suas listas.`,
      ),
      nothing &&
        note(
          'Neste navegador você não tem nada salvo. Se usa o app instalado, copie o link, abra o app e cole em "Sessão a dois".',
        ),
      found.unknown > 0 &&
        note(
          `${many(found.unknown, 'título recebido não está', 'títulos recebidos não estão')} no seu catálogo.`,
        ),
      ...(sections.length
        ? sections
        : [el('p', { textContent: 'Ainda não há o que sugerir.' })]),
      button('Enviar a minha lista de volta', () => show('send'), 'wide'),
      button('Voltar', () => show('start')),
      close(),
    ].filter(Boolean);
  }

  const INVALID =
    'Este link não é de uma sessão a dois ou está incompleto. Peça para enviarem de novo.';

  function paint() {
    painted = data().version;
    const views = { start, send, result };
    dialog.replaceChildren(...views[view]());
  }

  function openView(next) {
    view = next;
    paint();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  // Link aberto direto: lê a parte depois do # e a tira do endereço.
  function fromAddress() {
    if (!location.hash.startsWith('#' + PREFIX)) return;
    const found = decode(extract(location.hash));
    history.replaceState(null, '', location.pathname + location.search);
    if (found) received = found;
    openView(found ? 'result' : 'start');
    if (!found) dialog.querySelector('.status').textContent = INVALID;
  }

  addEventListener('hashchange', fromAddress);

  return {
    open: () => openView('start'),
    fromAddress,
    // O catálogo chegou ou mudou com o resultado aberto.
    refresh() {
      if (dialog.open && view === 'result' && painted !== data().version)
        paint();
    },
  };
}
