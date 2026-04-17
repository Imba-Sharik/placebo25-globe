// Ленивый загрузчик Yandex Maps SDK v3 с кэшем по языкам + кэш customization.json.
//
// Основной трюк: в <head> layout.tsx стоит <script async src={YMAPS_SDK_URL}> —
// SDK начинает качаться до того как React смонтировался. Когда MapCircle
// просит loadYmaps3(), loader находит этот <script> и ждёт window.ymaps3.
// Для других языков грузит скрипт заново (подменяя предыдущий).

// ============================================================================
// Константы (экспортируются, используются также в app/layout.tsx)
// ============================================================================

export const DEFAULT_LANG = "ru_RU";

export const YMAPS_API_KEY = process.env.NEXT_PUBLIC_YANDEX_MAPS_API_KEY ?? "";

export function buildYmaps3Src(lang: string): string {
  return `https://api-maps.yandex.ru/v3/?apikey=${YMAPS_API_KEY}&lang=${lang}`;
}

/** Готовый URL для preload-тега в <head>. */
export const YMAPS_SDK_URL = buildYmaps3Src(DEFAULT_LANG);

// ============================================================================
// Типы
// ============================================================================

type Ymaps3 = {
  ready: Promise<void>;
  YMap: new (el: HTMLElement, opts: unknown) => {
    addChild: (layer: unknown) => void;
    destroy: () => void;
  };
  YMapDefaultSchemeLayer: new (opts: unknown) => unknown;
  YMapDefaultFeaturesLayer: new (opts: unknown) => unknown;
};

type CustomizationItem = {
  tags: string | { all?: string[]; any?: string[] };
  [key: string]: unknown;
};

type NormalizedCustomization = Omit<CustomizationItem, "tags"> & {
  tags: { all?: string[]; any?: string[] };
};

export type { Ymaps3, NormalizedCustomization };

// ============================================================================
// Загрузчик
// ============================================================================

const scriptCache = new Map<string, Promise<Ymaps3>>();
let customizationCache: Promise<NormalizedCustomization[]> | null = null;

function waitForYmaps3Global(): Promise<Ymaps3> {
  const w = window as unknown as { ymaps3?: Ymaps3 };
  if (w.ymaps3) return Promise.resolve(w.ymaps3);

  // Скрипт уже в DOM (из layout.tsx), просто ждём, пока отработает.
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = () => {
      if (w.ymaps3) {
        resolve(w.ymaps3);
        return;
      }
      if (Date.now() - start > 10000) {
        reject(new Error("ymaps3 не появился за 10 секунд"));
        return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

function loadScriptForLang(lang: string): Promise<Ymaps3> {
  const cached = scriptCache.get(lang);
  if (cached) return cached;

  const promise = new Promise<Ymaps3>((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("ymaps3 can only be loaded in the browser"));
      return;
    }
    if (!YMAPS_API_KEY) {
      reject(
        new Error(
          "NEXT_PUBLIC_YANDEX_MAPS_API_KEY не настроен. Добавьте ключ в .env.local."
        )
      );
      return;
    }

    const w = window as unknown as { ymaps3?: Ymaps3 };

    // Если запрошенный язык совпадает с предзагруженным из layout — ждём глобал.
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="api-maps.yandex.ru"]'
    );
    if (lang === DEFAULT_LANG && existingScript) {
      waitForYmaps3Global()
        .then((ymaps3) => ymaps3.ready.then(() => resolve(ymaps3)))
        .catch(reject);
      return;
    }

    // Иначе нужен другой язык: чистим старый скрипт и грузим новый.
    for (const [prevLang] of scriptCache) {
      if (prevLang !== lang) scriptCache.delete(prevLang);
    }
    document
      .querySelectorAll('script[src*="api-maps.yandex.ru"]')
      .forEach((s) => s.remove());
    w.ymaps3 = undefined;

    const script = document.createElement("script");
    script.src = buildYmaps3Src(lang);
    script.async = true;
    script.onload = () => {
      const ymaps3 = w.ymaps3;
      if (!ymaps3) {
        reject(new Error("ymaps3 глобал не найден после загрузки скрипта"));
        return;
      }
      ymaps3.ready.then(() => resolve(ymaps3)).catch(reject);
    };
    script.onerror = () => reject(new Error("Не удалось загрузить скрипт ymaps3"));
    document.head.appendChild(script);
  });

  scriptCache.set(lang, promise);
  promise.catch(() => scriptCache.delete(lang));
  return promise;
}

function loadCustomization(): Promise<NormalizedCustomization[]> {
  if (customizationCache) return customizationCache;

  customizationCache = fetch("/customization.json")
    .then((r) => r.json() as Promise<CustomizationItem[]>)
    .then((raw) =>
      raw.map((item) => ({
        ...item,
        tags:
          typeof item.tags === "string"
            ? { all: item.tags.split(",").map((t) => t.trim()) }
            : item.tags,
      }))
    )
    .catch(() => []);

  return customizationCache;
}

export async function loadYmaps3(
  lang: string = DEFAULT_LANG
): Promise<{ ymaps3: Ymaps3; customization: NormalizedCustomization[] }> {
  const [ymaps3, customization] = await Promise.all([
    loadScriptForLang(lang),
    loadCustomization(),
  ]);
  return { ymaps3, customization };
}
