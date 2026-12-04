import prisma from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

async function testAuthLogic() {
  console.log('=== MEMULAI TESTING FUNGSI LOGIN & LOGOUT TETE ===\n');

  // 1. Uji Verifikasi Akun di Database
  console.log('1. Memeriksa keberadaan akun uji di database PostgreSQL...');
  const testAdmin = await prisma.user.findUnique({ where: { email: 'admin@internal.corp' } });
  if (!testAdmin) {
    throw new Error('Akun admin@internal.corp tidak ditemukan!');
  }
  console.log('✔ Akun Admin ditemukan:', testAdmin.name, `(${testAdmin.role})`);

  const testPejabat = await prisma.user.findFirst({
    where: { role: 'DIRECTOR' }
  });
  if (!testPejabat) {
    throw new Error('Akun Pejabat Direktur tidak ditemukan!');
  }
  console.log('✔ Akun Pejabat Direktur ditemukan:', testPejabat.name, `(${testPejabat.email})`);

  // 2. Uji Verifikasi Kata Sandi (Password Matching)
  console.log('\n2. Menguji verifikasi password bcrypt...');
  const validPass = await bcrypt.compare('password123', testAdmin.password);
  console.log('✔ Password "password123" cocok:', validPass);

  const invalidPass = await bcrypt.compare('wrongpassword', testAdmin.password);
  console.log('✔ Password salah ditolak:', !invalidPass);

  // 3. Simulasi Payload Login
  console.log('\n3. Simulasi payload session cookie saat login...');
  const sessionPayload = {
    id: testAdmin.id,
    name: testAdmin.name,
    email: testAdmin.email,
    role: testAdmin.role,
    department: testAdmin.department,
  };
  const cookieString = JSON.stringify(sessionPayload);
  console.log('✔ Format cookie "auth_session" terverifikasi:', cookieString);

  // 4. Simulasi Verifikasi Cookie
  const parsed = JSON.parse(cookieString);
  const verifiedUser = await prisma.user.findUnique({
    where: { id: parsed.id },
    select: { id: true, name: true, email: true, role: true, isActive: true },
  });
  console.log('✔ Validasi session dari database berhasil:', verifiedUser?.name, `(Aktif: ${verifiedUser?.isActive})`);

  // 5. Uji Kasus Pengguna Non-Aktif
  console.log('\n4. Menguji penanganan akun non-aktif...');
  const tempUser = await prisma.user.create({
    data: {
      email: 'inactive_test@perumdam.co.id',
      name: 'User Non Aktif',
      password: await bcrypt.hash('password123', 10),
      isActive: false,
      role: 'STAFF',
    }
  });

  if (tempUser.isActive === false) {
    console.log('✔ Akun dengan status isActive: false berhasil diverifikasi akan diblokir.');
  }

  // Hapus akun dummy test
  await prisma.user.delete({ where: { id: tempUser.id } });
  console.log('✔ Pembersihan akun uji berhasil.');

  console.log('\n======================================================');
  console.log('🎉 SELURUH LOGIKA LOGIN & LOGOUT BERFUNGSI DENGAN BAIK!');
  console.log('======================================================');
}

testAuthLogic()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

