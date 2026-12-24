// Tela de Ajustes.
import { manterFoco } from '../acessibilidade.js';
import { setMotion, startMotion } from '../cinema.js';
import { PLATFORMS, COLORS } from '../lib.js';
import { savePrefs } from './aparencia.js';
import { announce } from './avisos.js';
import { $, load, el, save } from './base.js';
import { allShows } from './catalogo.js';
import { dismissed, prefs } from './estado.js';
import { loadTags } from './etiquetas.js';
import { play } from './sons.js';

// Lista em Ajustes para desfazer o "Não me interessa".
export function paintDismissed() {
  manterFoco($('#dismissed'), listDismissed);
}
function listDismissed() {
  const titles = new Map(allShows().map((s) => [s.id, s.title]));
  const items = Object.entries(dismissed)
    .map(([id, d]) => [id, String(titles.get(id) ?? d.title)])
    .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
  $('#dismissed-empty').hidden = items.length > 0;
  $('#dismissed').replaceChildren(
    ...items.map(([id, title]) => {
      const back = el('button', {
        type: 'button',
        textContent: 'Voltar a sugerir',
      });
      back.setAttribute('aria-label', `Voltar a sugerir ${title}`);
      back.dataset.sound = 'none';
      back.onclick = () => {
        delete dismissed[id];
        if (save('dismissed', dismissed)) play('save');
        paintDismissed();
      };
      return el(
        'div',
        { className: 'bar' },
        el('span', { textContent: title }),
        back,
      );
    }),
  );
}
function paintColors() {
  $('#colors').replaceChildren(
    ...Object.entries(COLORS).map(([name, shades]) => {
      const button = el('button', {
        type: 'button',
        title: name,
        className: name === prefs.color ? 'on' : '',
      });
      button.setAttribute('aria-label', name);
      button.setAttribute('aria-pressed', String(name === prefs.color));
      button.style.background = shades[prefs.mode === 'light' ? 1 : 0];
      button.onclick = () => {
        prefs.color = name;
        savePrefs();
        manterFoco($('#colors'), paintColors);
      };
      return button;
    }),
  );
}
// Deixa a tela de Ajustes igual ao que está salvo.
export function showPrefs() {
  $('#sound').checked = prefs.sound;
  $('#notices').checked = prefs.notices;
  $('#motion').checked = prefs.motion;
  setMotion(prefs.motion && !prefs.calm);
  for (const id of ['contrast', 'calm', 'buttons'])
    $('#' + id).checked = prefs[id];
  for (const input of document.querySelectorAll('input[name=textSize]'))
    input.checked = input.value === prefs.textSize;
  for (const input of document.querySelectorAll('input[name=content]'))
    input.checked = (input.value === 'dorama') === prefs.doramaOnly;
  for (const input of document.querySelectorAll('input[name=style]'))
    input.checked = input.value === prefs.style;
  for (const input of document.querySelectorAll('input[name=mode]'))
    input.checked = input.value === prefs.mode;
  for (const input of document.querySelectorAll('input[name=look]'))
    input.checked = input.value === prefs.look;
  for (const input of document.querySelectorAll('input[name=effects]'))
    input.checked = input.value === prefs.effects;
  for (const box of document.querySelectorAll('#streamings input'))
    box.checked = prefs.streamings.includes(box.value);
  paintColors();
}

export function ligarAjustes() {
  $('#omdb-key').value = load('omdbKey', '');
  $('#omdb-key').onchange = (e) => save('omdbKey', e.target.value.trim());
  $('#motion').onchange = (e) => {
    prefs.motion = e.target.checked;
    savePrefs();
    setMotion(prefs.motion && !prefs.calm);
    startMotion();
  };
  for (const id of ['contrast', 'calm', 'buttons']) {
    $('#' + id).onchange = (e) => {
      prefs[id] = e.target.checked;
      savePrefs();
      paintColors();
      setMotion(prefs.motion && !prefs.calm);
      startMotion(); // o iPhone só libera o sensor a partir de um toque
    };
  }
  for (const input of document.querySelectorAll('input[name=textSize]')) {
    input.onchange = () => {
      prefs.textSize = input.value;
      savePrefs();
    };
  }
  $('#notices').onchange = (e) => {
    prefs.notices = e.target.checked;
    savePrefs();
    announce();
  };
  $('#sound').onchange = (e) => {
    prefs.sound = e.target.checked;
    savePrefs();
    play('tap');
  };
  for (const input of document.querySelectorAll('input[name=content]')) {
    input.onchange = () => {
      prefs.doramaOnly = input.value === 'dorama';
      savePrefs();
      loadTags();
    };
  }
  for (const input of document.querySelectorAll('input[name=style]')) {
    input.onchange = () => {
      prefs.style = input.value;
      savePrefs();
    };
  }
  for (const input of document.querySelectorAll('input[name=look]')) {
    input.onchange = () => {
      prefs.look = input.value;
      savePrefs();
    };
  }
  for (const input of document.querySelectorAll('input[name=effects]')) {
    input.onchange = () => {
      prefs.effects = input.value;
      savePrefs();
    };
  }
  for (const input of document.querySelectorAll('input[name=mode]')) {
    input.onchange = () => {
      prefs.mode = input.value;
      savePrefs();
      paintColors();
    };
  }
  $('#streamings').append(
    ...Object.entries(PLATFORMS).map(([value, name]) => {
      const box = el('input', { type: 'checkbox', value });
      box.onchange = () => {
        prefs.streamings = [
          ...document.querySelectorAll('#streamings input:checked'),
        ].map((i) => i.value);
        savePrefs();
      };
      return el('label', { className: 'check' }, box, name);
    }),
  );
}
