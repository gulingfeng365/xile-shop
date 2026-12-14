/* Adapters between the deep NPC/interior event bus and the shared world cache. */
(() => {
  'use strict';
  const world = window.XileWorldState;
  if (!world || window.XileWorldStateBridge) return;

  const topicFor = intent => ({
    place: 'directions', work: 'work', help: 'work', memory: 'personal',
    needs: 'personal', farewell: 'personal', chat: 'community'
  }[intent] || 'community');
  const outcomeFor = detail => {
    if (detail.event === 'quest') return detail.ok === false ? 'declined' : 'scheduled';
    if (detail.intent === 'farewell') return 'farewell';
    if (detail.event === 'begin') return 'greeting';
    if (detail.intent === 'help') return 'helped';
    return 'observed';
  };

  function npcInteraction(detail = {}) {
    const id = detail.uid || detail.npcId;
    if (!id) return null;
    const profile = detail.state?.npc || detail.npc;
    // Register the authored profile on first contact. Later interactions keep
    // the stable record and only update semantic relationship fields.
    world.ensureNpc({
      id,
      name: profile?.name,
      role: profile?.role,
      district: detail.district || detail.place || 'ginkgo-road'
    });
    const intent = detail.intent || detail.reason;
    const delta = detail.event === 'quest' ? 3 : detail.event === 'begin' ? 1 : 1;
    return world.recordNpcInteraction(id, {
      topic: topicFor(intent), outcome: outcomeFor(detail), delta
    });
  }

  function buildingEntered(detail = {}) {
    const source = detail.buildingId || detail.id || detail.place?.id || detail.place?.url;
    if (!source) return null;
    const place = detail.place || {};
    const building = world.ensureBuilding({
      id: source,
      name: place.name,
      type: place.kind,
      district: place.south ? 'ginkgo-south' : 'ginkgo-road',
      interior: place.lotId ? `${place.lotId}-interior` : undefined
    });
    return world.enterBuilding(building.id);
  }

  const onNpc = event => npcInteraction(event.detail);
  const onBuilding = event => buildingEntered(event.detail);
  window.addEventListener('xile:npc-interaction', onNpc);
  window.addEventListener('xile:building-entered', onBuilding);
  window.XileWorldStateBridge = Object.freeze({npcInteraction, buildingEntered});
})();
