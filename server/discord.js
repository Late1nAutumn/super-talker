const Discord = require("discord.js");
const interactionBot = require("./features/onInteraction/bot");
const deleteChaser = require("./features/deleteChaser");
const updateHarness = require("./features/updateHarness");
const database = require("./features/database");
const reactionRoles = require("./features/reactionRoles");
const Monitor = require("./monitor");

const WAKEUP_DURATION = 30 * 1000;
const MINUTES_PER_COUNT = WAKEUP_DURATION / 60 / 1000;

class Bot {
  constructor() {
    this.info = {
      // public values
      BOT_BIRTHDAY: null,
      WAKEUP_COUNT: 0,
    };
    this.monitor = new Monitor();

    const client = new Discord.Client({
      intents: ["GUILDS", "GUILD_MESSAGES", "GUILD_MESSAGE_REACTIONS"],
      // Events of messages from before the start; these have no author or text
      partials: ["MESSAGE", "REACTION", "USER"],
      allowedMentions: { parse: ["users"], repliedUser: true }, // no @everyone or roles
    });

    this.client = client;
    this.monitor.start(() => client.ws.ping);

    client.on("shardReady", () => this.monitor.onConnected());
    client.on("shardResume", () => this.monitor.onConnected());
    client.on("shardReconnecting", () => this.monitor.onDisconnected());
    // discord.js will not reconnect after either of these
    client.on("shardDisconnect", (event) =>
      this.exitOnFailure("Discord connection closed", event)
    );
    client.on("invalidated", () =>
      this.exitOnFailure("Discord session invalidated")
    );
    client.on("error", (error) =>
      console.error("Discord client error: " + error.name)
    );

    client.on("ready", () => {
      this.info.BOT_BIRTHDAY = new Date();
      console.log("Discord bot login successful!");
      client.guilds.cache.forEach(async (guild) => {
        await database.start(guild, client, this);
        await reactionRoles.start(guild, client, this);
      });

      if (process.env.PORT)
        // while not in dev
        setInterval(() => {
          // prevent heroku sleeping
          console.log(
            "Waking minutes: " + this.info.WAKEUP_COUNT * MINUTES_PER_COUNT
          );
          this.info.WAKEUP_COUNT++;
        }, WAKEUP_DURATION);
    });

    client.on("guildCreate", (guild) => database.start(guild, client, this));

    client.on("interactionCreate", (interaction) =>
      interactionBot.handle(interaction, client, this)
    );

    client.on("messageDelete", (MSG) => {
      this.onMessageDeleted(MSG);
      deleteChaser(MSG, client, this);
    });

    client.on("messageDeleteBulk", (messages) =>
      messages.forEach((MSG) => this.onMessageDeleted(MSG))
    );

    client.on("channelDelete", (channel) => {
      database.onChannelDeleted(channel);
      reactionRoles.onChannelDeleted(channel, client, this);
    });

    client.on("guildDelete", (guild) => {
      database.onGuildLeft(guild);
      reactionRoles.onGuildLeft(guild);
    });

    client.on("messageReactionAdd", (reaction, user) =>
      reactionRoles.onReaction(reaction, user, true, client, this)
    );

    client.on("messageReactionRemove", (reaction, user) =>
      reactionRoles.onReaction(reaction, user, false, client, this)
    );

    client.on("messageUpdate", (oldMSG, newMSG) =>
      updateHarness(oldMSG, newMSG, client, this)
    );

    client
      .login(process.env.DISCORD_TOKEN)
      .catch((error) => this.exitOnFailure("Discord login failed", error));
  }

  onMessageDeleted(MSG) {
    database.onMessageDeleted(MSG, this.client, this);
    reactionRoles.onMessageDeleted(MSG, this.client, this);
  }

  exitOnFailure(message, error) {
    this.monitor.fail(message, error);
    process.exit(1);
  }

  stop() {
    this.monitor.stop();
    this.client.destroy();
  }
}

module.exports = Bot;
