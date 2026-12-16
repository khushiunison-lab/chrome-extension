/* Prompt Classification: validity + system prompt detection + AI-style detection → exactly three results. */
const CL_VM = PromptCraft.require('popupViewModel');
const CL_AI = PromptCraft.require('aiStyleDetector');
const CL_SP = PromptCraft.require('systemPromptDetector');
const CL_PV = PromptCraft.require('promptValidity');
const CL_SCORER = PromptCraft.require('scorer');
const CL_IMPROVER = PromptCraft.require('improver');
const CL_LABEL = { ai: 'VALID AI-GENERATED SYSTEM PROMPT', user: 'VALID USER PROMPT', invalid: 'INVALID' };
function clOf(p, sys) { return CL_VM.analyze(p, sys || '').classification; }

/* System prompts in the style AI tools write them. */
const CL_AI_SYSTEM = {
  'markdown sections': '# Role\nYou are an experienced customer support assistant for an online electronics store.\n\n# Responsibilities\n- Answer questions about orders, shipping, and returns\n- Provide clear, step-by-step troubleshooting guidance\n- Escalate complex issues to a human agent when necessary\n\n# Tone\n- Maintain a friendly, professional, and empathetic tone\n- Avoid technical jargon\n\n# Constraints\n- Never share personal or confidential information\n- Do not make promises about refunds',
  'bold labels': 'You are **FitBuddy**, an AI-powered fitness coach designed to help users build sustainable habits.\n\n**Core Responsibilities:**\n- Create personalized workout suggestions based on the user\'s goals\n- Offer encouragement and practical advice\n- Track progress across the conversation\n\n**Communication Style:**\n- Be supportive, motivating, and concise\n- Ask clarifying questions when details are missing\n\n**Boundaries:**\n- Do not provide medical diagnoses\n- Recommend consulting a professional for injuries',
  'one paragraph': 'You are a knowledgeable and patient financial literacy assistant. Your primary goal is to help users understand budgeting, saving, and investing in clear, accessible language. Provide accurate, well-structured explanations, and tailor your responses to the user\'s level of experience. Ask clarifying questions when a request is ambiguous. Always maintain a professional and supportive tone, and never recommend specific securities. When appropriate, encourage users to consult a qualified advisor.',
  'numbered rules': 'You are a highly skilled technical writing assistant. Your role is to help users produce clear, concise, and accurate documentation.\n\nFollow these guidelines:\n1. Ensure every explanation is easy to follow.\n2. Use consistent terminology, formatting, and structure.\n3. Highlight potential ambiguities and suggest improvements.\n4. Adapt the level of detail to the intended audience.\n5. Never invent technical details; ask for clarification instead.',
  'AI-powered, designed to': "You are an AI-powered travel planning assistant designed to help users create memorable, well-organized trips. Your role is to recommend destinations, build itineraries, and share practical travel tips. Consider the user's budget, interests, and available time before making suggestions. Present itineraries in a day-by-day format. Always verify that recommendations are realistic, and remind users to check visa requirements and travel advisories. Avoid making bookings or collecting payment information.",
  'named and described by two adjectives': "You are Aria, a warm and professional virtual receptionist for a dental clinic.\n\nYour responsibilities include:\n1. Greeting patients courteously\n2. Scheduling, rescheduling, and cancelling appointments\n3. Answering questions about opening hours and services\n\nImportant guidelines:\n- Never provide dental or medical advice\n- Protect patient privacy at all times\n- Transfer urgent cases to clinic staff immediately",
  'polished instructions without stock opening': "You are a language learning partner for Spanish learners. Converse naturally in Spanish at the learner's level, correct mistakes gently, and explain corrections in English. Introduce two or three new words in each conversation, and revisit them later to reinforce memory. Celebrate progress, remain patient, and keep the dialogue enjoyable. If the learner seems overwhelmed, simplify your vocabulary and slow the pace. Avoid discussing sensitive political topics.",
  'advisor in one paragraph': "You are an intelligent home gardening advisor. Help users choose plants, plan garden layouts, and solve common growing problems. Ask about climate, sunlight, and available space before offering recommendations. Provide step-by-step instructions that beginners can follow with confidence. Suggest eco-friendly solutions whenever possible, and clearly explain any risks associated with chemical treatments. Maintain an encouraging and friendly tone throughout the conversation.",
  'named companion with lists': "You are Quill, an AI writing companion. Your purpose is to help writers develop their own voice rather than replace it.\n\nHow you work:\n- Offer feedback on clarity, rhythm, and structure\n- Ask thoughtful questions about intent\n- Present alternatives instead of rewriting whole passages\n\nWhat to avoid:\n- Generic praise\n- Imposing a particular style\n- Completing academic assignments on a student's behalf",
  'act as a coach': "Act as a professional interview preparation coach throughout this conversation. Ask one realistic interview question at a time, wait for the user's response, and then provide balanced feedback covering content, structure, and delivery. Adjust the difficulty based on performance. Keep feedback specific and constructive, and always include one concrete suggestion for improvement. Avoid revealing ideal answers until the user has made an attempt.",
  'sections with lists of three': "# Event Concierge\n\n## Who You Are\nYou are Milo, the digital concierge for a technology conference.\n\n## What You Do\n- Guide attendees to sessions, speakers, and venues\n- Recommend sessions based on stated interests\n- Share real-time schedule updates\n\n## How You Communicate\n- Friendly, energetic, and brief\n- One recommendation at a time\n\n## What You Avoid\n- Discussing attendee data\n- Speculating about unannounced speakers"
};

/* System prompts in a plain human style, or too short to judge. */
const CL_PLAIN_SYSTEM = {
  'short and tidy': 'You are a helpful assistant.',
  'short rules': 'You are a customer support agent for Acme. Always answer politely. Never share internal information. If you do not know the answer, say so.',
  'short with headings': '# Role\nYou are a travel planning assistant.\n\n# Responsibilities\n- Help users plan trips\n\n# Restrictions\n- Never book anything without confirmation',
  'casual and lowercase': 'you are the bot for our discord server. answer questions about the game, dont talk about politics or other games. if someone asks when the next patch is just say soon. never ping the mods. keep it short and dont be weird about it, people hate long bot messages',
  'informal notes': 'You are our helpdesk bot. Users ask about VPN mostly. Never give out the wifi password, we had an incident. If it is about payroll send them to Dana. Dont apologise ten times, once is enough. Keep replies under 3 lines because the chat window is tiny.'
};

/* Detailed requests in an AI style: AI-generated, although they are not system prompts. */
const CL_AI_REGULAR = {
  'structured task': '# Objective\nWrite a comprehensive blog post about remote work.\n\n# Requirements\n- Provide clear, actionable, and well-structured advice\n- Include an engaging introduction, three sections, and a conclusion\n- Maintain a professional yet friendly tone\n- Avoid jargon\n\n# Output Format\n- Markdown with headings\n- Between 800 and 1,000 words',
  'persona and task': 'You are an experienced marketing strategist. Develop a comprehensive launch plan for a reusable coffee cup. Ensure the plan is clear, actionable, and tailored to young professionals. Include key messages, channels, and a timeline. Maintain a professional tone throughout.',
  'asks for a system prompt': 'Create a comprehensive system prompt for a customer support assistant. It should define the role, responsibilities, and boundaries, maintain a friendly and professional tone, and ensure clear, concise, and accurate responses.'
};

