// core/bot.js — the bot's replies, pure and stateless (runs in Node and on the Vercel webhook).
// The profile is carried by the fruit on the keyboard buttons (🐉 محمد / 🍑 خلود), so no storage is needed.
import { zonedNow, addDays, dayKeyOf, dayPlan, activeEntries, DAY_NAMES, KIND_NAMES, time12Str } from './schedule.js';
import { examTimeline, examsOn, examNick, daysBetween, partnerOf, KIND_LABEL } from './exams.js';

export const APP_URL = 'https://ghoul-04.github.io/jadwali/';
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const dm = (ds) => `${Number(ds.slice(8))}/${Number(ds.slice(5, 7))}`;

function profileFrom(data, text) {
  for (const [id, p] of Object.entries(data.profiles)) if (p.emoji && text.includes(p.emoji)) return id;
  return null;
}

function menu(data, id) {
  const f = data.profiles[id].emoji;
  return {
    keyboard: [
      [{ text: `${f} اليوم` }, { text: `${f} باجر` }],
      [{ text: `${f} الامتحان الجاي` }, { text: `${f} كل الامتحانات` }],
      [{ text: '📅 افتح جدولي', web_app: { url: APP_URL } }, { text: '🔁 تغيير الحساب' }],
    ],
    resize_keyboard: true, is_persistent: true,
  };
}

function chooser(data) {
  const row = Object.values(data.profiles).map((p) => ({ text: `${p.emoji} أنا ${p.name}` }));
  return { keyboard: [row, [{ text: '📅 افتح جدولي', web_app: { url: APP_URL } }]], resize_keyboard: true, is_persistent: true };
}

