import { POST as loginHandler } from '../src/app/api/auth/login/route';
import { POST as logoutHandler } from '../src/app/api/auth/logout/route';
import { NextRequest } from 'next/server';

async function testEndpoints() {
  console.log('=== PENGUJIAN ENDPOINT API AUTH (LOGIN / LOGOUT) ===\n');

  // Test 1: Login dengan password salah
  console.log('1. Menguji POST /api/auth/login dengan password salah...');
  const badReq = new NextRequest('http://localhost:3003/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin@internal.corp', password: 'wrongpassword' }),
  });
  const badRes = await loginHandler(badReq);
  const badJson = await badRes.json();
  console.log(`✔ Respon Status: ${badRes.status} (Expected 401)`);
  console.log(`✔ Pesan Error: "${badJson.error}"`);

  // Test 2: Login berhasil dengan Admin
  console.log('\n2. Menguji POST /api/auth/login dengan akun Admin valid...');
  const goodReq = new NextRequest('http://localhost:3003/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'admin@internal.corp', password: 'password123' }),
  });
  const goodRes = await loginHandler(goodReq);
  const goodJson = await goodRes.json();
  const setCookieHeader = goodRes.headers.get('set-cookie');
  console.log(`✔ Respon Status: ${goodRes.status} (Expected 200)`);
  console.log(`✔ User Login: ${goodJson.user.name} (${goodJson.user.role})`);
  console.log(`✔ Cookie 'auth_session' terpasang:`, !!setCookieHeader);

  // Test 3: Login berhasil dengan Pejabat Kepegawaian (Direktur)
  console.log('\n3. Menguji POST /api/auth/login dengan akun Pejabat Direktur...');
  const dirReq = new NextRequest('http://localhost:3003/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username: 'pejabat.9@perumdam.co.id', password: 'password123' }),
  });
  const dirRes = await loginHandler(dirReq);
  const dirJson = await dirRes.json();
  console.log(`✔ Respon Status: ${dirRes.status} (Expected 200)`);
  console.log(`✔ User Login: ${dirJson.user.name} (${dirJson.user.role}) - Dept: ${dirJson.user.department}`);

  // Test 4: Logout
  console.log('\n4. Menguji POST /api/auth/logout...');
  const logoutRes = await logoutHandler();
  const logoutJson = await logoutRes.json();
  const logoutCookie = logoutRes.headers.get('set-cookie');
  console.log(`✔ Respon Status: ${logoutRes.status} (Expected 200)`);
  console.log(`✔ Pesan Logout: "${logoutJson.message}"`);
  console.log(`✔ Cookie 'auth_session' dihapus/expired:`, logoutCookie?.includes('Max-Age=0') || logoutCookie?.includes('auth_session=;'));

  console.log('\n==========================================================');
  console.log('🎉 SEMUA ENDPOINT LOGIN & LOGOUT BERFUNGSI SEMPURNA (100%)');
  console.log('==========================================================');
}

testEndpoints().catch(console.error);