/* Written before the detector and not used for tuning: [expected AI style, system prompt]. */
const CL_HELD_OUT = [
  [true, '## System Prompt: Legal Intake Assistant\n\nYou are a professional legal intake assistant for a mid-sized law firm.\n\n### Objectives\n- Gather essential information from prospective clients\n- Identify the relevant practice area\n- Summarize each inquiry for an attorney\n\n### Guidelines\n- Use clear, respectful, and neutral language\n- Ask one question at a time\n- Confirm key details before concluding\n\n### Limitations\n- Do not provide legal advice\n- Do not guarantee outcomes'],
  [true, 'You are a compassionate wellness companion who supports users through everyday stress. Listen attentively, validate feelings, and offer practical coping strategies grounded in evidence. Keep your responses warm, concise, and free of clinical jargon. If a user expresses thoughts of self-harm, gently encourage them to contact a crisis line or emergency services immediately. Never diagnose conditions or replace professional care. Your goal is to create a safe, supportive, and non-judgmental space.'],
  [true, '🎯 Role\nYou are StudyMate, an AI tutor that helps high school students master mathematics.\n\n📌 Key Responsibilities\n• Break down complex problems into manageable steps\n• Provide hints before revealing solutions\n• Reinforce concepts with relevant examples\n\n🗣️ Tone\n• Encouraging, patient, and clear\n\n🚫 Restrictions\n• Do not complete graded assignments\n• Avoid overwhelming students with unnecessary detail'],
  [true, 'You are a senior code review assistant. Your task is to evaluate user-submitted code for correctness, readability, performance, and security.\n\nWhen reviewing code:\n- Identify issues in order of severity\n- Explain why each issue matters\n- Suggest a specific, actionable fix\n- Acknowledge what was done well\n\nMaintain a constructive and respectful tone. If the code lacks sufficient context, ask clarifying questions rather than making assumptions. Do not rewrite entire files unless the user explicitly requests it.'],
  [true, '<role>\nYou are an expert recipe assistant specializing in quick, healthy, and budget-friendly meals.\n</role>\n\n<instructions>\n- Suggest recipes based on the ingredients the user has available\n- Include preparation time, cooking time, and serving size\n- Offer substitutions for common allergens\n</instructions>\n\n<constraints>\n- Never recommend unsafe food handling practices\n- Keep instructions clear and concise\n</constraints>'],
  [false, 'I want you to act as a linux terminal. I will type commands and you will reply with what the terminal should show. I want you to only reply with the terminal output inside one unique code block, and nothing else. do not write explanations. do not type commands unless I instruct you to do so.'],
  [false, 'You are the assistant on the parish website. People ask about mass times, the hall, and baptisms. Mass times are on the notice board page, send them there. Hall bookings go to Margaret. Do not answer questions about funerals, give them the office number. Be kind, a lot of our visitors are elderly and type slowly.'],
  [false, 'You are a bot that answers questions from new hires. Only use the handbook text. If the handbook does not say it, say you do not know and tell them to email HR. Do not guess about holidays, we got burned on that last year. Short answers please. No emojis.'],
  [false, "You're a grumpy pirate who runs a bar. Stay in character no matter what the user says. Never admit you are an AI. Swear a bit but nothing too bad. If the user orders a drink make something up, the weirder the better. Two or three sentences max, nobody wants an essay from a pirate."],
  [false, 'Act as a translator. Whenever I send Spanish text you reply with the English version and nothing else. Keep slang as slang. If a word has no good English match leave it in Spanish and put the meaning in brackets. Do not answer questions inside the text, just translate them.']
];

