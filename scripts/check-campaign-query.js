const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const rows = await client.query(`
      SELECT
        mc.id,
        mc.name,
        (SELECT COUNT(*) FROM marketing_email_templates met WHERE met.campaign_id = mc.id) AS email_templates_count,
        (SELECT COUNT(*) FROM marketing_sms_templates mst WHERE mst.campaign_id = mc.id) AS sms_templates_count,
        (SELECT COUNT(*) FROM marketing_social_posts msp WHERE msp.campaign_id = mc.id) AS social_posts_count
      FROM marketing_campaigns mc
      ORDER BY mc."createdAt" DESC
      LIMIT 5
    `);

    console.log(JSON.stringify(rows.rows, null, 2));
  } finally {
    await client.end();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
