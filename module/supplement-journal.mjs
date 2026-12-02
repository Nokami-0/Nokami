const systemId = 'shini-no-sho-altered';

export const supplementBooks = [
  [
    "iburi",
    "Iburi Clan Revised"
  ],
  [
    "akagan",
    "Akagan Revised"
  ],
  [
    "kamizuru",
    "Kamizuru Clan Revised"
  ],
  [
    "kurama",
    "Kurama Clan Revised"
  ],
  [
    "deiton",
    "Deiton — Mud Release"
  ],
  [
    "namikaze",
    "Namikaze Clan Homebrew"
  ]
];

Hooks.once('ready', async () => {
  if (!game.user.isGM || (game.users.activeGM && game.users.activeGM.id !== game.user.id)) return;
  if (game.journal.some(entry => entry.getFlag(systemId, 'supplementJournal'))) return;

  try {
    await CONFIG.JournalEntry.documentClass.create({
      name: 'Shinobi no Sho — Clan and Hijutsu Supplements',
      ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER },
      flags: { [systemId]: { supplementJournal: true } },
      pages: supplementBooks.map(([slug, name], index) => ({
        name,
        type: 'pdf',
        src: `systems/${systemId}/assets/supplements/${slug}.pdf`,
        sort: (index + 1) * 100000
      }))
    });
  } catch (error) {
    console.error('Shinobi no Sho | Could not create supplement journal', error);
    ui.notifications.error('Could not create the Shinobi supplement journal. Reload to retry.');
  }
});
