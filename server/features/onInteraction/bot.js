const rollCommand = require("./rollCommand");

const COMMANDS = [rollCommand];

module.exports = {
  definitions: COMMANDS.map((command) => command.definition),

  handle: (interaction, client, bot) => {
    if (!interaction.isCommand()) return;
    COMMANDS.find(
      (command) => command.definition.name === interaction.commandName
    )?.run(interaction, client, bot);
  },
};
