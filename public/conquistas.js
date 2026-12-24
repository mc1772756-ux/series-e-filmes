// Tela das conquistas e o aviso de conquista nova.
import { fresh, medals } from './conquistas-lib.js';

export function createMedals({ el, load, save, dialog, data, show }) {
  let timer = 0;
  let toast = null;

  function hide() {
    clearTimeout(timer);
    toast?.parentElement.remove();
    toast = null;
  }

  function notify(text) {
    hide();
    toast = el('button', {
      type: 'button',
      className: 'toast',
      textContent: text,
      onclick: () => {
        hide();
        open();
      },
    });
    // O aviso é lido pelo leitor de tela sem deixar de ser um botão.
    const box = el('div', {});
    box.setAttribute('role', 'status');
    document.body.append(box);
    box.append(toast);
    timer = setTimeout(hide, 6000);
  }

  // Com uma janela aberta o aviso ficaria escondido: espera ela fechar.
  function check() {
    if (document.querySelector('dialog[open]')) return;
    const { first, news, seen } = fresh(
      medals(data()),
      load('conquistas', null),
    );
    if (!first && !news.length) return;
    if (!save('conquistas', seen)) return;
    if (!news.length) return;
    // Quem já usava o app recebe tudo de uma vez, num aviso só.
    if (news.length === 1)
      notify(`${news[0].icon} Nova conquista: ${news[0].name}`);
    else
      notify(
        first
          ? `🏅 Você já tem ${news.length} conquistas`
          : `🏅 ${news.length} novas conquistas`,
      );
  }

  function open() {
    hide();
    const list = medals(data());
    const earned = list.filter((m) => m.earned).length;
    dialog.replaceChildren(
      el(
        'div',
        { className: 'retro-bar' },
        el('h2', { textContent: 'Conquistas' }),
        el('button', {
          type: 'button',
          textContent: 'Fechar',
          onclick: () => dialog.close(),
        }),
      ),
      el('p', {
        className: 'small',
        textContent: `${earned} de ${list.length} conquistadas`,
      }),
      el(
        'ul',
        { className: 'medals' },
        ...list.map((m) =>
          el(
            'li',
            { className: m.earned ? 'earned' : 'locked' },
            el('span', {
              className: 'icon',
              ariaHidden: 'true',
              textContent: m.icon,
            }),
            el('strong', { textContent: m.name }),
            el('small', { textContent: `${m.goal} ${m.what}` }),
            el('small', {
              className: 'progress',
              textContent: m.earned
                ? '✓ Conquistada'
                : `Faltam ${m.goal - m.have}`,
            }),
          ),
        ),
      ),
    );
    show(dialog);
  }

  return {
    open,
    // Junta várias mudanças seguidas numa conta só.
    later() {
      clearTimeout(this.pending);
      this.pending = setTimeout(check, 600);
    },
  };
}
