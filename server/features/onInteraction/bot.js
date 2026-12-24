const { DATABASE } = require("../../constants");
const { handleButton } = require("../database");
const rollCommand = require("./rollCommand");
const setupCommand = require("./setupCommand");

const COMMANDS = [rollCommand, setupCommand];

module.exports = {
  definitions: COMMANDS.map((command) => command.definition),

  handle: (interaction, client, bot) => {
    if (
      interaction.isButton() &&
      interaction.customId.startsWith(DATABASE.BUTTON_PREFIX + ":")
    ) {
      handleButton(interaction, client, bot);
      return;
    }

    if (!interaction.isCommand()) return;
    COMMANDS.find(
      (command) => command.definition.name === interaction.commandName
    )?.run(interaction, client, bot);
  },
};
