// Frase do dia: frases comuns escritas para o app (não são falas de roteiros).
import { COUNTRIES } from './lib.js';

// Cada linha: [português, coreano, leitura, japonês, leitura, chinês, chinês tradicional, pinyin, tailandês, leitura]
export const PHRASES = {
  geral: [
    ['Olá.', '안녕하세요.', 'annyeonghaseyo', 'こんにちは。', 'konnichiwa', '你好。', '你好。', 'nǐ hǎo', 'สวัสดี', 'sa-wat-dii'],
    ['Obrigado(a).', '감사합니다.', 'gamsahamnida', 'ありがとうございます。', 'arigatō gozaimasu', '谢谢。', '謝謝。', 'xièxie', 'ขอบคุณ', 'khòp-khun'],
    ['Me desculpe.', '미안해요.', 'mianhaeyo', 'ごめんなさい。', 'gomen nasai', '对不起。', '對不起。', 'duìbuqǐ', 'ขอโทษ', 'khǒr-thôht'],
    ['Está tudo bem.', '괜찮아요.', 'gwaenchanayo', '大丈夫です。', 'daijōbu desu', '没关系。', '沒關係。', 'méi guānxi', 'ไม่เป็นไร', 'mâi pen rai'],
    ['Até a próxima.', '또 만나요.', 'tto mannayo', 'また会いましょう。', 'mata aimashō', '再见。', '再見。', 'zàijiàn', 'แล้วพบกันใหม่', 'láew phóp kan mài'],
    ['Sério?', '정말요?', 'jeongmallyo?', '本当ですか？', 'hontō desu ka?', '真的吗？', '真的嗎？', 'zhēn de ma?', 'จริงเหรอ', 'jing rěr?'],
    ['Boa noite (antes de dormir).', '잘 자요.', 'jal jayo', 'おやすみなさい。', 'oyasumi nasai', '晚安。', '晚安。', 'wǎn’ān', 'ราตรีสวัสดิ์', 'raa-trii sa-wàt'],
    ['Força! Você consegue.', '힘내세요!', 'himnaeseyo!', '頑張ってください！', 'ganbatte kudasai!', '加油！', '加油！', 'jiāyóu!', 'สู้ๆ นะ', 'sûu sûu ná'],
  ],
  drama: [
    ['Senti sua falta.', '보고 싶었어요.', 'bogo sipeosseoyo', '会いたかったです。', 'aitakatta desu', '我想你了。', '我想你了。', 'wǒ xiǎng nǐ le', 'คิดถึงนะ', 'khít-thǔeng ná'],
    ['Eu gosto de você.', '좋아해요.', 'joahaeyo', '好きです。', 'suki desu', '我喜欢你。', '我喜歡你。', 'wǒ xǐhuan nǐ', 'ชอบเธอนะ', 'chôp thoe ná'],
    ['Não vá embora.', '가지 마세요.', 'gaji maseyo', '行かないで。', 'ikanaide', '别走。', '別走。', 'bié zǒu', 'อย่าไปนะ', 'yàa pai ná'],
    ['Posso confiar em você?', '믿어도 돼요?', 'mideodo dwaeyo?', '信じてもいいですか？', 'shinjite mo ii desu ka?', '我可以相信你吗？', '我可以相信你嗎？', 'wǒ kěyǐ xiāngxìn nǐ ma?', 'เชื่อเธอได้ไหม', 'chûea thoe dâai mǎi?'],
    ['Eu vou esperar.', '기다릴게요.', 'gidarilgeyo', '待っています。', 'matte imasu', '我等你。', '我等你。', 'wǒ děng nǐ', 'จะรอนะ', 'jà ror ná'],
    ['Não chore.', '울지 마요.', 'ulji mayo', '泣かないで。', 'nakanaide', '别哭。', '別哭。', 'bié kū', 'อย่าร้องไห้', 'yàa róng-hâi'],
  ],
  comedia: [
    ['Que engraçado!', '진짜 웃겨요!', 'jinjja utgyeoyo!', 'おもしろい！', 'omoshiroi!', '太好笑了！', '太好笑了！', 'tài hǎoxiào le!', 'ตลกมาก', 'ta-lòk mâak'],
    ['Não acredito!', '말도 안 돼!', 'maldo an dwae!', 'まさか！', 'masaka!', '不会吧！', '不會吧！', 'bú huì ba!', 'ไม่จริงน่า', 'mâi jing nâa'],
    ['Estou com fome.', '배고파요.', 'baegopayo', 'お腹がすきました。', 'onaka ga sukimashita', '我饿了。', '我餓了。', 'wǒ è le', 'หิวแล้ว', 'hǐu láew'],
    ['Está uma delícia!', '맛있어요!', 'masisseoyo!', 'おいしい！', 'oishii!', '好吃！', '好吃！', 'hǎochī!', 'อร่อยมาก', 'a-ròi mâak'],
    ['Espere um pouco!', '잠깐만요!', 'jamkkanmanyo!', 'ちょっと待って！', 'chotto matte!', '等一下！', '等一下！', 'děng yíxià!', 'รอเดี๋ยว', 'ror dǐao'],
    ['Deixa comigo.', '저한테 맡겨요.', 'jeohante matgyeoyo', '任せてください。', 'makasete kudasai', '交给我吧。', '交給我吧。', 'jiāo gěi wǒ ba', 'ให้ฉันจัดการเอง', 'hâi chǎn jàt-kaan eng'],
  ],
  misterio: [
    ['Quem é você?', '누구세요?', 'nuguseyo?', 'どなたですか？', 'donata desu ka?', '你是谁？', '你是誰？', 'nǐ shì shéi?', 'คุณเป็นใคร', 'khun pen khrai?'],
    ['O que aconteceu?', '무슨 일이에요?', 'museun irieyo?', '何があったんですか？', 'nani ga attan desu ka?', '发生了什么事？', '發生了什麼事？', 'fāshēng le shénme shì?', 'เกิดอะไรขึ้น', 'kòet à-rai khûen?'],
    ['Diga a verdade.', '사실대로 말해요.', 'sasildaero malhaeyo', '本当のことを言ってください。', 'hontō no koto o itte kudasai', '说实话。', '說實話。', 'shuō shíhuà', 'พูดความจริงมา', 'phûut khwaam jing maa'],
    ['Eu não sei.', '몰라요.', 'mollayo', '知りません。', 'shirimasen', '我不知道。', '我不知道。', 'wǒ bù zhīdào', 'ไม่รู้', 'mâi rúu'],
    ['Tem algo estranho.', '뭔가 이상해요.', 'mwonga isanghaeyo', '何かおかしいです。', 'nanika okashii desu', '有点奇怪。', '有點奇怪。', 'yǒudiǎn qíguài', 'มีอะไรแปลกๆ', 'mii à-rai plàek plàek'],
    ['Eu vi tudo.', '다 봤어요.', 'da bwasseoyo', '全部見ました。', 'zenbu mimashita', '我都看见了。', '我都看見了。', 'wǒ dōu kànjiàn le', 'เห็นหมดแล้ว', 'hěn mòt láew'],
  ],
  acao: [
    ['Cuidado!', '조심해요!', 'josimhaeyo!', '気をつけて！', 'ki o tsukete!', '小心！', '小心！', 'xiǎoxīn!', 'ระวัง!', 'rá-wang!'],
    ['Corra!', '뛰어!', 'ttwieo!', '走れ！', 'hashire!', '快跑！', '快跑！', 'kuài pǎo!', 'วิ่ง!', 'wîng!'],
    ['Socorro!', '도와주세요!', 'dowajuseyo!', '助けて！', 'tasukete!', '救命！', '救命！', 'jiùmìng!', 'ช่วยด้วย!', 'chûai dûai!'],
    ['Eu vou proteger você.', '지켜 줄게요.', 'jikyeo julgeyo', 'あなたを守ります。', 'anata o mamorimasu', '我会保护你。', '我會保護你。', 'wǒ huì bǎohù nǐ', 'จะปกป้องเธอเอง', 'jà pòk-pông thoe eng'],
    ['Não desista.', '포기하지 마세요.', 'pogihaji maseyo', '諦めないで。', 'akiramenaide', '别放弃。', '別放棄。', 'bié fàngqì', 'อย่ายอมแพ้', 'yàa yom pháe'],
    ['Vamos!', '갑시다!', 'gapsida!', '行きましょう！', 'ikimashō!', '我们走吧！', '我們走吧！', 'wǒmen zǒu ba!', 'ไปกันเถอะ', 'pai kan thòe'],
  ],
  fantasia: [
    ['Isso é um sonho?', '이거 꿈이에요?', 'igeo kkumieyo?', 'これは夢ですか？', 'kore wa yume desu ka?', '这是梦吗？', '這是夢嗎？', 'zhè shì mèng ma?', 'นี่ฝันไปหรือเปล่า', 'nîi fǎn pai rǔe plào?'],
    ['É o destino.', '운명이에요.', 'unmyeongieyo', '運命です。', 'unmei desu', '这是命运。', '這是命運。', 'zhè shì mìngyùn', 'มันคือโชคชะตา', 'man khuee chôhk chá-taa'],
    ['Já nos vimos antes?', '우리 본 적 있어요?', 'uri bon jeok isseoyo?', '前に会ったことがありますか？', 'mae ni atta koto ga arimasu ka?', '我们见过吗？', '我們見過嗎？', 'wǒmen jiànguo ma?', 'เราเคยเจอกันไหม', 'rao khoei joe kan mǎi?'],
    ['Faça um desejo.', '소원을 빌어요.', 'sowoneul bireoyo', '願い事をしてください。', 'negaigoto o shite kudasai', '许个愿吧。', '許個願吧。', 'xǔ ge yuàn ba', 'อธิษฐานสิ', 'à-thít-thǎan sì'],
    ['Que dia é hoje?', '오늘이 며칠이에요?', 'oneuri myeochirieyo?', '今日は何日ですか？', 'kyō wa nan-nichi desu ka?', '今天几号？', '今天幾號？', 'jīntiān jǐ hào?', 'วันนี้วันที่เท่าไร', 'wan-níi wan-thîi thâo-rai?'],
    ['Eu me lembro de tudo.', '다 기억나요.', 'da gieongnayo', '全部覚えています。', 'zenbu oboete imasu', '我都记得。', '我都記得。', 'wǒ dōu jìde', 'จำได้หมดเลย', 'jam dâai mòt loei'],
  ],
  familia: [
    ['Mãe.', '엄마.', 'eomma', 'お母さん。', 'okāsan', '妈妈。', '媽媽。', 'māma', 'แม่', 'mâe'],
    ['Pai.', '아빠.', 'appa', 'お父さん。', 'otōsan', '爸爸。', '爸爸。', 'bàba', 'พ่อ', 'phôr'],
    ['Cheguei em casa.', '다녀왔어요.', 'danyeowasseoyo', 'ただいま。', 'tadaima', '我回来了。', '我回來了。', 'wǒ huílái le', 'กลับมาแล้ว', 'klàp maa láew'],
    ['Você já comeu?', '밥 먹었어요?', 'bap meogeosseoyo?', 'ご飯は食べましたか？', 'gohan wa tabemashita ka?', '你吃饭了吗？', '你吃飯了嗎？', 'nǐ chīfàn le ma?', 'กินข้าวหรือยัง', 'kin khâao rǔe yang?'],
    ['Eu amo vocês.', '사랑해요.', 'saranghaeyo', 'みんな大好きです。', 'minna daisuki desu', '我爱你们。', '我愛你們。', 'wǒ ài nǐmen', 'รักพวกเธอนะ', 'rák phûak thoe ná'],
    ['Se cuide.', '몸조심해요.', 'momjosimhaeyo', '体に気をつけて。', 'karada ni ki o tsukete', '保重身体。', '保重身體。', 'bǎozhòng shēntǐ', 'ดูแลตัวเองนะ', 'duu-lae tua-eng ná'],
  ],
};

