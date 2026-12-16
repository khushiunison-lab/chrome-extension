/* The prompt categories PromptCraft recognises. "mixed" is not a category of
 * its own: a prompt is mixed when it has a primary category plus secondary ones. */
PromptCraft.define('categories', function () {
  'use strict';

  const LIST = [
    { id: 'coding', label: 'Coding' },
    { id: 'education', label: 'Education' },
    { id: 'writing', label: 'Writing' },
    { id: 'research', label: 'Research' },
    { id: 'data_analysis', label: 'Data Analysis' },
    { id: 'business', label: 'Business' },
    { id: 'email', label: 'Email' },
    { id: 'translation', label: 'Translation' },
    { id: 'summarization', label: 'Summarization' },
    { id: 'creative_writing', label: 'Creative Writing' },
    { id: 'mathematics', label: 'Mathematics' },
    { id: 'technical_documentation', label: 'Technical Documentation' },
    { id: 'general_question', label: 'General Question' },
    { id: 'planning', label: 'Planning' },
    { id: 'image_generation', label: 'Image Generation' },
    { id: 'other', label: 'Other' }
  ];

  const IDS = LIST.map(function (c) { return c.id; });
  const LABELS = {};
  LIST.forEach(function (c) { LABELS[c.id] = c.label; });

  function isValid(id) {
    return IDS.indexOf(id) !== -1;
  }

  return { LIST: LIST, IDS: IDS, LABELS: LABELS, isValid: isValid };
});
