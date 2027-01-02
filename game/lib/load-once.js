/** A script that is fetched once, when somebody first asks for it. When that fails, the next one who asks tries again. */
export function loadOnce(load) {
  let loading = null;
  return () =>
    (loading ||= load().catch(e => {
      loading = null;
      throw e;
    }));
}