const daysLeft = (n) => (n === 0 ? 'اليوم' : n === 1 ? 'باجر' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`);

function examLine(data, e) {
  return `📝 <b>امتحان ${esc(data.subjects[e.subject].name)}</b> (${KIND_LABEL[e.kind] || ''}) · ${e.start != null ? time12Str(e.start) : 'الوقت ما متبلغ بعد'}`;
}

/** Text for one day: exams first, then the classes. Weekend → points to the next working day. */
export function dayText(data, id, dateStr, label) {
  const p = data.profiles[id];
  const plan = dayPlan(data, id, {}, dateStr);
  const lines = [`${p.emoji} <b>${label} · ${DAY_NAMES[plan.dayKey]} ${dm(dateStr)}</b>`, ''];
  for (const e of examsOn(data, id, dateStr)) lines.push(examLine(data, e), p.gender === 'f' ? '   بالتوفيق، أنتِ قدها 💪' : '   بالتوفيق، أنت قدها 💪', '');
  if (!plan.workday || plan.holiday) {
    let d = addDays(dateStr, 1);
    while (!data.workdays.includes(dayKeyOf(d))) d = addDays(d, 1);
    lines.push(`😌 عطلة. الدوام يرجع ${DAY_NAMES[dayKeyOf(d)]} ${dm(d)}`);
    return lines.join('\n');
  }
  const act = activeEntries(plan);
  if (!act.length) lines.push('ماكو محاضرات 😌');
  for (const e of act) {
    const live = e.sessions.filter((x) => x.attending);
    const t = `${time12Str(e.start)}`;
    if (live.length > 1) lines.push(`⚠️ <b>${t}</b> تصادم: ${live.map((x) => esc(data.subjects[x.subject].nick)).join(' ✕ ')}`);
    else lines.push(`• <b>${t}</b> ${esc(data.subjects[live[0].subject].name)} · ${KIND_NAMES[live[0].kind]} · ${esc(live[0].location)}`);
  }
  return lines.join('\n');
}

/** The nearest exam with the days left, the one after it, and the partner's nearest exam. */
export function nextExamText(data, id, now) {
  const tl = examTimeline(data, id, now);
  const p = data.profiles[id];
  if (!tl.next) return `${p.emoji} ماكو امتحانات جاية 🎉`;
  const e = tl.next;
  const hours = e.startsAt ? Math.max(0, Math.round((e.startsAt - now.getTime()) / 3600e3)) : null;
  const lines = [
    `${p.emoji} <b>الامتحان الجاي (${KIND_LABEL[e.kind] || ''})</b>`,
    '',
    `📝 <b>${esc(data.subjects[e.subject].name)}</b>`,
    `📅 ${DAY_NAMES[e.dayKey]} ${dm(e.date)} · ${e.start != null ? time12Str(e.start) : 'الوقت ما متبلغ بعد'}`,
    `⏳ باقي <b>${e.dayDiff <= 1 && hours != null ? `${hours} ساعة` : daysLeft(e.dayDiff)}</b>`,
  ];
  const after = tl.list.filter((x) => !x.done && x.id !== e.id)[0];
  if (after) lines.push(`➡️ بعده: ${esc(examNick(data, after.subject))} ${DAY_NAMES[after.dayKey]} ${dm(after.date)} (${daysLeft(after.dayDiff)})`);
  const pid = partnerOf(data, id), pp = data.profiles[pid];
  const pn = examTimeline(data, pid, now).next;
  if (pn) lines.push('', pn.id === e.id
    ? `${pp.emoji} ${pp.name} ${p.gender === 'f' ? 'وياچ' : 'وياك'} بنفس الامتحان`
    : `${pp.emoji} ${pp.name} ${pp.gender === 'f' ? 'عدها' : 'عنده'} ${esc(examNick(data, pn.subject))} ${DAY_NAMES[pn.dayKey]} ${dm(pn.date)} (${daysLeft(pn.dayDiff)})`);
  return lines.join('\n');
}

export function allExamsText(data, id, now) {
  const p = data.profiles[id];
  const up = examTimeline(data, id, now).list.filter((x) => !x.done);
  if (!up.length) return `${p.emoji} خلصت كل الامتحانات 🎉`;
  const lines = [`${p.emoji} <b>امتحاناتك الجاية</b>`, ''];
  let kind = null;
  for (const e of up) {
    if (e.kind !== kind) { kind = e.kind; lines.push(`<b>— ${KIND_LABEL[kind] || kind} —</b>`); }
    lines.push(`• ${DAY_NAMES[e.dayKey]} ${dm(e.date)} · ${esc(data.subjects[e.subject].name)} · <i>${daysLeft(e.dayDiff)}</i>`);
  }
  return lines.join('\n');
}

/** Webhook reply for one Telegram update → a Bot API call ({ method, ... }) or null. */
export function botReply(data, update, now = new Date()) {
  const m = update?.message;
  if (!m || m.chat?.type !== 'private') return null;
  const text = String(m.text || '').trim();
  const send = (t, kb) => ({ method: 'sendMessage', chat_id: m.chat.id, text: t, parse_mode: 'HTML', reply_markup: kb });
  const id = profileFrom(data, text);
  if (!id || text.startsWith('/start') || text.includes('تغيير')) {
    return send('هلا 👋 هذا «شنو باجر».\nمنو أنت؟ اختار فاكهتك حتى تطلعلك أزرار جدولك 👇', chooser(data));
  }
  const p = data.profiles[id];
  const z = zonedNow(now, data.timezone);
  if (text.includes('أنا')) return send(`${p.emoji} هلا ${esc(p.name)}! دوس أي زر تحت 👇`, menu(data, id));
  if (text.includes('اليوم')) return send(dayText(data, id, z.dateStr, 'اليوم'), menu(data, id));
  if (text.includes('باجر')) return send(dayText(data, id, addDays(z.dateStr, 1), 'باجر'), menu(data, id));
  if (text.includes('الجاي')) return send(nextExamText(data, id, now), menu(data, id));
  if (text.includes('الامتحانات')) return send(allExamsText(data, id, now), menu(data, id));
  return send(`${p.emoji} دوس واحد من الأزرار تحت 👇`, menu(data, id));
}

void daysBetween;
