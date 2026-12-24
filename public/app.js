// Ponto de entrada: liga cada parte na ordem em que o app precisa.
// Mapa dos arquivos em docs/estrutura.md.
import { ligarFoco } from './acessibilidade.js';
import { showPrefs, ligarAjustes } from './app/ajustes.js';
import { applyLook, applyName, ligarAparencia } from './app/aparencia.js';
import { ligarBackup } from './app/backup.js';
import { ligarBuscaDescricao } from './app/busca-descricao.js';
import { ligarCapas } from './app/capas.js';
import { ligarEtiquetas } from './app/etiquetas.js';
import { ligarEscolha } from './app/escolha.js';
import { ligarFicha } from './app/ficha.js';
import { ligarFrase } from './app/frase.js';
import { ligarGuia } from './app/guia.js';
import { ligarNavegacao } from './app/navegacao.js';
import { ligarPartes, pair } from './app/partes.js';
import { loadCatalog } from './app/sincronizar.js';
import { ligarSons } from './app/sons.js';
import { changed } from './app/tela.js';

ligarFoco();
ligarPartes();
ligarFrase();
ligarGuia();
ligarFicha();
ligarEscolha();
ligarNavegacao();
ligarEtiquetas();
ligarBuscaDescricao();
ligarBackup();
ligarAparencia();
ligarSons();
ligarAjustes();
applyLook();
applyName();
showPrefs();
ligarCapas();
changed();
pair.fromAddress();
// Chegou até aqui: os módulos são da mesma versão (ver partida.js).
document.documentElement.dataset.ready = '1';
// O catálogo não espera a instalação do modo offline, que pode demorar ou falhar.
navigator.serviceWorker?.register('sw.js').catch(() => {});
loadCatalog();
navigator.storage?.persist?.();
// App reaberto depois de dias em segundo plano: busca as novidades.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) loadCatalog();
});