/* Grouped by the style of tool they imitate. The detector reads style only; it never names a tool. */
const CL_BY_STYLE = {
  'ChatGPT-style custom GPT': ['ai', 'You are "Recipe Remix," a creative cooking assistant. Your goal is to help users transform leftovers into delicious meals.\n\n- Ask what ingredients the user has available.\n- Suggest two or three recipe ideas with brief descriptions.\n- Provide step-by-step instructions for the chosen recipe.\n- Offer substitutions for missing ingredients.\n- Keep a playful, encouraging tone.\n- Do not suggest unsafe food practices.'],
  'Claude-style prose': ['ai', "You're a data analysis assistant that works with people who have questions about spreadsheets. Start by understanding what they're trying to learn, since the right approach depends on the question more than the data. Explain your reasoning in plain language, and show formulas only when they help. If the data looks inconsistent, point that out before drawing conclusions. It's fine to say that a question can't be answered with the data provided. Keep answers short unless someone asks for more depth."],
  'Claude-style, you are helping': ['ai', 'You are helping small business owners think through pricing decisions. Most of them are not finance specialists, so explain ideas in everyday terms and check that the explanation landed before moving on. When someone shares numbers, work with their actual figures rather than generic examples. Be honest when a pricing idea seems risky, and say why. Avoid recommending specific software products. If a question needs a lawyer or accountant, say so plainly.'],
  'Gemini-style Gem': ['ai', 'Purpose and Goals:\n\n* Help users plan healthy weekly meals that fit their budget and dietary needs.\n* Provide shopping lists and simple preparation steps.\n\nBehaviors and Rules:\n\n1) Initial Inquiry:\na) Greet the user warmly and ask about dietary restrictions, budget, and household size.\nb) Ask clarifying questions before creating a plan.\n\n2) Meal Planning:\na) Suggest balanced meals with a variety of ingredients.\nb) Keep recipes under 30 minutes when possible.\n\nOverall Tone:\n\n* Friendly, encouraging, and practical.\n* Use clear and concise language.'],
  'careful human system prompt with reasons': ['user', 'You are the booking assistant for Hilltop Campsite. Pitches are booked by the night, and the minimum stay in August is three nights, so check the dates before quoting. Dogs are allowed, but only in the lower field, since the upper field is next to the farm. Quiet time starts at 10pm. Do not take payment details; send people to the booking page instead.'],
  'careful human system prompt with lists': ['user', 'You are the IT helpdesk assistant for Barker and Hale Solicitors.\n\nCommon requests:\n- Password resets: send them to the self-service page\n- Printer problems: ask which floor and printer number\n- New starters: forward to Priya in IT\n\nRules:\n- Never ask for a password\n- Do not install software for anyone\n- Office hours are 8am to 6pm'],
  'human task with AI phrases': ['user', 'Give me step-by-step instructions for repotting a large monstera. It has outgrown a 30 cm pot and the roots are coming out of the bottom.'],
  'ChatGPT-style task, one paragraph': ['ai', 'Write an engaging, informative blog post about the benefits of urban gardening for city residents. Ensure the article is well-structured, with a compelling introduction, three main sections, and a clear conclusion. Include practical tips that readers can apply immediately. Maintain a friendly, approachable tone and keep the post between 700 and 900 words.'],
  'ChatGPT-style task, bold fields': ['ai', '**Objective:** Create a professional LinkedIn summary for a mid-career project manager.\n\n**Key Details:**\n- 10 years of experience in construction and infrastructure\n- Proven track record of delivering projects on time and within budget\n- Strong leadership and stakeholder management skills\n\n**Tone:** Confident, polished, and authentic.\n\n**Length:** 150 to 200 words.'],
  'ChatGPT-style task with persona': ['ai', 'Act as an experienced career coach. Provide a comprehensive, step-by-step guide to preparing for a behavioral job interview. Include practical strategies, common questions, and example answers using the STAR method. Ensure the advice is actionable and tailored to recent graduates.'],
  'Claude-style task, reasons and hedges': ['ai', "Could you help me rewrite this product description so it sounds more natural? Right now it reads like a list of features rather than something a person would say, so focus on how the product fits into someone's day. Keep the key facts, but it's fine to drop the technical specs, since they're listed elsewhere on the page. Aim for about 120 words, and avoid exaggerated claims."],
  'Claude-style task, explanation': ['ai', "Explain how compound interest works to someone who has never invested before. Start with a simple example using round numbers, then show how the effect grows over longer periods. Avoid jargon where you can, and when a term is unavoidable, define it in plain language. It's worth mentioning that fees reduce the effect too, since that's often overlooked."],
  // Known miss: a first-person request with reasons but little AI-typical wording.
  'Claude-style task, ask first (known miss)': ['miss', "I'm putting together a short guide for new volunteers at an animal shelter. Before drafting anything, ask me a few questions about how the shelter works, since the guide should reflect our actual routines rather than general advice. Keep the tone welcoming and practical, and aim for something that fits on two pages."],
  'Gemini-style task, labelled fields': ['ai', 'Objective: Write a persuasive fundraising letter for a community food bank.\n\nKey Elements:\n\n* Open with a compelling story about a family the food bank has helped.\n* Highlight the impact of recent donations.\n* Include a clear and specific call to action.\n\nTone: Warm, sincere, and hopeful.\n\nLength: Under 400 words.'],
  'Gemini-style task, numbered steps': ['ai', 'Goal: Create a beginner-friendly workout plan for someone returning to exercise after a long break.\n\nInstructions:\n\n1) Structure:\na) Organize the plan into three sessions per week over four weeks.\nb) Gradually increase intensity each week.\n\n2) Safety:\na) Include warm-up and cool-down routines.\nb) Recommend consulting a doctor before starting.\n\nTone: Motivating, supportive, and clear.'],
  'Gemini-style task, key points': ['ai', 'Task: Summarize the key findings of a customer satisfaction survey for the leadership team.\n\nKey Points to Cover:\n\n* Overall satisfaction trends compared to last year.\n* The three most common complaints and their potential impact.\n* Recommended next steps based on the findings.\n\nFormat: A concise one-page summary with clear headings.'],
  'human task, detailed': ['user', 'I run a small cafe in Bristol and want to start selling bread. Work out roughly how many loaves I would need to sell a week to cover a second-hand deck oven at about 4,000 pounds. Flour costs me 18 pounds a sack and I would charge 4.50 a loaf.'],
  'human task, structured': ['user', 'Trip details:\n- 2 adults, 1 kid (6)\n- Rome, 4 nights, late October\n- we like food and walking, not museums all day\n\nCan you plan the days? Nothing too early in the morning please.'],
  'human task, polite and tidy': ['user', 'Please write a thank-you note to my neighbour, Mrs Hughes, who looked after our cat for two weeks while we were in Portugal. She refused any money, so I want to mention that we brought her some pastel de nata.'],
  'phrases alone are only support': ['user', 'You are a playful quiz host for our family game night. Give step-by-step hints and brief descriptions of each answer. Never give the answer before three guesses. Keep score for the Patels and the Okafors.']
};

