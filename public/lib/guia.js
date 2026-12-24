// Guia dos doramas (data/guia.json): confere o arquivo e agrupa por categoria.
const text = (v) => typeof v === 'string' && v.trim() !== '';

// Só endereço da internet com https vira link.
export function sourceHost(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' ? hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
}

// Item sem título ou texto fica de fora; categoria vazia também.
export function guideGroups(guide) {
  const list = (v) => (Array.isArray(v) ? v : []);
  const items = list(guide?.itens).filter(
    (i) => text(i?.titulo) && text(i?.texto),
  );
  return list(guide?.categorias)
    .filter((c) => text(c?.nome))
    .map((c) => ({
      name: c.nome,
      items: items.filter((i) => i.categoria === c.id),
    }))
    .filter((g) => g.items.length);
}
