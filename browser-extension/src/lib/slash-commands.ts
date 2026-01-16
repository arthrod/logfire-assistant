export interface SlashCommand {
  id: string;
  command: string;
  label: string;
  description: string;
  category: 'quick' | 'analysis' | 'tools' | 'settings' | 'custom';
  icon: string;
  prompt: string;
  isBuiltin?: boolean;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  // Quick Actions - common queries
  {
    id: 'errors',
    command: '/errors',
    label: 'Show errors',
    description: 'Errors from last hour grouped by endpoint',
    category: 'quick',
    icon: 'AlertCircle',
    prompt:
      'Show me all errors from the last hour, grouped by endpoint. Include error counts and the most recent error message for each.',
    isBuiltin: true,
  },
  {
    id: 'slow',
    command: '/slow',
    label: 'Slowest requests',
    description: 'Find the 10 slowest requests',
    category: 'quick',
    icon: 'Timer',
    prompt:
      'Find the 10 slowest requests from the last hour. Show the endpoint, duration, and trace_id for each.',
    isBuiltin: true,
  },
  {
    id: 'recent',
    command: '/recent',
    label: 'Recent activity',
    description: 'Overview of recent traces',
    category: 'quick',
    icon: 'Clock',
    prompt:
      'Give me an overview of the most recent activity. Show the last 10 traces with their status, duration, and any errors.',
    isBuiltin: true,
  },

  // Analysis - deeper insights
  {
    id: 'performance',
    command: '/performance',
    label: 'Performance analysis',
    description: 'P50, P95, P99 latency by endpoint',
    category: 'analysis',
    icon: 'Zap',
    prompt:
      'Analyze the performance of all endpoints from the last 24 hours. Show P50, P95, and P99 latency for each endpoint, sorted by P95 descending.',
    isBuiltin: true,
  },
  {
    id: 'costs',
    command: '/costs',
    label: 'Token costs',
    description: 'Token usage and cost breakdown',
    category: 'analysis',
    icon: 'Coins',
    prompt:
      'Give me a breakdown of token usage and estimated costs from the last 24 hours. Group by model and show input vs output tokens.',
    isBuiltin: true,
  },
  {
    id: 'trends',
    command: '/trends',
    label: 'Error trends',
    description: 'How errors changed over time',
    category: 'analysis',
    icon: 'TrendingUp',
    prompt:
      'Analyze error trends over the last 24 hours. Show how the error rate changed hour by hour and identify any spikes or patterns.',
    isBuiltin: true,
  },
  {
    id: 'compare',
    command: '/compare',
    label: 'Compare periods',
    description: 'Compare metrics between time periods',
    category: 'analysis',
    icon: 'ArrowLeftRight',
    prompt:
      'Compare the last hour with the previous hour. Show changes in error rate, average latency, and request count.',
    isBuiltin: true,
  },

  // Tools - actions
  {
    id: 'chart',
    command: '/chart',
    label: 'Create chart',
    description: 'Visualize data with a chart',
    category: 'tools',
    icon: 'BarChart3',
    prompt: 'Create a chart showing ',
    isBuiltin: true,
  },
  {
    id: 'export',
    command: '/export',
    label: 'Export data',
    description: 'Export results to CSV format',
    category: 'tools',
    icon: 'Download',
    prompt: 'Export the following data to CSV format: ',
    isBuiltin: true,
  },
  {
    id: 'summary',
    command: '/summary',
    label: 'Daily summary',
    description: 'Generate a summary report',
    category: 'tools',
    icon: 'FileText',
    prompt:
      'Generate a comprehensive summary report for the last 24 hours including: total requests, error rate, average latency, top endpoints, and any notable issues.',
    isBuiltin: true,
  },

  // Settings - quick access
  {
    id: 'help',
    command: '/help',
    label: 'Help',
    description: 'What can AI do?',
    category: 'settings',
    icon: 'HelpCircle',
    prompt: 'What can you help me with? List your main capabilities for analyzing Logfire data.',
    isBuiltin: true,
  },
];

export function filterCommands(
  query: string,
  commands: SlashCommand[] = SLASH_COMMANDS
): SlashCommand[] {
  const normalizedQuery = query.toLowerCase().replace(/^\//, '');

  if (!normalizedQuery) {
    return commands;
  }

  return commands.filter(
    (cmd) =>
      cmd.command.toLowerCase().includes(normalizedQuery) ||
      cmd.label.toLowerCase().includes(normalizedQuery) ||
      cmd.description.toLowerCase().includes(normalizedQuery)
  );
}

export function getCommandsByCategory(
  commands: SlashCommand[] = SLASH_COMMANDS
): Record<string, SlashCommand[]> {
  const grouped: Record<string, SlashCommand[]> = {};

  for (const cmd of commands) {
    if (!grouped[cmd.category]) {
      grouped[cmd.category] = [];
    }
    grouped[cmd.category].push(cmd);
  }

  return grouped;
}

export const CATEGORY_INFO: Record<string, { name: string; order: number }> = {
  custom: { name: 'Custom', order: 0 },
  quick: { name: 'Quick Actions', order: 1 },
  analysis: { name: 'Analysis', order: 2 },
  tools: { name: 'Tools', order: 3 },
  settings: { name: 'Settings', order: 4 },
};
