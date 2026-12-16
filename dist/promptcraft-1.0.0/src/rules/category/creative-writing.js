PromptCraft.define('rules.category.creative_writing', function (require) {
  'use strict';
  const H = require('ruleHelpers');
  const L = require('lexicon');

  const FORM_WORDS = [
    'story', 'stories', 'poem', 'poems', 'poetry', 'tale', 'fairy', 'novel', 'fiction', 'lyrics', 'song', 'songs',
    'haiku', 'limerick', 'sonnet', 'verse', 'rhyme', 'rhyming', 'bedtime', 'joke', 'jokes', 'riddle', 'screenplay',
    'script', 'shayari', 'ghazal', 'gazal', 'year', 'old',
    'कहानी', 'कविता', 'शायरी', 'गीत', 'વાર્તા', 'કવિતા', 'ગીત', 'kahani', 'kavita', 'varta', 'geet'
  ].concat(L.AUDIENCE);
  const GENRE = [
    'fantasy', 'sci-fi', 'science fiction', 'horror', 'romance', 'romantic', 'mystery', 'comedy', 'comedic', 'funny',
    'sad', 'thriller', 'adventure', 'rhyming', 'rhyme', 'free verse', 'haiku', 'sonnet', 'limerick', 'ballad',
    "children's", 'bedtime', 'dark', 'happy', 'emotional', 'inspirational', 'epic', 'fairy tale', 'fable',
    'mythological', 'historical', 'detective', 'suspense', 'humorous', 'lighthearted', 'whimsical', 'spooky', 'style of',
    'दुखद', 'मजेदार', 'प्रेरक', 'रोमांटिक', 'डरावनी', 'રમૂજી', 'દુઃખદ', 'ડરામણી', 'પ્રેરણાદાયી'
  ];
  const FIXED_SIZE = ['haiku', 'limerick', 'sonnet', 'joke', 'riddle', 'couplet', 'one-liner', 'tweet', 'shayari'];

  return [
    {
      id: 'CREATIVE-SUBJECT',
      scope: 'category',
      categories: ['creative_writing'],
      dimension: 'content',
      severity: 'medium',
      description: 'A creative piece is requested without a subject, theme or premise.',
      detect: function (ctx) { return H.lacksSubject(ctx, FORM_WORDS); },
      message: 'The subject or theme of the piece is not given.',
      suggestion: 'Give a subject, theme or premise (for example "a lonely robot who learns to paint").',
      missing: 'subject / theme',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'CREATIVE-STYLE',
      scope: 'category',
      categories: ['creative_writing'],
      dimension: 'instructions',
      severity: 'low',
      description: 'A creative piece is requested without a genre, mood or tone.',
      detect: function (ctx) { return !ctx.satisfied('hasTone') && !ctx.has(GENRE); },
      message: 'The genre, mood or tone is not specified.',
      suggestion: 'Mention the mood or genre, for example funny, heartwarming, suspenseful or rhyming.',
      missing: 'genre / tone'
    },
    {
      id: 'CREATIVE-LENGTH',
      scope: 'category',
      categories: ['creative_writing'],
      dimension: 'constraints',
      severity: 'low',
      description: 'A creative piece with no fixed form is requested without a length.',
      appliesTo: function (ctx) { return !ctx.has(FIXED_SIZE); },
      detect: function (ctx) { return !ctx.satisfied('hasLength'); },
      message: 'No length is given.',
      suggestion: 'Give a length, for example "about 500 words" or "4 stanzas".',
      missing: 'length'
    }
  ];
});
