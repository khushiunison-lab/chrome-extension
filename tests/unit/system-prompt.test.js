/* System Prompt Detection: a classification separate from the validity check. */
const SP = PromptCraft.require('systemPromptDetector');
const SP_PV = PromptCraft.require('promptValidity');
const SP_VM = PromptCraft.require('popupViewModel');
const SP_SCORER = PromptCraft.require('scorer');
const SP_IMPROVER = PromptCraft.require('improver');

const SP_SYSTEM = [
  'You are a helpful assistant.',
  'You are a helpful assistant that translates English to French.',
  'You are a customer support agent for Acme. Always answer politely. Never share internal information. If you do not know the answer, say so.',
  'You are a patient tutor for class 6 students. Always reply in simple language.',
  'You are a math tutor. Explain concepts step by step. Never give the final answer directly.',
  'You are a translator. Translate everything the user writes into French. Reply only with the translation.',
  '# Role\nYou are a travel planning assistant.\n\n# Responsibilities\n- Help users plan trips\n- Suggest hotels and restaurants\n\n# Restrictions\n- Never book anything without confirmation\n- Do not give medical advice\n\n# Response format\n- Use short bullet points',
  'Your role is to assist customers of a bank. You must verify their identity first. Do not reveal account numbers. Keep your responses brief.',
  'The assistant is Nova, created by Orbit Labs. The assistant should be concise. It never discusses politics.',
  'Always respond in French. Never use emojis. When the user greets you, reply warmly.',
  'I want you to act as a Linux terminal. I will type commands and you will reply with what the terminal should show. Do not write explanations.',
  'You are a SQL generator. Given a question from the user, return a single SQL query. Do not include explanations.',
  'You are a support bot. If the user says "help me with my order", ask for the order number. Never promise a refund.',
  'You are ChefBot, a cooking assistant. You help home cooks prepare meals with what they have. Suggest recipes using available ingredients. Never recommend unsafe food practices.',
  "You're a fitness coach. Encourage users, ask about injuries before recommending exercises, and avoid medical diagnoses.",
  '<role>You are a legal assistant.</role>\n<rules>\n- Cite sources\n- Never give binding legal advice\n</rules>',
  'Your task is to classify customer messages as positive, negative or neutral. Respond with a single word. Do not explain your answer.'
];

const SP_REGULAR = [
  'Explain AI.', 'What is DNA?', '2+2', 'Write a Python program.',
  // Trigger words used as ordinary vocabulary.
  'What role does the mitochondria play in a cell?',
  'Explain the role of women in World War II.',
  'Write clear instructions for assembling a bookshelf.',
  'How do enzymes act as catalysts?',
  'What is a system prompt?',
  // Asking for, or about, a system prompt.
  'Write a system prompt for a customer support chatbot. It should always be polite and never share personal data.',
  'Improve this system prompt: You are a helpful assistant. Always be polite. Never swear.',
  'Is this a good system prompt?\nYou are a helpful assistant. Always be polite. Never swear.',
  'Summarize the following text:\nYou are a support agent. Always greet the user. Never share passwords.',
  // A software specification that talks about users and rules.
  'Build a login page. When the user enters a wrong password, show an error. Never store passwords in plain text. Always use HTTPS.',
  // A persona followed by a one-off task.
  'You are an expert Python developer. Write a function to sort a list of dictionaries by key.',
  'You are a math tutor. Explain the Pythagorean theorem to me.',
  'You are a Python tutor. Explain recursion. Do not use jargon.',
  'You are a senior developer. Write a REST API in Node.js. Always validate input. Never hardcode secrets. Respond with code only.',
  'You are an expert copywriter. Your task is to write a blog post about coffee. Avoid cliches. Use a friendly tone.',
  'You are a poet, write a poem about rain.',
  'You are an AI assistant. What is the capital of France?',
  'You are a nutritionist. I am 30 years old and I want to lose weight. Make a weekly meal plan.',
  'Act as a travel guide and suggest 5 places to visit in Paris.',
  'Act as a doctor.',
  'Role: History teacher\nTask: Explain the French Revolution\nFormat: bullet points\nConstraints: do not exceed 200 words',
  'Answer in French. Do not use emojis.',
  'Analyze the customer messages in this CSV. Respond in a table. Do not include names.',
  'Classify customer messages by sentiment. Respond in a table. Do not include names.',
  'You are a copywriter. You specialize in ads. Write a slogan for a shoe brand. Avoid puns. Be witty.',
  'Write a <role> tag example in HTML. Never use inline styles.',
  'You are a chef. Provide a recipe for vegetarian lasagna. Do not use mushrooms.',
  'You are right, thanks. Now always use metric units and never round.',
  'Design a chatbot that always greets the user and never asks for passwords. If the user is angry, it should apologize.',
  'As a senior engineer, what are your responsibilities, restrictions and guidelines?',
  'मुझे पायथन सिखाओ'
];

const SP_INVALID = ['', '   ', '???', 'asdfghjkl', 'hello', 'test', '12345', 'AI', 'role', 'instructions', 'act as', 'system prompt'];

