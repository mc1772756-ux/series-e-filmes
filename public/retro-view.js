// Desenha os cartões verticais (formato Stories) e compartilha ou salva a imagem.
import { retrospective, retroCards, retroYears } from './retro.js';
import { loadCredits } from './dados.js';

const W = 1080;
const H = 1920;
const FONT = 'system-ui, sans-serif';

// Encurta o texto que não cabe na largura.
function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  const chars = [...text];
  while (chars.length && ctx.measureText(chars.join('') + '…').width > width)
    chars.pop();
  return chars.join('').trimEnd() + '…';
}

function draw(card, year) {
  // As imagens saem na cor escolhida pela pessoa, sem o tema do gênero filtrado.
  const root = document.documentElement;
  const theme = root.dataset.tema;
  delete root.dataset.tema;
  const style = getComputedStyle(root);
  const colors = Object.fromEntries(
    ['--bg', '--accent', '--text', '--soft'].map((n) => [
      n,
      style.getPropertyValue(n).trim(),
    ]),
  );
  if (theme) root.dataset.tema = theme;
  const color = (name) => colors[name];
  const canvas = Object.assign(document.createElement('canvas'), {
    width: W,
    height: H,
  });
  const ctx = canvas.getContext('2d');
  const write = (text, x, y, size, fill, weight = 400, width = W - 180) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = fill;
    ctx.fillText(fit(ctx, text, width), x, y);
  };

  ctx.fillStyle = color('--bg');
  ctx.fillRect(0, 0, W, H);
  // Duas bolhas na cor escolhida pela pessoa.
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = color('--accent');
  for (const [x, y, radius] of [
    [W, 120, 420],
    [0, H - 160, 340],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.textAlign = 'left';
  write(String(year), 90, 240, 60, color('--accent'), 700);
  write(card.title, 90, 350, 80, color('--text'), 800);

  if (card.big) {
    ctx.textAlign = 'center';
    write(card.big, W / 2, 1010, 340, color('--accent'), 800);
    write(card.caption, W / 2, 1130, 60, color('--text'));
    write(card.footnote, W / 2, 1330, 80, color('--text'), 700);
  } else {
    card.rows.forEach((row, i) => {
      const y = 560 + i * 220;
      write(String(i + 1), 90, y + 20, 100, color('--accent'), 800, 100);
      write(row.name, 230, y, 58, color('--text'), 700, W - 320);
      write(row.detail, 230, y + 66, 42, color('--soft'), 400, W - 320);
    });
  }
  ctx.textAlign = 'center';
  write(document.title, W / 2, H - 90, 44, color('--soft'), 700);
  return canvas;
}

const toFile = (canvas, name) =>
  new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob && new File([blob], name, { type: 'image/png' })),
      'image/png',
    );
  });

function download(file) {
  const url = URL.createObjectURL(file);
  Object.assign(document.createElement('a'), {
    href: url,
    download: file.name,
  }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function preview(card, year, el) {
  const canvas = draw(card, year);
  // O arquivo fica pronto antes do toque: o iPhone só compartilha direto no toque.
  const file = await toFile(canvas, `doramas-${year}-${card.slug}.png`);
  const text = [
    card.title,
    card.big && `${card.big} ${card.caption}, ${card.footnote}`,
    ...(card.rows ?? []).map((r) => `${r.name} (${r.detail})`),
  ]
    .filter(Boolean)
    .join('. ');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', text);
  const buttons = [];
  if (file) {
    if (navigator.canShare?.({ files: [file] })) {
      buttons.push(
        el('button', {
          type: 'button',
          textContent: 'Compartilhar',
          onclick: () =>
            navigator
              .share({ files: [file] })
              // Fechar a folha de compartilhamento não é erro.
              .catch((error) => {
                if (error.name !== 'AbortError') download(file);
              }),
        }),
      );
    }
    buttons.push(
      el('button', {
        type: 'button',
        textContent: 'Salvar imagem',
        onclick: () => download(file),
      }),
    );
  }
  return el('figure', { className: 'retro-card' }, canvas, ...buttons);
}

export async function openRetro({ dialog, el, watched, diary, shows }) {
  // Sem o elenco, o cartão de atores não aparece.
  const people = await loadCredits([
    ...new Set([...Object.keys(watched), ...Object.keys(diary)]),
  ]);

  const years = retroYears(watched, diary);
  const current = new Date().getFullYear();
  if (!years.length) years.push(current);
  const select = el(
    'select',
    { ariaLabel: 'Ano da retrospectiva' },
    ...years.map((y) => new Option(String(y), y)),
  );
  select.value = String(years.includes(current) ? current : years[0]);
  const box = el('div', { className: 'retro-list' });
  let turn = 0;

  const show = async () => {
    const mine = ++turn;
    const year = Number(select.value);
    const cards = retroCards(
      retrospective({ watched, diary, shows, people, year }),
    );
    const figures = await Promise.all(cards.map((c) => preview(c, year, el)));
    // Trocar de ano depressa não pode misturar os cartões.
    if (mine !== turn) return;
    box.replaceChildren(
      ...(figures.length
        ? figures
        : [
            el('p', {
              textContent:
                'Marque uma série ou um filme como assistido para montar sua retrospectiva.',
            }),
          ]),
    );
  };
  select.onchange = show;

  dialog.replaceChildren(
    el(
      'div',
      { className: 'retro-bar' },
      el('h2', { textContent: 'Minha retrospectiva' }),
      el('button', {
        type: 'button',
        textContent: 'Fechar',
        onclick: () => dialog.close(),
      }),
    ),
    select,
    el('p', {
      className: 'small',
      textContent: 'As horas são uma estimativa.',
    }),
    box,
  );
  if (!dialog.open) dialog.showModal();
  await show();
}
