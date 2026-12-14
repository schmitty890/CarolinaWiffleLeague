// Shared category metadata for news posts. Source of truth for the category
// enum (must match the server's News model) plus display label + badge classes.
// Imported by AdminNews and the public News page so labels/colors stay in sync.

export const NEWS_CATEGORIES = [
  { value: 'announcement', label: 'Announcement', badge: 'bg-gray-200 text-gray-700' },
  { value: 'game_recap', label: 'Game Recap', badge: 'bg-blue-600 text-white' },
  { value: 'schedule', label: 'Schedule', badge: 'bg-yellow-500 text-white' },
  { value: 'roster_move', label: 'Roster Move', badge: 'bg-green-600 text-white' },
  { value: 'alert', label: 'Alert', badge: 'bg-cwl-red text-white' },
  { value: 'rule_update', label: 'Rule Update', badge: 'bg-cwl-navy text-white' },
];

const CATEGORY_BY_VALUE = NEWS_CATEGORIES.reduce((acc, c) => {
  acc[c.value] = c;
  return acc;
}, {});

export function categoryLabel(value) {
  return CATEGORY_BY_VALUE[value]?.label || 'Announcement';
}

export function categoryBadgeClasses(value) {
  return CATEGORY_BY_VALUE[value]?.badge || CATEGORY_BY_VALUE.announcement.badge;
}
