const { Client } = require('pg');

async function hasColumn(client, table, column) {
  const r = await client.query(
    `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2 LIMIT 1`,
    [table, column]
  );
  return r.rowCount > 0;
}

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const tables = ['marketing_email_templates', 'marketing_sms_templates', 'marketing_social_posts'];

    for (const table of tables) {
      await client.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS campaign_id BIGINT`);

      const hasLegacy = await hasColumn(client, table, 'campaignId');
      if (hasLegacy) {
        await client.query(`UPDATE ${table} SET campaign_id = COALESCE(campaign_id, \"campaignId\")`);
      }

      const count = await client.query(`SELECT COUNT(*)::int AS c FROM ${table} WHERE campaign_id IS NULL`);
      console.log(`${table}: null campaign_id rows = ${count.rows[0].c}`);
    }

    const columns = await client.query(
      `SELECT table_name, column_name
       FROM information_schema.columns
       WHERE table_name IN ('marketing_email_templates','marketing_sms_templates','marketing_social_posts')
         AND column_name IN ('campaign_id','campaignId')
       ORDER BY table_name, column_name`
    );

    console.log(JSON.stringify({ columns: columns.rows }, null, 2));
  } finally {
    await client.end();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
