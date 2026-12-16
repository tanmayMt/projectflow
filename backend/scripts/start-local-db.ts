import path from "path";
import EmbeddedPostgres from "embedded-postgres";

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: path.resolve(process.cwd(), "data/db"),
    user: "postgres",
    password: "postgres",
    port: 54329,
    persistent: true,
    // @ts-expect-error optional runtime flag on newer embedded-postgres versions
    autoRehydrateSymlinks: true,
  });

  try {
    await pg.initialise();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/already|exists|initdb/i.test(message)) {
      console.warn("Initialise warning:", message);
    }
  }

  await pg.start();
  try {
    await pg.createDatabase("projectflow");
  } catch {
    // database may already exist
  }
  console.log("Local PostgreSQL is running on postgresql://postgres:postgres@localhost:54329/projectflow");
  console.log("Keep this process running while using ProjectFlow locally.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
