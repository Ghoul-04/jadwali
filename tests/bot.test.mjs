// Webhook bot replies + final exams (mocked clock, Baghdad time).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { botReply } from '../core/bot.js';
import { examsFor } from '../core/exams.js';

const data = JSON.parse(readFileSync(new URL('../data/schedule.json', import.meta.url), 'utf8'));
const at = (iso) => new Date(`${iso}:00+03:00`);
const say = (text, now = at('2026-12-14T10:00')) => botReply(data, { message: { chat: { id: 7, type: 'private' }, text } }, now);

test('finals: محمد has heat1 (9 Jan), not control; خلود has control (10 Jan); all at 9:00', () => {
  const mo = examsFor(data, 'carrier', 'final').map((e) => `${e.date} ${e.subject}`);
  assert.deepEqual(mo, ['2026-12-27 refining', '2026-12-30 units', '2027-01-05 reactors', '2027-01-09 heat1', '2027-01-13 equipment']);
  const kh = examsFor(data, 'standard', 'final').map((e) => e.subject);
  assert.deepEqual(kh, ['refining', 'units', 'reactors', 'control', 'equipment']);
  assert.ok(examsFor(data, 'standard', 'final').every((e) => e.time === '09:00'));
});

test('bot: /start asks who you are; picking a fruit gives the menu', () => {
  const a = say('/start');
  assert.equal(a.method, 'sendMessage');
  assert.match(a.text, /منو أنت/);
  assert.deepEqual(a.reply_markup.keyboard[0].map((b) => b.text), ['🐉 أنا محمد', '🍑 أنا خلود']);
  const b = say('🐉 أنا محمد');
  assert.equal(b.reply_markup.keyboard[0][0].text, '🐉 اليوم');
  assert.equal(b.reply_markup.keyboard[2][0].web_app.url, 'https://ghoul-04.github.io/jadwali/');
});

test('bot: nearest exam + days left (Mon 14 Dec → refining final Sun 27/12, 13 days)', () => {
  const r = say('🐉 الامتحان الجاي');
  assert.match(r.text, /تكرير النفط 1/);
  assert.match(r.text, /الأحد 27\/12 · 9:00 ص/);
  assert.match(r.text, /باقي <b>13 يوم<\/b>/);
  assert.match(r.text, /🍑 خلود وياك بنفس الامتحان/);
  const k = say('🍑 الامتحان الجاي', at('2027-01-09T12:00'));
  assert.match(k.text, /ديناميكية العمليات/);
  assert.match(k.text, /باقي <b>21 ساعة<\/b>/);
});

test('bot: today / tomorrow / all exams', () => {
  assert.match(say('🐉 اليوم').text, /تصميم معدات/); // Monday S2
  assert.match(say('🍑 باجر', at('2026-12-26T20:00')).text, /امتحان تكرير النفط 1.*الفاينل/);
  assert.match(say('🐉 باجر', at('2026-12-31T20:00')).text, /عطلة/); // Friday
  const all = say('🐉 كل الامتحانات').text;
  assert.match(all, /— الفاينل —/);
  assert.match(all, /انتقال الحرارة 1/);
  assert.doesNotMatch(all, /ديناميكية/);
});
