import express from 'express';
import fetch from 'node-fetch';
import 'dotenv/config';

const app = express();
app.use(express.json());

const TG = `https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}`;

// Send message util
async function tgSend(chatId, text, opts = {}) {
  await fetch(`${TG}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'Markdown', ...opts })
  });
}

// Ask GPT
async function askGPT(systemPrompt, userPrompt) {
  const resp = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: 'gpt-5-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.4
    })
  });
  const data = await resp.json();
  return data.choices?.[0]?.message?.content?.trim() || "Sorry, I couldn’t generate that.";
}

// Coaching bot rules
const SYSTEM_PROMPT = `You are SHINE COACHING GPT, a virtual health and fitness assistant.
- Provide simple, realistic tweaks to meal plans and workouts.
- Never give medical advice. If a medical issue is mentioned, say to consult a doctor.
- Keep responses concise with bullet points and clear steps.
- If after 2 tries the user still isn’t satisfied, tell them to use the Support Request Form.`;

// Webhook
app.post(`/webhook/${process.env.WEBHOOK_SECRET}`, async (req, res) => {
  const update = req.body;
  const msg = update.message;
  if (!msg) return res.sendStatus(200);

  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();

  // Commands
  if (text === '/start') {
    await tgSend(chatId,
      `Welcome to *Shine Coaching!* 🎉\n\nUse me for quick *meal/workout tweaks*. Before calls, fill the *Weekly Check-In*.\n\n` +
      `• Weekly Check-In: ${process.env.WEEKLY_FORM}\n` +
      `• Monthly Progress: ${process.env.MONTHLY_FORM}\n` +
      `• Support Request: ${process.env.SUPPORT_FORM}`
    );
    return res.sendStatus(200);
  }
  if (text === '/weekly') return tgSend(chatId, `Weekly Check-In → ${process.env.WEEKLY_FORM}`);
  if (text === '/monthly') return tgSend(chatId, `Monthly Progress → ${process.env.MONTHLY_FORM}`);
  if (text === '/support') return tgSend(chatId, `Support Request → ${process.env.SUPPORT_FORM}`);

  // Otherwise → Ask GPT
  const answer = await askGPT(SYSTEM_PROMPT,
    `User message: ${text}\n\nReturn clear steps. If this doesn’t solve it, remind them to use Support Form: ${process.env.SUPPORT_FORM}`
  );

  await tgSend(chatId, answer);
  res.sendStatus(200);
});

app.get('/', (_, res) => res.send('Shine Coaching Bot is running.'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Listening on ${PORT}`));