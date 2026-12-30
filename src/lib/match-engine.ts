import { canonicalKey } from "@/lib/normalize";
import { prepareText, similarityAtLeast, type PreparedText } from "@/lib/similarity";
import type { ComparisonRow, MatchResult, VarCatalogItem } from "@/types";

const FUZZY_MATCH_THRESHOLD = 0.72;

/**
 * Divergências com confiança igual ou acima disso vêm de correspondências
 * estruturais (formatação, ou código hierárquico idêntico com o mesmo texto a
 * menos de acentos), que na prática apontam o mesmo item do catálogo. Abaixo disso, a confiança vem só de similaridade
 * textual e merece revisão manual antes de aprovar.
 */
const HIGH_CONFIDENCE_THRESHOLD = 90;

/** Mesmo código com texto diferente: vira sugestão, mas fica fora da aprovação em lote. */
const CODE_ONLY_CONFIDENCE = 80;

/** canonicalKey sem acentos: "Retorno Cobranca" e "Retorno Cobrança" são o mesmo texto. */
function accentlessKey(str: string): string {
  return canonicalKey(str)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
}

/**
 * Elegível para aprovação em lote: uma divergência ainda não resolvida cuja
 * confiança bate o piso estrutural acima. Uma vez aceita, a linha já vira
 * "Exato" e para de ser elegível, então não é preciso checar proveniência aqui.
 */
export function isHighConfidenceDivergence(row: ComparisonRow): boolean {
  return row.status === "Divergente" && row.confidence >= HIGH_CONFIDENCE_THRESHOLD;
}

interface CatalogIndex {
  byName: Map<string, VarCatalogItem>;
  byKey: Map<string, VarCatalogItem>;
  /** By the name's leading "[...]" segment, with the item's position in the catalog. */
  byCode: Map<string, { item: VarCatalogItem; position: number }>;
  entries: { item: VarCatalogItem; key: PreparedText }[];
}

/**
 * Normalizar os ~11 mil nomes do catálogo a cada linha era o que travava a
 * tela, então isso é feito uma vez por catálogo e módulo. O cache é pela
 * identidade do array: um catálogo alterado precisa ser um array novo, como
 * o estado do React já exige.
 */
const indexCache = new WeakMap<VarCatalogItem[], Map<number | null, CatalogIndex>>();

function getCatalogIndex(catalog: VarCatalogItem[], moduleId: number | null): CatalogIndex {
  const byModule = indexCache.get(catalog) ?? new Map<number | null, CatalogIndex>();
  indexCache.set(catalog, byModule);
  const cached = byModule.get(moduleId);
  if (cached) return cached;

  const index: CatalogIndex = { byName: new Map(), byKey: new Map(), byCode: new Map(), entries: [] };
  catalog.forEach((item, position) => {
    if (moduleId !== null && item.moduleId !== moduleId) return;
    const key = canonicalKey(item.name);
    const code = item.name.match(/^\[[^\]]*\]/)?.[0];
    // Em nomes repetidos vale sempre o primeiro do catálogo.
    if (!index.byName.has(item.name)) index.byName.set(item.name, item);
    if (!index.byKey.has(key)) index.byKey.set(key, item);
    if (code && !index.byCode.has(code)) index.byCode.set(code, { item, position });
    index.entries.push({ item, key: prepareText(key) });
  });
  byModule.set(moduleId, index);
  return index;
}

/**
 * Motor de comparação principal: tenta casar uma linha de funcionalidade do RM
 * contra o catálogo do VAR, em ordem decrescente de rigor (exata > normalizada
 * > por código isolado > fuzzy) até encontrar uma correspondência aceitável.
 */
export function matchFunctionality(
  inputFunc: string,
  catalogList: VarCatalogItem[],
  targetModuleId: string | number | null
): MatchResult {
  const rawClean = inputFunc.trim();

  // Filtra por módulo se especificado, ou usa o catálogo completo
  const index = getCatalogIndex(catalogList, targetModuleId ? Number(targetModuleId) : null);

  // 1. Verificação exata direta
  const exactMatch = index.byName.get(rawClean);
  if (exactMatch) {
    return {
      status: "Exato",
      rawInput: rawClean,
      matchedItem: exactMatch,
      confidence: 100,
      reason: "Correspondência idêntica sem divergências.",
    };
  }

  // 2. Verificação com normalização estrutural (códigos e espaços)
  const inputKey = canonicalKey(rawClean);
  const normalizedMatch = index.byKey.get(inputKey);
  if (normalizedMatch) {
    return {
      status: "Divergente",
      rawInput: rawClean,
      matchedItem: normalizedMatch,
      confidence: 98,
      reason: "Divergência de formatação (código sem zero à esquerda ou quebra de linha corrigida).",
    };
  }

  // 3. Verificação por código isolado (ex: extrai [01.01.01.03])
  const codeMatchRegex = rawClean.match(/\[([\d.]+)\]/);
  if (codeMatchRegex) {
    const rawCodeNum = codeMatchRegex[1];
    const normalizedCodePattern = `[${rawCodeNum
      .split(".")
      .map((p) => (p.length === 1 ? `0${p}` : p))
      .join(".")}]`;
    const codeMatch = [index.byCode.get(normalizedCodePattern), index.byCode.get(`[${rawCodeNum}]`)]
      .filter((found) => found !== undefined)
      .sort((a, b) => a.position - b.position)[0]?.item;
    if (codeMatch) {
      const sameText = accentlessKey(rawClean) === accentlessKey(codeMatch.name);
      return {
        status: "Divergente",
        rawInput: rawClean,
        matchedItem: codeMatch,
        confidence: sameText ? HIGH_CONFIDENCE_THRESHOLD : CODE_ONLY_CONFIDENCE,
        reason: sameText
          ? "Código hierárquico idêntico, com diferença só de acentuação no texto."
          : "Mesmo código hierárquico, mas o texto é diferente. Confira antes de aprovar.",
      };
    }
  }

  // 4. Fuzzy matching nos candidatos do módulo
  let bestCandidate: VarCatalogItem | null = null;
  let highestScore = 0;
  const preparedInput = prepareText(inputKey);

  for (const { item, key } of index.entries) {
    // Abaixo do limiar, ou sem superar o melhor até aqui, a nota exata não muda o resultado.
    const score = similarityAtLeast(preparedInput, key, Math.max(FUZZY_MATCH_THRESHOLD, highestScore));
    if (score !== null && score > highestScore) {
      highestScore = score;
      bestCandidate = item;
    }
  }

  if (bestCandidate) {
    return {
      status: "Divergente",
      rawInput: rawClean,
      matchedItem: bestCandidate,
      confidence: Math.round(highestScore * 100),
      reason: `Similaridade textual alta (${Math.round(highestScore * 100)}%). Sugerido para revisão.`,
    };
  }

  // 5. Não encontrado
  return {
    status: "Não Encontrado",
    rawInput: rawClean,
    matchedItem: null,
    confidence: 0,
    reason: "Nenhuma funcionalidade compatível foi encontrada no módulo selecionado.",
  };
}
