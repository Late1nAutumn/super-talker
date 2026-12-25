const { DATABASE } = require("../../constants");
const { inspect } = require("./inspect");
const {
  readSettings,
  saveSettings,
  remember,
  knownSettings,
} = require("./settings");

/** Features are on unless the owner turned them off. */
const isOn = (settings, feature) => settings.features?.[feature] !== false;

const setSwitch = async (databaseChannel, client, feature, on) => {
  const settings = await readSettings(databaseChannel, client);
  await saveSettings(databaseChannel, client, {
    ...settings,
    features: { ...settings.features, [feature]: on },
  });
};

/** Reads the settings of a server into memory, if they are not there yet. */
const loadSettings = async (guild, client) => {
  if (knownSettings(guild.id)) return;
  const { channel, status } = await inspect(guild, client);
  if (!channel || status === DATABASE.STATUS.FOREIGN) {
    remember(guild.id, {}); // no channel, so nothing was turned off
    return;
  }
  // Without these Discord may answer with an empty list, not with an error
  const canRead = channel
    .permissionsFor(guild.members.me)
    .has(["VIEW_CHANNEL", "READ_MESSAGE_HISTORY"]);
  if (!canRead)
    throw Object.assign(new Error("cannot read the settings"), {
      code: "MISSING_PERMISSIONS",
    });
  await readSettings(channel, client);
};

module.exports = { isOn, setSwitch, loadSettings };
