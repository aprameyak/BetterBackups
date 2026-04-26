// Picks the single account with the most free space that can fit fileSizeBytes.
export function selectAccount(accounts, fileSizeBytes = 0) {
  const eligible = accounts.filter(a => {
    if (a.needsReauth) return false;
    return ((a.totalBytes ?? 0) - (a.usedBytes ?? 0)) > fileSizeBytes;
  });

  if (!eligible.length) return null;

  return eligible.reduce((best, a) => {
    const bestFree = (best.totalBytes ?? 0) - (best.usedBytes ?? 0);
    const aFree = (a.totalBytes ?? 0) - (a.usedBytes ?? 0);
    return aFree > bestFree ? a : best;
  });
}

// Assigns each photo to an account, greedily using free space.
// Returns { assignments: [{photo, account}], unassigned: [photo] }.
export function distributeUploads(photos, accounts) {
  // Mutable free-space map so we don't over-commit a single account.
  const quota = {};
  for (const a of accounts) {
    quota[a.id] = { ...a, freeBytes: (a.totalBytes ?? 0) - (a.usedBytes ?? 0) };
  }

  const assignments = [];
  const unassigned = [];

  for (const photo of photos) {
    const size = photo.sizeBytes ?? 0;
    const best = Object.values(quota)
      .filter(a => !a.needsReauth && a.freeBytes > size)
      .sort((a, b) => b.freeBytes - a.freeBytes)[0];

    if (best) {
      quota[best.id].freeBytes -= size;
      assignments.push({ photo, account: best });
    } else {
      unassigned.push(photo);
    }
  }

  return { assignments, unassigned };
}
