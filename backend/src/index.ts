import cron from "node-cron";
import { createApp } from "./app";
import { env } from "./config/env";
import { prisma } from "./lib/prisma";
import { checkDeadlineReminders } from "./lib/reminders";

const app = createApp();

async function start() {
  await prisma.$connect();
  app.listen(env.port, () => {
    console.log(`ProjectFlow API listening on http://localhost:${env.port}`);
  });

  cron.schedule("0 * * * *", () => {
    void checkDeadlineReminders().catch((error) => console.error("Reminder job failed", error));
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
