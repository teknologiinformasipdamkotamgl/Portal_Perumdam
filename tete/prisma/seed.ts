import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('--- Memulai Seeding User Internal, Password & RBAC ---');

  const defaultPassword = await bcrypt.hash('password123', 10);

  // 1. Admin (Administrator Sistem & Manajemen User)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@internal.corp' },
    update: {
      name: 'Dewi Administrator',
      password: defaultPassword,
      role: Role.ADMIN,
      department: 'Information Technology',
      isActive: true,
    },
    create: {
      email: 'admin@internal.corp',
      name: 'Dewi Administrator',
      password: defaultPassword,
      role: Role.ADMIN,
      department: 'Information Technology',
      isActive: true,
    },
  });

  // 2. Staff (Inisiator Dokumen / Legal)
  const staff = await prisma.user.upsert({
    where: { email: 'staff@internal.corp' },
    update: {
      name: 'Ahmad Staff (Inisiator)',
      password: defaultPassword,
      role: Role.STAFF,
      department: 'Legal & Procurement',
      isActive: true,
    },
    create: {
      email: 'staff@internal.corp',
      name: 'Ahmad Staff (Inisiator)',
      password: defaultPassword,
      role: Role.STAFF,
      department: 'Legal & Procurement',
      isActive: true,
    },
  });

  // 3. Manager (Peninjau / Penandatangan Tahap 1)
  const manager = await prisma.user.upsert({
    where: { email: 'manager@internal.corp' },
    update: {
      name: 'Budi Manager (Penyetuju Tahap 1)',
      password: defaultPassword,
      role: Role.MANAGER,
      department: 'Operations & Finance',
      isActive: true,
    },
    create: {
      email: 'manager@internal.corp',
      name: 'Budi Manager (Penyetuju Tahap 1)',
      password: defaultPassword,
      role: Role.MANAGER,
      department: 'Operations & Finance',
      isActive: true,
    },
  });

  // 4. Director (Pengesah Akhir / Penandatangan Tahap 2)
  const director = await prisma.user.upsert({
    where: { email: 'director@internal.corp' },
    update: {
      name: 'Citra Director (Pengesah Tahap 2)',
      password: defaultPassword,
      role: Role.DIRECTOR,
      department: 'Board of Directors',
      isActive: true,
    },
    create: {
      email: 'director@internal.corp',
      name: 'Citra Director (Pengesah Tahap 2)',
      password: defaultPassword,
      role: Role.DIRECTOR,
      department: 'Board of Directors',
      isActive: true,
    },
  });

  console.log('Berhasil mengonfigurasi 4 user dengan password default "password123":');
  console.table([
    { ID: admin.id, Name: admin.name, Email: admin.email, Role: admin.role, Dept: admin.department },
    { ID: staff.id, Name: staff.name, Email: staff.email, Role: staff.role, Dept: staff.department },
    { ID: manager.id, Name: manager.name, Email: manager.email, Role: manager.role, Dept: manager.department },
    { ID: director.id, Name: director.name, Email: director.email, Role: director.role, Dept: director.department },
  ]);
  console.log('--- Selesai Seeding ---');
}

main()
  .catch((error) => {
    console.error('Error saat menjalankan seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
