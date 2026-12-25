import { PrismaClient } from '@prisma/client';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const file = join(__dirname, 'customers.private.json');
const fields = {
  fullName: true,
  email: true,
  phone: true,
  passwordHash: true,
  emailVerifiedAt: true,
} as const;

async function exportCustomers(db: PrismaClient) {
  const customers = await db.user.findMany({
    where: { role: 'CUSTOMER', status: 'ACTIVE' },
    select: fields,
    orderBy: { createdAt: 'asc' },
    take: 3,
  });
  if (customers.length !== 2)
    throw new Error('Cần đúng 2 CUSTOMER đang hoạt động.');
  writeFileSync(file, JSON.stringify(customers), { flag: 'wx', mode: 0o600 });
  console.log('Đã xuất 2 CUSTOMER vào prisma/customers.private.json.');
}

export async function seedCustomers(db: PrismaClient) {
  if (process.env.NODE_ENV === 'production' || !existsSync(file)) return;
  const rows = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  if (!Array.isArray(rows) || rows.length !== 2)
    throw new Error('Tệp seed phải chứa đúng 2 CUSTOMER.');
  const customers = rows.map(
    ({ fullName, email, phone, passwordHash, emailVerifiedAt }) => {
      if (
        typeof fullName !== 'string' ||
        typeof email !== 'string' ||
        (phone !== null && typeof phone !== 'string') ||
        typeof passwordHash !== 'string' ||
        !/^\$2[aby]\$\d\d\$[./A-Za-z0-9]{53}$/.test(passwordHash) ||
        (emailVerifiedAt !== null &&
          !Number.isFinite(Date.parse(emailVerifiedAt)))
      )
        throw new Error('Thông tin CUSTOMER không hợp lệ.');
      return {
        fullName,
        email,
        phone,
        passwordHash,
        emailVerifiedAt,
        role: 'CUSTOMER' as const,
      };
    },
  );
  if (customers[0].email === customers[1].email)
    throw new Error('Hai CUSTOMER bị trùng email.');
  try {
    await db.$transaction(async (tx) => {
      for (const customer of customers) {
        const user = await tx.user.upsert({
          where: { email: customer.email },
          update: {},
          create: customer,
          select: { role: true },
        });
        if (user.role !== 'CUSTOMER') throw new Error('Role conflict');
      }
    });
  } catch {
    throw new Error(
      'Không thể seed CUSTOMER. Kiểm tra trùng email, số điện thoại hoặc quyền tài khoản.',
    );
  }
  console.log('Đã kiểm tra 2 tài khoản CUSTOMER, giữ nguyên tài khoản có sẵn.');
}

if (require.main === module) {
  const db = new PrismaClient();
  exportCustomers(db)
    .catch(() => {
      console.error(
        'Không thể xuất: cần đúng 2 CUSTOMER hoạt động và tệp đích chưa tồn tại.',
      );
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
