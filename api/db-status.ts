import postgres from 'postgres';
import mysql from 'mysql2/promise';

function resolveDbStatusConfig(): {
  configured: boolean;
  dialect: 'mysql' | 'postgres';
  url?: string;
  hostLabel: string;
} {
  const explicit = (process.env.DB_CLIENT || process.env.DB_TYPE || '').trim().toLowerCase();
  const dbUrl = process.env.DB_URL?.trim() || '';
  const mysqlUrl = process.env.MYSQL_URL?.trim() || '';
  const legacyUrl = process.env.DATABASE_URL?.trim() || '';

  const isMysqlMode =
    explicit === 'mysql' ||
    explicit === 'mariadb' ||
    dbUrl.toLowerCase().startsWith('mysql') ||
    mysqlUrl.toLowerCase().startsWith('mysql') ||
    legacyUrl.toLowerCase().startsWith('mysql') ||
    Boolean(process.env.MYSQL_HOST || process.env.DB_HOST);

  if (isMysqlMode) {
    const host = process.env.MYSQL_HOST || process.env.DB_HOST || 'configured-mysql';
    const port = process.env.MYSQL_PORT || process.env.DB_PORT || '3306';
    return {
      configured: Boolean(mysqlUrl || process.env.MYSQL_HOST || process.env.DB_HOST || dbUrl),
      dialect: 'mysql',
      url: mysqlUrl || (dbUrl.toLowerCase().startsWith('mysql') ? dbUrl : undefined),
      hostLabel: `${host}:${port}`
    };
  }

  const pgUrl =
    (dbUrl && !dbUrl.includes('neon.tech') && !dbUrl.includes('neondb') ? dbUrl : '') ||
    (legacyUrl && !legacyUrl.includes('neon.tech') && !legacyUrl.includes('neondb') ? legacyUrl : '');

  let hostLabel = 'unconfigured';
  if (pgUrl) {
    try {
      hostLabel = new URL(pgUrl).host;
    } catch {
      hostLabel = 'configured-postgres';
    }
  }

  return {
    configured: Boolean(pgUrl),
    dialect: 'postgres',
    url: pgUrl || undefined,
    hostLabel
  };
}

function sendJson(res: any, status: number, data: any) {
  if (typeof res.status === 'function') {
    return res.status(status).json(data);
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export default async function handler(_req: any, res: any) {
  const cfg = resolveDbStatusConfig();

  if (!cfg.configured) {
    return sendJson(res, 200, {
      success: false,
      configured: false,
      message: 'Database environment variables (MYSQL_HOST / DB_URL) are not configured.'
    });
  }

  if (cfg.dialect === 'mysql') {
    let conn: mysql.Connection | null = null;
    try {
      conn = cfg.url
        ? await mysql.createConnection(cfg.url.replace(/^mysql2:\/\//i, 'mysql://'))
        : await mysql.createConnection({
            host: process.env.MYSQL_HOST || process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.MYSQL_PORT || process.env.DB_PORT || '3306', 10),
            user: process.env.MYSQL_USER || process.env.DB_USER,
            password: process.env.MYSQL_PASSWORD || process.env.DB_PASSWORD,
            database: process.env.MYSQL_DATABASE || process.env.DB_NAME
          });

      const [tableRows]: any = await conn.query(
        'SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name'
      );
      const [userRows]: any = await conn.query('SELECT count(*) as count FROM users');
      const [actRows]: any = await conn.query('SELECT count(*) as count FROM activities');

      return sendJson(res, 200, {
        success: true,
        configured: true,
        databaseProvider: 'MySQL Cloud Database',
        host: cfg.hostLabel,
        totalTables: tableRows.length,
        tables: tableRows.map((t: any) => t.table_name || t.TABLE_NAME),
        userCount: parseInt(String(userRows[0]?.count || 0), 10),
        activityCount: parseInt(String(actRows[0]?.count || 0), 10),
        timestamp: new Date().toISOString()
      });
    } catch (err: any) {
      return sendJson(res, 200, {
        success: false,
        configured: true,
        databaseProvider: 'MySQL Cloud Database',
        host: cfg.hostLabel,
        error: err.message,
        timestamp: new Date().toISOString()
      });
    } finally {
      if (conn) await conn.end().catch(() => {});
    }
  }

  const sql = postgres(cfg.url!, { ssl: 'require', max: 5, idle_timeout: 10 });
  try {
    const tables = await sql`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `;
    const usersCount = await sql`SELECT count(*) FROM users`;
    const activitiesCount = await sql`SELECT count(*) FROM activities`;

    return sendJson(res, 200, {
      success: true,
      configured: true,
      databaseProvider: 'PostgreSQL Cloud Database',
      host: cfg.hostLabel,
      totalTables: tables.length,
      tables: tables.map((t: any) => t.table_name),
      userCount: parseInt(usersCount[0]?.count || '0', 10),
      activityCount: parseInt(activitiesCount[0]?.count || '0', 10),
      timestamp: new Date().toISOString()
    });
  } catch (err: any) {
    return sendJson(res, 200, {
      success: false,
      configured: true,
      databaseProvider: 'PostgreSQL Cloud Database',
      host: cfg.hostLabel,
      error: err.message,
      timestamp: new Date().toISOString()
    });
  } finally {
    await sql.end({ timeout: 5 }).catch(() => {});
  }
}
