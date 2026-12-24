// Espaço usado e download das capas.
import { formatBytes, keepCovers, KEPT, BROWSED } from '../offline.js';
import { $ } from './base.js';
import { allShows } from './catalogo.js';
import { keep, listPosters } from './sincronizar.js';

export async function paintSpace() {
  const estimate = await navigator.storage?.estimate?.().catch(() => null);
  $('#space').textContent = estimate
    ? `Espaço usado pelo app: ${formatBytes(estimate.usage)}. O navegador permite até cerca de ${formatBytes(estimate.quota)}.`
    : '';
}
let coversStop = null;

export function ligarCapas() {
  $('#covers').onclick = async () => {
    if (!window.caches) {
      $('#covers-status').textContent =
        'Este navegador não deixa guardar capas.';
      return;
    }
    const posters = allShows()
      .map((s) => s.poster)
      .filter(Boolean);
    // Estimativa: uma capa pequena tem cerca de 15 KB.
    if (
      !posters.length ||
      !confirm(
        `São até ${posters.length.toLocaleString('pt-BR')} capas, cerca de ${formatBytes(posters.length * 15000)}. Use o Wi-Fi e deixe o app aberto. Continuar?`,
      )
    )
      return;
    const status = $('#covers-status');
    coversStop = new AbortController();
    $('#covers').disabled = $('#covers-clear').disabled = true;
    $('#covers-stop').hidden = false;
    status.textContent = 'Preparando…';
    try {
      const { failed } = await keepCovers(posters, {
        signal: coversStop.signal,
        progress: (n, total) => {
          status.textContent = `Baixando capas: ${n.toLocaleString('pt-BR')} de ${total.toLocaleString('pt-BR')}.`;
          if (n % 500 === 0) paintSpace();
        },
      });
      status.textContent = coversStop.signal.aborted
        ? 'Parado. O que já foi baixado fica guardado.'
        : failed
          ? `Terminou, mas ${failed} capas falharam. Toque de novo para tentar só essas.`
          : 'Todas as capas estão guardadas.';
    } catch (error) {
      status.textContent = `${error.name === 'QuotaExceededError' ? 'O aparelho ficou sem espaço.' : 'O download parou.'} O que já foi baixado fica guardado.`;
    }
    $('#covers').disabled = $('#covers-clear').disabled = false;
    $('#covers-stop').hidden = true;
    paintSpace();
  };
  $('#covers-stop').onclick = () => coversStop?.abort();
  $('#covers-clear').onclick = async () => {
    if (
      !window.caches ||
      !confirm(
        'Apagar as capas baixadas? As das suas listas são baixadas de novo.',
      )
    )
      return;
    await Promise.all([KEPT, BROWSED].map((name) => caches.delete(name)));
    $('#covers-status').textContent = 'Capas apagadas.';
    keep(listPosters());
    paintSpace();
  };
}
