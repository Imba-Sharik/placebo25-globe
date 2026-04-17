# Placebo25

Интерактивный 3D-глобус с 12 городами. Клик по маркеру раскрывает круглую карту Yandex Maps выбранного города. Карты предзагружаются в фоне (staggered + on-hover), так что переключение между уже прогретыми городами — мгновенное.

Стек: Next.js 16 (App Router) + React 18 + TypeScript, [cobe](https://github.com/shuding/cobe) для глобуса, Yandex Maps JS API v3 для карт.

## Быстрый старт

```bash
# 1. Установить зависимости
npm install

# 2. Настроить ключ Yandex Maps
cp .env.local.example .env.local
# → открыть .env.local и вписать NEXT_PUBLIC_YANDEX_MAPS_API_KEY

# 3. Запустить dev-сервер
npm run dev
```

Открыть [http://localhost:3000](http://localhost:3000).

### Ключ Yandex Maps

1. Получить JavaScript API v3 ключ: https://developer.tech.yandex.ru/services/
2. **Обязательно** ограничить ключ по домену в кабинете (ключ попадает в клиентский HTML).
3. Вставить в `.env.local` как `NEXT_PUBLIC_YANDEX_MAPS_API_KEY=...`

Без ключа круг с картой покажет сообщение об ошибке.

## Команды

| Команда         | Что делает             |
| --------------- | ---------------------- |
| `npm run dev`   | Dev-сервер с HMR       |
| `npm run build` | Продакшн-сборка        |
| `npm start`     | Запуск продакшн-сборки |
| `npm run lint`  | ESLint                 |

## Структура

```
app/
  layout.tsx              — <html>+<head> c preload Yandex SDK
  page.tsx                — точка входа: <CityGlobe />
  globals.css

src/features/city-globe/  ← ВСЯ фича здесь
  CityGlobe.tsx           — публичный оркестратор (глобус + стек карт)
  Globe.tsx               — 3D глобус, жесты, hit-test
  MapCircle.tsx           — круг с картой Yandex (UI + lifecycle)
  ymaps-loader.ts         — ленивый загрузчик SDK + YMAPS_SDK_URL
  projection.ts           — чистая latLngToScreen (тестируемо)
  locations.ts            — данные 12 городов
  index.ts                — публичный API фичи

public/customization.json — тема Yandex Maps (цвета, стили подложки)
```

**Публичный API фичи** ([src/features/city-globe/index.ts](src/features/city-globe/index.ts)):

```tsx
import { CityGlobe, YMAPS_SDK_URL } from "@/features/city-globe";
```

Всё остальное в папке — внутреннее.

## Где что менять

| Что нужно поменять            | Куда идти                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| Список городов / координаты   | [locations.ts](src/features/city-globe/locations.ts)                                      |
| Цвета/размеры глобуса         | [Globe.tsx](src/features/city-globe/Globe.tsx) — пропы `createGlobe`                      |
| Стили карты (тема)            | [public/customization.json](public/customization.json)                                    |
| Скорость preload карт         | `STAGGER_MS` в [CityGlobe.tsx](src/features/city-globe/CityGlobe.tsx)                     |
| Hit-radius маркеров           | `HIT_RADIUS_MOUSE` / `HIT_RADIUS_TOUCH` в [Globe.tsx](src/features/city-globe/Globe.tsx)  |

## Как работает preload

1. SDK Yandex Maps подгружается **до гидратации React** — `<script async>` в [app/layout.tsx](app/layout.tsx).
2. При открытии страницы монтируется карта первого города. Остальные 11 подключаются по очереди каждые `STAGGER_MS` (≈ 700 мс), чтобы не забивать сеть.
3. Наведение на маркер глобуса **немедленно** включает preload этого города (`onMarkerHover` → `addMounted`).
4. Клик по маркеру — карта уже готова (или почти готова) → переключение без чёрного кадра.

## Что стоит знать перед большими изменениями

- **Лимит WebGL-контекстов ≈ 16 на вкладку.** Сейчас используется 12 (карты) + 1 (глобус). Расширять список городов без виртуализации — риск.
- **Каждая карта держит тайлы в памяти.** На мобильных устройствах 12 карт могут вызвать OOM. Протестировать на реальных телефонах перед релизом.
- **`projection.ts` — чистая функция.** Множитель `0.8` в ней подобран эмпирически под cobe. При апгрейде cobe проверить первым делом.
- **Smart cache в loader'e** по языкам: если сменить `DEFAULT_LANG` в [ymaps-loader.ts](src/features/city-globe/ymaps-loader.ts), оно автоматически отразится и в preload-теге из layout (общая константа `YMAPS_SDK_URL`).
