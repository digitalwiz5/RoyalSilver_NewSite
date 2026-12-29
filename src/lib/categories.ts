/** Category definitions shared by the category route and homepage rails (browser-safe). */
export type CategoryDef = {
  title: string;
  /** Hebrew Shopify tag that places a product in this category (one tag per product). */
  tag: string;
  /** Legacy product_type fallback so untagged existing products keep showing. */
  productType?: string;
  /** Broad Shopify tag accepted together with the "נשים" tag (e.g. טבעות + נשים). */
  genericTag?: string;
  /** Extra Shopify tags that also place a product in this category. */
  altTags?: string[];
  group: "women" | "men";
  intro: string;
  meta: string;
};

export const CATEGORIES: Record<string, CategoryDef> = {
  necklaces: {
    title: "שרשראות נשים",
    tag: "שרשראות נשים",
    productType: "שרשראות",
    genericTag: "שרשראות",
    group: "women",
    intro: "יש תכשיטים שמשלימים הופעה, ויש כאלה שהופכים אותה לבלתי נשכחת. שרשראות בעיצובים עדינים ועל־זמניים, שמוסיפות נגיעה של אור, נשיות ואלגנטיות לכל רגע.",
    meta: "שרשראות כסף 925, תליונים עדינים וסטים לשכבות. עיצוב נשי ועדין, משלוח עד הבית ב־29.90 ₪.",
  },
  earrings: {
    title: "עגילי נשים",
    tag: "עגילי נשים",
    productType: "עגילים",
    genericTag: "עגילים",
    group: "women",
    intro: "לפעמים מספיק ניצוץ קטן כדי לשנות את כל ההופעה. עגילים בעיצובים עדינים ומלאי נוכחות, שמאירים את הפנים ומוסיפים נגיעה של אלגנטיות לכל רגע.",
    meta: "עגילי מואסנייט, סוליטר וזרקון בכסף 925 ובציפוי זהב. ברק נקי לענידה יומיומית ולערב.",
  },
  rings: {
    title: "טבעות נשים",
    tag: "טבעות נשים",
    productType: "טבעות",
    genericTag: "טבעות",
    group: "women",
    intro: "יש פרטים קטנים שמספרים סיפור שלם. טבעות בעיצובים על־זמניים, עם שיבוצים מלאי ברק ונגיעות של אלגנטיות, שמעניקות לכל מחווה יופי מיוחד משלה.",
    meta: "טבעות כסף 925, טבעות מואסנייט וטבעות משובצות זרקונים בעיצוב נקי ונצחי. משלוח עד הבית ב־29.90 ₪.",
  },
  bracelets: {
    title: "צמידים נשים",
    tag: "צמידים נשים",
    productType: "צמידים",
    genericTag: "צמידים",
    group: "women",
    intro: "הקסם נמצא בפרטים הקטנים. צמידים בעיצובים עדינים ומלאי נוכחות, שמוסיפים ברק ואלגנטיות לכל תנועה – בפני עצמם או בשילוב עם תכשיטים נוספים.",
    meta: "צמידי טניס, צמידי חמסה וצמידים עדינים בגימור יוקרתי. משלוח עד הבית ב־29.90 ₪.",
  },
  sets: {
    title: "סטים",
    tag: "סטים",
    productType: "סטים",
    group: "women",
    intro: "כשכל פרט מתחבר בהרמוניה, נוצר מראה שלם. סטים של תכשיטים בעיצובים משלימים, שמביאים יחד ברק, איזון ואלגנטיות לכל רגע.",
    meta: "סטי תכשיטים תואמים — שרשרת, עגילים, צמיד וטבעת בגימור יוקרתי. משלוח עד הבית ב־29.90 ₪.",
  },
  "men-necklaces": {
    title: "שרשראות גברים",
    tag: "שרשראות גברים",
    genericTag: "שרשראות",
    group: "men",
    intro: "נוכחות שקטה שמורגשת בכל הופעה. שרשראות לגבר בקווים נקיים ובעיצובים על־זמניים, שמשלבות אופי אישי עם אלגנטיות יומיומית.",
    meta: "שרשראות גברים בעיצוב נקי ועל־זמני. משלוח עד הבית ב־29.90 ₪.",
  },
  "men-bracelets": {
    title: "צמידים גברים",
    tag: "צמידים גברים",
    genericTag: "צמידים",
    altTags: ["צמידי גבר"],
    group: "men",
    intro: "הפרטים הקטנים הם אלה שיוצרים נוכחות. צמידים לגבר בעיצובים מדויקים, שמשלבים אופי, עוצמה ואלגנטיות בלי להתאמץ.",
    meta: "צמידים לגברים בעיצוב נקי ומדויק. משלוח עד הבית ב־29.90 ₪.",
  },
};

/** Men's group tags — excluded from every women's category so the product_type fallback never pulls men's items in. */
const MEN_TAGS = ["שרשראות גברים", "צמידים גברים", "עגילים גברים"];

export function categoryQuery(cat: CategoryDef): string {
  const tagQ = `tag:'${cat.tag}'`;
  const groupTag = cat.group === "men" ? "גברים" : "נשים";
  const generic = cat.genericTag ? ` OR (tag:'${groupTag}' AND tag:'${cat.genericTag}')` : "";
  const alt = (cat.altTags ?? []).map((t) => ` OR tag:'${t}'`).join("");
  const type = cat.productType ? ` OR product_type:'${cat.productType}'` : "";
  const base = `(${tagQ}${type}${generic}${alt})`;
  if (cat.group !== "women") return base;
  // Men's tags guard — but a product explicitly tagged for this women's category stays,
  // so dual-category items (e.g. תום: both necklaces categories) are not excluded.
  const guard = MEN_TAGS.map((t) => `(-tag:'${t}' OR ${tagQ})`).join(" ");
  return `${base} ${guard}`;
}
