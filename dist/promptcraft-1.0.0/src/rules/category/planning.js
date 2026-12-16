PromptCraft.define('rules.category.planning', function (require) {
  'use strict';
  const H = require('ruleHelpers');

  const PLAN_WORDS = [
    'plan', 'plans', 'planning', 'schedule', 'timetable', 'routine', 'itinerary', 'roadmap', 'agenda', 'list',
    'to-do', 'todo', 'checklist', 'timeline', 'organize', 'organise', 'detailed',
    'योजना', 'प्लान', 'યોજના', 'પ્લાન', 'yojana'
  ];
  const RESOURCE_CUES = [
    'budget', 'cost', 'afford', 'cheap', 'luxury', 'hours', 'hour', 'available', 'free time', 'level', 'beginner',
    'intermediate', 'advanced', 'equipment', 'gym', 'at home', 'vegetarian', 'vegan', 'prefer*', 'people', 'guests',
    'members', 'kids', 'family', 'solo', 'couple', 'i have', 'i can', 'i work', 'my current',
    'बजट', 'घंटे', 'બજેટ', 'કલાક'
  ];
  const MONEY = /[₹$€£]\s*\d|\d+\s*(k|rs|rupees|inr|usd|dollars|lakh|lakhs)\b/;

  function constraintHint(ctx) {
    if (ctx.has(['trip', 'travel', 'vacation', 'tour', 'holiday', 'itinerary', 'यात्रा', 'પ્રવાસ'])) return 'budget, travel style and who is travelling';
    if (ctx.has(['study', 'exam', 'exams', 'learn', 'course', 'syllabus'])) return 'hours available per day and your current level';
    if (ctx.has(['workout', 'fitness', 'gym', 'exercise', 'diet', 'meal'])) return 'fitness level, equipment and dietary preferences';
    if (ctx.has(['party', 'event', 'wedding', 'birthday'])) return 'number of guests, budget and venue';
    return 'budget, time available and any fixed commitments';
  }

  return [
    {
      id: 'PLAN-GOAL',
      scope: 'category',
      categories: ['planning'],
      dimension: 'objective',
      severity: 'high',
      description: 'A plan is requested without saying what it is for.',
      detect: function (ctx) { return H.lacksSubject(ctx, PLAN_WORDS); },
      message: 'It is not clear what the plan is for.',
      suggestion: 'State the goal of the plan, for example "prepare for the GATE exam" or "a family trip to Goa".',
      missing: 'plan goal',
      supersedes: ['U-TOO-SHORT']
    },
    {
      id: 'PLAN-TIMEFRAME',
      scope: 'category',
      categories: ['planning'],
      dimension: 'constraints',
      severity: 'medium',
      description: 'A plan is requested without a duration, dates or deadline.',
      detect: function (ctx) { return !ctx.satisfied('hasTimeframe'); },
      message: 'The duration or dates of the plan are not given.',
      suggestion: 'Give the duration or dates, for example "for 4 weeks", "from 1 to 5 March" or "by the end of June".',
      missing: 'timeframe'
    },
    {
      id: 'PLAN-CONSTRAINTS',
      scope: 'category',
      categories: ['planning'],
      dimension: 'constraints',
      severity: 'low',
      description: 'A plan is requested without constraints such as budget, available time or level.',
      detect: function (ctx) {
        return !ctx.satisfied('hasConstraint') && !ctx.has(RESOURCE_CUES) && !H.anyPattern(ctx.prepared, [MONEY]);
      },
      message: 'Constraints for the plan are not mentioned.',
      suggestion: function (ctx) { return 'Mention the constraints that matter, such as ' + constraintHint(ctx) + '.'; },
      missing: 'constraints'
    }
  ];
});
