// Names of the shop people (staff or admins) who wrote in a chat, in the order they first replied
export function shopNames(thread) {
  return [...new Set(thread.filter((m) => m.from === 'shop').map((m) => m.senderName || 'Threadelle'))];
}

// "Levi Ackerman", "Levi Ackerman and Hange Zoe", or the team when nobody has replied yet
export function talkingTo(thread) {
  const names = shopNames(thread);
  if (names.length === 0) return 'Threadelle team';
  if (names.length <= 2) return names.join(' and ');
  return names[0] + ', ' + names[1] + ' and ' + (names.length - 2) + ' more';
}
