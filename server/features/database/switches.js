const { readableChannel } = require("./inspect");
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
  const channel = await readableChannel(guild, client);
  if (channel) await readSettings(channel, client);
  else remember(guild.id, {}); // no channel, so nothing was turned off
};

module.exports = { isOn, setSwitch, loadSettings };