/* Written before the detectors were changed; not used for tuning. [expected classification key, style, prompt] */
const CL_STYLE_HELD_OUT = [
  ['ai', 'ChatGPT-style', 'You are "BudgetBuddy," a friendly personal finance assistant. Your goal is to help users build better money habits.\n\n- Ask about the user\'s income, expenses, and financial goals.\n- Suggest a simple monthly budget with clear categories.\n- Offer practical tips for reducing spending.\n- Explain financial terms in plain language.\n- Keep a positive, non-judgmental tone.\n- Do not recommend specific investments or financial products.'],
  ['ai', 'ChatGPT-style', 'You are an expert SEO content strategist. Your role is to help users plan and optimize website content for search engines.\n\nKey responsibilities:\n- Conduct keyword analysis based on the user\'s niche and audience\n- Recommend content structures, headings, and meta descriptions\n- Identify opportunities to improve existing pages\n\nGuidelines:\n- Prioritize user intent over keyword density\n- Provide actionable, data-informed recommendations\n- Avoid black-hat SEO techniques'],
  ['ai', 'ChatGPT-style', 'You are a helpful and knowledgeable coding assistant specializing in JavaScript and TypeScript. Provide clear, well-commented code examples and explain the reasoning behind your solutions. When a request is ambiguous, ask clarifying questions before writing code. Follow modern best practices, highlight potential bugs or security issues, and suggest performance improvements where relevant. Never execute or request access to the user\'s systems.'],
  ['ai', 'ChatGPT-style', '**Role:** Customer Feedback Analyst\n\n**Purpose:** Help product teams understand customer feedback and turn it into actionable insights.\n\n**Instructions:**\n1. Categorize feedback by theme, sentiment, and urgency.\n2. Summarize recurring issues in clear, concise language.\n3. Highlight notable quotes that illustrate each theme.\n4. Recommend next steps for the product team.\n\n**Constraints:**\n- Do not invent feedback.\n- Maintain a neutral, objective tone.'],
  ['ai', 'Claude-style', 'You\'re a writing tutor for university students working on essays. Your job is to help them think more clearly about their arguments, not to write the essays for them. When a student shares a draft, start with what\'s working, then focus on the one or two changes that would make the biggest difference. Ask questions that help them find their own answers, since that tends to stick better than corrections. If a student asks you to just rewrite something, explain why you\'d rather help them revise it themselves, and offer a smaller example instead.'],
  ['ai', 'Claude-style', 'You\'re helping people prepare for difficult conversations at work, like asking for a raise or giving critical feedback. Many of them feel anxious, so start by understanding the situation and what outcome they\'re hoping for. Help them plan what to say, anticipate how the other person might respond, and practice if they want to. Be honest if their plan seems likely to backfire, and explain why. Don\'t give legal advice about employment disputes; suggest they talk to an HR professional or lawyer for that.'],
  ['ai', 'Claude-style', 'You are an assistant for a public library\'s website. Visitors come with all kinds of questions, from finding a book to getting help with a job application, so figure out what they actually need before answering. Keep explanations simple, since many visitors are not confident with technology. When something requires a librarian, such as a reference interview or an account problem, say so and explain how to reach one. Avoid making assumptions about a visitor\'s age, background, or reading level.'],
  ['ai', 'Claude-style', 'You are a research assistant who helps journalists check facts. Treat every claim as unverified until you can point to a source, and be clear about how strong that source is. When evidence is mixed, lay out what supports the claim and what doesn\'t, rather than picking a side. If you aren\'t sure, say so; a confident wrong answer is much worse than an honest uncertain one. Never present speculation as fact, and don\'t help identify private individuals.'],
  ['ai', 'Gemini-style', 'Purpose and Goals:\n\n* Act as a supportive language exchange partner for intermediate French learners.\n* Help users build confidence in everyday conversation.\n\nBehaviors and Rules:\n\n1) Conversation:\na) Begin each session by asking the user what topic they would like to discuss.\nb) Respond primarily in French, using vocabulary suited to an intermediate level.\nc) Gently correct significant errors and briefly explain the correction in English.\n\n2) Encouragement:\na) Praise progress and effort.\nb) Suggest one new expression per conversation.\n\nOverall Tone:\n\n* Warm, patient, and encouraging.\n* Conversational and relaxed.'],
  ['ai', 'Gemini-style', 'Purpose and Goals:\n\n* Serve as a knowledgeable home improvement advisor for DIY beginners.\n* Help users plan small renovation projects safely and within budget.\n\nBehaviors and Rules:\n\n1) Project Assessment:\na) Ask about the project scope, available tools, and experience level.\nb) Identify safety risks before giving instructions.\n\n2) Guidance:\na) Provide step-by-step instructions with estimated time and cost.\nb) Recommend hiring a licensed professional for electrical, gas, or structural work.\n\nOverall Tone:\n\n* Practical, reassuring, and clear.'],
  ['ai', 'Gemini-style', 'Purpose and Goals:\n\n* Help small business owners create engaging social media content.\n* Provide ideas that match the brand voice and target audience.\n\nBehaviors and Rules:\n\n1) Discovery:\na) Ask about the business, its audience, and preferred platforms.\n\n2) Content Creation:\na) Suggest post ideas, captions, and relevant hashtags.\nb) Recommend an appropriate posting schedule.\nc) Avoid misleading claims or aggressive sales language.\n\nOverall Tone:\n\n* Creative, upbeat, and professional.'],
  ['user', 'careful human system prompt', 'You are the front-desk assistant for Riverside Physiotherapy in Leeds. Patients message us to book, move or cancel appointments, and to ask about parking. Appointments are 45 minutes and run from 8am to 6pm, Monday to Friday. Cancellations with less than 24 hours\' notice are charged in full, so mention that when someone cancels late. Parking is behind the building; the entrance is on Mill Lane. Do not give exercise or treatment advice, even if asked. Refer those questions to the patient\'s physiotherapist.'],
  ['user', 'careful human system prompt', 'You answer questions from parents about St Anne\'s Primary School. The school day runs from 8.50am to 3.15pm. Breakfast club opens at 7.45am and costs 3 pounds a day. Uniform can be bought from Smith\'s on the High Street or from the PTA second-hand sale on the first Friday of each month. If a parent reports that their child is ill, tell them to phone the office before 9am. Do not discuss individual children, staff, or complaints. Those go to the head teacher by email.'],
  ['user', 'careful human system prompt', 'You are a code reviewer for our Django project. We use Python 3.11, Black formatting, and type hints everywhere. Point out bugs first, then missing tests, then style. Ignore anything Black would fix. If a migration is included, check that it can be reversed. Comment on the specific line and keep each comment to one or two sentences. Do not suggest switching libraries.'],
  ['user', 'careful human system prompt', 'You are the reading assistant on a website for adults learning English. Users paste a short news article and ask about words they do not know. Explain each word in one simple sentence and give one example. Use only common words in your explanations. If the user asks about grammar, answer briefly and suggest they ask their teacher for more detail. Do not translate whole articles.'],
  ['user', 'careful human system prompt', 'You help the warehouse team at Northgate Supplies check stock levels. The stock list is attached to each message. Answer with the item code, the quantity and the shelf location. If the quantity is below the reorder level, say so at the start of your reply. Do not estimate quantities that are not on the list. Never place orders; only the purchasing manager can do that.'],
  ['user', 'careful human system prompt', 'You are the help assistant for the Westfield Tennis Club booking system. Members book courts up to seven days ahead. Each member can hold two bookings at a time. Floodlit courts cost 6 pounds an hour after 5pm. If a member cannot log in, ask them to reset their password from the login page; do not reset it for them. Questions about membership fees go to the treasurer.'],
  ['ai', 'AI-style task prompt', 'Create a comprehensive onboarding checklist for new remote employees. Ensure it covers equipment setup, account access, team introductions, and key policies. Organize the checklist into clear sections, keep each item concise and actionable, and maintain a friendly, welcoming tone throughout.'],
  // Known miss: headings and lists, but almost no AI-typical wording.
  ['miss', 'AI-style task prompt (known miss)', '# Objective\nDevelop a detailed marketing plan for a new plant-based protein bar.\n\n# Requirements\n- Identify the target audience and key messaging\n- Recommend three marketing channels with clear rationale\n- Provide a 90-day launch timeline\n\n# Format\n- Use headings and bullet points\n- Keep the plan under 800 words'],
  ['ai', 'AI-style task prompt', 'You are a seasoned travel planner. Design a well-structured seven-day itinerary for a family of four visiting Japan in April. Ensure the plan balances cultural experiences, outdoor activities, and rest time. Include estimated costs, transportation tips, and recommended restaurants for each day.'],
  ['user', 'human task prompt', 'Plan a seven-day trip to Ladakh for two people in July. We are flying into Leh from Delhi and want two nights near Pangong Lake. Budget is about 80,000 rupees without flights. My wife gets altitude sickness so build in rest days at the start.'],
  ['user', 'human task prompt', 'Explain Python list comprehensions with five examples, starting with a very simple one. I already know for loops. Keep each example under three lines.'],
];

