PromptCraft.define('rules.category.data_analysis', function () {
  'use strict';

  const DATA_DESCRIPTION = [
    'column*', 'field*', 'rows', 'contains', 'containing', 'records', 'table with', 'sheet with', 'variables',
    'attached', 'uploaded', 'with the following', 'schema', 'कॉलम', 'કૉલમ', 'કોલમ'
  ];
  const DATA_TASK = ['data', 'dataset*', 'csv', 'spreadsheet*', 'excel', 'statistic*', 'survey*', 'analyze', 'analyse', 'sql', 'डेटा', 'ડેટા'];
  const GOAL_CUES = [
    'trend*', 'pattern*', 'insight*', 'compar*', 'correlat*', 'predict*', 'forecast*', 'identify', 'find', 'which',
    'why', 'growth', 'decline', 'outlier*', 'segment*', 'distribution', 'average', 'mean', 'median', 'statistic*',
    'summary', 'summar*', 'key metrics', 'top', 'bottom', 'best', 'worst', 'performance', 'relationship', 'impact',
    'chart', 'graph', 'plot', 'visuali*', 'pivot', 'calculate', 'total', 'by region', 'by month', 'by quarter',
    'per', 'rate', 'rank*', 'standard deviation', 'test', 'hypothesis', 'kpi*', 'dashboard', 'monitor*', 'track*',
    'रुझान', 'तुलना', 'औसत', 'વલણ', 'સરખામણી', 'સરેરાશ'
  ];

  return [
    {
      id: 'DATA-DATASET',
      scope: 'category',
      categories: ['data_analysis'],
      applyWhenSecondary: true,
      dimension: 'content',
      severity: 'high',
      description: 'A data task neither includes the data nor describes its structure.',
      // As a secondary category (one word such as "dashboard" or "KPIs" in a
      // longer request), the task needs data only if the prompt talks about data.
      appliesTo: function (ctx) { return ctx.category.primary === 'data_analysis' || ctx.has(DATA_TASK); },
      detect: function (ctx) { return !ctx.features.hasAttachedContent && !ctx.has(DATA_DESCRIPTION); },
      message: 'The data is not included or described.',
      suggestion: 'Paste a sample of the data or list its columns (names and types) and roughly how many rows it has.',
      missing: 'dataset / data description',
      supersedes: ['U-DANGLING-REFERENCE', 'U-TOO-SHORT']
    },
    {
      id: 'DATA-GOAL',
      scope: 'category',
      categories: ['data_analysis'],
      dimension: 'objective',
      severity: 'medium',
      description: 'A data task does not say what question the analysis should answer.',
      detect: function (ctx) { return !ctx.has(GOAL_CUES); },
      message: 'The goal of the analysis is not stated.',
      suggestion: 'Say what you want to learn, for example trends over time, comparisons between groups or the drivers of a metric.',
      missing: 'analysis goal'
    }
  ];
});
