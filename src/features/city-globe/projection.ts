// Проекция широты/долготы точки на экранные координаты внутри canvas глобуса cobe.
// Чистая функция без сайд-эффектов — пригодна для юнит-тестов.
//
// Параметры phi/theta — углы вращения сферы (как их использует cobe),
// scale — множитель cobe (пропорционально радиусу видимого глобуса).
// Возвращает null, если точка находится на противоположной стороне сферы.

export type ScreenPoint = { x: number; y: number };

export function latLngToScreen(
  lat: number,
  lng: number,
  phi: number,
  theta: number,
  scale: number,
  displaySize: number
): ScreenPoint | null {
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;

  const mx = Math.cos(latRad) * Math.cos(lngRad);
  const my = Math.sin(latRad);
  const mz = -Math.cos(latRad) * Math.sin(lngRad);

  const cp = Math.cos(phi);
  const sp = Math.sin(phi);
  const ct = Math.cos(theta);
  const st = Math.sin(theta);

  const lx = mx * cp + mz * sp;
  const ly = mx * sp * st + my * ct - mz * cp * st;
  const lz = -mx * sp * ct + my * st + mz * cp * ct;

  if (lz < 0) return null;

  // Множитель 0.8 эмпирически подобран под внутреннюю проекцию cobe —
  // при апгрейде библиотеки проверить в первую очередь этот коэффициент.
  const ax = lx * 0.8;
  const ay = ly * 0.8;

  const px = ((ax * scale + 1) * displaySize) / 2;
  const py = ((1 - ay * scale) * displaySize) / 2;

  return { x: px, y: py };
}
