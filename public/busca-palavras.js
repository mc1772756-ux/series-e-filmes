// Vocabulário da busca por descrição: temas, palavras parecidas e pistas
// sobre o tipo de título que a frase pede.
import { normalize } from './lib.js';

// Palavras que não ajudam a achar nada.
export const STOP = new Set(
  `a o as os um uma uns umas de do da dos das e ou em no na nos nas num numa
  que se com sem por pelo pela para pra ao aos ele ela eles elas seu sua seus
  suas quem onde como quando mas mais muito muita serie dorama drama filme
  movie film historia sobre quero algo tem ter ser esta este essa esse isso
  vai the an and of to in on with his her their who is are was be for from by
  at as it its he she they`.split(/\s+/),
);

// Cada linha é um tema: expressões em português e em inglês que querem dizer
// quase o mesmo. Quem usa uma acha quem usa outra.
export const CONCEPTS = [
  `medico, medica, doutor, doutora, cirurgiao, cirurgia, hospital, doctor,
  surgeon, medical`,
  `volta no tempo, voltar no tempo, voltou no tempo, viajou no tempo,
  volta para o passado, volta ao passado, viagem no tempo, viaja no tempo,
  viajar no tempo, viajante do tempo, time travel, time slip,
  travels back in time`,
  `apaixona, apaixonar, apaixonou, apaixonam, paixao, amor, romance,
  romantico, namoro, love, romantic, falls in love`,
  `rival, rivais, inimigo, inimiga, odeia, adversario, enemy,
  enemies to lovers, rivalry`,
  `chefe, ceo, patrao, presidente da empresa, diretor da empresa, herdeiro,
  herdeira, boss, chaebol, heir`,
  `escritorio, empresa, trabalho, funcionario, colega de trabalho, office,
  workplace, coworker, company`,
  `escola, colegio, colegial, estudante, aluno, aluna, professor,
  professora, school, student, teacher, high school`,
  'universidade, faculdade, campus, university, college',
  'vinganca, vingar, se vingar, revenge, avenge',
  `assassinato, assassino, homicidio, crime, matar, morte misteriosa,
  serial killer, murder, killer`,
  `detetive, policial, policia, investigacao, investigar, investiga,
  delegado, detective, police, investigation`,
  `advogado, advogada, promotor, juiz, juiza, tribunal, julgamento, lawyer,
  attorney, prosecutor, judge, court`,
  'vampiro, vampira, vampire',
  'fantasma, espirito, assombracao, ghost, spirit',
  'zumbi, apocalipse, epidemia, zombie, apocalypse, virus outbreak',
  `sobrenatural, magia, magico, bruxa, feiticeiro, demonio, deus, imortal,
  supernatural, magic, witch, demon, immortal, goblin`,
  `reencarnacao, reencarna, vida passada, renasce, renascer,
  segunda chance de vida, reincarnation, rebirth, reborn, past life`,
  'troca de corpo, trocam de corpo, corpo trocado, body swap, body switch',
  'amnesia, perde a memoria, perdeu a memoria, memoria perdida, memory loss',
  `rei, rainha, principe, princesa, palacio, coroa, imperador, imperatriz,
  dinastia, king, queen, prince, princess, palace, emperor, dynasty, royal`,
  `epoca, historico, antigamente, joseon, era antiga, historical,
  period drama, costume drama, ancient`,
  `contrato de casamento, casou por contrato, casamento falso,
  casamento por contrato, namoro falso, contract marriage, fake marriage,
  fake relationship`,
  `casamento, casar, casou, casam, casado, casada, marido, esposa, noivo,
  noiva, marriage, wedding, husband, wife`,
  'divorcio, divorciado, divorciada, separacao, divorce',
  `amigos de infancia, amigo de infancia, amiga de infancia, primeiro amor,
  reencontro, childhood friend, first love, reunion`,
  `familia, mae, pai, filho, filha, irmao, irma, family, mother, father,
  siblings`,
  `comida, cozinha, cozinheiro, chef, restaurante, padaria, food, cooking,
  restaurant, bakery`,
  `cantor, cantora, idol, ator, atriz, famoso, celebridade, musica, banda,
  singer, actor, actress, celebrity, music, band`,
  `esporte, atleta, futebol, beisebol, natacao, luta, sports, athlete,
  baseball`,
  'guerra, soldado, militar, exercito, war, soldier, military, army',
  `espiao, agente secreto, mafia, gangster, gangue, spy, secret agent,
  mafia, gang`,
  'sobrevivencia, sobreviver, jogo mortal, survival, death game',
  'comedia, engracado, divertido, leve, comedy, funny, lighthearted',
  `triste, chorar, doenca, cancer, luto, tragedia, sad, illness, grief,
  tragedy, terminal illness`,
  'suspense, misterio, segredo, thriller, mystery, secret',
  'pobre, rico, riqueza, divida, dinheiro, poor, rich, debt, money',
  `identidade falsa, disfarce, se passa por, finge ser, disguise,
  undercover, fake identity`,
];

