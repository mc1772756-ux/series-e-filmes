// Mapa do universo dorama: um centro por vez, com as ligações em volta.
import {
  ROLES,
  indexPeople,
  showNeighbors,
  personNeighbors,
  ringPositions,
} from './mapa-lib.js';
import { loadCast, loadCredits, loadNames, readDataJson } from './dados.js';

const PAGE = 8;
const SVG = 'http://www.w3.org/2000/svg';

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(
    ...children.filter((c) => c !== null && c !== undefined && c !== false),
  );
  return node;
}

function picture(path, name) {
  const box = el(
    'span',
    { className: 'pic' },
    el('span', { textContent: name.slice(0, 1) }),
  );
  if (path) {
    const img = el('img', { alt: '', crossOrigin: 'anonymous' });
    img.onerror = () => img.remove();
    img.src = 'https://image.tmdb.org/t/p/w185' + path;
    box.append(img);
  }
  return box;
}

// state() devolve { shows, watched, wishlist }; openShow abre os detalhes da série.
export function createMap(state, openShow) {
  const dialog = el('dialog', { id: 'map' });
  dialog.setAttribute('aria-label', 'Mapa do universo dorama');
  document.body.append(dialog);
  let people, links, byId, ids;
  // Ler o elenco de todo o catálogo demora no celular fraco: uma vez por lista.
  let loadedFor = null;
  let opening = 0;
  let step = 0;
  let trail = [];
  let page = 0;

  // Os nomes de todo mundo pesam bem mais que o elenco: só os da tela são lidos.
  const unnamed = (center) =>
    (center.type === 'show'
      ? Object.keys(ROLES).flatMap(
          (role) => people.shows[center.id]?.[role] ?? [],
        )
      : [center.id]
    ).filter((id) => !people.people[id]);
  async function addNames(ids) {
    const data = people;
    const names = await loadNames(ids);
    Object.assign(data.people, names.people);
    // Sem internet e sem cópia: tenta de novo na próxima vez.
    if (names.missing) loadedFor = null;
  }
  const enter = (center) => {
    trail.push(center);
    page = 0;
    draw();
  };
  const go = async (center) => {
    const mine = ++step;
    const ids = unnamed(center);
    if (ids.length) await addNames(ids);
    // Enquanto lia os nomes a pessoa voltou, fechou ou tocou em outro.
    if (mine === step && dialog.open) enter(center);
  };
  const back = () => {
    step++;
    trail.pop();
    page = 0;
    draw();
  };
  // O "voltar" do Android (ou Esc) desfaz um passo do caminho antes de fechar o mapa.
  dialog.addEventListener('cancel', (event) => {
    if (trail.length < 2) return;
    event.preventDefault();
    back();
  });

  function node(item) {
    const { watched, wishlist } = state();
    if (item.type === 'person') {
      const person = people.people[item.id];
      const roles = item.roles.map((r) => ROLES[r]).join(', ');
      return {
        pic: picture(person.photo, person.name),
        name: person.name,
        person: true,
        note: item.count > 1 ? `${roles} · ${item.count}` : roles,
        open: () => go({ type: 'person', id: item.id }),
      };
    }
    const show = item.id ? byId.get(item.id) : null;
    const note =
      item.type === 'link'
        ? item.rel
        : item.roles.map((r) => ROLES[r]).join(', ');
    const title = show?.title ?? item.title;
    return {
      pic: picture(show?.poster, title),
      name: title,
      mine:
        show && (watched[show.id] ? 'seen' : wishlist[show.id] ? 'wish' : ''),
      note: show ? note : `${note} · fora do catálogo`,
      open: show ? () => go({ type: 'show', id: show.id }) : null,
    };
  }

  function button(data, className) {
    const mark = data.mine === 'seen' ? '✓ ' : data.mine === 'wish' ? '★ ' : '';
    const b = el(
      'button',
      {
        type: 'button',
        className: [className, data.person && 'person', data.mine]
          .filter(Boolean)
          .join(' '),
        disabled: !data.open && className !== 'center',
      },
      data.pic,
      el('strong', { textContent: mark + data.name }),
      el('small', { textContent: data.note }),
    );
    if (data.open) b.onclick = data.open;
    return b;
  }

  function draw() {
    // Quem navega por teclado continua dentro do mapa, no novo centro.
    const hadFocus = dialog.contains(document.activeElement);
    paint();
    if (hadFocus)
      dialog.querySelector('button.center')?.focus({ preventScroll: true });
  }

  function paint() {
    const center = trail.at(-1);
    const { watched, wishlist } = state();
    const show = center.type === 'show' ? byId.get(center.id) : null;
    const credits = people?.shows?.[center.id];
    const only = new Set(
      (center.type === 'show'
        ? Object.keys(ROLES).flatMap((role) => credits?.[role] ?? [])
        : [center.id]
      ).map(String),
    );
    const index = indexPeople(people, ids, only);
    const items = show
      ? showNeighbors(center.id, people, index, links)
      : personNeighbors(center.id, index, byId, watched, wishlist);
    const person = show ? null : people?.people[center.id];
    const pages = Math.max(1, Math.ceil(items.length / PAGE));
    const visible = items.slice(page * PAGE, (page + 1) * PAGE).map(node);
    const spots = ringPositions(visible.length);

    const lines = document.createElementNS(SVG, 'svg');
    lines.setAttribute('viewBox', '0 0 100 100');
    lines.setAttribute('preserveAspectRatio', 'none');
    lines.setAttribute('aria-hidden', 'true');
    lines.append(
      ...spots.map(({ x, y }) => {
        const line = document.createElementNS(SVG, 'line');
        Object.entries({ x1: 50, y1: 50, x2: x, y2: y }).forEach(([k, v]) =>
          line.setAttribute(k, v),
        );
        return line;
      }),
    );

    const middle = show
      ? {
          pic: picture(show.poster, show.title),
          name: show.title,
          note: 'Ver detalhes',
          mine: watched[show.id] ? 'seen' : wishlist[show.id] ? 'wish' : '',
          open: () => {
            dialog.close();
            openShow(show);
          },
        }
      : {
          pic: picture(person.photo, person.name),
          name: person.name,
          person: true,
          note: `${items.length} ${items.length === 1 ? 'título' : 'títulos'} no catálogo`,
        };

    const graph = el(
      'div',
      { className: 'graph' },
      lines,
      button(middle, 'center'),
      ...visible.map((data, i) => {
        const b = button(data, 'around');
        b.style.left = spots[i].x + '%';
        b.style.top = spots[i].y + '%';
        return b;
      }),
    );

    dialog.replaceChildren(
      ...[
        el(
          'div',
          { className: 'map-bar' },
          el('button', {
            type: 'button',
            textContent: '‹ Voltar',
            hidden: trail.length < 2,
            onclick: back,
          }),
          el('span'),
          el('button', {
            type: 'button',
            textContent: 'Fechar',
            onclick: () => dialog.close(),
          }),
        ),
        graph,
        !items.length &&
          el('p', {
            className: 'small',
            textContent: 'O elenco deste título ainda não foi baixado.',
          }),
        pages > 1 &&
          el('button', {
            type: 'button',
            className: 'map-more',
            textContent: `Ver mais (${page + 1}/${pages})`,
            onclick: () => {
              page = (page + 1) % pages;
              draw();
            },
          }),
        el('p', {
          className: 'small',
          textContent:
            '✓ assistido · ★ quero ver. O número ao lado da função é o total de títulos da pessoa no catálogo. Elenco e equipe: TMDB. Adaptações: Wikidata.',
        }),
      ].filter(Boolean),
    );
  }

  return async function open(start) {
    const { shows } = state();
    byId = new Map(shows.map((s) => [s.id, s]));
    // Título salvo que saiu do catálogo: o elenco dele não veio junto.
    const extra = !byId.has(start.id);
    byId.set(start.id, byId.get(start.id) ?? start);
    // O mapa liga qualquer título a qualquer outro: precisa do elenco de todos.
    ids = new Set(byId.keys());
    const fresh = loadedFor !== shows || extra;
    const turn = ++opening;
    step++;
    // Na primeira vez demora alguns segundos: responde ao toque na hora.
    if (fresh) {
      trail = [];
      dialog.replaceChildren(
        el('p', { className: 'small', textContent: 'Montando o mapa…' }),
        el('button', {
          type: 'button',
          textContent: 'Fechar',
          onclick: () => dialog.close(),
        }),
      );
      if (!dialog.open) dialog.showModal();
    }
    const readCast = async () => {
      const cast = await loadCast([...ids]);
      // Arquivo faltando: o caminho completo ainda acha a cópia do formato antigo.
      return cast.missing
        ? loadCredits([...ids])
        : { people: {}, shows: cast.shows, missing: false };
    };
    const [credits, found] = await Promise.all([
      fresh ? readCast() : people,
      links ?? readDataJson('links.json'),
    ]);
    if (turn !== opening) return;
    [people, links] = [credits, found];
    // Faltando parte do elenco (sem internet), tenta de novo na próxima vez.
    loadedFor = people.missing ? null : shows;
    const center = { type: 'show', id: start.id };
    const names = unnamed(center);
    if (names.length) await addNames(names);
    // Fechado enquanto carregava, ou já pediram outro: não reabre.
    if (turn !== opening || (fresh && !dialog.open)) return;
    trail = [];
    enter(center);
    if (!dialog.open) dialog.showModal();
  };
}
