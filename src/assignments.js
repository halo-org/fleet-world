import { button, node } from './ui.js';
import { request, title } from './fleet.js';

export function pastAssignments(id, from) {
  const path = `/agents?parent=${id}&state=ended&direction=backward&limit=24`;
  return from ? path + '&from=' + encodeURIComponent(from) : path;
}

export function crewView({ fleet, lead, signal, section, demo, inspect, card, warn, meet }) {
  const id = lead.id,
    live = node('div', null, 'list'),
    past = node('div', null, 'list'),
    more = button('Earlier assignments', load),
    search = node('input');
  const visit = button('✧  Meet past crew', () => meet(id));
  search.type = 'search';
  search.placeholder = 'Search loaded assignments';
  search.ariaLabel = search.placeholder;
  section.append(
    button('‹ ' + title(lead), () => inspect(id)),
    live,
    node('h3', 'Past assignments'),
    visit,
    search,
    past,
    more,
  );
  let loading = false,
    error = false,
    next;
  function refresh() {
    if (signal.aborted) return;
    const boss = fleet.agents.get(lead.parent?.agent);
    const reports = [...fleet.agents.values()]
      .filter((b) => b.parent?.agent === id)
      .sort((a, b) => b.since - a.since);
    const active = reports.filter((b) => b.state !== 'ended'),
      ended = reports.filter((b) => b.state === 'ended');
    live.replaceChildren();
    if (boss) live.append(node('small', 'Reports to'), card(boss));
    if (active.length) live.append(node('small', 'Direct reports'), ...active.map(card));
    visit.hidden = !meet || !ended.length;
    search.hidden = !search.value && ended.length < 6;
    const match = search.value.toLowerCase();
    past.replaceChildren(
      ...ended.filter((b) => `${title(b)} ${b.role}`.toLowerCase().includes(match)).map(card),
    );
    if (!past.childElementCount && !loading && !error)
      past.append(
        node('p', match ? 'No matches on these pages.' : 'No past assignments.', 'muted'),
      );
    more.hidden = demo || next === null;
    more.disabled = loading;
    more.textContent = loading ? 'Loading…' : error ? 'Retry' : 'Earlier assignments';
  }
  async function load() {
    loading = true;
    refresh();
    try {
      const { data } = await request(pastAssignments(id, next), { signal });
      if (signal.aborted) return;
      next = data.next ?? null;
      fleet.apply(data);
      error = false;
    } catch (e) {
      error = true;
      if (!signal.aborted) warn(e);
    } finally {
      loading = false;
      refresh();
    }
  }
  search.oninput = refresh;
  if (!demo) {
    load();
    fleet.scan(`parent=${id}&state=live`, signal).catch((e) => {
      if (!signal.aborted) warn(e);
    });
  }
  refresh();
  return refresh;
}
