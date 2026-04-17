// Объявления для side-effect импортов CSS/стилей.
// Next.js обычно подхватывает это через next-env.d.ts, но если .next/dev
// ещё не сгенерирован, TS-сервер IDE ругается на import "./globals.css".
declare module "*.css";
declare module "*.scss";
declare module "*.sass";