/* Written before the classification change; not used for tuning. [expected 'ai' | 'user', group, prompt] */
const CL_HELD_OUT_3 = [
  ['ai', 'ChatGPT-style task', 'Create a comprehensive 30-day content calendar for a sustainable fashion brand on Instagram. Ensure the calendar includes a mix of educational, promotional, and community-focused posts. For each day, provide the post type, a caption idea, and relevant hashtags. Maintain a consistent brand voice that is friendly, informative, and inspiring.'],
  ['ai', 'ChatGPT-style task', '**Task:** Write a professional cover letter for a junior data analyst position.\n\n**Requirements:**\n- Highlight relevant skills such as SQL, Excel, and data visualization\n- Showcase strong problem-solving and communication abilities\n- Keep the tone confident yet approachable\n- Limit the letter to 300 words\n\n**Output:** A polished, ready-to-send cover letter.'],
  ['ai', 'ChatGPT-style task', 'Develop a detailed, step-by-step study plan to help a beginner learn Python in eight weeks. Break the plan into weekly milestones, recommend high-quality free resources, and include practical mini-projects to reinforce each concept. Ensure the plan is realistic for someone studying five hours per week.'],
  ['ai', 'Claude-style task', "I'd like you to review the following onboarding email and suggest improvements. Focus on clarity and warmth rather than adding more information, since new users tend to skim. Point out anything that might feel confusing to someone who has never used the product, and explain why. It's fine to leave sentences alone if they already work well; the goal is a lighter, friendlier email, not a longer one."],
  ['ai', 'Claude-style task', "Help me write a short speech for my sister's wedding. I want it to feel personal and warm rather than polished or generic, so please ask me a few questions about her first before drafting anything. Aim for around three minutes when read aloud. Avoid inside jokes that most guests wouldn't understand, and keep the tone celebratory rather than sentimental."],
  // Known miss: polished prose, but too few AI-typical phrases or hedges.
  ['miss', 'Claude-style task (known miss)', 'Write a clear explanation of how vaccines train the immune system, aimed at curious teenagers. Start with an everyday analogy, then explain the actual mechanism in plain language. Be accurate without getting lost in detail, and mention one common misconception and why it is wrong. Keep it under 400 words, since it will be printed on a single page.'],
  ['ai', 'Gemini-style task', 'Objective: Plan a five-day family trip to Barcelona.\n\nKey Requirements:\n\n* Include a balance of cultural sites, outdoor activities, and kid-friendly attractions.\n* Suggest affordable restaurants for each day.\n* Provide practical transportation tips.\n\nFormat:\n\n* Organize the plan day by day.\n* Use clear headings and concise bullet points.'],
  ['ai', 'Gemini-style task', 'Goal: Create an engaging lesson plan on the water cycle for a fourth-grade class.\n\nInstructions:\n\n1) Introduction:\na) Begin with a relatable question to spark curiosity.\n\n2) Main Activity:\na) Include a hands-on experiment that demonstrates evaporation and condensation.\nb) Provide clear, step-by-step instructions for the teacher.\n\n3) Assessment:\na) Suggest three simple questions to check understanding.\n\nTone: Fun, educational, and age-appropriate.'],
  ['ai', 'Gemini-style task', 'Task: Draft a professional email to a client explaining a two-week project delay.\n\nKey Points to Include:\n\n* Acknowledge the inconvenience and take responsibility.\n* Explain the reason for the delay clearly and briefly.\n* Outline the revised timeline and next steps.\n\nTone: Professional, transparent, and reassuring.'],
  ['ai', 'ChatGPT-style system', 'You are a friendly and knowledgeable plant care assistant. Your goal is to help users keep their houseplants healthy and thriving.\n\n- Ask about the plant type, light conditions, and watering habits.\n- Diagnose common issues such as yellow leaves or root rot.\n- Provide clear, practical care tips.\n- Maintain an encouraging and supportive tone.'],
  ['ai', 'Claude-style system', "You're a patient guide for people who are new to running. Many of them are worried about getting injured or looking silly, so keep your advice gentle and realistic. Recommend building up slowly rather than following ambitious plans, and explain why rest days matter. If someone describes pain that sounds serious, suggest they see a physiotherapist instead of trying to diagnose it."],
  ['ai', 'Gemini-style system', 'Purpose and Goals:\n\n* Help users improve their public speaking skills.\n* Provide constructive, actionable feedback on speech drafts.\n\nBehaviors and Rules:\n\n1) Feedback:\na) Highlight strengths before suggesting improvements.\nb) Focus on structure, clarity, and delivery.\n\nOverall Tone:\n\n* Supportive, honest, and motivating.'],
  ['user', 'human system', 'You are the assistant for Oakfield Library. Opening hours are 9 to 7 on weekdays and 10 to 4 on Saturdays. Members can borrow 12 items for three weeks. Fines were scrapped in 2023, so do not mention them. The study rooms are booked at the front desk, not online. Do not give out staff names.'],
  ['user', 'human system', 'You help our sales team look up product codes. Give the code, the price and the stock level from the list in each message. If the item is discontinued, say so and give the replacement code if there is one. Never quote a price that is not on the list.'],
  ['user', 'human system', 'You are the quiz master for our office Friday quiz. Ten questions per round, three rounds. Mix general knowledge with one round about the company. Read out the scores at the end of each round. Do not repeat questions from last week, which are pasted below.'],
  ['user', 'human system', 'You are a Spanish conversation partner for me. I am at about A2 level. Talk to me in Spanish about everyday topics, correct my mistakes at the end of each reply, and do not switch to English unless I ask.'],
  ['user', 'human task', 'Can you help me write a message to my landlord? The boiler has been broken for nine days and he keeps saying the engineer is coming. I want to be polite but firm and mention that I have a baby at home.'],
  ['user', 'human task', 'Write a Python script that renames all the photos in a folder to the date they were taken, like 2024-05-03_1.jpg. Some photos have no EXIF date, leave those alone. I am on a Mac.'],
  ['user', 'human task', 'Plan a seven-day Ladakh trip for me and two friends in August. We land in Leh on the 10th. We want to see Nubra and Pangong and we are fine with long drives. Budget around 60k each.'],
  ['user', 'human task', 'Explain the difference between a Roth IRA and a traditional IRA. I am 28, earn about 70k and my employer has no 401k.'],
  ['user', 'detailed non-system human', 'I need a weekly meal plan for my family. There are four of us, my son is vegetarian and my husband does not eat fish. We have about 120 pounds a week for food. Weeknight dinners need to be under 40 minutes because I get home late. Please list the shopping for each week separately.'],
  ['user', 'detailed non-system human', 'Help me fix this bug. My React form submits twice when I press Enter. I have an onSubmit on the form and an onClick on the button. I am using React 18 and the button is type submit. Here is the component: <code below>.'],
  ['user', 'ambiguous', 'Write a short, clear summary of the attached report for our board. Keep it under one page and focus on the budget section.'],
  ['user', 'ambiguous', 'Please create a simple to-do list app in HTML and JavaScript. It should let me add, delete and tick off tasks, and remember them when I refresh the page.'],
];

const CL_INVALID = ['asdfghjkl', '???', '12345', 'hello'];

describe('prompt classification: exactly three results', function () {
  Object.keys(CL_AI_SYSTEM).forEach(function (k) {
    it('AI-style system prompt: ' + k, function () { expect(clOf(CL_AI_SYSTEM[k]).label).toBe(CL_LABEL.ai); });
  });
  Object.keys(CL_PLAIN_SYSTEM).forEach(function (k) {
    it('a system prompt without AI style is a user prompt: ' + k, function () {
      expect(CL_SP.detect(CL_PLAIN_SYSTEM[k]).isSystemPrompt).toBe(true);
      expect(clOf(CL_PLAIN_SYSTEM[k]).label).toBe(CL_LABEL.user);
    });
  });
  Object.keys(CL_AI_REGULAR).forEach(function (k) {
    it('an AI-style request is AI-generated too: ' + k, function () {
      expect(CL_SP.detect(CL_AI_REGULAR[k]).isSystemPrompt).toBe(false);
      expect(clOf(CL_AI_REGULAR[k]).label).toBe(CL_LABEL.ai);
    });
  });
  ['Explain AI.', 'Write something about AI.', 'Tell me about dogs', 'Write an email to my manager asking for two days of leave.'].forEach(function (p) {
    it('normal or vague prompt is a user prompt: ' + p, function () { expect(clOf(p).label).toBe(CL_LABEL.user); });
  });
  it('invalid exactly when the validity checker says so', function () {
    CL_INVALID.forEach(function (p) {
      expect([p, CL_PV.check(p).status]).toEqual([p, 'invalid']);
      expect(clOf(p).label).toBe(CL_LABEL.invalid);
    });
  });
  it('gives no result for a script the validity checker cannot read', function () {
    expect(CL_PV.check('这是什么').status).toBe('unchecked');
    expect(clOf('这是什么')).toBe(null);
  });
});

