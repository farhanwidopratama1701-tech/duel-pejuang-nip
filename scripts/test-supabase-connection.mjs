#!/usr/bin/env node
/**
 * Test Supabase Connection
 * Verifies that Supabase credentials are configured correctly
 */

import { createClient } from '@supabase/supabase-js';

// Load from environment (make sure .env.local is loaded)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log('🔍 Testing Supabase Connection...\n');

// Check if credentials exist
if (!supabaseUrl || !supabaseKey) {
  console.error('❌ ERROR: Supabase credentials not found!');
  console.error('   Make sure .env.local exists with:');
  console.error('   - NEXT_PUBLIC_SUPABASE_URL');
  console.error('   - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY)\n');
  process.exit(1);
}

console.log('✅ Credentials found');
console.log(`   URL: ${supabaseUrl}`);
console.log(`   Key: ${supabaseKey.substring(0, 20)}...\n`);

// Create client
const supabase = createClient(supabaseUrl, supabaseKey);

// Test connection
console.log('🔗 Testing connection to Supabase...');

try {
  // Simple query to test connection
  const { data, error } = await supabase.from('_health_check_table_that_probably_does_not_exist').select('*').limit(1);
  
  // If we get here without throwing, connection works
  // (error about table not existing is expected and fine)
  if (error && error.message.includes('relation') && error.message.includes('does not exist')) {
    console.log('✅ Connection successful!');
    console.log('   (Table not found error is expected - connection works)\n');
  } else if (error) {
    console.log('⚠️  Connection works but got unexpected error:');
    console.log(`   ${error.message}\n`);
  } else {
    console.log('✅ Connection successful!\n');
  }
  
  console.log('📊 Next steps:');
  console.log('   1. Run `npm run dev` to start development server');
  console.log('   2. Open http://localhost:3000 in browser');
  console.log('   3. Check browser console for any Supabase errors');
  console.log('   4. Setup your database tables in Supabase Dashboard\n');
  
  process.exit(0);
  
} catch (err) {
  console.error('❌ Connection failed!');
  console.error(`   Error: ${err.message}\n`);
  console.error('   Troubleshooting:');
  console.error('   - Check if Supabase URL is correct');
  console.error('   - Check if anon key is correct');
  console.error('   - Check internet connection');
  console.error('   - Check Supabase project status\n');
  process.exit(1);
}