export const LANGUAGES = {
  KR: { name: 'coreano', code: 'ko-KR', text: 1, reading: 2 },
  JP: { name: 'japonês', code: 'ja-JP', text: 3, reading: 4 },
  CN: { name: 'chinês (mandarim)', code: 'zh-CN', text: 5, reading: 7 },
  TW: { name: 'chinês (mandarim de Taiwan)', code: 'zh-TW', text: 6, reading: 7 },
  TH: { name: 'tailandês', code: 'th-TH', text: 8, reading: 9 },
};

// A maioria das séries é "Drama"; um gênero mais específico vale primeiro.
const THEMES = [
  ['misterio', ['Crime', 'Mistério']],
  ['fantasia', ['Sci-Fi & Fantasy']],
  ['acao', ['Action & Adventure', 'War & Politics']],
  ['familia', ['Família']],
  ['comedia', ['Comédia']],
];

export function themeFor(genres = []) {
  return THEMES.find(([, list]) => list.some((g) => genres.includes(g)))?.[0] ?? 'drama';
}

// A série em andamento no diário (mexida por último); sem nenhuma, a última assistida.
// Sem data gravada, vale a ordem em que entraram.
export function currentSeries(diary, watched, shows = []) {
  const newest = (entries, date) => (entries.length
    ? entries.reduce((best, next) => ((next[1][date] ?? '') >= (best[1][date] ?? '') ? next : best))
    : null);
  const watching = Object.entries(diary).filter(([id, d]) => !watched[id] && Object.keys(d.episodes ?? {}).length);
  const byId = new Map(shows.map((s) => [s.id, s]));
  const resolve = ([id, entry]) => byId.get(id) ?? entry.show ?? null;
  // Só título num idioma que tem frases conta: os outros não mudam a frase.
  const spoken = (entries) => entries.filter((e) => Object.hasOwn(LANGUAGES, resolve(e)?.country ?? ''));
  const found = newest(spoken(watching), 'updatedAt') ?? newest(spoken(Object.entries(watched)), 'at');
  return found ? resolve(found) : null;
}