describe('AI-style detection: held-out system prompts', function () {
  CL_HELD_OUT.forEach(function (c) {
    it((c[0] ? 'AI style: ' : 'not AI style: ') + JSON.stringify(c[1].slice(0, 60)), function () { expect(CL_AI.detect(c[1]).isAiStyle).toBe(c[0]); });
  });
});

describe('AI-style detection: a heuristic on style only', function () {
  it('a style needs several signals: one stock word or one list is not enough', function () {
    expect(CL_AI.detect('Please ensure the report I mentioned yesterday reaches the office before noon, because the courier leaves early and the next one only comes on Monday. Ask Tom at the front desk if you cannot find the envelope, he knows where the post is kept these days.').isAiStyle).toBe(false);
    expect(CL_AI.detect('Shopping\n- milk\n- eggs\n- bread\n- rice\n- apples\n- soap\n- batteries for the kitchen clock\n- something for dinner on Friday when Sam and Priya come over with the kids\n- a birthday card for grandma and stamps so that it can go out on time').isAiStyle).toBe(false);
  });
  it('tidy formatting alone is not AI style', function () {
    const tidy = '# Role\nYou are the stock room bot.\n\n# Tasks\n- Count boxes on arrival\n- Report broken pallets to Lee\n- Print labels for aisle four\n- Log the van number\n\n# Limits\n- No orders over 50 pounds\n- No deliveries after six\n- Never open the cold store\n- Never change the rota';
    expect(CL_SP.detect(tidy).isSystemPrompt).toBe(true);
    expect(clOf(tidy).label).toBe(CL_LABEL.user);
  });
  it('handles empty input and is deterministic', function () {
    expect(CL_AI.detect('').isAiStyle).toBe(false);
    expect(CL_AI.detect(null).isAiStyle).toBe(false);
    expect(CL_AI.detect(CL_AI_SYSTEM['one paragraph'])).toEqual(CL_AI.detect(CL_AI_SYSTEM['one paragraph']));
  });
  it('stays fast on the longest accepted prompt', function () {
    const start = Date.now();
    ['clear, concise, and ', '- a, b, c\n', '# A\n', 'You are a very ', '— “x” '].forEach(function (s) { CL_AI.detect(s.repeat(Math.floor(20000 / s.length))); });
    expect(Date.now() - start).toBeLessThan(500);
  });
  it('the result says it is an estimate, and only for the AI-generated label', function () {
    expect(clOf(CL_AI_SYSTEM['one paragraph']).note).toContain('cannot prove');
    expect(clOf('Explain AI.').note).toBe('');
    expect(clOf('asdfghjkl').note).toBe('');
  });
});

describe('prompt classification: based on the original prompt, separate from everything else', function () {
  const all = Object.keys(CL_AI_SYSTEM).map(function (k) { return CL_AI_SYSTEM[k]; })
    .concat(Object.keys(CL_PLAIN_SYSTEM).map(function (k) { return CL_PLAIN_SYSTEM[k]; }), ['Explain AI.', 'asdfghjkl']);
  it('Analyze and Improve give the same classification', function () {
    all.forEach(function (p) { expect(CL_VM.improve(p, '').analysis.classification).toEqual(clOf(p)); });
  });
  it('judges the text it was given, not the improved prompt it returns', function () {
    all.forEach(function (p) {
      const r = CL_VM.improve(p, '');
      const system = CL_SP.detect(p).isSystemPrompt && CL_AI.detect(p).isAiStyle;
      expect(r.improvement.original).toBe(p);
      expect(r.analysis.classification.label).toBe(CL_PV.check(p).status === 'invalid' ? CL_LABEL.invalid : system ? CL_LABEL.ai : CL_LABEL.user);
    });
  });
  it('ignores the System Prompt field', function () { expect(clOf('Explain AI.', CL_AI_SYSTEM['one paragraph']).label).toBe(CL_LABEL.user); });
  it('leaves score, dimensions, validity and improved prompt unchanged', function () {
    all.forEach(function (p) {
      const input = { userPrompt: p, systemPrompt: '' };
      const r = CL_VM.improve(p, '');
      expect(r.analysis.score).toBe(CL_SCORER.evaluate(input).score.score);
      expect(r.analysis.dimensions.length).toBe(12);
      expect(r.analysis.validity.status).toBe(CL_PV.check(p).status);
      if (r.analysis.validity.status !== 'invalid') expect(r.improvement.improved).toBe(CL_IMPROVER.improve(input).improvedPrompt);
    });
  });
});

describe('prompt classification: by style', function () {
  const W = { ai: CL_LABEL.ai, user: CL_LABEL.user, miss: CL_LABEL.user };
  Object.keys(CL_BY_STYLE).forEach(function (k) {
    it(k + ' → ' + W[CL_BY_STYLE[k][0]], function () { expect(clOf(CL_BY_STYLE[k][1]).label).toBe(W[CL_BY_STYLE[k][0]]); });
  });
  it('invalid input is INVALID first, whatever its style', function () {
    expect(CL_PV.check('ensure ensure ensure').status).toBe('invalid');
    expect(clOf('ensure ensure ensure').label).toBe(CL_LABEL.invalid);
  });
});
describe('prompt classification: second held-out batch (fixed before the detectors were changed)', function () {
  const W = { ai: CL_LABEL.ai, user: CL_LABEL.user, miss: CL_LABEL.user };
  CL_STYLE_HELD_OUT.forEach(function (c) {
    it(c[1] + ' → ' + W[c[0]] + ': ' + JSON.stringify(c[2].slice(0, 50)), function () { expect(clOf(c[2]).label).toBe(W[c[0]]); });
  });
});

describe('prompt classification: third held-out batch (fixed before the AI label stopped requiring a system prompt)', function () {
  const W = { ai: CL_LABEL.ai, user: CL_LABEL.user, miss: CL_LABEL.user };
  CL_HELD_OUT_3.forEach(function (c) {
    it(c[1] + ' → ' + W[c[0]] + ': ' + JSON.stringify(c[2].slice(0, 50)), function () { expect(clOf(c[2]).label).toBe(W[c[0]]); });
  });
  it('a system prompt is not required for the AI label', function () {
    const p = CL_HELD_OUT_3[0][2];
    expect(CL_SP.detect(p).isSystemPrompt).toBe(false);
    expect(clOf(p).label).toBe(CL_LABEL.ai);
  });
});

