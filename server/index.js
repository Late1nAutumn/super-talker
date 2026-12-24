const path = require("path");

const Discord = require("./discord");

// Heroku needs a web server and sets PORT; other hosts open no port
if (process.env.PORT) {
  const express = require("express");
  const port = process.env.PORT;

  const app = express();
  app.use("/", express.static(path.join(__dirname, "../client/dist")));
  app.listen(port, () => console.log("server online:" + port));
}

const STalker = new Discord();

for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    STalker.stop();
    process.exit(0);
  });
