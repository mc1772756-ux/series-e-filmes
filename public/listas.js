// Telas das listas com tema. Nada fica em memória: cada ação lê o que está
// salvo, para duas abas não se apagarem.
import { manterFoco } from './acessibilidade.js';
import { THEME_COLORS, THEME_EMOJIS } from './lib.js';
import * as lib from './listas-lib.js';

const SUGGESTIONS = [
  ['Para chorar', '😭', THEME_COLORS[1]],
  ['Natal', '🎄', THEME_COLORS[2]],
  ['Para rir', '😂', THEME_COLORS[3]],
  ['Para ver junto', '❤️', THEME_COLORS[0]],
];

export function createLists({
  el,
  load,
  save,
  dialog,
  shows,
  poster,
  open,
  show,
  keep,
}) {
  // O que está aberto na janela, para redesenhar se outra aba mudar.
  let current = null;
  const all = () => load('lists', {});
  const store = (next) => save('lists', next);
  const count = (list) => {
    const n = Object.keys(list.items).length;
    return `${n} ${n === 1 ? 'título' : 'títulos'}`;
  };
  const button = (textContent, onclick, props = {}) =>
    el('button', { type: 'button', textContent, onclick, ...props });
  const close = () =>
    button('Fechar', () => dialog.close(), {
      className: 'wide',
    });

  // O título como está no catálogo hoje; o guardado, se saiu de lá.
  function entries(list) {
    const byId = new Map(shows().map((s) => [s.id, s]));
    return Object.entries(list.items)
      .sort((a, b) => String(b[1].addedAt).localeCompare(String(a[1].addedAt)))
      .map(([id, item]) => byId.get(id) ?? { ...item.show, id });
  }

  function cover(list, found = entries(list)) {
    const chosen = found.find((s) => s.id === list.cover);
    const box = el(
      'div',
      { className: 'theme-cover', ariaHidden: 'true' },
      chosen ? poster(chosen) : el('span', { textContent: list.emoji }),
    );
    box.style.background = list.color;
    return box;
  }

  function create(values) {
    const id = lib.newId();
    const next = lib.createList(all(), values, id);
    return next[id] && store(next) ? id : null;
  }

  // Escolha de desenho e cor.
  function picker(values) {
    const row = (label, options, key, paint) => {
      const box = el('div', { className: 'picker' });
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', label);
      box.append(
        ...options.map((value, i) => {
          const b = button('', () => {
            values[key] = value;
            for (const other of box.children)
              other.setAttribute('aria-pressed', String(other === b));
          });
          paint(b, value, i);
          b.setAttribute('aria-pressed', String(values[key] === value));
          return b;
        }),
      );
      return box;
    };
    return [
      row('Desenho da capa', THEME_EMOJIS, 'emoji', (b, value) => {
        b.textContent = value;
      }),
      row('Cor da capa', THEME_COLORS, 'color', (b, value, i) => {
        b.style.background = value;
        b.setAttribute('aria-label', `Cor ${i + 1}`);
      }),
    ];
  }

  function form(values, label, submit) {
    const name = el('input', {
      value: values.name,
      maxLength: 40,
      placeholder: 'Nome da lista',
    });
    name.setAttribute('aria-label', 'Nome da lista');
    const box = el(
      'form',
      { className: 'theme-form' },
      name,
      ...picker(values),
      el('button', { type: 'submit', textContent: label }),
    );
    box.onsubmit = (e) => {
      e.preventDefault();
      values.name = name.value.trim();
      if (values.name) submit(values);
      else name.focus();
    };
    return box;
  }

  function paintAll() {
    current = { id: null };
    const lists = Object.entries(all());
    const names = new Set(lists.map(([, l]) => l.name));
    const fresh = { name: '', emoji: THEME_EMOJIS[0], color: THEME_COLORS[0] };
    const made = (values) => {
      const id = create(values);
      if (id) go(id);
    };
    const parts = [
      el('h2', { textContent: 'Minhas listas' }),
      lists.length
        ? el(
            'ul',
            { className: 'themes' },
            ...lists.map(([id, list]) =>
              el(
                'li',
                {},
                el(
                  'button',
                  { type: 'button', onclick: () => go(id) },
                  cover(list),
                  el('strong', { textContent: list.name }),
                  el('small', { textContent: count(list) }),
                ),
              ),
            ),
          )
        : el('p', {
            className: 'small',
            textContent:
              'Junte títulos por tema. Depois, na tela de um título, toque em "Listas" para colocar ele numa delas.',
          }),
      SUGGESTIONS.some(([name]) => !names.has(name)) &&
        el('p', { className: 'small', textContent: 'Criar com um toque:' }),
      el(
        'p',
        { className: 'chips' },
        ...SUGGESTIONS.filter(([name]) => !names.has(name)).map(
          ([name, emoji, color]) =>
            button(`${emoji} ${name}`, () => made({ name, emoji, color })),
        ),
      ),
      el(
        'details',
        {},
        el('summary', { textContent: 'Criar outra lista' }),
        form(fresh, 'Criar lista', made),
      ),
      close(),
    ];
    dialog.replaceChildren(...parts.filter(Boolean));
  }

  function paintOne(id) {
    const list = all()[id];
    if (!list) return paintAll();
    current = { id };
    const found = entries(list);
    const change = (next) => {
      if (store(next)) manterFoco(dialog, () => paintOne(id));
    };
    const values = { ...list };
    const coverOf = el(
      'select',
      {},
      new Option('Só o desenho', ''),
      ...found.map((s) => new Option(`Capa de ${s.title}`, s.id)),
    );
    coverOf.value = list.cover ?? '';
    coverOf.setAttribute('aria-label', 'Imagem da capa');
    coverOf.onchange = () =>
      change(lib.editList(all(), id, { cover: coverOf.value || null }));
    dialog.replaceChildren(
      button('‹ Todas as listas', () => go(null)),
      cover(list, found),
      el('h2', { textContent: list.name }),
      el('p', { className: 'small', textContent: count(list) }),
      found.length
        ? el(
            'ul',
            { className: 'theme-items' },
            ...found.map((s) => {
              const out = button('✕', () =>
                change(lib.setItem(all(), id, s, false)),
              );
              out.setAttribute('aria-label', `Tirar ${s.title} da lista`);
              return el(
                'li',
                {},
                el(
                  'button',
                  { type: 'button', onclick: () => open(s) },
                  poster(s),
                  el('strong', { textContent: s.title }),
                ),
                out,
              );
            }),
          )
        : el('p', {
            className: 'small',
            textContent:
              'Lista vazia. Abra um título e toque em "Listas" para colocar ele aqui.',
          }),
      el(
        'details',
        {},
        el('summary', { textContent: 'Mudar nome e capa' }),
        coverOf,
        form(values, 'Salvar', ({ name, emoji, color }) =>
          change(lib.editList(all(), id, { name, emoji, color })),
        ),
        button(
          'Apagar lista',
          () => {
            if (!confirm(`Apagar a lista "${list.name}"?`)) return;
            if (store(lib.removeList(all(), id))) go(null);
          },
          { className: 'theme-erase' },
        ),
      ),
      close(),
    );
  }

  // Troca de tela dentro da janela: o foco vai para o título da nova.
  function go(id) {
    id ? paintOne(id) : paintAll();
    const heading = dialog.querySelector('h2');
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  return {
    open() {
      paintAll();
      show(dialog);
    },
    // Outra aba ou um backup mudou as listas.
    reload() {
      if (!current || !dialog.open) return;
      if (dialog.querySelector('.themes, .theme-items, .theme-form'))
        manterFoco(dialog, () =>
          current.id ? paintOne(current.id) : paintAll(),
        );
    },
    // Bloco "Listas" na tela de um título.
    section(title) {
      current = null;
      const box = el(
        'details',
        { className: 'theme-section' },
        el('summary', { textContent: '📋 Listas' }),
      );
      const paint = () => {
        const lists = Object.entries(all());
        const name = el('input', {
          maxLength: 40,
          placeholder: 'Nova lista',
        });
        name.setAttribute('aria-label', 'Nome da nova lista');
        const add = () => {
          const id = create({
            name: name.value,
            emoji: THEME_EMOJIS[0],
            color: THEME_COLORS[lists.length % THEME_COLORS.length],
          });
          if (!id) return name.focus();
          if (store(lib.setItem(all(), id, title, true))) keep([title.poster]);
          paint();
          box.querySelector('input:not([type=checkbox])').focus();
        };
        name.onkeydown = (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          add();
        };
        box.replaceChildren(
          box.firstElementChild,
          ...lists.map(([id, list]) => {
            const check = el('input', {
              type: 'checkbox',
              checked: Object.hasOwn(list.items, title.id),
            });
            check.onchange = () => {
              if (store(lib.setItem(all(), id, title, check.checked)))
                keep([title.poster]);
              else check.checked = !check.checked;
            };
            return el(
              'label',
              { className: 'check' },
              check,
              `${list.emoji} ${list.name}`,
            );
          }),
          el('div', { className: 'theme-new' }, name, button('Criar', add)),
        );
      };
      paint();
      return box;
    },
  };
}