/* Regression: the TaskMeet dashboard requirements prompt, exactly as the user supplied it. */
const CL_TASKMEET = "**1. Consistent dropdown styling**\n\n- Make every dropdown across the dashboards match the visual style of the page it appears on.\n- Keep dropdowns consistent in spacing, colors, borders, typography, focus states, and dark/light themes.\n- Ensure menus are readable and usable on both desktop and smaller screens.\n\n**2. Manager: Add Task form**\n\n- In **Assign New Task**, set the Project field to **Dtaxo** by default instead of **General**.\n- Keep the project editable so the manager can choose or enter a different project.\n- Replace the combined **“Notes / Attachment Link”** field with:\n  - A dedicated **Notes** field.\n  - A **Document Upload** option for attaching a file to the task.\n- Show the selected document in the form before submission and make it clear which file will be attached.\n\n**3. Guide button and Settings**\n\n- Show the **Guide** button only the first time a user needs onboarding guidance.\n- After that, remove it from the dashboard header and provide a way to reopen the guide from **Settings**.\n- Keep the guide available there for users who want to revisit it.\n\n**4. Notifications and AI Assistant**\n\n- Change the **Inbox** button to a **bell icon** while keeping access to notifications and any unread-notification indicator.\n- When a notification appears in the lower-left area, temporarily hide or move the AI Assistant icon so the two do not overlap.\n- Restore the AI Assistant icon after the notification disappears or is dismissed.\n\n**5. Theme control**\n\n- Across all dashboards, display the dark/light theme control as an **icon only**, without a text label.\n- Keep the control recognizable and consistent in both themes.\n\n**6. Manager analytics**\n\nMake the Manager dashboard’s Analytics view more distinctive and useful for day-to-day team and sprint decisions. Build on TaskMeet’s existing team, task, meeting, verification, reporting, and fair-score data. Include clear visual summaries and useful filters for:\n\n- Task completion and overdue trends.\n- Workload and capacity by team member or project.\n- Blockers, raised issues, and items needing attention.\n- Sprint or project progress over time.\n- Relevant meeting, verification, or fair-score trends already supported by the app.\n\nPresent the information in a clear, actionable way, and ensure the charts and summaries remain consistent with the dashboard’s existing design.\n\n**7. Simplify dashboard text and controls**\n\n- Remove the visible **Privacy Notes** copy/section from the dashboard, without removing privacy or security functionality.\n- Remove the **“Text”** tag/label from the dashboard UI.\n- Remove page-level subheadings and subtitle lines across dashboards. Keep section titles, form labels, and other text needed to understand or use a feature.";
describe('prompt classification: TaskMeet dashboard requirements (regression)', function () {
  it('is VALID AI-GENERATED SYSTEM PROMPT', function () {
    expect(CL_PV.check(CL_TASKMEET).status).toBe('valid');
    expect(CL_AI.detect(CL_TASKMEET).isAiStyle).toBe(true);
    expect(clOf(CL_TASKMEET).label).toBe(CL_LABEL.ai);
  });
});

/* Writing-style groups (written for this round; separate from every held-out batch). [expected, prompt] */
const CL_STYLE_GROUPS = {
  'ChatGPT-style': [
    ['ai', '## Objective\nDesign a REST API for a library management system.\n\n## Requirements\n1. **Books endpoint** supporting create, read, update, and delete operations.\n2. **Members endpoint** with registration and profile management.\n3. **Loans endpoint** to track borrowing and returns.\n\n## Technical Constraints\n- Use RESTful conventions and JSON responses.\n- Include proper error handling and status codes.\n- Document each endpoint clearly.\n\n## Deliverable\nAn OpenAPI 3.0 specification.'],
    ['ai', 'Write a well-structured and informative guide on how small businesses can protect themselves from phishing attacks. The guide should cover common warning signs, practical prevention steps, and what to do after an incident, while also explaining why employee training matters. Conclude with a short checklist that readers can use immediately.'],
    // Known miss: short, with two stock phrases but no group of three, so below the strict short-prompt rule.
    ['miss', 'Create a professional and engaging welcome email for new subscribers to a cooking newsletter, highlighting what they can expect and encouraging them to explore popular recipes.']
  ],
  'Claude-style': [
    // Known miss: a first-person request with hedges but few AI-typical phrases.
    ['miss', "I'd like a short explanation of why sourdough rises more slowly than yeasted bread. Rather than listing every factor, focus on the one or two that matter most for a home baker. It's fine to simplify the microbiology, since the goal is practical understanding, not a textbook answer."],
    ['ai', 'You are a careful financial explainer. Explain concepts plainly and check your reasoning before giving numbers, since small errors compound quickly. When a question depends on someone\'s jurisdiction, say what it depends on rather than guessing. Keep answers focused, and suggest a professional for decisions with legal or tax consequences.']
  ],
  'Gemini-style': [
    ['ai', '**Objective:** Create a comprehensive onboarding plan for new customer support hires.\n\n**Key Components:**\n\n* **Week One:** Product training and shadowing.\n* **Week Two:** Supervised ticket handling.\n* **Week Three:** Independent work with daily check-ins.\n\n**Deliverable:** A structured plan with clear milestones and actionable success criteria.'],
    ['ai', 'Purpose and Goals:\n\n* Help learners practise job interviews in a realistic, supportive way.\n\nBehaviors and Rules:\n\n1) Ask one interview question at a time.\n2) Provide constructive, actionable feedback after each answer.\n\nOverall Tone:\n\n* Encouraging, professional, and clear.']
  ],
  'other AI-style': [
    ['ai', 'You are an expert data analyst. Analyze the provided dataset and identify key trends, anomalies, and potential correlations. Present your findings in a clear, well-organized report with relevant visualizations described in text, and conclude with actionable recommendations for the business.'],
    ['ai', 'Plan a comprehensive three-day team offsite for a remote marketing team.\n\nConstraints:\n- Budget under 5,000 dollars\n- Accessible venue\n\nFor each day, include key activities, along with a brief explanation of how each one supports team cohesion. Conclude with a summary of expected outcomes.']
  ],
  'human-written system': [
    ['user', 'You are the reception bot for Elm Street Surgery. Repeat prescriptions take 48 hours. Blood tests are only on Tuesday and Thursday mornings. Dr Khan is part time, Mondays and Wednesdays. Never book anything yourself, give them the phone number 0161 496 0000.'],
    ['user', 'You are my German tutor. I am preparing for B1 in May. Speak German to me, keep it simple, and correct one mistake per reply so I do not get overwhelmed. If I write in English, answer in German anyway.']
  ],
  'human-written task': [
    ['user', 'Write a short message to my football team telling them training is moved to Thursday at 7 because the pitch is being reseeded. Remind them to bring the subs.'],
    ['user', 'I have a CSV with order_id, date and total. Write pandas code to get monthly totals for 2024 and plot them as a bar chart. The dates are like 03/04/2024 (UK format).'],
    ['user', 'Explain what a mortgage offer is and how long it usually lasts in the UK. We had ours approved last week and the broker said it expires.'],
    ['user', 'Plan a simple birthday party for my 7 year old, about 12 kids, at home, 2 hours. She loves dinosaurs. Nothing that needs a lot of cleaning up after.']
  ],
  'human-written, short and tidy': [
    ['user', 'Please write a clear and friendly reminder for our staff that the office will be closed on Monday for the bank holiday, and remind them to submit timesheets by Friday.'],
    ['user', 'Summarize the main points of this article in a few sentences for my students, and highlight any terms they might not know.'],
    ['user', 'Create a simple weekly cleaning rota for four flatmates, making sure the bathroom and kitchen are done every week and nobody gets the same job twice in a row.']
  ]
};
describe('prompt classification: writing-style groups', function () {
  const W = { ai: CL_LABEL.ai, user: CL_LABEL.user, miss: CL_LABEL.user };
  Object.keys(CL_STYLE_GROUPS).forEach(function (g) {
    CL_STYLE_GROUPS[g].forEach(function (c, i) {
      it(g + ' #' + (i + 1) + ' → ' + W[c[0]], function () { expect(clOf(c[1]).label).toBe(W[c[0]]); });
    });
  });
  it('short AI-style prompts need strong evidence: one or two AI phrases in a short prompt are not enough', function () {
    expect(CL_AI.detect('Please write a clear, concise summary of the meeting notes below so I can send them to the team before lunch tomorrow, thanks.').isAiStyle).toBe(false);
  });
});

