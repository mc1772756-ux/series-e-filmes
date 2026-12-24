// Funções puras da tela em tela cheia e dos cartões, usadas pelo app e pelos testes.

// Para onde o dedo arrastou: 'right' (Quero ver), 'left' (Não me interessa), 'up' (Já vi) ou null.
export function swipeDirection(dx, dy, min = 80) {
  if (Math.abs(dx) >= min && Math.abs(dx) >= Math.abs(dy))
    return dx > 0 ? 'right' : 'left';
  if (-dy >= min && -dy > Math.abs(dx)) return 'up';
  return null;
}

// Quem encosta na borda da tela quer o "voltar" do celular, não mexer no cartão.
export const nearEdge = (x, width, edge = 24) => x < edge || x > width - edge;

function toHsl(r, g, b) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === x
      ? ((y - z) / d + 6) % 6
      : max === y
        ? (z - x) / d + 2
        : (x - y) / d + 4;
  return [h * 60, Math.min(1, s), l];
}

// Cor mais marcante de uma imagem (pontos RGBA de um canvas). null se ela for quase sem cor.
export function mainColor(data) {
  const buckets = Array.from({ length: 12 }, () => ({
    weight: 0,
    x: 0,
    y: 0,
    s: 0,
  }));
  let pixels = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    pixels += 1;
    const [h, s, l] = toHsl(data[i], data[i + 1], data[i + 2]);
    // Preto, branco e cinza não dizem a cor do pôster.
    const weight = s * (1 - Math.abs(2 * l - 1));
    if (weight < 0.05) continue;
    const b = buckets[Math.floor(((h + 15) % 360) / 30)];
    b.weight += weight;
    b.x += Math.cos((h * Math.PI) / 180) * weight;
    b.y += Math.sin((h * Math.PI) / 180) * weight;
    b.s += s * weight;
  }
  const best = buckets.reduce((a, b) => (b.weight > a.weight ? b : a));
  if (!best.weight || best.weight < pixels * 0.008) return null;
  return {
    hue: Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360) % 360,
    saturation: best.s / best.weight,
  };
}

// Tons legíveis da cor: claros no modo escuro, escuros no modo claro.
export function shades({ hue, saturation }, light = false) {
  const s = Math.round(Math.max(0.45, Math.min(0.9, saturation)) * 100);
  return light
    ? { accent: `hsl(${hue} ${s}% 27%)`, tint: `hsl(${hue} ${s}% 80%)` }
    : { accent: `hsl(${hue} ${s}% 76%)`, tint: `hsl(${hue} ${s}% 24%)` };
}

// Inclinação do aparelho em relação à posição de descanso, de -1 a 1 (15 graus = máximo).
export function tiltFrom(rest, now, range = 15) {
  const clamp = (v) => Math.max(-1, Math.min(1, v / range)) || 0;
  return { x: clamp(now.gamma - rest.gamma), y: clamp(now.beta - rest.beta) };
}
