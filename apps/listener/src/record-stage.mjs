export function queueIdentity(entry) {
  if (!entry || entry.queueIndex == null || !entry.track?.id) {
    throw new Error('queue identity required');
  }
  return `${entry.queueIndex}:${entry.track.id}:${entry.track.disc || 1}`;
}

export function assertSingleOwner(owners) {
  if (!Array.isArray(owners) || owners.length !== 1) {
    throw new Error('duplicate media owners');
  }
  return owners[0];
}

export function createRecordSession() {
  let generation = 0;
  let inspected = null;
  let current = null;
  const playCalls = [];
  let renderCount = 0;

  function snapshot() {
    renderCount += 1;
    return {
      generation,
      inspected,
      current,
      playCalls: [...playCalls],
      renderCount
    };
  }

  function inspect(identity) {
    inspected = identity;
    return snapshot();
  }

  function play(identity, seenGeneration = generation) {
    if (seenGeneration !== generation) {
      return {accepted: false, reason: 'stale', ...snapshot()};
    }
    if (!identity) throw new Error('queue identity required');
    playCalls.push(identity);
    current = identity;
    return {accepted: true, identity, ...snapshot()};
  }

  function replaceQueue(nextCurrent = null) {
    generation += 1;
    inspected = null;
    current = nextCurrent;
    return snapshot();
  }

  return {inspect, play, replaceQueue, snapshot, generation: () => generation};
}

export function presentRows(entries, {currentIdentity = null, inspectedIdentity = null} = {}) {
  return entries.map(entry => {
    const identity = queueIdentity(entry);
    return {
      identity,
      title: entry.track.title,
      disc: entry.track.disc || 1,
      selected: identity === currentIdentity,
      inspected: identity === inspectedIdentity,
      playLabel: `Play ${entry.track.title}, disc ${entry.track.disc || 1}`,
      inspectLabel: `Inspect ${entry.track.title}, disc ${entry.track.disc || 1}`
    };
  });
}
