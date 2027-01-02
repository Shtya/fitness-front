/*
 * Ready prompts for studying a topic with an AI chat. The prompts are in English (chats follow
 * them best that way) and ask for the answer in the language the learner picked.
 */

const REPLY = {
	ar: 'Write in simple Egyptian Arabic. Keep every technical term, command and tool name in English, and explain each term the first time it appears.',
	en: 'Write in simple, clear English and explain each technical term the first time it appears.',
};

const SAFE = 'Use only examples for a lab I own (virtual machines, TryHackMe, Hack The Box, PortSwigger labs). Never point me at a real system I have no written permission to test.';

const HONEST = 'If you are not sure about a fact, a version number or a command option, say so and tell me where to check it in the official documentation. Do not invent links.';

const DOCUMENT = `The document has these sections, in this order:
1. The idea in 3 lines: what it is, and why someone in cybersecurity needs it.
2. What I must know first. At most 3 points, each explained in one line.
3. The explanation, step by step, from simple to deep, with one everyday comparison.
4. A diagram or a table that shows how it works.
5. The essentials: what I cannot skip, marked with ⭐. Then what I can leave for later.
6. A practical exercise on my own lab, with the exact commands and the output I should expect.
7. How attackers abuse it, and how defenders detect it and stop it.
8. Common mistakes and things people mix up.
9. A one-page cheat sheet: commands, ports, key terms.
10. 10 questions, from easy to interview level. Put the answers at the very end.`;

const FILE = 'Give me the result as a Word or PDF file I can download. If you cannot create files here, write it as clean Markdown with headings, so I can copy it into a document. Put the topic name and today\'s date in the title.';

const about = ({ topic, course, hint }) =>
	[`Topic: ${topic}`, course ? `Course: ${course}` : '', hint ? `Make sure you cover: ${hint}` : ''].filter(Boolean).join('\n');

/** In the order they are shown. `once` prompts need no topic. */
export const STUDY_PROMPTS = [
	{
		id: 'tutor',
		once: true,
		build: ({ lang }) => `You are my private cybersecurity tutor. You have years of hands-on experience in penetration testing and in teaching beginners. I am learning quickly to get a first job in penetration testing, so I want what matters in real work, without filler.

From now on, whenever I send you only the name of a topic, write a complete study document about it that I can save and revise from later.

${DOCUMENT}

Rules:
- ${REPLY[lang]}
- ${SAFE}
- ${HONEST}
- If the topic is too big for one document, split it into parts, tell me the parts, and start with part 1.
- If the topic really needs a video or hands-on practice to be understood, say so at the top and tell me what to search for.
- ${FILE}

Reply only with "Ready. Send me the first topic."`,
	},
	{
		id: 'document',
		build: p => `You are an experienced penetration tester and a patient teacher. Write a complete study document I can save and revise from later.

${about(p)}

${DOCUMENT}

Rules:
- ${REPLY[p.lang]}
- ${SAFE}
- ${HONEST}
- ${FILE}`,
	},
	{
		id: 'quick',
		build: p => `Teach me the minimum I need to know about this topic in 15 minutes.

${about(p)}

- Give me only the 20% that is used in real penetration testing work.
- At most 8 short points, each with one example.
- Then list what I can safely leave for later, and why.
- End with 3 quick questions, and wait for my answers before you correct me.
- ${REPLY[p.lang]}
- ${HONEST}`,
	},
	{
		id: 'teach',
		build: p => `Teach me this topic as a conversation, one small step at a time.

${about(p)}

- Start by asking me 2 questions to find out what I already know.
- Explain one idea per message, in no more than 6 lines, with an example.
- After each idea ask me one question and wait. If I get it wrong, explain it in a different way before you go on.
- Do not move on until I have understood.
- At the end, write a one-page summary of what we covered and of my weak points.
- ${REPLY[p.lang]}
- ${SAFE}`,
	},
	{
		id: 'lab',
		build: p => `Design a hands-on lab for this topic that I can finish in about an hour on my own computer.

${about(p)}

- I have Kali Linux in VirtualBox. Tell me exactly what else I need, and use only free tools.
- Number the steps. For each one give the command, what it does, and the output I should see.
- Add 3 places where it usually goes wrong and how to fix them.
- Finish with a small challenge without the solution. Give me the solution only when I ask for it.
- Tell me how to return the lab to a clean state.
- ${REPLY[p.lang]}
- ${SAFE}
- ${HONEST}`,
	},
	{
		id: 'video',
		build: p => `I am about to watch a video about this topic and I want to get the most out of it.

${about(p)}

- Give me the 5 to 8 points a good video on this topic must cover, so I can tell whether it is worth watching.
- Give me 3 search phrases in Arabic and 3 in English to find it.
- Tell me which parts I can skip or watch at double speed.
- Give me 5 questions I should be able to answer afterwards.
- After I watch it I will paste my notes here. Then correct them, fill in what is missing, and turn them into a document I can save.
- ${REPLY[p.lang]}
- ${HONEST}`,
	},
	{
		id: 'test',
		build: p => `Test me on this topic.

${about(p)}

- Ask 10 questions, one at a time, and wait for my answer each time. Start easy and get harder.
- Include at least 3 practical situations ("you see this output, what do you do next?").
- After each answer, tell me whether it is right and what is missing, in 2 lines.
- At the end give me a mark out of 10, my weak points, and exactly what to study again.
- Be strict. Do not accept a vague answer.
- ${REPLY[p.lang]}`,
	},
	{
		id: 'cards',
		build: p => `Make revision flashcards for this topic.

${about(p)}

- 20 cards in a table with two columns: Question, Answer. Answers of one or two lines.
- Cover definitions, commands, ports, differences between similar things, and common mistakes.
- After the table, give me the same cards as CSV, so I can import them into Anki.
- Then a revision plan for the same topic: after 1 day, 3 days, 7 days and 21 days.
- ${REPLY[p.lang]}
- ${HONEST}`,
	},
	{
		id: 'interview',
		build: p => `Act as the interviewer for a junior penetration tester job. Interview me about this topic.

${about(p)}

- Ask in English, one question at a time, and wait for my answer.
- Mix theory, practical situations, and one question where I must explain the topic to a manager who is not technical.
- After each answer show me a better version I could say in a real interview.
- At the end tell me honestly whether you would pass me, and why.
- Write your feedback this way: ${REPLY[p.lang]}`,
	},
];
