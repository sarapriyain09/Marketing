const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const campaign = await client.query(
      'SELECT id, name FROM marketing_campaigns WHERE name = $1 ORDER BY id DESC LIMIT 1',
      ['Velynxia AI Media Launch']
    );

    if (campaign.rowCount === 0) {
      throw new Error('Campaign not found: Velynxia AI Media Launch');
    }

    const campaignId = campaign.rows[0].id;

    const inserted = await client.query(
      `INSERT INTO marketing_campaign_tasks
        (campaign_id, task_name, assigned_to, due_date, status, created_at, updated_at)
       VALUES
        ($1, $2, $3, CURRENT_DATE + INTERVAL '2 days', $4, NOW(), NOW())
       RETURNING id, campaign_id, task_name, assigned_to, due_date, status`,
      [campaignId, 'Prepare launch demo follow-up sequence', 'Campaign Ops', 'Pending']
    );

    const total = await client.query(
      'SELECT COUNT(*)::int AS c FROM marketing_campaign_tasks WHERE campaign_id = $1',
      [campaignId]
    );

    console.log(
      JSON.stringify(
        {
          createdTask: inserted.rows[0],
          campaignTaskCount: total.rows[0].c,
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
