// Exportar e importar o backup.
import { isDiary, mergeDiary } from '../diary-lib.js';
import { cleanSaved, moveRepeated, parseBackup, parsePrefs } from '../lib.js';
import { mergeLists } from '../listas-lib.js';
import { parseMarathon } from '../planner.js';
import { showPrefs } from './ajustes.js';
import { loadTags } from './etiquetas.js';
import { savePrefs } from './aparencia.js';
import { $, load, el, save } from './base.js';
import { forget } from './catalogo.js';
import {
  watched,
  custom,
  wishlist,
  dismissed,
  prefs,
  trocarWatched,
  trocarCustom,
  trocarWishlist,
  trocarDismissed,
  trocarPrefs,
} from './estado.js';
import { diary, shelf, themeLists } from './partes.js';
import { keep, listPosters } from './sincronizar.js';
import { rememberAbout } from './sobre.js';
import { changed } from './tela.js';

export function ligarBackup() {
  $('#export').onclick = () => {
    const url = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify({
            watched,
            custom,
            wishlist,
            dismissed,
            diary: diary.get(),
            prefs,
            marathon: parseMarathon(load('marathon', {})),
            estante: shelf.backup(),
            lists: load('lists', {}),
          }),
        ],
        { type: 'application/json' },
      ),
    );
    el('a', { href: url, download: 'doramas-backup.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  $('#import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = parseBackup(text);
      // Backups antigos não têm o diário nem os ajustes.
      const {
        diary: imported = {},
        prefs: look,
        marathon,
        estante,
      } = JSON.parse(text);
      if (!isDiary(imported))
        throw new Error('O arquivo não é um backup válido.');
      const repeated =
        Object.keys(data.watched).some((id) => id in watched) ||
        Object.keys(data.custom).some((id) => id in custom) ||
        Object.keys(data.wishlist).some((id) => id in wishlist);
      if (
        repeated &&
        !confirm(
          'O backup tem títulos que já estão neste aparelho. Substituir pelos dados do backup?',
        )
      ) {
        e.target.value = '';
        return;
      }
      trocarWatched({ ...watched, ...data.watched });
      trocarCustom({ ...custom, ...data.custom });
      trocarWishlist({ ...wishlist, ...data.wishlist });
      trocarDismissed({ ...dismissed, ...data.dismissed });
      forget();
      // Assistido não fica também em "Quero ver".
      for (const id of Object.keys(watched)) delete wishlist[id];
      const listsSaved = [
        save('wishlist', wishlist),
        save('watched', watched),
        save('custom', custom),
        save('dismissed', dismissed),
        save('lists', mergeLists(load('lists', {}), data.lists)),
      ].every(Boolean);
      const diarySaved = diary.set(
        mergeDiary(
          diary.get(),
          cleanSaved('diary', moveRepeated('diary', imported)),
        ),
      );
      if (estante) shelf.restore(moveRepeated('estante', estante));
      // O que veio do backup também fica guardado para usar sem internet.
      keep(listPosters());
      rememberAbout();
      let settingsSaved = true;
      if (
        (look || marathon) &&
        confirm(
          'Trazer também os ajustes do backup (streamings, visual, sons e tempo de maratona)?',
        )
      ) {
        // Backup antigo não diz o modo: fica o deste aparelho.
        if (look) {
          trocarPrefs(parsePrefs({ doramaOnly: prefs.doramaOnly, ...look }));
          settingsSaved = savePrefs();
          showPrefs();
        }
        if (marathon)
          settingsSaved =
            save(
              'marathon',
              parseMarathon(moveRepeated('marathon', marathon)),
            ) && settingsSaved;
      }
      themeLists.reload();
      changed();
      loadTags();
      alert(
        !listsSaved || !settingsSaved
          ? 'O backup não pôde ser salvo neste aparelho. Libere espaço e importe de novo.'
          : diarySaved
            ? 'Backup importado.'
            : 'O backup foi importado, menos o diário de episódios.',
      );
    } catch (error) {
      alert(error.message);
    }
    e.target.value = '';
  };
}
