import bcrypt from "bcryptjs";
import { config } from "./config";
import { query, pool } from "./db";

async function seed() {
  const userCount = await query<{ count: string }>("SELECT COUNT(*)::text AS count FROM users");
  if (Number(userCount.rows[0].count) === 0) {
    const passwordHash = await bcrypt.hash(config.defaultAdminPassword, 12);
    await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, lower($2), $3, 'ADMIN')`,
      [config.defaultAdminName, config.defaultAdminEmail, passwordHash]
    );
    console.log(`Created default admin: ${config.defaultAdminEmail}`);
  } else {
    console.log("Users already exist. Seed skipped.");
  }

  const toolboxCount = await query<{ count: string }>("SELECT COUNT(*)::text AS count FROM toolboxes WHERE deleted_at IS NULL");
  if (Number(toolboxCount.rows[0].count) === 0) {
    const toolbox = await query(
      `INSERT INTO toolboxes (name, location, description, take_qr_token, return_qr_token)
       VALUES ('Line 1 Maintenance Box', 'Plant A - Line 1', 'Core tools for line maintenance', 'take_demo_line1', 'return_demo_line1')
       RETURNING id`
    );

    await query(
      `INSERT INTO tools (toolbox_id, name, sku, category, expected_quantity, current_quantity, min_quantity, notes)
       VALUES
       ($1, 'Torque Wrench 20-100 Nm', 'TW-100', 'Wrench', 3, 3, 1, 'Calibrated quarterly'),
       ($1, 'Hex Key Set', 'HK-9PC', 'Hand Tool', 4, 4, 1, NULL),
       ($1, 'Digital Multimeter', 'DMM-600', 'Electrical', 2, 2, 1, 'Battery check monthly')`,
      [toolbox.rows[0].id]
    );
    console.log("Created demo toolbox and tools.");
  }
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

