// Tell everyone the bot already knows about (encrypted list on the `state` branch) that it was updated.
// Sends the fruit chooser so the new buttons appear right away. Never prints chat ids or the token.
import { execSync } from 'node:child_process';
import { createHash, createDecipheriv } from 'node:crypto';
import { tg, botToken } from './env.mjs';

const TEXT = [
  '⚡ <b>«شنو باجر» صار يجاوب فوراً!</b>',
  '',
  '📝 <b>جدول الفاينل</b> انضاف (من 27 كانون الأول، كلها 9:00 الصبح)',
  '⏳ زر <b>«الامتحان الجاي»</b>: المادة الأقرب وشكد باقي إلها',
  '📅 أزرار <b>اليوم</b> و<b>باجر</b> و<b>كل الامتحانات</b>',
  '🪶 والتطبيق صار أخف وأسرع',
  '',
  'اختار فاكهتك تحت حتى تطلعلك الأزرار 👇',
].join('\n');

const enc = execSync('git show origin/state:bot.enc', { encoding: 'utf8' }).trim();
const buf = Buffer.from(enc, 'base64');
const key = createHash('sha256').update(`jadwali-state|${botToken()}`).digest();
const d = createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
d.setAuthTag(buf.subarray(12, 28));
const priv = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8'));
const chats = [...new Set([...Object.keys(priv.chats || {}), ...Object.keys(priv.users || {})])];

const keyboard = {
  keyboard: [[{ text: '🐉 أنا محمد' }, { text: '🍑 أنا خلود' }], [{ text: '📅 افتح جدولي', web_app: { url: 'https://ghoul-04.github.io/jadwali/' } }]],
  resize_keyboard: true, is_persistent: true,
};
console.log(`known chats: ${chats.length}`);
for (const [i, id] of chats.entries()) {
  try { await tg('sendMessage', { chat_id: id, text: TEXT, parse_mode: 'HTML', reply_markup: keyboard }); console.log(`#${i + 1}: sent`); }
  catch (e) { console.log(`#${i + 1}: failed — ${e.message}`); }
}
