// The demo's data adapter: simulated data, in this tab's memory only. Nothing is sent or stored.
//
// It is the seam where a real service could come later (an API in front of the institute's systems)
// without changing the session, the rules or the views. The contract is small:
//
//   read     load()                  -> Promise<{ profile, spaces, activities }>
//            spaces: [{ id, name, purpose, status: "available" | "preview", href, pageName, activities }]
//   actions  recordAttempt(attempt)  -> Promise<entry>
//            attempt: { activityId, operator, passed, total, solved }
//            entry:   attempt + { n (attempt number), at (time), kind: "demonstration" }
//            reset()                 -> Promise<void>   (forgets the attempts)
//   events   none yet; a service could tell the session about new feedback from a mentor.
//
// The simulated adapter reads the catalog inlined in the page by _build/build.py (_build/demo.json and
// _build/campus.json).

export function createMockAdapter(catalog) {
  let entries = [];
  return {
    async load() {
      const spaces = catalog.campus.spaces.map((s) => ({
        id: s.id,
        name: s.name.en,
        href: s.href,
        pageName: s.pageName,
        ...catalog.demo.spaces[s.id],
        activities: catalog.demo.spaces[s.id].activities || [],
      }));
      return { profile: catalog.demo.profile, spaces, activities: catalog.demo.activities, label: catalog.demo.label };
    },
    async recordAttempt(attempt) {
      const entry = { ...attempt, n: entries.length + 1, at: new Date(), kind: "demonstration" };
      entries = [...entries, entry];
      return entry;
    },
    async reset() {
      entries = [];
    },
  };
}