// Muda à meia-noite do aparelho; as frases do gênero e as gerais se revezam sem repetir.
export function dailyPhrase(show, date = new Date()) {
  const language = LANGUAGES[show?.country] ?? LANGUAGES.KR;
  const theme = themeFor(show?.genres);
  const pool = [...PHRASES[theme], ...PHRASES.geral];
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const row = pool[day % pool.length];
  return {
    translation: row[0], text: row[language.text], reading: row[language.reading],
    code: language.code, language: language.name,
    country: COUNTRIES[show?.country] ?? COUNTRIES.KR,
  };
}

// Voz do idioma, de preferência a do país e instalada no aparelho.
// null: o aparelho tem vozes, mas nenhuma serve. undefined: a lista ainda não chegou.
export function pickVoice(voices, code) {
  if (!voices.length) return undefined;
  const tag = (v) => v.lang.replace('_', '-').toLowerCase();
  const wanted = code.toLowerCase();
  const usable = voices.filter((v) => {
    const t = tag(v);
    // Voz de Hong Kong ou "yue" fala cantonês, não mandarim.
    return t.split('-')[0] === wanted.split('-')[0] && !/-(hk|yue)\b/.test(t);
  });
  const rank = (v) => (tag(v).endsWith(wanted.slice(2)) ? 2 : 0) + (v.localService ? 1 : 0);
  return usable.sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
