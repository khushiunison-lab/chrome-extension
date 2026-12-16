PromptCraft.define('rules.category.image_generation', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const IMAGE_WORDS = [
    'image', 'images', 'picture', 'pictures', 'photo', 'photos', 'illustration', 'drawing', 'painting', 'art',
    'artwork', 'logo', 'poster', 'wallpaper', 'render', 'visual', 'graphic', 'banner', 'thumbnail', 'icon', 'hd',
    'high', 'quality', 'resolution', '4k', '8k', 'chitra', 'tasveer', 'tasvir',
    'चित्र', 'तस्वीर', 'इमेज', 'फोटो', 'ચિત્ર', 'ઇમેજ', 'ફોટો'
  ];
  const STYLE = [
    'photorealistic', 'realistic', 'photograph', 'photography', 'watercolor', 'watercolour', 'oil painting',
    'digital art', 'anime', 'cartoon', '3d', 'render', 'sketch', 'pencil', 'pixel art', 'minimalist', 'minimal',
    'vector', 'flat', 'cinematic', 'line art', 'comic', 'surreal', 'abstract', 'vintage', 'retro', 'low poly',
    'isometric', 'illustration style', 'style', 'impressionist', 'cyberpunk', 'steampunk', 'pop art', 'clay',
    'मिनिमल', 'कार्टून', 'કાર્ટૂન'
  ];
  const COMPOSITION = [
    'background', 'lighting', 'light', 'lights', 'neon', 'sunset', 'sunrise', 'night', 'golden hour', 'colors',
    'colours', 'color palette', 'colour palette', 'close-up', 'close up', 'wide', 'angle', 'view', 'aspect ratio',
    '16:9', '9:16', '1:1', '4:3', 'resolution', 'mood', 'atmosphere', 'foreground', 'setting', 'composition',
    'centered', 'portrait orientation', 'landscape orientation', 'shot', 'lens', 'depth of field', 'bokeh',
    'पृष्ठभूमि', 'रंग', 'પૃષ્ઠભૂમિ', 'રંગ'
  ];

  return [
    {
      id: 'IMG-SUBJECT',
      scope: 'category',
      categories: ['image_generation'],
      dimension: 'content',
      severity: 'high',
      description: 'An image is requested without describing what it should show.',
      detect: function (ctx) { return H.lacksSubject(ctx, IMAGE_WORDS.concat(STYLE)); },
      message: 'What the image should show is not described.',
      suggestion: 'Describe the main subject and what it is doing, for example "a red fox sleeping in the snow".',
      missing: 'image subject',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'IMG-STYLE',
      scope: 'category',
      categories: ['image_generation'],
      dimension: 'specificity',
      severity: 'medium',
      description: 'An image request does not specify a visual style or medium.',
      detect: function (ctx) { return !ctx.has(STYLE); },
      message: 'The visual style is not specified.',
      suggestion: 'Name a style or medium, for example photorealistic, watercolor, flat vector or 3D render.',
      missing: 'visual style'
    },
    {
      id: 'IMG-DETAILS',
      scope: 'category',
      categories: ['image_generation'],
      dimension: 'specificity',
      severity: 'low',
      description: 'A short image request gives no composition details (background, lighting, colours, framing).',
      appliesTo: function (ctx) { return ctx.features.wordCount < 12; },
      detect: function (ctx) { return !ctx.has(COMPOSITION); },
      message: 'Composition details are missing.',
      suggestion: 'Add the background, lighting, colours and framing, for example "soft morning light, close-up, pastel background".',
      missing: 'composition details'
    }
  ];
});
