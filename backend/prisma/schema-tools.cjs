// Development-only schema verification. Never resets or drops the application's schema.
require('dotenv').config({ quiet: true });
const { PrismaClient } = require('@prisma/client');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const crypto = require('node:crypto');
const cli = path.resolve('node_modules/prisma/build/index.js');
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) throw new Error('DATABASE_URL is required');
function run(args, url = baseUrl, extraEnv = {}) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      DATABASE_URL: url,
      PRISMA_HIDE_UPDATE_MESSAGE: '1',
      ...extraEnv,
    },
  });
  if (result.status !== 0)
    throw new Error(
      (result.stderr + result.stdout).split(baseUrl).join('[DATABASE_URL]'),
    );
  return result.stdout;
}
async function main() {
  const mode = process.argv[2];
  const db = new PrismaClient();
  if (mode === 'deploy-existing') {
    try {
      // Only reconcile a database verified to be EXACTLY the frozen pre-change schema.
      run([
        'migrate',
        'diff',
        '--from-schema-datasource',
        'prisma/baseline.prisma',
        '--to-schema-datamodel',
        'prisma/baseline.prisma',
        '--exit-code',
      ]);
      const before = await db.$queryRawUnsafe(
        "SELECT md5(string_agg((to_jsonb(u) - 'avatarId')::text, '|' ORDER BY id)) AS fingerprint FROM \"User\" u",
      );
      console.log(
        run(['migrate', 'resolve', '--applied', '20260710201730_init']),
      );
      console.log(
        run([
          'migrate',
          'resolve',
          '--applied',
          '20261207000100_reconcile_core',
        ]),
      );
      console.log(run(['migrate', 'deploy']));
      const after = await db.$queryRawUnsafe(
        "SELECT md5(string_agg((to_jsonb(u) - 'avatarId')::text, '|' ORDER BY id)) AS fingerprint FROM \"User\" u",
      );
      require('node:assert/strict').deepEqual(
        after,
        before,
        'Original user data must be unchanged',
      );
      // Verify exact original columns, independent of JSON key order.
      const users = await db.user.count();
      console.log('Existing user count after migration: ' + users);
    } finally {
      await db.$disconnect();
    }
    return;
  }
  if (mode === 'inspect') {
    try {
      const counts = await db.$queryRawUnsafe(
        'SELECT (SELECT count(*) FROM "User")::int AS users, (SELECT count(*) FROM "Booking")::int AS bookings, (SELECT count(*) FROM "Restaurant")::int AS restaurants',
      );
      console.log(JSON.stringify(counts));
    } finally {
      await db.$disconnect();
    }
    return;
  }
  const schema = 'hotpothub_verify_' + crypto.randomBytes(8).toString('hex');
  if (!/^hotpothub_verify_[a-f0-9]{16}$/.test(schema))
    throw new Error('Unsafe test schema');
  const url = new URL(baseUrl);
  url.searchParams.set('schema', schema);
  let scoped;
  try {
    await db.$executeRawUnsafe('CREATE SCHEMA "' + schema + '"');
    if (mode === 'baseline-diff') {
      run(
        [
          'db',
          'execute',
          '--file',
          'prisma/migrations/20260710201730_init/migration.sql',
          '--schema',
          'prisma/baseline.prisma',
        ],
        url.toString(),
      );
      console.log(
        run(
          [
            'migrate',
            'diff',
            '--from-schema-datasource',
            'prisma/baseline.prisma',
            '--to-schema-datamodel',
            'prisma/baseline.prisma',
            '--script',
          ],
          url.toString(),
        ),
      );
    } else if (
      mode === 'verify' ||
      mode === 'verify-auth' ||
      mode === 'verify-legacy' ||
      mode === 'verify-seed'
    ) {
      if (mode === 'verify-legacy') {
        run(
          [
            'db',
            'execute',
            '--file',
            'prisma/migrations/20260710201730_init/migration.sql',
            '--schema',
            'prisma/baseline.prisma',
          ],
          url.toString(),
        );
        scoped = new PrismaClient({
          datasources: { db: { url: url.toString() } },
        });
        await scoped.$executeRawUnsafe(
          "INSERT INTO \"Restaurant\" (id,name,address) VALUES ('legacy-r','Legacy','Address')",
        );
        await scoped.$executeRawUnsafe(
          'INSERT INTO "DippingItem" (id,name,price,category,"isVegetarian","containsSeafood","restaurantId") VALUES (\'legacy-i\',\'Legacy food\',89000,\'MEAT\',false,false,\'legacy-r\')',
        );
        console.log(
          run(
            ['migrate', 'resolve', '--applied', '20260710201730_init'],
            url.toString(),
          ),
        );
      }
      console.log(run(['migrate', 'deploy'], url.toString()));
      if (!scoped)
        scoped = new PrismaClient({
          datasources: { db: { url: url.toString() } },
        });
      if (mode === 'verify-legacy') {
        const item = await scoped.dippingItem.findUniqueOrThrow({
          where: { id: 'legacy-i' },
        });
        require('node:assert/strict').equal(item.category, 'MEAT');
        require('node:assert/strict').equal(item.price, 89000);
        console.log('Legacy rows and text-to-enum category preserved.');
      } else if (mode === 'verify-auth') {
        const result = spawnSync(
          process.execPath,
          [
            path.resolve('node_modules/jest/bin/jest.js'),
            '--config',
            'test/jest-e2e.json',
            '--runInBand',
          ],
          {
            stdio: 'inherit',
            env: {
              ...process.env,
              DATABASE_URL: url.toString(),
              NODE_ENV: 'test',
              MAIL_TRANSPORT: 'local',
              EMAIL_VERIFICATION_ENABLED: 'true',
              JWT_SECRET: crypto.randomBytes(48).toString('hex'),
            },
          },
        );
        if (result.status !== 0)
          throw new Error('Auth integration tests failed');
      } else if (mode === 'verify-seed') {
        const demoEnv = {
          SEED_DEMO_DATA: 'true',
          NODE_ENV: 'test',
          ADMIN_SEED_EMAIL: 'seed.admin@example.invalid',
        };
        run(['db', 'seed'], url.toString(), demoEnv);
        const assert = require('node:assert/strict');
        const privateSeed = path.join(__dirname, 'customers.private.json');
        if (require('node:fs').existsSync(privateSeed)) {
          const customers = JSON.parse(require('node:fs').readFileSync(privateSeed, 'utf8'));
          assert.equal(customers.length, 2);
          for (const customer of customers) {
            const saved = await scoped.user.findUnique({
              where: { email: customer.email },
            });
            // Avoid exposing credentials in assertion output.
            assert.ok(
              saved?.role === 'CUSTOMER' &&
              saved.status === 'ACTIVE' &&
              saved.fullName === customer.fullName &&
              saved.phone === customer.phone &&
              saved.passwordHash === customer.passwordHash &&
              (saved.emailVerifiedAt?.toISOString() ?? null) === customer.emailVerifiedAt,
              'Private customer seed mismatch',
            );
          }
          console.log('Verified both private customer profiles and password hashes.');
        }
        const packages = await scoped.buffetPackage.findMany({
          orderBy: { price: 'asc' },
          include: { _count: { select: { items: true, broths: true } } },
        });
        assert.deepEqual(
          packages.map((p) => [
            p.price,
            p.isAvailable,
            p.includesDrinks,
            p.includesBroths,
            p._count.items,
            p._count.broths,
          ]),
          [
            [409000, true, true, true, 58, 4],
            [509000, true, true, true, 67, 4],
            [559000, true, true, true, 72, 4],
          ],
        );
        assert.equal(await scoped.dippingItem.count(), 72);
        assert.equal(await scoped.restaurantTable.count(), 8);
        assert.equal(await scoped.tableArea.count(), 3);
        assert.deepEqual(
          (
            await scoped.potType.findMany({
              orderBy: { compartmentCount: 'asc' },
            })
          ).map((p) => p.surcharge),
          [0, 30000, 60000],
        );
        assert.deepEqual(
          (
            await scoped.tableType.findMany({ orderBy: { capacity: 'asc' } })
          ).map((t) => t.surcharge),
          [0, 0, 50000, 200000],
        );
        await scoped.buffetPackage.update({
          where: { id: packages[0].id },
          data: { isAvailable: false, items: { deleteMany: {} } },
        });
        const before = {
          users: await scoped.user.count(),
          invoices: await scoped.invoice.count(),
          payments: await scoped.payment.count(),
          orders: await scoped.foodOrder.count(),
        };
        run(['db', 'seed'], url.toString(), demoEnv);
        const after = {
          users: await scoped.user.count(),
          invoices: await scoped.invoice.count(),
          payments: await scoped.payment.count(),
          orders: await scoped.foodOrder.count(),
        };
        require('node:assert/strict').deepEqual(after, before);
        const edited = await scoped.buffetPackage.findUniqueOrThrow({
          where: { id: packages[0].id },
          include: { items: true },
        });
        assert.equal(edited.isAvailable, false);
        assert.equal(edited.items.length, 0);
        assert.equal(await scoped.buffetPackageBroth.count(), 12);
        assert.equal(await scoped.buffetPackageItem.count(), 197 - 58);
        require('node:assert/strict').equal(
          await scoped.buffetPackage.count(),
          3,
        );
        require('node:assert/strict').equal(
          await scoped.employeeProfile.count(),
          1,
        );
        console.log('Seed replay is idempotent: ' + JSON.stringify(after));
      } else {
        await require('./verify-database.cjs')(scoped);
      }
      console.log(
        run(
          [
            'migrate',
            'diff',
            '--from-schema-datasource',
            'prisma/schema.prisma',
            '--to-schema-datamodel',
            'prisma/schema.prisma',
            '--exit-code',
          ],
          url.toString(),
        ),
      );
    } else {
      throw new Error('Unknown mode');
    }
  } finally {
    if (scoped) await scoped.$disconnect();
    await db.$executeRawUnsafe(
      'DROP SCHEMA IF EXISTS "' + schema + '" CASCADE',
    );
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