// Palavras do mesmo assunto. Valem menos que a palavra digitada.
export const SIMILAR = [
  'matador, assassino, pistoleiro, sicario',
  'medico, doutor, cirurgiao, clinico',
  'policial, detetive, investigador, delegado, agente',
  'ladrao, golpista, assalto, roubo, bandido, criminoso',
  'fantasma, espirito, assombracao, alma',
  'demonio, monstro, criatura, diabo',
  'pobre, humilde, dificuldade, miseravel',
  'rico, milionario, bilionario, herdeiro, poderoso',
  'chefe, patrao, diretor, presidente, ceo',
  'secretaria, assistente',
  'emprego, trabalho, carreira, profissional',
  'escola, colegio, colegial, estudante, aluno',
  'faculdade, universidade, universitario, campus',
  'briga, luta, combate, lutador',
  'casamento, matrimonio, esposa, marido, noivo',
  'namoro, romance, amor, paixao, apaixonado',
  'divida, dividas, endividado, endividada, falido, falida',
  'filho, filha, crianca, bebe',
  'mae, pai, pais, familia',
  'irmao, irma',
  'morte, morrer, morto, falecimento',
  'sumir, sumido, desaparecer, desaparecido, sumico',
  'vinganca, vingar, revanche, acerto',
  'segredo, esconder, oculto, escondido, disfarce',
  'famoso, estrela, celebridade, idol, astro',
  'cantor, musico, banda, cantora',
  'ator, atriz, atuacao',
  'cozinha, cozinheiro, chef, culinaria, restaurante, gastronomia',
  'esporte, atleta, campeonato, torneio, competicao',
  'interior, campo, rural, vila, aldeia, fazenda',
  'imperador, rei, principe, palacio, trono, realeza',
  'guerreiro, general, soldado, exercito, militar',
  'magia, magico, poder, sobrenatural, feitico',
  'superpoder, superheroi, heroi, habilidade',
  'alienigena, extraterrestre, espaco, nave',
  'robo, androide, maquina, inteligencia',
  'futuro, passado, tempo, epoca',
  'amigo, amizade, turma, colega',
  'vizinho, morar, casa, apartamento',
  'reporter, jornalista, apresentador',
  'advogado, promotor, juiz, tribunal',
  'professor, professora, ensinar, aula',
  'velho, idoso, avo, aposentado',
  'animal, cachorro, gato, bicho',
  'praia, mar, ilha, oceano',
  'viajar, viagem, aventura, expedicao',
  'grudado, contrato, mentira, falso, fingir',
];

export const COUNTRY_WORDS = {
  KR: 'coreia coreano korean',
  JP: 'japao japones japanese',
  CN: 'china chines chinese',
  TW: 'taiwan taiwanes',
  TH: 'tailandia tailandes thai',
};

const genre = (name) => (show) => Boolean(show.genres?.includes(name));
const from =
  (...codes) =>
  (show) =>
    codes.includes(show.country);

// [palavras na frase, o que o título deveria ser].
const HINTS = [
  [/ filmes? /, (s) => s.type === 'movie'],
  // "Filme de drama" pede filme: "drama" ali é o gênero.
  [
    /^(?!.* filmes? ).* (series?|doramas?|drama|novela|k ?drama) /,
    (s) => s.type !== 'movie',
  ],
  [/ doramas? /, (s) => Boolean(s.dorama)],
  [/ anime|animacao|desenho/, genre('Animação')],
  [/ reality/, genre('Reality')],
  [/ documentario/, genre('Documentário')],
  [/ novela /, genre('Soap')],
  [/corean|coreia|kdrama/, from('KR')],
  [/chines|china|cdrama/, from('CN', 'TW')],
  [/japones|japao|anime/, from('JP')],
  [/tailandes|tailandia/, from('TH')],
  [/indian|india /, from('IN')],
  [/brasil|nordestin/, from('BR')],
  [/turc[oa]/, from('TR')],
  [/american|estados unidos/, from('US')],
  [/espanhol/, from('ES')],
  [/mexican/, from('MX')],
];

// Testes que a frase pede: ["filme coreano"] pede filme e da Coreia.
export function hintsOf(query) {
  // Sem pontuação: "filme, romântico?" também pede filme.
  const text = ` ${normalize(query).replace(/[^a-z0-9]+/g, ' ')} `;
  return HINTS.filter(([words]) => words.test(text)).map(([, fits]) => fits);
}
