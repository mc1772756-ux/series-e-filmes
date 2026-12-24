// Tela da sessão a dois: enviar a minha lista, abrir a que recebi e ver juntos.
import {
  PREFIX,
  selectShared,
  encode,
  decode,
  extract,
  cross,
} from './dupla-lib.js';
import { manterFoco } from './acessibilidade.js';

const many = (n, one, more) =>
  `${n.toLocaleString('pt-BR')} ${n === 1 ? one : more}`;
const PAGE = 10;
// No iPhone o link abre no Safari, que não enxerga o que o app instalado guardou.
const outsideIphoneApp = () =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) &&
  navigator.standalone !== true &&
  !matchMedia('(display-mode: standalone)').matches;
const grade = (score) => String(score).replace('.', ',');

export function createPair({ dialog, el, data, ranked, open, poster }) {
  let received = null;
  let code = '';
  let back = 'start';
  // Quantos títulos cada parte está mostrando.
  let shown = {};
  let view = 'start';
  let painted = '';

  const button = (textContent, onclick, className = '') =>
    el('button', { type: 'button', textContent, onclick, className });
  const note = (textContent) => el('p', { className: 'small', textContent });
  const close = () => button('Fechar', () => dialog.close());

  const linkFor = (payload) =>
    `${location.origin}${location.pathname}#${PREFIX}${payload}`;

  async function copyLink(url, status, field) {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copiado. Cole na conversa.';
    } catch {
      field.hidden = false;
      field.value = url;
      field.select();
      status.textContent = 'Toque e segure o link para copiar.';
    }
  }

  // O título da tela recebe o foco: o leitor de tela anuncia onde a pessoa está.
  function toTop() {
    dialog.scrollTop = 0;
    const heading = dialog.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function show(next) {
    if (next === 'send') back = view;
    view = next;
    paint();
    toTop();
  }

  function accept(found, payload) {
    received = found;
    code = payload;
    shown = {};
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
      const payload = extract(field.value);
      const found = decode(payload);
      if (found) {
        accept(found, payload);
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
      ...(received
        ? [button('Ver a última lista recebida', () => show('result'), 'wide')]
        : []),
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
      url = linkFor(encode(shared));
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
    const copy = () => copyLink(url, status, link);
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
      button('Voltar', () => show(back)),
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

  function section(title, entries, draw) {
    if (!entries.length) return [];
    const max = shown[title] ?? PAGE;
    const more = () => {
      shown[title] = max + PAGE;
      repaint();
    };
    return [
      el('h3', { textContent: title }),
      el('ul', { className: 'pair-list' }, ...entries.slice(0, max).map(draw)),
      ...(entries.length > max
        ? [button(`Mostrar mais (${entries.length - max})`, more, 'wide')]
        : []),
    ];
  }

  // O link recebido, para levar ao app instalado.
  function carry(nothing) {
    if (!nothing && !outsideIphoneApp()) return [];
    const status = el('p', { className: 'status', role: 'status' });
    const field = el('input', { type: 'text', readOnly: true, hidden: true });
    field.setAttribute('aria-label', 'Link recebido');
    return [
      note(
        'Usa o app instalado? Este navegador não vê o que você salvou lá. Copie o link, abra o app e cole em "Sessão a dois".',
      ),
      button(
        'Copiar o link recebido',
        () => copyLink(linkFor(code), status, field),
        'wide',
      ),
      field,
      status,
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
    const plain = (id) => item(byId, id);
    const rated = (who) => (e) => item(byId, e.id, `${who} ${grade(e.score)}`);
    const sections = [
      ...section('Os dois querem ver', found.both, plain),
      ...section('A outra pessoa quer ver', found.theyWant, plain),
      ...section(
        'A outra pessoa gostou e você não viu',
        found.theyLiked,
        rated('Nota de quem mandou:'),
      ),
      ...section('Novidade com a cara dos dois', found.fresh, plain),
      ...section('Do seu "Quero ver"', found.iWant, plain),
      ...section(
        'Você gostou e a outra pessoa não viu',
        found.iLiked,
        rated('Sua nota:'),
      ),
    ];
    const nothing =
      !Object.keys(mine.watched).length && !Object.keys(mine.wishlist).length;
    return [
      el('h2', { textContent: 'Para ver juntos' }),
      note(
        `Lista recebida: ${many(received.watched.size, 'assistido', 'assistidos')} e ${many(received.wish.size, 'no "Quero ver"', 'no "Quero ver"')}. Nada foi mudado nas suas listas.`,
      ),
      ...carry(nothing),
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

  // Repinta sem tirar a pessoa do lugar.
  function repaint() {
    const at = dialog.scrollTop;
    manterFoco(dialog, paint);
    dialog.scrollTop = at;
  }

  function openView(next) {
    view = next;
    paint();
    if (!dialog.open) dialog.showModal();
    toTop();
  }

  // O catálogo chegou ou as listas mudaram com o resultado aberto.
  function refresh() {
    if (dialog.open && view === 'result' && painted !== data().version)
      repaint();
  }

  // Link aberto direto: lê a parte depois do # e a tira do endereço.
  function fromAddress() {
    if (!location.hash.startsWith('#' + PREFIX)) return;
    const payload = extract(location.hash);
    const found = decode(payload);
    history.replaceState(null, '', location.pathname + location.search);
    if (found) accept(found, payload);
    // Uma janela já aberta ficaria por baixo e esconderia o que se toca aqui.
    for (const other of document.querySelectorAll('dialog[open]'))
      if (other !== dialog) other.close();
    openView(found ? 'result' : 'start');
    if (!found) dialog.querySelector('.status').textContent = INVALID;
  }

  addEventListener('hashchange', fromAddress);
  // Fechou a ficha de um título: o que mudou nela já aparece.
  document.addEventListener('close', () => refresh(), true);

  return {
    open: () => openView('start'),
    fromAddress,
    refresh,
  };
}