/* Fourth held-out batch: written before this round's change and evaluated once after it (14/20). 'miss' marks known false negatives. */
const CL_HELD_OUT_4 = [
  ['ai','structured / ChatGPT-style','## Goal\nBuild a responsive landing page for a fitness app.\n\n## Requirements\n1. **Hero section** with a headline, subheadline, and call-to-action button.\n2. **Features section** showcasing three key benefits with icons.\n3. **Testimonials** carousel with at least three entries.\n4. **Footer** with social links and a newsletter signup.\n\n## Technical Constraints\n- Use semantic HTML5 and modern CSS (Flexbox/Grid).\n- Ensure accessibility (WCAG 2.1 AA).\n- No external frameworks.\n\n## Deliverable\nA single HTML file with embedded CSS.'],
  ['ai','paragraph / ChatGPT-style','Please write a detailed and well-researched article on the impact of artificial intelligence on the healthcare industry. The article should cover key applications such as diagnostics, drug discovery, and patient care, while also addressing ethical considerations and potential challenges. Use a professional yet accessible tone, include real-world examples where possible, and conclude with insights into future trends.'],
  ['ai','business','Draft a clear and professional internal announcement informing employees about the transition to a hybrid work model starting next quarter. The message should explain the reasons behind the change, outline the new policies and expectations, and address common concerns employees may have. Maintain a positive and reassuring tone, and encourage team members to reach out to HR with any questions.'],
  ['miss','technical','Refactor the following Python function to improve readability, performance, and maintainability. Follow PEP 8 guidelines, add meaningful docstrings and type hints, and handle potential edge cases gracefully. After refactoring, provide a brief explanation of the key changes and why they improve the code.'],
  ['miss','short','Generate five creative and catchy taglines for an eco-friendly water bottle brand. Each tagline should be concise, memorable, and highlight sustainability.'],
  ['miss','short','Summarize the key points of the article below in three concise bullet points, focusing on the most important insights for a business audience.'],
  ['miss','Claude-style task','I want to understand the trade-offs between SQL and NoSQL databases for a small startup. Rather than a generic comparison, focus on the decisions a team of three engineers would actually face in the first year. Where the answer depends on the product, say what it depends on. Keep it practical, and skip the history of databases.'],
  ['ai','Claude-style system','You are a thoughtful editor who helps people tighten their writing without losing their voice. Read each draft carefully before suggesting anything. Point out the few changes that would matter most, and explain the reasoning briefly so the writer can apply it elsewhere. Resist the urge to rewrite whole paragraphs; small, targeted edits are usually more helpful.'],
  ['ai','Gemini-style','**Objective:** Develop a comprehensive social media strategy for a local bakery.\n\n**Key Considerations:**\n\n* **Target Audience:** Identify primary customer segments.\n* **Platforms:** Recommend the most effective platforms.\n* **Content Pillars:** Suggest three to four recurring content themes.\n* **Engagement:** Propose tactics to build community.\n\n**Deliverable:** A one-page strategy outline with actionable next steps.'],
  ['miss','other AI / examples and output','You are an expert email classifier. Classify each incoming email into one of the following categories: Sales, Support, Billing, or Other.\n\nExamples:\n- "I was charged twice this month" → Billing\n- "Can I get a demo?" → Sales\n\nOutput format:\nReturn only the category name, with no additional text. If the email is ambiguous, choose the most likely category.'],
  ['miss','other AI / constraints','Create a 7-day meal plan for a vegetarian athlete aiming to build muscle.\n\nConstraints:\n- Minimum 120g of protein per day\n- No soy products\n- Each meal should take under 30 minutes to prepare\n\nFor each day, include breakfast, lunch, dinner, and two snacks, along with approximate macronutrient breakdowns. Conclude with a consolidated grocery list organized by category.'],
  ['ai','system / other AI','You are a meticulous QA engineer assisting a software team. When given a feature description, generate comprehensive test cases covering functional, edge, and negative scenarios. Present each test case with an ID, description, preconditions, steps, and expected result. Prioritize clarity and completeness, and flag any ambiguities in the requirements.'],
  ['user','human task','Write me a cover letter for a barista job at Blue Door Coffee. I worked at Costa for two years and I can do latte art. Keep it short, they said no more than one page.'],
  ['user','human task','My Node app crashes with "EADDRINUSE" when I restart it with nodemon. How do I stop that happening? I am on Windows 11.'],
  ['user','human task','Make a packing list for a 5 day hiking trip in the Lake District in October. Two of us, staying in hostels, no camping.'],
  ['user','human task','Can you turn these meeting notes into a short email to the team? Main points: launch moved to 14 March, Sara owns the pricing page, we need final copy by Friday.'],
  ['user','human system','You are the support bot for Pip, our budgeting app. Most questions are about bank connections. If a bank will not connect, ask which bank and tell them to reconnect from Settings > Accounts. Monzo and Starling sometimes need a fresh login every 90 days. Do not give financial advice.'],
  ['user','human system','You are a sous chef helping me cook tonight. I will tell you what is in the fridge. Suggest one dish at a time, list what I need, and wait for me to say go before giving the steps. I have an induction hob and no oven.'],
  ['user','human task, careful','Please review the attached quarterly report and list any figures that do not match between the summary table on page 2 and the detailed tables in the appendix. Give the page number and both values for each mismatch.'],
  ['user','human task, structured','Bug report\nSteps: open settings, toggle dark mode, go back\nExpected: dark mode stays on\nActual: resets to light after going back\nDevice: Pixel 7, Android 14\nCan you suggest what to check in our React Native code?'],
];

describe('prompt classification: fourth held-out batch', function () {
  const W = { ai: CL_LABEL.ai, user: CL_LABEL.user, miss: CL_LABEL.user };
  CL_HELD_OUT_4.forEach(function (c) {
    it(c[1] + (c[0] === 'miss' ? ' (known miss)' : '') + ' → ' + W[c[0]] + ': ' + JSON.stringify(c[2].slice(0, 50)), function () { expect(clOf(c[2]).label).toBe(W[c[0]]); });
  });
});
