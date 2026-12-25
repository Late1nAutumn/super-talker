/** Runs the tasks of one key one by one, and forgets a key once it is idle. */
const createQueue = () => {
  const last = new Map();
  return (key, task) => {
    const result = (last.get(key) ?? Promise.resolve()).then(task);
    const settled = result
      .catch(() => {})
      .then(() => {
        if (last.get(key) === settled) last.delete(key);
      });
    last.set(key, settled);
    return result;
  };
};

module.exports = { createQueue };
