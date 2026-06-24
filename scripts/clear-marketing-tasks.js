const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const before = await client.query('SELECT COUNT(*)::int AS c FROM marketing_campaign_tasks');
    await client.query('DELETE FROM marketing_campaign_tasks');
    const after = await client.query('SELECT COUNT(*)::int AS c FROM marketing_campaign_tasks');

    console.log(
      JSON.stringify(
        {
          beforeTasks: before.rows[0].c,
          afterTasks: after.rows[0].c,
        },
        null,
        2
      )
    );
  } finally {
    await client.end();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
