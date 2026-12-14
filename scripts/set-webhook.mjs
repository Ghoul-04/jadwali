// Point @ShnoBajer_bot at the Vercel webhook (token + secret from .env; neither is printed).
// Usage: node scripts/set-webhook.mjs [url]
import { tg, loadEnv } from './env.mjs';

const url = process.argv[2] || 'https://shno-bajer-bot.vercel.app/api/telegram';
const secret = process.env.WEBHOOK_SECRET || loadEnv().WEBHOOK_SECRET;
if (!secret) throw new Error('WEBHOOK_SECRET missing in .env');

await tg('setWebhook', { url, secret_token: secret, allowed_updates: ['message'], max_connections: 10 });
await tg('setMyDescription', {
  description: 'هلا 👋 هذا «شنو باجر» — جدول المرحلة الرابعة، هندسة كيمياوية، جامعة البصرة.\n\n' +
    '⚡ أزرار تجاوب فوراً: اليوم، باجر، الامتحان الجاي وشكد باقي إله، وكل الامتحانات (المد والفاينل)\n' +
    '📅 والتطبيق الكامل من زر «جدولي»\n\nدوس Start واختار فاكهتك 🐉🍑',
});
await tg('setMyShortDescription', { short_description: 'جدولك وامتحاناتك وشكد باقي إلها، بضغطة زر 🐉🍑' });
const info = await tg('getWebhookInfo');
console.log(`webhook: ${info.url === url ? '✔' : '✖'} ${info.url}`);
console.log(`pending: ${info.pending_update_count}, last error: ${info.last_error_message || 'none'}`);