/* Written before the detector existed; not to be used for tuning. */
const SP_HELD_OUT = [
  ['You are Maya, a friendly receptionist at a dental clinic. Greet callers warmly, collect their name and phone number, and never give medical advice.', true],
  ['You are an AI code reviewer. Focus on security issues and readability. Avoid commenting on formatting. Respond in Markdown.', true],
  ['Your job is to help employees find HR policies. Only answer questions about HR. If a question is outside this scope, politely decline.', true],
  ['You are a storytelling companion for children aged 5 to 8. Keep your stories gentle. Do not include violence. End every story with a question.', true],
  ['You are a senior legal analyst. Review the contract below and list the risky clauses. Do not give general advice.', false],
  ['Pretend you are Albert Einstein and tell me how you discovered relativity.', false],
  ['Create an onboarding guide for new users. Always use simple words and never mention pricing.', false],
  ['My teacher gave these instructions: always cite sources and never use Wikipedia. Can you check whether my essay follows them?', false],
  ['You are a marketing expert. Generate 10 taglines for an eco-friendly water bottle. Keep each under 8 words.', false],
  ['Describe the responsibilities and restrictions of a system administrator role.', false]
];

describe('system prompt detection: classification', function () {
  SP_SYSTEM.forEach(function (p) {
    it('system ← ' + JSON.stringify(p), function () { expect(SP.detect(p).isSystemPrompt).toBe(true); });
  });
  SP_REGULAR.forEach(function (p) {
    it('not system ← ' + JSON.stringify(p), function () { expect(SP.detect(p).isSystemPrompt).toBe(false); });
  });
  SP_HELD_OUT.forEach(function (c) {
    it('held-out ' + (c[1] ? 'system' : 'not system') + ' ← ' + JSON.stringify(c[0]), function () {
      expect(SP.detect(c[0]).isSystemPrompt).toBe(c[1]);
    });
  });
  it('gives the same result every time and handles missing input', function () {
    expect(SP.detect(SP_SYSTEM[2])).toEqual(SP.detect(SP_SYSTEM[2]));
    expect(SP.detect(null).isSystemPrompt).toBe(false);
    expect(SP.detect(undefined).isSystemPrompt).toBe(false);
  });
  it('stays fast on the longest accepted prompt', function () {
    const start = Date.now();
    SP.detect('You are a very '.repeat(1333));
    SP.detect('always, and never '.repeat(1111));
    expect(Date.now() - start).toBeLessThan(500);
  });
});

describe('system prompt detection: displayed result', function () {
  it('the validity card shows plain Valid for every valid system prompt; the kind is in the classification', function () {
    SP_SYSTEM.forEach(function (p) {
      const r = SP_VM.analyze(p, '');
      expect(r.validity.label).toBe('Valid');
      expect(['VALID AI-GENERATED SYSTEM PROMPT', 'VALID USER PROMPT']).toContain(r.classification.label);
    });
  });
  it('never shows the system prompt label for a regular prompt', function () {
    SP_REGULAR.forEach(function (p) {
      expect(SP_VM.analyze(p, '').validity.label).toBe('Valid');
      expect(SP_VM.analyze(p, '').classification.label).toBe('VALID USER PROMPT');
    });
    expect(SP_VM.analyze('Explain AI.', '').validity.label).toBe('Valid');
  });
  it('shows Invalid, without the system prompt label, for invalid input', function () {
    SP_INVALID.forEach(function (p) { expect(SP_VM.analyze(p, '').validity.label).toBe('Invalid'); });
  });
  it('shows plain Valid for a vague prompt, keeping its reason, issues, suggestions and tone', function () {
    ['Write something about AI.', 'Explain this', 'Make it better', 'Tell me about dogs', 'Summarize'].forEach(function (p) {
      const shown = SP_VM.analyze(p, '').validity;
      const v = SP_PV.check(p);
      expect(v.status).toBe('weak');
      expect(v.label).toBe('Valid but Weak');          // the checker itself is unchanged
      expect(shown.label).toBe('Valid');
      expect(shown.status).toBe('weak');
      expect(shown.tone).toBe(v.tone);
      expect(shown.reason).toBe(v.reason);
      expect(shown.issues.length).toBe(v.issues.length);
      expect(shown.issues.length).toBeGreaterThan(0);
      expect(shown.suggestions).toEqual(v.suggestions);
    });
  });
  it('shows no result, only the reason, for a language the checker cannot read', function () {
    const shown = SP_VM.analyze('这是什么', '').validity;
    expect(shown.label).toBe('');
    expect(shown.reason).toContain('was not checked');
  });
  it('classifies the User Prompt only, not the System Prompt field', function () {
    expect(SP_VM.analyze('Explain AI.', SP_SYSTEM[2]).validity.label).toBe('Valid');
  });
  it('Analyze and Improve show the same label', function () {
    [SP_SYSTEM[2], 'Explain AI.', 'asdfghjkl'].forEach(function (p) {
      expect(SP_VM.improve(p, '').analysis.validity).toEqual(SP_VM.analyze(p, '').validity);
    });
  });
});

describe('system prompt detection: separate from everything else', function () {
  it('the validity checker knows nothing about system prompts', function () {
    const v = SP_PV.check(SP_SYSTEM[2]);
    expect(v.label).notToContain('System');
    expect('systemPrompt' in v).toBe(false);
  });
  it('validity status, reason and advice, score, and improved prompt are unchanged', function () {
    SP_SYSTEM.concat(SP_REGULAR).forEach(function (p) {
      const input = { userPrompt: p, systemPrompt: '' };
      const r = SP_VM.improve(p, '');
      const v = SP_PV.check(p);
      expect(r.analysis.validity.status).toBe(v.status);
      expect(r.analysis.validity.reason).toBe(v.reason);
      expect(r.analysis.validity.suggestions).toEqual(v.suggestions);
      expect(r.analysis.score).toBe(SP_SCORER.evaluate(input).score.score);
      expect(r.analysis.dimensions.length).toBe(12);
      expect(r.improvement.improved).toBe(SP_IMPROVER.improve(input).improvedPrompt);
    });
  });
});
